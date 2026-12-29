// Game is intentionally silent.
import { TAU } from './math.js';
import { game } from './state.js';

export function burst(x, y, color = '#37343e', amount = 9, force = 150) {
  for (let i = 0; i < amount; i++) {
    let a = (i / amount) * TAU + Math.random() * 0.4,
      s = force * (0.35 + Math.random() * 0.75);
    game.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.35 + Math.random() * 0.35,
      color,
      r: 2 + Math.random() * 2,
    });
  }
}

// Bright directional streaks for steel on steel.
export function sparks(x, y, dir, amount = 10, color = '#fff3c4') {
  for (let i = 0; i < amount; i++) {
    const a = (Math.random() - 0.5) * 1.9 - 0.25,
      s = 130 + Math.random() * 260;
    game.particles.push({
      x,
      y,
      vx: Math.cos(a) * s * dir,
      vy: Math.sin(a) * s,
      life: 0.12 + Math.random() * 0.22,
      color,
      r: 1.6,
      streak: true,
    });
  }
}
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
