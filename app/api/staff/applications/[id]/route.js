import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { logAudit } from "@/lib/audit";
import { levelAtLeast } from "@/lib/permissions";

export async function PATCH(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx || !levelAtLeast(ctx.level, "reviewer")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { status } = await req.json();
  if (!["pending", "accepted", "rejected"].includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const { data: application, error } = await supabase
    .from("applications")
    .update({ status })
    .eq("id", params.id)
    .select()
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "application_status_changed",
    target: application?.job_slug,
    details: { applicationId: params.id, newStatus: status },
  });

  return NextResponse.json({ success: true });
}

export async function DELETE(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx || !levelAtLeast(ctx.level, "manager")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { data: application } = await supabase
    .from("applications")
    .select("job_slug")
    .eq("id", params.id)
    .maybeSingle();

  const { error } = await supabase.from("applications").delete().eq("id", params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "application_deleted",
    target: application?.job_slug,
    details: { applicationId: params.id },
  });

  return NextResponse.json({ success: true });
}
