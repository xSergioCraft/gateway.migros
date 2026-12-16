// All of these call Roblox's public endpoints. None require an API key.

const ROBLOX_HEADERS = {
  "Content-Type": "application/json",
  "User-Agent": "Mozilla/5.0 (compatible; MigrosGateway/1.0)",
};

export async function lookupUserByUsername(username) {
  try {
    const res = await fetch("https://users.roblox.com/v1/usernames/users", {
      method: "POST",
      headers: ROBLOX_HEADERS,
      body: JSON.stringify({ usernames: [username], excludeBannedUsers: true }),
    });
    const text = await res.text();
    if (!res.ok) {
      console.error("Roblox lookupUserByUsername failed", res.status, text);
      return null;
    }
    const data = JSON.parse(text);
    const user = data?.data?.[0];
    if (!user || !user.id) {
      console.error("Roblox lookupUserByUsername unexpected shape", text);
      return null;
    }
    return user; // { id, name, displayName }
  } catch (err) {
    console.error("Roblox lookupUserByUsername threw", err);
    return null;
  }
}

export async function getUserProfile(robloxId) {
  if (!robloxId) return null;
  try {
    const res = await fetch(`https://users.roblox.com/v1/users/${robloxId}`, {
      headers: ROBLOX_HEADERS,
    });
    if (!res.ok) {
      console.error("Roblox getUserProfile failed", res.status, await res.text());
      return null;
    }
    return res.json(); // includes .description, .name, .displayName, .id
  } catch (err) {
    console.error("Roblox getUserProfile threw", err);
    return null;
  }
}

// Headshots rarely change and Roblox rate-limits them, so they're cached for
// 30 minutes (and an expired one is still used if Roblox fails).
const AVATAR_TTL_MS = 30 * 60 * 1000;
const avatarCache = new Map(); // robloxId -> { url, at }

export async function getAvatarUrl(robloxId) {
  if (!robloxId) return null;
  const key = String(robloxId);
  const cached = avatarCache.get(key);
  if (cached && Date.now() - cached.at < AVATAR_TTL_MS) return cached.url;
  const fresh = await fetchAvatarUrl(robloxId);
  if (fresh) {
    avatarCache.set(key, { url: fresh, at: Date.now() });
    return fresh;
  }
  return cached ? cached.url : null;
}

async function fetchAvatarUrl(robloxId) {
  try {
    const res = await fetch(
      `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${robloxId}&size=150x150&format=Png&isCircular=true`,
      { headers: ROBLOX_HEADERS }
    );
    if (!res.ok) {
      console.error("Roblox getAvatarUrl failed", res.status, await res.text());
      return null;
    }
    const data = await res.json();
    return data?.data?.[0]?.imageUrl || null;
  } catch (err) {
    console.error("Roblox getAvatarUrl threw", err);
    return null;
  }
}

// Group roles are looked up live on Roblox, and Roblox rate-limits (HTTP 429)
// shared server IPs quite often. A failed lookup used to come back as `null`,
// which made the whitelist match nothing, so a staff member with every
// permission got "Not authorized" at random. To avoid that:
//  - successful lookups are cached for a few minutes (fewer calls to Roblox),
//  - a failed lookup is retried, and
//  - if it still fails, the last known role is used instead of null.
const ROLE_TTL_MS = 5 * 60 * 1000;
const ROLE_RETRIES = 2;
const roleCache = new Map(); // robloxId -> { role, at }
const roleInflight = new Map(); // robloxId -> Promise (de-duplicates parallel calls)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchGroupRole(robloxId, groupId) {
  for (let attempt = 0; attempt <= ROLE_RETRIES; attempt++) {
    try {
      const res = await fetch(`https://groups.roblox.com/v1/users/${robloxId}/groups/roles`, {
        headers: ROBLOX_HEADERS,
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        const membership = data?.data?.find((g) => String(g.group.id) === String(groupId));
        return membership ? membership.role.name : "Not in group";
      }
      console.error("Roblox getGroupRole failed", res.status, await res.text());
      // Only rate limits and server errors are worth retrying.
      if (res.status !== 429 && res.status < 500) return null;
    } catch (err) {
      console.error("Roblox getGroupRole threw", err);
    }
    if (attempt < ROLE_RETRIES) await sleep(300 * (attempt + 1));
  }
  return null;
}

export async function getGroupRole(robloxId) {
  const groupId = process.env.ROBLOX_GROUP_ID;
  if (!groupId || !robloxId) return null;

  const key = String(robloxId);
  const cached = roleCache.get(key);
  if (cached && Date.now() - cached.at < ROLE_TTL_MS) return cached.role;

  let pending = roleInflight.get(key);
  if (!pending) {
    pending = fetchGroupRole(robloxId, groupId).finally(() => roleInflight.delete(key));
    roleInflight.set(key, pending);
  }
  const role = await pending;

  if (role !== null) {
    roleCache.set(key, { role, at: Date.now() });
    return role;
  }
  // Roblox is failing: fall back to the last role we knew (even if expired).
  return cached ? cached.role : null;
}

// Resolves a batch of usernames to { username, robloxId, avatarUrl } in as
// few requests as possible, with a per-call cache so the same username
// (e.g. a host who's on multiple sessions) is only looked up once. Used by
// the external sessions endpoint so the Roblox in-game board can show real
// avatars via Players:GetUserThumbnailAsync(robloxId, ...) instead of just text.
export async function resolveUsernames(usernames) {
  const unique = [...new Set(usernames.filter(Boolean))];
  const result = {};
  if (unique.length === 0) return result;

  try {
    const res = await fetch("https://users.roblox.com/v1/usernames/users", {
      method: "POST",
      headers: ROBLOX_HEADERS,
      body: JSON.stringify({ usernames: unique, excludeBannedUsers: true }),
    });
    if (!res.ok) {
      console.error("Roblox resolveUsernames failed", res.status, await res.text());
      return result;
    }
    const data = await res.json();
    const found = data?.data || [];

    const avatarUrls = found.length ? await getAvatarUrls(found.map((u) => u.id)) : {};
    for (const u of found) {
      result[u.requestedUsername || u.name] = {
        username: u.name,
        robloxId: u.id,
        avatarUrl: avatarUrls[u.id] || null,
      };
    }
  } catch (err) {
    console.error("Roblox resolveUsernames threw", err);
  }
  return result;
}

async function getAvatarUrls(robloxIds) {
  const out = {};
  if (!robloxIds.length) return out;
  try {
    const res = await fetch(
      `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${robloxIds.join(",")}&size=150x150&format=Png&isCircular=true`,
      { headers: ROBLOX_HEADERS }
    );
    if (!res.ok) return out;
    const data = await res.json();
    for (const entry of data?.data || []) out[entry.targetId] = entry.imageUrl;
  } catch (err) {
    console.error("Roblox getAvatarUrls threw", err);
  }
  return out;
}

const CODE_WORDS = [
  "cobalt", "amber", "cedar", "otter", "maple", "comet", "willow", "harbor",
  "falcon", "meadow", "quartz", "cinder", "juniper", "aspen", "raven", "tundra",
  "canyon", "ember", "glacier", "orchid", "sable", "thistle", "marble", "copper",
  "lagoon", "prairie", "clover", "granite", "hazel", "birch",
];

function randomFrom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomDigits(n) {
  let s = "";
  for (let i = 0; i < n; i++) s += Math.floor(Math.random() * 10);
  return s;
}

// Multiple code "shapes" to try in a Roblox bio. Roblox's bio filter is a
// black box we don't control, so no format is guaranteed to get through -
// but an isolated ALL-CAPS token with a dash (the original "classic" style)
// is the one most likely to visually resemble a gift-code/scam pattern and
// get flagged or stripped. The other styles blend into ordinary sentences,
// which tends to fare better. If one gets censored, generating a different
// style is worth trying before giving up.
export const CODE_STYLES = ["classic", "words", "sentence", "emoji"];

export function generateVerificationCode(style = "classic") {
  const raw = (() => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let s = "";
    for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  })();

  switch (style) {
    case "words":
      return `${randomFrom(CODE_WORDS)}-${randomFrom(CODE_WORDS)}-${randomDigits(3)}`;
    case "sentence":
      return `verifying my migros account today ref ${randomFrom(CODE_WORDS)}${randomDigits(3)}`;
    case "emoji":
      return `✅ MGR ${raw} ✅`;
    default:
      return `MIGROS-${raw}`;
  }
}
