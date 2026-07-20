// All of these call Roblox's public endpoints. None require an API key.

export async function lookupUserByUsername(username) {
  const res = await fetch("https://users.roblox.com/v1/usernames/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usernames: [username], excludeBannedUsers: true }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data?.data?.[0] || null; // { id, name, displayName }
}

export async function getUserProfile(robloxId) {
  const res = await fetch(`https://users.roblox.com/v1/users/${robloxId}`);
  if (!res.ok) return null;
  return res.json(); // includes .description, .name, .displayName, .id
}

export async function getAvatarUrl(robloxId) {
  const res = await fetch(
    `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${robloxId}&size=150x150&format=Png&isCircular=true`
  );
  if (!res.ok) return null;
  const data = await res.json();
  return data?.data?.[0]?.imageUrl || null;
}

export async function getGroupRole(robloxId) {
  const groupId = process.env.ROBLOX_GROUP_ID;
  if (!groupId) return null;
  const res = await fetch(`https://groups.roblox.com/v1/users/${robloxId}/groups/roles`);
  if (!res.ok) return null;
  const data = await res.json();
  const membership = data?.data?.find((g) => String(g.group.id) === String(groupId));
  return membership ? membership.role.name : "Not in group";
}

export function generateVerificationCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return `MIGROS-${code}`;
}
