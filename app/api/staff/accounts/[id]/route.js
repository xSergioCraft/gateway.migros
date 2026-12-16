import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getAvatarUrl } from "@/lib/roblox";
import { resolveGroupRole } from "@/lib/groupRole";
import { getStaffContext } from "@/lib/staffAuth";
import { hasAnyAccountsPermission } from "@/lib/permissions";
import { activeRestriction, isHidden } from "@/lib/profile";
import { buildCard, getBadgesByUser, readProfile } from "@/lib/profileServer";

export const dynamic = "force-dynamic";

const HISTORY_ACTIONS = [
  "badge_awarded", "badge_revoked", "profile_cleared", "profile_restricted",
  "profile_unrestricted", "profile_hidden", "profile_unhidden", "account_verification_reset",
];

// Everything the account manager modal needs for one person.
export async function GET(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasAnyAccountsPermission(ctx.permissions)) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { data: user } = await supabase.from("users").select("*").eq("id", params.id).maybeSingle();
  if (!user) return NextResponse.json({ error: "Account not found." }, { status: 404 });

  const [robloxAvatarUrl, role, badgeMap, { data: history }] = await Promise.all([
    getAvatarUrl(user.roblox_id),
    resolveGroupRole(user),
    getBadgesByUser(user.id),
    supabase
      .from("audit_log")
      .select("id, actor_username, action, details, created_at")
      .eq("target", user.roblox_username)
      .in("action", HISTORY_ACTIONS)
      .order("created_at", { ascending: false })
      .limit(40),
  ]);

  const badges = badgeMap.get(user.id) || [];
  const mod = user.profile_mod || {};
  return NextResponse.json({
    account: {
      id: user.id,
      username: user.roblox_username,
      robloxId: user.roblox_id,
      verified: user.verified,
      createdAt: user.created_at,
      lastSeenAt: user.last_seen_at,
      role: role || "Not in group",
    },
    // The card as other members see it (it honours the owner's privacy toggles).
    card: buildCard(user, badges, { robloxAvatarUrl, role }),
    profile: readProfile(user),
    badges,
    moderation: {
      restriction: activeRestriction(mod),
      hidden: isHidden(mod) ? mod.hidden : null,
    },
    history: history || [],
  });
}
