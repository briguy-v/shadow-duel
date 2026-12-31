import { overlay } from '../core/index.js';

// Points for doing it well, and above all for not doing the same thing twice.
//   heat     fills with every trick and drains by the second; it sets the letter and multiplies points
//   recent   the last few tricks: each repeat among them makes the next one worth less
export const DEFAULT_STYLE = {
  drain: 9, // heat lost a second
  memory: 6, // tricks remembered
  repeat: 0.28, // what one repeat costs, as a share of the points
  least: 0.15, // what a trick is always worth, as a share
  warmth: 0.22, // heat for every point
  round: 5, // points come in steps of this, and never fewer
  letters: ['D', 'C', 'B', 'A', 'S'],
  shares: [0.3, 0.55, 0.85, 1.25], // of par, for every letter after the first
  shown: 1.8, // seconds a trick stays on screen
  most: 5, // tricks on screen at once
};
export function createStyle(config = {}) {
  const k = overlay(DEFAULT_STYLE, config),
    top = k.letters.length - 1;
  return {
    config: k,
    fresh: (more) => ({ points: 0, heat: 0, recent: [], popups: [], grade: null, ...more }),
    award(s, name, points) {
      if (!s || s.grade) return 0;
      const repeats = s.recent.filter((q) => q === name).length,
        full = points * Math.max(k.least, 1 - k.repeat * repeats) * (1 + s.heat / 100),
        worth = Math.max(k.round, Math.round(full / k.round) * k.round);
      s.recent.push(name);
      if (s.recent.length > k.memory) s.recent.shift();
      s.points += worth;
      s.heat = Math.min(100, s.heat + worth * k.warmth);
      s.popups.unshift({ text: name, worth, t: k.shown });
      s.popups.length = Math.min(k.most, s.popups.length);
      return worth;
    },
    warm: (s, more) => (s.heat = Math.min(100, s.heat + more)),
    tick(s, dt) {
      s.heat = Math.max(0, s.heat - k.drain * dt);
      for (const q of s.popups) q.t -= dt;
      s.popups = s.popups.filter((q) => q.t > 0);
    },
    letter: (heat) => k.letters[Math.min(top, Math.floor((heat * k.letters.length) / 100))],
    // The letter for the whole thing, against what a decent go would have scored.
    grade: (points, par) => k.letters[k.shares.filter((share) => points / par >= share).length],
    better: (a, b) => k.letters.indexOf(a) > k.letters.indexOf(b),
  };
}
