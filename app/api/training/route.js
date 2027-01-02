import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { verifySession, SESSION_COOKIE } from "@/lib/jwt";
import { getGroupRank, trainingState, TRAINING_MINUTES } from "@/lib/trainingHub";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Upcoming trainings for the Training Hub. The join link is only sent to a
// signed-in user whose join window is open.
export async function GET(req) {
  const cutoff = new Date(Date.now() - TRAINING_MINUTES * 60000).toISOString();
  const { data: sessions, error } = await supabase
    .from("sessions")
    .select("*")
    .eq("type", "training")
    .eq("cancelled", false)
    .gte("starts_at", cutoff)
    .order("starts_at", { ascending: true })
    .limit(20);
  if (error) {
    console.error("training GET failed", error);
    return NextResponse.json({ error: "Couldn't load trainings." }, { status: 500 });
  }

  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const auth = token && verifySession(token);
  let user = null;
  if (auth) {
    const { data } = await supabase.from("users").select("roblox_id").eq("id", auth.userId).maybeSingle();
    user = data;
  }
  const rank = user ? await getGroupRank(user.roblox_id) : 0;
  const joinUrl = process.env.TRAINING_JOIN_URL || null;

  const trainings = (sessions || [])
    .map((s) => {
      const state = trainingState(s, rank);
      return {
        id: s.id,
        title: s.title,
        description: s.description || "",
        hostUsername: s.host_username,
        coHosts: s.co_hosts || [],
        startsAt: s.starts_at,
        delayed: s.status_override === "delayed",
        ...state,
        joinUrl: user && state.canJoin ? joinUrl : null,
      };
    })
    .filter((t) => !t.ended);

  return NextResponse.json({ trainings, signedIn: Boolean(user) });
}