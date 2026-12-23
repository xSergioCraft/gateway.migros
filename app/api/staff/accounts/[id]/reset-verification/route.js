import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { hasPermission } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";

// Mirrors exactly what you'd otherwise have to run by hand in Supabase's SQL
// editor: `update users set verified = false, password_hash = null where id = ...`.
// Nothing else about the account is touched - applications, LOA history,
// session sign-ups, and the linked Discord ID all stay exactly as they were.
// The person must verify the Roblox account in the bio again and choose a new
// password.
export async function POST(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "accounts.reset_verification")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { data: user, error: readError } = await supabase
    .from("users")
    .select("roblox_id, roblox_username")
    .eq("id", params.id)
    .maybeSingle();
  if (readError) return NextResponse.json({ error: readError.message }, { status: 500 });
  if (!user) return NextResponse.json({ error: "Account not found." }, { status: 404 });

  const { error } = await supabase
    .from("users")
    .update({
      verified: false,
      password_hash: null,
      force_password_change: false,
      verification_code: null,
      code_created_at: null,
    })
    .eq("id", params.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "account_verification_reset",
    target: user.roblox_username,
  });

  return NextResponse.json({ success: true });
}
