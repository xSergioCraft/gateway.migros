import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { verifySession, SESSION_COOKIE } from "@/lib/jwt";
import { getGroupRole } from "@/lib/roblox";
import { isBlacklistedFromForm } from "@/lib/blacklist";

function getSessionUserId(req) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token && verifySession(token);
  return session?.userId || null;
}

export async function POST(req) {
  const userId = getSessionUserId(req);
  if (!userId) {
    return NextResponse.json({ error: "Log in to submit your application." }, { status: 401 });
  }

  const { jobSlug, answers } = await req.json();
  if (typeof jobSlug !== "string" || !jobSlug || !answers || typeof answers !== "object" || Array.isArray(answers)) {
    return NextResponse.json({ error: "Missing fields." }, { status: 400 });
  }

  const { data: posting, error: postingError } = await supabase
    .from("job_postings")
    .select("questions")
    .eq("slug", jobSlug)
    .maybeSingle();
  if (postingError) return NextResponse.json({ error: postingError.message }, { status: 500 });
  if (!posting) return NextResponse.json({ error: "This application form no longer exists." }, { status: 404 });

  const validatedAnswers = {};
  for (const question of (Array.isArray(posting.questions) ? posting.questions : [])) {
    if (typeof question?.id !== "string" || !question.id) continue;
    const type = question.type || "paragraph";
    const options = Array.isArray(question.options) ? question.options : [];
    const value = answers[question.id];
    const empty = Array.isArray(value) ? value.length === 0 : value == null || String(value).trim() === "";
    if (empty) {
      if (question.required !== false) {
        return NextResponse.json({ error: `Please answer: ${question.label || "a required question"}` }, { status: 400 });
      }
      continue;
    }

    if (["multiple_choice", "dropdown"].includes(type)) {
      if (typeof value !== "string" || !options.includes(value)) {
        return NextResponse.json({ error: `Invalid answer for: ${question.label || "a question"}` }, { status: 400 });
      }
    } else if (type === "checkboxes") {
      if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || !options.includes(item))) {
        return NextResponse.json({ error: `Invalid answer for: ${question.label || "a question"}` }, { status: 400 });
      }
    } else if (type === "number") {
      if (typeof value !== "string" || !Number.isFinite(Number(value))) {
        return NextResponse.json({ error: `Enter a valid number for: ${question.label || "a question"}` }, { status: 400 });
      }
    } else if (type === "date") {
      const date = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00.000Z`) : null;
      if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
        return NextResponse.json({ error: `Enter a valid date for: ${question.label || "a question"}` }, { status: 400 });
      }
    } else if (!["short_answer", "paragraph"].includes(type) || typeof value !== "string") {
      return NextResponse.json({ error: `Invalid answer for: ${question.label || "a question"}` }, { status: 400 });
    }

    validatedAnswers[question.id] = value;
  }

  const { data: user } = await supabase.from("users").select("roblox_id, roblox_username").eq("id", userId).maybeSingle();
  const groupRole = user ? await getGroupRole(user.roblox_id) : null;

  const blocked = await isBlacklistedFromForm(supabase, {
    robloxUsername: user?.roblox_username,
    groupRole,
    jobSlug,
  });
  if (blocked) {
    return NextResponse.json({ error: "You're not eligible to apply to this position." }, { status: 403 });
  }

  const { error } = await supabase.from("applications").upsert(
    {
      user_id: userId,
      job_slug: jobSlug,
      answers: validatedAnswers,
      status: "pending",
      submitted_at: new Date().toISOString(),
    },
    { onConflict: "user_id,job_slug" }
  );

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}

export async function GET(req) {
  const userId = getSessionUserId(req);
  if (!userId) {
    return NextResponse.json({ error: "Log in." }, { status: 401 });
  }

  const { data } = await supabase
    .from("applications")
    .select("job_slug, status, submitted_at")
    .eq("user_id", userId)
    .order("submitted_at", { ascending: false });

  return NextResponse.json({ applications: data || [] });
}
