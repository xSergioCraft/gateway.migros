// Single source of truth for Discord-style profiles. Used by the API (to
// validate what gets stored), by the editor / card (to render) and by the
// staff panel. No server-only imports on purpose, so client code can use it.

export const LIMITS = {
  displayName: 32,
  pronouns: 24,
  bio: 300,
  statusText: 60,
  statusEmoji: 8,
  links: 3,
  linkLabel: 24,
  linkUrl: 200,
  avatarBytes: 4 * 1024 * 1024,
  bannerBytes: 8 * 1024 * 1024,
};

export const MEDIA_TYPES = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

export const PRONOUN_PRESETS = ["he/him", "she/her", "they/them", "he/they", "she/they", "any pronouns", "ask me"];

export const STATUSES = [
  { id: "online", label: "Online", hint: "Shown as available while you're on the site." },
  { id: "idle", label: "Away", hint: "Shown as away while you're on the site." },
  { id: "dnd", label: "Do not disturb", hint: "Shown as busy while you're on the site." },
  { id: "invisible", label: "Invisible", hint: "You appear offline to everyone." },
];

export const VISIBILITY = [
  { id: "everyone", label: "Everyone", hint: "Anyone with the link can see it." },
  { id: "members", label: "Signed-in members only", hint: "Only people logged in to the Gateway." },
  { id: "private", label: "Only me", hint: "Just you (and staff who moderate profiles)." },
];

export const ACCENT_SWATCHES = ["#E2A63B", "#E8743B", "#C4483C", "#D6479B", "#8B5CF6", "#2F6FDB", "#1AA5B8", "#2F8F6C", "#7A9A3A", "#5C6478"];
export const BANNER_SWATCHES = ["#1B2A4A", "#3A1F0E", "#4A1D2B", "#2D1B4A", "#10343A", "#1F3A24", "#3B3B3B", "#E2A63B"];

export const DEFAULT_PROFILE = {
  displayName: "",
  pronouns: "",
  bio: "",
  accentColor: "#E2A63B",
  bannerColor: "#1B2A4A",
  bannerUrl: "",
  avatarMode: "roblox", // "roblox" | "custom"
  avatarUrl: "",
  status: "online", // chosen status: online | idle | dnd | invisible
  customStatus: { emoji: "", text: "" },
  links: [],
  visibility: "everyone",
  show: { badges: true, robloxId: true, groupRole: true, memberSince: true, presence: true },
  hiddenBadges: [], // badge ids the user chose not to display
};

// A user is shown as offline when their last heartbeat is older than this.
export const PRESENCE_TIMEOUT_MS = 6 * 60 * 1000;

const ENUMS = {
  avatarMode: ["roblox", "custom"],
  status: STATUSES.map((s) => s.id),
  visibility: VISIBILITY.map((v) => v.id),
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isHexColor(v) {
  return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);
}

function cleanText(v, max) {
  if (typeof v !== "string") return null;
  // strip control characters, collapse nothing else (bio keeps its line breaks)
  return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").slice(0, max);
}

export function cleanLinks(list) {
  const out = [];
  for (const item of Array.isArray(list) ? list : []) {
    if (out.length >= LIMITS.links) break;
    const label = cleanText(item?.label, LIMITS.linkLabel)?.trim();
    let url = cleanText(item?.url, LIMITS.linkUrl)?.trim();
    if (!label || !url) continue;
    if (!/^https?:\/\//i.test(url)) url = "https://" + url;
    try {
      const u = new URL(url);
      if (u.protocol !== "https:" && u.protocol !== "http:") continue;
      out.push({ label, url: u.toString() });
    } catch {
      /* skip invalid */
    }
  }
  return out;
}

// Takes anything (stored JSON, request body) and returns a complete, valid
// profile. Unknown keys / invalid values are dropped; `base` is the fallback.
// Image URLs are only accepted when they start with `mediaPrefix` (our own
// storage bucket) - nobody can hot-link random URLs into someone's card.
export function normalizeProfile(input, base = DEFAULT_PROFILE, { mediaPrefix } = {}) {
  const src = input && typeof input === "object" ? input : {};
  const out = {
    ...DEFAULT_PROFILE,
    ...base,
    customStatus: { ...DEFAULT_PROFILE.customStatus, ...(base.customStatus || {}) },
    show: { ...DEFAULT_PROFILE.show, ...(base.show || {}) },
    links: [...(base.links || [])],
    hiddenBadges: [...(base.hiddenBadges || [])],
  };

  for (const [key, allowed] of Object.entries(ENUMS)) {
    if (allowed.includes(src[key])) out[key] = src[key];
  }
  for (const [key, max] of [["displayName", LIMITS.displayName], ["pronouns", LIMITS.pronouns], ["bio", LIMITS.bio]]) {
    const t = cleanText(src[key], max);
    if (t !== null) out[key] = key === "bio" ? t.replace(/\r\n/g, "\n").trim() : t.replace(/\s+/g, " ").trim();
  }
  if (isHexColor(src.accentColor)) out.accentColor = src.accentColor;
  if (isHexColor(src.bannerColor)) out.bannerColor = src.bannerColor;

  for (const key of ["bannerUrl", "avatarUrl"]) {
    if (typeof src[key] === "string") {
      const v = src[key].trim();
      out[key] = v === "" ? "" : mediaPrefix && v.startsWith(mediaPrefix) && v.length < 400 ? v : out[key];
    }
  }

  if (src.customStatus && typeof src.customStatus === "object") {
    const emoji = cleanText(src.customStatus.emoji, LIMITS.statusEmoji);
    const text = cleanText(src.customStatus.text, LIMITS.statusText);
    if (emoji !== null) out.customStatus.emoji = emoji.trim();
    if (text !== null) out.customStatus.text = text.replace(/\s+/g, " ").trim();
  }

  if (Array.isArray(src.links)) out.links = cleanLinks(src.links);

  if (src.show && typeof src.show === "object") {
    for (const key of Object.keys(DEFAULT_PROFILE.show)) {
      if (typeof src.show[key] === "boolean") out.show[key] = src.show[key];
    }
  }
  if (Array.isArray(src.hiddenBadges)) {
    out.hiddenBadges = [...new Set(src.hiddenBadges.filter((id) => typeof id === "string" && UUID.test(id)))].slice(0, 100);
  }

  // Custom avatar without an image falls back to the Roblox avatar.
  if (out.avatarMode === "custom" && !out.avatarUrl) out.avatarMode = "roblox";
  return out;
}

/* ---------------- moderation ---------------- */

// What a staff member can lock / clear. "all" locks every field below.
export const MOD_FIELDS = [
  { id: "name", label: "Display name", keys: ["displayName"] },
  { id: "pronouns", label: "Pronouns", keys: ["pronouns"] },
  { id: "bio", label: "Bio", keys: ["bio"] },
  { id: "avatar", label: "Profile picture", keys: ["avatarMode", "avatarUrl"] },
  { id: "banner", label: "Banner (image & color)", keys: ["bannerUrl", "bannerColor"] },
  { id: "status", label: "Custom status", keys: ["customStatus"] },
  { id: "links", label: "Links", keys: ["links"] },
];

export const LOCK_DURATIONS = [
  { id: "1d", label: "24 hours", ms: 24 * 3600 * 1000 },
  { id: "7d", label: "7 days", ms: 7 * 24 * 3600 * 1000 },
  { id: "30d", label: "30 days", ms: 30 * 24 * 3600 * 1000 },
  { id: "forever", label: "Until a staff member lifts it", ms: null },
];

// The restriction that is in force right now (null when none / expired).
// Stored as profile_mod.restriction = { fields: [...|"all"], until, reason, by, at }.
export function activeRestriction(mod, now = Date.now()) {
  const r = mod?.restriction;
  if (!r || !Array.isArray(r.fields) || r.fields.length === 0) return null;
  if (r.until && new Date(r.until).getTime() <= now) return null;
  return r;
}

export function lockedFieldIds(mod, now = Date.now()) {
  const r = activeRestriction(mod, now);
  if (!r) return [];
  return r.fields.includes("all") ? MOD_FIELDS.map((f) => f.id) : r.fields.filter((f) => MOD_FIELDS.some((m) => m.id === f));
}

export function isAllLocked(mod, now = Date.now()) {
  return !!activeRestriction(mod, now)?.fields.includes("all");
}

export function isHidden(mod) {
  return !!mod?.hidden?.on;
}

// Returns the default values for the given moderation fields (used to "clear" them).
export function clearedValues(fieldIds) {
  const out = {};
  for (const f of MOD_FIELDS) {
    if (!fieldIds.includes(f.id)) continue;
    for (const key of f.keys) out[key] = structuredCloneSafe(DEFAULT_PROFILE[key]);
  }
  return out;
}

function structuredCloneSafe(v) {
  return v && typeof v === "object" ? JSON.parse(JSON.stringify(v)) : v;
}

/* ---------------- presence ---------------- */

export function effectivePresence(status, lastSeenAt, now = Date.now()) {
  if (status === "invisible") return "offline";
  const seen = lastSeenAt ? new Date(lastSeenAt).getTime() : 0;
  if (!seen || now - seen > PRESENCE_TIMEOUT_MS) return "offline";
  return ENUMS.status.includes(status) ? status : "online";
}

export const PRESENCE_LABEL = { online: "Online", idle: "Away", dnd: "Do not disturb", offline: "Offline" };

/* ---------------- badges ---------------- */

export const BADGE_DISPLAYS = [
  { id: "both", label: "Icon + tag" },
  { id: "icon", label: "Icon only" },
  { id: "tag", label: "Tag only" },
];

export function badgeIsImage(icon) {
  return typeof icon === "string" && /^https?:\/\//i.test(icon);
}

export function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export function initialsOf(name) {
  return (name || "?").slice(0, 1).toUpperCase();
}

export function formatMemberSince(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  } catch {
    return "";
  }
}
