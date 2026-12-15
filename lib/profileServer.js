// Server-only helpers for profiles, badges and profile media.
import { supabase } from "@/lib/supabase";
import { verifySession, SESSION_COOKIE } from "@/lib/jwt";
import {
  DEFAULT_PROFILE,
  effectivePresence,
  normalizeProfile,
} from "@/lib/profile";

export const MEDIA_BUCKET = "profile-media";

export function mediaPrefix() {
  const base = String(process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  return `${base}/storage/v1/object/public/${MEDIA_BUCKET}/`;
}

export function readProfile(user) {
  return normalizeProfile(user?.profile, DEFAULT_PROFILE, { mediaPrefix: mediaPrefix() });
}

// The logged-in account for this request (full row, server side only), or null.
export async function getSessionUser(req) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token && verifySession(token);
  if (!session) return null;
  const { data } = await supabase.from("users").select("*").eq("id", session.userId).maybeSingle();
  return data || null;
}

const BADGE_FIELDS = "id, slug, name, description, icon, color, display, sort_order";

function sortBadges(list) {
  return list.sort((a, b) => (a.sort_order ?? 100) - (b.sort_order ?? 100) || String(a.awardedAt).localeCompare(String(b.awardedAt)));
}

function shapeBadge(row) {
  const b = row.badges;
  if (!b) return null;
  return {
    id: b.id,
    slug: b.slug,
    name: b.name,
    description: b.description,
    icon: b.icon,
    color: b.color,
    display: b.display,
    sort_order: b.sort_order,
    awardedAt: row.awarded_at,
    awardedBy: row.awarded_by || null,
    note: row.note || "",
  };
}

// Map of userId -> [badge, ...] for one user (pass an id) or for everybody.
export async function getBadgesByUser(userId = null) {
  let q = supabase.from("user_badges").select(`user_id, awarded_at, awarded_by, note, badges(${BADGE_FIELDS})`);
  if (userId) q = q.eq("user_id", userId);
  const { data } = await q;
  const map = new Map();
  for (const row of data || []) {
    const b = shapeBadge(row);
    if (!b) continue;
    if (!map.has(row.user_id)) map.set(row.user_id, []);
    map.get(row.user_id).push(b);
  }
  for (const list of map.values()) sortBadges(list);
  return map;
}

// What other people see on the card, honouring the owner's privacy toggles.
export function buildCard(user, badges, { robloxAvatarUrl, role }) {
  const profile = readProfile(user);
  const hidden = new Set(profile.hiddenBadges);
  const shownBadges = profile.show.badges ? (badges || []).filter((b) => !hidden.has(b.id)) : [];
  const presence = effectivePresence(profile.status, user.last_seen_at);
  const showPresence = profile.show.presence;
  const hasStatus = profile.customStatus.text || profile.customStatus.emoji;

  return {
    username: user.roblox_username,
    displayName: profile.displayName,
    pronouns: profile.pronouns,
    bio: profile.bio,
    accentColor: profile.accentColor,
    bannerColor: profile.bannerColor,
    bannerUrl: profile.bannerUrl,
    avatarUrl: profile.avatarMode === "custom" && profile.avatarUrl ? profile.avatarUrl : robloxAvatarUrl || "",
    presence: showPresence ? presence : null,
    customStatus: hasStatus && (!showPresence || presence !== "offline") ? profile.customStatus : null,
    links: profile.links,
    role: profile.show.groupRole ? role || "Not in group" : null,
    robloxId: profile.show.robloxId ? user.roblox_id : null,
    memberSince: profile.show.memberSince ? user.created_at : null,
    badges: shownBadges,
  };
}

// Best-effort removal of an old image from our bucket. Only ever deletes files
// inside `ownerFolder/` so nobody can make us delete someone else's media.
export async function deleteMediaByUrl(url, ownerFolder) {
  try {
    const prefix = mediaPrefix();
    if (!url || !url.startsWith(prefix)) return;
    const path = url.slice(prefix.length);
    if (!path.startsWith(ownerFolder + "/") || path.includes("..")) return;
    await supabase.storage.from(MEDIA_BUCKET).remove([path]);
  } catch {
    /* ignore */
  }
}

export function randomName() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// Step 1 of a direct-to-storage upload: a one-time signed URL.
export async function createSignedUpload(path) {
  const { data, error } = await supabase.storage.from(MEDIA_BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    const msg = /not found|bucket/i.test(error?.message || "")
      ? "The storage bucket is missing. Run schema_profiles.sql in Supabase first."
      : error?.message || "Couldn't start the upload.";
    return { error: msg };
  }
  const { data: pub } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  return { signedUrl: data.signedUrl, publicUrl: pub.publicUrl, path };
}

// Fallback when the browser can't reach storage directly (small files only).
export const PROXY_MAX = 4 * 1024 * 1024;

export async function proxyUpload(file, path, contentType) {
  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, Buffer.from(await file.arrayBuffer()), { contentType, upsert: false, cacheControl: "31536000" });
  if (error) return { error: error.message };
  const { data: pub } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  return { publicUrl: pub.publicUrl, path };
}
