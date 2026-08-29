import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { hasPermission } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";

export async function DELETE(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "blacklist.manage")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { data: entry } = await supabase.from("application_blacklist").select("match_value").eq("id", params.id).maybeSingle();
  const { error } = await supabase.from("application_blacklist").delete().eq("id", params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "blacklist_removed",
    target: entry?.match_value,
  });

  return NextResponse.json({ success: true });
}
