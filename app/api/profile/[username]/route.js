import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getAvatarUrl } from "@/lib/roblox";
import { resolveGroupRole } from "@/lib/groupRole";
import { getStaffContext } from "@/lib/staffAuth";
import { hasPermission } from "@/lib/permissions";
import { isHidden } from "@/lib/profile";
import { buildCard, getBadgesByUser, getSessionUser, readProfile } from "@/lib/profileServer";

export const dynamic = "force-dynamic";

// Public profile card. Respects the owner's visibility setting and staff
// moderation (hidden profiles).
export async function GET(req, { params }) {
  const wanted = decodeURIComponent(params.username || "").trim().toLowerCase();
  if (!wanted || wanted.length > 40) return NextResponse.json({ error: "Profile not found." }, { status: 404 });

  const escaped = wanted.replace(/[\\%_]/g, (c) => "\\" + c);
  const { data: matches } = await supabase.from("users").select("*").ilike("roblox_username", escaped).limit(5);
  const user = (matches || []).find((u) => u.roblox_username.toLowerCase() === wanted);
  if (!user) return NextResponse.json({ error: "Profile not found." }, { status: 404 });

  const viewer = await getSessionUser(req);
  const isSelf = viewer?.id === user.id;
  if (!user.verified && !isSelf) return NextResponse.json({ error: "Profile not found." }, { status: 404 });

  const profile = readProfile(user);
  const hidden = isHidden(user.profile_mod);
  let notice = null;

  if (!isSelf) {
    const needsStaffCheck = hidden || profile.visibility === "private";
    if (profile.visibility === "members" && !viewer) {
      return NextResponse.json({ error: "Sign in to see this profile.", requiresLogin: true }, { status: 401 });
    }
    if (needsStaffCheck) {
      const ctx = await getStaffContext(req);
      if (!ctx || !hasPermission(ctx.permissions, "profiles.view_hidden")) {
        return NextResponse.json({ error: "This profile isn't available." }, { status: 404 });
      }
      notice = hidden ? "hidden-staff" : "private-staff";
    }
  } else if (hidden) {
    notice = "hidden-self";
  }

  const [robloxAvatarUrl, role, badgeMap] = await Promise.all([
    getAvatarUrl(user.roblox_id),
    resolveGroupRole(user),
    getBadgesByUser(user.id),
  ]);

  return NextResponse.json({
    card: buildCard(user, badgeMap.get(user.id) || [], { robloxAvatarUrl, role }),
    isSelf,
    notice,
  });
}
