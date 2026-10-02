import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { verifySession, SESSION_COOKIE } from "@/lib/jwt";
import { getAvatarUrl, getGroupRole } from "@/lib/roblox";
import { normalizeSettings } from "@/lib/userSettings";

export async function GET(req) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token && verifySession(token);
  if (!session) return NextResponse.json({ user: null });

  const { data: user } = await supabase
    .from("users")
    .select("*")
    .eq("id", session.userId)
    .maybeSingle();

  if (!user) return NextResponse.json({ user: null });

  const [avatarUrl, role, { data: applications }, { data: loaRequests }] = await Promise.all([
    getAvatarUrl(user.roblox_id),
    getGroupRole(user.roblox_id),
    supabase
      .from("applications")
      .select("job_slug, status, submitted_at")
      .eq("user_id", user.id)
      .order("submitted_at", { ascending: false }),
    supabase
      .from("loa_requests")
      .select("id, start_date, end_date, status, submitted_at")
      .eq("user_id", user.id)
      .order("submitted_at", { ascending: false }),
  ]);

  return NextResponse.json({
    user: {
      robloxId: user.roblox_id,
      username: user.roblox_username,
      avatarUrl,
      role: role || "Not in group",
      applications: applications || [],
      loaRequests: loaRequests || [],
      discordUserId: user.discord_user_id || "",
      settings: normalizeSettings(user.settings),
    },
  });
}
