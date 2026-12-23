import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { supabase } from "@/lib/supabase";
import { getUserProfile, normalizeVerificationText } from "@/lib/roblox";
import { signSession, SESSION_COOKIE } from "@/lib/jwt";

export async function POST(req) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body.robloxId !== "string" || typeof body.password !== "string") {
    return NextResponse.json({ error: "Missing account or password." }, { status: 400 });
  }
  if (!/^\d+$/.test(body.robloxId)) {
    return NextResponse.json({ error: "Invalid Roblox account." }, { status: 400 });
  }
  if (body.password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
  }

  const { data: user, error: userError } = await supabase
    .from("users")
    .select("id, roblox_id, roblox_username, verification_code, code_created_at, verified")
    .eq("roblox_id", body.robloxId)
    .maybeSingle();
  if (userError) return NextResponse.json({ error: userError.message }, { status: 500 });
  if (!user || user.verified || !user.verification_code) {
    return NextResponse.json(
      { error: "There's no pending verification for this Roblox account. Start again." },
      { status: 400 }
    );
  }

  const codeCreatedAt = Date.parse(user.code_created_at || "");
  const codeAge = Date.now() - codeCreatedAt;
  if (!Number.isFinite(codeCreatedAt) || codeAge < 0 || codeAge > 20 * 60 * 1000) {
    return NextResponse.json({ error: "The sentence expired. Generate a new one and try again." }, { status: 400 });
  }

  const profile = await getUserProfile(body.robloxId);
  if (!profile) {
    return NextResponse.json(
      { error: "We couldn't read your Roblox bio right now. Please try again in a moment." },
      { status: 503 }
    );
  }

  const bio = typeof profile.description === "string" ? profile.description : "";
  const normalizedBio = normalizeVerificationText(bio);
  const normalizedCode = normalizeVerificationText(user.verification_code);
  if (!bio.trim()) {
    return NextResponse.json(
      { error: "Roblox's profile API isn't returning bio text yet. Check that your bio is public and saved, wait a minute, then retry. If the sentence was filtered into hashtags, generate a new one." },
      { status: 503 }
    );
  }
  if (!normalizedBio.includes(normalizedCode)) {
    const hashCount = (bio.match(/#/g) || []).length;
    const visibleCharacters = bio.replace(/\s/g, "").length;
    const isFiltered = hashCount >= 8 && hashCount / visibleCharacters >= 0.3;
    if (isFiltered) {
      return NextResponse.json(
        { error: "Roblox appears to have filtered the sentence. Generate a new sentence, replace the old one in your bio, save it, and try again." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "We couldn't find the sentence in your bio. Save your bio on Roblox, wait a moment, and try again." },
      { status: 400 }
    );
  }

  const passwordHash = await bcrypt.hash(body.password, 10);
  const values = {
    roblox_id: user.roblox_id,
    roblox_username: user.roblox_username,
    password_hash: passwordHash,
    force_password_change: false,
    verified: true,
    verification_code: null,
    code_created_at: null,
  };
  const result = await supabase
    .from("users")
    .update(values)
    .eq("id", user.id)
    .eq("verification_code", user.verification_code)
    .eq("verified", false)
    .select("id")
    .maybeSingle();
  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: 500 });
  }
  if (!result.data) {
    return NextResponse.json({ error: "The verification changed. Start again to get a fresh sentence." }, { status: 409 });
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
  return res;
}
