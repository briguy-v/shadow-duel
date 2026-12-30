// Rhythm combos. After an opening cut, the next cuts must land on the beat:
// S is a short gap, L a long one. Which gap you choose picks the combo.
// draw-rhythm.js shows the same clock on the timeline.
import { TUNING } from './config.js';
import { game, p } from './state.js';
import { award } from './style.js';

export const GAP = { S: 0.18, L: 0.39 };
export const COMBOS = [
  { name: 'SWALLOW', beats: 'SSL', moves: ['backhand', 'cross', 'swallow'] },
  { name: 'HERON', beats: 'SLS', moves: ['backhand', 'wheel', 'heron'] },
  { name: 'TIGER', beats: 'LSS', moves: ['overhead', 'cross', 'tiger'] },
  { name: 'MOUNTAIN', beats: 'LLS', moves: ['overhead', 'wheel', 'mountain'] },
  { name: 'HORNET', beats: 'SSS', moves: ['backhand', 'cross', 'hornet'] },
  { name: 'CRANE', beats: 'SLL', moves: ['backhand', 'wheel', 'crane'] },
  { name: 'WOLF', beats: 'LSL', moves: ['overhead', 'cross', 'wolf'] },
  { name: 'AVALANCHE', beats: 'LLL', moves: ['overhead', 'wheel', 'avalanche'] },
];
const PERFECT = 0.026;
export const beatWindow = () => TUNING.comboWindow / 1000;

// Every beat that could come next, as [letter, time on the clock].
export const nextBeats = (beat) =>
  [...new Set(COMBOS.filter((k) => k.beats.startsWith(beat.path)).map((k) => k.beats[beat.path.length]))]
    .filter(Boolean)
    .map((letter) => [letter, beat.at + GAP[letter]]);

export function startBeat() {
  p.beat = { clock: 0, at: 0, path: '', marks: [], state: 'live', fade: 0, name: '' };
}
export function endBeat(state) {
  if (p.beat?.state !== 'live') return;
  p.beat.state = state;
  p.beat.fade = state === 'done' ? 1.1 : state === 'miss' ? 0.55 : 0.2;
}
// The clock keeps counting through hit-stop, so impacts never bend the rhythm.
export function updateRhythm(dt) {
  const beat = p?.beat;
  if (!beat) return;
  if (beat.state !== 'live') {
    beat.fade -= dt;
    if (beat.fade <= 0) p.beat = null;
    return;
  }
  beat.clock += dt;
  if (beat.clock > Math.max(...nextBeats(beat).map(([, t]) => t)) + beatWindow()) endBeat('late');
}
// Judge a press: a combo move, 'miss', or null when no combo is running.
// `strict` is false for directed moves, which leave a combo without a penalty.
export function tapBeat(strict = true) {
  const beat = p.beat;
  if (beat?.state !== 'live') return null;
  // Presses arrive between frames; count the sliver of time since the last one.
  const now = beat.clock + game.pressLag;
  const hit = nextBeats(beat).find(([, t]) => Math.abs(now - t) <= beatWindow());
  if (!hit && !strict) {
    endBeat('late');
    return null;
  }
  if (!hit) {
    beat.missAt = now;
    endBeat('miss');
    return 'miss';
  }
  const [letter, t] = hit,
    perfect = Math.abs(now - t) <= PERFECT;
  beat.path += letter;
  beat.at = t;
  beat.marks.push({ t, letter, perfect });
  const combo = COMBOS.find((k) => k.beats.startsWith(beat.path)),
    move = combo.moves[beat.path.length - 1];
  if (combo.beats === beat.path) {
    beat.name = combo.name;
    endBeat('done');
  }
  return { move, perfect };
}

// The same clock for everyone else's strings: when each key landed, and when the next one is
// wanted. Dead on time, right as the last move ends, is worth a little more.
export function markPress(token, fresh, busyFor, linger) {
  const now = game.sceneTime,
    was = p.strip;
  if (fresh || !was || now > was.shut) p.strip = { from: now, marks: [], open: 0, due: 0, shut: 0 };
  const s = p.strip,
    perfect = !!was && was === s && Math.abs(now + game.pressLag - s.due) <= 0.06;
  s.marks.push({ t: now - s.from, token, perfect });
  if (perfect) award('ON TIME', 15);
  Object.assign(s, { open: now + busyFor * 0.55, due: now + busyFor, shut: now + busyFor + linger });
}
