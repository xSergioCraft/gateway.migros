import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { verifySession, SESSION_COOKIE } from "@/lib/jwt";
import { enqueueNotification } from "@/lib/notify";

export const dynamic = "force-dynamic";

function getUserId(req) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token && verifySession(token);
  return session?.userId || null;
}

export async function POST(req, { params }) {
  const userId = getUserId(req);
  if (!userId) {
    return NextResponse.json({ error: "Log in to get notified." }, { status: 401 });
  }

  const { data: session } = await supabase
    .from("sessions")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();

  if (!session || session.cancelled) {
    return NextResponse.json({ error: "This session is no longer available." }, { status: 404 });
  }

  const { data: existing } = await supabase
    .from("session_rsvps")
    .select("id")
    .eq("session_id", params.id)
    .eq("user_id", userId)
    .maybeSingle();

  if (existing) {
    // toggle off
    await supabase.from("session_rsvps").delete().eq("id", existing.id);
    return NextResponse.json({ joined: false });
  }

  if (session.capacity != null) {
    const { count } = await supabase
      .from("session_rsvps")
      .select("id", { count: "exact", head: true })
      .eq("session_id", params.id);
    if ((count || 0) >= session.capacity) {
      return NextResponse.json({ error: "This session is full." }, { status: 409 });
    }
  }

  const { error } = await supabase.from("session_rsvps").insert({
    session_id: params.id,
    user_id: userId,
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data: user } = await supabase.from("users").select("discord_user_id").eq("id", userId).maybeSingle();
  if (user?.discord_user_id) {
    const when = new Date(session.starts_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
    await enqueueNotification(
      supabase,
      user.discord_user_id,
      `✅ You're signed up for **${session.title}** (${when}). We'll DM you when it starts, ends, gets cancelled, or gets rescheduled.`,
      "rsvpConfirmation"
    );
  }

  return NextResponse.json({ joined: true });
}
