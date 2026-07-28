import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const { data, error } = await supabase
    .from("job_postings")
    .select("*")
    .in("status", ["open", "scheduled"])
    .order("created_at", { ascending: false });

  if (error) {
    console.error("postings GET failed", error);
    return NextResponse.json({ postings: [] });
  }
  return NextResponse.json({ postings: data || [] });
}
