// Strings are timed. After every press there is a box, and the next key has to land in it. Some strings go
// on after a wait instead: a second box, further along. Which box, and which key, picks the way on.
// draw-rhythm.js shows the same clock on the bar.
import { createTiming } from '../../engine/characters/index.js';
import { TUNING } from '../core/config.js';
import { game, p } from '../core/state.js';
import { award } from './style.js';

// COMBO SPEED under the board: the boxes and the blows together, or they would come apart.
export const comboPace = () => TUNING.comboSpeed / 100;
// Half of the box. It is the same box for every fighter and every step, whatever the string;
// what makes a long one hard is where the box is, not how big.
export const beatWindow = () => TUNING.comboBox / 1000;
const timing = createTiming({ half: beatWindow, pace: comboPace, rest: () => 0.1 / comboPace() });

// A key pressed after a wait is written small: SDs is S, D, wait, S.
export const WAITED = { S: 's', D: 'd', A: 'a', E: 'e' };
export const UNWAITED = { s: 'S', d: 'D', a: 'A', e: 'E' };
export const waitsIn = (steps, path) => Object.values(WAITED).some((q) => steps?.[path + q]);
const now = () => game.sceneTime + game.pressLag;
// The key as it is written at this moment.
export const asTimed = (token) => (timing.waited(p.strip, now()) && WAITED[token]) || token;

// The clock keeps counting through hit-stop, so impacts never bend the rhythm.
//   busy  how long the blow takes    free  how soon the next may cut it short
export function markPress(token, fresh, busy, path = '', { free = 0, waits = false } = {}) {
  const { strip, perfect } = timing.press(p.strip, {
    ...{ token, path, busy, free, fresh, waits },
    now: game.sceneTime,
    lag: game.pressLag,
  });
  if (perfect) award('ON TIME', 15);
  p.onTime = perfect;
  return (p.strip = strip);
}
// Before the box: that string is over.
export const tooSoon = () => timing.early(p.strip, now());
export const missStep = () => timing.miss(p.strip, game.sceneTime);
// How much further the last blow of a string sends them: longer strings, longer flights.
export const blowOf = timing.blow;
