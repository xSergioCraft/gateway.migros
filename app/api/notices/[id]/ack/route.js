import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { SESSION_COOKIE, verifySession } from "@/lib/jwt";
import { getGroupRole } from "@/lib/roblox";

export async function POST(req, { params }) {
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

  const { data: notice, error: noticeError } = await supabase
    .from("notices")
    .select("audience, roles, usernames")
    .eq("id", params.id)
    .maybeSingle();
  if (noticeError) return NextResponse.json({ error: noticeError.message }, { status: 500 });
  if (!notice) return NextResponse.json({ error: "Notice not found" }, { status: 404 });

  if (notice.audience !== "everyone") {
    const role = await getGroupRole(user.roblox_id);
    const isRecipient =
      (notice.roles || []).some((targetRole) => targetRole.toLowerCase() === (role || "").toLowerCase()) ||
      (notice.usernames || []).some((username) => username.toLowerCase() === user.roblox_username.toLowerCase());
    if (!isRecipient) return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { error } = await supabase
    .from("notice_reads")
    .upsert({ notice_id: params.id, user_id: user.id }, { onConflict: "notice_id,user_id" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ success: true });
}
