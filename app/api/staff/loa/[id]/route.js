import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { logAudit } from "@/lib/audit";
import { hasPermission } from "@/lib/permissions";
import { enqueueNotification } from "@/lib/notify";
import { buildLoaDecisionMessage } from "@/lib/messageTemplates";

export async function PATCH(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "loa.decide")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { status, note } = await req.json();
  if (!["pending", "accepted", "rejected"].includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const updates = { status };
  if (status === "accepted" || status === "rejected") {
    updates.staff_note = note || null;
    updates.decided_by = ctx.username;
    updates.decided_at = new Date().toISOString();
  }

  const { data: loa, error } = await supabase
    .from("loa_requests")
    .update(updates)
    .eq("id", params.id)
    .select("*, users(discord_user_id)")
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if ((status === "accepted" || status === "rejected") && loa?.users?.discord_user_id) {
    const message = buildLoaDecisionMessage(status, { startDate: loa.start_date, endDate: loa.end_date, note });
    await enqueueNotification(supabase, loa.users.discord_user_id, message, "loaUpdates");
  }

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "loa_status_changed",
    target: params.id,
    details: { newStatus: status, note: note || undefined },
  });

  return NextResponse.json({ success: true });
}

export async function DELETE(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "loa.delete")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { error } = await supabase.from("loa_requests").delete().eq("id", params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "loa_deleted",
    target: params.id,
  });

  return NextResponse.json({ success: true });
}
