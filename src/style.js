import { burst } from './effects.js';
import { game, p, world } from './state.js';

// Style: points for fighting well, and above all for not repeating yourself.
//   heat    fills with every trick and drains by the second; it sets the letter and multiplies points
//   recent  the last few tricks, so doing the same thing again is worth less and less
const DRAIN = 9,
  MEMORY = 6;
const LETTERS = ['D', 'C', 'B', 'A', 'S'];
export const freshStyle = () => ({
  points: 0,
  heat: 0,
  recent: [],
  popups: [],
  kills: 0,
  bodies: 0, // one each, and more for those who took some killing
  lastKill: -9,
  foes: 0,
  grade: null,
  goal: 0, // points that open the exit by themselves; 0 where they do not count
  won: false,
});
// The last blow of a named combo is on its way: whoever falls to it is worth a lot more.
export function finishing(name, seconds) {
  p.finish = { name, until: game.sceneTime + seconds };
}
// Set once a room is populated. Nobody gets past himself, or a boss, on looks alone.
const NO_SHORTCUT = new Set(['nemesis', 'boss', 'endless', 'escort', 'protect', 'escape']);
export function setStyleGoal() {
  const s = world.style;
  if (!world.sandbox && !world.endless && !NO_SHORTCUT.has(world.mission.kind))
    s.goal = Math.round((380 + s.foes * 150) / 50) * 50;
}
export const heatLetter = (heat) => LETTERS[Math.min(4, Math.floor(heat / 20))];

export function award(name, points) {
  const s = world?.style;
  if (!s || s.grade) return;
  const repeats = s.recent.filter((q) => q === name).length,
    worth = Math.max(5, Math.round((points * Math.max(0.15, 1 - 0.28 * repeats) * (1 + s.heat / 100)) / 5) * 5);
  s.recent.push(name);
  if (s.recent.length > MEMORY) s.recent.shift();
  s.points += worth;
  s.heat = Math.min(100, s.heat + worth * 0.22);
  s.popups.unshift({ text: name, worth, t: 1.8 });
  s.popups.length = Math.min(5, s.popups.length);
}

const CUTS = {
  cut: ['CUT DOWN', 40],
  backhand: ['BACKHAND', 45],
  thrust: ['RUN THROUGH', 60],
  skylance: ['SKEWERED', 85],
  upthrust: ['FROM BELOW', 70],
  crescent: ['SOMERSAULT CUT', 70],
  rise: ['BACKFLIP CUT', 75],
  plunge: ['PLUNGE', 80],
  dash: ['DRIVE-BY', 60],
  sweep: ['LOW SWEEP', 65],
  pirouette: ['PIROUETTE', 80],
  heavy: ['HEAVY CUT', 60],
  riposte: ['RIPOSTE', 120],
  execute: ['FINISHER', 110],
};
// Somebody fell. `how` is the sword move, or a [name, points] pair for anything else.
export function awardKill(n, how) {
  const s = world.style,
    stealthy = n.style?.unaware;
  if (Array.isArray(how)) award(...how);
  else if (how.finish) award(how.name.toUpperCase(), 280);
  else award(...(CUTS[how.name] || ['ON THE BEAT', 70]));
  if (stealthy) award('UNSEEN', 90);
  if (p.finish && game.sceneTime < p.finish.until) {
    award(`${p.finish.name}!`, 260);
    s.heat = Math.min(100, s.heat + 18);
    p.finish = null;
  }
  if (game.sceneTime - s.lastKill < 0.7) award('DOUBLE', 100);
  s.lastKill = game.sceneTime;
}
export function updateStyle(dt) {
  const s = world.style;
  s.heat = Math.max(0, s.heat - DRAIN * dt);
  if (s.goal && !s.won && s.points >= s.goal && !p.dead) {
    s.won = true;
    game.banner = {
      grade: '★',
      note: world.quest ? 'WON ON STYLE · NO KEYS NEEDED' : 'WON ON STYLE · THE EXIT IS OPEN',
      t: 2.4,
    };
    if (world.quest) for (const n of world.ninjas) n.keyReleased = true;
    burst(world.exit.x, world.exit.y, '#e7b93a', 30, 160);
  }
  for (const q of s.popups) q.t -= dt;
  s.popups = s.popups.filter((q) => q.t > 0);
}
// The four numbers at the end of a room.
export const SHOWN = 3.6;
export const MUNS = 10; // to a coin
export const BOSS_BODIES = 8,
  NEMESIS_BODIES = 5;
export const scoreRoom = (points) => ({
  muns: game.bank * MUNS,
  style: points,
  speed: Math.max(0, Math.round((1 - game.sceneTime / world.initialTime) * 100)) * 10,
  bodies: world.style.bodies,
  seconds: game.sceneTime,
});
// Called once as the exit is reached.
export function gradeRoom() {
  const s = world.style;
  if (s.grade) return s.points;
  if (s.foes && !s.kills) award('MERCY', 300);
  if (game.sceneTime < world.initialTime * 0.3) award('SWIFT', 120);
  const share = s.points / (180 + s.foes * 85);
  s.grade = share >= 1.25 ? 'S' : share >= 0.85 ? 'A' : share >= 0.55 ? 'B' : share >= 0.3 ? 'C' : 'D';
  const held = game.grades[game.levelIndex];
  if (!world.sandbox && !game.replaying && (!held || LETTERS.indexOf(s.grade) > LETTERS.indexOf(held))) {
    game.grades[game.levelIndex] = s.grade;
    try {
      localStorage.setItem('shadowduel_grades', JSON.stringify(game.grades));
    } catch {
      /* storage blocked */
    }
  }
  return s.points;
}
