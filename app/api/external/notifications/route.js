import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { effectiveStatus } from "@/lib/sessions";
import { enqueueForSessionSubscribers } from "@/lib/notify";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const BATCH_SIZE = 3; // keep this small and poll often - see README section 10

async function detectTransitions() {
  const cutoff = new Date(Date.now() - 6 * 60 * 60000).toISOString();
  const { data: sessions } = await supabase
    .from("sessions")
    .select("*")
    .eq("cancelled", false)
    .gte("starts_at", cutoff)
    .limit(50);

  for (const s of sessions || []) {
    const status = effectiveStatus(s);
    if (status === "scheduled") continue; // nothing to announce yet
    if (s.last_notified_status === status) continue; // already handled this transition

    if (status === "in_progress" && s.last_notified_status !== "in_progress") {
      await enqueueForSessionSubscribers(supabase, s.id, `▶️ **${s.title}** is starting now!`, "sessionStart");
    } else if (status === "completed" && s.last_notified_status === "in_progress") {
      await enqueueForSessionSubscribers(supabase, s.id, `✅ **${s.title}** has ended. Thanks for joining!`, "sessionEnd");
    }

    await supabase.from("sessions").update({ last_notified_status: status }).eq("id", s.id);
  }
}

export async function GET(req) {
  const url = new URL(req.url);
  const key = url.searchParams.get("key") || req.headers.get("x-api-key");
  if (!process.env.EXTERNAL_API_KEY || key !== process.env.EXTERNAL_API_KEY) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await detectTransitions();

  const { data: pending } = await supabase
    .from("notification_queue")
    .select("*")
    .eq("sent", false)
    .order("created_at", { ascending: true })
    .limit(BATCH_SIZE);

  if (pending?.length) {
    await supabase.from("notification_queue").update({ sent: true }).in("id", pending.map((n) => n.id));
  }

  const flat = {};
  for (let i = 0; i < BATCH_SIZE; i++) {
    const n = pending?.[i];
    flat[`notification${i + 1}`] = n
      ? { discordUserId: n.discord_user_id || "", channelId: n.channel_id || "", message: n.message }
      : { discordUserId: "", channelId: "", message: "" };
  }

  return NextResponse.json({ count: pending?.length || 0, ...flat });
}
