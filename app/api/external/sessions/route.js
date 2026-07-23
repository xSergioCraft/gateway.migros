import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { shapeSession } from "@/lib/sessions";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Called by the Discord bot (BotGhost "Send an API Request" block) and by
// the Roblox game (HttpService:GetAsync). Both must send the key either as
// ?key=... or as a header x-api-key: ...
export async function GET(req) {
  const url = new URL(req.url);
  const key = url.searchParams.get("key") || req.headers.get("x-api-key");

  if (!process.env.EXTERNAL_API_KEY || key !== process.env.EXTERNAL_API_KEY) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const cutoff = new Date(Date.now() - 3 * 60 * 60000).toISOString();
  const { data: sessions, error } = await supabase
    .from("sessions")
    .select("*")
    .eq("cancelled", false)
    .gte("starts_at", cutoff)
    .order("starts_at", { ascending: true })
    .limit(25);

  if (error) {
    console.error("external/sessions failed", error);
    return NextResponse.json({ sessions: [] });
  }

  const ids = (sessions || []).map((s) => s.id);
  let counts = {};
  if (ids.length) {
    const { data: rsvps } = await supabase
      .from("session_rsvps")
      .select("session_id")
      .in("session_id", ids);
    (rsvps || []).forEach((r) => { counts[r.session_id] = (counts[r.session_id] || 0) + 1; });
  }

  // Flat, simple shape on purpose - easy to read from BotGhost variables and
  // from Roblox Lua without any nested parsing gymnastics.
  const sessionsOut = (sessions || []).map((s) => {
    const shaped = shapeSession(s, counts[s.id]);
    return {
      id: shaped.id,
      type: shaped.type,
      title: shaped.title,
      host: shaped.hostUsername,
      coHosts: shaped.coHosts.join(", "),
      startsAt: shaped.startsAt,
      durationMinutes: shaped.durationMinutes,
      capacityText: shaped.capacity != null ? `${shaped.rsvpCount}/${shaped.capacity}` : `${shaped.rsvpCount}`,
      status: shaped.status,
      minutesUntilStart: shaped.minutesUntilStart,
    };
  });

  return NextResponse.json({ sessions: sessionsOut, generatedAt: new Date().toISOString() });
}
