import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { verifySession, SESSION_COOKIE } from "@/lib/jwt";
import { resolveGroupRole } from "@/lib/groupRole";
import { isBlacklistedFromForm } from "@/lib/blacklist";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req, { params }) {
  const { data: posting } = await supabase
    .from("job_postings")
    .select("*")
    .eq("slug", params.slug)
    .maybeSingle();

  if (!posting) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const now = Date.now();
  const effectivelyOpen =
    posting.status === "open" ||
    (posting.status === "scheduled" &&
      posting.scheduled_open_at &&
      new Date(posting.scheduled_open_at).getTime() <= now);

  if (!effectivelyOpen) {
    return NextResponse.json({ error: "This posting is not currently open." }, { status: 404 });
  }

  let blacklisted = false;
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token && verifySession(token);
  if (session) {
    const { data: user } = await supabase.from("users").select("roblox_id, roblox_username").eq("id", session.userId).maybeSingle();
    if (user) {
      const groupRole = await resolveGroupRole(user);
      blacklisted = await isBlacklistedFromForm(supabase, {
        robloxUsername: user.roblox_username,
        groupRole,
        jobSlug: params.slug,
      });
    }
  }

  return NextResponse.json({ posting, blacklisted });
}
