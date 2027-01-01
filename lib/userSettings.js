// Single source of truth for per-user settings. Used by the API (to validate what
// gets stored) and by the UI. No server-only imports here on purpose, so client
// components can import it too.

export const DEFAULT_SETTINGS = {
  theme: "default",          // "default" | "light" (white) | "dark" (black)
  density: "comfortable",    // "comfortable" | "compact"
  reduceMotion: false,
  timeFormat: "auto",        // "auto" | "12h" | "24h"
  timezone: "auto",          // "auto" (browser) or an IANA name, e.g. "Europe/Madrid"
  hidePastSessions: false,   // hide "Recently finished" on the schedule board
  startPage: "/",            // where to land right after signing in: "/" (home) | "/careers" | "/schedule"
  acknowledgedAge: false,    // whether the user has confirmed they are 13+ for Discord ToS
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
  const out = { ...base };

  for (const [key, allowed] of Object.entries(ENUMS)) {
    if (allowed.includes(src[key])) out[key] = src[key];
  }
  for (const key of ["reduceMotion", "hidePastSessions", "acknowledgedAge"]) {
    if (typeof src[key] === "boolean") out[key] = src[key];
  }
  if (validTimezone(src.timezone)) out.timezone = src.timezone;

  return out;
}

export function timeOptions(settings) {
  const s = settings || DEFAULT_SETTINGS;
  const opts = {};
  if (s.timeFormat === "12h") opts.hour12 = true;
  if (s.timeFormat === "24h") opts.hour12 = false;
  if (s.timezone && s.timezone !== "auto") opts.timeZone = s.timezone;
  return opts;
}
