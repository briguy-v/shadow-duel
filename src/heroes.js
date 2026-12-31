import { pointInSolid } from './collision.js';
import { gust } from './contraptions.js';
import { SPELLS, askDown, askUp, hostiles, updateDruid } from './druid.js';
import { makeNoise, strainFighter, woundFighter } from './duel.js';
import { burst, shake } from './effects.js';
import { GUNS, freshGun, pistol, sendBullets } from './guns.js';
import { handChord } from './karate.js';
import { KITS, dropString, kitGoes, kitPath, peekKit, takeStep } from './kits.js';
import { clamp } from './math.js';
import { isSliding } from './movement.js';
import { PLAYER_MOVES, phaseOf } from './moves.js';
import { aimWeapon, bowDrawDown, bowDrawUp, cancelAltWeapon, looseArrow } from './ranged.js';
import { GAP, blowOf, missStep, tooSoon } from './rhythm.js';
import { rand } from './rng.js';
import { lineOpenForRope, throwRope } from './rope.js';
import { wearBorrowed } from './specials.js';
import { updateSplashes } from './splash.js';
import { game, keys, p, unseen, world } from './state.js';
import { award, awardKill } from './style.js';
import { armed, boot, moveTime, slashHits, startSwordStrike } from './sword.js';
import { hitCourier } from './thrown-sword.js';

// The keys, for everyone who is not the ninja. A gunshot and a chain are moves like any
// sword cut (moves.js), so whatever a blade can hit, break or open, they can too.
const FAN_AFTER = 0.3;
// The cowboy, the scythe and the elf never let go of what they carry.
export const keepsWeapon = (who = p.who) => ['gunslinger', 'sickle', 'elf', 'druid'].includes(who);

// ---------------------------------------------------------------- cowboy
export const gun = () => (p.gun ??= (p.guns = [freshGun()])[0]);
export function triggerDown() {
  gun().held = game.sceneTime;
  if (gun().rounds <= 0 || (gun().reload > 0 && pistol(gun()))) return club();
  if (pistol(gun())) return kitKey('D');
  dropString();
  shoot(GUNS[gun().kind].wild || 0);
}
// Nothing in it: a boot, the butt of the gun, or the bullwhip off his belt, whichever comes to hand.
// None of them is quick.
const CLUBS = ['boot', 'pistolwhip', 'bullwhip'];
function club() {
  gun().held = -1;
  if (busy() || game.sceneTime < (p.clubAt || 0)) return;
  dropString();
  const how = CLUBS[Math.floor(rand() * 3)];
  p.slashCD = 0;
  p.slowClub = true;
  if (startSwordStrike(how === 'boot' && !p.onGround ? 'bullwhip' : how)) p.clubAt = game.sceneTime + p.slashDuration + 0.22; // prettier-ignore
  p.slowClub = false;
}
// Out of a crate. He keeps it until it is empty, along with whatever else he has.
export function takeGun(kind) {
  if (p.who !== 'gunslinger') return false;
  gun().held = -1;
  const had = p.guns.find((g) => g.kind === kind);
  if (had) had.spare += GUNS[kind].spare;
  else p.guns.push(freshGun(kind));
  drawGun(had || p.guns.at(-1));
  award(GUNS[kind].name, 10);
  return true;
}
function drawGun(g) {
  Object.assign(gun(), { held: -1, reload: 0, burst: 0 });
  p.gun = g;
  p.kitQueue = null;
}
export function nextGun() {
  gun();
  if (p.guns.length < 2) return;
  drawGun(p.guns[(p.guns.indexOf(p.gun) + 1) % p.guns.length]);
  p.gun.kick = 0.6;
  burst(p.x + p.face * 12, p.y - 2, '#ffd76a', 4, 50);
}
export const triggerUp = () => (gun().held = -1);
// The cowboy and the elf: D is the gun and the bow, S the other end of them.
export const shoots = () => (p.who === 'gunslinger' || p.who === 'elf') && !p.swordLost;
export function rangeDown() {
  if (p.dead || game.state !== 'playing' || game.lock || unseen()) return;
  if (p.mount?.kind === 'dragon') return;
  if (p.who === 'gunslinger') triggerDown();
  else bowDrawDown();
}
export function rangeUp(cancel = false) {
  if (p.who === 'gunslinger') triggerUp();
  else bowDrawUp(cancel);
}
export function clubDown() {
  if (p.who === 'gunslinger' && keys.has('ArrowDown') && boot()) return;
  if (p.weaponHold) cancelAltWeapon();
  kitKey('S');
}
// W: a rope, for whoever has one. The cowboy's is for the air; on his feet it is the next gun.
export function wDown() {
  if (p.who === 'gunslinger' && p.onGround && !p.rope && p.guns?.length > 1) return nextGun();
  throwRope();
}
export function reload() {
  const g = gun();
  const spec = GUNS[g.kind];
  if (g.reload > 0 || g.rounds >= spec.rounds || !(g.spare > 0) || !armed()) return;
  g.reload = spec.reload;
  g.burst = 0;
  g.held = -1;
}
function shoot(wild, name = GUNS[gun().kind].move) {
  const g = gun(),
    spec = GUNS[g.kind];
  if (!armed() || p.staggerT > 0 || p.guardT > 0 || g.reload > 0) return false;
  if (p.move && phaseOf(p.move, moveTime()).name !== 'recover') return false;
  if (p.move?.name === 'blast' && phaseOf(p.move, moveTime()).k < 0.8) return false; // a pump takes as long as it takes
  if (g.rounds <= 0) {
    // Nothing in it. Nobody will do it for him.
    if (!(g.dry > 0)) makeNoise(p.x, p.y, 60);
    g.dry = 0.9;
    return false;
  }
  const way = aimWeapon();
  if (way.x) p.face = Math.sign(way.x);
  g.angle = Math.atan2(way.y, way.x) + (rand() - 0.5) * wild;
  p.hand = null;
  p.move = null;
  if (!startSwordStrike(name)) return false;
  p.shotAngle = g.angle;
  p.shotLength = 24;
  g.idle = 0;
  g.kick = spec.kick;
  g.aim = 0;
  g.rounds = Math.max(0, g.rounds - (spec.uses || 1));
  sendBullets(g, g.angle, p.move);
  if (spec.shove) {
    // Fired at the floor it is as good as a jump.
    p.vx -= way.x * spec.shove * (p.onGround ? 0.45 : 1);
    if (way.y > 0) {
      p.vy = Math.min(p.vy, -330);
      p.onGround = false;
      p.coyote = 0;
      p.fallApexY = p.y;
    }
  } else if (!p.onGround) {
    p.vx -= way.x * 45 * spec.kick; // it pushes back, which is worth something in the air
    if (way.y > 0) p.vy = Math.min(p.vy, -60);
  }
  burst(p.x + Math.cos(g.angle) * 20, p.y - 8 + Math.sin(g.angle) * 20, '#ffd9a0', spec.shove ? 12 : 4, 90);
  makeNoise(p.x, p.y, 330);
  shake(spec.shove ? 6 : spec.auto ? 1 : 2);
  return true;
}
function updateGun(dt) {
  const g = gun();
  g.kick = Math.max(0, g.kick - dt * 6);
  g.dry = Math.max(0, (g.dry || 0) - dt);
  g.idle += dt;
  g.left = p.move?.shot || g.idle < 0.5 ? 1 : 0;
  const spec = GUNS[g.kind];
  if (g.reload > 0 && (g.reload -= dt) <= 0) {
    const more = Math.min(spec.rounds - g.rounds, g.spare);
    g.rounds += more;
    g.spare -= more;
  }
  if (g.rounds <= 0 && !(g.spare > 0) && !p.move) {
    // That was the last of it: away it goes, and out comes the old one.
    burst(p.x + p.face * 14, p.y, '#4a3a34', 8, 90);
    const { held } = g;
    p.guns = p.guns.filter((q) => q !== g);
    drawGun(p.guns.at(-1));
    p.gun.held = held;
    return;
  }
  if (g.burst > 0 && (g.wait = (g.wait || 0) - dt) <= 0) {
    g.wait = 0.02;
    if (shoot(0.1)) g.burst--;
    else if (g.rounds <= 0) g.burst = 0;
  } else if (g.held >= 0 && spec.auto) shoot(spec.wild);
  else if (g.held >= 0 && pistol(g) && game.sceneTime - g.held > FAN_AFTER) shoot(0.22);
}

// ---------------------------------------------------------------- strings (kits.js)
const STAB_REST = 3.4;
const EARLY = 0.29; // a key tapped this soon before he is free still counts
export const busy = () =>
  p.move && !(phaseOf(p.move, moveTime()).name === 'recover' && phaseOf(p.move, moveTime()).k > 0.2);
const AT_ONCE = 0.1;
export function kitKey(token) {
  if (!judge(token)) return;
  p.kitQueue = busy() ? { token, at: game.sceneTime } : null;
  if (!p.kitQueue) return playKit(token);
  // In time, but he is still busy: the string waits for him.
  if (kitPath()) p.kitUntil = Math.max(p.kitUntil, game.sceneTime + 0.5);
}
// Is this key the next step, in its box? If not, the string is over; the key still counts as the
// start of another, except with a chain, which wraps round his own ankles.
export function judge(token) {
  if (game.sceneTime < (p.tangled || 0)) return false;
  if (p.lastStep && game.sceneTime - p.lastStep.at <= AT_ONCE && token !== 'S') return false; // half a chord
  if (!kitPath() || p.who === 'psion') return true;
  const early = tooSoon();
  if (!early && kitGoes(token)) return true;
  const unfinished = !KITS[p.who][p.kitPath].call;
  if (early) missStep();
  else p.lost = { at: game.sceneTime, path: p.kitPath }; // it may yet turn out to be half of a chord
  dropString();
  return !((early || unfinished) && tangle(0.6));
}
function tangle(seconds) {
  if (p.who !== 'sickle') return false;
  p.tangled = game.sceneTime + seconds;
  p.whirl = 0;
  p.kitQueue = null;
  burst(p.x + p.face * 8, p.y + 8, '#8a879a', 5, 50);
  return true;
}
// Two or three of A, S and D at once are keys of their own: C for S and D, T for all three.
export function chord(key) {
  if (key !== 'KeyS' && key !== 'KeyD' && key !== 'KeyA') return false;
  const now = game.sceneTime,
    at = (p.keyAt ??= {});
  at[key] = now;
  if (p.dead || p.staggerT > 0) return false;
  const near = (k) => keys.has(k) && now - (at[k] ?? -9) <= AT_ONCE;
  if (!near('KeyS') || !near('KeyD')) return false;
  const step = p.lastStep && now - p.lastStep.at <= AT_ONCE ? p.lastStep : null;
  if (p.swordLost) return handChord(near('KeyA') ? 'T' : 'C', step);
  const kit = KITS[p.who],
    base = step ? step.base : kitPath();
  let token = near('KeyA') ? 'T' : 'C';
  if (!kit?.[base + token]) token = 'C';
  if (!kit?.[base + token] && (!kit?.[token] || base)) return false;
  if (!step && base && tooSoon()) return false;
  if (step) {
    // The first of the keys has already begun something: this is instead of it.
    p.strip?.marks.pop();
    p.move = null;
    p.slash = p.slashCD = 0;
  }
  Object.assign(p, { swordHeld: false, charge: 0, kitQueue: null, guardT: 0, kitPath: base, kitUntil: now + 0.5 });
  if (p.weaponHold) cancelAltWeapon();
  if (busy()) p.kitQueue = { token, at: now };
  else playKit(token);
  return true;
}
// A in the middle of a string, for whoever has a use for it there.
export const stringA = () =>
  !p.swordLost && p.who !== 'psion' && kitGoes('A') && !tooSoon() && !(p.who === 'shadow' && threatened())
    ? (kitKey('A'), true)
    : false;
// With a blow on its way, A is a guard, whatever else it might have been.
export const threatened = () =>
  world.ninjas.some(
    (n) =>
      n.alive &&
      n.move &&
      phaseOf(n.move, n.moveT).name !== 'recover' &&
      Math.abs(n.x - p.x) < 95 &&
      Math.abs(n.y - p.y) < 50,
  );
const KNIFE = new Set(['dagger', 'foxstep', 'cartwheel', 'leafspin', 'lastleaf']);
function playKit(token) {
  const next = peekKit(token);
  if (!next) return false;
  // One knife, and it goes back in its sheath: until then it is the bow they get.
  if (KNIFE.has(next.does) && game.sceneTime < p.stabAt) {
    next.does = 'bowcrack';
    next.label = 'BOW';
  }
  p.nextBlow = blowOf(next.path, !!next.call);
  if (p.weaponHold) cancelAltWeapon();
  const { does } = next,
    shots = PLAYER_MOVES[does]?.shot || does === 'fanfire';
  // Whatever is under way has clearly followed through, so the next may begin.
  if (p.move) p.slashCD = 0;
  if (HANDY[does]) {
    if (!startSwordStrike(HANDY[does].move)) return false;
    HANDY[does].then();
  } else if (FORCES[does]) {
    p.forceCD = 0;
    FORCES[does]();
    takeStep(next, 0.35);
    return true;
  } else if (does === 'blade') {
    if (!startSwordStrike(null)) return false;
  } else if (SPELLS[does]) {
    if (!startSwordStrike('conjure')) return false;
    p.forceT = 0.3;
    SPELLS[does]();
  } else if (TRICKS[does]) {
    if (!startSwordStrike('conjure')) return false;
    looseArrow(TRICKS[does](p.face), 0.7);
  } else if (does === 'fanfire') {
    if (!shoot(0.06)) return false;
    gun().burst = 2;
  } else if (shots ? !shoot(0, does) : !startSwordStrike(does)) return false;
  if (KNIFE.has(does)) p.stabAt = game.sceneTime + (p.sneaking ? 1.6 : STAB_REST);
  takeStep(next, p.slashDuration);
  return true;
}
// Steps that are not a blow at all.
const HANDY = {
  // The drum spun full again, as part of the dance.
  quickload: {
    move: 'conjure',
    then() {
      const g = gun(),
        more = Math.min(GUNS[g.kind].rounds - g.rounds, g.spare);
      g.rounds += more;
      g.spare -= more;
      g.reload = 0;
      burst(p.x + p.face * 10, p.y - 4, '#ffd76a', 6, 70);
    },
  },
  // Not there any more.
  fade: {
    move: 'conjure',
    then() {
      p.sneaking = true;
      for (const n of world.ninjas) if (!n.rival) n.alertT = 0;
      burst(p.x, p.y, '#5f8f62', 14, 90);
    },
  },
};
function updateKit() {
  if (p.kitPath && game.sceneTime > p.kitUntil) {
    // It ran out before it got anywhere.
    if (!KITS[p.who]?.[p.kitPath]?.call && p.kitPath.length > 1) tangle(0.45);
    p.kitPath = '';
  }
  const q = p.kitQueue;
  if (!q || busy()) return;
  p.kitQueue = null;
  if (game.sceneTime - q.at <= EARLY + 0.2) playKit(q.token);
}

// ---------------------------------------------------------------- elf
// Out of sight for as long as A is held, in the air as well, until he shoots or strikes. It does not
// fool bats, who do not look, or himself, who knows how it is done.
function sneak() {
  if (p.dead || p.rope || p.staggerT > 0 || p.move || p.gliding) return;
  p.sneaking = true;
  p.dashActive = p.dashStartup = 0;
  for (const n of world.ninjas) if (!n.rival) n.alertT = 0;
  burst(p.x, p.y + 6, '#5f8f62', 9, 60);
}
// An arrow let go. Quick ones are steps of a string; a long draw is only ever itself.
export function elfShot(loose, dir, charge) {
  const aim = keys.has('ArrowUp') ? 'w' : keys.has('ArrowDown') ? 'x' : 'D';
  judge(kitGoes(aim) ? aim : 'D');
  const
    next = charge > 0.6 || p.gliding ? null : (aim !== 'D' && kitGoes(aim) && peekKit(aim)) || (aim === 'D' && peekKit('D')) || null; // prettier-ignore
  if (!next) dropString();
  else takeStep(next, 0.5);
  const way = Math.sign(dir.x) || p.face;
  if (next?.does === 'slideshot') {
    // Along the floor, at the shins.
    p.vx = way * 330;
    p.slideT = Math.max(p.slideT, 0.3);
    p.slideDir = way;
    return loose({ x: way, y: 0.06, low: true, pin: true });
  }
  const trick = TRICKS[next?.does];
  return trick ? loose(trick(way)) : loose();
}
// Arrows with something on the end of them, by what the string calls for:
//   lob    comes down on a head     pin    holds them where they stand
//   split  goes through everybody   skip   comes off the walls
//   vine   brings them back to him  gale   a gust where it lands, and everybody near it goes over
//   echo   and on to the next of them, and the next
const TRICKS = {
  lob: (way) => lobAt(way),
  pin: (way) => ({ x: way, y: -0.02, pin: true }),
  split: (way) => ({ x: way, y: -0.03, split: true }),
  skip: (way) => ({ x: way, y: 0.1, skips: 3 }),
  vine: (way) => ({ x: way, y: -0.03, vine: true }),
  gale: (way) => ({ x: way, y: -0.03, gale: true }),
  echo: (way) => ({ x: way, y: -0.03, hops: 3 }),
};
// What a trick arrow does to whoever it finds.
export function arrowLands(a, n) {
  const person = n.stun !== undefined && !n.undying;
  if (a.vine && person && n.alive) {
    loosen(n, 0.75);
    n.vx = Math.sign(p.x - n.x) * clamp(Math.abs(p.x - n.x) * 2.6, 160, 480);
    n.vy = -190;
    n.onGround = false;
    award('REELED IN', 35);
  }
  if (a.gale) {
    ripple(n.x, n.y, Math.sign(a.vx) || 1, false, '#bfe3cf');
    for (const o of world.ninjas) {
      const far = Math.hypot(o.x - n.x, o.y - n.y);
      if (!o.alive || o.undying || o.charm > 0 || far > 105) continue;
      loosen(o, 0.8);
      o.vx = (Math.sign(o.x - p.x) || 1) * (420 - far * 2);
      o.vy = -230;
      o.onGround = false;
      strainFighter(o, 30);
    }
    shake(4);
  }
  if (a.hops > 0) {
    // Straight on to somebody it has not met yet.
    const next = hostiles(n, 240).find((o) => !a.hitTargets.has(o) && lineOpenForRope(n, o));
    if (!next) return false;
    a.hops--;
    const far = Math.hypot(next.x - n.x, next.y - n.y) || 1;
    Object.assign(a, { x: n.x, y: n.y - 5, vx: ((next.x - n.x) / far) * 620, vy: ((next.y - n.y) / far) * 620, gravity: 0, life: 0.6, echoed: true }); // prettier-ignore
    burst(n.x, n.y - 5, '#d9efc9', 6, 90);
    return true;
  }
  return false;
}
// Up, and down on the first of them that way: 1.1 seconds later, wherever he is standing now.
function lobAt(way) {
  const mark = world.ninjas
      .filter((n) => n.alive && (n.x - p.x) * way > 30 && Math.abs(n.x - p.x) < 330 && Math.abs(n.y - p.y) < 90)
      .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0],
    far = mark ? mark.x + mark.vx * 0.4 - p.x : way * 170;
  return { lob: true, vx: far / 1.15, vy: -190 + (mark ? (mark.y - p.y) / 1.15 : 0) };
}
// Is there anybody looking his way, near enough to notice a knife?
export const watched = () =>
  world.ninjas.some(
    (n) =>
      n.alive &&
      !(n.stun > 0) &&
      (p.x - n.x) * n.face > 0 &&
      Math.abs(p.x - n.x) < 330 &&
      Math.abs(p.y - n.y) < 80 &&
      lineOpenForRope(n, p),
  );
// Hold jump on the way down and his cloak opens: a slow fall, and a long way to go in it. The
// wind that comes up through some rooms lifts it. He can shoot from it, to one side or the other.
const SINK = 58;
export function glide(dt) {
  if (p.who === 'druid') {
    if (p.onGround || p.mount || p.rope) p.wingTop = null;
    else if (p.wingTop != null && p.y <= p.wingTop && p.vy < 0) p.vy = 0;
    // Wings held out: he comes down like a leaf.
    if (game.jumpHeld && !p.mount && p.vy > 92 && !(p.staggerT > 0)) {
      p.vy = Math.max(92, p.vy - 2400 * dt);
      p.fallApexY = p.y;
    }
    return;
  }
  if (HOVERS[p.who]) return hover(dt);
  const holding = p.who === 'elf' && game.jumpHeld && !p.onGround && !p.rope && !p.wallGrip && !p.move && !unseen();
  if (!holding || p.staggerT > 0) p.glideRest = 0.16;
  p.glideRest = Math.max(0, (p.glideRest || 0) - dt);
  const blows =
      p.who === 'elf'
        ? world.drafts.findIndex((d) => p.x > d.x && p.x < d.x + d.w && p.y > d.y && p.y < d.y + d.h)
        : -1,
    wind = blows >= 0 && !p.rope ? gust(blows) : 0;
  // It has hold of him a little even with the cloak shut.
  if (wind) p.vy -= 520 * wind * dt;
  p.gliding = holding && !(p.glideRest > 0) && (p.vy > 0 || wind);
  if (!p.gliding) return;
  p.sneaking = false; // there is no hiding under that
  p.jumpActive = false;
  p.fallApexY = p.y;
  if (wind) p.vy += clamp(-(60 + 250 * wind) - p.vy, -1700 * wind * dt - 200 * dt, 700 * dt);
  else if (p.vy > SINK) p.vy = Math.max(SINK, p.vy - 2600 * dt);
}

// Hold jump in the air: the psychic hangs there, and the scythe spins his chain overhead like a
// propeller, which lifts him first and then lets him down gently. Both run out, and come back
// on the ground.
const HOVERS = {
  psion: { lasts: 0.95, sink: 6, lift: 0 },
  sickle: { lasts: 1.25, sink: 34, lift: 105 }, // his is A: see orbit()
};
export const hoverLeft = () => clamp(1 - (p.hovered || 0) / HOVERS[p.who].lasts, 0, 1);
function hover(dt) {
  const { lasts, sink, lift } = HOVERS[p.who];
  if (p.who === 'psion' && p.wallGrip) p.hovered = Math.max(0, (p.hovered || 0) - dt * 3);
  const spins = p.who === 'sickle',
    orbiting = p.move?.name === 'orbit',
    held =
      (spins ? keys.has('KeyA') : game.jumpHeld) &&
      !p.onGround &&
      !p.rope &&
      !p.wallGrip &&
      !unseen() &&
      p.staggerT <= 0,
    was = p.hovering;
  p.hovering = held && (!p.move || orbiting) && (p.hovered || 0) < lasts && (was || p.vy > -30);
  if (was && !p.hovering && spins) p.hovered = lasts; // once to a jump
  if (!p.hovering) return;
  p.hovered = (p.hovered || 0) + dt;
  p.jumpActive = false;
  p.fallApexY = p.y;
  const spent = p.hovered / lasts,
    wanted = lift && spent < 0.45 ? -(p.spin?.low ? 40 : lift) : sink + 70 * Math.max(0, spent - 0.8);
  p.vy += clamp(wanted - p.vy, -2300 * dt, 1500 * dt);
}

// ---------------------------------------------------------------- chain and scythe
// S let go: aimed, wound up, or the next step of a string.
export function chainUp(full) {
  const down = keys.has('ArrowDown'),
    up = keys.has('ArrowUp') || (game.sceneTime - p.swordHoldAt < 0.15 && p.swordAim?.up),
    tapped = p.dirTapAt >= 0 && Math.abs(p.swordHoldAt - p.dirTapAt) <= 0.07;
  if (!full) return kitKey(isSliding() || down ? 'l' : up || tapped ? 'u' : 'S');
  if (busy()) return;
  dropString();
  if (p.move) p.slashCD = 0;
  startSwordStrike('farfling');
}
// D: what the hook does depends on where he is asking for it.
export const chainPull = () => kitKey(keys.has('ArrowUp') ? 'w' : keys.has('ArrowDown') ? 'x' : 'D');
// Every stroke that follows another adds to the speed of the chain: longer, faster, harder.
// It leaves again as soon as he stops.
export function gatherSpeed(move) {
  if (p.who !== 'sickle') return;
  p.whirl = Math.min(1, p.whirl + (move.hook ? 0.16 : 0.24));
  // However fast he was going goes into the throw, and some of it comes back to him.
  p.sling = move.family === 'cast' ? Math.min(0.34, Math.abs(p.vx) / 800) : 0;
  if (move.hook) p.vx += p.face * (45 + 260 * p.sling);
  if (move.climbs) {
    // Round and up, and it takes him with it.
    p.vy = Math.min(p.vy, -move.climbs);
    p.onGround = false;
    p.coyote = 0;
    p.fallApexY = p.y;
  }
  // A cast takes him with it, most of all with no ground to hold on to.
  if (move.shape === 'cast' && !move.hook) {
    const pull = (p.onGround ? 40 : 130) * (0.6 + p.whirl);
    p.vx += Math.cos(p.castAngle) * p.face * pull;
    if (!p.onGround && p.castAngle < -0.3) p.vy = Math.min(p.vy, -150 * -Math.sin(p.castAngle) * (0.6 + p.whirl));
  }
}
// A: the scythe goes round him on the end of its chain, and takes him up with it for a moment. The
// arrows tip the whole plate over, and he goes the way it leans; it has weight, so it leans late
// and comes back late. Bullets go straight through it.
function orbit() {
  if (p.dead || p.rope || p.staggerT > 0 || p.guardT > 0 || p.batCarrier || unseen()) return;
  if (game.sceneTime < (p.tangled || 0) || (p.hovered || 0) >= HOVERS.sickle.lasts || busy()) return;
  dropString();
  p.move = null;
  p.slash = p.slashCD = 0;
  if (!startSwordStrike('orbit')) return;
  // From the floor it only lifts him clear of it; off a jump it takes him further.
  p.spin = { a: 0, tilt: 0, v: 0, again: 0, low: p.onGround };
  if (!p.onGround) return;
  p.vy = -105;
  p.onGround = false;
  p.coyote = 0;
  p.fallApexY = p.y;
}
function updateOrbit(dt) {
  const s = p.spin;
  if (p.move?.name !== 'orbit' && p.onGround) p.spin = null;
  if (p.move?.name !== 'orbit' || !s) return;
  const way = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0),
    lift = (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0);
  s.a += (17 + Math.abs(p.vx) * 0.012) * dt;
  s.v += (way * 15 - s.tilt * 9 - s.v * 3) * dt;
  s.tilt = clamp(s.tilt + s.v * dt, -1.3, 1.3);
  p.vx = clamp(p.vx + (way * 260 + Math.sin(s.tilt) * 420) * dt, -345, 345);
  p.vy += lift > 0 ? 900 * dt : lift < 0 && p.vy > -150 ? -240 * dt : 0;
  p.blow = 1 + Math.hypot(p.vx, p.vy) / 420;
  // Every time round is another blow.
  if ((s.again += dt) > 0.27) {
    s.again = 0;
    p.slashSerial++;
  }
  const over = !keys.has('KeyA') || (p.hovered || 0) >= HOVERS.sickle.lasts || (p.onGround && s.a > 1.5);
  if (over) p.slash = Math.min(p.slash, p.slashDuration * 0.08);
}
function updateChain(dt) {
  updateOrbit(dt);
  if (p.hovering && !p.move && !busy()) {
    p.spin ??= { a: 0, tilt: 0, v: 0, again: 0 };
    startSwordStrike('orbit');
  }
  if (p.charge > 0)
    p.whirl = Math.min(1, p.whirl + dt * 1.1); // winding up is the quick way
  else if (!p.move) p.whirl = Math.max(0, p.whirl - dt * 0.75);
  if (!(p.charge > 0.25)) return;
  // Nothing small gets in under a chain going round that fast.
  for (const b of world.bullets)
    if (!b.laser && !b.deflected && Math.hypot(b.x - p.x, b.y - p.y + 12) < 34 + 22 * p.charge) {
      Object.assign(b, { deflected: true, vx: -b.vx, vy: -Math.abs(b.vy) - 60, life: Math.max(b.life, 0.8) });
      burst(b.x, b.y, '#f4f2f6', 5, 90);
      award('BATTED AWAY', 40);
    }
}
export function aimChain() {
  const way = aimWeapon();
  if (way.x) p.face = Math.sign(way.x);
  p.castAngle = Math.atan2(way.y, Math.abs(way.x));
}
// The hook of the scythe goes round them and brings them back with it.
export function snag(n) {
  if (p.move.over) return heave(n);
  const side = Math.sign(p.x - n.x) || -p.face,
    weight = n.undying ? 0.25 : n.armored || n.boss ? 0.6 : 1;
  n.alertT = Math.max(n.alertT, 3);
  if (!n.undying) loosen(n, 0.75);
  n.vx = side * weight * Math.min(430, Math.abs(p.x - n.x) * 3.1);
  n.vy = -95 * weight;
  n.onGround = false;
  // Pulled on the run, it is more of a wrench.
  n.vx += p.vx * 0.55;
  strainFighter(n, 24 + 90 * (p.sling || 0));
  if ((p.sling || 0) > 0.24) hurt(n, ['PULLED OFF HIS FEET', 70]);
  award('REELED IN', 40);
}
// Over his shoulder and into whoever is behind him.
function heave(n) {
  const side = Math.sign(p.x - n.x) || -p.face;
  strainFighter(n, 24);
  n.alertT = Math.max(n.alertT, 3);
  if (n.undying) return;
  loosen(n, 1.3);
  n.vx = side * weightOf(n) * 560;
  n.vy = -230 * weightOf(n);
  n.onGround = false;
  n.flungT = 0.9;
  award('OVER THE SHOULDER', 60);
}
// The hook has bitten, and it is he who goes.
export function reelTo(n) {
  const side = Math.sign(n.x - p.x) || p.face;
  p.vx = side * clamp(Math.abs(n.x - p.x) * 4.4, 160, 520);
  p.vy = clamp((n.y - p.y) * 3.2 - 60, -330, 200);
  p.onGround = false;
  p.transformGrace = Math.max(p.transformGrace, 0.16);
  if (!n.undying) loosen(n, 0.7);
  strainFighter(n, 26);
  award('ZIPPED IN', 40);
}
// Their hands are empty of plans for a moment.
export function loosen(n, seconds) {
  n.move = null;
  n.token = false;
  n.counter = false;
  n.pending = 0;
  n.guard = 0;
  n.throwWindup = 0;
  n.stun = Math.max(n.stun, seconds);
}

// ---------------------------------------------------------------- star psychic
const FORCE_REST = 0.9,
  BLINK = 135,
  BLINK_REST = 0.7;
// Every plain cut of the ninja's has a spinning answer.
const SPINS = {
  cut: 'whorl',
  crescent: 'helix',
  pirouette: 'tempest',
  heavy: 'maelstrom',
  dash: 'tempest',
};
// How quick on their feet. The cowboy and the shaman walk; everyone else gets about.
//   run   top speed      quick  how soon he is at it      dash  how hard the double tap throws him
const PACES = {
  shadow: { run: 1.15, quick: 1.4, dash: 1.2 },
  boxer: { run: 1.12, quick: 1.35, dash: 1.18 },
  psion: { run: 1.1, quick: 1.3, dash: 1.1 },
  elf: { run: 1.13, quick: 1.38, dash: 1.18 },
  sickle: { run: 1.1, quick: 1.3, dash: 1.15 },
};
const PLODS = { run: 1, quick: 1, dash: 1 };
export const paceOf = () => (p.mount ? PLODS : PACES[p.who] || PLODS);
// Who jumps higher, hangs longer, goes further through the air, and lands from higher up.
export const HOPS = {
  psion: { jump: 1.17, float: 0.8, drop: 1.5 },
  elf: { jump: 1.15, reach: 1.36, drop: 1.4 },
  druid: { jump: 1.2, reach: 1.18, drop: 1.7 },
};
// The ninja's plain cuts are steps of a string as well, for what can come after them.
export function bladeStep(wanted, onBeat) {
  const next = peekKit('S');
  if (!next) return wanted;
  if (!onBeat && next.does !== 'blade') wanted = next.does;
  takeStep(next, onBeat || next.does === 'blade' ? GAP.S : 0.3);
  return wanted;
}
export const ripple = (x, y, face, pull, color = '#ff5a68') =>
  (world.ripples ??= []).push({ x, y, face, pull, color, t: 0 });
// The blade's plain cuts, spun, and what follows a push or a pull. Keeps the string going.
export function mindStep(wanted, onBeat, stepping) {
  if (stepping) return SPINS[wanted] && wanted !== 'dash' ? SPINS[wanted] : wanted;
  const next = peekKit('S');
  if (!onBeat && next && next.does !== 'blade' && !p.grasp) wanted = next.does;
  if (next) takeStep(next, GAP.S);
  return SPINS[wanted] || wanted;
}
const LIFT_AFTER = 0.22;
// A, for those who do not guard with it: load, throw the chain, sneak, or the psychic's mind.
export function ownDown() {
  if (p.who === 'gunslinger') reload();
  if (p.who === 'sickle') orbit();
  if (p.who === 'elf') sneak();
  if (p.who === 'psion') mindDown();
  if (p.who === 'druid') askDown();
}
export function ownUp() {
  p.stringA = false;
  if (p.who === 'elf') p.sneaking = false;
  if (p.who === 'druid') return askUp();
  mindUp();
}
// A tap pushes; held, it takes hold of someone.
function mindDown() {
  if (p.grasp) return hurl(keys.has('ArrowDown'));
  if (keys.has('ArrowDown')) return think('P');
  p.forceAt = game.sceneTime;
}
function mindUp() {
  if (!(p.forceAt >= 0)) return;
  p.forceAt = -1;
  think('E');
}
const FORCES = {
  push: () => force(false),
  pull: () => force(true),
  slam: () => slam(),
  repulse: () => repulse(false),
  nova: () => repulse(true),
};
function think(token) {
  const next = peekKit(token);
  // In the middle of a string his mind does not need the rest.
  if (!next || p.dead || (p.forceCD > 0 && next.path.length < 2) || p.staggerT > 0 || unseen()) return;
  p.forceCD = 0;
  FORCES[next.does]();
  takeStep(next, 0.35);
}
const lineTo = (o, reach, behind = -14) => {
  const ahead = (o.x - p.x) * p.face;
  return o.alive !== false && ahead > behind && ahead < reach && Math.abs(o.y - p.y) < 74 && lineOpenForRope(p, o);
};
const weightOf = (n) => (n.undying ? 0.45 : n.armored || n.boss ? 0.65 : 1);
function will(pull) {
  p.forceCD = FORCE_REST;
  p.forceT = 0.28;
  ripple(p.x + p.face * 14, p.y - 6, p.face, pull);
  makeNoise(p.x, p.y, 200);
  shake(3);
}
// Up off their feet, and down again harder.
function slam() {
  will(true);
  for (const n of world.ninjas) {
    if (!lineTo(n, 200)) continue;
    if (n.undying) {
      strainFighter(n, 30);
      continue;
    }
    loosen(n, 1.3);
    n.vx = 0;
    n.vy = -330 * weightOf(n);
    n.onGround = false;
    n.slamT = 0.32;
    n.alertT = Math.max(n.alertT, 3);
  }
}
// Everyone, on both sides. As a nova it hurts.
function repulse(nova) {
  will(false);
  ripple(p.x - p.face * 14, p.y - 6, -p.face, false);
  shake(nova ? 8 : 4);
  for (const n of world.ninjas) {
    const gap = Math.hypot(n.x - p.x, n.y - p.y);
    if (!n.alive || gap > (nova ? 230 : 170) || !lineOpenForRope(p, n)) continue;
    const side = Math.sign(n.x - p.x) || p.face;
    if (!n.undying) loosen(n, 1);
    n.vx = side * weightOf(n) * (560 - gap);
    n.vy = -190 * weightOf(n);
    n.onGround = false;
    n.alertT = Math.max(n.alertT, 3);
    strainFighter(n, nova ? 60 : 30);
    if (nova) hurt(n, ['SUPERNOVA', 80]);
  }
  for (const b of world.bullets)
    if (!b.laser && !b.deflected && Math.hypot(b.x - p.x, b.y - p.y) < 200)
      Object.assign(b, { deflected: true, vx: (Math.sign(b.x - p.x) || p.face) * 540, vy: -30, life: 1.4 });
}
const hurt = (n, call, much = 1) => {
  if (n.alive && !n.undying && woundFighter(n, much) === 'killed') awardKill(n, call);
};

// ---- somebody else's body
const HOLD_FOR = 7;
function lift() {
  let best = null;
  for (const n of world.ninjas) {
    if (!lineTo(n, 250, 6) || n.undying || n.boss || n.rival || n.held || n.shieldT > 0) continue;
    if (!best || Math.abs(n.x - p.x) < Math.abs(best.x - p.x)) best = n;
  }
  if (!best) return false;
  will(true);
  loosen(best, 0.4);
  best.held = true;
  best.tumble = 0;
  best.alertT = 3;
  p.grasp = { n: best, t: 0, tough: best.armored ? 3 : 2 };
  award('LIFTED', 40);
  return true;
}
function letGo() {
  const { n } = p.grasp;
  n.held = false;
  n.tumble = 0;
  p.grasp = null;
  return n;
}
function hurl(down) {
  const n = letGo();
  p.forceCD = 0.4;
  p.forceT = 0.28;
  ripple(p.x + p.face * 14, p.y - 6, p.face, false);
  loosen(n, 1.4);
  n.onGround = false;
  n.vx = down ? 0 : p.face * 600;
  n.vy = down ? 720 : -110;
  n.flungT = down ? 0 : 0.8;
  if (down) n.slamT = 0.01;
  award(down ? 'DROPPED' : 'HURLED', 60);
}
// What was meant for him lands on whoever he is holding.
export function shieldTakes(from) {
  const g = p.grasp;
  if (!g) return;
  burst(g.n.x, g.n.y - 6, '#f4f2f6', 9, 110);
  shake(3);
  game.hitStop = Math.max(game.hitStop, 0.04);
  p.transformGrace = Math.max(p.transformGrace, 0.12);
  if (from.stun !== undefined && from.alive) from.stun = Math.max(from.stun, 0.35);
  award('HUMAN SHIELD', 70);
  if (--g.tough > 0) return;
  hurt(letGo(), ['HIS OWN SIDE DID IT', 140], 9);
}
function updateMind(dt) {
  if (p.onGround || p.wall) p.blinkedUp = false;
  if (p.forceAt >= 0 && game.sceneTime - p.forceAt >= LIFT_AFTER && !p.grasp) {
    p.forceAt = -1;
    if (p.forceCD > 0 || p.staggerT > 0 || unseen() || !lift()) think('E');
  }
  const g = p.grasp;
  if (g) {
    const { n } = g;
    g.t += dt;
    if (!n.alive || p.staggerT > 0 || g.t > HOLD_FOR) {
      loosen(letGo(), 0.6);
      return;
    }
    let reach = 31;
    while (reach > 12 && pointInSolid(p.x + p.face * reach, p.y - 10, 9)) reach -= 5;
    const k = 1 - Math.exp(-dt * 13);
    n.x += (p.x + p.face * reach - n.x) * k;
    n.y += (p.y - 11 + Math.sin(g.t * 4) * 2.5 - n.y) * k;
    n.vx = n.vy = 0;
    n.stun = 0.3;
    n.face = -p.face;
    n.tumble = Math.sin(g.t * 5) * 0.16;
    if (Math.floor(g.t * 14) !== Math.floor((g.t - dt) * 14)) burst(n.x, n.y + 12, '#ff5a68', 1, 26);
  }
}
// Those he has sent flying, and those on their way down.
function updateFlung(dt) {
  for (const n of world.ninjas) {
    if (!n.alive) continue;
    if (n.slamT > 0 && (n.slamT -= dt) <= 0) {
      n.vy = 760;
      n.slamming = true;
    }
    if (n.slamming && n.onGround) {
      n.slamming = false;
      burst(n.x, n.y + 9, '#a8a6af', 14, 140);
      shake(5);
      hurt(n, ['SLAMMED', 90]);
    }
    if (!(n.flungT > 0)) continue;
    n.flungT -= dt;
    const hit = world.ninjas.find((o) => o !== n && o.alive && Math.hypot(o.x - n.x, o.y - n.y) < 25);
    if (hit) {
      n.flungT = 0;
      loosen(hit, 1);
      hit.vx = n.vx * 0.7;
      hurt(hit, ['BOWLED OVER', 130]);
      hurt(n, ['BOWLED OVER', 90]);
      shake(5);
    } else if (Math.abs(n.vx) < 90 || pointInSolid(n.x + Math.sign(n.vx) * 16, n.y - 4, 4)) {
      n.flungT = 0;
      burst(n.x, n.y, '#a8a6af', 12, 130);
      hurt(n, ['INTO THE WALL', 110]);
    }
  }
}
export function force(pull) {
  if (p.dead || p.forceCD > 0 || p.staggerT > 0 || unseen()) return;
  p.forceCD = FORCE_REST;
  p.forceT = 0.28;
  ripple(p.x + p.face * 14, p.y - 6, p.face, pull);
  makeNoise(p.x, p.y, 200);
  shake(3);
  const reach = pull ? 280 : 180;
  const felt = (o) => {
    const ahead = (o.x - p.x) * p.face;
    return o.alive !== false && ahead > -14 && ahead < reach && Math.abs(o.y - p.y) < 74 && lineOpenForRope(p, o);
  };
  let moved = 0;
  for (const n of world.ninjas) {
    if (!felt(n)) continue;
    moved++;
    const weight = n.undying ? 0.45 : n.armored || n.boss ? 0.65 : 1,
      gap = Math.abs(n.x - p.x);
    if (!n.undying) loosen(n, pull ? 0.7 : 0.85);
    n.alertT = Math.max(n.alertT, 3);
    n.vx = p.face * weight * (pull ? -Math.min(480, gap * 3) : 520 - gap);
    n.vy = -(pull ? 80 : 165) * weight;
    n.onGround = false;
    strainFighter(n, pull ? 10 : 24);
  }
  for (const o of [...world.dogs, ...world.bats, ...world.boulders])
    if (felt(o)) {
      o.vx = p.face * (pull ? -330 : 430);
      o.vy = -120;
      moved++;
    }
  if (!pull)
    for (const b of world.bullets)
      if (!b.laser && !b.deflected && felt(b)) {
        Object.assign(b, { deflected: true, vx: p.face * 540, vy: -20, life: Math.max(b.life, 1.2) });
        moved++;
      }
  if (moved) award(pull ? 'PULLED IN' : 'PUSHED AWAY', 25 * moved);
}
// Double tap an arrow: gone in smoke, and there. Any way, through ledges but never a wall.
const TWICE = 0.27;
export function tapUpright(way) {
  if (p.who !== 'psion' || p.rope) return;
  const key = way < 0 ? 'upTapAt' : 'downTapAt',
    twice = p[key] >= 0 && game.sceneTime - p[key] < TWICE;
  p[key] = twice ? -1 : game.sceneTime;
  if (twice && blink((keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0), way)) game.jumpRequest = false;
}
export function blink(across, rise = 0) {
  if (p.dead || p.blinkCD > 0 || p.staggerT > 0 || p.batCarrier || (rise < 0 && p.blinkedUp)) return false;
  const size = Math.hypot(across, rise),
    dx = across / size,
    dy = rise / size,
    f = world.playfield;
  let to = null;
  for (let d = 6; d <= BLINK; d += 6) {
    const x = p.x + dx * d,
      y = p.y + dy * d;
    if (x < f.x + 14 || x > f.x + f.width - 14 || y < 14 || y > f.height - 14) break;
    const body = [[-8, -9], [8, -9], [-8, 8], [8, 8], [0, 0]]; // prettier-ignore
    if (body.some(([ox, oy]) => pointInSolid(x + ox, y + oy, 1))) break;
    if (!world.mines.some((m) => m.active && Math.hypot(m.x - x, m.y - y) < 32)) to = { x, y, d };
  }
  if (!to || to.d < 36) return false;
  smoke(p.x, p.y);
  p.x = to.x;
  p.y = to.y;
  smoke(p.x, p.y);
  p.blinkCD = BLINK_REST;
  p.transformGrace = Math.max(p.transformGrace, 0.16);
  if (across) {
    p.face = across;
    p.vx = across * Math.max(rise ? 90 : 170, p.vx * across);
  }
  p.vy = rise < 0 ? Math.min(p.vy, -70) : rise > 0 ? Math.max(p.vy, 60) : Math.min(p.vy, 0);
  if (rise) {
    p.onGround = false;
    p.groundObject = null;
    p.coyote = 0;
    p.jumpActive = false;
    p.fallApexY = p.y;
    if (rise < 0) p.blinkedUp = true; // once, until his feet have been somewhere
  }
  p.rope = null;
  p.lastDashDir = 0;
  return true;
}
export function smoke(x, y) {
  burst(x, y, '#1d1824', 16, 95);
  burst(x, y - 4, '#5b1f33', 9, 60);
}

// ---------------------------------------------------------------- each tick
export function updateHero(dt) {
  updateSplashes(dt);
  wearBorrowed();
  if (world.ripples) for (const q of world.ripples) q.t += dt;
  if (world.ripples) world.ripples = world.ripples.filter((q) => q.t < 0.45);
  p.forceCD = Math.max(0, p.forceCD - dt);
  p.forceT = Math.max(0, p.forceT - dt);
  p.blinkCD = Math.max(0, p.blinkCD - dt);
  if (p.who === 'gunslinger') updateGun(dt);
  if (p.who === 'sickle') updateChain(dt);
  if (p.who === 'elf' && (p.rope || p.staggerT > 0 || p.batCarrier)) p.sneaking = false;
  if (p.sneaking) {
    if (!keys.has('KeyA')) p.sneaking = false;
  }
  const inGrass =
    (p.who === 'elf' || p.who === 'shadow') &&
    world.covers.some((q) => p.x > q.x && p.x < q.x + q.w && p.y > q.y && p.y < q.y + q.h);
  // Grass that has just moved is not much to hide in.
  p.stirred =
    p.move || p.hand || p.weaponHold || p.dashActive > 0 || p.staggerT > 0 ? 0.8 : Math.max(0, (p.stirred || 0) - dt);
  if (p.weaponHold && !p.move) p.stirred = 0; // drawing a bow makes no noise
  if (p.shotAt === game.tickNo) p.stirred = 0.8;
  const was = p.covered;
  p.covered = inGrass && !(p.stirred > 0);
  if (p.covered && !was) for (const n of world.ninjas) n.alertT = Math.min(n.alertT, 0.5);
  if (p.onGround) p.hovered = 0;
  if (p.onGround) p.hovering = false;
  if (p.who === 'psion') updateMind(dt);
  if (p.who === 'druid') updateDruid(dt);
  updateFlung(dt);
  updateKit();
  if (!keepsWeapon() || !p.move) return;
  // What the ninja would throw a sword at.
  const runner = world.courier,
    button = world.pressurePuzzle?.button;
  if (runner?.alive && slashHits({ x: runner.x, y: runner.y, r: 11, alive: true })) hitCourier({ vx: p.face * 300 });
  if (button && slashHits({ x: button.x, y: button.y, r: 12, alive: true })) world.pressurePuzzle.forced = true;
}
