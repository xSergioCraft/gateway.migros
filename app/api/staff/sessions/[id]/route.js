import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { hasPermission } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";
import { enqueueForSessionSubscribers } from "@/lib/notify";

export const dynamic = "force-dynamic";

export async function PATCH(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "sessions.manage")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { data: before } = await supabase.from("sessions").select("*").eq("id", params.id).maybeSingle();

  const body = await req.json();
  const updates = { updated_at: new Date().toISOString() };
  let action = "session_edited";

  if (body.action === "cancel") {
    updates.cancelled = true;
    action = "session_cancelled";
  } else if (body.action === "reinstate") {
    updates.cancelled = false;
    action = "session_reinstated";
  } else if (body.action === "set_status") {
    if (body.status !== null && !["scheduled", "in_progress", "completed", "delayed"].includes(body.status)) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }
    updates.status_override = body.status || null;
    action = "session_status_overridden";
  } else {
    // regular field edit
    if (body.title) updates.title = body.title;
    if (body.description !== undefined) updates.description = body.description || null;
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

  if (action === "session_cancelled" && before && !before.cancelled) {
    await enqueueForSessionSubscribers(
      supabase,
      params.id,
      `❌ **${data.title}** has been cancelled. Sorry for the short notice!`
    );
  } else if (action === "session_status_overridden" && body.status === "delayed" && before?.status_override !== "delayed") {
    await enqueueForSessionSubscribers(
      supabase,
      params.id,
      `⏳ **${data.title}** has been delayed. We'll update you once we have a new time.`
    );
  } else if (
    action === "session_edited" &&
    before &&
    body.startsAt &&
    new Date(body.startsAt).getTime() > new Date(before.starts_at).getTime()
  ) {
    const when = new Date(data.starts_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
    await enqueueForSessionSubscribers(
      supabase,
      params.id,
      `⏰ **${data.title}** has been rescheduled. New time: ${when}.`
    );
  }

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
  if (!ctx || !hasPermission(ctx.permissions, "sessions.manage")) {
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
  if (!ctx || !hasPermission(ctx.permissions, "sessions.manage")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { data: rsvps } = await supabase
    .from("session_rsvps")
    .select("users(roblox_username)")
    .eq("session_id", params.id);

  return NextResponse.json({ attendees: (rsvps || []).map((r) => r.users?.roblox_username).filter(Boolean) });
}
