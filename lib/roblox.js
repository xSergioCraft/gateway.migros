import { randomInt } from "crypto";

// These call Roblox's public endpoints, except getUserProfile, which needs
// ROBLOX_API_KEY (Open Cloud) because the public endpoint no longer returns bios.

const ROBLOX_HEADERS = {
  Accept: "application/json",
  "Content-Type": "application/json",
  "Cache-Control": "no-cache",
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
  const apiKey = process.env.ROBLOX_API_KEY;
  if (!apiKey) {
    console.error("Roblox getUserProfile: ROBLOX_API_KEY is not set");
    return null;
  }
  let lastProfile = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(`https://apis.roblox.com/cloud/v2/users/${robloxId}`, {
        headers: { ...ROBLOX_HEADERS, "x-api-key": apiKey },
        cache: "no-store",
      });
      if (!res.ok) {
        const responseText = await res.text();
        console.error("Roblox getUserProfile failed", res.status, responseText);
        if (res.status !== 429 && res.status < 500) return null;
      } else {
        const user = await res.json();
        // Open Cloud calls the bio "about"; the site expects "description".
        const profile = user && { ...user, description: user.about ?? user.description };
        if (profile && typeof profile === "object") {
          lastProfile = profile;
          if (typeof profile.description === "string" && profile.description.trim()) return profile;
          console.warn("Roblox getUserProfile returned no description", {
            attempt: attempt + 1,
            responseKeys: Object.keys(profile),
          });
        } else {
          console.error("Roblox getUserProfile returned an unexpected shape");
        }
      }
    } catch (err) {
      console.error("Roblox getUserProfile threw", err);
    }
    if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
  }
  return lastProfile ? { ...lastProfile, description: "" } : null;
}

export function normalizeVerificationText(text) {
  return String(text || "")
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export async function getAvatarUrl(robloxId) {
  if (!robloxId) return null;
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

const VERIFICATION_WORDS = [
  "apple", "banana", "beach", "berry", "bird", "blue", "breeze", "butterfly",
  "cactus", "candy", "cloud", "comet", "coral", "crystal", "daisy", "dolphin",
  "forest", "garden", "island", "lemon", "meadow", "moon", "ocean", "panda",
  "peach", "planet", "rainbow", "river", "sunny", "tiger", "violet", "yellow",
];

export function generateVerificationCode() {
  return Array.from(
    { length: 6 },
    () => VERIFICATION_WORDS[randomInt(VERIFICATION_WORDS.length)]
  ).join(" ");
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
