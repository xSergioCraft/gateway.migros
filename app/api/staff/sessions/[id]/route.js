import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { levelAtLeast } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function PATCH(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx || !levelAtLeast(ctx.level, "manager")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const body = await req.json();
  const updates = { updated_at: new Date().toISOString() };
  let action = "session_edited";

  if (body.action === "cancel") {
    updates.cancelled = true;
    action = "session_cancelled";
  } else if (body.action === "reinstate") {
    updates.cancelled = false;
    action = "session_reinstated";
  } else {
    // regular field edit
    if (body.title) updates.title = body.title;
    if (body.hostUsername) updates.host_username = body.hostUsername;
    if (body.coHosts) updates.co_hosts = body.coHosts;
    if (body.startsAt) updates.starts_at = new Date(body.startsAt).toISOString();
    if (body.durationMinutes) updates.duration_minutes = body.durationMinutes;
    if (body.capacity !== undefined) updates.capacity = body.capacity || null;
  }

  const { data, error } = await supabase
    .from("sessions")
    .update(updates)
    .eq("id", params.id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action,
    target: params.id,
    details: body,
  });

  return NextResponse.json({ session: data });
}

export async function DELETE(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx || !levelAtLeast(ctx.level, "manager")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { error } = await supabase.from("sessions").delete().eq("id", params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "session_deleted",
    target: params.id,
  });

  return NextResponse.json({ success: true });
}

export async function GET(req, { params }) {
  // Staff detail view: who RSVP'd
  const ctx = await getStaffContext(req);
  if (!ctx || !levelAtLeast(ctx.level, "reviewer")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { data: rsvps } = await supabase
    .from("session_rsvps")
    .select("users(roblox_username)")
    .eq("session_id", params.id);

  return NextResponse.json({ attendees: (rsvps || []).map((r) => r.users?.roblox_username).filter(Boolean) });
}
