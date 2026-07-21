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

export async function getGroupRole(robloxId) {
  const groupId = process.env.ROBLOX_GROUP_ID;
  if (!groupId || !robloxId) return null;
  try {
    const res = await fetch(`https://groups.roblox.com/v1/users/${robloxId}/groups/roles`, {
      headers: ROBLOX_HEADERS,
    });
    if (!res.ok) {
      console.error("Roblox getGroupRole failed", res.status, await res.text());
      return null;
    }
    const data = await res.json();
    const membership = data?.data?.find((g) => String(g.group.id) === String(groupId));
    return membership ? membership.role.name : "Not in group";
  } catch (err) {
    console.error("Roblox getGroupRole threw", err);
    return null;
  }
}

export function generateVerificationCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return `MIGROS-${code}`;
}
