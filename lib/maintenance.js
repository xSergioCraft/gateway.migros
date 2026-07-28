export function maintenanceStatus(m) {
  if (!m) return { active: false };
  const now = Date.now();
  const start = m.scheduled_start ? new Date(m.scheduled_start).getTime() : null;
  const end = m.scheduled_end ? new Date(m.scheduled_end).getTime() : null;

  let active = false;
  if (m.enabled) {
    active = !(end && end <= now);
  } else if (start && start <= now) {
    active = !(end && end <= now);
  }

  if (!active) return { active: false };

  return {
    active: true,
    message: m.message || "We'll be right back.",
    countdownTo: end && end > now ? new Date(end).toISOString() : null,
  };
}
