const FIXED_DURATIONS = {
  training: 30,
  shift: 45,
  promotional_shift: 45,
};

const CUSTOM_DURATION_TYPES = new Set(["event"]);

export function hasCustomSessionDuration(type) {
  return CUSTOM_DURATION_TYPES.has(type);
}

export function defaultSessionDuration(type) {
  return FIXED_DURATIONS[type] || 60;
}

export function sessionDuration(type, requestedDuration) {
  if (!hasCustomSessionDuration(type)) return defaultSessionDuration(type);
  const duration = Number(requestedDuration);
  return Number.isFinite(duration) && duration >= 1 ? Math.round(duration) : null;
}

export function startsOnFullHour(value) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.getMinutes() === 0 &&
    date.getSeconds() === 0 && date.getMilliseconds() === 0;
}

export function timeOfDayStartsOnFullHour(value) {
  return /^(?:[01]\d|2[0-3]):00$/.test(value);
}
