import { overlay } from '../core/index.js';

// Nobody good fights the same way for long. A mood is some numbers laid over how he usually is, and
// every few seconds he is in another.
//   moods   { press: { guard: 0.3, … }, wait: { … } }
//   lasts   [least, how much more at most]
export function createMoods(moods, { rand, lasts = [2.6, 2.6] }) {
  // Returns his numbers for now. `keep` names those a mood may not touch.
  return function moodOf(n, usual, dt, { keep = [], changed } = {}) {
    if ((n.moodT = (n.moodT ?? 0) - dt) <= 0) {
      const others = Object.keys(moods).filter((q) => q !== n.mood);
      n.mood = others[Math.floor(rand() * others.length)];
      n.moodT = lasts[0] + rand() * lasts[1];
      changed?.(moods[n.mood]);
    }
    return { ...overlay(usual, moods[n.mood]), ...Object.fromEntries(keep.map((k) => [k, usual[k]])) };
  };
}
