import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { supabase } from "@/lib/supabase";
import { signSession, SESSION_COOKIE } from "@/lib/jwt";

export async function POST(req) {
  const { username, password } = await req.json();
  if (!username || !password) {
    return NextResponse.json({ error: "Faltan campos." }, { status: 400 });
  }

  const { data: user } = await supabase
    .from("users")
    .select("*")
    .ilike("roblox_username", username.trim())
    .eq("verified", true)
    .maybeSingle();

  if (!user) {
    return NextResponse.json({ error: "Usuario o contraseña incorrectos." }, { status: 401 });
  }

  const ok = await bcrypt.compare(password, user.password_hash || "");
  if (!ok) {
    return NextResponse.json({ error: "Usuario o contraseña incorrectos." }, { status: 401 });
  }

  const token = signSession({ userId: user.id, robloxId: user.roblox_id });
  const res = NextResponse.json({ success: true });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
