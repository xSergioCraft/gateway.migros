import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { hasPermission } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";

export async function PATCH(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "sessions.manage")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { active } = await req.json();
  const { data, error } = await supabase
    .from("session_recurrences")
    .update({ active: !!active })
    .eq("id", params.id)
    .select()
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: active ? "recurring_session_enabled" : "recurring_session_disabled",
    target: params.id,
  });

  return NextResponse.json({ recurrence: data });
}

export async function DELETE(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "sessions.manage")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  // Sessions already generated from this recurrence are left alone - this
  // only stops future occurrences from being created.
  const { error } = await supabase.from("session_recurrences").delete().eq("id", params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "recurring_session_deleted",
    target: params.id,
  });

  return NextResponse.json({ success: true });
}
