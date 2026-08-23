import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { logAudit } from "@/lib/audit";
import { hasPermission, sanitizePermissions } from "@/lib/permissions";

export async function PATCH(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "whitelist.manage")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { permissions } = await req.json();
  const cleanPermissions = sanitizePermissions(permissions);
  if (cleanPermissions.length === 0) {
    return NextResponse.json({ error: "Pick at least one permission (or remove the entry instead)." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("staff_whitelist")
    .update({ permissions: cleanPermissions })
    .eq("id", params.id)
    .select()
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "whitelist_updated",
    target: data?.match_value,
    details: { permissions: cleanPermissions },
  });

  return NextResponse.json({ entry: data });
}

export async function DELETE(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "whitelist.manage")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { data: entry } = await supabase.from("staff_whitelist").select("*").eq("id", params.id).maybeSingle();
  const { error } = await supabase.from("staff_whitelist").delete().eq("id", params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "whitelist_removed",
    target: entry?.match_value,
    details: { matchType: entry?.match_type, permissions: entry?.permissions },
  });

  return NextResponse.json({ success: true });
}
