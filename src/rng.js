// Chance that matters to a fight comes from here, never from Math.random: seeded the
// same, with the same keys pressed on the same ticks, a run plays out exactly again.
let state = 1;
export function seedDice(seed) {
  state = seed | 0;
}
export function rand() {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
