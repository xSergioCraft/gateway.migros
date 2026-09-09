// Times on a recurrence (time_of_day) are treated as UTC on purpose - no
// hidden per-browser timezone conversion. This project has been bitten
// before by silently converting a displayed local time to the wrong stored
// UTC instant (see the Maintenance mode fix in the README), so here the
// input is explicitly labelled "UTC" in the UI and taken at face value.

const WEEKS_AHEAD = 4; // how far into the future to keep occurrences generated

function nextOccurrencesFor(recurrence, now = new Date()) {
  const [hh, mm] = recurrence.time_of_day.split(":").map(Number);
  const occurrences = [];

  // Find the first occurrence on/after "now" for this day-of-week + time,
  // then step forward one week at a time for WEEKS_AHEAD total.
  const cursor = new Date(now);
  cursor.setUTCHours(hh, mm, 0, 0);
  const dayDiff = (recurrence.day_of_week - cursor.getUTCDay() + 7) % 7;
  cursor.setUTCDate(cursor.getUTCDate() + dayDiff);
  if (cursor.getTime() < now.getTime()) {
    cursor.setUTCDate(cursor.getUTCDate() + 7);
  }

  for (let i = 0; i < WEEKS_AHEAD; i++) {
    occurrences.push(new Date(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 7);
  }
  return occurrences;
}

// Call this before reading sessions (public and staff routes both do) - it's
// cheap and idempotent: existing occurrences are left alone, only missing
// future ones get created. No cron job needed.
export async function ensureRecurringSessionsGenerated(supabase) {
  const { data: recurrences } = await supabase.from("session_recurrences").select("*").eq("active", true);
  if (!recurrences?.length) return;

  const now = new Date();

  for (const r of recurrences) {
    const occurrences = nextOccurrencesFor(r, now);
    const isoDates = occurrences.map((d) => d.toISOString());

    const { data: existing } = await supabase
      .from("sessions")
      .select("starts_at")
      .eq("recurrence_id", r.id)
      .in("starts_at", isoDates);

    const existingSet = new Set((existing || []).map((s) => s.starts_at));
    const missing = isoDates.filter((iso) => !existingSet.has(iso));
    if (missing.length === 0) continue;

    await supabase.from("sessions").insert(
      missing.map((startsAt) => ({
        type: r.type,
        title: r.title,
        host_username: r.host_username,
        co_hosts: r.co_hosts || [],
        starts_at: startsAt,
        duration_minutes: r.duration_minutes,
        capacity: r.capacity,
        created_by: `recurring:${r.id}`,
        recurrence_id: r.id,
      }))
    );
  }
}
