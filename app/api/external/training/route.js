import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { LOCK_COUNT, OPEN_MINUTES_HIGH_RANK, TRAINING_MINUTES } from "@/lib/trainingHub";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Called by the in-game Training Hub: upcoming trainings and whether each is full.
export async function GET() {
  const now = Date.now();
  const { data, error } = await supabase
    .from("sessions")
    .select("*")
    .eq("type", "training")
    .eq("cancelled", false)
    .gt("starts_at", new Date(now - TRAINING_MINUTES * 60000).toISOString())
    .order("starts_at", { ascending: true })
    .limit(8);
  if (error) {
    console.error("external/training list failed", error);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
  const trainings = (data || [])
    .filter((s) => s.status_override !== "completed")
    .map((s) => ({
      id: s.id,
      title: s.title,
      host: s.host_username,
      secondsToStart: Math.round((new Date(s.starts_at).getTime() - now) / 1000),
      full: Boolean(s.locked_at),
    }));
  return NextResponse.json({ trainings });
}

// Called by the Roblox server every few seconds with the number of players of
// rank 12 and below. The current training is full while that number is 10 or more.
export async function POST(req) {
  const body = await req.json().catch(() => null);
  const count = Number(body?.count);
  if (!Number.isInteger(count) || count < 0) {
    return NextResponse.json({ error: "Invalid count" }, { status: 400 });
  }

  const now = Date.now();
  const { data: sessions, error } = await supabase
    .from("sessions")
    .select("*")
    .eq("type", "training")
    .eq("cancelled", false)
    .gt("starts_at", new Date(now - TRAINING_MINUTES * 60000).toISOString())
    .lte("starts_at", new Date(now + OPEN_MINUTES_HIGH_RANK * 60000).toISOString())
    .order("starts_at", { ascending: true });
  if (error) {
    console.error("external/training failed", error);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }

  const session = (sessions || []).find((s) => s.status_override !== "completed");
  if (!session) return NextResponse.json({ active: false });

  const full = count >= LOCK_COUNT;
  const lockedAt = full ? session.locked_at || new Date(now).toISOString() : null;
  if (full !== Boolean(session.locked_at)) {
    const { error: lockError } = await supabase.from("sessions").update({ locked_at: lockedAt }).eq("id", session.id);
    if (lockError) {
      console.error("external/training lock failed", lockError);
      return NextResponse.json({ error: "Database error" }, { status: 500 });
    }
  }

  const start = new Date(session.starts_at).getTime();
  return NextResponse.json({
    active: true,
    sessionId: session.id,
    secondsToStart: Math.round((start - now) / 1000),
    // Only "full". The Roblox script handles the start-time lock itself.
    locked: Boolean(lockedAt),
  });
}