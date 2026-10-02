import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { verifySession, SESSION_COOKIE } from "@/lib/jwt";
import { normalizeSettings } from "@/lib/userSettings";

export const dynamic = "force-dynamic";

function getSession(req) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  return token && verifySession(token);
}

export async function GET(req) {
  const session = getSession(req);
  if (!session) return NextResponse.json({ error: "Log in first." }, { status: 401 });

  const { data, error } = await supabase.from("users").select("settings").eq("id", session.userId).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ settings: normalizeSettings(data?.settings) });
}

// Partial update: send only the keys that changed (notify can be partial too).
export async function PATCH(req) {
  const session = getSession(req);
  if (!session) return NextResponse.json({ error: "Log in first." }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid body." }, { status: 400 });

  const { data: current, error: readErr } = await supabase
    .from("users").select("settings").eq("id", session.userId).maybeSingle();
  if (readErr) return NextResponse.json({ error: readErr.message }, { status: 500 });

  const merged = normalizeSettings(body, normalizeSettings(current?.settings));
  const { error } = await supabase.from("users").update({ settings: merged }).eq("id", session.userId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ settings: merged });
}
