import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { hasPermission, canEditSession, canHostSessionType } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";
import { enqueueForSessionSubscribers } from "@/lib/notify";
import { sessionDuration, startsOnFullHour } from "@/lib/sessionRules";

export const dynamic = "force-dynamic";

export async function PATCH(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "sessions.manage")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { data: before } = await supabase.from("sessions").select("*").eq("id", params.id).maybeSingle();
  if (!before) return NextResponse.json({ error: "Session not found." }, { status: 404 });

  if (!canEditSession(ctx.permissions, ctx.username, before)) {
    return NextResponse.json(
      { error: "Only the host, a co-host, or someone with the \"Edit all sessions\" permission can edit this session." },
      { status: 403 }
    );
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
  } else if (body.action === "set_status") {
    if (body.status !== null && !["scheduled", "in_progress", "completed", "delayed"].includes(body.status)) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }
    updates.status_override = body.status || null;
    action = "session_status_overridden";
  } else {
    // Full field edit: every field of the session can be changed.
    if (body.type !== undefined && body.type !== before.type) {
      if (!["training", "shift", "event", "promotional_shift"].includes(body.type)) {
        return NextResponse.json({ error: "Invalid session type." }, { status: 400 });
      }
      if (!hasPermission(ctx.permissions, "sessions.edit_all") && !canHostSessionType(ctx.permissions, body.type)) {
        return NextResponse.json(
          { error: `You don't have permission to host a "${body.type}" session.` },
          { status: 403 }
        );
      }
      updates.type = body.type;
    }
    if (body.title !== undefined) {
      const title = String(body.title).trim();
      if (!title) return NextResponse.json({ error: "Title can't be empty." }, { status: 400 });
      updates.title = title;
    }
    if (body.description !== undefined) updates.description = String(body.description || "").trim() || null;
    if (body.hostUsername !== undefined) {
      const host = String(body.hostUsername).trim().replace(/^@/, "");
      if (!host) return NextResponse.json({ error: "Host can't be empty." }, { status: 400 });
      updates.host_username = host;
    }
    if (body.coHosts !== undefined) {
      updates.co_hosts = (Array.isArray(body.coHosts) ? body.coHosts : [])
        .map((c) => String(c).trim().replace(/^@/, ""))
        .filter(Boolean);
    }
    if (body.startsAt !== undefined) {
      const d = new Date(body.startsAt);
      if (isNaN(d.getTime())) return NextResponse.json({ error: "Invalid date/time." }, { status: 400 });
      if (!startsOnFullHour(d)) {
        return NextResponse.json({ error: "Sessions must start on the hour." }, { status: 400 });
      }
      updates.starts_at = d.toISOString();
    }
    const effectiveType = updates.type || before.type;
    if (effectiveType === "shift" || body.durationMinutes !== undefined || updates.type !== undefined) {
      const duration = sessionDuration(effectiveType, body.durationMinutes ?? before.duration_minutes);
      if (duration === null) {
        return NextResponse.json({ error: "Duration must be at least 1 minute." }, { status: 400 });
      }
      updates.duration_minutes = duration;
    }
    if (body.capacity !== undefined) {
      const cap = body.capacity === null || body.capacity === "" ? null : Number(body.capacity);
      if (cap !== null && (!Number.isFinite(cap) || cap < 1)) {
        return NextResponse.json({ error: "Capacity must be a positive number, or empty for unlimited." }, { status: 400 });
      }
      updates.capacity = cap === null ? null : Math.round(cap);
    }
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
      `❌ **${data.title}** has been cancelled. Sorry for the short notice!`,
      "sessionChanges"
    );
  } else if (action === "session_status_overridden" && body.status === "delayed" && before?.status_override !== "delayed") {
    await enqueueForSessionSubscribers(
      supabase,
      params.id,
      `⏳ **${data.title}** has been delayed. We'll update you once we have a new time.`,
      "sessionChanges"
    );
  } else if (
    action === "session_edited" &&
    before &&
    updates.starts_at &&
    new Date(updates.starts_at).getTime() !== new Date(before.starts_at).getTime()
  ) {
    const when = new Date(data.starts_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
    await enqueueForSessionSubscribers(
      supabase,
      params.id,
      `⏰ **${data.title}** has been rescheduled. New time: ${when}.`,
      "sessionChanges"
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

  const { data: existing } = await supabase.from("sessions").select("*").eq("id", params.id).maybeSingle();
  if (!existing) return NextResponse.json({ error: "Session not found." }, { status: 404 });
  if (!canEditSession(ctx.permissions, ctx.username, existing)) {
    return NextResponse.json(
      { error: "Only the host, a co-host, or someone with the \"Edit all sessions\" permission can delete this session." },
      { status: 403 }
    );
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
