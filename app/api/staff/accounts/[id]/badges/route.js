import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { canAwardBadge } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";
import { enqueueNotification } from "@/lib/notify";

export const dynamic = "force-dynamic";

async function load(ctx, params, badgeId) {
  const [{ data: user }, { data: badge }] = await Promise.all([
    supabase.from("users").select("id, roblox_username, discord_user_id").eq("id", params.id).maybeSingle(),
    supabase.from("badges").select("id, slug, name").eq("id", badgeId).maybeSingle(),
  ]);
  if (!user) return { error: NextResponse.json({ error: "Account not found." }, { status: 404 }) };
  if (!badge) return { error: NextResponse.json({ error: "Badge not found." }, { status: 404 }) };
  if (!canAwardBadge(ctx.permissions, badge.slug)) {
    return { error: NextResponse.json({ error: "You aren't allowed to award or revoke this badge." }, { status: 403 }) };
  }
  return { user, badge };
}

// Award a badge. Awarding one that's already there just updates the note.
export async function POST(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const { user, badge, error } = await load(ctx, params, body.badgeId);
  if (error) return error;

  const note = String(body.note || "").trim().slice(0, 200);
  const { error: dbErr } = await supabase
    .from("user_badges")
    .upsert({ user_id: user.id, badge_id: badge.id, awarded_by: ctx.username, note: note || null, awarded_at: new Date().toISOString() });
  if (dbErr) return NextResponse.json({ error: dbErr.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "badge_awarded",
    target: user.roblox_username,
    details: { badge: badge.slug, note: note || undefined },
  });
  await enqueueNotification(
    supabase,
    user.discord_user_id,
    `🏅 You received the **${badge.name}** badge on your Migros Corporation profile!`,
    "profileUpdates"
  );
  return NextResponse.json({ success: true });
}

export async function DELETE(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const { user, badge, error } = await load(ctx, params, body.badgeId);
  if (error) return error;

  const { error: dbErr } = await supabase.from("user_badges").delete().eq("user_id", user.id).eq("badge_id", badge.id);
  if (dbErr) return NextResponse.json({ error: dbErr.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "badge_revoked",
    target: user.roblox_username,
    details: { badge: badge.slug },
  });
  return NextResponse.json({ success: true });
}
