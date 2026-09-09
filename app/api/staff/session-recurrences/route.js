import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { hasPermission, canHostSessionType } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";
import { ensureRecurringSessionsGenerated } from "@/lib/recurrence";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "sessions.manage")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { data, error } = await supabase
    .from("session_recurrences")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ recurrences: data || [] });
}

export async function POST(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "sessions.manage")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const body = await req.json();
  const { type, title, hostUsername, coHosts, dayOfWeek, timeOfDay, durationMinutes, capacity } = body;

  if (!type || !title || !hostUsername || dayOfWeek === undefined || !timeOfDay) {
    return NextResponse.json({ error: "Missing fields." }, { status: 400 });
  }
  if (!canHostSessionType(ctx.permissions, type)) {
    return NextResponse.json({ error: `You don't have permission to host a "${type}" session.` }, { status: 403 });
  }
  if (!/^\d{2}:\d{2}$/.test(timeOfDay)) {
    return NextResponse.json({ error: "Time must be in HH:MM format." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("session_recurrences")
    .insert({
      type,
      title,
      host_username: hostUsername,
      co_hosts: coHosts || [],
      day_of_week: dayOfWeek,
      time_of_day: timeOfDay,
      duration_minutes: durationMinutes || 60,
      capacity: capacity || null,
      created_by: ctx.username,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Generate this recurrence's first occurrences right away instead of
  // waiting for the next time someone loads the schedule.
  await ensureRecurringSessionsGenerated(supabase);

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "recurring_session_created",
    target: data.id,
    details: { title, type, dayOfWeek, timeOfDay },
  });

  return NextResponse.json({ recurrence: data });
}
