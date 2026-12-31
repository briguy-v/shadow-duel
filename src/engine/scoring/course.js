// One clock over several rooms. splits[i] is what it said when room i was done.
export const parFor = (times, share = 0.3) => {
  let total = 0;
  const splits = times.map((time) => (total += time * share));
  return { total, splits };
};
// Seconds ahead (negative) or behind a target {total, splits}. Time in this room only starts to
// count against you once you have used more than the target did.
export function paceAgainst(target, { splits, elapsed }) {
  const i = splits.length,
    before = i ? target.splits[i - 1] : 0,
    mine = i ? splits[i - 1] : 0,
    here = elapsed - mine,
    theirs = (target.splits[i] ?? target.total) - before;
  return { left: target.total - elapsed, delta: mine - before + Math.max(0, here - theirs) };
}
export function clock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
// Adds one score to a running total, number by number.
export const addTo = (tally, score) => {
  for (const key in tally) tally[key] += score[key] || 0;
  return tally;
};
