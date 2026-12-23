import { NextResponse } from "next/server";
import { PASSWORD_CHANGE_COOKIE, SESSION_COOKIE } from "@/lib/jwt";

export async function POST() {
  const res = NextResponse.json({ success: true });
  res.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  res.cookies.set(PASSWORD_CHANGE_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth",
    maxAge: 0,
  });
  return res;
}
