import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { SESSION_COOKIE, verifySession } from "@/lib/jwt";
import { getGroupRole } from "@/lib/roblox";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token && verifySession(token);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const { data: user, error: userError } = await supabase
    .from("users")
    .select("id, roblox_id, roblox_username")
    .eq("id", session.userId)
    .maybeSingle();
  if (userError) return NextResponse.json({ error: userError.message }, { status: 500 });
  if (!user) return NextResponse.json({ error: "Account not found" }, { status: 401 });

  const [role, { data: notices, error: noticesError }, { data: reads, error: readsError }] = await Promise.all([
    getGroupRole(user.roblox_id),
    supabase.from("notices").select("id, title, message, audience, roles, usernames").order("created_at", { ascending: true }),
    supabase.from("notice_reads").select("notice_id").eq("user_id", user.id),
  ]);
  if (noticesError) return NextResponse.json({ error: noticesError.message }, { status: 500 });
  if (readsError) return NextResponse.json({ error: readsError.message }, { status: 500 });

  const readIds = new Set((reads || []).map((read) => read.notice_id));
  const currentRole = (role || "").toLowerCase();
  const currentUsername = user.roblox_username.toLowerCase();
  const unread = (notices || [])
    .filter((notice) => {
      if (readIds.has(notice.id)) return false;
      if (notice.audience === "everyone") return true;
      return (
        (notice.roles || []).some((targetRole) => targetRole.toLowerCase() === currentRole) ||
        (notice.usernames || []).some((username) => username.toLowerCase() === currentUsername)
      );
    })
    .map(({ id, title, message }) => ({ id, title, message }));

  return NextResponse.json({ notices: unread });
}
