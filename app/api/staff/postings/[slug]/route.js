import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { logAudit } from "@/lib/audit";
import { canCreateForms, canManageForm } from "@/lib/permissions";

const FIELD_MAP = {
  title: "title",
  dept: "dept",
  location: "location",
  pay: "pay",
  jobType: "job_type",
  about: "about",
  signoff: "signoff",
  activity: "activity",
  responsibilities: "responsibilities",
  requirements: "requirements",
  questions: "questions",
  pageImages: "page_images",
};

export async function PATCH(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx || !canManageForm(ctx.permissions, params.slug)) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const body = await req.json();
  const update = { updated_at: new Date().toISOString() };

  for (const [key, column] of Object.entries(FIELD_MAP)) {
    if (body[key] !== undefined) update[column] = body[key];
  }
  if (update.requirements) update.req_count = update.requirements.length;

  let action = "posting_updated";
  let details = { fields: Object.keys(update) };

  if (body.action === "open") {
    update.status = "open";
    update.scheduled_open_at = null;
    action = "posting_opened";
    details = {};
  } else if (body.action === "close") {
    update.status = "closed";
    action = "posting_closed";
    details = {};
  } else if (body.action === "schedule") {
    update.status = "scheduled";
    update.scheduled_open_at = body.scheduledOpenAt;
    action = "posting_scheduled";
    details = { scheduledOpenAt: body.scheduledOpenAt };
  }

  const { data, error } = await supabase
    .from("job_postings")
    .update(update)
    .eq("slug", params.slug)
    .select()
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action,
    target: params.slug,
    details,
  });

  return NextResponse.json({ posting: data });
}

// Deleting is limited to people who can manage ALL forms. Submitted applications are kept.
export async function DELETE(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx || !canCreateForms(ctx.permissions)) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { data, error } = await supabase
    .from("job_postings")
    .delete()
    .eq("slug", params.slug)
    .select("title")
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Form not found" }, { status: 404 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "posting_deleted",
    target: params.slug,
    details: { title: data.title },
  });

  return NextResponse.json({ ok: true });
}