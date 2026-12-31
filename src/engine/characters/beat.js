// Combos by rhythm: one key, and which gap you leave before pressing it again picks the combo.
//   combos   [{ name, beats: 'SSL', moves: [three move names] }]
//   gap      (letter) => seconds
//   half     () => half the box, as in timing.js
// A `beat` is one combo under way: { clock, at, path, marks, state, fade, name }.
export function createBeat({ combos, gap, half, perfect = 0.05 }) {
  const next = (beat) =>
    [...new Set(combos.filter((k) => k.beats.startsWith(beat.path)).map((k) => k.beats[beat.path.length]))]
      .filter(Boolean)
      .map((letter) => [letter, beat.at + gap(letter)]);
  function end(beat, state) {
    if (beat?.state !== 'live') return;
    beat.state = state;
    beat.fade = state === 'done' ? 1.1 : state === 'miss' ? 0.55 : 0.2;
  }
  return {
    next, // every beat that could come now, as [letter, time on its clock]
    end,
    start: () => ({ clock: 0, at: 0, path: '', marks: [], state: 'live', fade: 0, name: '' }),
    // Returns the beat, or null once it has faded away.
    tick(beat, dt) {
      if (!beat) return null;
      if (beat.state !== 'live') return (beat.fade -= dt) <= 0 ? null : beat;
      beat.clock += dt;
      if (beat.clock > Math.max(...next(beat).map(([, t]) => t)) + half()) end(beat, 'late');
      return beat;
    },
    // A press: { move, perfect }, 'miss', or null when no combo is running. `strict` is false for a
    // press that may leave the combo without a penalty.
    tap(beat, { lag = 0, strict = true } = {}) {
      if (beat?.state !== 'live') return null;
      const now = beat.clock + lag,
        hit = next(beat)
          .filter(([, t]) => Math.abs(now - t) <= half())
          .sort((a, b) => Math.abs(now - a[1]) - Math.abs(now - b[1]))[0];
      if (!hit && !strict) return (end(beat, 'late'), null);
      if (!hit) {
        beat.missAt = now;
        end(beat, 'miss');
        return 'miss';
      }
      const [letter, t] = hit,
        good = Math.abs(now - t) <= perfect;
      beat.path += letter;
      beat.at = t;
      beat.marks.push({ t, letter, perfect: good });
      const combo = combos.find((k) => k.beats.startsWith(beat.path)),
        move = combo.moves[beat.path.length - 1];
      if (combo.beats === beat.path) {
        beat.name = combo.name;
        end(beat, 'done');
      }
      return { move, perfect: good };
    },
  };
}
