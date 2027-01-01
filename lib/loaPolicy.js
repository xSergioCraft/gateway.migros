// Edit this freely to match your actual LOA policy.

export const LOA_INTRO =
  "Going away for a while? Let us know ahead of time so your rank and activity are protected while you're out.";

export const LOA_REQUIREMENTS = [
  "You must currently hold a rank of Junior Supervisor or above.",
  "Requests should be submitted at least 24 hours before the start date whenever possible.",
  "Maximum length of a single LOA is 30 days. Longer breaks should be discussed with the Operations department directly.",
  "You must not have any pending disciplinary action at the time of the request.",
  "You must not currently be on LOA cooldown.",
  "Your LOA must start on a Monday and end on a Sunday.",
];

// The three rules above that are actually machine-checkable are enforced
// server-side (app/api/loa/route.js) using these numbers - change them here,
// no code changes needed elsewhere.
export const LOA_MAX_DURATION_DAYS = 30;

// Days that must pass after an LOA's end date before that person can submit
// another one. Applies to their most recent accepted or still-pending
// request (a rejected one doesn't trigger a cooldown).
export const LOA_COOLDOWN_DAYS = 14;
