import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import {
  PASSWORD_CHANGE_COOKIE,
  SESSION_COOKIE,
  verifyPasswordChangeSession,
  verifySession,
} from "@/lib/jwt";
import { getAvatarUrl, getGroupRole } from "@/lib/roblox";
import { normalizeSettings } from "@/lib/userSettings";

export async function GET(req) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token && verifySession(token);
  if (!session) {
    const passwordChangeToken = req.cookies.get(PASSWORD_CHANGE_COOKIE)?.value;
    const passwordChangeSession = passwordChangeToken && verifyPasswordChangeSession(passwordChangeToken);
    if (!passwordChangeSession) return NextResponse.json({ user: null });

    const { data: user, error } = await supabase
      .from("users")
      .select("roblox_username, verified, force_password_change")
      .eq("id", passwordChangeSession.userId)
      .eq("roblox_id", passwordChangeSession.robloxId)
      .maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (user?.verified && user.force_password_change) {
      return NextResponse.json({
        user: null,
        passwordChangeRequired: true,
        username: user.roblox_username,
      });
    }

    const res = NextResponse.json({ user: null });
    res.cookies.set(PASSWORD_CHANGE_COOKIE, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/auth",
      maxAge: 0,
    });
    return res;
  }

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
