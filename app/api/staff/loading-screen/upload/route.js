import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getStaffContext } from "@/lib/staffAuth";
import { canEditLoadingScreenContent } from "@/lib/permissions";
import { BUCKET, LIMITS, UPLOAD_TYPES } from "@/lib/loadingScreen";

export const dynamic = "force-dynamic";

// Step 1 of an upload. The browser sends only the file's name/type/size; we
// check the staff permission and hand back a one-time signed URL so the file
// goes straight from the browser to Supabase Storage. That keeps big videos
// out of the serverless function (which has a ~4.5 MB request body limit).
export async function POST(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !canEditLoadingScreenContent(ctx.permissions)) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  // Fallback path: small files sent straight to us as multipart/form-data.
  if ((req.headers.get("content-type") || "").startsWith("multipart/form-data")) {
    return proxyUpload(req);
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const contentType = String(body?.contentType || "").toLowerCase();
  const size = Number(body?.size);
  const ext = UPLOAD_TYPES[contentType];
  if (!ext) {
    return NextResponse.json({ error: "Unsupported file type. Use PNG, JPG, WEBP, GIF, AVIF, SVG, MP4 or WEBM." }, { status: 400 });
  }
  const isVideo = contentType.startsWith("video/");
  const max = isVideo ? LIMITS.videoBytes : LIMITS.imageBytes;
  if (!Number.isFinite(size) || size <= 0 || size > max) {
    return NextResponse.json(
      { error: `That file is too large. ${isVideo ? "Videos" : "Images"} can be up to ${Math.round(max / 1024 / 1024)} MB.` },
      { status: 400 }
    );
  }

  // The name comes from us, never from the user's file name.
  const rand = Math.random().toString(36).slice(2, 10);
  const path = `${isVideo ? "video" : "image"}/${Date.now()}-${rand}.${ext}`;

  const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    const msg = /not found|bucket/i.test(error?.message || "")
      ? "The storage bucket is missing. Run schema_loading_screen.sql in Supabase first."
      : error?.message || "Couldn't start the upload.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return NextResponse.json({ signedUrl: data.signedUrl, publicUrl: pub.publicUrl, path });
}

// Used when the browser couldn't reach Supabase Storage directly. Limited to
// what a serverless request body can carry.
const PROXY_MAX = 4 * 1024 * 1024;

async function proxyUpload(req) {
  let file;
  try {
    const form = await req.formData();
    file = form.get("file");
  } catch {
    return NextResponse.json({ error: "Invalid upload." }, { status: 400 });
  }
  if (!file || typeof file === "string") {
    return NextResponse.json({ error: "No file received." }, { status: 400 });
  }

  const contentType = String(file.type || "").toLowerCase();
  const ext = UPLOAD_TYPES[contentType];
  if (!ext) {
    return NextResponse.json({ error: "Unsupported file type. Use PNG, JPG, WEBP, GIF, AVIF, SVG, MP4 or WEBM." }, { status: 400 });
  }
  if (file.size <= 0 || file.size > PROXY_MAX) {
    return NextResponse.json({ error: "That file is too large to upload this way (max 4 MB)." }, { status: 400 });
  }

  const rand = Math.random().toString(36).slice(2, 10);
  const path = `${contentType.startsWith("video/") ? "video" : "image"}/${Date.now()}-${rand}.${ext}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, Buffer.from(await file.arrayBuffer()), { contentType, upsert: false, cacheControl: "31536000" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return NextResponse.json({ publicUrl: pub.publicUrl, path });
}
