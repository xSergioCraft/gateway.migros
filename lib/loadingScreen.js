// Single source of truth for the loading screen. Used by:
//  - the server (validate what staff save, read the config for the layout),
//  - the browser (render the loader and the live preview in the staff panel).
// No server-only imports on purpose, so client components can import it too.

export const BUCKET = "loading-screen";

export const LIMITS = {
  messages: 30,
  owners: 8,
  statusLines: 10,
  imageBytes: 8 * 1024 * 1024,
  videoBytes: 50 * 1024 * 1024, // Supabase free plan caps every upload at 50 MB
};

export const UPLOAD_TYPES = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/svg+xml": "svg",
  "video/mp4": "mp4",
  "video/webm": "webm",
};

export const FREQUENCIES = [
  { value: "session", label: "Once per browser session (recommended)" },
  { value: "daily", label: "Once a day" },
  { value: "always", label: "Every time the site loads" },
];

export const TRANSITIONS = [
  { value: "iris", label: "Iris — the logo opens like a portal" },
  { value: "doors", label: "Doors — opens from the center" },
  { value: "fly", label: "Fly — the logo flies to the header" },
  { value: "fade", label: "Fade — simple cross-fade" },
];

export const BACKGROUND_TYPES = [
  { value: "default", label: "Migros animated (default)" },
  { value: "color", label: "Solid color" },
  { value: "image", label: "Image" },
  { value: "video", label: "Video" },
];

export const LOGO_ANIMATIONS = [
  { value: "float", label: "Float" },
  { value: "bounce", label: "Bounce" },
  { value: "pulse", label: "Pulse" },
  { value: "none", label: "None" },
];

export const MESSAGE_KINDS = [
  { value: "update", label: "What's new", icon: "sparkle" },
  { value: "tip", label: "Pro tip", icon: "bulb" },
  { value: "info", label: "Did you know", icon: "info" },
  { value: "event", label: "Event", icon: "calendar" },
];

export const DEFAULT_CONFIG = {
  enabled: true,
  winterTheme: false,
  frequency: "session",
  minSeconds: 5,
  maxSeconds: 12,
  allowSkip: true,
  transition: "iris",

  brand: {
    name: "Migros Corporation",
    tagline: "Your local market, every day",
    logoUrl: "", // empty = the animated Migros mark
    logoAnimation: "float",
  },

  theme: {
    accent: "#ff8a2b",
    accentInk: "#1c0e03",
    background: "#130b06",
    surface: "#1d120a",
    text: "#f8eee4",
    muted: "#bba48f",
  },

  background: {
    type: "default",
    imageUrl: "",
    videoUrl: "",
    overlay: 0.5, // 0 – 0.9, darkens an image / video so text stays readable
    blur: 0, // 0 – 24 px
  },

  showProgress: true,
  statusLines: ["Stocking the shelves…", "Warming up the registers…", "Opening the doors…"],
  readyLine: "Welcome in!",

  rotateSeconds: 3.5,
  shuffle: false,
  messages: [
    {
      id: "m1",
      kind: "update",
      label: "",
      title: "Migros Rush is live",
      text: "Warm up between shifts with our 60-second mini-game on the home page. Beat your best run!",
      imageUrl: "",
    },
    {
      id: "m2",
      kind: "update",
      label: "",
      title: "Sessions board",
      text: "Browse upcoming shifts, trainings and events, then sign up from the Sessions page.",
      imageUrl: "",
    },
    {
      id: "m3",
      kind: "tip",
      label: "",
      title: "Never miss a shift",
      text: "Add your Discord ID in your account settings and we'll DM you when a session you joined starts.",
      imageUrl: "",
    },
    {
      id: "m4",
      kind: "info",
      label: "",
      title: "Make it yours",
      text: "Pick a light, dark or default theme and a compact layout from your account settings.",
      imageUrl: "",
    },
    {
      id: "m5",
      kind: "event",
      label: "",
      title: "We're hiring",
      text: "Store Colleague, Security, Supervision and more. Apply on the Careers page and track your status live.",
      imageUrl: "",
    },
  ],

  owners: {
    show: true,
    title: "Led by",
    people: [
      { id: "o1", name: "Ownership Team", role: "Migros Corporation", avatarUrl: "" },
    ],
  },

  footerText: "Migros Corporation · Roblox Shopping Community",
};

/* ---------- sanitizers ---------- */

const HEX = /^#[0-9a-f]{6}$/i;

function str(v, max, fallback = "") {
  if (typeof v !== "string") return fallback;
  return v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
}

function color(v, fallback) {
  return typeof v === "string" && HEX.test(v.trim()) ? v.trim().toLowerCase() : fallback;
}

function num(v, min, max, fallback) {
  const n = typeof v === "number" ? v : parseFloat(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function bool(v, fallback) {
  return typeof v === "boolean" ? v : fallback;
}

function oneOf(v, list, fallback) {
  return list.some((o) => o.value === v) ? v : fallback;
}

// Only https links or same-site paths. Blocks javascript:, data:, http:, etc.
export function safeUrl(v) {
  if (typeof v !== "string") return "";
  const u = v.trim();
  if (!u || u.length > 600) return "";
  if (/^https:\/\/[^\s"'<>\\]+$/i.test(u)) return u;
  if (/^\/(?!\/)[^\s"'<>\\]*$/.test(u)) return u;
  return "";
}

function cleanId(v, fallback) {
  const s = typeof v === "string" ? v.replace(/[^a-z0-9_-]/gi, "").slice(0, 24) : "";
  return s || fallback;
}

// Takes anything (a half-filled form, an old saved version, hostile JSON) and
// returns a complete, safe config. Missing fields fall back to the Migros defaults.
export function normalizeConfig(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const D = DEFAULT_CONFIG;
  const brand = r.brand && typeof r.brand === "object" ? r.brand : {};
  const theme = r.theme && typeof r.theme === "object" ? r.theme : {};
  const bg = r.background && typeof r.background === "object" ? r.background : {};
  const owners = r.owners && typeof r.owners === "object" ? r.owners : {};

  const minSeconds = num(r.minSeconds, 1, 15, D.minSeconds);
  const maxSeconds = Math.max(minSeconds + 2, num(r.maxSeconds, 3, 30, D.maxSeconds));

  const messages = (Array.isArray(r.messages) ? r.messages : D.messages)
    .slice(0, LIMITS.messages)
    .map((m, i) => ({
      id: cleanId(m?.id, "m" + (i + 1)),
      kind: oneOf(m?.kind, MESSAGE_KINDS, "update"),
      label: str(m?.label, 24),
      title: str(m?.title, 80),
      text: str(m?.text, 280),
      imageUrl: safeUrl(m?.imageUrl),
    }))
    .filter((m) => m.title || m.text);

  const people = (Array.isArray(owners.people) ? owners.people : D.owners.people)
    .slice(0, LIMITS.owners)
    .map((p, i) => ({
      id: cleanId(p?.id, "o" + (i + 1)),
      name: str(p?.name, 40),
      role: str(p?.role, 40),
      avatarUrl: safeUrl(p?.avatarUrl),
    }))
    .filter((p) => p.name);

  const statusLines = (Array.isArray(r.statusLines) ? r.statusLines : D.statusLines)
    .slice(0, LIMITS.statusLines)
    .map((s) => str(s, 60))
    .filter(Boolean);

  return {
    enabled: bool(r.enabled, D.enabled),
    winterTheme: bool(r.winterTheme, D.winterTheme),
    frequency: oneOf(r.frequency, FREQUENCIES, D.frequency),
    minSeconds,
    maxSeconds,
    allowSkip: bool(r.allowSkip, D.allowSkip),
    transition: oneOf(r.transition, TRANSITIONS, D.transition),

    brand: {
      name: str(brand.name, 60, D.brand.name) || D.brand.name,
      tagline: str(brand.tagline, 80, D.brand.tagline),
      logoUrl: safeUrl(brand.logoUrl),
      logoAnimation: oneOf(brand.logoAnimation, LOGO_ANIMATIONS, D.brand.logoAnimation),
    },

    theme: {
      accent: color(theme.accent, D.theme.accent),
      accentInk: color(theme.accentInk, D.theme.accentInk),
      background: color(theme.background, D.theme.background),
      surface: color(theme.surface, D.theme.surface),
      text: color(theme.text, D.theme.text),
      muted: color(theme.muted, D.theme.muted),
    },

    background: {
      type: oneOf(bg.type, BACKGROUND_TYPES, D.background.type),
      imageUrl: safeUrl(bg.imageUrl),
      videoUrl: safeUrl(bg.videoUrl),
      overlay: num(bg.overlay, 0, 0.9, D.background.overlay),
      blur: Math.round(num(bg.blur, 0, 24, D.background.blur)),
    },

    showProgress: bool(r.showProgress, D.showProgress),
    statusLines,
    readyLine: str(r.readyLine, 40, D.readyLine),

    rotateSeconds: num(r.rotateSeconds, 2, 15, D.rotateSeconds),
    shuffle: bool(r.shuffle, D.shuffle),
    messages,

    owners: {
      show: bool(owners.show, D.owners.show),
      title: str(owners.title, 30, D.owners.title),
      people,
    },

    footerText: str(r.footerText, 120, D.footerText),
  };
}

// Content-only editors ("loadingscreen.notes") may change the messages, the
// status lines and the owners strip, but nothing about the look or timing.
export function mergeContentOnly(current, incoming) {
  const base = normalizeConfig(current);
  const next = normalizeConfig(incoming);
  return {
    ...base,
    rotateSeconds: next.rotateSeconds,
    shuffle: next.shuffle,
    messages: next.messages,
    statusLines: next.statusLines,
    readyLine: next.readyLine,
    owners: next.owners,
  };
}

export function newId(prefix) {
  return prefix + Math.random().toString(36).slice(2, 8);
}

// Whether the loader should run for this visit. Shared by the inline <head>
// script (written as a string in the layout) and by the component.
export const SEEN_KEY = "migros_ls_seen";

export function colorForPreviewLuminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}
