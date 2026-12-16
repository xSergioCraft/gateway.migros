import { NextResponse } from "next/server";
import { getStaffContextDetailed } from "@/lib/staffAuth";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const { ctx, reason, role, roleSource } = await getStaffContextDetailed(req);
  if (ctx) {
    return NextResponse.json({
      staff: { username: ctx.username, role: ctx.role, permissions: [...ctx.permissions] },
    });
  }
  // Roblox didn't answer and we have no stored role: that's a temporary
  // failure, not "you have no permissions". 503 tells the site to keep what it
  // already knows and retry, instead of hiding the staff panel.
  if (reason === "role_unavailable") {
    return NextResponse.json({ staff: null, transient: true, reason }, { status: 503 });
  }
  return NextResponse.json({ staff: null, reason, role: role ?? null, roleSource: roleSource ?? null });
}
