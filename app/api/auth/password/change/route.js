import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { supabase } from "@/lib/supabase";
import {
  PASSWORD_CHANGE_COOKIE,
  SESSION_COOKIE,
  signSession,
  verifyPasswordChangeSession,
} from "@/lib/jwt";

export async function POST(req) {
  const session = verifyPasswordChangeSession(req.cookies.get(PASSWORD_CHANGE_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: "Sign in with your temporary password again." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";
  const confirmPassword = typeof body?.confirmPassword === "string" ? body.confirmPassword : "";
  if (newPassword.length < 8) {
    return NextResponse.json({ error: "Your new password must be at least 8 characters." }, { status: 400 });
  }
  if (newPassword !== confirmPassword) {
    return NextResponse.json({ error: "The new passwords do not match." }, { status: 400 });
  }

  const { data: user, error: readError } = await supabase
    .from("users")
    .select("id, password_hash")
    .eq("id", session.userId)
    .eq("roblox_id", session.robloxId)
    .eq("verified", true)
    .eq("force_password_change", true)
    .maybeSingle();
  if (readError) return NextResponse.json({ error: readError.message }, { status: 500 });
  if (!user) {
    return NextResponse.json({ error: "This account no longer requires a password change." }, { status: 409 });
  }

  if (await bcrypt.compare(newPassword, user.password_hash || "")) {
    return NextResponse.json({ error: "Choose a password different from the temporary password." }, { status: 400 });
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  const { data: updated, error: updateError } = await supabase
    .from("users")
    .update({ password_hash: passwordHash, force_password_change: false })
    .eq("id", user.id)
    .eq("force_password_change", true)
    .select("id")
    .maybeSingle();
  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 });
  if (!updated) {
    return NextResponse.json({ error: "The password-change request is no longer active. Sign in again." }, { status: 409 });
  }

  const res = NextResponse.json({ success: true });
  res.cookies.set(SESSION_COOKIE, signSession({ userId: user.id, robloxId: session.robloxId }), {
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
