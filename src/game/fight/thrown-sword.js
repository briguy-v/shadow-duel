import { DT, PHYS } from '../core/config.js';
import { clamp, distance } from '../core/math.js';
import { p, world } from '../core/state.js';
import { burst, sparks } from '../draw/effects.js';
import { say } from '../foes/minds.js';
import { MINDS } from '../foes/profiles.js';
import { pointInSolid } from '../room/collision.js';
import { lineOpenForRope } from '../room/rope.js';
import { damageArmoredEnemy, slashObject } from './sword.js';

// Each thrown sword has independent flight, collision and retrieval. The off-hand
// blade remains usable until BOTH swords have been thrown.
export function beforeSwordOrigin(sword) {
  return { x: sword.x - sword.vx * DT * 2, y: sword.y - sword.vy * DT * 2 };
}

// Thrown at somebody good who is standing there watching it come, a sword is a present. Throw it
// while he is busy: swinging, reeling, or looking the other way.
function batsAway(n, sword) {
  if (!world.ninjas.includes(n) || MINDS[n.type].tier < 3 || n.undying) return false;
  const busy = n.move || n.stun > 0 || n.brokenT > 0 || n.downT > 0 || !n.sees || (sword.x - n.x) * n.face < 0;
  if (busy) return false;
  n.guard = Math.max(n.guard, 0.3);
  sparks((n.x + sword.x) / 2, sword.y, Math.sign(sword.vx) || 1, 10);
  say(n, 'NO.', 0.6);
  if (sword.beam) turnHome(sword);
  else {
    sword.vx *= -0.35;
    sword.vy = -190;
  }
  return true;
}
export function hitCourier(projectile) {
  const courier = world.courier;
  if (!courier?.alive) return false;
  courier.alive = false;
  if (courier.keyLost) return true; // the key is already on the floor
  world.courierCaptured = true;
  world.ninjaKeyDrops.push({
    x: courier.x,
    y: courier.y - 13,
    vx: projectile?.vx * 0.12 || 0,
    vy: -115,
    age: 0,
    landed: false,
    courierKey: true,
  });
  burst(courier.x, courier.y - 13, '#f1c95a', 20, 140);
  return true;
}

// The psychic's blade: out for a moment, then back to his hand through anything.
function flyHome(sword) {
  if (sword.grounded) {
    // Pinning a button. Once that is done with, home it comes.
    if (world.pressurePuzzle?.pinnedSword === sword && !world.pressurePuzzle.opened) return;
    sword.grounded = false;
    sword.spin = 26;
    turnHome(sword);
  }
  if (!sword.home && sword.air > 0.42) turnHome(sword);
  if (!sword.home) return;
  const dx = p.x - sword.x,
    dy = p.y - 6 - sword.y,
    far = Math.hypot(dx, dy) || 1,
    speed = 430 + sword.air * 260;
  sword.vx = (dx / far) * speed;
  sword.vy = (dy / far) * speed;
}
function turnHome(sword) {
  sword.home = true;
  sword.hitTargets = [];
}
export function updateThrownSword(dt) {
  for (const sword of [...world.thrownSwords]) {
    sword.delay = Math.max(0, sword.delay - dt);
    sword.air += dt;
    if (sword.beam) {
      flyHome(sword);
      if (!sword.home) sword.blockedByWall = false;
    }
    sword.blockedByWall = false;
    const puzzle = world.pressurePuzzle;
    if (
      puzzle &&
      !puzzle.opened &&
      !puzzle.pinned &&
      sword.delay <= 0.16 &&
      Math.hypot(sword.x - puzzle.button.x, sword.y - puzzle.button.y) < 20 &&
      lineOpenForRope({ x: p.x, y: p.y - 7 }, puzzle.button)
    ) {
      puzzle.pinned = true;
      puzzle.pinnedSword = sword;
      sword.grounded = true;
      sword.x = puzzle.button.x;
      sword.y = puzzle.button.y;
      sword.vx = 0;
      sword.vy = 0;
      sword.spin = 0;
    }
    if (!sword.grounded) {
      if (!sword.beam) sword.vy = Math.min(750, sword.vy + PHYS.gravityRelease * PHYS.gravityCoefficient * 0.5 * dt);
      sword.angle += sword.spin * dt;
      for (let sub = 0; sub < 4; sub++) {
        const before = { x: sword.x, y: sword.y };
        sword.x += (sword.vx * dt) / 4;
        sword.y += (sword.vy * dt) / 4;
        sword.x = clamp(sword.x, 15, world.w - 15);
        sword.y = clamp(sword.y, 14, world.h - 25);
        if (
          puzzle &&
          !puzzle.opened &&
          !puzzle.pinned &&
          Math.hypot(sword.x - puzzle.button.x, sword.y - puzzle.button.y) < 23 &&
          lineOpenForRope(before, puzzle.button)
        ) {
          puzzle.pinned = true;
          puzzle.pinnedSword = sword;
          sword.grounded = true;
          sword.x = puzzle.button.x;
          sword.y = puzzle.button.y;
          sword.vx = 0;
          sword.vy = 0;
          sword.spin = 0;
          break;
        }
        if (sword.beam) {
          if (!sword.home && pointInSolid(sword.x, sword.y, 3)) turnHome(sword);
        } else if (pointInSolid(sword.x, sword.y, 3)) {
          sword.blockedByWall = true;
          sword.x = before.x;
          sword.y = before.y;
          if (sword.vy > 0 && pointInSolid(sword.x, sword.y + 5, 3)) {
            if (sword.vy > 110 && sword.bounces < 2) {
              sword.vy *= -0.16;
              sword.vx *= 0.64;
              sword.bounces++;
            } else {
              sword.grounded = true;
              sword.vx = 0;
              sword.vy = 0;
              sword.angle = -Math.PI / 4;
            }
          } else {
            sword.vx *= -0.32;
            sword.vy *= 0.72;
            sword.bounces++;
          }
        }
      }
      if (!sword.blockedByWall && world.courier?.alive && distance(sword, world.courier) < 21) {
        if (hitCourier(sword)) {
          if (sword.beam) continue;
          sword.vx *= 0.18;
          sword.vy = -70;
          sword.grounded = true;
          sword.spin = 0;
        }
      }
      for (const group of sword.blockedByWall
        ? []
        : [world.ninjas, world.bats, world.dogs, world.demons, world.drones, world.turrets, world.rockets]) {
        for (const target of group) {
          if (
            !target.alive ||
            sword.hitTargets.includes(target) ||
            distance(sword, target) > (target.r || 11) + 8 ||
            !lineOpenForRope(beforeSwordOrigin(sword), target)
          )
            continue;
          sword.hitTargets.push(target);
          if (batsAway(target, sword)) continue;
          if (world.ninjas.includes(target)) damageArmoredEnemy(target, 1, `thrown-${sword.air.toFixed(3)}`);
          else slashObject(target);
          if (sword.beam) continue; // straight through
          sword.vx *= 0.28;
          sword.vy = Math.min(-65, sword.vy);
          sword.spin *= 0.65;
        }
      }
      if (
        !sword.blockedByWall &&
        world.king?.alive &&
        distance(sword, world.king) < world.king.r + 12 &&
        !sword.hitTargets.includes(world.king) &&
        lineOpenForRope(beforeSwordOrigin(sword), world.king)
      ) {
        const king = world.king;
        sword.hitTargets.push(king);
        if (king.inv <= 0) {
          king.hp = Math.max(0, king.hp - 1);
          king.inv = 0.45;
          burst(king.x, king.y, '#96748e', 12, 85);
          if (king.hp === 0) {
            king.alive = false;
            world.bossBolts = [];
          }
        }
        sword.vx *= 0.32;
        sword.vy = -80;
      }
      if (sword.y >= world.h - 26 && !sword.beam) {
        sword.y = world.h - 26;
        sword.grounded = true;
        sword.vx = 0;
        sword.vy = 0;
        sword.angle = -Math.PI / 4;
      }
      if (sword.air > 6 && Math.abs(sword.vx) < 25 && Math.abs(sword.vy) < 90) {
        sword.grounded = true;
        sword.angle = -Math.PI / 4;
      }
    }
    if (
      sword.delay <= 0 &&
      sword.air > 0.18 &&
      !p.dead &&
      p.rangedMode !== 'bow' &&
      distance(p, sword) < p.r + (sword.grounded ? 19 : 14)
    ) {
      if (puzzle && !puzzle.opened && puzzle.pinnedSword === sword) {
        puzzle.pinned = false;
        puzzle.pinnedSword = null;
      }
      p.swordsHeld = Math.min(p.specials.dual.owned ? 2 : 1, p.swordsHeld + 1);
      p.swordLost = p.swordsHeld === 0;
      world.thrownSwords.splice(world.thrownSwords.indexOf(sword), 1);
      burst(p.x, p.y - 5, '#dedce2', 7, 55);
    }
  }
}
