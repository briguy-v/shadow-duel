// Rhythm combos. After an opening cut, the next cuts must land on the beat:
// S is a short gap, L a long one. Which gap you choose picks the combo.
// draw-rhythm.js shows the same clock on the timeline.
import { createBeat, createTiming } from '../../engine/characters/index.js';
import { TUNING } from '../core/config.js';
import { game, p } from '../core/state.js';
import { award } from './style.js';

const GAP = { S: 0.27, L: 0.55 };
// COMBO SPEED under the board: the beats and the blows together, or they would come apart.
export const comboPace = () => TUNING.comboSpeed / 100;
export const gapOf = (letter) => GAP[letter] / comboPace();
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
// Half of the box. It is the same box for every fighter and every step, whatever the string;
// what makes a long one hard is where the box is, not how big.
export const beatWindow = () => TUNING.comboBox / 1000;
const beats = createBeat({ combos: COMBOS, gap: gapOf, half: beatWindow }),
  timing = createTiming({ half: beatWindow, pace: comboPace });

export const nextBeats = beats.next;
export const startBeat = () => (p.beat = beats.start());
export const endBeat = (state) => beats.end(p.beat, state);
// The clock keeps counting through hit-stop, so impacts never bend the rhythm.
export const updateRhythm = (dt) => p?.beat && (p.beat = beats.tick(p.beat, dt));
// `strict` is false for directed moves, which leave a combo without a penalty.
export const tapBeat = (strict = true) => beats.tap(p.beat, { lag: game.pressLag, strict });

// The same clock for everyone else's strings: when each key landed, and the box the next one has
// to land in.
export function markPress(token, fresh, busy, path = '') {
  const { strip, perfect } = timing.press(p.strip, {
    token,
    path,
    now: game.sceneTime,
    lag: game.pressLag,
    busy,
    fresh,
  });
  if (perfect) award('ON TIME', 15);
  return (p.strip = strip);
}
// Before the box: that string is over.
export const tooSoon = () => timing.early(p.strip, game.sceneTime + game.pressLag);
export const missStep = () => timing.miss(p.strip, game.sceneTime);
// How much further the last blow of a string sends them: longer strings, longer flights.
export const blowOf = timing.blow;
