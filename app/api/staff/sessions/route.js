import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { hasPermission, canHostSessionType, canEditSession } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";
import { shapeSession } from "@/lib/sessions";
import { sessionDuration, startsOnFullHour } from "@/lib/sessionRules";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "sessions.manage")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { data: sessions, error } = await supabase
    .from("sessions")
    .select("*")
    .order("starts_at", { ascending: false })
    .limit(200);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const ids = (sessions || []).map((s) => s.id);
  let counts = {};
  if (ids.length) {
    const { data: rsvps } = await supabase
      .from("session_rsvps")
      .select("session_id")
      .in("session_id", ids);
    (rsvps || []).forEach((r) => { counts[r.session_id] = (counts[r.session_id] || 0) + 1; });
  }

  return NextResponse.json({ sessions: (sessions || []).map((s) => shapeSession(s, counts[s.id], canEditSession(ctx.permissions, ctx.username, s))) });
}

export async function POST(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "sessions.manage")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const body = await req.json();
  const { type, title, description, hostUsername, coHosts, startsAt, durationMinutes } = body;

  if (!type || !title || !hostUsername || !startsAt) {
    return NextResponse.json({ error: "Missing fields." }, { status: 400 });
  }
  if (!["training", "shift", "event", "promotional_shift"].includes(type)) {
    return NextResponse.json({ error: "Invalid session type." }, { status: 400 });
  }
  if (!startsOnFullHour(startsAt)) {
    return NextResponse.json({ error: "Sessions must start on the hour." }, { status: 400 });
  }
  const duration = sessionDuration(type, durationMinutes);
  if (duration === null) {
    return NextResponse.json({ error: "Duration must be at least 1 minute." }, { status: 400 });
  }

  if (!canHostSessionType(ctx.permissions, type)) {
    return NextResponse.json(
      { error: `You don't have permission to host a "${type}" session.` },
      { status: 403 }
    );
  }

  // First session ever for this person: they must confirm the sessions guides.
  const staffId = String(ctx.robloxId || ctx.username);
  const { data: ack, error: ackError } = await supabase
    .from("session_guide_acks")
    .select("staff_id")
    .eq("staff_id", staffId)
    .maybeSingle();
  if (ackError) return NextResponse.json({ error: ackError.message }, { status: 500 });
  if (!ack) {
    if (body.acknowledgeGuides !== true) {
      return NextResponse.json(
        { error: "Confirm that you have read the sessions guides first.", code: "guides_required" },
        { status: 403 }
      );
    }
    const { error: saveError } = await supabase
      .from("session_guide_acks")
      .upsert({ staff_id: staffId, username: ctx.username });
    if (saveError) return NextResponse.json({ error: saveError.message }, { status: 500 });
  }

  const { data, error } = await supabase
    .from("sessions")
    .insert({
      type,
      title,
      description: description || null,
      host_username: hostUsername,
      co_hosts: coHosts || [],
      starts_at: new Date(startsAt).toISOString(),
      duration_minutes: duration,
      created_by: ctx.username,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "session_created",
    target: data.id,
    details: { title, type, startsAt },
  });

  return NextResponse.json({ session: data });
}