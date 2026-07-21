import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from("job_postings")
    .select("*")
    .or(`status.eq.open,and(status.eq.scheduled,scheduled_open_at.lte.${nowIso})`)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("postings GET failed", error);
    return NextResponse.json({ postings: [] });
  }
  return NextResponse.json({ postings: data || [] });
}
