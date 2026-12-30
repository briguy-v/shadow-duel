import { makePlayer } from './actors.js';
import { prepareBoss, survives } from './boss.js';
import { pointInSolid, rebuildGrid } from './collision.js';
import { settleContraptions } from './contraptions.js';
import { cameraGoal } from './draw-shapes.js';
import { updateLock } from './duel.js';
import { burst } from './effects.js';
import { ENDLESS, NIGHT, finishEndless, makeEndless, metres, updateEndless } from './endless.js';
import { updateHero } from './heroes.js';
import { closeOverlay, renderHUD, showOverlay } from './hud.js';
import { LAB, ROOMS } from './levels/index.js';
import { updateMovers, updatePlayer } from './movement.js';
import { updateObjects } from './objects.js';
import { updatePortals } from './portals.js';
import { initDeathRagdoll } from './ragdoll.js';
import { bowDrawDown, collectBow, renderWeaponButtons } from './ranged.js';
import { beginRecording, endRecording, sampleShadow, shelf, stepReplay } from './replays.js';
import { updateRhythm } from './rhythm.js';
import { seedDice } from './rng.js';
import { MAIN, bookOf, bookStart, clearRoom, enterRoom, tickRun } from './run.js';
import { livesNow } from './settings.js';
import { SLOWED, absorbShieldHit } from './specials.js';
import { SPEEDRUN } from './speedrun.js';
import { game, jumpKeys, keys, p, setPlayer, setWorld, world } from './state.js';
import { award, freshStyle, gradeRoom, updateStyle } from './style.js';

export function fresh(i, resetDeaths = false, seed = SPEEDRUN.seedFor(i) ?? Math.floor(Math.random() * 2 ** 31)) {
  if (!game.replaying) endRecording('restart');
  seedDice(seed);
  const endless = i === ENDLESS || i === NIGHT;
  game.levelIndex = endless ? i : (i + ROOMS.length) % ROOMS.length;
  setWorld(endless ? makeEndless(i === NIGHT) : structuredClone(ROOMS[game.levelIndex]));
  // Some rooms are made for one fighter, and are played as them.
  game.playing = (!game.replaying && world.who) || game.who;
  setPlayer(makePlayer(world.spawn));
  game.lives = game.maxLives = endless || world.sandbox ? 1 : game.replaying ? game.replayLives : livesNow();
  game.sceneTime = game.worldTime = 0;
  game.tickNo = 0;
  game.time = world.initialTime || 105;
  game.bank = 0;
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
    requiredNinjaKeys: world.mission.kind === 'courier' ? 1 : world.ninjas.filter((n) => n.requiredKey).length,
    style: freshStyle(),
    alert: { x: world.spawn.x, y: world.spawn.y, ttl: 0, source: null },
  });
  world.style.foes = world.ninjas.filter((n) => !n.undying).length;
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
  if (p.who === 'elf') Object.assign(p, { rangedMode: 'bow', weaponMode: 'bow' });
  else if (world.startingWeapon === 'bow' && p.who !== 'gunslinger') {
    p.swordsHeld = 0;
    p.swordLost = true;
    p.swordHeld = false;
    collectBow();
    // Respect an S key already physically held at the exact level transition.
    if (keys.has('KeyS')) bowDrawDown();
  }
  // Some rooms are for hands only. Nobody dies of one mistake in those either.
  if (world.startingWeapon === 'fists' || p.who === 'boxer') {
    Object.assign(p, { swordsHeld: 0, swordLost: true, swordHeld: false, dualEquipped: false });
    world.bare = { grit: 3, maxGrit: 3 };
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
  if (survives(reason)) return;
  // Only the current dead state suppresses repeat hits; previous runs must not block new deaths.
  if (!force && p.shield > 0) {
    p.shield--;
    p.inv = 1.0;
    burst(p.x, p.y, '#a2d8d2', 12, 110);
    return;
  }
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
  initDeathRagdoll(p);
  // Another life: he gets up where he last stood, and the room is as he left it.
  if (game.lives > 1 && reason !== 'timer' && reason !== 'escort lost') {
    p.reviving = true;
    p.deadT = 0.95;
    renderHUD();
    return;
  }
  game.lives = 0;
  if (!game.replaying) {
    game.deaths++;
    finishEndless();
    endRecording('death', { reason, metres: world.endless ? metres(world.endless.far) : undefined });
  }
  renderHUD();
}
const KEPT = ['specials', 'gun', 'gatesOwned', 'chainOwned', 'doubleJump', 'swordsHeld', 'swordLost', 'rangedMode', 'weaponMode', 'keysFound', 'stageKeys', 'safe']; // prettier-ignore
function revive() {
  const at = p.safe || world.spawn,
    kept = Object.fromEntries(KEPT.filter((key) => key in p).map((key) => [key, p[key]]));
  for (const key of ['ragdoll', 'reviving', 'strip', 'beat', 'grasp', 'chain', 'hand', 'move', 'vaultShot'])
    delete p[key];
  for (const n of world.ninjas) n.held = false;
  Object.assign(p, makePlayer(at), kept, { dualEquipped: false, inv: 2, transformGrace: 0.4 });
  p.specials.dual.active = 0;
  p.gun &&= { ...p.gun, held: -1, burst: 0 };
  if (p.swordsHeld > 1) p.swordsHeld = 1;
  if (p.who === 'elf' && !p.swordLost) Object.assign(p, { rangedMode: 'bow', weaponMode: 'bow' });
  game.lives--;
  game.time = Math.max(game.time, 20);
  game.jumpHeld = jumpKeys();
  for (const fight of [world.bare, world.boss, world.duel]) if (fight?.maxGrit) fight.grit = fight.maxGrit;
  burst(p.x, p.y, '#e0566a', 18, 120);
  award(game.lives > 1 ? `${game.lives} LIVES LEFT` : 'LAST LIFE', 0);
  renderHUD();
}
// Somewhere he was standing safely, for when he has to start from it again.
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
  const finished = clearRoom(points);
  game.banner = { grade: world.style.grade, points, note: finished, t: finished ? 4 : 2 };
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
  if (!updateLock(dt)) updatePlayer(dt);
  if (p.reviving && p.deadT <= 0) revive();
  noteFooting();
  if (!p.dead) updateHero(dt);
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
  for (const particle of game.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 440 * dt;
    particle.life -= dt;
  }
  game.particles = game.particles.filter((a) => a.life > 0);
}
