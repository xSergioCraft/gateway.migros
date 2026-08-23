import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { hasPermission } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "maintenance.manage")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }
  const { data } = await supabase.from("maintenance_settings").select("*").eq("id", true).maybeSingle();
  return NextResponse.json({ settings: data });
}

export async function PATCH(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "maintenance.manage")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const body = await req.json();
  const updates = { updated_by: ctx.username, updated_at: new Date().toISOString() };
  if (typeof body.enabled === "boolean") updates.enabled = body.enabled;
  if ("scheduledStart" in body) updates.scheduled_start = body.scheduledStart ? new Date(body.scheduledStart).toISOString() : null;
  if ("scheduledEnd" in body) updates.scheduled_end = body.scheduledEnd ? new Date(body.scheduledEnd).toISOString() : null;
  if (typeof body.message === "string") updates.message = body.message;

  const { data, error } = await supabase
    .from("maintenance_settings")
    .update(updates)
    .eq("id", true)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "maintenance_updated",
    target: "maintenance_settings",
    details: body,
  });

  return NextResponse.json({ settings: data });
}
