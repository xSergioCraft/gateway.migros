import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { logAudit } from "@/lib/audit";
import { levelAtLeast } from "@/lib/permissions";

export async function GET(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !levelAtLeast(ctx.level, "admin")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }
  const { data, error } = await supabase
    .from("staff_whitelist")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ whitelist: data || [] });
}

export async function POST(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !levelAtLeast(ctx.level, "admin")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { matchType, matchValue, permissionLevel } = await req.json();
  if (
    !["role", "username"].includes(matchType) ||
    !matchValue ||
    !["reviewer", "manager", "admin"].includes(permissionLevel)
  ) {
    return NextResponse.json({ error: "Faltan campos o son inválidos." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("staff_whitelist")
    .insert({ match_type: matchType, match_value: matchValue.trim(), permission_level: permissionLevel })
    .select()
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "whitelist_added",
    target: matchValue,
    details: { matchType, permissionLevel },
  });

  return NextResponse.json({ entry: data });
}
