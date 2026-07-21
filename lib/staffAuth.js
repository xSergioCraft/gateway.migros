import { supabase } from "@/lib/supabase";
import { verifySession, SESSION_COOKIE } from "@/lib/jwt";
import { getGroupRole } from "@/lib/roblox";
import { getStaffLevel } from "@/lib/permissions";

// Returns null if the request isn't logged in or isn't on the whitelist,
// otherwise { userId, robloxId, username, role, level }.
export async function getStaffContext(req) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token && verifySession(token);
  if (!session) return null;

  const { data: user } = await supabase.from("users").select("*").eq("id", session.userId).maybeSingle();
  if (!user) return null;

  const role = await getGroupRole(user.roblox_id);
  const level = await getStaffLevel(supabase, { robloxUsername: user.roblox_username, groupRole: role });
  if (!level) return null;

  return { userId: user.id, robloxId: user.roblox_id, username: user.roblox_username, role, level };
}
