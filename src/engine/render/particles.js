import { TAU } from '../core/index.js';

// Only for show, so chance here is Math.random: it must never decide anything.
export function burstInto(list, x, y, color = '#37343e', amount = 9, force = 150) {
  for (let i = 0; i < amount; i++) {
    const a = (i / amount) * TAU + Math.random() * 0.4,
      s = force * (0.35 + Math.random() * 0.75);
    list.push({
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
// Bright streaks one way, for steel on steel.
export function sparksInto(list, x, y, dir, amount = 10, color = '#fff3c4') {
  for (let i = 0; i < amount; i++) {
    const a = (Math.random() - 0.5) * 1.9 - 0.25,
      s = 130 + Math.random() * 260;
    list.push({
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
// Moves them, and returns the ones still there.
export function stepParticles(list, dt, gravity = 440) {
  for (const q of list) {
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.vy += gravity * dt;
    q.life -= dt;
  }
  return list.filter((q) => q.life > 0);
}
