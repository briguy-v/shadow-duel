// The big fights. A room with mission { kind: 'boss', boss: '...' } gets one of these;
// this file holds what they share (the health bar's numbers, ground waves, the way in and
// out) and the two that are made of ordinary fighters. The Abbot and the Dragon have files.
import { prepareAbbot, updateAbbot } from './abbot.js';
import { makeNinja } from './actors.js';
import { pointInSolid } from './collision.js';
import { prepareDragon, updateDragon } from './dragon.js';
import { burst, shake, slowMotion } from './effects.js';
import { say } from './minds.js';
import { prepareRival } from './rival.js';
import { die } from './session.js';
import { game, p, world } from './state.js';
import { award } from './style.js';

export const VIOLET = '#4b3a86',
  CRIMSON = '#b3303c';
const NAMES = { twins: 'THE TWINS', abbot: 'THE ABBOT', dragon: 'THE PAPER DRAGON', nemesis: 'YOUR NEMESIS' };

export function prepareBoss() {
  world.waves = [];
  const kind = world.mission?.boss;
  if (!kind) return;
  const at = world.bossAt || { x: world.playfield.x + world.playfield.width * 0.62, y: p.y };
  world.boss = { kind, name: NAMES[kind], alive: true, hp: 1, maxHP: 1, notches: [], shown: 0, hooks: [], stage: 1 };
  world.boss.grit = world.boss.maxGrit = 3;
  const b = world.boss;
  if (kind === 'twins') {
    for (const [type, dx, line] of [
      ['spearman', 0, 'TWO OF US'],
      ['berserker', 70, 'ONE OF YOU'],
    ]) {
      const n = makeNinja(at.x + dx, at.y, type, { boss: 'twins', alertT: 9, suspicion: 1, attackCD: 1.6 });
      n.hp = n.maxHP = 8;
      n.posture = n.maxPosture = 85;
      say(n, line, 2, CRIMSON);
      world.ninjas.push(n);
    }
    b.maxHP = 16;
  } else if (kind === 'nemesis') {
    world.ninjas.push(makeNemesis(at));
    b.maxHP = 17;
    b.notches = [5, 11];
  } else if (kind === 'abbot') prepareAbbot(b, at);
  else prepareDragon(b, at);
  b.hp = b.maxHP;
}
export function updateBoss(dt) {
  updateWaves(dt);
  const b = world.boss;
  if (!b) return;
  b.shown += (b.hp - b.shown) * Math.min(1, dt * 5);
  if (!b.alive) return;
  if (b.kind === 'twins') updateTwins(b, dt);
  else if (b.kind === 'nemesis') updateNemesis(b, dt);
  else if (b.kind === 'abbot') updateAbbot(b, dt);
  else updateDragon(b, dt);
}
export function defeatBoss(line = 'BOSS DEFEATED') {
  world.boss.hp = 0;
  world.boss.alive = false;
  world.boss.hooks = [];
  world.waves = [];
  world.bullets = [];
  slowMotion(0.5);
  shake(9);
  award(line, 800);
}
// An ordinary fighter's last wound is not a boss's.
export function bossFalls(n) {
  n.move = null;
  n.token = false;
  if (n.boss === 'twins') kneel(n);
  else changeStage(n);
  return 'wounded';
}

// ---------------------------------------------------------------- the twins
// Beat one and he kneels; his brother has to go down too before he gets his breath back.
const BREATH = 12;
function kneel(n) {
  n.hp = 0;
  n.kneel = BREATH;
  n.brokenT = 0;
  n.stun = BREATH;
  n.vx = 0;
  const other = world.ninjas.find((o) => o.boss === 'twins' && o !== n);
  if (other.kneel > 0) {
    for (const o of [n, other]) {
      o.kneel = 0;
      o.alive = false;
      burst(o.x, o.y - 6, '#f4f2f6', 26, 130);
    }
    return defeatBoss('BOTH TOGETHER');
  }
  say(n, 'BROTHER...', 1.6, CRIMSON);
  say(other, 'GET UP!', 1.4, CRIMSON);
  other.rage = true;
  other.attackCD = 0.4;
  award('ONE DOWN', 200);
}
function updateTwins(b, dt) {
  const twins = world.ninjas.filter((n) => n.boss === 'twins');
  b.hp = twins.reduce((sum, n) => sum + n.hp, 0);
  for (const n of twins) {
    n.alertT = 9;
    n.lastSeen = { x: p.x, y: p.y };
    if (!(n.kneel > 0)) continue;
    n.kneel -= dt;
    n.stun = Math.max(n.stun, 0.2);
    n.shieldT = 0.3; // nothing more can be done to him
    n.vx *= 0.9;
    if (n.kneel > 0) continue;
    n.hp = 3;
    n.stun = 0;
    n.posture = n.maxPosture;
    say(n, 'NOT YET', 1.2, CRIMSON);
    burst(n.x, n.y, '#f4f2f6', 14, 110);
    for (const o of twins) if (o !== n) o.rage = false;
  }
}

// ---------------------------------------------------------------- the nemesis
// One sword; then two; then nobody can say which of him is real.
const STAGE_HP = [6, 6, 5];
function makeNemesis(at) {
  const n = prepareRival(makeNinja(at.x, at.y, 'rival', { boss: 'nemesis' }), 25);
  n.hp = n.maxHP = STAGE_HP[0];
  n.rival = 4;
  n.learned = null;
  say(n, 'ONE HUNDRED ROOMS', 2.4, VIOLET);
  return n;
}
function vanish(n, x) {
  const f = world.playfield,
    from = { x: n.x, y: n.y };
  for (let y = n.y - 60; y < f.height - 40; y += 6)
    if (!pointInSolid(x, y, 12) && pointInSolid(x, y + 16, 4)) {
      burst(from.x, from.y, VIOLET, 16, 120);
      Object.assign(n, { x, y, vx: 0, vy: 0, move: null, climbTarget: null });
      burst(x, y, VIOLET, 16, 120);
      return;
    }
}
const spotAway = (reach) => {
  const f = world.playfield,
    side = p.x > f.x + f.width / 2 ? -1 : 1;
  return Math.max(f.x + 60, Math.min(f.x + f.width - 60, p.x + side * reach));
};
function changeStage(n) {
  const b = world.boss;
  b.stage++;
  b.hp = STAGE_HP.slice(b.stage - 1).reduce((a, x) => a + x, 0);
  if (b.stage > 3) {
    n.alive = false;
    for (const o of world.ninjas) if (o.clone) o.alive = false;
    burst(n.x, n.y, VIOLET, 40, 190);
    burst(n.x, n.y - 6, '#8f8a99', 30, 110);
    return defeatBoss('HE BOWS, AND IS GONE');
  }
  Object.assign(n, {
    hp: STAGE_HP[b.stage - 1],
    maxHP: STAGE_HP[b.stage - 1],
    posture: n.maxPosture,
    brokenT: 0,
    stun: 1.1,
    shieldT: 1.8,
    guard: 0,
    attackCD: 1.4,
    rival: 5,
  });
  vanish(n, spotAway(230));
  shake(6);
  slowMotion(0.25);
  if (b.stage === 2) {
    n.twin = true;
    say(n, 'THEN BOTH HANDS', 2, VIOLET);
  } else {
    n.twin = false;
    say(n, 'WHICH OF US?', 2, VIOLET);
    split(n);
  }
}
function split(n) {
  const b = world.boss;
  b.again = 7;
  for (const o of world.ninjas) if (o.clone) o.alive = false;
  const spots = [-150, 150, 260].map((d) => p.x + d).sort(() => (Math.floor(n.x * 7 + game.tickNo) % 2 ? 1 : -1));
  vanish(n, clampX(spots.pop()));
  for (const x of spots) {
    const c = makeNinja(n.x, n.y, 'rival', { clone: true, alertT: 9, suspicion: 1, attackCD: 0.9, shieldT: 0.7 });
    c.hp = c.maxHP = 1;
    world.ninjas.push(c);
    vanish(c, clampX(x));
  }
}
const clampX = (x) => Math.max(world.playfield.x + 50, Math.min(world.playfield.x + world.playfield.width - 50, x));
function updateNemesis(b, dt) {
  const n = world.ninjas.find((o) => o.boss === 'nemesis');
  n.alertT = 9;
  n.lastSeen = { x: p.x, y: p.y };
  const left = n.hp + STAGE_HP.slice(b.stage).reduce((a, x) => a + x, 0);
  if (b.stage === 3 && left < b.hp && n.alive) b.again = Math.min(b.again, 0.8); // hurt, he shuffles himself again
  b.hp = left;
  if (b.stage < 3) return;
  b.again -= dt;
  if (b.again <= 0 && n.stun <= 0 && !n.move && n.brokenT <= 0) split(n);
}

// ---------------------------------------------------------------- ground waves
// A ripple that runs along the floor. Jump it.
export function makeWave(x, y, dir, speed = 250) {
  world.waves.push({ x, y, dir, speed, life: 2.6, age: 0 });
}
function updateWaves(dt) {
  for (const w of world.waves) {
    w.life -= dt;
    w.age += dt;
    w.x += w.dir * w.speed * dt;
    // Follow the ground, over anything it can climb.
    let y = null;
    for (let q = w.y - 26; q <= w.y + 30; q += 3)
      if (pointInSolid(w.x, q, 2)) {
        y = q;
        break;
      }
    if (y === null || y <= w.y - 26) w.life = 0;
    else w.y = y;
    if (w.life > 0 && Math.abs(p.x - w.x) < 13 && p.y > w.y - 24 && p.y < w.y + 8) bossBlow('shock wave');
  }
  world.waves = world.waves.filter((w) => w.life > 0);
}

// ---------------------------------------------------------------- being hit
// These fights are long, so nobody dies of one mistake: three hits, or five against fists.
const FINAL = ['timer', 'out of bounds', 'impact', 'escort lost'];
export function survives(reason) {
  // The rival is a long fight too, though only his own blows are counted.
  const b = world.boss?.alive ? world.boss : world.bare || (reason.startsWith('rival') ? world.duel : null);
  if (!b || FINAL.includes(reason)) return false;
  const near = world.dragon?.head || world.abbot || world.ninjas.find((n) => n.alive && n.moveHit) || p;
  return --b.grit > 0 && !!knockBack(near);
}
function knockBack(from, push = 260) {
  p.vx = (Math.sign(p.x - from.x) || -p.face) * push;
  p.vy = -170;
  p.onGround = false;
  p.staggerT = 0.34;
  p.inv = 1.1;
  p.hand = p.rope = null;
  burst(p.x, p.y - 6, '#f4f2f6', 12, 120);
  shake(6);
  game.hitStop = Math.max(game.hitStop, 0.07);
  return true;
}
// Returns whether it landed.
export function bossBlow(reason) {
  if (p.dead || p.inv > 0 || p.transformGrace > 0 || p.spawnGrace > 0) return false;
  die(reason);
  return true;
}
