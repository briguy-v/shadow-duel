import { clamp } from '../core/index.js';

// A move is a stretch of time in three parts: winding up, able to hit, recovering. Everything else
// on it (reach, damage, how far it carries him) is up to the game.
export const moveTable = (defaults, list) =>
  Object.fromEntries(list.map(([name, data]) => [name, { name, ...defaults, ...data }]));
export const total = (m) => m.windup + m.active + m.recover;
export function phaseOf(m, t) {
  if (t < m.windup) return { name: 'windup', k: clamp(t / m.windup, 0, 1) };
  if (t < m.windup + m.active) return { name: 'active', k: (t - m.windup) / m.active };
  return { name: 'recover', k: clamp((t - m.windup - m.active) / m.recover, 0, 1) };
}
