import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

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

  return NextResponse.json({ posting });
}
