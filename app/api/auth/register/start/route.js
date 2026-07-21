import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import {
  lookupUserByUsername,
  getUserProfile,
  getAvatarUrl,
  generateVerificationCode,
} from "@/lib/roblox";

export async function POST(req) {
  try {
    const { username } = await req.json();
    if (!username) {
      return NextResponse.json({ error: "Escribe tu username de Roblox." }, { status: 400 });
    }

    const robloxUser = await lookupUserByUsername(username.trim());
    if (!robloxUser) {
      return NextResponse.json(
        { error: "No pudimos verificar esa cuenta de Roblox en este momento. Espera un momento e intenta otra vez." },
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
        { error: "Esta cuenta de Roblox ya está registrada. Inicia sesión en vez de crear una cuenta." },
        { status: 409 }
      );
    }

    const code = generateVerificationCode();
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
    return NextResponse.json({ error: "Algo salió mal en el servidor. Intenta de nuevo." }, { status: 500 });
  }
}
