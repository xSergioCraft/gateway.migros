import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import {
  hasPermission,
  hasAnyApplicationsPermission,
  canDecideApplications,
  canDeleteApplications,
  getScopedApplicationSlugs,
} from "@/lib/permissions";

export async function GET(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasAnyApplicationsPermission(ctx.permissions)) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  let query = supabase
    .from("applications")
    .select("*, users(roblox_username, roblox_id)")
    .order("submitted_at", { ascending: false });

  if (!hasPermission(ctx.permissions, "applications.view")) {
    // Scoped access: only applications for the specific forms they were granted.
    const slugs = getScopedApplicationSlugs(ctx.permissions, "view");
    if (slugs.length === 0) return NextResponse.json({ applications: [] });
    query = query.in("job_slug", slugs);
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const slugs = [...new Set((data || []).map((application) => application.job_slug))];
  let labelsBySlug = {};
  if (slugs.length > 0) {
    const { data: postings, error: postingsError } = await supabase
      .from("job_postings")
      .select("slug, questions")
      .in("slug", slugs);
    if (postingsError) return NextResponse.json({ error: postingsError.message }, { status: 500 });
    labelsBySlug = Object.fromEntries((postings || []).map((posting) => [
      posting.slug,
      Object.fromEntries((Array.isArray(posting.questions) ? posting.questions : [])
        .filter((question) => question?.id)
        .map((question) => [question.id, question.label || question.id])),
    ]));
  }

  const applications = (data || []).map((a) => ({
    ...a,
    questionLabels: labelsBySlug[a.job_slug] || {},
    canDecide: canDecideApplications(ctx.permissions, a.job_slug),
    canDelete: canDeleteApplications(ctx.permissions, a.job_slug),
  }));

  return NextResponse.json({ applications });
}
