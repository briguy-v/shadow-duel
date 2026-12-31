// Game is intentionally silent.
import { burstInto, sparksInto } from '../../engine/render/index.js';
import { game } from '../core/state.js';

export const burst = (...at) => burstInto(game.particles, ...at);
export const sparks = (...at) => sparksInto(game.particles, ...at);
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
export function shake(amount) {
  if (!calm?.matches) game.shake = Math.max(game.shake, amount);
}
export function slowMotion(seconds) {
  game.slowT = Math.max(game.slowT, seconds);
}

// The afterglow of a cut that landed: a thin bright line through the target.
export function slashMark(x, y, angle, size) {
  game.marks.push({ x, y, angle, size, life: 0.16 });
}
