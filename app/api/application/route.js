import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { verifySession, SESSION_COOKIE } from "@/lib/jwt";

function getSessionUserId(req) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token && verifySession(token);
  return session?.userId || null;
}

export async function POST(req) {
  const userId = getSessionUserId(req);
  if (!userId) {
    return NextResponse.json({ error: "Log in to submit your application." }, { status: 401 });
  }

  const { jobSlug, answers } = await req.json();
  if (!jobSlug || !answers) {
    return NextResponse.json({ error: "Missing fields." }, { status: 400 });
  }

  const { error } = await supabase.from("applications").upsert(
    {
      user_id: userId,
      job_slug: jobSlug,
      answers,
      status: "pending",
      submitted_at: new Date().toISOString(),
    },
    { onConflict: "user_id,job_slug" }
  );

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}

export async function GET(req) {
  const userId = getSessionUserId(req);
  if (!userId) {
    return NextResponse.json({ error: "Log in." }, { status: 401 });
  }

  const { data } = await supabase
    .from("applications")
    .select("job_slug, status, submitted_at")
    .eq("user_id", userId)
    .order("submitted_at", { ascending: false });

  return NextResponse.json({ applications: data || [] });
}
