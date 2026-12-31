// The Paper Dragon. It lives out of reach. Its scales are hooks: rope one, let it carry
// you, and break the bright plates on its back. With those gone it falls, and its head is
// only a head until it gets up again.
import { TAU, clamp, distance } from '../core/math.js';
import { rand } from '../core/rng.js';
import { game, p, world } from '../core/state.js';
import { burst, shake, slowMotion } from '../draw/effects.js';
import { handHits } from '../fight/karate.js';
import { award } from '../fight/style.js';
import { answerBlow, slashHits } from '../fight/sword.js';
import { pointInSolid } from '../room/collision.js';
import { CRIMSON, bossBlow, defeatBoss } from './boss.js';
import { say } from './minds.js';

export const LINKS = 19;
const GAP = 21;
const PLATES = [
  [5, 9, 13],
  [4, 8, 12, 15],
  [4, 7, 10, 13, 16],
];
const FALLEN = 6; // seconds on the ground

export function prepareDragon(b, at) {
  const f = world.playfield;
  Object.assign(b, { hp: 12, maxHP: 12, notches: [4, 8] });
  const d = {
    head: { x: at.x, y: at.y - 520, vx: -60, vy: 0, r: 17 },
    angle: Math.PI,
    trail: [],
    links: [],
    plates: [],
    mode: 'circle',
    t: 0,
    phase: 0,
    breath: 3,
    cx: f.x + f.width / 2,
    cy: f.y + f.height * 0.36,
    ax: f.width * 0.36,
    ay: f.height * 0.17,
    says: null,
  };
  for (let i = 0; i < LINKS * GAP; i += 3) d.trail.push({ x: d.head.x + i, y: d.head.y - i * 0.1 });
  world.dragon = d;
  follow(d);
  dress(d, b);
}
function dress(d, b) {
  d.plates = PLATES[b.stage - 1].map((link) => ({ link, x: 0, y: 0, r: 12, alive: true, lastSlash: -1 }));
  b.hooks = d.plates;
  place(d);
}
// Every link sits a fixed length back along the way the head came.
function follow(d) {
  const { head, trail } = d;
  if (!trail.length || Math.hypot(trail[0].x - head.x, trail[0].y - head.y) > 3)
    trail.unshift({ x: head.x, y: head.y });
  let need = GAP,
    run = 0,
    prev = head;
  d.links = [{ x: head.x, y: head.y }];
  for (const q of trail) {
    const step = Math.hypot(q.x - prev.x, q.y - prev.y);
    while (run + step >= need && d.links.length < LINKS) {
      const k = (need - run) / step;
      d.links.push({ x: prev.x + (q.x - prev.x) * k, y: prev.y + (q.y - prev.y) * k });
      need += GAP;
    }
    run += step;
    prev = q;
    if (d.links.length >= LINKS) break;
  }
  while (d.links.length < LINKS) d.links.push({ ...d.links[d.links.length - 1] });
  if (trail.length > 420) trail.length = 420;
  place(d);
}
function place(d) {
  for (const plate of d.plates)
    if (d.links[plate.link]) Object.assign(plate, { x: d.links[plate.link].x, y: d.links[plate.link].y });
}
const steer = (d, x, y, speed, turn, dt) => {
  const { head } = d,
    want = Math.atan2(y - head.y, x - head.x);
  let off = ((want - d.angle + Math.PI) % TAU) - Math.PI;
  if (off < -Math.PI) off += TAU;
  d.angle += clamp(off, -turn * dt, turn * dt);
  head.vx = Math.cos(d.angle) * speed;
  head.vy = Math.sin(d.angle) * speed;
  head.x += head.vx * dt;
  head.y += head.vy * dt;
};

export function updateDragon(b, dt) {
  const d = world.dragon,
    { head } = d,
    f = world.playfield;
  d.t += dt;
  if (d.says && (d.says.t -= dt) <= 0) d.says = null;
  if (d.mode === 'fallen') return lie(d, b, dt);
  const fast = 1 + (b.stage - 1) * 0.16;
  if (d.mode === 'circle') {
    // A long figure of eight over the hall.
    d.phase += dt * 0.62 * fast;
    steer(d, d.cx + Math.cos(d.phase) * d.ax, d.cy + Math.sin(d.phase * 2) * d.ay, 215 * fast, 3.4, dt);
    d.breath -= dt;
    if (d.breath <= 0 && !p.dead) {
      breathe(d, b);
      d.breath = 3.1 - b.stage * 0.45 + rand() * 0.8;
    }
    if (d.t > 7.5 - b.stage && !p.dead) Object.assign(d, { mode: 'aim', t: 0 });
  } else if (d.mode === 'aim') {
    // It hangs in the air and looks at you: move, or be ready with the parry.
    steer(d, p.x, p.y, 34, 5, dt);
    if (d.t > 0.95) {
      Object.assign(d, { mode: 'dive', t: 0, mark: { x: p.x, y: p.y } });
      say(d, 'RRRAAH', 0.8, CRIMSON);
    }
  } else if (d.mode === 'dive') {
    steer(d, d.mark.x, d.mark.y, 470 * fast, 1.5, dt);
    if (distance(head, p) < 24 && !p.dead) {
      const answer = answerBlow(d.head, { height: 'mid', cost: 60 });
      if (answer === 'perfect') {
        award('FACED THE DRAGON', 260);
        slowMotion(0.25);
        shake(8);
        return fall(d, b);
      }
      bossBlow('the dragon');
    }
    const nose = { x: head.x + Math.cos(d.angle) * 26, y: head.y + Math.sin(d.angle) * 26 };
    if (d.t > 1.5 || pointInSolid(nose.x, nose.y, 5) || distance(head, d.mark) < 30) {
      if (pointInSolid(nose.x, nose.y, 5)) {
        shake(6);
        burst(nose.x, nose.y, '#a8a6af', 14, 150);
      }
      Object.assign(d, { mode: 'rise', t: 0 });
    }
  } else if (d.mode === 'rise') {
    steer(d, clamp(head.x + Math.cos(d.angle) * 200, f.x + 90, f.x + f.width - 90), d.cy, 330, 6, dt);
    if (d.t > 1.6 || head.y < d.cy + 30) Object.assign(d, { mode: 'circle', t: 0 });
  }
  follow(d);
  for (const plate of d.plates) {
    if (!plate.alive) continue;
    const shot =
      world.playerArrows.find((a) => distance(a, plate) < 19) ||
      world.thrownSwords.find((s) => !s.grounded && distance(s, plate) < 21) ||
      world.bullets.find((q) => q.deflected && distance(q, plate) < 21);
    const cut = plate.lastSlash !== p.slashSerial && slashHits(plate, 12);
    if (cut) plate.lastSlash = p.slashSerial;
    if (cut || shot || handHits(plate)) breakPlate(d, plate);
  }
  if (d.plates.every((q) => !q.alive)) fall(d, b);
}
function breakPlate(d, plate) {
  plate.alive = false;
  burst(plate.x, plate.y, '#d3a83c', 18, 170);
  shake(4);
  game.hitStop = Math.max(game.hitStop, 0.05);
  // He keeps his swing: the line comes away with the plate.
  p.fallApexY = p.y;
  const left = d.plates.filter((q) => q.alive).length;
  award('PLATE BROKEN', 90);
  if (left) say(d, `${left} LEFT`, 1, '#8a6a1a');
}
function breathe(d, b) {
  const angle = Math.atan2(p.y - d.head.y, p.x - d.head.x),
    n = b.stage + 1;
  for (let i = 0; i < n; i++) {
    const a = angle + (i - (n - 1) / 2) * 0.24;
    world.bullets.push({
      x: d.head.x + Math.cos(a) * 24,
      y: d.head.y + Math.sin(a) * 24,
      vx: Math.cos(a) * 235,
      vy: Math.sin(a) * 235,
      life: 4,
      r: 5,
      eye: true,
      fire: true,
    });
  }
}
function fall(d, b) {
  for (const plate of d.plates) plate.alive = false;
  b.hooks = [];
  Object.assign(d, { mode: 'fallen', t: 0, down: 0, struck: 0, slack: 0 });
  say(d, 'NOW: THE HEAD', 1.6, '#8a6a1a');
  shake(7);
}
function lie(d, b, dt) {
  const { head } = d;
  if (!d.landed) {
    head.vy = Math.min(560, (head.vy || 0) + 900 * dt);
    head.vx *= Math.exp(-2 * dt);
    if (!pointInSolid(head.x + head.vx * dt, head.y, 15)) head.x += head.vx * dt;
    if (pointInSolid(head.x, head.y + head.vy * dt + 14, 5) || onDeck(head, dt)) {
      d.landed = true;
      d.t = 0;
      shake(11);
      burst(head.x, head.y + 12, '#a8a6af', 26, 190);
    } else head.y += head.vy * dt;
    d.angle += (Math.sign(Math.cos(d.angle)) > 0 ? 0 : 0) * dt;
    if (d.t > 5) d.landed = true;
  }
  // The rest of it comes down in its own time.
  d.links.forEach((q, i) => {
    if (!i) return Object.assign(q, { x: head.x, y: head.y });
    const lead = d.links[i - 1];
    q.y += pointInSolid(q.x, q.y + 11, 3) ? 0 : 330 * dt;
    const dx = q.x - lead.x,
      dy = q.y - lead.y,
      len = Math.hypot(dx, dy) || 1;
    if (len > GAP) {
      q.x = lead.x + (dx / len) * GAP;
      q.y = lead.y + (dy / len) * GAP;
    }
  });
  if (!d.landed) return;
  const struck = world.playerArrows.find((a) => a.life > 0 && distance(a, head) < 26);
  if (struck) struck.life = 0;
  const hit = (d.lastSlash !== p.slashSerial && slashHits(head, 13)) || handHits(head) || struck;
  if (hit) {
    d.lastSlash = p.slashSerial;
    b.hp--;
    d.struck++;
    d.flash = 0.18;
    burst(head.x, head.y, '#bf3a48', 14, 130);
    game.hitStop = Math.max(game.hitStop, 0.06);
    shake(5);
  }
  d.flash = Math.max(0, (d.flash || 0) - dt);
  if (b.hp <= 0) {
    for (const q of d.links) burst(q.x, q.y, '#f4f2f6', 8, 140);
    return defeatBoss('DRAGON SLAIN');
  }
  if (d.struck < 4 && d.t < FALLEN) return;
  // Up again: angrier if you did what you came for.
  if (d.struck >= 4) b.stage = Math.min(3, b.stage + 1);
  else b.hp = Math.min(b.maxHP - (b.stage - 1) * 4, b.hp + d.struck);
  if (d.struck < 4) say(d, 'TOO SLOW', 1.2, CRIMSON);
  d.trail = d.links.map((q) => ({ ...q }));
  Object.assign(d, { mode: 'rise', t: 0, landed: false, struck: 0, angle: -Math.PI / 2 });
  head.vx = head.vy = 0;
  // Whoever is standing over it is thrown clear.
  if (distance(head, p) < 90) {
    p.vx = (Math.sign(p.x - head.x) || 1) * 300;
    p.vy = -260;
    p.onGround = false;
  }
  shake(6);
  dress(d, b);
}
const onDeck = (head, dt) =>
  world.oneways.some(
    (o) =>
      head.x > o.bounds.minX &&
      head.x < o.bounds.maxX &&
      head.y + 14 <= o.bounds.minY + 4 &&
      head.y + 14 + head.vy * dt > o.bounds.minY,
  );
