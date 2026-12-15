import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { hasAnyAccountsPermission, hasPermission } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";
import { validateBadgeInput } from "@/lib/badgeValidation";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasAnyAccountsPermission(ctx.permissions)) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

  const [{ data: badges, error }, { data: holders }] = await Promise.all([
    supabase.from("badges").select("*").order("sort_order", { ascending: true }).order("name", { ascending: true }),
    supabase.from("user_badges").select("badge_id"),
  ]);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const counts = {};
  for (const h of holders || []) counts[h.badge_id] = (counts[h.badge_id] || 0) + 1;
  return NextResponse.json({ badges: (badges || []).map((b) => ({ ...b, holders: counts[b.id] || 0 })) });
}

export async function POST(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "badges.manage")) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

  const body = await req.json().catch(() => null);
  const v = validateBadgeInput(body, { creating: true });
  if (v.error) return NextResponse.json({ error: v.error }, { status: 400 });

  const { data, error } = await supabase.from("badges").insert({ ...v.value, created_by: ctx.username }).select().maybeSingle();
  if (error) {
    const dup = /duplicate|unique/i.test(error.message);
    return NextResponse.json({ error: dup ? "A badge with that name / slug already exists." : error.message }, { status: dup ? 409 : 500 });
  }

  await logAudit(supabase, { actorUsername: ctx.username, actorRobloxId: ctx.robloxId, action: "badge_created", target: v.value.slug, details: v.value });
  return NextResponse.json({ badge: data });
}
