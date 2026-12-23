import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import {
  ACCOUNT_RESET_COOKIE,
  ACCOUNT_RESET_TTL_MS,
  hashAccountResetToken,
  isAccountResetExpired,
  isAccountResetToken,
} from "@/lib/accountReset";

const REGISTRATION_COOKIE = "gateway_registration";

function clearCookie(res, name, path) {
  res.cookies.set(name, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path,
    maxAge: 0,
  });
}

function redirectWithError(req, reason) {
  const res = NextResponse.redirect(new URL(`/?accountLink=error&reason=${reason}&mode=reset`, req.url));
  clearCookie(res, ACCOUNT_RESET_COOKIE, "/api/auth/roblox");
  clearCookie(res, REGISTRATION_COOKIE, "/api/auth/register/complete");
  return res;
}

export async function GET(req) {
  const token = new URL(req.url).searchParams.get("token");
  if (!isAccountResetToken(token)) return redirectWithError(req, "reset-invalid");

  const tokenHash = hashAccountResetToken(token);
  const { data: user, error } = await supabase
    .from("users")
    .select("code_created_at")
    .eq("verification_code", tokenHash)
    .eq("verified", false)
    .maybeSingle();
  if (error) {
    console.error("Supabase lookup error in account reset start", error);
    return redirectWithError(req, "failed");
  }
  if (!user || isAccountResetExpired(user.code_created_at)) {
    return redirectWithError(req, "reset-expired");
  }

  const ageSeconds = Math.floor((Date.now() - Date.parse(user.code_created_at)) / 1000);
  const remainingSeconds = Math.max(1, Math.floor(ACCOUNT_RESET_TTL_MS / 1000) - ageSeconds);
  const res = NextResponse.redirect(new URL("/?accountLink=reset&mode=reset", req.url));
  clearCookie(res, REGISTRATION_COOKIE, "/api/auth/register/complete");
  res.cookies.set(ACCOUNT_RESET_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth/roblox",
    maxAge: remainingSeconds,
  });
  return res;
}
