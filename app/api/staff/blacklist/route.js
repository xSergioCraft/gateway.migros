import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { hasPermission } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "blacklist.manage")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }
  const { data, error } = await supabase.from("application_blacklist").select("*").order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ blacklist: data || [] });
}

export async function POST(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "blacklist.manage")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { matchType, matchValue, scope, formSlugs } = await req.json();
  if (!["role", "username"].includes(matchType) || !matchValue?.trim()) {
    return NextResponse.json({ error: "Missing or invalid fields." }, { status: 400 });
  }
  const finalScope = scope === "specific" ? "specific" : "all";
  const slugs = finalScope === "specific" && Array.isArray(formSlugs) ? formSlugs : [];
  if (finalScope === "specific" && slugs.length === 0) {
    return NextResponse.json({ error: "Pick at least one form, or choose \"All forms\"." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("application_blacklist")
    .insert({
      match_type: matchType,
      match_value: matchValue.trim(),
      scope: finalScope,
      form_slugs: slugs,
      created_by: ctx.username,
    })
    .select()
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "blacklist_added",
    target: matchValue.trim(),
    details: { matchType, scope: finalScope, formSlugs: slugs },
  });

  return NextResponse.json({ entry: data });
}
