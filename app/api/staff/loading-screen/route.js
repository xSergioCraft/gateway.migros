import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { logAudit } from "@/lib/audit";
import { canEditLoadingScreenContent, canManageLoadingScreen } from "@/lib/permissions";
import { normalizeConfig, mergeContentOnly } from "@/lib/loadingScreen";
import { LOADING_SCREEN_TAG, getLoadingScreenConfigFresh } from "@/lib/loadingScreenServer";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !canEditLoadingScreenContent(ctx.permissions)) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }
  const config = await getLoadingScreenConfigFresh();
  return NextResponse.json({
    config,
    canFull: canManageLoadingScreen(ctx.permissions),
  });
}

export async function PUT(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !canEditLoadingScreenContent(ctx.permissions)) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const full = canManageLoadingScreen(ctx.permissions);
  const current = await getLoadingScreenConfigFresh();
  // Content-only editors can never change the look, timing or toggles, even
  // if they send those fields by hand.
  const config = full ? normalizeConfig(body?.config) : mergeContentOnly(current, body?.config);

  const { error } = await supabase
    .from("loading_screen_settings")
    .upsert({ id: true, config, updated_by: ctx.username, updated_at: new Date().toISOString() });

  if (error) {
    const missing = /relation .* does not exist|schema cache/i.test(error.message || "");
    return NextResponse.json(
      { error: missing ? "The loading_screen_settings table is missing. Run schema_loading_screen.sql in Supabase first." : error.message },
      { status: 500 }
    );
  }

  revalidateTag(LOADING_SCREEN_TAG);

  await logAudit(supabase, {
    actorUsername: ctx.username,
    actorRobloxId: ctx.robloxId,
    action: "loading_screen_updated",
    target: "loading_screen_settings",
    details: {
      scope: full ? "full" : "content",
      messages: config.messages.length,
      owners: config.owners.people.length,
      enabled: config.enabled,
      winterTheme: config.winterTheme,
      background: config.background.type,
      transition: config.transition,
    },
  });

  return NextResponse.json({ config });
}
