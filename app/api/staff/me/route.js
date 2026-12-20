import { NextResponse } from "next/server";
import { getStaffContext } from "@/lib/staffAuth";

export async function GET(req) {
  const ctx = await getStaffContext(req);
  if (!ctx) return NextResponse.json({ staff: null });
  return NextResponse.json({
    staff: { username: ctx.username, role: ctx.role, permissions: [...ctx.permissions] },
  });
}
