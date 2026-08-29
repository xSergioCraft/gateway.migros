import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { logAudit } from "@/lib/audit";
import { canCreateForms, getScopedFormSlugs, hasAnyFormsPermission } from "@/lib/permissions";

export async function GET(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasAnyFormsPermission(ctx.permissions)) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  let query = supabase.from("job_postings").select("*").order("created_at", { ascending: false });
  if (!canCreateForms(ctx.permissions)) {
    // Scoped access: only the specific forms this person was granted.
    const slugs = getScopedFormSlugs(ctx.permissions);
    if (slugs.length === 0) return NextResponse.json({ postings: [], canCreate: false });
    query = query.in("slug", slugs);
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ postings: data || [], canCreate: canCreateForms(ctx.permissions) });
}

function slugify(text) {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export async function POST(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !canCreateForms(ctx.permissions)) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const body = await req.json();
  const slug = slugify(body.slug || body.title || "");
  if (!slug || !body.title) {
    return NextResponse.json({ error: "Title is required." }, { status: 400 });
  }

  const status = ["open", "scheduled", "draft"].includes(body.status) ? body.status : "draft";
  const requirements = Array.isArray(body.requirements) ? body.requirements : [];

  const { data, error } = await supabase
    .from("job_postings")
    .insert({
      slug,
      title: body.title,
      dept: body.dept || "",
      location: body.location || "Migros Corporation Stores",
      pay: body.pay || "Not Paid",
      job_type: body.jobType || "Full time",
      about: body.about || "",
      signoff: body.signoff || "",
      activity: body.activity || "",
      responsibilities: Array.isArray(body.responsibilities) ? body.responsibilities : [],
      requirements,
      questions: Array.isArray(body.questions) ? body.questions : [],
      page_images: body.pageImages && typeof body.pageImages === "object" ? body.pageImages : {},
      status,
      scheduled_open_at: status === "scheduled" ? body.scheduledOpenAt : null,
      req_count: requirements.length,
    })
    .select()
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "posting_created",
    target: slug,
    details: { status },
  });

  return NextResponse.json({ posting: data });
}
