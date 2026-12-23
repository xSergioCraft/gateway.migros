import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { hasPermission } from "@/lib/permissions";
import { lookupUserByUsername } from "@/lib/roblox";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "accounts.reset_verification")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { data, error } = await supabase
    .from("users")
    .select("id, roblox_username, roblox_id, verified, force_password_change, created_at")
    .order("roblox_username", { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ accounts: data || [] });
}

export async function POST(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "accounts.reset_verification")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const username = typeof body?.username === "string" ? body.username.trim() : "";
  if (!username) return NextResponse.json({ error: "Enter a Roblox username." }, { status: 400 });
  if (body?.confirmedTemporaryPassword !== true) {
    return NextResponse.json(
      { error: "The player must confirm they want an account with a temporary password." },
      { status: 400 }
    );
  }

  const robloxUser = await lookupUserByUsername(username);
  if (!robloxUser) {
    return NextResponse.json(
      { error: "We couldn't find that Roblox account. Check the username and try again." },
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

  const temporaryPassword = randomBytes(18).toString("base64url");
  const passwordHash = await bcrypt.hash(temporaryPassword, 10);
  const account = {
    roblox_id: robloxId,
    roblox_username: robloxUser.name,
    password_hash: passwordHash,
    force_password_change: true,
    verified: true,
    verification_code: null,
    code_created_at: null,
  };
  const result = existing
    ? await supabase
        .from("users")
        .update(account)
        .eq("id", existing.id)
        .select("id")
        .maybeSingle()
    : await supabase.from("users").insert(account).select("id").single();
  if (result.error) {
    if (result.error.code === "23505") {
      return NextResponse.json(
        { error: "This Roblox account already has a Gateway account." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: result.error.message }, { status: 500 });
  }
  if (!result.data) {
    return NextResponse.json(
      { error: "This Roblox account was already verified or changed while the request was being processed." },
      { status: 409 }
    );
  }

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "account_created_by_staff",
    target: robloxUser.name,
  });

  return NextResponse.json(
    {
      success: true,
      username: robloxUser.name,
      temporaryPassword,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
