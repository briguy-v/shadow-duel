import { PHYS } from '../core/config.js';
import { clamp } from '../core/math.js';
import { die } from '../core/session.js';
import { hidden, p, world } from '../core/state.js';
import { burst, shake } from '../draw/effects.js';
import { handHits } from '../fight/karate.js';
import { BOSS_BODIES } from '../fight/style.js';
import { playerParryActive, registerSideParry, slashHits } from '../fight/sword.js';
import { circlePoly, nearby, pointInSolid } from '../room/collision.js';
import { makeWave } from './boss.js';
import { playerAtUntouchedSpawn, sightClear } from './senses.js';

export function updateKing(dt) {
  const k = world.king;
  if (!k || !k.alive) return;
  k.inv = Math.max(0, (k.inv || 0) - dt);
  k.cool = Math.max(0, (k.cool || 0) - dt);
  k.stateT = Math.max(0, (k.stateT || 0) - dt);
  k.stagger = Math.max(0, (k.stagger || 0) - dt);
  if (!k.rage && k.hp <= k.maxHP / 2) {
    k.rage = true;
    k.cool = 1;
    k.stagger = 0.9;
    k.says = { text: 'RRROOOAR', t: 1.4, max: 1.4, color: '#b3303c' };
    shake(9);
    burst(k.x, k.y - 20, '#b3303c', 20, 160);
  }
  if (k.says && (k.says.t -= dt) <= 0) k.says = null;
  const dx = p.x - k.x,
    dy = p.y - k.y,
    dist = Math.hypot(dx, dy);
  if (!k.engaged && !p.dead && !hidden() && !playerAtUntouchedSpawn() && (dist < 340 || p.slash > 0)) {
    k.engaged = true;
    burst(k.x, k.y - 23, '#756f7b', 9, 70);
  }
  // The slow cyclops takes damage during its recoverable smash animation.
  if (!p.dead && k.inv <= 0 && ((k.lastSlash !== p.slashSerial && slashHits(k, 11)) || handHits(k))) {
    k.lastSlash = p.slashSerial;
    const heavy = p.hand ? p.hand.move.damage > 3 : p.finisher;
    k.hp = Math.max(0, k.hp - (heavy ? 2 : 1));
    k.inv = 0.43;
    k.stagger = 0.18;
    k.vx -= Math.sign(p.x - k.x) * 55;
    burst(k.x, k.y - 8, '#797c83', 12, 110);
    if (k.hp === 0) {
      k.alive = false;
      world.style.bodies += BOSS_BODIES;
      world.bossBolts = [];
      burst(k.x, k.y, '#77727d', 35, 170);
      world.unlocked = true;
      return;
    }
  }
  // No katana, dash, projectile fan, or super swipe. One readable overhead
  // two-fist smash, followed by a genuine window for the player to counter.
  if (
    k.engaged &&
    !p.dead &&
    !hidden() &&
    k.state === 'hunt' &&
    k.cool <= 0 &&
    Math.abs(dx) < 115 &&
    Math.abs(dy) < 65 &&
    sightClear(k, p)
  ) {
    k.state = 'windup';
    k.stateT = k.rage ? 0.6 : 0.82;
    k.face = Math.sign(dx) || k.face;
    k.vx = 0;
    k.cool = 1.05;
  }
  if (k.state === 'windup' && k.stateT <= 0) {
    k.state = 'attack';
    k.stateT = 0.27;
    k.attackDone = false;
    k.vx = 0;
    burst(k.x + k.face * 12, k.y + 17, '#97909b', 10, 80);
  }
  if (k.state === 'attack') {
    if (!k.attackDone && k.stateT <= 0.18) {
      k.attackDone = true;
      if (k.rage) {
        // Hurt, he hits hard enough to send the floor at you both ways.
        makeWave(k.x + 30, k.y + 24, 1);
        makeWave(k.x - 30, k.y + 24, -1);
        shake(8);
      }
      // Impact travels along the floor, not up through high platforms.
      if (!p.dead && Math.abs(p.x - (k.x + k.face * 24)) < 78 && Math.abs(p.y - k.y) < 47 && sightClear(k, p)) {
        if (playerParryActive(k)) {
          // A well-timed guard deflects a glancing fist and opens a riposte.
          registerSideParry(k);
          k.stagger = 0.53;
          k.inv = 0;
          p.slashCD = Math.min(p.slashCD, 0.03);
          burst(p.x, p.y, '#f5efdc', 13, 95);
        } else die('cyclops fist smash');
      }
    }
    if (k.stateT <= 0) {
      k.state = 'recover';
      k.stateT = 0.76;
      k.vx = 0;
    }
  } else if (k.state === 'recover' && k.stateT <= 0) {
    k.state = 'hunt';
  }
  if (k.state === 'hunt' && k.engaged && !p.dead && !hidden() && k.stagger <= 0) {
    const dir = Math.abs(dx) > 42 ? Math.sign(dx) : 0;
    if (dir) {
      k.face = dir;
      k.vx = clamp(k.vx + dir * 190 * dt, k.rage ? -92 : -64, k.rage ? 92 : 64);
    } else k.vx *= Math.exp(-6 * dt);
    k.jumpCD = Math.max(0, (k.jumpCD || 0) - dt);
    // Slow lumbering step over low obstacles only. No nimble wall climb.
    if (dir && k.onGround && k.jumpCD <= 0 && pointInSolid(k.x + dir * 27, k.y, 8)) {
      k.vy = -210;
      k.jumpCD = 2.8;
      k.onGround = false;
    }
  } else k.vx *= Math.exp(-7 * dt);
  k.climbing = false;
  k.vy = clamp(k.vy + 1390 * PHYS.gravityCoefficient * dt, -390, 745);
  let grounded = false,
    wall = 0;
  for (let sub = 0; sub < 3; sub++) {
    k.x += (k.vx * dt) / 3;
    k.y += (k.vy * dt) / 3;
    const shapes = [...nearby(k.x, k.y), ...world.movers];
    for (let pass = 0; pass < 3; pass++) {
      let hitAny = false;
      for (const o of shapes) {
        const h = circlePoly(k.x, k.y, k.r, o.poly, o.bounds);
        if (!h) continue;
        hitAny = true;
        const vn = k.vx * h.normal.x + k.vy * h.normal.y;
        k.x += h.normal.x * (h.depth + 0.05);
        k.y += h.normal.y * (h.depth + 0.05);
        if (vn < 0) {
          k.vx -= vn * h.normal.x;
          k.vy -= vn * h.normal.y;
        }
        if (h.normal.y < -0.55) grounded = true;
        if (Math.abs(h.normal.x) > 0.65) wall = h.normal.x > 0 ? -1 : 1;
      }
      if (!hitAny) break;
    }
  }
  k.onGround = grounded;
  k.wall = wall;
}
