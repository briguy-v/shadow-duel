// High, middle or low. Anyone who knows how to fence guards one line at a time and is open on
// the other two, so what matters is where a blow comes from as well as when. He learns: once
// something has reached him, that is the line he covers next.
import { rand } from '../core/rng.js';
import { p, world } from '../core/state.js';
import { MINDS } from '../foes/profiles.js';

const HIGH = new Set([
  ...[
    'crown',
    'overhead',
    'heavy',
    'mountain',
    'avalanche',
    'swallow',
    'crescent',
    'plunge',
    'skylance',
    'upthrust',
    'helix',
  ],
  ...['whip', 'meteor', 'hammer', 'comet', 'bowcrack', 'haymaker', 'backfist', 'airelbow'],
]);
const LOW = new Set([
  ...['shin', 'sweep', 'wheel', 'wolf', 'tempest', 'circle', 'millstone', 'gather', 'spinwhip', 'skiprope', 'bowtrip'],
  // hands and feet
  ...['bodyhook', 'bodyjab', 'shovel', 'lowkick', 'legsweep', 'knee', 'teep'],
]);
export const lineOf = (move) => (HIGH.has(move.name) ? 'high' : LOW.has(move.name) ? 'low' : 'mid');
// The Abbot has only two: his head and his body.
export const handLine = (move) => (LOW.has(move.name) ? 'low' : 'high');
export const fences = (n) => n === world.abbot || (MINDS[n.type]?.tier >= 2 && !n.undying && !n.tower);
export const guardedLine = (n) => n.line || 'mid';
// The line you keep coming in on, once you have done it twice running.
export const habitLine = () => {
  const [a, b] = p.lineLog;
  return a && a === b ? a : null;
};
export const noteLine = (line) => (p.lineLog = [line, ...p.lineLog].slice(0, 3));
export function coverLine(n, line) {
  n.line = line;
  n.lineT = 0.9 + rand() * 0.9;
}
// Left alone, he keeps moving it.
export function updateLine(n, dt) {
  if (!fences(n) || (n.lineT = (n.lineT ?? 0.4) - dt) > 0) return;
  const lines = n === world.abbot ? ['high', 'low'] : ['high', 'mid', 'low'],
    others = lines.filter((q) => q !== n.line);
  // More often than not to where you have been hitting.
  const habit = habitLine();
  coverLine(n, habit && rand() < 0.7 ? habit : others[Math.floor(rand() * others.length)]);
}
