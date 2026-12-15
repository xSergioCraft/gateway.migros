import { NextResponse } from "next/server";
import { getStaffContext } from "@/lib/staffAuth";
import { hasPermission } from "@/lib/permissions";
import { MEDIA_TYPES } from "@/lib/profile";
import { PROXY_MAX, createSignedUpload, proxyUpload, randomName } from "@/lib/profileServer";

export const dynamic = "force-dynamic";

const MAX = 2 * 1024 * 1024; // badge icons are tiny

// Image upload for badge icons (signed URL, same flow as profile pictures).
export async function POST(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "badges.manage")) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

  if ((req.headers.get("content-type") || "").startsWith("multipart/form-data")) {
    let file;
    try { file = (await req.formData()).get("file"); } catch { return NextResponse.json({ error: "Invalid upload." }, { status: 400 }); }
    if (!file || typeof file === "string") return NextResponse.json({ error: "No file received." }, { status: 400 });
    const type = String(file.type || "").toLowerCase();
    if (!MEDIA_TYPES[type]) return NextResponse.json({ error: "Use a PNG, JPG, WEBP or GIF image." }, { status: 400 });
    if (file.size <= 0 || file.size > Math.min(MAX, PROXY_MAX)) return NextResponse.json({ error: "That image is too large (max 2 MB)." }, { status: 400 });
    const out = await proxyUpload(file, `badges/${randomName()}.${MEDIA_TYPES[type]}`, type);
    return out.error ? NextResponse.json({ error: out.error }, { status: 500 }) : NextResponse.json(out);
  }

  const body = await req.json().catch(() => null);
  const type = String(body?.contentType || "").toLowerCase();
  const size = Number(body?.size);
  if (!MEDIA_TYPES[type]) return NextResponse.json({ error: "Use a PNG, JPG, WEBP or GIF image." }, { status: 400 });
  if (!Number.isFinite(size) || size <= 0 || size > MAX) return NextResponse.json({ error: "That image is too large (max 2 MB)." }, { status: 400 });

  const out = await createSignedUpload(`badges/${randomName()}.${MEDIA_TYPES[type]}`);
  return out.error ? NextResponse.json({ error: out.error }, { status: 500 }) : NextResponse.json(out);
}
