// The Abbot. No swords: his rule is that you leave yours at the gate. He turns aside
// anything thrown at him while he is set, so the fight is about his blows: catch one on A
// and he goes over your shoulder, or let it miss and answer while he is out of breath.
import { PHYS } from '../core/config.js';
import { has } from '../core/fighters.js';
import { clamp, distance } from '../core/math.js';
import { rand } from '../core/rng.js';
import { game, p, world } from '../core/state.js';
import { burst, shake } from '../draw/effects.js';
import { clinch } from '../fight/clinch.js';
import { handHits, kickLands } from '../fight/karate.js';
import { coverLine, habitLine, handLine, noteLine, updateLine } from '../fight/lines.js';
import { phaseOf, total } from '../fight/moves.js';
import { award } from '../fight/style.js';
import { answerBlow, spendGuard } from '../fight/sword.js';
import { circlePoly, nearby, pointInSolid } from '../room/collision.js';
import { CRIMSON, bossBlow, defeatBoss, makeWave } from './boss.js';
import { say } from './minds.js';

// `name` is the pose. low: jump it. high: duck or slide under it. next: runs straight on.
const blow = (name, data) => ({
  name,
  windup: 0.4,
  active: 0.12,
  recover: 0.15,
  reach: 33,
  step: 120,
  rest: 0.75,
  ...data,
});
const BLOWS = {
  palm: blow('reverse', {}),
  one: blow('jab', { light: true, windup: 0.3, recover: 0.06, step: 130, next: 'two' }),
  two: blow('reverse', { light: true, windup: 0.2, recover: 0.08, step: 130, next: 'three' }),
  three: blow('roundhouse', { windup: 0.36, active: 0.16, reach: 36, step: 170, spin: 1, rest: 1.1 }),
  sweep: blow('legsweep', { windup: 0.44, active: 0.18, reach: 38, low: true, step: 90, rest: 0.8 }),
  kick: blow('flyingkick', { windup: 0.4, active: 0.62, reach: 27, high: true, step: 0, leap: true, rest: 0.95 }),
  stomp: blow('sidekick', { windup: 0.34, active: 0.75, reach: 0, stomp: true, rest: 1 }),
  flurry1: blow('jab', { light: true, windup: 0.26, active: 0.08, recover: 0.03, step: 110, next: 'flurry2' }),
  flurry2: blow('reverse', { light: true, windup: 0.12, active: 0.08, recover: 0.03, step: 110, next: 'flurry3' }),
  flurry3: blow('jab', { light: true, windup: 0.12, active: 0.08, recover: 0.03, step: 110, next: 'flurry4' }),
  flurry4: blow('reverse', { light: true, windup: 0.12, active: 0.08, recover: 0.05, step: 110, next: 'flurry5' }),
  flurry5: blow('sidekick', { windup: 0.42, active: 0.14, reach: 40, step: 260, rest: 1.7 }),
};
// What he knows, by stage.
const KNOWS = [
  ['palm', 'one', 'sweep'],
  ['palm', 'one', 'sweep', 'kick', 'stomp'],
  ['one', 'sweep', 'kick', 'stomp', 'flurry1', 'flurry1'],
];
const LINES = [null, 'AGAIN. PROPERLY.', 'NOW I STOP TEACHING.'];

export function prepareAbbot(b, at) {
  Object.assign(b, { hp: 66, maxHP: 66, notches: [22, 44] });
  world.abbot = {
    x: at.x,
    y: at.y,
    vx: 0,
    vy: 0,
    r: 11,
    type: 'abbot',
    monk: true,
    unarmed: true,
    alive: true,
    face: -1,
    onGround: false,
    hand: null,
    open: 0, // out of breath: everything lands
    cool: 1.6,
    stun: 0,
    downT: 0,
    held: false,
    tumble: 0,
    alertT: 9,
    turned: 0,
    line: 'high',
    says: null,
  };
  say(world.abbot, 'LEAVE THE SWORD OUTSIDE', 2.6, CRIMSON);
  // And he has.
  Object.assign(p, { swordsHeld: 0, swordLost: true, swordHeld: false, dualEquipped: false });
  if (has('bow')) Object.assign(p, { rangedMode: 'none', weaponMode: 'katana', weaponHold: false });
}

function hurt(a, amount) {
  const b = world.boss,
    before = b.hp;
  b.hp = Math.max(0, b.hp - amount);
  a.turned = 0;
  if (b.hp <= 0) {
    a.held = false;
    a.hand = null;
    a.bow = 1;
    say(a, 'GOOD. PICK UP YOUR SWORD.', 6, CRIMSON);
    defeatBoss('THE LESSON IS OVER');
    Object.assign(p, { swordsHeld: 1, swordLost: false, hand: null });
    if (has('bow')) Object.assign(p, { rangedMode: 'bow', weaponMode: 'bow' });
    return;
  }
  const floor = b.notches.find((n) => before > n && b.hp <= n);
  if (floor === undefined) return;
  // A stage ends: he breaks off, bows, and comes back with more.
  b.hp = floor;
  b.stage++;
  game.lives = Math.min(game.maxLives, game.lives + 1);
  a.shout = 1.5;
  a.open = 0;
  a.hand = null;
  a.vx = (Math.sign(a.x - p.x) || 1) * 260;
  a.vy = -330;
  a.onGround = false;
  say(a, LINES[b.stage - 1], 2, CRIMSON);
  shake(6);
}
// Punched or kneed while he is held. Returns true once that is the end of him.
export function clinchedAbbot(a, amount) {
  const { stage } = world.boss;
  hurt(a, amount);
  return !world.boss.alive || world.boss.stage !== stage || !a.held;
}
function takeHands(a) {
  if (a.held || a.shout > 0 || !handHits(a)) return;
  if (p.hand.move.name === 'grab') {
    // Any time but with a blow already on its way.
    if (!a.hand || phaseOf(a.hand.move, a.hand.t).name === 'windup') {
      a.hand = null;
      a.open = 0;
      clinch(a);
    }
    return;
  }
  const m = p.hand.move,
    away = Math.sign(a.x - p.x) || p.face,
    striking = !!a.hand;
  burst(a.x - away * 8, a.y - 7, '#f4f2f6', m.light ? 5 : 9, m.light ? 60 : 110);
  game.hitStop = Math.max(game.hitStop, m.light ? 0.035 : 0.06);
  const kick = kickLands(a, !!a.hand),
    knockDown = () => {
      a.hand = null;
      a.open = a.stun = 0;
      a.downT = 0.75;
      a.vx = away * 380;
      a.vy = -150;
      a.onGround = false;
      award('CLEAN KICK', 60);
      shake(6);
    };
  if (a.hand && !a.hand.done && m.name !== 'grab') {
    // Whoever lands first: his own blow never gets there.
    a.hand = null;
    a.landed = false;
    a.turned = 0;
    a.stun = Math.max(a.stun, m.light ? 0.04 : 0.14); // stopped, not opened up: he has his hands back at once
    a.open = 0;
    a.cool = m.light ? 0.12 : 0.25;
    a.vx = away * Math.min(170, m.push + 50);
    if (a.vy < 0) a.vy = 0;
    if (kick === 'down') hurt(a, 2);
    award('BEAT HIM TO IT', 50);
    shake(3);
    if (kick === 'back') a.vx = away * 290;
    if (kick === 'down' && a.alive !== false && !a.shout) knockDown();
    return;
  }
  if (a.open > 0 || a.stun > 0) {
    a.vx = away * Math.min(150, m.push);
    a.stun = Math.max(a.stun, 0.22);
    a.open = Math.max(a.open, 0.3);
    hurt(a, m.damage);
    if (kick === 'down' && !a.shout) return knockDown();
    if (m.drop || m.push > 200 || kick === 'back') {
      shake(4);
      a.open = 0; // and that sends him out of reach
      a.vx = away * 280;
      a.cool = 0.7;
    }
    return;
  }
  const line = handLine(m);
  noteLine(line);
  if (!a.hand && line !== a.line) {
    // Under the hands, or over them. He covers up there next, or guesses that you will switch.
    hurt(a, m.damage);
    if (!world.boss.alive || a.shout > 0) return;
    coverLine(a, rand() < (habitLine() ? 0.95 : 0.66) ? line : a.line);
    a.vx = away * Math.min(120, 30 + m.push * 0.5);
    a.cool = Math.max(a.cool, 0.12);
    if (kick === 'down') knockDown();
    return;
  }
  // Set and watching: he turns it aside. Three in a row and he answers.
  p.vx = -away * (m.air ? 160 : 90);
  if (m.air) p.vy = -190;
  if (striking) return;
  a.turned++;
  a.face = -away;
  say(a, a.turned > 1 ? 'NO.' : 'HM.', 0.5);
  if (a.turned >= 2 && !a.hand) {
    a.turned = 0;
    begin(a, 'palm');
    a.hand.t = 0.16;
  }
}
function begin(a, name) {
  a.hand = { move: BLOWS[name], t: 0, done: false };
  if (!BLOWS[name].next || name === 'one' || name === 'flurry1') a.face = Math.sign(p.x - a.x) || a.face;
}
function choose(a, range) {
  const b = world.boss,
    level = Math.abs(p.y - a.y) < 34;
  let list = KNOWS[b.stage - 1].filter((n) => {
    const m = BLOWS[n];
    if (m.leap) return range > 80 && range < 240;
    if (m.stomp) return range > 70 || !level;
    return level && range < (n === 'flurry1' ? 74 : 62);
  });
  if (list.length > 1) list = list.filter((n) => n !== a.last);
  if (!list.length) return false;
  a.last = list[Math.floor(rand() * list.length)];
  begin(a, a.last);
  return true;
}
function strike(a, dt) {
  const h = a.hand,
    m = h.move,
    before = phaseOf(m, h.t).name;
  h.t += dt * (world.boss.stage === 3 ? 1.1 : 1);
  const now = phaseOf(m, h.t).name;
  if (before === 'windup' && now === 'active') {
    if (m.leap) {
      a.vy = -255;
      a.vx = a.face * clamp(Math.abs(p.x - a.x) * 1.7, 190, 390);
      a.onGround = false;
    } else if (m.stomp) {
      a.vy = -430;
      a.vx = clamp((p.x - a.x) * 1.1, -220, 220);
      a.onGround = false;
    } else a.vx = a.face * Math.max(m.step, Math.min(290, (Math.abs(p.x - a.x) - 20) * 5));
  }
  if (now === 'active' && m.stomp && a.onGround && h.t > m.windup + 0.1) {
    h.t = m.windup + m.active;
    makeWave(a.x + 14, a.y + 11, 1);
    makeWave(a.x - 14, a.y + 11, -1);
    burst(a.x, a.y + 10, '#a8a6af', 16, 160);
    shake(8);
    if (Math.abs(p.x - a.x) < 30 && Math.abs(p.y - a.y) < 30) bossBlow('the abbot');
  }
  if (now === 'active' && m.leap && a.onGround && h.t > m.windup + 0.12) h.t = m.windup + m.active;
  if (now === 'active' && !h.done && m.reach && reaches(a, m)) {
    if ((m.low && !p.onGround) || (m.high && (p.crouching || p.slideT > 0))) {
      h.done = true;
      award(m.low ? 'LEAPT OVER' : 'DUCKED IT', 50);
    } else {
      h.done = true;
      const answer = answerBlow(a, {});
      if (answer === 'caught') {
        a.hand = null;
        return clinch(a, true);
      }
      if (answer) spendGuard(30, a);
      else if (m.light && p.posture > 34 && p.inv <= 0 && p.transformGrace <= 0) {
        // The quick ones only rock him, while he has the balance to take it.
        p.posture -= 34;
        p.postureRest = 1.2;
        p.vx = a.face * 120;
        p.staggerT = Math.max(p.staggerT, 0.12);
        p.hand = null;
        burst(p.x, p.y - 8, '#f4f2f6', 6, 80);
        shake(3);
      } else if (bossBlow('the abbot')) a.landed = true;
    }
  }
  if (h.t < total(m)) return;
  a.hand = null;
  if (m.next && !a.landed) return begin(a, m.next);
  a.open = a.landed ? 0.35 : m.rest;
  a.landed = false;
  a.cool = a.open + 0.25 + rand() * 0.45 - world.boss.stage * 0.08;
}
const reaches = (a, m) => {
  const ahead = (p.x - a.x) * a.face;
  return ahead > -8 && ahead < m.reach + p.r && Math.abs(p.y - a.y) < (m.leap ? 24 : 28);
};

export function updateAbbot(b, dt) {
  const a = world.abbot;
  if (a.says && (a.says.t -= dt) <= 0) a.says = null;
  for (const key of ['open', 'cool', 'stun', 'shout']) a[key] = Math.max(0, (a[key] || 0) - dt);
  if (a.held) return;
  if (!a.hand) updateLine(a, dt);
  if (a.owed && a.downT > 0) {
    // He has just met the floor.
    const owed = a.owed;
    a.owed = 0;
    hurt(a, owed);
    if (!b.alive) return;
  }
  if (a.downT > 0) {
    a.downT -= dt;
    if (a.downT <= 0) {
      a.stun = 0;
      a.cool = 0.45;
      a.vy = -190; // kips up
    }
  } else {
    takeHands(a);
    if (!b.alive || a.held) return;
    const range = distance(a, p),
      dx = p.x - a.x;
    if (a.hand) strike(a, dt);
    else if (a.stun <= 0 && a.open <= 0 && a.shout <= 0 && !p.dead) {
      a.face = Math.sign(dx) || a.face;
      if (!(a.cool <= 0 && a.onGround && choose(a, range))) {
        // Circles just out of reach until he is ready, then walks you down.
        const want = a.cool > 0 ? 78 : 40,
          go = Math.abs(dx) > want + 8 ? Math.sign(dx) : Math.abs(dx) < want - 14 ? -Math.sign(dx) : 0;
        a.vx = clamp(a.vx + go * 620 * dt, -(95 + b.stage * 22), 95 + b.stage * 22);
        if (!go) a.vx *= Math.exp(-7 * dt);
        if (a.onGround && a.cool <= 0 && (p.y < a.y - 60 || pointInSolid(a.x + go * 24, a.y, 6))) a.vy = -430;
      }
    } else if (a.onGround) a.vx *= Math.exp(-5 * dt);
  }
  move(a, dt);
}
function move(a, dt) {
  a.vy = Math.min(735, a.vy + 1320 * PHYS.gravityCoefficient * dt);
  a.onGround = false;
  for (let sub = 0; sub < 3; sub++) {
    a.x += (a.vx * dt) / 3;
    a.y += (a.vy * dt) / 3;
    const decks = world.oneways.filter(
      (o) => a.vy >= 0 && a.x > o.bounds.minX - 4 && a.x < o.bounds.maxX + 4 && a.y + a.r - 6 <= o.bounds.minY,
    );
    for (const o of [...nearby(a.x, a.y), ...decks]) {
      const hit = circlePoly(a.x, a.y, a.r, o.poly, o.bounds);
      if (!hit) continue;
      const into = a.vx * hit.normal.x + a.vy * hit.normal.y;
      a.x += hit.normal.x * (hit.depth + 0.04);
      a.y += hit.normal.y * (hit.depth + 0.04);
      if (into < 0) {
        a.vx -= into * hit.normal.x;
        a.vy -= into * hit.normal.y;
      }
      if (hit.normal.y < -0.5) a.onGround = true;
    }
  }
}
