import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { supabase } from "@/lib/supabase";
import { verifyRegistrationTicket, signSession, SESSION_COOKIE } from "@/lib/jwt";
import { ACCOUNT_RESET_COOKIE, isAccountResetExpired } from "@/lib/accountReset";

export async function POST(req) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body.password !== "string") {
    return NextResponse.json({ error: "Enter a password." }, { status: 400 });
  }
  if (body.password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
  }

  const ticket = verifyRegistrationTicket(req.cookies.get("gateway_registration")?.value);
  if (!ticket || !ticket.robloxId || !ticket.username) {
    return NextResponse.json({ error: "Link your Roblox account first, then try again." }, { status: 401 });
  }

  const isReset = ticket.purpose === "account_reset";
  let existing;
  if (isReset) {
    if (!ticket.userId || !ticket.resetTokenHash) {
      return NextResponse.json({ error: "The reset link is invalid. Request a new one." }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("users")
      .select("id, code_created_at")
      .eq("id", ticket.userId)
      .eq("roblox_id", String(ticket.robloxId))
      .eq("verification_code", ticket.resetTokenHash)
      .eq("verified", false)
      .maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data || isAccountResetExpired(data.code_created_at)) {
      return NextResponse.json({ error: "The reset link expired. Ask staff for a new one." }, { status: 401 });
    }
    existing = data;
  } else {
    const { data, error } = await supabase
      .from("users")
      .select("id, verified")
      .eq("roblox_id", String(ticket.robloxId))
      .maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (data?.verified) {
      return NextResponse.json({ error: "This Roblox account already has a Gateway account. Log in instead." }, { status: 409 });
    }
    existing = data;
  }

  const passwordHash = await bcrypt.hash(body.password, 10);
  const values = {
    roblox_id: String(ticket.robloxId),
    roblox_username: String(ticket.username),
    password_hash: passwordHash,
    verified: true,
    verification_code: null,
    code_created_at: null,
  };
  let result;
  if (isReset) {
    result = await supabase
      .from("users")
      .update(values)
      .eq("id", ticket.userId)
      .eq("roblox_id", values.roblox_id)
      .eq("verification_code", ticket.resetTokenHash)
      .eq("verified", false)
      .select("id")
      .maybeSingle();
  } else if (existing) {
    result = await supabase
      .from("users")
      .update(values)
      .eq("id", existing.id)
      .eq("verified", false)
      .select("id")
      .maybeSingle();
  } else {
    result = await supabase.from("users").insert(values).select("id").single();
  }
  if (result.error) {
    if (result.error.code === "23505") {
      return NextResponse.json({ error: "This Roblox account already has a Gateway account. Log in instead." }, { status: 409 });
    }
    return NextResponse.json({ error: result.error.message }, { status: 500 });
  }
  if (!result.data) {
    return NextResponse.json({ error: "This Roblox account already has a Gateway account. Log in instead." }, { status: 409 });
  }

  const token = signSession({ userId: result.data.id, robloxId: values.roblox_id });
  const res = NextResponse.json({ success: true });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  res.cookies.set("gateway_registration", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth/register/complete",
    maxAge: 0,
  });
  res.cookies.set(ACCOUNT_RESET_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth/roblox",
    maxAge: 0,
  });
  return res;
}
