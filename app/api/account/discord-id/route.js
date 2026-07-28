import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { verifySession, SESSION_COOKIE } from "@/lib/jwt";

export const dynamic = "force-dynamic";

export async function PATCH(req) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token && verifySession(token);
  if (!session) return NextResponse.json({ error: "Log in first." }, { status: 401 });

  const { discordUserId } = await req.json();
  if (discordUserId && !/^\d{15,25}$/.test(discordUserId)) {
    return NextResponse.json({ error: "That doesn't look like a valid Discord User ID (should be a long number)." }, { status: 400 });
  }

  const { error } = await supabase
    .from("users")
    .update({ discord_user_id: discordUserId || null })
    .eq("id", session.userId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
