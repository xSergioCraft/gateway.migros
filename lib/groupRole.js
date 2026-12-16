import { supabase } from "@/lib/supabase";
import { getGroupRole } from "@/lib/roblox";

// Live Roblox group role with a durable fallback.
//
// Roblox rate-limits shared server IPs (HTTP 429), and the in-memory cache in
// roblox.js is per serverless instance, so a cold instance can still get
// nothing back. That used to look like "you have no role", the whitelist
// matched nothing and staff got "Not authorized" at random. The last role we
// successfully saw is therefore also stored on the account (users.group_role),
// and is used whenever Roblox can't answer right now.
export async function resolveGroupRole(user) {
  if (!user) return null;
  const live = await getGroupRole(user.roblox_id);
  if (live !== null) {
    // `undefined` means the column doesn't exist yet (migration not run): skip.
    if (user.group_role !== undefined && user.group_role !== live) {
      await supabase.from("users").update({ group_role: live }).eq("id", user.id);
    }
    return live;
  }
  return user.group_role ?? null;
}
