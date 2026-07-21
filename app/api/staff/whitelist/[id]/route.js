import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { logAudit } from "@/lib/audit";
import { levelAtLeast } from "@/lib/permissions";

export async function DELETE(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx || !levelAtLeast(ctx.level, "admin")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { data: entry } = await supabase.from("staff_whitelist").select("*").eq("id", params.id).maybeSingle();
  const { error } = await supabase.from("staff_whitelist").delete().eq("id", params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "whitelist_removed",
    target: entry?.match_value,
    details: { matchType: entry?.match_type, permissionLevel: entry?.permission_level },
  });

  return NextResponse.json({ success: true });
}
