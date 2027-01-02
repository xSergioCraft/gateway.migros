// Training Hub rules. Change the numbers here.
export const HIGH_RANK = 13;              // Roblox group rank (0-255) that counts as 13+
export const OPEN_MINUTES = 10;           // join button opens this long before the start
export const OPEN_MINUTES_HIGH_RANK = 15; // same, for rank 13+
export const LOCK_COUNT = 10;             // rank 12 and below in the server that locks it
export const TRAINING_MINUTES = 30;

// Open/locked state of one training for someone with this rank.
// The lock only applies to rank 12 and below; 13+ can still join until the end.
export function trainingState(session, rank, now = Date.now()) {
  const start = new Date(session.starts_at).getTime();
  const highRank = rank >= HIGH_RANK;
  const opensAt = start - (highRank ? OPEN_MINUTES_HIGH_RANK : OPEN_MINUTES) * 60000;
  const full = Boolean(session.locked_at);
  const locked = !highRank && (full || now >= start);
  const ended = session.status_override === "completed" || now >= start + TRAINING_MINUTES * 60000;
  return {
    opensAt: new Date(opensAt).toISOString(),
    locked,
    lockReason: locked ? (full ? "full" : "started") : null,
    ended,
    canJoin: !ended && !locked && now >= opensAt,
  };
}

const cache = new Map(); // robloxId -> { rank, at }

// Live group rank number. Returns the last known rank (or 0) if Roblox fails.
export async function getGroupRank(robloxId) {
  const groupId = process.env.ROBLOX_GROUP_ID;
  if (!groupId || !robloxId) return 0;
  const cached = cache.get(String(robloxId));
  if (cached && Date.now() - cached.at < 5 * 60000) return cached.rank;
  try {
    const res = await fetch(`https://groups.roblox.com/v1/users/${robloxId}/groups/roles`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      const membership = data?.data?.find((g) => String(g.group.id) === String(groupId));
      const rank = membership ? membership.role.rank : 0;
      cache.set(String(robloxId), { rank, at: Date.now() });
      return rank;
    }
    console.error("getGroupRank failed", res.status);
  } catch (err) {
    console.error("getGroupRank threw", err);
  }
  return cached ? cached.rank : 0;
}