import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";

export const dynamic = "force-dynamic";

// Any staff member (with at least one permission, of any kind) can see the
// list of form titles/slugs - needed to pick specific forms when scoping a
// whitelist or blacklist entry, even if they personally can't manage forms.
export async function GET(req) {
  const ctx = await getStaffContext(req);
  if (!ctx) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

  const { data, error } = await supabase
    .from("job_postings")
    .select("slug, title")
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ forms: data || [] });
}
