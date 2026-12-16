import { supabase } from "@/lib/supabase";
import { getGroupRole } from "@/lib/roblox";

// Live Roblox group role with a durable fallback.
//
// Roblox rate-limits shared server IPs (HTTP 429) and the in-memory cache in
// roblox.js is per serverless instance, so a cold instance can still get
// nothing back; that looked like "you have no role", the whitelist matched
// nothing and staff got "Not authorized" at random.
//
// So the last role we saw is also stored on the account (users.group_role,
// users.group_role_at):
//  - a stored role younger than 5 minutes is used without calling Roblox at all
//    (far fewer requests, shared by every server instance), and
//  - if Roblox can't answer, the stored role is used, however old it is.
//
// `info` (optional) receives { source } so diagnostics can say where it came from.
const FRESH_MS = 5 * 60 * 1000;

export async function resolveGroupRole(user, info = {}) {
  if (!user) return null;
  const hasColumn = user.group_role !== undefined; // false until schema_profiles.sql has been run

  if (hasColumn && user.group_role && user.group_role_at) {
    if (Date.now() - new Date(user.group_role_at).getTime() < FRESH_MS) {
      info.source = "stored (fresh)";
      return user.group_role;
    }
  }

  const live = await getGroupRole(user.roblox_id);
  if (live !== null) {
    info.source = "roblox (live)";
    if (hasColumn) {
      await supabase.from("users").update({ group_role: live, group_role_at: new Date().toISOString() }).eq("id", user.id);
    }
    return live;
  }

  info.source = user.group_role ? "stored (Roblox didn't answer)" : "none (Roblox didn't answer and nothing stored)";
  return user.group_role ?? null;
}
