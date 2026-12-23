import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import {
  generateVerificationPhrase,
  getAvatarUrl,
  getUserProfile,
  lookupUserByUsername,
} from "@/lib/roblox";

export async function POST(req) {
  try {
    const body = await req.json().catch(() => null);
    const username = typeof body?.username === "string" ? body.username.trim() : "";
    if (!username) {
      return NextResponse.json({ error: "Enter your Roblox username." }, { status: 400 });
    }

    const robloxUser = await lookupUserByUsername(username);
    if (!robloxUser) {
      return NextResponse.json(
        { error: "We couldn't find that Roblox account right now. Check the username and try again." },
        { status: 404 }
      );
    }

    const robloxId = String(robloxUser.id);
    const { data: existing, error: lookupError } = await supabase
      .from("users")
      .select("id, verified")
      .eq("roblox_id", robloxId)
      .maybeSingle();
    if (lookupError) return NextResponse.json({ error: lookupError.message }, { status: 500 });
    if (existing?.verified) {
      return NextResponse.json(
        { error: "This Roblox account already has a Gateway account. Log in instead." },
        { status: 409 }
      );
    }

    const code = generateVerificationPhrase();
    const { error: saveError } = await supabase.from("users").upsert(
      {
        roblox_id: robloxId,
        roblox_username: robloxUser.name,
        verification_code: code,
        code_created_at: new Date().toISOString(),
        verified: false,
      },
      { onConflict: "roblox_id" }
    );
    if (saveError) {
      console.error("Supabase upsert error in register/start", saveError);
      return NextResponse.json({ error: saveError.message }, { status: 500 });
    }

    const [profile, avatarUrl] = await Promise.all([
      getUserProfile(robloxId),
      getAvatarUrl(robloxId),
    ]);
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
