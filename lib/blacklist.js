// Checks a user's Roblox username and live group role against the
// application blacklist. Returns true if they're blocked from applying to
// the given form (either blocked from everything, or from that specific form).
export async function isBlacklistedFromForm(supabase, { robloxUsername, groupRole, jobSlug }) {
  const { data: entries } = await supabase.from("application_blacklist").select("*");
  if (!entries) return false;

  for (const entry of entries) {
    let matches = false;
    if (entry.match_type === "username" && robloxUsername) {
      matches = entry.match_value.toLowerCase() === robloxUsername.toLowerCase();
    } else if (entry.match_type === "role" && groupRole) {
      matches = entry.match_value.toLowerCase() === groupRole.toLowerCase();
    }
    if (!matches) continue;

    if (entry.scope === "all") return true;
    if (entry.scope === "specific" && Array.isArray(entry.form_slugs) && entry.form_slugs.includes(jobSlug)) {
      return true;
    }
  }
  return false;
}
