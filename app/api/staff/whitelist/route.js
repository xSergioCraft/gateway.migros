import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { logAudit } from "@/lib/audit";
import { hasPermission, sanitizePermissions, PERMISSIONS } from "@/lib/permissions";

export async function GET(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "whitelist.manage")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }
  const { data, error } = await supabase
    .from("staff_whitelist")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const { data: badges } = await supabase.from("badges").select("slug, name").order("sort_order", { ascending: true });
  return NextResponse.json({ whitelist: data || [], catalog: PERMISSIONS, badges: badges || [] });
}

export async function POST(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "whitelist.manage")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { matchType, matchValue, permissions } = await req.json();
  const cleanPermissions = sanitizePermissions(permissions);
  if (!["role", "username"].includes(matchType) || !matchValue || cleanPermissions.length === 0) {
    return NextResponse.json({ error: "Pick a match type, a value, and at least one permission." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("staff_whitelist")
    .insert({ match_type: matchType, match_value: matchValue.trim(), permissions: cleanPermissions })
    .select()
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "whitelist_added",
    target: matchValue,
    details: { matchType, permissions: cleanPermissions },
  });

  return NextResponse.json({ entry: data });
}
