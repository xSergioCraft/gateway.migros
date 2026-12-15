import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { hasPermission } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";
import { enqueueNotification } from "@/lib/notify";
import { LOCK_DURATIONS, MOD_FIELDS, clearedValues, normalizeProfile, DEFAULT_PROFILE } from "@/lib/profile";
import { deleteMediaByUrl, mediaPrefix, readProfile } from "@/lib/profileServer";

export const dynamic = "force-dynamic";

const FIELD_IDS = MOD_FIELDS.map((f) => f.id);

function deny(msg = "Not authorized", status = 403) {
  return NextResponse.json({ error: msg }, { status });
}

// One endpoint for every profile moderation action:
//   { action: "clear",      fields: ["bio", "banner", ...], reason }       needs profiles.moderate
//   { action: "restrict",   fields: ["bio", ... | "all"], duration, reason } needs profiles.restrict
//   { action: "unrestrict" }                                              needs profiles.restrict
//   { action: "hide", reason } / { action: "unhide" }                     needs profiles.hide
export async function POST(req, { params }) {
  const ctx = await getStaffContext(req);
  if (!ctx) return deny();

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return deny("Invalid body.", 400);

  const { data: user } = await supabase.from("users").select("*").eq("id", params.id).maybeSingle();
  if (!user) return deny("Account not found.", 404);

  const reason = String(body.reason || "").trim().slice(0, 300);
  const mod = { ...(user.profile_mod || {}) };
  const audit = (action, details) =>
    logAudit(supabase, { actorUsername: ctx.username, actorRobloxId: ctx.robloxId, action, target: user.roblox_username, details });
  const dm = (text) => enqueueNotification(supabase, user.discord_user_id, text, "profileUpdates");
  const needReason = () => (reason.length < 3 ? deny("Write a short reason (it's kept in the logs and shown to the user).", 400) : null);
  const save = async (patch) => {
    const { error } = await supabase.from("users").update(patch).eq("id", user.id);
    return error ? deny(error.message, 500) : NextResponse.json({ success: true });
  };

  switch (body.action) {
    case "clear": {
      if (!hasPermission(ctx.permissions, "profiles.moderate")) return deny();
      const fields = (Array.isArray(body.fields) ? body.fields : []).filter((f) => FIELD_IDS.includes(f));
      if (!fields.length) return deny("Pick at least one part of the profile to clear.", 400);
      const bad = needReason();
      if (bad) return bad;

      const current = readProfile(user);
      const next = normalizeProfile(clearedValues(fields), current, { mediaPrefix: mediaPrefix() });
      if (fields.includes("avatar")) await deleteMediaByUrl(current.avatarUrl, user.id);
      if (fields.includes("banner")) await deleteMediaByUrl(current.bannerUrl, user.id);

      const res = await save({ profile: next });
      if (!res.ok) return res;
      await audit("profile_cleared", { fields, reason });
      await dm(`⚠️ Staff cleared part of your Migros profile (${fields.map((f) => MOD_FIELDS.find((m) => m.id === f).label.toLowerCase()).join(", ")}). Reason: ${reason}`);
      return res;
    }

    case "restrict": {
      if (!hasPermission(ctx.permissions, "profiles.restrict")) return deny();
      let fields = (Array.isArray(body.fields) ? body.fields : []).filter((f) => f === "all" || FIELD_IDS.includes(f));
      if (!fields.length) return deny("Pick what to lock.", 400);
      if (fields.includes("all")) fields = ["all"];
      const duration = LOCK_DURATIONS.find((d) => d.id === body.duration);
      if (!duration) return deny("Pick a duration.", 400);
      const bad = needReason();
      if (bad) return bad;

      const until = duration.ms ? new Date(Date.now() + duration.ms).toISOString() : null;
      mod.restriction = { fields, until, reason, by: ctx.username, at: new Date().toISOString() };
      const res = await save({ profile_mod: mod });
      if (!res.ok) return res;
      await audit("profile_restricted", { fields, until, reason });
      await dm(`🔒 Staff restricted editing of your Migros profile${until ? ` until ${until.slice(0, 10)}` : ""}. Reason: ${reason}`);
      return res;
    }

    case "unrestrict": {
      if (!hasPermission(ctx.permissions, "profiles.restrict")) return deny();
      delete mod.restriction;
      const res = await save({ profile_mod: mod });
      if (!res.ok) return res;
      await audit("profile_unrestricted", reason ? { reason } : undefined);
      await dm("🔓 Staff lifted the editing restriction on your Migros profile.");
      return res;
    }

    case "hide": {
      if (!hasPermission(ctx.permissions, "profiles.hide")) return deny();
      const bad = needReason();
      if (bad) return bad;
      mod.hidden = { on: true, reason, by: ctx.username, at: new Date().toISOString() };
      const res = await save({ profile_mod: mod });
      if (!res.ok) return res;
      await audit("profile_hidden", { reason });
      await dm(`🙈 Staff hid your Migros profile from other members. Reason: ${reason}`);
      return res;
    }

    case "unhide": {
      if (!hasPermission(ctx.permissions, "profiles.hide")) return deny();
      delete mod.hidden;
      const res = await save({ profile_mod: mod });
      if (!res.ok) return res;
      await audit("profile_unhidden", reason ? { reason } : undefined);
      await dm("👀 Staff made your Migros profile visible again.");
      return res;
    }

    default:
      return deny("Unknown action.", 400);
  }
}
