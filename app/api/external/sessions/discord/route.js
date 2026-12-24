import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { shapeSession } from "@/lib/sessions";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function toDiscordTimestamp(startsAt, style) {
  const unixSeconds = Math.floor(new Date(startsAt).getTime() / 1000);
  return `<t:${unixSeconds}:${style}>`;
}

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
    console.error("external/sessions/discord failed", error);
    return NextResponse.json({ sessions: [] });
  }

  const ids = (sessions || []).map((session) => session.id);
  let counts = {};
  if (ids.length) {
    const { data: rsvps, error: rsvpError } = await supabase
      .from("session_rsvps")
      .select("session_id")
      .in("session_id", ids);

    if (rsvpError) {
      console.error("external/sessions/discord RSVP lookup failed", rsvpError);
      return NextResponse.json({ error: "Unable to load session signups." }, { status: 500 });
    }
    (rsvps || []).forEach((rsvp) => {
      counts[rsvp.session_id] = (counts[rsvp.session_id] || 0) + 1;
    });
  }

  const sessionsOut = (sessions || []).map((session) => {
    const shaped = shapeSession(session, counts[session.id]);
    return {
      id: shaped.id,
      type: shaped.type,
      title: shaped.title,
      description: shaped.description,
      host: shaped.hostUsername,
      coHosts: shaped.coHosts.join(", "),
      startsAt: toDiscordTimestamp(shaped.startsAt, "F"),
      startsAtRelative: toDiscordTimestamp(shaped.startsAt, "R"),
      durationMinutes: shaped.durationMinutes,
      capacityText: shaped.capacity != null ? `${shaped.rsvpCount}/${shaped.capacity}` : `${shaped.rsvpCount}`,
      status: shaped.status,
      minutesUntilStart: shaped.minutesUntilStart,
    };
  });

  const flat = {};
  for (let i = 0; i < 5; i++) {
    flat[`session${i + 1}`] = sessionsOut[i] || {
      title: "—",
      description: "",
      host: "—",
      coHosts: "",
      startsAt: "",
      startsAtRelative: "",
      durationMinutes: 0,
      capacityText: "",
      status: "none",
      minutesUntilStart: 0,
    };
  }

  return NextResponse.json({ sessions: sessionsOut, ...flat, generatedAt: new Date().toISOString() });
}
