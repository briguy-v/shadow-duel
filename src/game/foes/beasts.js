// Taller whirling dervish demon. The spinning blades occupy the upper lane:
// crouched slides can travel under them, but normal ninja sword swings still hit.
// Its only lethal counter is a rising katana cut while sliding under the torso.
import { COMBAT, PHYS } from '../core/config.js';
import { clamp, distance } from '../core/math.js';
import { die } from '../core/session.js';
import { game, hidden, p, unseen, world } from '../core/state.js';
import { burst } from '../draw/effects.js';
import { flyPet } from '../fight/druid.js';
import { handHits, shoveBeast } from '../fight/karate.js';
import { absorbShieldHit } from '../fight/specials.js';
import { award } from '../fight/style.js';
import { slashHits, slashObject } from '../fight/sword.js';
import { circlePoly, nearby, pointInSolid } from '../room/collision.js';
import { isSliding } from '../room/movement.js';
import { hasAlert, sightClear } from './senses.js';

export function updateDemons(dt) {
  for (const d of world.demons) {
    if (!d.alive) continue;
    d.cool = Math.max(0, d.cool - dt);
    d.stun = Math.max(0, (d.stun || 0) - dt);
    const range = distance(p, d);
    const visible = !p.dead && !hidden() && range < 184 && sightClear({ x: d.x, y: d.y - 22 }, p);
    if (visible && d.cool <= 0 && d.mode === 'patrol') {
      d.mode = 'windup';
      d.windup = 0.36;
      d.vx *= 0.32;
    }
    if (d.mode === 'windup') {
      d.windup -= dt;
      if (d.windup <= 0) {
        d.mode = 'spin';
        d.spin = 1.22;
        d.windup = 0;
      }
    } else if (d.mode === 'spin') {
      d.spin -= dt;
      if (d.spin <= 0) {
        d.spin = 0;
        d.mode = 'patrol';
        d.cool = 1.0;
      }
    }
    // Calm, short patrol. Whirling slows its walk so the opening is readable.
    const patrolSpeed = d.mode === 'spin' ? 22 : d.mode === 'windup' ? 0 : 54;
    if (d.x > d.base.x + 55) d.dir = -1;
    if (d.x < d.base.x - 55) d.dir = 1;
    if (d.stun > 0) d.vx *= 0.88;
    else d.vx = d.dir * patrolSpeed;
    d.vy = clamp(d.vy + PHYS.gravityRelease * PHYS.gravityCoefficient * dt, -530, 750);
    for (let sub = 0; sub < 3; sub++) {
      d.x += (d.vx * dt) / 3;
      d.y += (d.vy * dt) / 3;
      for (let pass = 0; pass < 3; pass++) {
        let touched = false;
        for (const shape of nearby(d.x, d.y)) {
          const hit = circlePoly(d.x, d.y, d.r, shape.poly, shape.bounds);
          if (!hit) continue;
          touched = true;
          d.x += hit.normal.x * (hit.depth + 0.045);
          d.y += hit.normal.y * (hit.depth + 0.045);
          const vel = d.vx * hit.normal.x + d.vy * hit.normal.y;
          if (vel < 0) {
            d.vx -= hit.normal.x * vel;
            d.vy -= hit.normal.y * vel;
          }
          if (Math.abs(hit.normal.x) > 0.65) d.dir *= -1;
        }
        if (!touched) break;
      }
    }
    if (d.y > 845 || d.x < 0 || d.x > 800) {
      d.alive = false;
      continue;
    }
    if (
      p.slideAttack &&
      isSliding() &&
      d.hitSerial !== p.slashSerial &&
      Math.abs(p.x - d.x) < 36 &&
      Math.abs(p.y - d.y) < 27 &&
      slashHits({ x: d.x, y: d.y - 11, r: 7, alive: d.alive }, 2)
    ) {
      d.hitSerial = p.slashSerial;
      slashObject(d);
      burst(d.x, d.y - 18, '#aa3544', 13, 100);
      continue;
    }
    if (!p.dead && !hidden() && Math.abs(p.y - d.y) < 33) {
      const horizontalGap = Math.abs(p.x - d.x);
      if (isSliding()) {
        // Low slide passes under the demon's elevated swords and body.
        d.contactT = 0;
      } else {
        if (d.mode === 'spin' && d.spin > 0 && horizontalGap < 48) {
          die('dervish blades');
        } else if (horizontalGap < 19) {
          d.contactT = (d.contactT || 0) + dt;
          if (d.contactT > 0.16) die('dervish');
        } else d.contactT = 0;
      }
    } else d.contactT = 0;
  }
}

export function explodeBird(b, slow = false) {
  if (!b.alive) return;
  b.alive = false;
  burst(b.x, b.y, '#d59a48', 16, 175);
  burst(b.x, b.y, '#6e526c', 10, 108);
  if (slow && !p.dead && distance(p, b) < 45) {
    p.birdSlow = Math.max(p.birdSlow, COMBAT.birdSlowDuration);
    p.vx *= 0.68;
    p.vy += 36;
  }
}

export function releaseBatCarrier(b, drop) {
  if (p.batCarrier !== b) return;
  p.batCarrier = null;
  b.carrying = false;
  b.grabCooldown = 2.4;
  if (drop) {
    p.vy = 110;
    p.vx += b.vx * 0.35;
    p.fallApexY = Math.min(p.fallApexY, p.y);
    p.onGround = false;
  } else {
    p.vy = Math.min(p.vy, -65);
    p.inv = Math.max(p.inv, 0.18);
  }
}

export function updateBats(dt) {
  for (const b of world.bats) {
    if (!b.alive) {
      if (p.batCarrier === b) releaseBatCarrier(b, false);
      continue;
    }
    b.phase += dt * 6;
    if (b.friend) {
      if (b.swarm !== undefined && (b.swarm -= dt) <= 0) {
        b.alive = false;
        burst(b.x, b.y, '#6fce7a', 6, 60);
        continue;
      }
      flyPet(b, dt);
      continue;
    }
    const range = distance(p, b),
      active = !p.dead && !unseen() && range < 300;
    const canSee = active && sightClear(b, p);
    b.aggression = unseen() ? 0 : clamp((b.aggression || 0) + (canSee ? dt * 1.5 : -dt * 0.7), 0, 1);
    b.swoopCD = (b.swoopCD || 0) - dt;
    b.grabCooldown = Math.max(0, (b.grabCooldown || 0) - dt);
    let tx = b.base.x + Math.cos(b.phase * 0.48) * 48,
      ty = b.base.y + Math.sin(b.phase * 0.61) * 24;
    if (b.aggression > 0.25) {
      const ahead = 0.13 + 0.2 * b.aggression;
      tx = p.x + p.vx * ahead + Math.sin(b.phase * 0.8) * 33;
      ty = p.y - 28 + p.vy * 0.1 + Math.cos(b.phase) * 24;
      if (range < 70 && b.swoopCD <= 0) {
        b.vx += Math.sign(p.x - b.x) * 45;
        b.vy += 35;
        b.swoopCD = 1.5;
      }
    }
    let ax = clamp((tx - b.x) * 2.0, -210, 210),
      ay = clamp((ty - b.y) * 2.0, -200, 200);
    // Test several forward feelers and steer around terrain instead of bouncing blindly.
    const look = { x: b.x + b.vx * 0.22, y: b.y + b.vy * 0.22 };
    if (pointInSolid(look.x, look.y, 12)) {
      const probes = [
        [0, -1],
        [1, -0.7],
        [-1, -0.7],
        [1, 0],
        [-1, 0],
      ];
      let best = null;
      for (const q of probes) {
        const x = b.x + q[0] * 35,
          y = b.y + q[1] * 35;
        if (!pointInSolid(x, y, 12) && (!best || Math.hypot(tx - x, ty - y) < best.score))
          best = { x: q[0], y: q[1], score: Math.hypot(tx - x, ty - y) };
      }
      if (best) {
        ax += best.x * 420;
        ay += best.y * 420;
      } else {
        ax -= b.vx * 5;
        ay -= b.vy * 5;
      }
    }
    b.vx = clamp((b.vx + ax * 2 * dt) * Math.exp(-0.48 * dt), -245, 245);
    b.vy = clamp((b.vy + ay * 2 * dt) * Math.exp(-0.48 * dt), -230, 230);
    if (!pointInSolid(b.x + b.vx * dt, b.y + b.vy * dt, 9)) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    } else {
      b.vx *= -0.35;
      b.vy *= -0.35;
    }
    // Anything that comes near them will do.
    const easy = { x: b.x, y: b.y, r: 21, alive: true };
    if (slashHits(easy)) {
      releaseBatCarrier(b, false);
      explodeBird(b, false);
      continue;
    }
    if (handHits(easy)) {
      releaseBatCarrier(b, false);
      award('BAT SWATTED', 60);
      explodeBird(b, false);
      continue;
    }
    if (b.carrying && p.batCarrier === b) {
      b.grabAge = (b.grabAge || 0) + dt;
      // Escaping within 1.5 seconds matters: uninterrupted bat capture is fatal.
      if (b.grabAge >= 1.5) {
        die('bat held too long', true);
        if (p.dead) {
          b.carrying = false;
          continue;
        }
      }
      // Consistent, readable upward escape: flying out of the ceiling or through
      // a solid obstacle is not allowed. The bat then releases for the fall.
      const intendedY = b.y - (148 + Math.min(85, b.grabAge * 26)) * dt;
      if (!pointInSolid(b.x, intendedY, 15) && intendedY > world.playfield.y + 54) b.y = intendedY;
      b.x = clamp(
        b.x + Math.sin(game.sceneTime * 2.4) * 19 * dt,
        world.playfield.x + 32,
        world.playfield.x + world.playfield.width - 32,
      );
      p.x = b.x;
      p.y = b.y + 25;
      p.vx = b.vx * 0.35;
      p.vy = -185;
      p.onGround = false;
      p.airTime += dt;
      p.fallApexY = Math.min(p.fallApexY, p.y);
      // A bat must fly the ninja HIGH enough that gravity can create a lethal
      // landing. The ninja can counter by striking while still carried.
      if (b.grabY - p.y >= 355 || b.grabAge >= 1.85 || b.y <= world.playfield.y + 63) {
        releaseBatCarrier(b, true);
      }
      continue;
    }
    if (active && !p.dead && distance(p, b) < p.r + b.r + 4) {
      if (!p.batCarrier && b.grabCooldown <= 0 && p.spawnGrace <= 0) {
        b.carrying = true;
        b.grabAge = 0;
        b.grabY = p.y;
        p.batCarrier = b;
        p.rope = null;
        p.onGround = false;
        p.fallApexY = p.y;
        continue;
      }
      // Keep the bat alive to maintain pressure. It only explodes if hit
      // by a katana, not merely by touching the player.
      exposureDamage('bat', 43, dt);
      p.birdSlow = Math.max(p.birdSlow, 0.24);
    }
    b.touchCD = Math.max(0, (b.touchCD || 0) - dt);
  }
}

// Bat attacks use sustained damage after a carry/release, not instant contact death.
// Damage resets neither momentum nor controls; leaving contact allows slow recovery.
export function exposureDamage(reason, rate, dt) {
  if (p.dead || p.spawnGrace > 0 || p.inv > 0 || p.transformGrace > 0) return;
  if (absorbShieldHit(reason)) return;
  p.exposureCooldown = 2.3;
  p.vitality = Math.max(0, p.vitality - rate * dt);
  if (p.vitality <= 0) die(reason);
}

export function dogDragTarget() {
  const threats = [
    ...world.ninjas.filter((o) => o.alive),
    ...world.demons.filter((o) => o.alive),
    ...world.drones.filter((o) => o.alive),
    ...world.turrets.filter((o) => o.alive),
    ...world.bats.filter((o) => o.alive),
  ];
  if (world.king?.alive) threats.push(world.king);
  let nearest = null,
    score = Infinity;
  for (const threat of threats) {
    const dist = distance(p, threat);
    if (dist < score) {
      score = dist;
      nearest = threat;
    }
  }
  return nearest;
}

export function updateDogs(dt) {
  for (const dog of world.dogs) {
    if (!dog.alive) {
      if (p.heldDog === dog) p.heldDog = null;
      continue;
    }
    if (slashHits(dog, 3)) {
      slashObject(dog);
      if (p.heldDog === dog) p.heldDog = null;
      continue;
    }
    if (handHits(dog)) shoveBeast(dog);
    dog.dazed = Math.max(0, (dog.dazed || 0) - dt);
    const aware = !p.dead && !hidden() && dog.dazed <= 0 && (distance(dog, p) < 320 || hasAlert());
    dog.cool = Math.max(0, (dog.cool || 0) - dt);
    if (dog.latched) {
      if (p.heldDog === dog && !p.dead) {
        dog.latchT = (dog.latchT || 0) + dt;
        // The dog still allows half-speed running and jumping, but a 1.5-
        // second uninterrupted bite is lethal unless the player escapes.
        if (dog.latchT >= 1.5) {
          die('dog held too long', true);
          if (p.dead) {
            dog.latched = false;
            continue;
          }
        }
      }
      dog.dragTarget = dogDragTarget();
      if (dog.dragTarget) dog.face = Math.sign(dog.dragTarget.x - p.x) || dog.face;
      // The dog keeps its grip on the player's lower leg, even during jumps.
      dog.x = p.x + dog.face * 13;
      dog.y = p.y + 8;
      dog.vx = 0;
      dog.vy = 0;
      if (p.heldDog !== dog) dog.latched = false;
      continue;
    }
    const goal = aware ? (hasAlert() && !sightClear(dog, p) ? world.alert : p) : { x: dog.homeX, y: dog.homeY };
    let side = dog.dazed <= 0 && Math.abs(goal.x - dog.x) > 6 ? Math.sign(goal.x - dog.x) : 0;
    dog.face = side || dog.face;
    dog.vx = clamp(dog.vx + side * 1080 * dt, -268, 268);
    if (!side) dog.vx *= Math.exp(-8 * dt);
    if (
      dog.onGround &&
      dog.cool <= 0 &&
      side &&
      (pointInSolid(dog.x + side * 19, dog.y, 5) || !pointInSolid(dog.x + side * 25, dog.y + 21, 5))
    ) {
      dog.vy = -330;
      dog.onGround = false;
      dog.cool = 0.58;
    }
    dog.vy = clamp(dog.vy + PHYS.gravityRelease * PHYS.gravityCoefficient * dt, -390, 750);
    dog.x += dog.vx * dt;
    dog.y += dog.vy * dt;
    dog.onGround = false;
    for (const surface of nearby(dog.x, dog.y)) {
      const hit = circlePoly(dog.x, dog.y, dog.r, surface.poly, surface.bounds);
      if (!hit) continue;
      const vn = dog.vx * hit.normal.x + dog.vy * hit.normal.y;
      dog.x += hit.normal.x * (hit.depth + 0.06);
      dog.y += hit.normal.y * (hit.depth + 0.06);
      if (vn < 0) {
        dog.vx -= hit.normal.x * vn;
        dog.vy -= hit.normal.y * vn;
      }
      if (hit.normal.y < -0.6) dog.onGround = true;
    }
    if (!p.dead && aware && distance(dog, p) < p.r + dog.r + 3) {
      dog.latched = true;
      dog.latchT = 0;
      dog.face = p.x > dog.x ? 1 : -1;
      p.heldDog = dog;
      dog.dragTarget = dogDragTarget();
      // A bite reduces control, it doesn't freeze or zero the player's momentum.
      p.vx = clamp(p.vx * 0.72, -PHYS.groundMax * 0.5, PHYS.groundMax * 0.5);
      burst(p.x, p.y, '#78747b', 6, 43);
    }
  }
}
