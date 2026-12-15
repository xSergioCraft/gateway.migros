// Single source of truth for per-user settings. Used by the API (to validate what
// gets stored), by notify.js (to respect notification toggles) and by the UI.
// No server-only imports here on purpose, so client components can import it too.

export const DEFAULT_SETTINGS = {
  theme: "default",          // "default" | "light" (white) | "dark" (black)
  density: "comfortable",    // "comfortable" | "compact"
  reduceMotion: false,
  timeFormat: "auto",        // "auto" | "12h" | "24h"
  timezone: "auto",          // "auto" (browser) or an IANA name, e.g. "Europe/Madrid"
  hidePastSessions: false,   // hide "Recently finished" on the schedule board
  startPage: "/",            // where to land right after signing in: "/" (home) | "/careers" | "/schedule"
  notify: {
    sessionStart: true,        // a session you signed up for starts
    sessionEnd: true,          // ...ends
    sessionChanges: true,      // ...is cancelled, delayed or rescheduled
    rsvpConfirmation: true,    // confirmation when you sign up
    applicationUpdates: true,  // accepted / rejected applications
    loaUpdates: true,          // LOA decisions
    profileUpdates: true,      // a badge was awarded, or staff changed / restricted your profile
  },
};

const ENUMS = {
  theme: ["default", "light", "dark"],
  density: ["comfortable", "compact"],
  timeFormat: ["auto", "12h", "24h"],
  startPage: ["/", "/careers", "/schedule"],
};

function validTimezone(tz) {
  if (tz === "auto") return true;
  if (typeof tz !== "string" || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

// Takes anything (stored JSON, request body) and returns a complete, valid settings
// object. Unknown keys and invalid values are dropped; `base` supplies the fallback.
export function normalizeSettings(input, base = DEFAULT_SETTINGS) {
  const src = input && typeof input === "object" ? input : {};
  const out = { ...base, notify: { ...base.notify } };

  for (const [key, allowed] of Object.entries(ENUMS)) {
    if (allowed.includes(src[key])) out[key] = src[key];
  }
  for (const key of ["reduceMotion", "hidePastSessions"]) {
    if (typeof src[key] === "boolean") out[key] = src[key];
  }
  if (validTimezone(src.timezone)) out.timezone = src.timezone;

  if (src.notify && typeof src.notify === "object") {
    for (const key of Object.keys(DEFAULT_SETTINGS.notify)) {
      if (typeof src.notify[key] === "boolean") out.notify[key] = src.notify[key];
    }
  }
  return out;
}

export function wantsNotification(settings, kind) {
  return normalizeSettings(settings).notify[kind] !== false;
}

// Options for toLocale*String so the schedule follows the user's time settings.
export function timeOptions(settings) {
  const s = settings || DEFAULT_SETTINGS;
  const opts = {};
  if (s.timeFormat === "12h") opts.hour12 = true;
  if (s.timeFormat === "24h") opts.hour12 = false;
  if (s.timezone && s.timezone !== "auto") opts.timeZone = s.timezone;
  return opts;
}
