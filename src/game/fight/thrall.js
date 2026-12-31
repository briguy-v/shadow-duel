// The one creature the druid has hold of.
//   p.thrall   {o, kind, t}   who, 'person' | 'bat' | 'mount', and the seconds left
//   p.playing  A is held: the keys are the creature's, and he stands where he is, eyes shut
// Left to itself it soon slips away; played, it lasts as long as he does not let go.
import { makeBat, makeDog, makeNinja } from '../core/actors.js';
import { PHYS } from '../core/config.js';
import { has } from '../core/fighters.js';
import { clamp, distance } from '../core/math.js';
import { game, keys, p, world } from '../core/state.js';
import { burst, shake } from '../draw/effects.js';
import { explodeBird } from '../foes/beasts.js';
import { sayTo } from '../foes/druid-foe.js';
import { sightClear } from '../foes/senses.js';
import { pointInSolid, rebuildGrid } from '../room/collision.js';
import { GREEN, hostiles, petBite } from './druid.js';
import { strikeFighter } from './duel.js';
import { RIDES, makeMount } from './mounts.js';
import { award } from './style.js';
import { slashObject, swordButtonUp } from './sword.js';

const LASTS = { person: 4.5, hero: 3, bat: 6, mount: 6 };
export const thrall = () => (p?.thrall && p.thrall.o.alive !== false ? p.thrall : null);
export const possessing = () => has('charm') && !!p.playing && !!thrall();
export const led = (o) => possessing() && p.thrall.o === o;
// Whoever the camera follows, picks things up and stands on plates.
export const focus = () => (possessing() ? p.thrall.o : p);

export function takeThrall(o, kind) {
  freeThrall();
  p.thrall = { o, kind, t: LASTS[o.hero ? 'hero' : kind] };
  if (kind === 'person') o.charm = p.thrall.t;
  else o.friend = true;
  if (kind === 'mount') o.tame = true;
}
export function freeThrall() {
  const q = p.thrall;
  p.thrall = null;
  stopPlaying();
  if (!q || q.o.alive === false) return;
  const o = q.o;
  if (q.kind === 'person') {
    Object.assign(o, { charm: 0, move: null, stun: Math.max(o.stun, 0.9), homeX: o.x, homeY: o.y });
    sayTo(o, '?');
  } else o.friend = o.tame = false;
  if (q.kind === 'bat') Object.assign(o, { base: { x: o.x, y: o.y }, grabCooldown: 1.6, aggression: 0 });
  if (o.wild && !o.ridden) {
    // A wolf he has let go of is somebody's dog again.
    o.alive = false;
    world.dogs.push({ ...makeDog(o.x, o.y, o.face), dazed: 1.3 });
  }
  burst(o.x, o.y - 8, '#8d9a90', 8, 60);
}
export function play() {
  if (p.playing || !thrall() || p.mount) return;
  p.playing = true;
  swordButtonUp(true);
  p.guardT = 0;
  p.dashActive = p.dashStartup = 0;
  burst(p.thrall.o.x, p.thrall.o.y - 6, GREEN, 10, 90);
}
export const stopPlaying = () => (p.playing = false);
// A key, while he is somebody else.
export function playKey(key) {
  const { o } = p.thrall;
  if (key === 'ArrowUp' || key === 'Space') o.jumpAt = game.sceneTime;
  if (key === 'KeyS' || key === 'KeyD') o.strikeAt = game.sceneTime;
}
// His own body hears nothing meanwhile. Returns what gives the keys back.
export function standStill() {
  if (!possessing()) return null;
  const held = [...keys],
    jump = game.jumpHeld;
  keys.clear();
  game.jumpHeld = game.jumpRequest = false;
  return () => {
    for (const key of held) keys.add(key);
    game.jumpHeld = jump;
  };
}
const sideways = () => (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0),
  upward = () => (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('Space') ? 1 : 0);
export const asked = (o, what) => game.sceneTime - (o[what] ?? -9) < 0.16;

export function updateThrall(dt) {
  const q = thrall();
  if (!q && p.thrall) {
    p.thrall = null;
    if (p.playing) p.staggerT = Math.max(p.staggerT, 0.3);
    stopPlaying();
  } else if (q && !p.playing) {
    q.t -= dt;
    if (q.kind === 'person') q.o.charm = Math.max(0.01, q.t);
    if (q.t <= 0) freeThrall();
  }
  updateSeals(dt);
}

// ---------------------------------------------------------------- what the others make of it
// The thing he controls, if it is what `n` ought to be worrying about.
export function quarry(n) {
  const o = thrall()?.o;
  if (!o || o === n) return null;
  const far = distance(n, o);
  if (far > 290 || far > distance(n, p) * (p.playing ? 2.2 : 1.15) || !sightClear(n, o)) return null;
  if (game.sceneTime > (n.toldAt || 0)) {
    n.toldAt = game.sceneTime + 9;
    if (!n.says) sayTo(n, p.thrall.kind === 'person' ? 'TRAITOR!' : 'THAT ONE IS HIS!');
  }
  return o;
}
export const mark = (n) => (n.prey && n.prey !== world.escort ? n.prey : p);
export function hurtThrall(o, from) {
  if (game.sceneTime < (o.sparedT || 0)) return;
  o.sparedT = game.sceneTime + 0.55;
  const away = Math.sign(o.x - (from?.x ?? o.x)) || 1,
    person = world.ninjas.includes(o);
  burst(o.x, o.y - 5, '#bf3a48', 9, 100);
  shake(3);
  o.vx = away * 200;
  o.vy = -120;
  // A dog on its own is only a dog.
  o.lives = (o.lives ?? (person ? Math.max(2, o.hp) : o.kind === 'wolf' ? 1 : 3)) - 1;
  if (o.lives > 0) return;
  if (person) slashObject(o);
  else if (world.bats.includes(o)) explodeBird(o);
  else if (o.kind === 'wolf') {
    o.alive = false;
    p.thrall = null;
    burst(o.x, o.y, '#c61b25', 14, 120);
  } else {
    Object.assign(o, { friend: false, tame: false, bolt: 2.4, face: away, lives: 3 });
    p.thrall = null;
  }
  if (p.playing) p.staggerT = Math.max(p.staggerT, 0.35);
  stopPlaying();
}

// ---------------------------------------------------------------- playing as a person
export function personPlan(n) {
  const h = sideways();
  if (asked(n, 'jumpAt') && (n.onGround || n.wall)) {
    n.jumpAt = -9;
    if (!n.onGround) n.vx = -n.wall * 200;
    n.vy = n.armored ? -440 : -510;
    n.onGround = false;
  }
  if (n.jetpack && upward() < 0 && !n.onGround) n.vy = Math.min(n.vy, -60);
  const down = keys.has('ArrowDown') ? 90 : 0;
  return { aim: { x: n.x + h * 60, y: n.y + down }, dir: h, facing: h || n.face, pace: 1.7, reckless: true };
}
const SHOTS = { archer: 430, elf: 520, gunslinger: 560, thrower: 420 };
// Those who shoot for a living still can, whoever is doing the thinking.
export function personShot(n) {
  const speed = SHOTS[n.type];
  if (!speed || !asked(n, 'strikeAt') || game.sceneTime < (n.nextShot || 0)) return !!speed;
  n.strikeAt = -9;
  n.nextShot = game.sceneTime + 0.55;
  const slug = n.type === 'gunslinger';
  world.playerArrows.push({ x: n.x + n.face * 15, y: n.y - 7, lastX: n.x, lastY: n.y, vx: n.face * speed, vy: upward() * 0.7 * speed, gravity: slug ? 0 : 160, life: 1.6, r: 4, damage: 1, posture: 40, knock: 90, slug, angle: 0, hitTargets: new Set([n]) }); // prettier-ignore
  return true;
}
// ---------------------------------------------------------------- as a bat
export function batFlies(b, dt) {
  const ease = 1 - Math.exp(-7 * dt),
    h = sideways(),
    f = world.playfield;
  b.vx += (h * 235 - b.vx) * ease;
  b.vy += (upward() * 215 + Math.sin(b.phase) * 12 - b.vy) * ease;
  if (h) b.face = h;
  if (!pointInSolid(b.x + b.vx * dt, b.y, 7)) b.x = clamp(b.x + b.vx * dt, f.x + 24, f.x + f.width - 24);
  if (!pointInSolid(b.x, b.y + b.vy * dt, 7)) b.y = clamp(b.y + b.vy * dt, f.y + 24, f.y + f.height - 24);
  const foe = hostiles(b, 34)[0];
  if (foe) petBite(b, foe);
}
// ---------------------------------------------------------------- as something with four legs
export function beastRuns(o, dt) {
  const h = sideways(),
    r = RIDES[o.kind],
    top = PHYS.groundMax * r.speed;
  if (h) o.face = h;
  o.vx = h ? clamp(o.vx + h * 1100 * dt, -top, top) : o.vx * Math.exp(-7 * dt);
  if (asked(o, 'jumpAt') && (o.onGround || r.flies)) {
    o.jumpAt = -9;
    o.vy = r.flies ? -300 : -345 * r.jump;
    o.onGround = false;
  }
  if (asked(o, 'strikeAt') && game.sceneTime > (o.nextShot || 0)) {
    o.strikeAt = -9;
    o.nextShot = game.sceneTime + 0.6;
    o.vx = o.face * 420;
    o.vy = Math.min(o.vy, -90);
  }
  const foe = hostiles(o, 34)[0];
  if (!foe || Math.abs(o.vx) < 120 || game.sceneTime < (foe.trodAt || 0)) return;
  foe.trodAt = game.sceneTime + 0.6;
  if (strikeFighter(foe, { from: o, posture: 60, damage: 1, knock: 260, lift: 170 }) === 'killed')
    award('GOOD BOY', 80);
  shake(4);
}

// ---------------------------------------------------------------- doors that are not for him
// A plate that wants a paw, a hand or a wing, and the gate it opens. If the last creature that
// could do it is gone, another turns up where it was.
const WANTS = { 'seal-paw': 'mount', 'seal-hand': 'person', 'seal-wing': 'bat' };
const fits = (q) =>
  q.kind === 'seal-wing'
    ? world.bats
    : q.kind === 'seal-hand'
      ? world.ninjas.filter((n) => !n.undying && !n.rival && !n.hero)
      : [...world.mounts, ...world.dogs];
export function updateSeals(dt) {
  for (const q of world.seals) {
    if (q.done) continue;
    const near = fits(q)
      .filter((o) => o.alive && !o.leaving)
      .sort((a, b) => distance(a, q) - distance(b, q))[0];
    if (near) {
      q.home ??= { x: near.x, y: near.y };
      q.wait = 3;
    } else if (q.home && (q.wait -= dt) <= 0) {
      const { x, y } = q.home;
      burst(x, y, GREEN, 18, 110);
      if (q.kind === 'seal-wing') world.bats.push(makeBat(x, y));
      else if (q.kind === 'seal-paw') world.mounts.push(makeMount('stag', x, y));
      else world.ninjas.push(makeNinja(x, y, 'ninja'));
    }
    const o = p.mount || thrall()?.o;
    q.lit = !!o && (p.mount ? q.kind === 'seal-paw' : thrall().kind === WANTS[q.kind]);
    if (q.lit && distance(o, q) < 27) openSeal(q);
  }
}
function openSeal(q) {
  q.done = true;
  world.solids = world.solids.filter((s) => s.seal !== q.id);
  rebuildGrid();
  for (const n of world.ninjas) Object.assign(n, { path: [], pathT: 0 });
  burst(q.gate.x, q.gate.y, GREEN, 24, 130);
  burst(q.x, q.y, GREEN, 14, 90);
  shake(4);
  award('OPEN, PLEASE', 80);
}
