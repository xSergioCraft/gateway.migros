import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { DEFAULT_PROFILE, MOD_FIELDS, lockedFieldIds, normalizeProfile } from "@/lib/profile";
import { deleteMediaByUrl, getSessionUser, mediaPrefix, readProfile } from "@/lib/profileServer";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });
  return NextResponse.json({ profile: readProfile(user) });
}

// Saves the profile. Send the keys you want to change (or the whole draft).
// Anything staff locked on this account is rejected, not silently dropped, so
// the editor can tell the person why.
export async function PATCH(req) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid body." }, { status: 400 });

  const opts = { mediaPrefix: mediaPrefix() };
  const current = normalizeProfile(user.profile, DEFAULT_PROFILE, opts);
  const next = normalizeProfile(body, current, opts);

  const locked = lockedFieldIds(user.profile_mod);
  const blocked = [];
  for (const f of MOD_FIELDS) {
    if (!locked.includes(f.id)) continue;
    if (f.keys.some((k) => JSON.stringify(next[k]) !== JSON.stringify(current[k]))) blocked.push(f.label);
  }
  if (blocked.length) {
    return NextResponse.json(
      { error: `Staff locked these parts of your profile, so they can't be changed right now: ${blocked.join(", ")}.`, locked: blocked },
      { status: 403 }
    );
  }

  // Uploaded images must live in this person's own folder.
  for (const key of ["avatarUrl", "bannerUrl"]) {
    if (next[key] && next[key] !== current[key] && !next[key].startsWith(`${mediaPrefix()}${user.id}/`)) {
      return NextResponse.json({ error: "That image wasn't uploaded from your account." }, { status: 400 });
    }
  }

  const { error } = await supabase.from("users").update({ profile: next, last_seen_at: new Date().toISOString() }).eq("id", user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Replaced / removed pictures are deleted from storage.
  if (current.bannerUrl && current.bannerUrl !== next.bannerUrl) await deleteMediaByUrl(current.bannerUrl, user.id);
  if (current.avatarUrl && current.avatarUrl !== next.avatarUrl) await deleteMediaByUrl(current.avatarUrl, user.id);

  return NextResponse.json({ profile: next });
}
