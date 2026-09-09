import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { shapeSession } from "@/lib/sessions";
import { verifySession, SESSION_COOKIE } from "@/lib/jwt";
import { ensureRecurringSessionsGenerated } from "@/lib/recurrence";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req) {
  await ensureRecurringSessionsGenerated(supabase);

  // Show anything not cancelled, that hasn't finished more than 3 hours ago
  // (keeps "in progress" ones visible a bit after they technically end, and
  // avoids the board being cluttered with old sessions).
  const cutoff = new Date(Date.now() - 3 * 60 * 60000).toISOString();

  const { data: sessions, error } = await supabase
    .from("sessions")
    .select("*")
    .eq("cancelled", false)
    .gte("starts_at", cutoff)
    .order("starts_at", { ascending: true });

  if (error) {
    console.error("sessions GET failed", error);
    return NextResponse.json({ sessions: [] });
  }

  const ids = (sessions || []).map((s) => s.id);
  let counts = {};
  let myRsvps = new Set();

  if (ids.length) {
    const { data: rsvps } = await supabase
      .from("session_rsvps")
      .select("session_id, user_id")
      .in("session_id", ids);

    (rsvps || []).forEach((r) => {
      counts[r.session_id] = (counts[r.session_id] || 0) + 1;
    });

    const token = req.cookies.get(SESSION_COOKIE)?.value;
    const jwtSession = token && verifySession(token);
    if (jwtSession) {
      (rsvps || []).forEach((r) => {
        if (r.user_id === jwtSession.userId) myRsvps.add(r.session_id);
      });
    }
  }

  const shaped = (sessions || []).map((s) => ({
    ...shapeSession(s, counts[s.id]),
    iAmGoing: myRsvps.has(s.id),
  }));

  return NextResponse.json({ sessions: shaped });
}
