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

  const applications = (data || []).map((a) => ({
    ...a,
    canDecide: canDecideApplications(ctx.permissions, a.job_slug),
    canDelete: canDeleteApplications(ctx.permissions, a.job_slug),
  }));

  return NextResponse.json({ applications });
}
