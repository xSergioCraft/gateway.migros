import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { hasPermission } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";

export async function DELETE(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "accounts.reset_verification")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  if (!/^[0-9a-f-]{36}$/i.test(params.id)) {
    return NextResponse.json({ error: "Invalid account." }, { status: 400 });
  }

  const { data: account, error } = await supabase
    .from("users")
    .select("id, roblox_username")
    .eq("id", params.id)
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!account) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  if (account.id === ctx.userId) {
    return NextResponse.json({ error: "You can't delete your own account." }, { status: 400 });
  }

  const { error: deleteError } = await supabase.from("users").delete().eq("id", account.id);
  if (deleteError) return NextResponse.json({ error: deleteError.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "account_deleted_by_staff",
    target: account.roblox_username,
  });

  return NextResponse.json({ success: true });
}
