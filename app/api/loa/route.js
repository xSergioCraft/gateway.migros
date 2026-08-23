import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { verifySession, SESSION_COOKIE } from "@/lib/jwt";
import { getGroupRole } from "@/lib/roblox";
import { enqueueChannelNotification } from "@/lib/notify";
import { buildLoaChannelMessage } from "@/lib/messageTemplates";
import { logAudit } from "@/lib/audit";
import { getStaffPermissions, hasPermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export async function POST(req) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token && verifySession(token);
  if (!session) return NextResponse.json({ error: "Log in to submit an LOA request." }, { status: 401 });

  const { startDate, endDate, reason } = await req.json();
  if (!startDate || !endDate || !reason?.trim()) {
    return NextResponse.json({ error: "Missing fields." }, { status: 400 });
  }
  if (new Date(endDate) < new Date(startDate)) {
    return NextResponse.json({ error: "End date can't be before the start date." }, { status: 400 });
  }

  const { data: user } = await supabase.from("users").select("*").eq("id", session.userId).maybeSingle();
  if (!user) return NextResponse.json({ error: "Account not found." }, { status: 404 });

  const rank = await getGroupRole(user.roblox_id);

  const permissions = await getStaffPermissions(supabase, { robloxUsername: user.roblox_username, groupRole: rank });
  if (!hasPermission(permissions, "loa.request")) {
    return NextResponse.json({ error: "You don't have permission to submit LOA requests." }, { status: 403 });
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
