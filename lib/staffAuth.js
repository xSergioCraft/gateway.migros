import { supabase } from "@/lib/supabase";
import { verifySession, SESSION_COOKIE } from "@/lib/jwt";
import { resolveGroupRole } from "@/lib/groupRole";
import { getStaffPermissions } from "@/lib/permissions";

// Same as getStaffContext, but also says WHY there is no context, so the UI
// (and /api/account/diagnostics) can tell "Roblox didn't answer" apart from
// "you really have no permissions".
//   reason: "no_session" | "no_user" | "role_unavailable" | "no_permissions" | null
export async function getStaffContextDetailed(req) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token && verifySession(token);
  if (!session) return { ctx: null, reason: "no_session" };

  const { data: user } = await supabase.from("users").select("*").eq("id", session.userId).maybeSingle();
  if (!user) return { ctx: null, reason: "no_user" };

  const info = {};
  const role = await resolveGroupRole(user, info);
  const permissions = await getStaffPermissions(supabase, { robloxUsername: user.roblox_username, groupRole: role });
  if (permissions.size === 0) {
    return { ctx: null, reason: role === null ? "role_unavailable" : "no_permissions", role, roleSource: info.source };
  }
  return {
    ctx: { userId: user.id, robloxId: user.roblox_id, username: user.roblox_username, role, permissions },
    reason: null,
    role,
    roleSource: info.source,
  };
}

// Returns null if the request isn't logged in, or isn't granted any staff
// permission at all. Otherwise { userId, robloxId, username, role, permissions }
// where permissions is a Set of permission keys.
export async function getStaffContext(req) {
  return (await getStaffContextDetailed(req)).ctx;
}
