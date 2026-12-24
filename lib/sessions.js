import { defaultSessionDuration } from "@/lib/sessionRules";

function effectiveDurationMinutes(session) {
  return session.type === "shift"
    ? defaultSessionDuration(session.type)
    : session.duration_minutes;
}

export function effectiveStatus(session) {
  if (session.cancelled) return "cancelled";
  if (session.status_override) return session.status_override;
  const now = Date.now();
  const start = new Date(session.starts_at).getTime();
  const end = start + effectiveDurationMinutes(session) * 60000;
  if (now < start) return "scheduled";
  if (now >= start && now < end) return "in_progress";
  return "completed";
}

export function minutesUntil(session) {
  return Math.round((new Date(session.starts_at).getTime() - Date.now()) / 60000);
}

export function shapeSession(session, rsvpCount, canEdit) {
  return {
    id: session.id,
    type: session.type,
    title: session.title,
    description: session.description || "",
    hostUsername: session.host_username,
    coHosts: session.co_hosts || [],
    startsAt: session.starts_at,
    durationMinutes: effectiveDurationMinutes(session),
    capacity: session.capacity,
    rsvpCount: rsvpCount ?? 0,
    status: effectiveStatus(session),
    statusOverride: session.status_override || null,
    minutesUntilStart: minutesUntil(session),
    recurrenceId: session.recurrence_id || null,
    canEdit: !!canEdit,
  };
}
