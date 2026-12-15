import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { hasPermission } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";
import { validateBadgeInput } from "@/lib/badgeValidation";
import { deleteMediaByUrl } from "@/lib/profileServer";

export const dynamic = "force-dynamic";

export async function PATCH(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "badges.manage")) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

  const { data: before } = await supabase.from("badges").select("*").eq("id", params.id).maybeSingle();
  if (!before) return NextResponse.json({ error: "Badge not found." }, { status: 404 });

  const body = await req.json().catch(() => null);
  const v = validateBadgeInput(body);
  if (v.error) return NextResponse.json({ error: v.error }, { status: 400 });
  if (!Object.keys(v.value).length) return NextResponse.json({ error: "Nothing to change." }, { status: 400 });

  const { data, error } = await supabase.from("badges").update(v.value).eq("id", params.id).select().maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (v.value.icon !== undefined && before.icon !== v.value.icon) await deleteMediaByUrl(before.icon, "badges");
  await logAudit(supabase, { actorUsername: ctx.username, actorRobloxId: ctx.robloxId, action: "badge_updated", target: before.slug, details: v.value });
  return NextResponse.json({ badge: data });
}

export async function DELETE(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "badges.manage")) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

  const { data: before } = await supabase.from("badges").select("*").eq("id", params.id).maybeSingle();
  if (!before) return NextResponse.json({ error: "Badge not found." }, { status: 404 });

  const { error } = await supabase.from("badges").delete().eq("id", params.id); // user_badges rows cascade
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await deleteMediaByUrl(before.icon, "badges");
  await logAudit(supabase, { actorUsername: ctx.username, actorRobloxId: ctx.robloxId, action: "badge_deleted", target: before.slug, details: { name: before.name } });
  return NextResponse.json({ success: true });
}
