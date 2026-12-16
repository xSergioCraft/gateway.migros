import { supabase } from "@/lib/supabase";
import { verifySession, SESSION_COOKIE } from "@/lib/jwt";
import { resolveGroupRole } from "@/lib/groupRole";
import { getStaffPermissions } from "@/lib/permissions";

// Returns null if the request isn't logged in, or isn't granted any staff
// permission at all. Otherwise { userId, robloxId, username, role, permissions }
// where permissions is a Set of permission keys.
export async function getStaffContext(req) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token && verifySession(token);
  if (!session) return null;

  const { data: user } = await supabase.from("users").select("*").eq("id", session.userId).maybeSingle();
  if (!user) return null;

  const role = await resolveGroupRole(user);
  const permissions = await getStaffPermissions(supabase, { robloxUsername: user.roblox_username, groupRole: role });
  if (permissions.size === 0) return null;

  return { userId: user.id, robloxId: user.roblox_id, username: user.roblox_username, role, permissions };
}
