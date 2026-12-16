import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContextDetailed } from "@/lib/staffAuth";
import { getGroupRole } from "@/lib/roblox";
import { verifySession, SESSION_COOKIE } from "@/lib/jwt";
import { MEDIA_BUCKET } from "@/lib/profileServer";

export const dynamic = "force-dynamic";

// Open /api/account/diagnostics in the browser while logged in. It never shows
// secrets: only yes/no checks and short messages, so it's safe to paste here.
export async function GET(req) {
  const out = {
    env: {
      SUPABASE_URL: !!process.env.SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
      JWT_SECRET: !!process.env.JWT_SECRET,
      ROBLOX_GROUP_ID: !!process.env.ROBLOX_GROUP_ID,
    },
  };

  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token && verifySession(token);
  out.session = session ? "valid" : token ? "INVALID (log out and in again; is JWT_SECRET the same as before?)" : "none (not logged in)";

  const check = async (label, fn) => {
    try {
      const { error } = await fn();
      out.database = out.database || {};
      out.database[label] = error ? "MISSING / ERROR: " + error.message : "ok";
    } catch (e) {
      out.database = out.database || {};
      out.database[label] = "THREW: " + String(e?.message || e);
    }
  };
  await check("users.profile / profile_mod / last_seen_at", () => supabase.from("users").select("profile, profile_mod, last_seen_at").limit(1));
  await check("users.group_role / group_role_at", () => supabase.from("users").select("group_role, group_role_at").limit(1));
  await check("table badges", () => supabase.from("badges").select("id").limit(1));
  await check("table user_badges", () => supabase.from("user_badges").select("user_id").limit(1));
  try {
    const { error } = await supabase.storage.getBucket(MEDIA_BUCKET);
    out.database["storage bucket " + MEDIA_BUCKET] = error ? "MISSING / ERROR: " + error.message : "ok";
  } catch (e) {
    out.database["storage bucket " + MEDIA_BUCKET] = "THREW: " + String(e?.message || e);
  }
  out.hint = Object.values(out.database).some((v) => v !== "ok")
    ? "Some database checks failed: run schema_profiles.sql in the Supabase SQL Editor."
    : "Database looks fine.";

  if (session) {
    const { data: user } = await supabase.from("users").select("*").eq("id", session.userId).maybeSingle();
    out.account = user ? "found (@" + user.roblox_username + ")" : "NOT FOUND for this session";
    if (user) {
      const live = await getGroupRole(user.roblox_id);
      out.roblox = live === null ? "group lookup FAILED right now (rate limit / network)" : "group role: " + live;
      const d = await getStaffContextDetailed(req);
      out.staff = d.ctx
        ? { ok: true, permissions: d.ctx.permissions.size, roleUsed: d.role, roleSource: d.roleSource }
        : { ok: false, reason: d.reason, roleUsed: d.role ?? null, roleSource: d.roleSource ?? null };
    }
  }
  return NextResponse.json(out, { headers: { "Cache-Control": "no-store" } });
}
