import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { maintenanceStatus } from "@/lib/maintenance";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const { data } = await supabase.from("maintenance_settings").select("*").eq("id", true).maybeSingle();
  return NextResponse.json(maintenanceStatus(data));
}
