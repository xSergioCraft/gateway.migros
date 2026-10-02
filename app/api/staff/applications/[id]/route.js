import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { logAudit } from "@/lib/audit";
import { canDecideApplications, canDeleteApplications } from "@/lib/permissions";
import { enqueueNotification } from "@/lib/notify";
import { buildDecisionMessage } from "@/lib/messageTemplates";

export async function PATCH(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

  const { data: existing } = await supabase.from("applications").select("job_slug").eq("id", params.id).maybeSingle();
  if (!existing) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  if (!canDecideApplications(ctx.permissions, existing.job_slug)) {
    return NextResponse.json({ error: "Not authorized for this form's applications." }, { status: 403 });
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

  const { data: application, error } = await supabase
    .from("applications")
    .update(updates)
    .eq("id", params.id)
    .select("*, users(discord_user_id)")
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if ((status === "accepted" || status === "rejected") && application?.users?.discord_user_id) {
    const { data: posting } = await supabase
      .from("job_postings")
      .select("title")
      .eq("slug", application.job_slug)
      .maybeSingle();

    const message = buildDecisionMessage(status, { title: posting?.title, note });
    await enqueueNotification(supabase, application.users.discord_user_id, message, "applicationUpdates");
  }

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "application_status_changed",
    target: application?.job_slug,
    details: { applicationId: params.id, newStatus: status, note: note || undefined },
  });

  return NextResponse.json({ success: true });
}

export async function DELETE(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

  const { data: application } = await supabase
    .from("applications")
    .select("job_slug")
    .eq("id", params.id)
    .maybeSingle();
  if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  if (!canDeleteApplications(ctx.permissions, application.job_slug)) {
    return NextResponse.json({ error: "Not authorized for this form's applications." }, { status: 403 });
  }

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
