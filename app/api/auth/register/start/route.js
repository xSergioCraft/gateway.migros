import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import {
  lookupUserByUsername,
  getUserProfile,
  getAvatarUrl,
  generateVerificationCode,
  CODE_STYLES,
} from "@/lib/roblox";

export async function POST(req) {
  try {
    const { username, style } = await req.json();
    if (!username) {
      return NextResponse.json({ error: "Enter your Roblox username." }, { status: 400 });
    }

    const robloxUser = await lookupUserByUsername(username.trim());
    if (!robloxUser) {
      return NextResponse.json(
        { error: "We couldn't verify that Roblox account right now. Wait a moment and try again." },
        { status: 404 }
      );
    }

    const robloxId = String(robloxUser.id);

    const { data: existing } = await supabase
      .from("users")
      .select("verified")
      .eq("roblox_id", robloxId)
      .maybeSingle();

    if (existing?.verified) {
      return NextResponse.json(
        { error: "This Roblox account is already registered. Log in instead of creating a new account." },
        { status: 409 }
      );
    }

    const code = generateVerificationCode(CODE_STYLES.includes(style) ? style : "classic");
    const [profile, avatarUrl] = await Promise.all([
      getUserProfile(robloxId),
      getAvatarUrl(robloxId),
    ]);

    const { error } = await supabase.from("users").upsert(
      {
        roblox_id: robloxId,
        roblox_username: robloxUser.name,
        verification_code: code,
        code_created_at: new Date().toISOString(),
        verified: false,
      },
      { onConflict: "roblox_id" }
    );

    if (error) {
      console.error("Supabase upsert error in register/start", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      robloxId,
      username: robloxUser.name,
      displayName: robloxUser.displayName,
      avatarUrl,
      code,
      currentBio: profile?.description || "",
    });
  } catch (err) {
    console.error("register/start threw", err);
    return NextResponse.json({ error: "Something went wrong on the server. Please try again." }, { status: 500 });
  }
}
