import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { signRegistrationTicket } from "@/lib/jwt";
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
  clearCookie(res, STATE_COOKIE, "/api/auth/roblox/callback");
  clearCookie(res, REGISTRATION_COOKIE, "/api/auth/register/complete");
  if (clearReset) clearCookie(res, ACCOUNT_RESET_COOKIE, "/api/auth/roblox");
  return res;
}

export async function GET(req) {
  const url = new URL(req.url);
  const state = req.cookies.get(STATE_COOKIE)?.value;
  const returnedState = url.searchParams.get("state");
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");
  const redirectUri = process.env.ROBLOX_OAUTH_REDIRECT_URI;

  if (!state || !returnedState || state !== returnedState) return redirectWithError(req, "state");
  if (error || !code) return redirectWithError(req, "cancelled");
  if (!process.env.ROBLOX_OAUTH_CLIENT_ID || !process.env.ROBLOX_OAUTH_CLIENT_SECRET || !redirectUri) {
    return redirectWithError(req, "unavailable");
  }

  try {
    const tokenResponse = await fetch("https://apis.roblox.com/oauth/v1/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: process.env.ROBLOX_OAUTH_CLIENT_ID,
        client_secret: process.env.ROBLOX_OAUTH_CLIENT_SECRET,
        code,
        redirect_uri: redirectUri,
      }),
      cache: "no-store",
    });
    if (!tokenResponse.ok) {
      console.error("Roblox OAuth token exchange failed", tokenResponse.status);
      return redirectWithError(req, "failed");
    }

    const tokenData = await tokenResponse.json();
    if (!tokenData.access_token) return redirectWithError(req, "failed");

    const profileResponse = await fetch("https://apis.roblox.com/oauth/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      cache: "no-store",
    });
    if (!profileResponse.ok) {
      console.error("Roblox OAuth userinfo failed", profileResponse.status);
      return redirectWithError(req, "failed");
    }

    const profile = await profileResponse.json();
    const robloxId = String(profile.sub || "");
    const username = String(profile.preferred_username || profile.nickname || "").trim();
    if (!/^\d+$/.test(robloxId) || !username) return redirectWithError(req, "failed");

    const resetToken = req.cookies.get(ACCOUNT_RESET_COOKIE)?.value;
    let resetAccount = null;
    let resetTokenHash = null;
    if (resetToken) {
      if (!isAccountResetToken(resetToken)) return redirectWithError(req, "reset-invalid", true);

      resetTokenHash = hashAccountResetToken(resetToken);
      const { data, error: resetLookupError } = await supabase
        .from("users")
        .select("id, roblox_id, code_created_at")
        .eq("verification_code", resetTokenHash)
        .eq("verified", false)
        .maybeSingle();
      if (resetLookupError) {
        console.error("Supabase reset lookup error in Roblox OAuth callback", resetLookupError);
        return redirectWithError(req, "failed");
      }
      if (!data || isAccountResetExpired(data.code_created_at)) {
        return redirectWithError(req, "reset-expired", true);
      }
      if (String(data.roblox_id) !== robloxId) {
        return redirectWithError(req, "reset-account-mismatch");
      }
      resetAccount = data;
    }

    const { data: existing, error: lookupError } = await supabase
      .from("users")
      .select("verified")
      .eq("roblox_id", robloxId)
      .maybeSingle();
    if (lookupError) {
      console.error("Supabase lookup error in Roblox OAuth callback", lookupError);
      return redirectWithError(req, "failed");
    }
    if (existing?.verified) return redirectWithError(req, "already-linked");

    const mode = resetAccount ? "reset" : "create";
    const res = NextResponse.redirect(
      new URL(`/?accountLink=linked&mode=${mode}&username=${encodeURIComponent(username)}`, req.url)
    );
    res.cookies.set(REGISTRATION_COOKIE, signRegistrationTicket({
      robloxId,
      username,
      ...(resetAccount && {
        purpose: "account_reset",
        userId: resetAccount.id,
        resetTokenHash,
      }),
    }), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/auth/register/complete",
      maxAge: 600,
    });
    clearCookie(res, STATE_COOKIE, "/api/auth/roblox/callback");
    if (resetAccount) clearCookie(res, ACCOUNT_RESET_COOKIE, "/api/auth/roblox");
    return res;
  } catch (err) {
    console.error("Roblox OAuth callback failed", err);
    return redirectWithError(req, "failed");
  }
}
