import { FIGHTERS } from '../../characters/index.js';
import { inkOf } from '../core/fighters.js';
import { clamp } from '../core/math.js';
import { rand } from '../core/rng.js';
import { game, keys, p, world } from '../core/state.js';
import { burst, shake, slashMark, slowMotion } from '../draw/effects.js';
import { pointInSolid } from '../room/collision.js';
import { knockKeyLoose } from '../room/missions.js';
import { makeNoise, strikeFighter, woundFighter } from './duel.js';
import { GUNS } from './guns.js';
import { gun, loosen } from './heroes.js';
import { throwBare } from './karate.js';
import { makeMount } from './mounts.js';
import { award, awardKill } from './style.js';
import { slashObject, startSwordStrike } from './sword.js';

// The great ones: what comes at the end of six keys or more, once in a while. A string names one by the
// key it has here; its name, how long it rests and what stands in for it meanwhile are in the
// character's own index.js, under `majors`.
//
//   begin(q)     as it starts            tick(q, dt)   every tick for as long as `lasts`
//   end(q)       the last thing it does
//
// `q` is world.major: { id, t, x, y, face, hits } and whatever the move keeps on it. draw-majors.js
// draws it from that. One at a time, and nothing can touch whoever is doing it.
const TAU = Math.PI * 2;
export const majorOf = (id, who = p.who) => FIGHTERS[who]?.majors?.[id];
export const restOf = (id) => Math.max(0, (p.majorAt?.[id] || 0) - game.sceneTime);
export const majorReady = (id) => !world.major && !p.dead && !p.mount && !p.rope && restOf(id) <= 0;

export function beginMajor(id, name = id.toUpperCase()) {
  const spec = majorOf(id);
  (p.majorAt ??= {})[id] = game.sceneTime + spec.rest;
  world.major = { id, t: 0, x: p.x, y: p.y, face: p.face, hits: 0, struck: new Set() };
  p.sneaking = false;
  MAJORS[id].begin?.(world.major);
  award(name, spec.worth);
  game.notice = { text: name, t: 2.4, ink: inkOf(p.who) };
  slowMotion(0.3);
  shake(6);
  makeNoise(p.x, p.y, 420);
}
export function updateMajor(dt) {
  wakeThem(dt);
  const q = world.major;
  if (!q) return;
  const { lasts, tick, end } = MAJORS[q.id];
  if (p.dead) return void (world.major = null);
  q.t += dt;
  p.transformGrace = Math.max(p.transformGrace, 0.12);
  p.fallApexY = p.y;
  tick?.(q, dt);
  if (q.t < lasts) return;
  end?.(q);
  if (q.hits > 1) award(`${q.hits} AT ONCE`, 25 * q.hits);
  world.major = null;
}

// ---------------------------------------------------------------- what they have in common
// Everybody about as far away as the board is wide, nearest first.
const WIDE = 430,
  TALL = 340;
const crowd = (x = p.x, y = p.y, wide = WIDE, tall = TALL) =>
  world.ninjas
    .filter(
      (n) =>
        n.alive &&
        !n.held &&
        !(n.charm > 0) &&
        !(n.leaving > 0) &&
        Math.abs(n.x - x) < wide &&
        Math.abs(n.y - y) < tall,
    )
    .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
// One blow of a great one. Guards do not stop it; bosses only feel it.
function smite(n, damage, { from = p, knock = 170, lift = 130, how = 'blast' } = {}) {
  if (!n.alive || n.held) return;
  const q = world.major,
    away = Math.sign(n.x - from.x) || p.face,
    big = n.boss || n.rival;
  if (q && !q.struck.has(n)) {
    q.struck.add(n);
    q.hits++;
  }
  n.hitBy = how;
  n.alertT = Math.max(n.alertT, 3);
  if (n.undying) return void strikeFighter(n, { from, posture: 130, damage, knock });
  if (big && game.sceneTime < (n.smoteAt || 0)) return;
  n.smoteAt = game.sceneTime + 0.4;
  n.shieldT = 0;
  if (!big) loosen(n, 0.7);
  const end = woundFighter(n, big ? 1 : damage);
  if (end === 'killed') awardKill(n, ['SWEPT AWAY', 60]);
  if (!n.alive) return;
  n.shieldT = 0.05;
  n.guard = 0;
  n.vx = away * knock * (big ? 0.4 : 1);
  if (lift && !n.boss) Object.assign(n, { vy: -lift, onGround: false });
}
// Everything else that bites, flies or shoots.
function clear(x, y, r) {
  for (const list of [world.dogs, world.bats, world.demons, world.drones, world.turrets])
    for (const o of list) if (o.alive && !o.friend && Math.hypot(o.x - x, o.y - y) < r) slashObject(o);
  for (const b of world.bullets) if (!b.laser && Math.hypot(b.x - x, b.y - y) < r) b.life = 0;
  const k = world.king;
  if (k?.alive && k.inv <= 0 && Math.hypot(k.x - x, k.y - y) < r + 30) {
    k.hp = Math.max(0, k.hp - 1);
    k.inv = 0.38;
    burst(k.x, k.y, '#c47377', 14, 130);
    if (k.hp === 0) k.alive = false;
  }
}
const ring = (x, y, r, more = {}) => {
  (world.splashes ??= []).push({
    x,
    y,
    r,
    ink: inkOf(p.who),
    spikes: 13,
    t: 0,
    turn: (game.tickNo % 7) * 0.4,
    ...more,
  });
};
// The floor under a place, or null if there is none near.
function floorAt(x, y, up = 60, down = 160) {
  for (let q = y - up; q < y + down; q += 5) if (pointInSolid(x, q, 2) && !pointInSolid(x, q - 9, 2)) return q;
  return null;
}
// True once, as the clock goes past `at`.
const passes = (q, dt, at) => q.t >= at && q.t - dt < at;
const pose = (name) => {
  Object.assign(p, { move: null, slash: 0, slashCD: 0, guardT: 0 });
  startSwordStrike(name);
};

export const MAJORS = {
  // ---- ninja
  // He is behind each of them in turn, and none of them has noticed yet.
  cuts: {
    lasts: 1.75,
    begin(q) {
      q.list = crowd().slice(0, 9);
      q.lines = [];
      q.ghosts = [];
      q.next = 0.12;
      q.home = { x: p.x, y: p.y };
    },
    tick(q) {
      p.vx *= 0.8;
      p.vy = Math.min(p.vy, 0);
      if (q.t >= q.next && q.t < 1.25) {
        q.next += 0.115;
        const n = q.list.filter((o) => o.alive)[q.lines.length % Math.max(1, q.list.length)],
          from = { x: p.x, y: p.y },
          side = q.lines.length % 2 ? -1 : 1,
          to = n ? { x: n.x + side * 26, y: n.y } : { x: q.home.x + side * (60 + 20 * q.lines.length), y: q.home.y };
        q.ghosts.push({ ...from, face: p.face, t: q.t, step: q.lines.length });
        if (!pointInSolid(to.x, to.y, 8)) Object.assign(p, to);
        p.face = n ? Math.sign(n.x - p.x) || side : side;
        q.lines.push({ from, to: { x: p.x, y: p.y }, t: q.t });
        pose(['backhand', 'cross', 'wheel', 'overhead'][q.lines.length % 4]);
        if (n && !n.undying) loosen(n, 1);
        burst(p.x, p.y - 6, '#dfe9ff', 5, 90);
      }
      if (q.t < 1.4 || q.done) return;
      // And now they have.
      q.done = true;
      for (const n of q.list) {
        smite(n, 3, { knock: 90, lift: 150, how: 'big' });
        slashMark(n.x, n.y - 5, 0.7, 64);
        slashMark(n.x, n.y - 5, -0.7, 64);
        clear(n.x, n.y, 60);
      }
      clear(p.x, p.y, 120);
      ring(p.x, p.y - 4, 110, { spikes: 17 });
      game.hitStop = Math.max(game.hitStop, 0.1);
      slowMotion(0.25);
      shake(9);
    },
  },
  // Four of him to the left and four to the right, at a dead run.
  shadows: {
    lasts: 1.15,
    begin(q) {
      q.runners = [];
      for (const way of [-1, 1]) for (let i = 0; i < 4; i++) q.runners.push({ way, x: p.x - way * i * 26, y: p.y, wait: i * 0.09, hit: new Set() }); // prettier-ignore
      ring(p.x, p.y, 70);
    },
    tick(q, dt) {
      p.vx *= 0.85;
      for (const r of q.runners) {
        if ((r.wait -= dt) > 0) continue;
        r.x += r.way * 640 * dt;
        const floor = floorAt(r.x, r.y, 46, 90);
        if (floor !== null) r.y += clamp(floor - 11 - r.y, -420 * dt, 420 * dt);
        for (const n of world.ninjas) {
          if (r.hit.has(n) || Math.abs(n.x - r.x) > 24 || Math.abs(n.y - r.y) > 54) continue;
          r.hit.add(n);
          smite(n, 2, { from: { x: r.x - r.way * 20, y: r.y }, knock: 120, lift: 110, how: 'cut' });
          slashMark(n.x, n.y - 5, r.way > 0 ? 0.3 : 2.8, 44);
        }
        clear(r.x, r.y, 34);
      }
    },
  },

  // ---- cowboy
  // The sun goes behind him, everybody stops, and there are six shots before anybody starts again.
  highnoon: {
    lasts: 1.75,
    begin(q) {
      const list = crowd();
      q.marks = list.length
        ? Array.from({ length: Math.max(6, Math.min(9, list.length)) }, (_, i) => list[i % list.length])
        : [];
      q.shots = [];
      for (const n of list) if (!n.undying && !n.boss) loosen(n, 1.7);
    },
    tick(q) {
      p.vx *= 0.8;
      const i = Math.floor((q.t - 0.55) / 0.115);
      if (i < q.shots.length || i < 0 || i >= Math.max(6, q.marks.length)) return;
      const n = q.marks[i],
        at = n?.alive ? { x: n.x, y: n.y - 6 } : { x: p.x + p.face * 260, y: p.y - 40 + i * 14 };
      p.face = Math.sign(at.x - p.x) || p.face;
      pose('conjure');
      Object.assign(gun(), { angle: Math.atan2(at.y - p.y + 8, at.x - p.x), left: 1, kick: 1.4, idle: 0 });
      p.shotAngle = gun().angle;
      p.shotLength = 24;
      q.shots.push({ x: p.x + Math.cos(p.shotAngle) * 18, y: p.y - 8 + Math.sin(p.shotAngle) * 18, to: at, t: q.t });
      burst(at.x, at.y, '#ffb347', 10, 170);
      shake(5);
      if (n) smite(n, 2, { knock: 260, lift: 150, how: 'shot' });
      clear(at.x, at.y, 44);
    },
    end() {
      gun().rounds = Math.max(gun().rounds, GUNS[gun().kind].rounds); // and spun it full again on the way back to the belt
    },
  },
  // He whistles.
  stampede: {
    lasts: 2.1,
    begin(q) {
      q.herd = Array.from({ length: 10 }, (_, i) => ({
        ...makeMount('horse', p.x - q.face * (430 + i * 58), p.y - 4, { face: q.face, onGround: true }),
        pace: 600 + ((i * 37) % 90),
        row: i % 3,
        hit: new Set(),
      }));
    },
    tick(q, dt) {
      p.vx *= 0.85;
      if (game.tickNo % 9 === 0) shake(4);
      for (const h of q.herd) {
        h.vx = q.face * h.pace;
        h.x += h.vx * dt;
        const floor = floorAt(h.x, h.y, 70, 120);
        if (floor !== null) h.y += clamp(floor - 13 - h.y, -520 * dt, 520 * dt);
        h.step = (h.step || 0) + dt * 14;
        if (game.tickNo % 6 === h.row && floor !== null) burst(h.x - q.face * 14, h.y + 12, '#c9b08a', 2, 70);
        for (const n of world.ninjas) {
          if (h.hit.has(n) || Math.abs(n.x - h.x) > 30 || Math.abs(n.y - h.y) > 58) continue;
          h.hit.add(n);
          if (h.hit.size && q.struck.has(n) && (n.trodAt || 0) > game.sceneTime) continue;
          n.trodAt = game.sceneTime + 0.18;
          smite(n, 2, { from: { x: h.x - q.face * 30, y: h.y }, knock: 330, lift: 250 });
        }
        clear(h.x, h.y, 40);
      }
    },
  },

  // ---- chain scythe
  // All the chain there is. It goes out, and comes back with everybody in it.
  harvest: {
    lasts: 1.7,
    begin: (q) => Object.assign(q, { r: 40, a: 0 }),
    tick(q, dt) {
      p.vx *= 0.88;
      p.vy = Math.min(p.vy, 30);
      q.a += 19 * dt;
      q.r = q.t < 0.4 ? 40 + 470 * q.t : q.t < 1.2 ? 228 : 228 * (1 - (q.t - 1.2) / 0.55);
      Object.assign(q, { x: p.x, y: p.y - 4 });
      for (const n of crowd(p.x, p.y, 250, 130)) {
        if (n.undying || n.boss) continue;
        // Round, and in.
        n.stun = Math.max(n.stun, 0.3);
        n.vx += (Math.sign(p.x - n.x) * Math.min(260, Math.abs(p.x - n.x) * 2.4) - n.vx) * 6 * dt;
      }
      for (const at of [0.35, 0.8, 1.25])
        if (passes(q, dt, at)) {
          for (const n of crowd(p.x, p.y, 245, 125)) smite(n, 2, { knock: -60, lift: 90, how: 'spun' });
          clear(p.x, p.y, 230);
          shake(6);
        }
      if (game.tickNo % 4 === 0) burst(p.x + Math.cos(q.a) * q.r, p.y + Math.sin(q.a) * q.r * 0.3, '#c9bfff', 2, 90);
    },
    end() {
      ring(p.x, p.y - 4, 130, { spikes: 11 });
      for (const n of crowd(p.x, p.y, 130, 90)) smite(n, 3, { knock: 320, lift: 230, how: 'spun' });
      shake(9);
    },
  },
  // A blade the size of the room, on a chain that goes up out of sight. Over, and back.
  blackmoon: {
    lasts: 1.9,
    begin: (q) =>
      Object.assign(q, { long: 300, pivot: { x: p.x, y: p.y - 292 }, trail: [], hit: [new Set(), new Set()] }),
    tick(q, dt) {
      p.vx *= 0.88;
      const k = clamp((q.t - 0.25) / 1.4, 0, 1),
        a = -Math.cos(k * TAU) * 1.12 * q.face, // from behind him, over, and home
        head = { x: q.pivot.x + Math.sin(a) * q.long, y: q.pivot.y + Math.cos(a) * q.long, a };
      q.head = head;
      q.trail.unshift(head);
      q.trail.length = Math.min(q.trail.length, 16);
      if (k <= 0 || k >= 1) return;
      const hit = q.hit[k < 0.5 ? 0 : 1];
      for (const n of world.ninjas) {
        if (hit.has(n) || Math.abs(n.x - head.x) > 48 || n.y < head.y - 120 || n.y > head.y + 90) continue;
        hit.add(n);
        smite(n, 4, {
          from: { x: head.x - (k < 0.5 ? q.face : -q.face) * 40, y: head.y },
          knock: 380,
          lift: 260,
          how: 'big',
        });
        slashMark(n.x, n.y - 5, a, 70);
        shake(7);
      }
      clear(head.x, head.y, 70);
      if (passes(q, dt, 0.6) || passes(q, dt, 1.3)) {
        burst(head.x, p.y + 8, '#a8a6af', 16, 190);
        shake(8);
      }
    },
  },

  // ---- star psychic
  // Nothing at all, in one place, and everything goes to fill it.
  singularity: {
    lasts: 1.9,
    begin(q) {
      const wanted = p.x + p.face * 130;
      q.at = { x: pointInSolid(wanted, p.y - 34, 12) ? p.x + p.face * 40 : wanted, y: p.y - 38 };
    },
    tick(q, dt) {
      p.vx *= 0.88;
      p.vy = Math.min(p.vy, 20);
      q.k = Math.min(1, q.t / 0.4) * (q.t > 1.45 ? Math.max(0, 1 - (q.t - 1.45) / 0.15) : 1);
      const { x, y } = q.at;
      if (q.t < 1.5) {
        for (const n of crowd(x, y, 330, 260)) {
          if (n.undying || n.boss) continue;
          const gap = Math.hypot(n.x - x, n.y - y) || 1,
            pull = 1 - Math.exp(-7 * dt);
          loosen(n, 0.3);
          n.onGround = false;
          n.vx += (((x - n.x) / gap) * Math.min(460, gap * 5) - (n.y - y) * 3 - n.vx) * pull;
          n.vy += (((y - n.y) / gap) * Math.min(460, gap * 5) + (n.x - x) * 2 - 24 - n.vy) * pull;
        }
        for (const b of world.bullets) if (!b.laser && Math.hypot(b.x - x, b.y - y) < 240) b.life = 0;
      }
      if (passes(q, dt, 0.8)) for (const n of crowd(x, y, 90, 90)) smite(n, 1, { knock: 0, lift: 0, how: 'mind' });
      if (!passes(q, dt, 1.55)) return;
      for (const n of crowd(x, y, 220, 200)) smite(n, 4, { from: q.at, knock: 460, lift: 300, how: 'mind' });
      clear(x, y, 220);
      ring(x, y, 190, { spikes: 21 });
      ring(x, y, 110, { spikes: 0, ink: '#ffffff' });
      burst(x, y, '#ff8a9a', 34, 420);
      slowMotion(0.25);
      shake(12);
    },
  },
  // He looks up. A moment later, so do they.
  starfall: {
    lasts: 2,
    begin(q) {
      const list = crowd();
      q.stones = Array.from({ length: 12 }, (_, i) => {
        const n = list[i % Math.max(1, list.length)],
          x = n && i < Math.max(6, list.length * 2) ? n.x + (rand() - 0.5) * 26 : p.x + (rand() - 0.5) * 640;
        return { x, y: floorAt(x, n ? n.y : p.y, 80, 260) ?? (n ? n.y : p.y) + 10, n, at: 0.35 + i * 0.105, size: 7 + rand() * 6, down: false }; // prettier-ignore
      });
    },
    tick(q) {
      p.vx *= 0.88;
      for (const s of q.stones) {
        if (s.n?.alive && q.t < s.at - 0.12 && Math.abs(s.n.x - s.x) < 90) s.x += (s.n.x - s.x) * 0.1;
        if (s.down || q.t < s.at) continue;
        s.down = true;
        for (const n of crowd(s.x, s.y - 12, 58, 74)) smite(n, 2, { from: s, knock: 210, lift: 210 });
        clear(s.x, s.y, 64);
        ring(s.x, s.y - 6, 62, { spikes: 9 });
        burst(s.x, s.y - 6, '#ffb08a', 14, 230);
        shake(6);
      }
    },
  },

  // ---- elf
  // One arrow, straight up. It comes down with all the others.
  forest: {
    lasts: 2.1,
    begin(q) {
      const list = crowd();
      q.arrows = Array.from({ length: 44 }, (_, i) => {
        const n = i % 4 < 3 ? list[i % Math.max(1, list.length)] : null,
          x = n ? n.x + (rand() - 0.5) * 34 : p.x + (rand() - 0.5) * 760;
        return { x, y: floorAt(x, n ? n.y : p.y, 80, 260) ?? (n ? n.y : p.y) + 10, n, at: 0.5 + i * 0.026 + rand() * 0.05, lean: (rand() - 0.5) * 0.5, down: false }; // prettier-ignore
      });
      burst(p.x, p.y - 18, '#8fd08a', 12, 160);
    },
    tick(q) {
      p.vx *= 0.88;
      for (const a of q.arrows) {
        if (a.down || q.t < a.at) continue;
        a.down = true;
        clear(a.x, a.y - 40, 30);
        for (const n of crowd(a.x, a.y - 14, 20, 50)) {
          smite(n, 1, { from: { x: n.x - 1, y: n.y - 60 }, knock: 14, lift: 0, how: 'arrow' });
          if (n.alive && !n.boss) n.stun = Math.max(n.stun, 0.9);
        }
        if (game.tickNo % 2) burst(a.x, a.y, '#7fae6a', 2, 60);
      }
    },
  },
  // It is always there, in rooms with trees in them and rooms without.
  whitestag: {
    lasts: 1.5,
    begin(q) {
      Object.assign(q, { sx: p.x - q.face * 470, sy: p.y - 6, step: 0, hit: new Set(), trail: [] });
    },
    tick(q, dt) {
      p.vx *= 0.88;
      q.sx += q.face * 740 * dt;
      q.step += dt * 13;
      const floor = floorAt(q.sx, q.sy, 80, 120);
      if (floor !== null) q.sy += clamp(floor - 26 - q.sy, -560 * dt, 560 * dt);
      if (game.tickNo % 3 === 0) q.trail.push({ x: q.sx, y: q.sy + 22, t: q.t, kind: game.tickNo % 4 });
      for (const n of world.ninjas) {
        if (q.hit.has(n) || Math.abs(n.x - q.sx) > 52 || Math.abs(n.y - q.sy) > 84) continue;
        q.hit.add(n);
        smite(n, 3, { from: { x: q.sx - q.face * 40, y: q.sy }, knock: 300, lift: 380 });
        burst(n.x, n.y, '#eafff0', 14, 200);
        shake(6);
      }
      clear(q.sx, q.sy, 66);
    },
  },

  // ---- boxer
  // Fists, elbows, knees and shins, one of each side, to everybody within reach at once.
  eightlimbs: {
    lasts: 1.25,
    begin: (q) => Object.assign(q, { next: 0.05, blows: [], n: 0 }),
    tick(q) {
      p.vx *= 0.7;
      if (q.t < q.next || q.n >= 9) return;
      q.next += 0.1;
      const name = ['jab', 'reverse', 'elbow', 'spinelbow', 'knee', 'backkick', 'hook', 'headkick', 'meteorfist'][
          q.n++
        ],
        near = crowd(p.x, p.y, 125, 80),
        n = near[q.n % Math.max(1, near.length)],
        last = q.n === 9;
      if (n) p.face = Math.sign(n.x - p.x) || p.face;
      else p.face *= -1;
      throwBare(name);
      q.blows.push({
        x: n ? n.x : p.x + p.face * 34,
        y: (n ? n.y : p.y) - 6,
        a: (q.n * 2.3) % TAU,
        t: q.t,
        face: p.face,
      });
      if (n) smite(n, 1, { knock: 26, lift: 40, how: 'hand' });
      burst(p.x + p.face * 24, p.y - 6, '#ffe08a', 5, 160);
      shake(last ? 10 : 4);
      if (!last) return;
      for (const m of crowd(p.x, p.y, 170, 110)) smite(m, 4, { knock: 460, lift: 260, how: 'hand' });
      clear(p.x, p.y, 150);
      ring(p.x, p.y - 4, 150, { spikes: 8 });
      slowMotion(0.25);
    },
  },
  // Up, and down on one fist. The floor goes the other way.
  quake: {
    lasts: 1.7,
    begin: (q) => Object.assign(q, { landed: 0, far: 0, rocks: [], hit: new Set() }),
    tick(q, dt) {
      if (!q.landed) {
        if (q.t > 0.24) p.vy = Math.max(p.vy, 620);
        if (q.t < 0.16 || (!p.onGround && q.t < 0.9)) return;
        Object.assign(q, { landed: q.t, x: p.x, y: p.y });
        ring(p.x, p.y, 120, { spikes: 7 });
        burst(p.x, p.y + 9, '#b9a88a', 26, 280);
        shake(13);
        slowMotion(0.2);
        game.hitStop = Math.max(game.hitStop, 0.08);
      }
      p.vx = 0;
      const was = q.far;
      q.far = Math.min(360, (q.t - q.landed) * 760);
      if (Math.floor(q.far / 26) > Math.floor(was / 26))
        for (const way of [-1, 1]) {
          const x = q.x + way * q.far,
            floor = floorAt(x, q.y, 60, 90);
          if (floor !== null)
            q.rocks.push({ x, y: floor, h: 46 - q.far * 0.07 + ((q.rocks.length * 13) % 14), way, t: q.t });
        }
      for (const n of world.ninjas) {
        const gap = Math.abs(n.x - q.x);
        if (q.hit.has(n) || gap > q.far || Math.abs(n.y - q.y) > 76) continue;
        q.hit.add(n);
        smite(n, 3, { from: q, knock: 150, lift: 400, how: 'hand' });
      }
      if (q.far < 360) for (const way of [-1, 1]) clear(q.x + way * q.far, q.y, 40);
    },
  },
  // He does not stop turning, and there is less and less air for anybody else.
  whirlwind: {
    lasts: 1.35,
    begin: (q) => Object.assign(q, { a: 0 }),
    tick(q, dt) {
      const way = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0) || q.face;
      p.vx += (way * 300 - p.vx) * Math.min(1, 9 * dt);
      p.vy = Math.min(p.vy, 60) - 260 * dt;
      q.a += 24 * dt;
      Object.assign(q, { x: p.x, y: p.y });
      p.face = Math.cos(q.a) > 0 ? 1 : -1;
      if (!p.hand || p.hand.t > 0.16) throwBare('flyround');
      for (const n of crowd(p.x, p.y, 165, 130)) {
        if (n.undying || n.boss) continue;
        n.stun = Math.max(n.stun, 0.25);
        n.onGround = false;
        n.vx += (p.vx + (p.x - n.x) * 5 + Math.cos(q.a) * 150 - n.vx) * 7 * dt;
        n.vy += ((p.y - 14 - n.y) * 5 - n.vy) * 7 * dt;
      }
      for (const at of [0.2, 0.5, 0.8])
        if (passes(q, dt, at))
          for (const n of crowd(p.x, p.y, 95, 90)) smite(n, 1, { knock: 20, lift: 60, how: 'spun' });
      clear(p.x, p.y, 74);
      if (game.tickNo % 10 === 0) shake(3);
    },
    end() {
      for (const n of crowd(p.x, p.y, 150, 130)) smite(n, 4, { knock: 520, lift: 240, how: 'spun' });
      ring(p.x, p.y, 130, { spikes: 9 });
      p.hand = null;
      shake(9);
    },
  },

  // ---- shaman
  // One in three of whatever is breathing thinks it was their own idea.
  hypnosis: {
    lasts: 1.5,
    begin(q) {
      const near = (o) => o.alive && !o.friend && Math.abs(o.x - p.x) < WIDE && Math.abs(o.y - p.y) < TALL,
        folk = crowd().filter((n) => !n.undying && !n.boss && !n.rival),
        all = [...folk, ...world.dogs.filter(near), ...world.bats.filter((b) => near(b) && !b.carrying)].sort(
          (a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
        );
      q.chosen = all.slice(0, Math.ceil(all.length / 3));
      q.eyes = [];
    },
    tick(q, dt) {
      p.vx *= 0.88;
      q.chosen.forEach((o, i) => {
        if (!passes(q, dt, 0.35 + i * 0.1) || !o.alive) return;
        q.hits++;
        q.eyes.push({ o, t: q.t });
        burst(o.x, o.y - 8, inkOf(p.who), 14, 110);
        charm(o);
      });
      // The rest of them only wish they had not looked.
      if (passes(q, dt, 0.4))
        for (const n of crowd()) if (!q.chosen.includes(n) && !n.boss && !n.undying) loosen(n, 0.9);
    },
  },
  // It was a seed a moment ago.
  worldtree: {
    lasts: 2.6,
    begin(q) {
      const x = pointInSolid(p.x + p.face * 90, p.y - 10, 8) ? p.x : p.x + p.face * 90;
      Object.assign(q, { tx: x, ty: floorAt(x, p.y, 50, 200) ?? p.y + 11, hit: new Set() });
      burst(q.tx, q.ty, '#7a5a34', 20, 200);
    },
    tick(q, dt) {
      p.vx *= 0.88;
      q.far = clamp((q.t - 0.15) / 0.6, 0, 1) * 350;
      for (const n of world.ninjas) {
        if (q.hit.has(n) || !n.alive || n.charm > 0 || Math.abs(n.x - q.tx) > q.far || Math.abs(n.y - q.ty) > 110)
          continue;
        q.hit.add(n);
        smite(n, 2, { from: { x: n.x, y: n.y + 30 }, knock: 10, lift: 330, how: 'big' });
        if (n.alive && !n.boss && !n.undying) loosen(n, 2);
      }
      if (passes(q, dt, 0.5)) shake(9);
      if (passes(q, dt, 1.5)) {
        for (const n of crowd(q.tx, q.ty - 40, 350, 150))
          smite(n, 2, { from: { x: q.tx, y: q.ty }, knock: 160, lift: 160 });
        clear(q.tx, q.ty - 60, 260);
        if (!p.dead && game.lives < game.maxLives) {
          game.lives++;
          award('SHADE', 60);
        }
        shake(7);
      }
    },
  },
};

// ---------------------------------------------------------------- those who were hypnotised
const UNDER = 8; // seconds
function charm(o) {
  if (world.ninjas.includes(o)) {
    loosen(o, 0.2);
    Object.assign(o, { charm: UNDER, crowdCharm: UNDER, says: { text: 'YES…', t: 1.2, max: 1.2, color: '#1d7d70' } });
    knockKeyLoose(o, p.face);
  } else if (world.bats.includes(o)) Object.assign(o, { friend: true, swarm: UNDER, place: world.bats.indexOf(o) % 6 });
  else {
    // A dog is on his side until it has bitten somebody.
    Object.assign(o, { alive: false, latched: false });
    if (p.heldDog === o) p.heldDog = null;
    const foe = crowd(o.x, o.y).find((n) => !world.major.chosen.includes(n));
    if (foe) smite(foe, 1, { from: o, knock: 120, lift: 60, how: 'bite' });
  }
}
function wakeThem(dt) {
  for (const n of world.ninjas) {
    if (!(n.crowdCharm > 0)) continue;
    n.crowdCharm -= dt;
    n.charm = Math.max(0, n.crowdCharm);
    if (n.charm > 0) continue;
    Object.assign(n, { move: null, stun: Math.max(n.stun, 0.9), homeX: n.x, homeY: n.y });
    n.says = { text: '?', t: 0.8, max: 0.8, color: '#3a3642' };
  }
}
