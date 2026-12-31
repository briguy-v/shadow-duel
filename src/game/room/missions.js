import { makeAmbusher, makeNinja } from '../core/actors.js';
import { PHYS } from '../core/config.js';
import { has } from '../core/fighters.js';
import { clamp, distance, lerp } from '../core/math.js';
import { die } from '../core/session.js';
import { game, hidden, p, world } from '../core/state.js';
import { burst } from '../draw/effects.js';
import { keepsWeapon } from '../fight/heroes.js';
import { handHits, landCourier } from '../fight/karate.js';
import { collectBow, collectChain } from '../fight/ranged.js';
import { grantSpecial } from '../fight/specials.js';
import { award } from '../fight/style.js';
import { slashHits } from '../fight/sword.js';
import { playerAtUntouchedSpawn } from '../foes/senses.js';
import { pointInSolid, polygonInfo, rebuildGrid } from './collision.js';

export function openKeyGates() {
  let opened = false;
  world.solids = world.solids.filter((s) => {
    if (s.gateStage && p.stageKeys.includes(s.gateStage)) {
      const b = s.bounds || polygonInfo(s.poly);
      burst(b.center.x, b.center.y, '#f0c84e', 16, 75);
      opened = true;
      return false;
    }
    return true;
  });
  if (opened) {
    rebuildGrid();
    for (const n of world.ninjas) {
      n.path = [];
      n.pathT = 0;
    }
  }
}

export function updatePressurePuzzle(dt) {
  const puzzle = world.pressurePuzzle;
  if (!puzzle || puzzle.opened) return;
  const button = { x: puzzle.button.x, y: puzzle.button.y, r: 12, alive: true };
  if (handHits(button) || (keepsWeapon() && slashHits(button))) puzzle.forced = true;
  const blade = puzzle.pinnedSword;
  const pinned =
    puzzle.forced ||
    !!(
      blade &&
      world.thrownSwords.includes(blade) &&
      blade.grounded &&
      puzzle.pinned &&
      Math.hypot(blade.x - puzzle.button.x, blade.y - puzzle.button.y) < 20
    );
  puzzle.progress = clamp(puzzle.progress + (pinned ? dt / 0.5 : -dt * 0.4), 0, 1);
  if (puzzle.progress >= 1) {
    puzzle.opened = true;
    puzzle.pinned = false;
    world.solids = world.solids.filter((s) => !s.pressureDoor);
    burst(puzzle.button.x, puzzle.button.y, '#e3c755', 14, 75);
    rebuildGrid();
    return;
  }
  if (Math.abs((puzzle.geometryProgress ?? -1) - puzzle.progress) < 0.022) return;
  puzzle.geometryProgress = puzzle.progress;
  const solid = world.solids.find((s) => s.pressureDoor);
  if (solid) {
    const [tl, tr, br, bl] = puzzle.gateCorners;
    // Gate retracts upward into its lintel as the sword holds the switch.
    solid.poly = [
      { x: lerp(tl.x, bl.x, puzzle.progress), y: lerp(tl.y, bl.y, puzzle.progress) },
      { x: lerp(tr.x, br.x, puzzle.progress), y: lerp(tr.y, br.y, puzzle.progress) },
      { ...br },
      { ...bl },
    ];
    rebuildGrid();
  }
}

export function updateDojos(dt) {
  if (!world.dojos?.length || p.dead) return;
  for (const dojo of world.dojos) {
    dojo.cool = (dojo.cool || 0) - dt;
    if (dojo.cool > 0 || dojo.spawned >= dojo.maxSpawns) continue;
    if (distance(dojo, p) > 620 || hidden() || playerAtUntouchedSpawn()) continue;
    const active = world.ninjas.filter((n) => n.alive && n.dojoId === dojo.serial).length;
    if (active >= dojo.cap) {
      dojo.cool = 0.4;
      continue;
    }
    // Never conjure a ninja on top of the player or inside stone geometry.
    if (distance(dojo, p) < 130 || pointInSolid(dojo.x, dojo.y - 7, 8) || pointInSolid(dojo.x, dojo.y - 17, 8)) {
      dojo.cool = 1;
      continue;
    }
    const dir = Math.sign(p.x - dojo.x) || 1,
      serial = dojo.spawned++;
    world.ninjas.push(
      makeNinja(dojo.x, dojo.y, 'ninja', {
        face: dir,
        patrolDir: dir,
        jumpCD: 0.8,
        attackCD: 1.15,
        throwCD: 3.2,
        alertT: 1.2,
        dojoId: dojo.serial,
      }),
    );
    // A controllable base interval with a small, deterministic variation.
    dojo.cool = Math.max(1.8, dojo.rate * (0.82 + 0.26 * (0.5 + 0.5 * Math.sin(serial * 2.7 + dojo.serial))));
    burst(dojo.x, dojo.y - 8, '#c2c4cb', 7, 38);
  }
}

// Mandatory ninja keys are tied to the *authored* white/jet/archer fighters,
// not immortal samurai or dojo reinforcements. A fallen ninja drops a key.
// Keys are automatically recovered after a generous delay if terrain or a
// hazard would otherwise leave the level permanently impossible to finish.
export function releaseNinjaKey(n, autoCollect = false) {
  if (!n || !n.requiredKey || n.keyReleased || world.sandbox) return;
  // A clean defeat counts at once; nobody has to chase loose keys through the room after it.
  autoCollect = true;
  n.keyReleased = true;
  if (autoCollect) {
    world.ninjaKeysCollected = Math.min(world.requiredNinjaKeys, world.ninjaKeysCollected + 1);
    burst(
      clamp(n.x, world.playfield.x + 30, world.playfield.x + world.playfield.width - 30),
      clamp(n.y, 30, world.playfield.height - 30),
      '#d9ae42',
      9,
      58,
    );
    return;
  }
  world.ninjaKeyDrops.push({
    x: n.x,
    y: n.y - 12,
    vx: n.vx * 0.18,
    vy: -90,
    age: 0,
    landed: false,
    source: n,
  });
  burst(n.x, n.y - 12, '#e5bc53', 8, 60);
}

// A bare-handed hit shakes the key loose and leaves its owner alive without it.
export function knockKeyLoose(o, away) {
  const courier = o === world.courier;
  if (courier ? o.keyLost : !o.requiredKey || o.keyReleased || world.sandbox) return;
  if (courier) {
    o.keyLost = true;
    world.courierCaptured = true;
  } else o.keyReleased = true;
  world.ninjaKeyDrops.push({
    x: o.x,
    y: o.y - 14,
    vx: away * 65,
    vy: -150,
    age: 0,
    landed: false,
    knocked: true, // hangs in the air a moment before it can be caught
    courierKey: courier,
  });
  award('KEY SNATCHED', 60);
  burst(o.x, o.y - 14, '#e5bc53', 12, 95);
}
export function claimNinjaKeyDrop(drop) {
  if (!drop || drop.collected) return false;
  drop.collected = true;
  world.ninjaKeysCollected = Math.min(world.requiredNinjaKeys, world.ninjaKeysCollected + 1);
  burst(drop.x, drop.y, '#e5bc53', 7, 46);
  return true;
}

export function updateNinjaKeys(dt) {
  if (!world.ninjaKeyDrops?.length) return;
  const floor = world.playfield.y + world.playfield.height - 16;
  for (const drop of world.ninjaKeyDrops) {
    if (drop.collected) continue;
    drop.age += dt;
    if (!drop.landed) {
      if (pointInSolid(drop.x + drop.vx * dt, drop.y, 4)) drop.vx = 0; // slide down walls
      const nextX = drop.x + drop.vx * dt;
      const nextY = drop.y + drop.vy * dt;
      drop.vy += PHYS.gravityRelease * PHYS.gravityCoefficient * 0.35 * dt;
      if (nextY >= floor || pointInSolid(nextX, nextY + 7, 4)) {
        drop.landed = true;
        drop.vy = 0;
        drop.vx = 0;
      } else {
        drop.x = nextX;
        drop.y = nextY;
      }
    }
    // Eight seconds is a fail-safe for keys that bounce into hazards or pits.
    if (drop.knocked && drop.age < 0.35) continue;
    if (distance(p, drop) < p.r + 19 || (drop.age >= 8 && !drop.courierKey)) claimNinjaKeyDrop(drop);
  }
  world.ninjaKeyDrops = world.ninjaKeyDrops.filter((d) => !d.collected);
}

// A defeated archer drops a bow. Loose bows from authored levels/editor also use this pickup path.
export function dropBowPickup(n) {
  if (!n || n.bowDropped || !world.sandbox) return; // nobody here has a use for it
  n.bowDropped = true;
  world.bowPickups.push({ x: n.x, y: n.y - 12, vx: (n.vx || 0) * 0.16, vy: -105, collected: false, settled: false });
}

export function updateBowPickups(dt) {
  for (const bow of world.bowPickups || []) {
    if (bow.collected) continue;
    bow.pickupDelay = Math.max(0, (bow.pickupDelay || 0) - dt);
    if (!bow.settled) {
      const nx = bow.x + bow.vx * dt,
        ny = bow.y + bow.vy * dt;
      if (pointInSolid(nx, ny + 8, 3)) {
        bow.settled = true;
        bow.vx = 0;
        bow.vy = 0;
      } else {
        bow.x = nx;
        bow.y = ny;
        bow.vy = Math.min(480, bow.vy + PHYS.gravityRelease * 0.58 * dt);
        bow.vx *= Math.exp(-1.5 * dt);
      }
    }
    if (
      !p.dead &&
      bow.pickupDelay <= 0 &&
      p.rangedMode !== 'bow' &&
      p.swordsHeld === 0 &&
      distance(p, bow) < p.r + 18
    ) {
      if (collectBow()) bow.collected = true;
    }
  }
  world.bowPickups = world.bowPickups.filter((bow) => !bow.collected);
}

// Chain loot is withheld until F pulls the knife all the way back.
export function claimChainPayload(payload) {
  if (payload.kind === 'crate') claimCrateContents(payload);
  else if (payload.kind === 'gold') {
    game.bank++;
    game.time = Math.min(world.initialTime, game.time + 1.6);
  } else if (payload.kind === 'mainGold') {
    world.mainGoldCollected = true;
    game.bank += 10;
  } else if (payload.kind === 'ninjaKey')
    world.ninjaKeysCollected = Math.min(world.requiredNinjaKeys, world.ninjaKeysCollected + 1);
  else if (payload.kind === 'bow' && !collectBow())
    world.bowPickups.push({ x: p.x, y: p.y - 12, vx: 0, vy: -70, settled: false, collected: false, pickupDelay: 0.65 });
}

export function claimCrateContents(box) {
  if (box.item === 'key') {
    p.keysFound++;
    if (box.stage && !p.stageKeys.includes(box.stage)) p.stageKeys.push(box.stage);
    openKeyGates();
  } else if (box.item === 'chain') {
    collectChain();
  } else if (box.item === 'bow' && !world.sandbox) grantSpecial('longbow');
  else if (box.item === 'bow' && !collectBow()) {
    world.bowPickups.push({
      x: box.x,
      y: box.y - 10,
      vx: 0,
      vy: -65,
      settled: false,
      collected: false,
      pickupDelay: 0.55,
    });
  } else if (box.item === 'rope') {
    game.time = Math.min(world.initialTime, game.time + 10);
  } else if (box.item === 'gold') {
    game.bank += 8;
    game.time = Math.min(world.initialTime, game.time + 7);
  } else if (box.item === 'time') {
    game.time = Math.min(world.initialTime, game.time + 22);
  } else if (
    [
      'stealth',
      'dual',
      'barrier',
      'star',
      'shield',
      'doublejump',
      'teleport',
      'slow',
      'portal',
      'shotgun',
      'rifle',
      'rocketgun',
      'longbow',
      'twin',
    ].includes(box.item)
  )
    grantSpecial(box.item, box);
}

// Shared crate resolver for melee, arrows, and chain-knife impacts.
// Required keys must use the same stage-door logic irrespective of weapon.
export function openCrate(box) {
  if (!box?.alive) return false;
  box.alive = false;
  burst(box.x, box.y, '#e4d4a9', 10, 85);
  claimCrateContents(box);
  return true;
}

// A real escort objective: player enters the castle, makes contact, then
// guides the survivor back through the same wide entrance. Enemies can harm
// the survivor, so racing to the exit without protecting them does not work.
export function damageEscort(source) {
  const e = world.escort;
  if (!e?.alive || !e.rescued || e.hurtCD > 0 || p.dead) return false;
  e.hp--;
  e.hurtCD = 0.8;
  e.hitFlash = 0.36;
  burst(e.x, e.y - 10, '#be6674', 10, 76);
  if (e.hp <= 0) {
    e.alive = false;
    die('escort lost', true);
  }
  return true;
}

const AMBUSH = [0.35, 0.49, 0.62],
  GATE_AMBUSH = [0.7, 0.84],
  ESCORT_GAP = 44;

function ambush(fractions, y, face) {
  const field = world.playfield;
  for (const f of fractions) {
    const x = field.x + field.width * f;
    if (distance({ x, y }, p) < 125 || pointInSolid(x, y, 10)) continue;
    world.ninjas.push(makeAmbusher(x, y, face, world.escort));
  }
}
// The companion retraces the ninja's own trail at a fixed distance, so any route
// the player can take - stairs, drops, ropes - is one the companion can take too.
function followTrail(e) {
  const trail = e.trail,
    tail = trail[trail.length - 1] || e,
    from = { x: e.x, y: e.y };
  if (distance(tail, p) > 4) trail.push({ x: p.x, y: p.y });
  let slack = -ESCORT_GAP,
    prev = e;
  for (const q of trail) {
    slack += distance(prev, q);
    prev = q;
  }
  while (slack > 0 && trail.length) {
    const step = distance(e, trail[0]);
    if (step > slack) {
      e.x += ((trail[0].x - e.x) * slack) / step;
      e.y += ((trail[0].y - e.y) * slack) / step;
      break;
    }
    slack -= step;
    e.x = trail[0].x;
    e.y = trail[0].y;
    trail.shift();
  }
  return { x: e.x - from.x, y: e.y - from.y };
}

export function updateEscort(dt) {
  const e = world.escort;
  if (!e || !e.alive || p.dead) return;
  e.hurtCD = Math.max(0, e.hurtCD - dt);
  e.hitFlash = Math.max(0, (e.hitFlash || 0) - dt);
  if (!e.rescued) {
    if (distance(p, e) < 46) {
      e.rescued = true;
      burst(e.x, e.y - 12, '#5fa7a6', 20, 110);
      ambush(AMBUSH, e.y, 1); // optional threats on the way back, never key-holders
    }
    return;
  }
  if (
    world.mission.kind === 'protect' &&
    !world.protectWave &&
    p.x > world.playfield.x + world.playfield.width * 0.51
  ) {
    world.protectWave = true;
    ambush(GATE_AMBUSH, world.exit.y, -1);
  }
  const moved = followTrail(e);
  e.vx = moved.x / dt;
  if (Math.abs(moved.x) > 0.05) e.face = Math.sign(moved.x);
  // Close contact with an advancing foe is unsafe even when the player is
  // far enough away to avoid its own attack.
  for (const n of world.ninjas) {
    if (!n.alive || n.stun > 0 || n.swordLost) continue;
    if (Math.abs(n.x - e.x) < 20 && Math.abs(n.y - e.y) < 25) {
      n.escortContactT = (n.escortContactT || 0) + dt;
      if (n.escortContactT > 0.42) {
        damageEscort('enemy grapple');
        n.escortContactT = 0;
      }
    } else n.escortContactT = 0;
  }
  for (const b of world.bullets || []) {
    if (b.life > 0 && !b.deflected && distance(b, e) < e.r + 6) {
      b.life = 0;
      damageEscort('enemy projectile');
    }
  }
}

export function updateCourier(dt) {
  const runner = world.courier;
  if (!runner?.alive || p.dead) return;
  runner.jumpCD = Math.max(0, (runner.jumpCD || 0) - dt);
  runner.downT = Math.max(0, (runner.downT || 0) - dt);
  if (handHits(runner)) landCourier(runner);
  const left = world.playfield.x + 90,
    right = world.playfield.x + world.playfield.width - 90;
  const dx = runner.x - p.x;
  const danger = Math.abs(dx) < 315 && Math.abs(runner.y - p.y) < 260;
  // Always flee from the player, not along an arbitrary static patrol.
  // When cornered, commit to a quick leap and reversal so the chase does not
  // degrade into an enemy vibrating against the edge of the stage.
  runner.escapeT = Math.max(0, (runner.escapeT || 0) - dt);
  let targetDir;
  if (runner.escapeT > 0) {
    targetDir = runner.escapeDir;
  } else {
    targetDir = Math.sign(dx) || runner.face || 1;
    if ((runner.x >= right - 18 && targetDir > 0) || (runner.x <= left + 18 && targetDir < 0)) {
      runner.escapeDir = -targetDir;
      runner.escapeT = 1.65;
      targetDir = runner.escapeDir;
      if (runner.grounded) {
        runner.vy = -365;
        runner.grounded = false;
        runner.jumpCD = 1.1;
      }
    }
  }
  const down = runner.downT > 0;
  if (!down) runner.face = targetDir;
  const targetSpeed = down ? 0 : danger || runner.escapeT > 0 ? 195 : 145;
  runner.vx = lerp(runner.vx, targetDir * targetSpeed, Math.min(1, dt * 4.8));
  const hurdle = pointInSolid(runner.x + targetDir * 24, runner.y - 8, 6);
  if (!down && runner.jumpCD <= 0 && runner.grounded && (hurdle || (danger && Math.abs(dx) < 160))) {
    runner.vy = -330;
    runner.grounded = false;
    runner.jumpCD = 1.0;
    burst(runner.x, runner.y + 8, '#d8c38a', 3, 33);
  }
  runner.vy = Math.min(760, runner.vy + 1260 * PHYS.gravityCoefficient * dt);
  const nextX = clamp(runner.x + runner.vx * dt, left, right);
  if (!pointInSolid(nextX, runner.y - 6, 9)) runner.x = nextX;
  else {
    runner.vx = 0;
    runner.vy = Math.min(runner.vy, -260);
    runner.grounded = false;
  }
  const nextY = runner.y + runner.vy * dt;
  const groundY = world.playfield.y + world.playfield.height - 57; // 1010, top of floor minus radius
  if (nextY >= groundY) {
    runner.y = groundY;
    runner.vy = 0;
    runner.grounded = true;
  } else if (!pointInSolid(runner.x, nextY - 5, 9)) {
    runner.y = nextY;
    runner.grounded = false;
  } else if (runner.vy > 0) {
    runner.vy = 0;
    runner.grounded = true;
  }
}

// What the room itself asks for. The keys, the star and the nemesis are in quest.js.
export function ownObjective() {
  const kind = world.mission?.kind || 'keys';
  const e = world.escort;
  switch (kind) {
    case 'endless':
      return { done: false, label: 'KEEP MOVING' };
    case 'hunt':
      return {
        done: world.ninjaKeysCollected >= world.requiredNinjaKeys,
        label: `TAKE THE GUARDS' KEYS ${world.ninjaKeysCollected}/${world.requiredNinjaKeys}`,
      };
    case 'bowTargets': {
      const hit = world.bowTargets.filter((t) => t.hit).length;
      return {
        done: world.bowTargets.length > 0 && hit === world.bowTargets.length,
        label:
          has('guns') && p.weaponMode !== 'bow'
            ? `TARGETS ${hit}/${world.bowTargets.length} · SHOOT THEM ALL`
            : `ARCHERY SWITCHES ${hit}/${world.bowTargets.length} · ARROWS ONLY`,
      };
    }
    case 'batHunt': {
      const remaining = world.bats.filter((b) => b.alive && !b.friend).length;
      return { done: remaining === 0, label: `CLEAR THE BAT SWARM · ${remaining} LEFT` };
    }
    case 'nemesis':
      return {
        done: !!world.rivalBeaten,
        label: world.rivalBeaten ? 'YOU BEAT YOURSELF' : 'BEAT YOURSELF',
      };
    case 'relic':
      return {
        done: !!world.mainGoldCollected,
        label: world.mainGoldCollected ? 'RELIC RETRIEVED' : 'RETRIEVE THE GOLD RELIC',
      };
    case 'boss':
      if (world.boss)
        return { done: !world.boss.alive, label: world.boss.alive ? `DEFEAT ${world.boss.name}` : 'THE WAY IS OPEN' };
      return {
        done: !world.king || !world.king.alive,
        label: world.king?.alive ? 'DEFEAT THE CYCLOPS' : 'CYCLOPS DEFEATED',
      };
    case 'escape':
      return { done: true, label: 'REACH THE EXIT' };
    case 'escort':
    case 'protect':
      return {
        done: !!(e?.rescued && e.alive && distance(e, world.exit) < 60),
        label: !e?.rescued
          ? 'FIND THE PRISONER'
          : !e.alive
            ? 'ESCORT LOST'
            : kind === 'protect'
              ? 'PROTECT THE GUIDE TO THE EXIT'
              : 'ESCORT THE PRISONER TO THE EXIT',
      };
    case 'swordSwitch':
      return {
        done: !!(world.pressurePuzzle?.opened && p.stageKeys.includes(1)),
        label: !world.pressurePuzzle?.opened
          ? 'PIN YOUR SWORD TO OPEN THE VAULT'
          : p.stageKeys.includes(1)
            ? 'VAULT KEY COLLECTED'
            : 'COLLECT THE VAULT KEY',
      };
    case 'courier':
      return {
        done: !!(world.courierCaptured && world.ninjaKeysCollected >= 1),
        label: !world.courierCaptured ? 'STOP THE FLEEING KEY CARRIER' : 'COLLECT THE DROPPED KEY',
      };
    case 'keys':
    default:
      return { done: p.keysFound >= world.requiredKeys, label: `COLLECT KEYS ${p.keysFound}/${world.requiredKeys}` };
  }
}
