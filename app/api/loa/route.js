import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { verifySession, SESSION_COOKIE } from "@/lib/jwt";
import { resolveGroupRole } from "@/lib/groupRole";
import { enqueueChannelNotification } from "@/lib/notify";
import { buildLoaChannelMessage } from "@/lib/messageTemplates";
import { logAudit } from "@/lib/audit";
import { getStaffPermissions, hasPermission } from "@/lib/permissions";
import { LOA_MAX_DURATION_DAYS, LOA_COOLDOWN_DAYS } from "@/lib/loaPolicy";

export const dynamic = "force-dynamic";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function POST(req) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token && verifySession(token);
  if (!session) return NextResponse.json({ error: "Log in to submit an LOA request." }, { status: 401 });

  const { startDate, endDate, reason } = await req.json();
  if (!startDate || !endDate || !reason?.trim()) {
    return NextResponse.json({ error: "Missing fields." }, { status: 400 });
  }

  const start = new Date(startDate + "T00:00:00Z");
  const end = new Date(endDate + "T00:00:00Z");
  if (isNaN(start) || isNaN(end)) {
    return NextResponse.json({ error: "Invalid dates." }, { status: 400 });
  }
  if (end < start) {
    return NextResponse.json({ error: "End date can't be before the start date." }, { status: 400 });
  }

  // Monday = 1, Sunday = 0 in UTC day-of-week.
  if (start.getUTCDay() !== 1) {
    return NextResponse.json({ error: "Your LOA must start on a Monday." }, { status: 400 });
  }
  if (end.getUTCDay() !== 0) {
    return NextResponse.json({ error: "Your LOA must end on a Sunday." }, { status: 400 });
  }

  const durationDays = Math.round((end - start) / DAY_MS) + 1;
  if (durationDays > LOA_MAX_DURATION_DAYS) {
    return NextResponse.json(
      { error: `A single LOA can be at most ${LOA_MAX_DURATION_DAYS} days. Longer breaks should be discussed with Human Resources directly.` },
      { status: 400 }
    );
  }

  const { data: user } = await supabase.from("users").select("*").eq("id", session.userId).maybeSingle();
  if (!user) return NextResponse.json({ error: "Account not found." }, { status: 404 });

  const rank = await resolveGroupRole(user);

  const permissions = await getStaffPermissions(supabase, { robloxUsername: user.roblox_username, groupRole: rank });
  if (!hasPermission(permissions, "loa.request")) {
    return NextResponse.json({ error: "You don't have permission to submit LOA requests." }, { status: 403 });
  }

  // Cooldown + "no stacking": look at this person's most recent non-rejected
  // request. Block if it's still pending, still active, or its cooldown
  // window (end date + LOA_COOLDOWN_DAYS) hasn't passed yet.
  const { data: recent } = await supabase
    .from("loa_requests")
    .select("status, start_date, end_date")
    .eq("user_id", user.id)
    .neq("status", "rejected")
    .order("submitted_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (recent) {
    if (recent.status === "pending") {
      return NextResponse.json({ error: "You already have a pending LOA request." }, { status: 409 });
    }
    const cooldownEnd = new Date(recent.end_date + "T00:00:00Z").getTime() + LOA_COOLDOWN_DAYS * DAY_MS;
    if (Date.now() < cooldownEnd) {
      const readyDate = new Date(cooldownEnd).toISOString().slice(0, 10);
      return NextResponse.json(
        { error: `You're still on LOA cooldown. You can submit a new request starting ${readyDate}.` },
        { status: 409 }
      );
    }
  }

  const { data: loa, error } = await supabase
    .from("loa_requests")
    .insert({
      user_id: user.id,
      rank_at_time: rank || "Unknown",
      start_date: startDate,
      end_date: endDate,
      reason: reason.trim(),
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await enqueueChannelNotification(
    supabase,
    process.env.LOA_DISCORD_CHANNEL_ID,
    buildLoaChannelMessage({ username: user.roblox_username, rank, startDate, endDate, reason: reason.trim() })
  );

  await logAudit(supabase, {
    actorUsername: user.roblox_username,
    actorRobloxId: user.roblox_id,
    action: "loa_submitted",
    target: loa.id,
    details: { startDate, endDate },
  });

  return NextResponse.json({ success: true, loa });
}
