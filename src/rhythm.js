// Rhythm combos. After an opening cut, the next cuts must land on the beat:
// S is a short gap, L a long one. Which gap you choose picks the combo.
// draw-rhythm.js shows the same clock on the timeline.
import { TUNING } from './config.js';
import { game, p } from './state.js';
import { award } from './style.js';

export const GAP = { S: 0.3, L: 0.62 };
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
const PERFECT = 0.05;
// Half of the box. It is the same box for every fighter and every step, whatever the string;
// what makes a long one hard is where the box is, not how big.
export const beatWindow = () => TUNING.comboBox / 1000;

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
  const hit = nextBeats(beat)
    .filter(([, t]) => Math.abs(now - t) <= beatWindow())
    .sort((a, b) => Math.abs(now - a[1]) - Math.abs(now - b[1]))[0];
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

// The same clock for everyone else's strings: when each key landed, and the box the next one has
// to land in. Early steps want the next key right as the move ends. From the third on the box
// drifts off the beat, a little further with every step, one way or the other by the string.
const drift = (path) => {
  if (path.length < 3) return 0;
  const way = [...path].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 2 ? 1 : -1;
  return way * Math.min(0.15, 0.045 * (path.length - 2));
};
export function markPress(token, fresh, busyFor, path = '') {
  const now = game.sceneTime,
    half = beatWindow(),
    was = p.strip;
  if (fresh || !was || was.miss || now > was.shut + 0.6)
    p.strip = { from: now, marks: [], open: 0, due: 0, shut: 0, miss: 0 };
  const s = p.strip,
    perfect = !!was && was === s && Math.abs(now + game.pressLag - s.due) <= PERFECT,
    due = Math.max(now + half + 0.05, now + busyFor + drift(path));
  s.marks.push({ t: now - s.from, token, perfect });
  if (perfect) award('ON TIME', 15);
  return Object.assign(s, { open: due - half, due, shut: due + half });
}
// Before the box: that string is over.
export const tooSoon = () => !!p.strip && !p.strip.miss && game.sceneTime + game.pressLag < p.strip.open;
export function missStep() {
  if (!p.strip) return;
  Object.assign(p.strip, { miss: game.sceneTime, shut: game.sceneTime + 0.25 });
}
// How much further the last blow of a string sends them: longer strings, longer flights.
export const blowOf = (path, ends) => (ends ? 1 + 0.24 * Math.max(0, path.length - 2) : 1);
