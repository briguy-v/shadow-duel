import { pointInSolid } from './collision.js';
import { makeNoise, strainFighter, woundFighter } from './duel.js';
import { burst, shake } from './effects.js';
import { GUNS, freshGun, sendBullets } from './guns.js';
import { dropString, peekKit, takeStep } from './kits.js';
import { isSliding } from './movement.js';
import { PLAYER_MOVES, phaseOf } from './moves.js';
import { aimWeapon, cancelAltWeapon } from './ranged.js';
import { rand } from './rng.js';
import { lineOpenForRope } from './rope.js';
import { specialUse } from './specials.js';
import { game, keys, p, unseen, world } from './state.js';
import { award, awardKill } from './style.js';
import { armed, moveTime, slashHits, startSwordStrike } from './sword.js';
import { hitCourier } from './thrown-sword.js';

// The keys, for everyone who is not the ninja. A gunshot and a chain are moves like any
// sword cut (moves.js), so whatever a blade can hit, break or open, they can too.
const FAN_AFTER = 0.3;
// The cowboy, the scythe and the elf never let go of what they carry.
export const keepsWeapon = (who = p.who) => who === 'gunslinger' || who === 'sickle' || who === 'elf';
const frenzy = () => p.specials.dual.active > 0; // what a pair of swords is worth to them

// ---------------------------------------------------------------- cowboy
export const gun = () => (p.gun ??= freshGun());
export function triggerDown() {
  gun().held = game.sceneTime;
  if (gun().kind === 'revolver') return kitKey('S');
  dropString();
  shoot(GUNS[gun().kind].wild || 0);
}
// Off the floor, or out of a crate. He keeps it until it is empty.
export function takeGun(kind) {
  if (p.who !== 'gunslinger') return false;
  p.gun = freshGun(kind);
  p.kitQueue = null;
  award(GUNS[kind].name, 0);
  return true;
}
export const triggerUp = () => (gun().held = -1);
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
  if (!frenzy()) g.rounds--;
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
    p.gun = { ...freshGun(), held: g.held };
    return;
  }
  if (g.burst > 0 && (g.wait = (g.wait || 0) - dt) <= 0) {
    g.wait = 0.02;
    if (shoot(0.1)) g.burst--;
    else if (g.rounds <= 0) g.burst = 0;
  } else if (g.held >= 0 && spec.auto) shoot(spec.wild);
  else if (g.held >= 0 && g.kind === 'revolver' && game.sceneTime - g.held > FAN_AFTER) shoot(0.22);
}

// ---------------------------------------------------------------- strings (kits.js)
const STAB_REST = 1.4;
const EARLY = 0.24; // a key tapped this soon before he is free still counts
const busy = () => p.move && !(phaseOf(p.move, moveTime()).name === 'recover' && phaseOf(p.move, moveTime()).k > 0.2);
export function kitKey(token) {
  p.kitQueue = busy() ? { token, at: game.sceneTime } : null;
  if (!p.kitQueue) playKit(token);
}
function playKit(token) {
  const next = peekKit(token);
  if (!next) return false;
  if (p.weaponHold) cancelAltWeapon();
  if (next.does === 'dagger' && !(game.sceneTime >= p.stabAt)) return false; // he has only the one knife hand
  const { does } = next,
    shots = PLAYER_MOVES[does]?.shot || does === 'fanfire';
  // Whatever is under way has clearly followed through, so the next may begin.
  if (p.move) p.slashCD = 0;
  if (does === 'fanfire') {
    if (!shoot(0.06)) return false;
    gun().burst = 2;
  } else if (shots ? !shoot(0, does) : !startSwordStrike(does)) return false;
  if (does === 'dagger') p.stabAt = game.sceneTime + STAB_REST;
  takeStep(next, p.slashDuration);
  return true;
}
function updateKit() {
  const q = p.kitQueue;
  if (!q || busy()) return;
  p.kitQueue = null;
  if (game.sceneTime - q.at <= EARLY + 0.2) playKit(q.token);
}

// ---------------------------------------------------------------- elf
// Out of sight for as long as E is held, until he jumps, shoots or strikes.
function sneak() {
  if (p.dead || !p.onGround || p.rope || p.staggerT > 0 || p.move) return;
  p.sneaking = true;
  p.dashActive = p.dashStartup = 0;
  for (const n of world.ninjas) n.alertT = 0;
  burst(p.x, p.y + 6, '#5f8f62', 9, 60);
}
// An arrow let go. Quick ones are steps of a string; a long draw is only ever itself.
export function elfShot(loose, dir, charge) {
  const next = charge > 0.6 ? null : peekKit('S');
  if (!next) dropString();
  else takeStep(next, 0.28);
  loose(0);
  if (next?.does !== 'backshot') return;
  // Away from them and up, still shooting.
  p.vx = -(Math.sign(dir.x) || p.face) * 230;
  p.vy = Math.min(p.vy, -225);
  p.onGround = false;
  p.coyote = 0;
  p.transformGrace = Math.max(p.transformGrace, 0.12);
}
// Hold jump on the way down and his cloak opens: a slow fall, and a long way to go in it. The
// wind that comes up through some rooms lifts it. Shooting folds it for a moment.
const SINK = 58;
export function glide(dt) {
  const holding =
    p.who === 'elf' && game.jumpHeld && !p.onGround && !p.rope && !p.wallGrip && !p.weaponHold && !p.move && !unseen();
  if (p.bowCooldown > 0 || !holding || p.staggerT > 0) p.glideRest = 0.16;
  p.glideRest = Math.max(0, (p.glideRest || 0) - dt);
  const wind = world.drafts.some((d) => p.x > d.x && p.x < d.x + d.w && p.y > d.y && p.y < d.y + d.h);
  p.gliding = holding && !(p.glideRest > 0) && (p.vy > 0 || wind);
  if (!p.gliding) return;
  p.jumpActive = false;
  p.fallApexY = p.y;
  if (wind) p.vy = Math.max(-215, p.vy - 1500 * dt);
  else if (p.vy > SINK) p.vy = Math.max(SINK, p.vy - 2600 * dt);
}

// ---------------------------------------------------------------- chain and scythe
// S let go: aimed, wound up, or the next step of a string.
export function chainUp(full) {
  const down = keys.has('ArrowDown'),
    up = keys.has('ArrowUp') || (game.sceneTime - p.swordHoldAt < 0.15 && p.swordAim?.up),
    tapped = p.dirTapAt >= 0 && Math.abs(p.swordHoldAt - p.dirTapAt) <= 0.07;
  const aimed = full ? 'farfling' : isSliding() || down ? 'circle' : up || tapped ? 'fling' : null;
  if (!aimed) return kitKey('S');
  if (busy()) return;
  dropString();
  if (p.move) p.slashCD = 0;
  startSwordStrike(aimed);
}
// Every stroke that follows another adds to the speed of the chain: longer, faster, harder.
// It leaves again as soon as he stops.
export function gatherSpeed(move) {
  p.whirl = Math.min(1, p.whirl + (move.hook ? 0.12 : 0.24));
  // A cast takes him with it, most of all with no ground to hold on to.
  if (move.shape === 'cast' && !move.hook) {
    const pull = (p.onGround ? 40 : 130) * (0.6 + p.whirl);
    p.vx += Math.cos(p.castAngle) * p.face * pull;
    if (!p.onGround && p.castAngle < -0.3) p.vy = Math.min(p.vy, -150 * -Math.sin(p.castAngle) * (0.6 + p.whirl));
  }
}
function updateChain(dt) {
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
  const side = Math.sign(p.x - n.x) || -p.face,
    weight = n.undying ? 0.25 : n.armored || n.boss ? 0.6 : 1;
  n.alertT = Math.max(n.alertT, 3);
  if (!n.undying) loosen(n, 0.75);
  n.vx = side * weight * Math.min(430, Math.abs(p.x - n.x) * 3.1);
  n.vy = -95 * weight;
  n.onGround = false;
  strainFighter(n, 12);
  award('REELED IN', 40);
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
// Who jumps higher, hangs longer, goes further through the air, and lands from higher up.
export const HOPS = {
  psion: { jump: 1.17, float: 0.8, drop: 1.5 },
  elf: { jump: 1.1, reach: 1.22, drop: 1.25 },
};
export const ripple = (x, y, face, pull, color = '#ff5a68') =>
  (world.ripples ??= []).push({ x, y, face, pull, color, t: 0 });
// The blade's plain cuts, spun, and what follows a push or a pull. Keeps the string going.
export function mindStep(wanted, onBeat) {
  const next = peekKit('S');
  if (!onBeat && next && next.does !== 'blade' && !p.grasp) wanted = next.does;
  if (next) takeStep(next, 0.3);
  return SPINS[wanted] || wanted;
}
const LIFT_AFTER = 0.22;
// E: hit with the gun, sneak, change stance, or the psychic's mind. A tap pushes; held, it takes hold of someone.
export function mindDown() {
  if (p.who === 'gunslinger') return p.swordLost || p.weaponMode !== 'katana' ? undefined : kitKey('D'); // the butt of the gun
  if (p.who === 'elf') return sneak();
  if (p.who !== 'psion') return specialUse('dual');
  if (p.grasp) return hurl(keys.has('ArrowDown'));
  if (keys.has('ArrowDown')) return think('P');
  p.forceAt = game.sceneTime;
}
export function mindUp() {
  if (p.who === 'elf') p.sneaking = false;
  if (!(p.forceAt >= 0)) return;
  p.forceAt = -1;
  think('E');
}
function think(token) {
  const next = peekKit(token);
  if (!next || p.dead || p.forceCD > 0 || p.staggerT > 0 || unseen()) return;
  if (next.does === 'pull' || next.does === 'push') force(next.does === 'pull');
  else if (next.does === 'slam') slam();
  else repulse(next.does === 'nova');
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
  if (world.ripples) for (const q of world.ripples) q.t += dt;
  if (world.ripples) world.ripples = world.ripples.filter((q) => q.t < 0.45);
  p.forceCD = Math.max(0, p.forceCD - dt);
  p.forceT = Math.max(0, p.forceT - dt);
  p.blinkCD = Math.max(0, p.blinkCD - dt);
  if (p.who === 'gunslinger') updateGun(dt);
  if (p.who === 'sickle') updateChain(dt);
  if (p.who === 'elf' && (p.rope || p.staggerT > 0 || p.batCarrier)) p.sneaking = false;
  if (p.sneaking) {
    // Not under their noses.
    const nose = world.ninjas.find(
      (n) =>
        n.alive && !(n.stun > 0) && (p.x - n.x) * n.face > 0 && Math.abs(p.x - n.x) < 44 && Math.abs(p.y - n.y) < 26,
    );
    p.noticed = nose ? (p.noticed || 0) + dt : 0;
    if (p.noticed > 0.35) {
      p.sneaking = false;
      nose.alertT = 4;
      nose.suspicion = 1;
      award('NOTICED', 0);
    }
  }
  if (p.who === 'psion') {
    updateMind(dt);
    updateFlung(dt);
  }
  updateKit();
  if (!keepsWeapon() || !p.move) return;
  // What the ninja would throw a sword at.
  const runner = world.courier,
    button = world.pressurePuzzle?.button;
  if (runner?.alive && slashHits({ x: runner.x, y: runner.y, r: 11, alive: true })) hitCourier({ vx: p.face * 300 });
  if (button && slashHits({ x: button.x, y: button.y, r: 12, alive: true })) world.pressurePuzzle.forced = true;
}
