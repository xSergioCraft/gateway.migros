const LEVELS = { reviewer: 1, manager: 2, admin: 3 };

export function levelAtLeast(level, required) {
  return (LEVELS[level] || 0) >= (LEVELS[required] || 0);
}

// Checks a user's roblox username and live group role against the whitelist
// table, and returns the highest permission level they match, or null.
export async function getStaffLevel(supabase, { robloxUsername, groupRole }) {
  const { data: entries } = await supabase.from("staff_whitelist").select("*");
  if (!entries) return null;

  let best = null;
  for (const entry of entries) {
    let matches = false;
    if (entry.match_type === "username" && robloxUsername) {
      matches = entry.match_value.toLowerCase() === robloxUsername.toLowerCase();
    } else if (entry.match_type === "role" && groupRole) {
      matches = entry.match_value.toLowerCase() === groupRole.toLowerCase();
    }
    if (matches && (!best || LEVELS[entry.permission_level] > LEVELS[best])) {
      best = entry.permission_level;
    }
  }
  return best;
}
