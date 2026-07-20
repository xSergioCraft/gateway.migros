import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { supabase } from "@/lib/supabase";
import { getUserProfile } from "@/lib/roblox";
import { signSession, SESSION_COOKIE } from "@/lib/jwt";

const CODE_TTL_MINUTES = 20;

export async function POST(req) {
  const { robloxId, password } = await req.json();

  if (!robloxId || !password) {
    return NextResponse.json({ error: "Faltan campos." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "La contraseña debe tener al menos 8 caracteres." }, { status: 400 });
  }

  const { data: user } = await supabase
    .from("users")
    .select("*")
    .eq("roblox_id", String(robloxId))
    .maybeSingle();

  if (!user || !user.verification_code) {
    return NextResponse.json(
      { error: "No hay una verificación pendiente para esta cuenta. Empieza de nuevo." },
      { status: 400 }
    );
  }

  const ageMinutes = (Date.now() - new Date(user.code_created_at).getTime()) / 60000;
  if (ageMinutes > CODE_TTL_MINUTES) {
    return NextResponse.json({ error: "El código expiró. Empieza de nuevo." }, { status: 400 });
  }

  const profile = await getUserProfile(robloxId);
  const bio = profile?.description || "";
  if (!bio.includes(user.verification_code)) {
    return NextResponse.json(
      { error: "Todavía no encontramos el código en tu bio de Roblox. Guárdalo ahí y vuelve a intentar." },
      { status: 400 }
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const { error } = await supabase
    .from("users")
    .update({
      password_hash: passwordHash,
      verified: true,
      verification_code: null,
      code_created_at: null,
    })
    .eq("roblox_id", String(robloxId));

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const token = signSession({ userId: user.id, robloxId: user.roblox_id });
  const res = NextResponse.json({ success: true });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
