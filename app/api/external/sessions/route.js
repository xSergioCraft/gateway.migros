import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { shapeSession } from "@/lib/sessions";
import { resolveUsernames } from "@/lib/roblox";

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

  // Resolve every host + co-host username that appears across these
  // sessions to a Roblox ID + avatar URL, once, so the Roblox board can show
  // real headshots via Players:GetUserThumbnailAsync(robloxId, ...).
  const allUsernames = (sessions || []).flatMap((s) => [s.host_username, ...(s.co_hosts || [])]);
  const resolved = await resolveUsernames(allUsernames);

  function toPerson(username) {
    const r = resolved[username];
    return { username, robloxId: r?.robloxId || null, avatarUrl: r?.avatarUrl || null };
  }

  // Flat, simple shape on purpose - easy to read from BotGhost variables and
  // from Roblox Lua without any nested parsing gymnastics.
  const sessionsOut = (sessions || []).map((s) => {
    const shaped = shapeSession(s, counts[s.id]);
    return {
      id: shaped.id,
      type: shaped.type,
      title: shaped.title,
      description: shaped.description,
      host: shaped.hostUsername,
      hostPerson: toPerson(shaped.hostUsername),
      coHosts: shaped.coHosts.join(", "),
      coHostPeople: shaped.coHosts.map(toPerson),
      startsAt: shaped.startsAt,
      durationMinutes: shaped.durationMinutes,
      capacityText: shaped.capacity != null ? `${shaped.rsvpCount}/${shaped.capacity}` : `${shaped.rsvpCount}`,
      status: shaped.status,
      minutesUntilStart: shaped.minutesUntilStart,
    };
  });

  // BotGhost (and other no-code tools) handle plain object dot-notation
  // ({response.session1.title}) far more reliably than array indexing. So we
  // also expose the first 5 sessions as separate top-level fields.
  const flat = {};
  for (let i = 0; i < 5; i++) {
    flat[`session${i + 1}`] = sessionsOut[i] || {
      title: "—", description: "", host: "—", coHosts: "", startsAt: "", durationMinutes: 0,
      capacityText: "", status: "none", minutesUntilStart: 0,
    };
  }

  return NextResponse.json({ sessions: sessionsOut, ...flat, generatedAt: new Date().toISOString() });
}
