import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { hasAnyAccountsPermission } from "@/lib/permissions";
import { activeRestriction, effectivePresence, isHidden, lockedFieldIds } from "@/lib/profile";
import { getBadgesByUser, readProfile } from "@/lib/profileServer";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasAnyAccountsPermission(ctx.permissions)) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const [{ data, error }, badgeMap] = await Promise.all([
    supabase
      .from("users")
      .select("id, roblox_username, roblox_id, verified, created_at, last_seen_at, profile, profile_mod")
      .order("roblox_username", { ascending: true }),
    getBadgesByUser(),
  ]);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const accounts = (data || []).map((u) => {
    const profile = readProfile(u);
    const restriction = activeRestriction(u.profile_mod);
    return {
      id: u.id,
      roblox_username: u.roblox_username,
      roblox_id: u.roblox_id,
      verified: u.verified,
      created_at: u.created_at,
      displayName: profile.displayName,
      customAvatarUrl: profile.avatarMode === "custom" ? profile.avatarUrl : "",
      presence: effectivePresence(profile.status, u.last_seen_at),
      lastSeenAt: u.last_seen_at,
      badges: (badgeMap.get(u.id) || []).map(({ id, slug, name, icon, color, display }) => ({ id, slug, name, icon, color, display })),
      lockedFields: lockedFieldIds(u.profile_mod),
      restrictedUntil: restriction?.until || null,
      hidden: isHidden(u.profile_mod),
    };
  });

  return NextResponse.json({ accounts });
}
