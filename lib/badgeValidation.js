import { BADGE_DISPLAYS, isHexColor, slugify } from "@/lib/profile";
import { mediaPrefix } from "@/lib/profileServer";

// Validates a badge payload. The slug is set once on creation and never
// changes afterwards, because scoped whitelist permissions ("badges.award:<slug>")
// point at it.
export function validateBadgeInput(body, { creating = false } = {}) {
  if (!body || typeof body !== "object") return { error: "Invalid body." };
  const out = {};

  if (creating || body.name !== undefined) {
    const name = String(body.name || "").trim();
    if (name.length < 2 || name.length > 32) return { error: "The badge name must be 2–32 characters." };
    out.name = name;
  }
  if (creating) {
    const slug = slugify(body.slug || body.name);
    if (slug.length < 2) return { error: "Couldn't build a slug from that name." };
    out.slug = slug;
  }
  if (body.description !== undefined) out.description = String(body.description || "").trim().slice(0, 120);

  if (body.icon !== undefined) {
    const icon = String(body.icon || "").trim();
    if (/^https?:\/\//i.test(icon)) {
      if (!icon.startsWith(mediaPrefix()) || icon.length > 400) return { error: "Badge images must be uploaded from the staff panel." };
    } else if (icon.length > 8) {
      return { error: "The icon is either one emoji or an uploaded image." };
    }
    out.icon = icon;
  }
  if (body.color !== undefined) {
    if (!isHexColor(body.color)) return { error: "Pick a valid color." };
    out.color = body.color;
  }
  if (body.display !== undefined) {
    if (!BADGE_DISPLAYS.some((d) => d.id === body.display)) return { error: "Display must be icon, tag or both." };
    out.display = body.display;
  }
  if (body.sort_order !== undefined) {
    const n = Math.round(Number(body.sort_order));
    if (!Number.isFinite(n) || n < 0 || n > 9999) return { error: "Order must be a number from 0 to 9999." };
    out.sort_order = n;
  }

  if (creating && !out.icon && out.display !== "tag") {
    return { error: "Add an icon (emoji or image), or set the badge to \"Tag only\"." };
  }
  return { value: out };
}
