import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import {
  ACCOUNT_RESET_COOKIE,
  hashAccountResetToken,
  isAccountResetExpired,
  isAccountResetToken,
} from "@/lib/accountReset";

const STATE_COOKIE = "roblox_oauth_state";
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

function redirectWithError(req, reason, clearReset = false) {
  const resetMode = Boolean(req.cookies.get(ACCOUNT_RESET_COOKIE)?.value);
  const target = new URL(`/?accountLink=error&reason=${reason}${resetMode ? "&mode=reset" : ""}`, req.url);
  const res = NextResponse.redirect(target);
  clearCookie(res, REGISTRATION_COOKIE, "/api/auth/register/complete");
  if (clearReset) clearCookie(res, ACCOUNT_RESET_COOKIE, "/api/auth/roblox");
  return res;
}

export async function GET(req) {
  const resetToken = req.cookies.get(ACCOUNT_RESET_COOKIE)?.value;
  if (resetToken) {
    if (!isAccountResetToken(resetToken)) return redirectWithError(req, "reset-invalid", true);

    const { data: resetAccount, error } = await supabase
      .from("users")
      .select("code_created_at")
      .eq("verification_code", hashAccountResetToken(resetToken))
      .eq("verified", false)
      .maybeSingle();
    if (error) {
      console.error("Supabase lookup error in Roblox OAuth start", error);
      return redirectWithError(req, "failed");
    }
    if (!resetAccount || isAccountResetExpired(resetAccount.code_created_at)) {
      return redirectWithError(req, "reset-expired", true);
    }
  }

  const clientId = process.env.ROBLOX_OAUTH_CLIENT_ID;
  const redirectUri = process.env.ROBLOX_OAUTH_REDIRECT_URI;
  if (!clientId || !process.env.ROBLOX_OAUTH_CLIENT_SECRET || !redirectUri) {
    return redirectWithError(req, "unavailable");
  }

  const state = randomBytes(32).toString("hex");
  const authorizeUrl = new URL("https://apis.roblox.com/oauth/v1/authorize");
  authorizeUrl.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid profile",
    state,
  }).toString();

  const res = NextResponse.redirect(authorizeUrl);
  res.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth/roblox/callback",
    maxAge: 600,
  });
  clearCookie(res, REGISTRATION_COOKIE, "/api/auth/register/complete");
  return res;
}
