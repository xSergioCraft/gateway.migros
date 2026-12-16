import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { verifySession, SESSION_COOKIE } from "@/lib/jwt";
import { getAvatarUrl } from "@/lib/roblox";
import { resolveGroupRole } from "@/lib/groupRole";
import { normalizeSettings } from "@/lib/userSettings";
import { buildCard, getBadgesByUser, readProfile } from "@/lib/profileServer";
import { activeRestriction, isHidden, lockedFieldIds } from "@/lib/profile";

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

  const nowIso = new Date().toISOString();
  const [avatarUrl, role, { data: applications }, { data: loaRequests }, badgeMap] = await Promise.all([
    getAvatarUrl(user.roblox_id),
    resolveGroupRole(user),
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
    getBadgesByUser(user.id),
    supabase.from("users").update({ last_seen_at: nowIso }).eq("id", user.id),
  ]);

  const profile = readProfile(user);
  const badges = badgeMap.get(user.id) || [];
  const restriction = activeRestriction(user.profile_mod);
  const card = buildCard({ ...user, last_seen_at: nowIso }, badges, { robloxAvatarUrl: avatarUrl, role });

  return NextResponse.json({
    user: {
      robloxId: user.roblox_id,
      createdAt: user.created_at,
      username: user.roblox_username,
      avatarUrl: card.avatarUrl || avatarUrl,
      robloxAvatarUrl: avatarUrl,
      profile,
      card,
      badges, // everything the person owns (the card only shows what they left visible)
      profileMod: {
        lockedFields: lockedFieldIds(user.profile_mod),
        until: restriction?.until || null,
        reason: restriction?.reason || "",
        hidden: isHidden(user.profile_mod),
        hiddenReason: user.profile_mod?.hidden?.reason || "",
      },
      role: role || "Not in group",
      applications: applications || [],
      loaRequests: loaRequests || [],
      discordUserId: user.discord_user_id || "",
      settings: normalizeSettings(user.settings),
    },
  });
}
