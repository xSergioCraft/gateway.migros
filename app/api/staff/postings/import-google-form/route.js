import { NextResponse } from "next/server";
import { getStaffContext } from "@/lib/staffAuth";
import { hasPermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";

// NOTE ON RELIABILITY: Google doesn't offer a public, documented way to read
// an arbitrary form's structure from just its URL - this works by fetching
// the form's public HTML page (it must be shared as "Anyone with the link
// can view/respond") and parsing an embedded JavaScript variable
// (FB_PUBLIC_LOAD_DATA_) that Google's own form-renderer uses client-side.
// This is unofficial and undocumented - it's worked reliably for a long time
// and is what most open-source "Google Forms scraper" tools use, but Google
// could change this layout at any point without notice. If imports suddenly
// stop working, that's almost certainly why.
const ITEM_TYPE = {
  SHORT_ANSWER: 0,
  PARAGRAPH: 1,
  MULTIPLE_CHOICE: 2,
  DROPDOWN: 3,
  CHECKBOXES: 4,
  LINEAR_SCALE: 5,
  SECTION_HEADER: 6,
  PAGE_BREAK: 7,
  DATE: 9,
  TIME: 10,
};

export async function POST(req) {
  const ctx = await getStaffContext(req);
  if (!ctx || !hasPermission(ctx.permissions, "forms.manage")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { url } = await req.json();
  if (!url || !/^https:\/\/docs\.google\.com\/forms\//.test(url)) {
    return NextResponse.json({ error: "That doesn't look like a Google Forms URL." }, { status: 400 });
  }

  let html;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; MigrosGateway/1.0)" },
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: `Google returned an error (${res.status}). Make sure the form is shared as "Anyone with the link can view/respond".` },
        { status: 400 }
      );
    }
    html = await res.text();
  } catch (err) {
    return NextResponse.json({ error: "Couldn't reach that URL." }, { status: 502 });
  }

  const match = html.match(/FB_PUBLIC_LOAD_DATA_\s*=\s*(\[.*?\]);\s*<\/script>/s);
  if (!match) {
    return NextResponse.json(
      { error: "Couldn't find form data on that page. It may be private, or Google changed their page format." },
      { status: 422 }
    );
  }

  let data;
  try {
    data = JSON.parse(match[1]);
  } catch (err) {
    return NextResponse.json({ error: "Found the form data but couldn't parse it." }, { status: 422 });
  }

  const title = data?.[1]?.[8] || data?.[3] || "Imported Form";
  const items = data?.[1]?.[1] || [];

  const pages = [[]];
  let questionCount = 0;

  for (const item of items) {
    const itemType = item?.[3];
    const itemTitle = (item?.[1] || "").trim();

    if (itemType === ITEM_TYPE.PAGE_BREAK) {
      pages.push([]);
      continue;
    }
    if (itemType === ITEM_TYPE.SECTION_HEADER || !itemTitle) {
      continue; // not an actual question, just a heading/decoration
    }

    questionCount += 1;
    pages[pages.length - 1].push({
      id: `q${questionCount}`,
      label: itemTitle,
      page: pages.length,
    });
  }

  const cleanedPages = pages.filter((p) => p.length > 0);

  // Best-effort image scan: look for Google-hosted image URLs anywhere in the
  // form's data. These are usually images attached to questions or answer
  // choices. We can't reliably tell you *which* question each one belongs to
  // without deeper (and even less stable) parsing, so we just surface them
  // all and let a human pick.
  const imageMatches = html.match(/https:\/\/lh3\.googleusercontent\.com\/[^"'\\]+/g) || [];
  const images = [...new Set(imageMatches)].slice(0, 30);

  return NextResponse.json({
    title,
    pages: cleanedPages,
    questionCount,
    images,
  });
}
