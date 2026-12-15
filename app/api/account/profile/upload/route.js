import { NextResponse } from "next/server";
import { LIMITS, MEDIA_TYPES, lockedFieldIds } from "@/lib/profile";
import { PROXY_MAX, createSignedUpload, getSessionUser, proxyUpload, randomName } from "@/lib/profileServer";

export const dynamic = "force-dynamic";

const KINDS = { avatar: LIMITS.avatarBytes, banner: LIMITS.bannerBytes };

function lockedMessage(user, kind) {
  return lockedFieldIds(user.profile_mod).includes(kind)
    ? `Staff locked your ${kind === "avatar" ? "profile picture" : "banner"}, so you can't change it right now.`
    : null;
}

// Step 1: the browser sends the file's type/size, we check the account and any
// moderation lock, and hand back a one-time signed URL so the image goes
// straight to storage (serverless functions can't carry big bodies).
export async function POST(req) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Log in first." }, { status: 401 });

  if ((req.headers.get("content-type") || "").startsWith("multipart/form-data")) return fallback(req, user);

  const body = await req.json().catch(() => null);
  const kind = body?.kind;
  if (!KINDS[kind]) return NextResponse.json({ error: "Unknown upload type." }, { status: 400 });
  const locked = lockedMessage(user, kind);
  if (locked) return NextResponse.json({ error: locked }, { status: 403 });

  const contentType = String(body.contentType || "").toLowerCase();
  const size = Number(body.size);
  const ext = MEDIA_TYPES[contentType];
  if (!ext) return NextResponse.json({ error: "Use a PNG, JPG, WEBP or GIF image." }, { status: 400 });
  if (!Number.isFinite(size) || size <= 0 || size > KINDS[kind]) {
    return NextResponse.json({ error: `That image is too large (max ${Math.round(KINDS[kind] / 1024 / 1024)} MB).` }, { status: 400 });
  }

  const out = await createSignedUpload(`${user.id}/${kind}-${randomName()}.${ext}`);
  if (out.error) return NextResponse.json({ error: out.error }, { status: 500 });
  return NextResponse.json(out);
}

async function fallback(req, user) {
  let form;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid upload." }, { status: 400 });
  }
  const file = form.get("file");
  const kind = String(form.get("kind") || "");
  if (!file || typeof file === "string") return NextResponse.json({ error: "No file received." }, { status: 400 });
  if (!KINDS[kind]) return NextResponse.json({ error: "Unknown upload type." }, { status: 400 });
  const locked = lockedMessage(user, kind);
  if (locked) return NextResponse.json({ error: locked }, { status: 403 });

  const contentType = String(file.type || "").toLowerCase();
  const ext = MEDIA_TYPES[contentType];
  if (!ext) return NextResponse.json({ error: "Use a PNG, JPG, WEBP or GIF image." }, { status: 400 });
  if (file.size <= 0 || file.size > Math.min(PROXY_MAX, KINDS[kind])) {
    return NextResponse.json({ error: "That image is too large to upload this way (max 4 MB)." }, { status: 400 });
  }
  const out = await proxyUpload(file, `${user.id}/${kind}-${randomName()}.${ext}`, contentType);
  if (out.error) return NextResponse.json({ error: out.error }, { status: 500 });
  return NextResponse.json(out);
}
