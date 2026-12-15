"use client";

import { MEDIA_TYPES } from "@/lib/profile";

const SERVER_PROXY_MAX = 4 * 1024 * 1024;

function putWithProgress(url, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Storage answered ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("Network error while uploading"));
    const body = new FormData();
    body.append("cacheControl", "31536000");
    body.append("", file);
    xhr.send(body);
  });
}

// Uploads an image through one of our signed-upload endpoints and returns its
// public URL. `extra` is sent along (e.g. { kind: "avatar" }).
export async function uploadImage({ endpoint, file, maxBytes, extra = {}, onProgress }) {
  const type = (file.type || "").toLowerCase();
  if (!MEDIA_TYPES[type]) throw new Error("Use a PNG, JPG, WEBP or GIF image.");
  if (file.size > maxBytes) throw new Error(`That image is over ${Math.round(maxBytes / 1024 / 1024)} MB.`);

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...extra, contentType: type, size: file.size }),
  });
  const signed = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(signed.error || "Couldn't start the upload.");

  try {
    await putWithProgress(signed.signedUrl, file, onProgress);
    return signed.publicUrl;
  } catch (err) {
    if (file.size > SERVER_PROXY_MAX) throw new Error(err.message + ". Try a smaller image.");
    const fd = new FormData();
    fd.append("file", file);
    for (const [k, v] of Object.entries(extra)) fd.append(k, v);
    const r2 = await fetch(endpoint, { method: "POST", body: fd });
    const j2 = await r2.json().catch(() => ({}));
    if (!r2.ok) throw new Error(j2.error || err.message);
    return j2.publicUrl;
  }
}
