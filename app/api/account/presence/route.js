import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { verifySession, SESSION_COOKIE } from "@/lib/jwt";

export const dynamic = "force-dynamic";

// Heartbeat: the site pings this every couple of minutes while a tab is open,
// which is what makes "Online" honest (no ping for ~6 min = shown offline).
export async function POST(req) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token && verifySession(token);
  if (!session) return NextResponse.json({ error: "Log in first." }, { status: 401 });
  await supabase.from("users").update({ last_seen_at: new Date().toISOString() }).eq("id", session.userId);
  return NextResponse.json({ ok: true });
}
