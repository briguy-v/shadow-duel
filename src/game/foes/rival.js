import { LAB, ROOMS } from '../../levels/index.js';
import { makeNinja } from '../core/actors.js';
import { distance } from '../core/math.js';
import { MAIN, addTime, bookOf, bookStart } from '../core/run.js';
import { extraHearts } from '../core/session.js';
import { game, p, unseen, world } from '../core/state.js';
import { burst, shake } from '../draw/effects.js';
import { award } from '../fight/style.js';
import { slashObject } from '../fight/sword.js';
import { pointInSolid } from '../room/collision.js';
import { say } from './minds.js';

// The rival: one masked swordsman who keeps turning up. He is never needed to
// leave a room, but beating him buys time. He slips away when beaten, comes back
// tougher, and remembers which attack you leaned on last time.
export const RIVAL_ROOMS = Array.from({ length: 25 }, (_, i) => i * 4 + 2); // rooms 3, 7, 11 ... 99
// The campaigns say so themselves, room by room.
const here = (level) => level >= MAIN && level < LAB && !!ROOMS[level].rival;
export const meetsRival = (level) => RIVAL_ROOMS.includes(level) || here(level);
const campaignMeeting = () => {
  let n = 0;
  for (let level = game.levelIndex; level >= bookStart(bookOf(game.levelIndex)); level--) if (here(level)) n++;
  return n;
};
// He is whoever you are.
const MIRROR = { shadow: 'rival' };
const REWARD = 45; // seconds on the run clock
const MEMORY = 'shadowduel_rival_v1';
const NAMES = {
  ground: 'PLAIN CUTS',
  thrust: 'LUNGE',
  skylance: 'HIGH LUNGE',
  upthrust: 'UP THRUST',
  air: 'SOMERSAULT',
  rise: 'BACKFLIP',
  dash: 'DASH',
  sweep: 'SWEEP',
  heavy: 'HEAVY CUT',
  turn: 'PIROUETTE',
  plunge: 'PLUNGE',
};
let uses = {};
try {
  uses = JSON.parse(localStorage.getItem(MEMORY)) || {};
} catch {
  /* storage blocked: he forgets between visits */
}
// Replays borrow his memory as it was, and hand it back.
export const habits = () => ({ ...uses });
export const setHabits = (h) => (uses = { ...h });
const remember = () => {
  if (game.replaying) return;
  try {
    localStorage.setItem(MEMORY, JSON.stringify(uses));
  } catch {
    /* as above */
  }
};
export const meeting = () =>
  world.sandbox
    ? 3
    : game.levelIndex < MAIN
      ? RIVAL_ROOMS.indexOf(game.levelIndex) + 1
      : here(game.levelIndex)
        ? campaignMeeting()
        : 0;
const favourite = () => {
  const [family, count] = Object.entries(uses).sort((a, b) => b[1] - a[1])[0] || [];
  return count >= 5 && NAMES[family] ? family : null;
};
// Every opening thrown while he is watching.
export function studyStrike(family) {
  if (world.ninjas.some((n) => n.alive && n.rival)) uses[family] = (uses[family] || 0) + 1;
}

// Gives a freshly made 'rival' his strength for this meeting.
export function prepareRival(n, round = meeting()) {
  // Five meetings to a book of rooms. Each book he starts a little further on.
  const book = Math.floor((round - 1) / 5),
    skill = Math.min(5, ((round - 1) % 5) + 1 + book);
  n.rival = skill;
  n.last =
    round === RIVAL_ROOMS.length ||
    (game.levelIndex >= MAIN && game.levelIndex + 1 === bookStart(bookOf(game.levelIndex) + 1));
  n.hp = n.maxHP = Math.round((((skill < 3 ? 6 : skill < 5 ? 7 : 8) + Math.floor(book / 2)) * 2) / 3);
  n.posture = n.maxPosture = 80 + skill * 10 + book * 5;
  if (n.type !== 'rival') Object.assign(n, { hero: true, armored: false });
  n.pride = 3 + Math.ceil(skill / 2); // falls he will take from bare hands before he goes
  n.learned = round > 1 ? favourite() : null;
  n.alertT = 4;
  n.suspicion = 1;
  n.stun = 0.7;
  n.shieldT = 0.9;
  n.attackCD = 1.2;
  const lines = [
    "YOU'RE IN MY WAY",
    'AGAIN? GOOD',
    'I HAVE BEEN PRACTISING',
    'YOU ARE STILL TOO SLOW',
    'NO FURTHER',
    'STILL WALKING?',
    'I FOUND A NEW TEACHER',
    'SHOW ME SOMETHING NEW',
    'I DREAM ABOUT THIS',
    'ONE OF US IS TIRED',
  ];
  say(
    n,
    n.learned
      ? `I REMEMBER YOUR ${NAMES[n.learned]}`
      : n.last
        ? game.levelIndex < MAIN
          ? 'THE ROOF. COME UP.'
          : 'ONLY ONE OF ME LEAVES'
        : lines[(round - 1) % lines.length],
    2.4,
    '#4b3a86',
  );
  return n;
}
export function updateRival(dt) {
  if (!meeting() || world.sandbox || world.rivalMet || p.dead || game.transition > 0) return;
  world.rivalWait = (world.rivalWait ?? (world.mission.kind === 'nemesis' ? 1.6 : 6)) - dt;
  if (world.rivalWait > 0 || !p.onGround || unseen()) return;
  // Not on top of a brawl, unless he has waited long enough.
  const busy = world.ninjas.filter((n) => n.alive && n.alertT > 0 && distance(n, p) < 260).length;
  if (busy > 1 && game.sceneTime < 14 && world.mission.kind !== 'nemesis') return;
  const spot = landing();
  world.rivalWait = 0.6;
  if (!spot) return;
  world.rivalMet = true;
  world.duel = true;
  if (!world.sandbox) extraHearts(1);
  smoke(spot.x, spot.y);
  world.ninjas.push(
    prepareRival(makeNinja(spot.x, spot.y, MIRROR[p.who] || p.who, { face: Math.sign(p.x - spot.x) || 1 })),
  );
}
// Open floor a few strides away, on the player's level or close to it.
function landing() {
  for (const reach of [130, -130, 170, -170, 95, -95, 230, -230, 300, -300, 60, -60, 380, -380])
    for (let up = 90 + Math.abs(reach) / 3; up >= -90 - Math.abs(reach) / 3; up -= 6) {
      const x = p.x + reach * p.face,
        y = p.y - up,
        free = !pointInSolid(x, y, 11) && !pointInSolid(x, y - 22, 8),
        floor = pointInSolid(x, y + 15, 3) && pointInSolid(x - 12, y + 15, 3) && pointInSolid(x + 12, y + 15, 3);
      if (free && floor && !world.mines.some((m) => m.active && Math.hypot(m.x - x, m.y - y) < 40)) return { x, y };
    }
  return null;
}
function smoke(x, y) {
  burst(x, y, '#4b3a86', 16, 120);
  burst(x, y - 6, '#8f8a99', 22, 80);
  shake(3);
}
// Beaten, and this time he stays down. There will be another.
export function fallRival(n) {
  if (!n.alive) return;
  Object.assign(n, { held: false, token: false });
  smoke(n.x, n.y);
  slashObject(n);
  // What he saw fades a little, so an old habit is eventually forgiven.
  for (const family in uses) uses[family] = Math.floor(uses[family] * 0.6);
  remember();
  award('NEMESIS KILLED', 400);
  addTime(REWARD);
  world.rivalBeaten = true;
  world.duel = null;
}
