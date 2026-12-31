import { stepParticles } from '../../engine/render/index.js';
import { LAB, ROOMS } from '../../levels/index.js';
import { cameraGoal } from '../draw/draw-shapes.js';
import { burst, shake } from '../draw/effects.js';
import { ragdollFor } from '../draw/ragdoll.js';
import { updateLock } from '../fight/duel.js';
import { updateHero } from '../fight/heroes.js';
import { thrownOff, updateMounts } from '../fight/mounts.js';
import { bowDrawDown, collectBow, renderWeaponButtons } from '../fight/ranged.js';
import { updateRhythm } from '../fight/rhythm.js';
import { SLOWED, absorbShieldHit } from '../fight/specials.js';
import { updateSplashes } from '../fight/splash.js';
import { SHOWN, freshStyle, gradeRoom, scoreRoom, setStyleGoal, updateStyle } from '../fight/style.js';
import { standStill } from '../fight/thrall.js';
import { prepareBoss } from '../foes/boss.js';
import { pointInSolid, rebuildGrid } from '../room/collision.js';
import { settleContraptions } from '../room/contraptions.js';
import { ENDLESS, NIGHT, finishEndless, makeEndless, metres, updateEndless } from '../room/endless.js';
import { updateMovers, updatePlayer } from '../room/movement.js';
import { updateObjects } from '../room/objects.js';
import { updatePortals } from '../room/portals.js';
import { placeMachine, setQuest } from '../room/quest.js';
import { closeOverlay, renderHUD, showOverlay } from '../ui/hud.js';
import { makePlayer } from './actors.js';
import { has, inkOf } from './fighters.js';
import { beginRecording, endRecording, sampleShadow, shelf, stepReplay } from './replays.js';
import { seedDice } from './rng.js';
import { MAIN, bookOf, bookStart, clearRoom, enterRoom, tickRun } from './run.js';
import { livesNow } from './settings.js';
import { SPEEDRUN } from './speedrun.js';
import { game, jumpKeys, keys, p, setPlayer, setWorld, world } from './state.js';

export function fresh(i, resetDeaths = false, seed = SPEEDRUN.seedFor(i) ?? Math.floor(Math.random() * 2 ** 31)) {
  if (!game.replaying) endRecording('restart');
  seedDice(seed);
  const endless = i === ENDLESS || i === NIGHT;
  game.levelIndex = endless ? i : (i + ROOMS.length) % ROOMS.length;
  setWorld(endless ? makeEndless(i === NIGHT) : structuredClone(ROOMS[game.levelIndex]));
  // Some rooms are made for one fighter, and are played as them.
  game.playing = (!game.replaying && world.who) || game.who;
  setPlayer(makePlayer(world.spawn));
  game.lives =
    game.maxLives =
    game.baseLives =
      endless || world.sandbox ? 1 : game.replaying ? game.replayLives : livesNow();
  game.sceneTime = game.worldTime = 0;
  game.tickNo = 0;
  // There is more to do in a room than there used to be.
  world.initialTime = Math.round((world.initialTime || 105) * (world.sandbox || endless ? 1 : 1.3));
  game.time = world.initialTime;
  game.bank = 0;
  game.notice = null;
  game.transition = 0;
  game.particles = [];
  game.state = 'playing';
  // Do not erase physically held inputs on restart or level selection.
  if (game.stickUp) keys.delete('ArrowUp'); // the stick will say so again
  game.stickUp = false;
  game.jumpHeld = jumpKeys();
  game.jumpRequest = game.jumpHeld;
  const startX = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
  if (startX) {
    p.face = startX;
    p.vx = startX * 56;
  } // Held input on level start is effective immediately.
  if (resetDeaths) {
    game.deaths = 0;
    game.lastDeath = null;
  }
  setQuest();
  Object.assign(world, {
    bullets: [],
    playerArrows: [],
    missiles: [],
    bossBolts: [],
    thrownSwords: [],
    ninjaKeyDrops: [],
    portals: [null, null],
    nextGate: 0,
    beam: null,
    bodies: [],
    noises: [],
    strikes: [], // recent openings and defences: what masters learn from
    defences: [],
    unlocked: false,
    mainGoldCollected: false,
    courierCaptured: false,
    ninjaKeysCollected: 0,
    requiredNinjaKeys: (world.mission.kind === 'courier') + world.ninjas.filter((n) => n.requiredKey).length,
    style: freshStyle(),
    alert: { x: world.spawn.x, y: world.spawn.y, ttl: 0, source: null },
  });
  world.style.foes = world.ninjas.filter((n) => !n.undying).length;
  setStyleGoal();
  enterRoom();
  Object.assign(game, { hitStop: 0, slowT: 0, shake: 0, lock: null, nextLock: 0, marks: [] });
  const eye = cameraGoal();
  game.cameraX = eye.x;
  game.cameraY = eye.y;
  settleContraptions();
  prepareBoss();
  for (const m of world.movers) {
    m.refPoly = m.poly.map((v) => ({ ...v }));
    m.offset = { x: 0, y: 0 };
  }
  rebuildGrid();
  placeMachine();
  // Curved ground does not sit on whole tiles: anyone sunk into it is stood on top of it.
  for (const n of world.ninjas) for (let k = 0; k < 40 && pointInSolid(n.x, n.y + 5, 6); k++) n.y -= 2;
  // Spawn-facing is terrain-aware: ninjas and samurai should face down an
  // available lane rather than staring at a nearby wall. Their patrol uses
  // that same direction so they begin threatening the player naturally.
  for (const n of world.ninjas) {
    const toward = Math.sign(p.x - n.x) || n.face || 1;
    const blocked = (d) => pointInSolid(n.x + d * 25, n.y - 7, 6);
    const openFacing = !blocked(toward) ? toward : !blocked(-toward) ? -toward : toward;
    n.face = openFacing;
    n.patrolDir = openFacing;
  }
  // Settle floor spawns exactly on their platforms. Starting in the air would
  // otherwise trigger a landing that interrupts the first sword slash.
  let floor = null,
    closest = Infinity;
  for (const surface of world.solids) {
    const bounds = surface.bounds;
    if (p.x < bounds.minX + 2 || p.x > bounds.maxX - 2) continue;
    const delta = bounds.minY - p.y;
    if (delta > 8 && delta < 35 && delta < closest) {
      closest = delta;
      floor = surface;
    }
  }
  if (floor) {
    p.y = floor.bounds.minY - p.r - 0.02;
    p.onGround = true;
    p.groundObject = floor;
    p.coyote = 0.11;
    p.fallApexY = p.y;
  }
  // Authored bow trials begin with the bow, rather than forcing a pointless
  // throw-then-pickup step. No free katana is granted if it is discarded.
  if (has('bow')) Object.assign(p, { rangedMode: 'bow', weaponMode: 'bow' });
  else if (world.startingWeapon === 'bow' && world.sandbox) {
    p.swordsHeld = 0;
    p.swordLost = true;
    p.swordHeld = false;
    collectBow();
    // Respect an S key already physically held at the exact level transition.
    if (keys.has('KeyS')) bowDrawDown();
  }
  // Some rooms are for hands only. Nobody dies of one mistake in those either.
  if (world.startingWeapon === 'fists' || has('fists')) {
    Object.assign(p, { swordsHeld: 0, swordLost: true, swordHeld: false, dualEquipped: false });
    world.bare = true;
    extraHearts(2); // nobody dies of one mistake with his bare hands
  }
  SPEEDRUN.begin();
  SPEEDRUN.refresh();
  renderHUD();
  renderWeaponButtons();
  closeOverlay();
  beginRecording(seed);
}

export function die(reason = 'hazard', force = false) {
  const captureTimeout =
    force && (reason === 'bat held too long' || reason === 'dog held too long' || reason === 'escort lost');
  if (
    game.state !== 'playing' ||
    p.dead ||
    game.transition > 0 ||
    (!captureTimeout && (p.spawnGrace > 0 || p.transformGrace > 0 || p.inv > 0))
  )
    return;
  if (!force && absorbShieldHit(reason)) return;
  // Only the current dead state suppresses repeat hits; previous runs must not block new deaths.
  if (!force && p.shield > 0) {
    p.shield--;
    p.inv = 1.0;
    burst(p.x, p.y, '#a2d8d2', 12, 110);
    return;
  }
  if (game.lives > 1 && !LAST.has(reason)) return loseHeart(reason);
  game.lastDeath = {
    reason,
    level: game.levelIndex + 1,
    x: p.x,
    y: p.y,
    vx: p.vx,
    vy: p.vy,
    fallDistance: p.y - p.fallApexY,
    time: game.sceneTime,
  };
  game.lock = null;
  p.dead = true;
  p.deadT = 1.0;
  if (p.batCarrier) {
    p.batCarrier.carrying = false;
    p.batCarrier = null;
  }
  p.rope = null;
  p.heldDog = null;
  ragdollFor(p, DIES[reason] || (/arrow|star|bullet|laser/.test(reason) ? 'arrow' : /mine|rocket|missile|bolt/.test(reason) ? 'blast' : reason === 'impact' ? 'fall' : 'spun'), -p.face); // prettier-ignore
  (world.splashes ??= []).push({ x: p.x, y: p.y - 4, r: 58, ink: inkOf(p.who), spikes: 7, t: 0, turn: 0 });
  game.lives = 0;
  if (!game.replaying) {
    game.deaths++;
    finishEndless();
    endRecording('death', { reason, metres: world.endless ? metres(world.endless.far) : undefined });
  }
  renderHUD();
}
const DIES = { crusher: 'slit', mine: 'blast', timer: 'mind', 'escort lost': 'slit' };
// Nothing takes a second try after these.
const LAST = new Set(['timer', 'escort lost']);
// One of several: it knocks him about, and he fights on from where he is.
function loseHeart(reason) {
  if (p.mount && reason !== 'impact') return thrownOff();
  game.lives--;
  const near = [...world.ninjas, ...world.dogs, ...world.bats, world.dragon?.head, world.abbot, world.king]
      .filter((o) => o?.alive !== false && o && !o.friend && Math.hypot(o.x - p.x, o.y - p.y) < 120)
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0],
    side = near ? Math.sign(p.x - near.x) || -p.face : -p.face;
  if (p.batCarrier) {
    Object.assign(p.batCarrier, { carrying: false, grabCooldown: 2.5, grabAge: 0 });
    p.batCarrier = null;
  }
  if (p.heldDog) {
    Object.assign(p.heldDog, { latched: false, latchT: 0, dazed: 1.4 });
    p.heldDog = null;
  }
  if (p.grasp) p.grasp.n.held = false;
  if (p.hand?.target) p.hand.target.held = false;
  p.grasp = p.hand = null;
  if (reason === 'out of bounds') Object.assign(p, p.safe || world.spawn);
  else p.vx = side * 220;
  p.vy = reason === 'mine' ? -350 : reason === 'impact' ? -130 : -185;
  p.onGround = false;
  p.fallApexY = p.y;
  p.vitality = 100;
  p.staggerT = 0.24;
  p.inv = 1.5;
  p.hurtT = 1;
  burst(p.x, p.y - 6, '#e0566a', 16, 140);
  shake(6);
  game.hitStop = Math.max(game.hitStop, 0.07);
  renderHUD();
}
// At least this many more than a room starts with, for the length of a long fight.
export function extraHearts(more) {
  game.lives = Math.max(game.lives, game.baseLives + more);
  game.maxLives = Math.max(game.maxLives, game.lives);
}
// Somewhere he was standing safely, for when he falls out of the world.
function noteFooting() {
  const g = p.groundObject;
  if (!p.onGround || p.dead || p.staggerT > 0 || !g || g.delta || g.life !== undefined || p.groundNormal.y > -0.9)
    return;
  if (game.tickNo % 12) return;
  const far = (o, d) => Math.hypot(o.x - p.x, o.y - p.y) > d,
    clear =
      world.mines.every((m) => !m.active || far(m, 60)) &&
      world.ninjas.every((n) => !n.alive || n.undying === false || far(n, 90)) &&
      [...world.saws, ...world.bladeRunners, ...world.thwumps].every((o) => far(o, 90));
  if (clear) p.safe = { x: p.x, y: p.y };
}

// Death restarts the entire current level; switches, crates, timer and foes all reset.

export function markClear() {
  if (game.transition > 0) return;
  const points = gradeRoom();
  game.transition = 0.35; // straight on: the grade is shown over the start of the next room
  if (game.replaying) return;
  endRecording('clear', { grade: world.style.grade });
  // For a while afterwards the room just finished can be watched.
  game.offer = shelf[0]?.level === game.levelIndex ? { id: shelf[0].id, t: 10 } : null;
  const score = scoreRoom(points),
    finished = clearRoom(score);
  game.banner = { grade: world.style.grade, score, note: finished, t: SHOWN };
  game.highs[game.levelIndex] = 1;
  try {
    localStorage.setItem('shadowduelthrowprogress', JSON.stringify(game.highs));
  } catch (e) {}
  renderHUD();
}

export function tick(dt) {
  if (game.state === 'playing') {
    if (game.replaying) {
      if (stepReplay()) {
        game.state = 'paused';
        showOverlay('replayOver');
        return;
      }
    } else sampleShadow();
    game.tickNo++;
  }
  if (game.banner && (game.banner.t -= dt) <= 0) game.banner = null;
  if (game.notice && (game.notice.t -= dt) <= 0) game.notice = null;
  if (game.offer && game.state === 'playing' && !game.replaying && (game.offer.t -= dt) <= 0) game.offer = null;
  if (game.state === 'playing' && !game.lock) updateRhythm(dt);
  if (game.state === 'playing') tickRun(dt);
  if (game.hitStop > 0) {
    game.hitStop = Math.max(0, game.hitStop - dt);
    return;
  }
  if (game.state !== 'playing') return;
  game.sceneTime += dt;
  if (world.alert) world.alert.ttl = Math.max(0, world.alert.ttl - dt);
  if (game.transition > 0) {
    if (game.replaying) return;
    game.transition -= dt;
    if (game.transition <= 0) {
      if (game.levelIndex > LAB) {
        game.state = 'victory';
        showOverlay('customVictory');
      } else if (game.levelIndex >= MAIN - 1 && game.levelIndex + 1 === bookStart(bookOf(game.levelIndex) + 1)) {
        game.state = 'victory';
        showOverlay('victory');
      } else fresh(game.levelIndex + 1);
    }
    return;
  }
  // The slow-time box: the whole world but him runs at a third of its pace.
  const theirs = p.specials.slow.active > 0 && !p.dead ? dt * SLOWED : dt;
  game.worldTime += theirs;
  updateMovers(theirs);
  const wake = standStill();
  if (!updateLock(dt)) updatePlayer(dt);
  p.hurtT = Math.max(0, (p.hurtT || 0) - dt);
  noteFooting();
  if (!p.dead) updateHero(dt);
  else updateSplashes(dt);
  wake?.();
  if (!p.dead) updateMounts(dt);
  updatePortals(dt, theirs);
  updateObjects(theirs, dt);
  updateStyle(dt);
  updateEndless(theirs);
  if (!p.dead && !world.sandbox && !world.endless) {
    game.time -= theirs;
    if (game.time <= 0) {
      game.time = 0;
      die('timer');
      game.time = 35;
    }
  }
  for (const mark of game.marks) mark.life -= dt;
  game.marks = game.marks.filter((mark) => mark.life > 0);
  game.particles = stepParticles(game.particles, dt);
}
