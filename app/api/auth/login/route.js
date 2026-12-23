import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { supabase } from "@/lib/supabase";
import {
  PASSWORD_CHANGE_COOKIE,
  SESSION_COOKIE,
  signPasswordChangeSession,
  signSession,
} from "@/lib/jwt";

export async function POST(req) {
  const body = await req.json().catch(() => null);
  const username = typeof body?.username === "string" ? body.username.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!username || !password) {
    return NextResponse.json({ error: "Missing fields." }, { status: 400 });
  }

  const { data: user, error } = await supabase
    .from("users")
    .select("*")
    .ilike("roblox_username", username)
    .eq("verified", true)
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (!user) {
    return NextResponse.json({ error: "Incorrect username or password." }, { status: 401 });
  }

  const ok = await bcrypt.compare(password, user.password_hash || "");
  if (!ok) {
    return NextResponse.json({ error: "Incorrect username or password." }, { status: 401 });
  }

  if (user.force_password_change) {
    const token = signPasswordChangeSession({ userId: user.id, robloxId: user.roblox_id });
    const res = NextResponse.json({ success: true, passwordChangeRequired: true });
    res.cookies.set(SESSION_COOKIE, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
    res.cookies.set(PASSWORD_CHANGE_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/auth",
      maxAge: 60 * 60,
    });
    return res;
  }

  const token = signSession({ userId: user.id, robloxId: user.roblox_id });
  const res = NextResponse.json({ success: true });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  res.cookies.set(PASSWORD_CHANGE_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth",
    maxAge: 0,
  });
  return res;
}
