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
  return NextResponse.json({ whitelist: data || [], catalog: PERMISSIONS });
}

export async function POST(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "whitelist.manage")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { matchType, matchValue, permissions } = await req.json();
  const cleanMatchValue = typeof matchValue === "string" ? matchValue.trim() : "";
  const cleanPermissions = sanitizePermissions(permissions);
  if (!["role", "username"].includes(matchType) || !cleanMatchValue || cleanPermissions.length === 0) {
    return NextResponse.json({ error: "Pick a match type, a value, and at least one permission." }, { status: 400 });
  }

  const { data: existing, error: lookupError } = await supabase
    .from("staff_whitelist")
    .select("id, match_value")
    .eq("match_type", matchType);

  if (lookupError) return NextResponse.json({ error: lookupError.message }, { status: 500 });

  const matchingEntries = (existing || []).filter(
    (entry) => entry.match_value.toLowerCase() === cleanMatchValue.toLowerCase()
  );
  let data;
  let error;
  let action;

  if (matchingEntries.length > 0) {
    const { data: updated, error: updateError } = await supabase
      .from("staff_whitelist")
      .update({ match_value: cleanMatchValue, permissions: cleanPermissions })
      .eq("id", matchingEntries[0].id)
      .select()
      .maybeSingle();
    data = updated;
    error = updateError;
    action = "whitelist_updated";

    if (!error && matchingEntries.length > 1) {
      const { error: duplicateError } = await supabase
        .from("staff_whitelist")
        .delete()
        .in("id", matchingEntries.slice(1).map((entry) => entry.id));
      if (duplicateError) return NextResponse.json({ error: duplicateError.message }, { status: 500 });
    }
  } else {
    const result = await supabase
      .from("staff_whitelist")
      .insert({ match_type: matchType, match_value: cleanMatchValue, permissions: cleanPermissions })
      .select()
      .maybeSingle();
    data = result.data;
    error = result.error;
    action = "whitelist_added";
  }

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action,
    target: cleanMatchValue,
    details: { matchType, permissions: cleanPermissions },
  });

  return NextResponse.json({ entry: data });
}
