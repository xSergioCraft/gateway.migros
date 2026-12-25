import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { hasPermission } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

function uniqueValues(values) {
  if (!Array.isArray(values)) return [];
  const seen = new Set();
  return values
    .filter((value) => typeof value === "string")
    .map((value) => value.trim())
    .filter((value) => {
      const key = value.toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function audienceLabel(notice) {
  if (notice.audience === "everyone") return "Everyone";
  const recipients = [
    ...(notice.roles || []).map((role) => `Role: ${role}`),
    ...(notice.usernames || []).map((username) => `@${username}`),
  ];
  return recipients.join(", ");
}

export async function GET(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "notices.send")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { data, error } = await supabase
    .from("notices")
    .select("id, title, audience, roles, usernames, created_at")
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({
    notices: (data || []).map((notice) => ({ ...notice, audienceLabel: audienceLabel(notice) })),
  });
}

export async function POST(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "notices.send")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const body = await req.json();
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const roles = uniqueValues(body.roles);
  const usernames = uniqueValues(body.usernames);
  const audience = body.audience;

  if (!title || title.length > 120 || !message || message.length > 5000) {
    return NextResponse.json({ error: "Enter a title (up to 120 characters) and a notice (up to 5000 characters)." }, { status: 400 });
  }
  if (!["everyone", "roles", "users", "selected"].includes(audience)) {
    return NextResponse.json({ error: "Choose a valid audience." }, { status: 400 });
  }
  if ((audience === "roles" || audience === "selected") && roles.length === 0) {
    return NextResponse.json({ error: "Enter at least one role." }, { status: 400 });
  }
  if ((audience === "users" || audience === "selected") && usernames.length === 0) {
    return NextResponse.json({ error: "Enter at least one username." }, { status: 400 });
  }

  const noticeRoles = audience === "roles" || audience === "selected" ? roles : [];
  const noticeUsernames = audience === "users" || audience === "selected" ? usernames : [];
  const { data, error } = await supabase
    .from("notices")
    .insert({
      title,
      message,
      audience: audience === "selected" ? "selected" : audience,
      roles: noticeRoles,
      usernames: noticeUsernames,
      created_by: ctx.username,
    })
    .select("id, title, audience, roles, usernames, created_at")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "notice_sent",
    target: title,
    details: { audience, roles: noticeRoles, usernames: noticeUsernames },
  });

  return NextResponse.json({ notice: data });
}
