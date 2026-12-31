// A timed roll can keep momentum after MODERATE impact, but never prevent fatal drops.
// Momentum-driven low slide. Collisions with the world remain unchanged; only
// sword combat uses the low posture. This is not a general invulnerability timer.
import { FIGHTERS } from '../../characters/index.js';
import { COMBAT, DASH, DT, PHYS, SLIDE, STEALTH_JUMP_SCALE, STEALTH_SPEED_SCALE, TUNING } from '../core/config.js';
import { has } from '../core/fighters.js';
import { TAU, clamp, distance, lerp } from '../core/math.js';
import { die } from '../core/session.js';
import { game, keys, p, unseen, world } from '../core/state.js';
import { burst } from '../draw/effects.js';
import { updateDeathRagdoll } from '../draw/ragdoll.js';
import { blink, glide, paceOf } from '../fight/heroes.js';
import { updateHands } from '../fight/karate.js';
import { flap, ride, steer } from '../fight/mounts.js';
import { phaseOf } from '../fight/moves.js';
import { updateAltWeapons } from '../fight/ranged.js';
import { updateSpecials } from '../fight/specials.js';
import { canTurn, moveTime, updateSword } from '../fight/sword.js';
import { dogDragTarget } from '../foes/beasts.js';
import { circlePoly, nearby, polygonInfo } from './collision.js';
import { carryRound, moveContraption, thump } from './contraptions.js';
import { Momentum } from './momentum.js';
import { passPlayer } from './portals.js';
import { grabRope, leaveRope, ropeEndpoint, ropeSpent, throwRope, updateRope } from './rope.js';

export function beginSlide() {
  if (p.mount) return;
  if (
    !p ||
    p.dead ||
    game.state !== 'playing' ||
    !p.onGround ||
    p.rope ||
    unseen() ||
    p.heldDog ||
    p.rollT > 0 ||
    p.slideT > 0 ||
    p.slideCooldown > 0 ||
    p.slash > 0 ||
    Math.abs(p.vx) < SLIDE.minSpeed
  )
    return false;
  const entrySpeed = Math.abs(p.vx);
  // A short 10% burst on entry, followed by a 20% faster slide stop.
  p.vx = Math.sign(p.vx) * Math.min(entrySpeed * 1.1, PHYS.groundMax * DASH.maxSpeedMultiplier);
  p.slideT = clamp(
    SLIDE.minDuration + (entrySpeed / PHYS.groundMax) * SLIDE.speedDuration,
    SLIDE.minDuration,
    SLIDE.maxDuration,
  );
  p.slideDir = Math.sign(p.vx) || p.face;
  p.slideExitT = 0;
  p.face = p.slideDir;
  p.slideAttack = false;
  p.slideSpent = true;
  p.slideCooldown = p.slideT + SLIDE.cooldown;
  p.landT = 0;
  burst(p.x - p.slideDir * 5, p.y + 9, '#a8a6af', 4, 48);
  return true;
}

export function isSliding() {
  return !!p && p.slideT > 0 && p.onGround && !p.dead;
}

// Drop only through genuinely thin pass-through surfaces. Solid and icy stone
// always behave as proper solid bodies, while one-way/moving/crumble shelves can
// be deliberately released with Down. Ignore only the current shelf temporarily.
export function dropThroughPlatform() {
  if (!p || p.dead || !p.onGround || p.rope || p.dropThroughT > 0) return false;
  const surface = p.groundObject;
  if (!surface) return false;
  const passThrough =
    world.oneways.includes(surface) ||
    world.movers.includes(surface) ||
    world.crumbles.includes(surface) ||
    world.springs.includes(surface);
  if (!passThrough) return false;
  const b = surface.bounds || polygonInfo(surface.poly);
  if (b.maxY - b.minY > 26 || p.groundNormal.y > -0.8) return false;
  p.dropThroughT = 0.32;
  p.dropSource = surface;
  p.onGround = false;
  p.groundObject = null;
  p.coyote = 0;
  p.slideT = 0;
  p.rollT = 0;
  p.y += 3.5;
  p.vy = Math.max(115, p.vy);
  p.fallApexY = Math.min(p.fallApexY, p.y);
  return true;
}

export function beginLandingRoll(impact) {
  if (p.rollT > 0 || p.dead) return false;
  const drop = p.y - p.fallApexY;
  if (drop >= PHYS.rollMaxDrop || impact >= PHYS.rollMaxSpeed) return false;
  p.rollT = 0.44;
  p.rollRequest = 0;
  const direction = Math.sign(p.vx) || p.face;
  p.vx = clamp(p.vx + direction * Math.min(12, Math.max(0, impact - 175) * 0.018), -180, 180);
  // Landing rolls preserve an attack already in motion; the arms can slash while tumbling.
  burst(p.x, p.y + 10, '#aaa7ae', 7, 70);
  return true;
}

export function lethalLanding(preImpactVelocity, surfaceNormal, previouslyGrounded) {
  // Evaluate independently of roll state: pressing Down can NEVER negate a hard fall.
  // Require real high-speed impact from a genuine descent, not wall-contact corrections.
  const bracing = keys.has('ArrowDown') && !p.onGround;
  // A tucked landing increases tolerance modestly. Extreme falls still kill.
  const speedLimit = PHYS.lethalSpeed * (bracing ? 1.12 : 1);
  const dropLimit = PHYS.lethalDrop * (bracing ? 1.12 : 1) * (ride()?.drop || FIGHTERS[p.who].hop.drop);
  return (
    !world.dragon && // that fight is all falling
    !previouslyGrounded &&
    p.airTime > 0.22 &&
    !p.rope &&
    !p.wallGrip &&
    p.transformGrace <= 0 &&
    p.spawnGrace <= 0 &&
    p.inv <= 0 &&
    surfaceNormal.y < -0.88 &&
    preImpactVelocity >= speedLimit &&
    p.y - p.fallApexY >= dropLimit
  );
}

export function walkingOffTopLip(obj, previouslyGrounded) {
  const b = obj.bounds;
  if (!b || !(previouslyGrounded || p.edgeDepartureT > 0)) return false;
  // Only the top, and only AFTER the character's center has crossed the rim.
  // Do not turn into one-way passage through real vertical walls.
  const nearTop = p.y >= b.minY - p.r - 4 && p.y <= b.minY + p.r + 5;
  const exiting = (p.vx > 12 && p.x >= b.maxX) || (p.vx < -12 && p.x <= b.minX);
  return nearTop && exiting && p.vy >= -5;
}

export function resolveCollisions() {
  const previouslyGrounded = p.onGround;
  let grounded = false,
    wall = 0,
    wallMaterial = null,
    groundObject = null,
    groundNormal = { x: 0, y: -1 },
    wallNormal = null;
  const shapes = p.mount ? [...nearby(p.x, p.y)].filter((s) => !s.bramble) : [...nearby(p.x, p.y)];
  for (const m of world.movers)
    if (Math.abs(m.bounds.center.x - p.x) < 170 && Math.abs(m.bounds.center.y - p.y) < 100) shapes.push(m);
  for (const b of world.boulders) if (b.alive && distance(b, p) < 90) shapes.push(b);
  for (const s of world.crumbles)
    if (s.life < 0.5 && Math.abs(s.bounds.center.x - p.x) < 170 && Math.abs(s.bounds.center.y - p.y) < 85)
      shapes.push(s);
  for (let pass = 0; pass < 4; pass++) {
    let found = false;
    for (const obj of shapes) {
      if (p.dropThroughT > 0 && obj === p.dropSource) continue;
      const hit = circlePoly(p.x, p.y, p.r, obj.poly, obj.bounds);
      if (!hit) continue;
      // Walk off the OUTSIDE of a top corner rather than pinning the running
      // ninja against a vertical side on the next substep. This does not bypass
      // frontal walls: it applies only when moving outward from an actual lip.
      if (walkingOffTopLip(obj, previouslyGrounded)) continue;
      const n = hit.normal;
      found = true;
      const vn = p.vx * n.x + p.vy * n.y,
        impact = p.vy;
      // Death first, then consider a roll; a high fall is never survivable by rolling.
      if (n.y < -0.88 && hit.depth < 7 && lethalLanding(impact, n, previouslyGrounded)) {
        die('impact', true);
        return;
      }
      if (
        n.y < -0.88 &&
        hit.depth < 7 &&
        !previouslyGrounded &&
        impact > COMBAT.autoRollMinImpact &&
        (p.rollRequest > 0 || Math.abs(p.vx) >= COMBAT.autoRollMinHorizontal)
      )
        beginLandingRoll(impact);
      p.x += n.x * (hit.depth + 0.025);
      p.y += n.y * (hit.depth + 0.025);
      if (vn < 0) {
        const taut = p.rope && Math.hypot(p.x - p.rope.x, p.y - p.rope.y) >= p.rope.length - 5;
        const rebound = taut && Math.abs(n.x) > 0.58 && vn < -55 ? 0.42 : 0;
        p.vx -= vn * (1 + rebound) * n.x;
        p.vy -= vn * (1 + rebound) * n.y;
      }
      if (vn < 0) {
        if (!previouslyGrounded) thump(obj, p, -vn);
        // Put a shoulder to it.
        if (obj.heavy && Math.abs(n.x) > 0.6) obj.vx -= n.x * 6;
      }
      if (n.y < -0.4) {
        grounded = true;
        groundObject = obj;
        groundNormal = n;
        if (obj.life !== undefined && obj.life === 0) obj.life = 0.001;
      }
      if (Math.abs(n.x) > 0.74 && n.y > -0.45) {
        wall = n.x > 0 ? -1 : 1;
        wallMaterial = obj.material || null;
        wallNormal = n;
      }
    }
    if (!found) break;
  }
  // A slightly extended probe preserves contact without forcing the avatar into a wall.
  if (!grounded || !wall)
    for (const obj of shapes) {
      if (walkingOffTopLip(obj, previouslyGrounded)) continue;
      const probe = circlePoly(p.x, p.y, p.r + 1.35, obj.poly, obj.bounds);
      if (!probe) continue;
      const n = probe.normal;
      if (!grounded && n.y < -0.4 && (previouslyGrounded || (p.vy >= -4 && p.vy < 85))) {
        grounded = true;
        groundObject = obj;
        groundNormal = n;
      }
      if (!wall && Math.abs(n.x) > 0.74 && n.y > -0.45) {
        wall = n.x > 0 ? -1 : 1;
        wallMaterial = obj.material || null;
        wallNormal = n;
      }
    }
  for (const obj of [...world.oneways, ...world.springs]) {
    if (p.dropThroughT > 0 && (obj === p.dropSource || (obj.rail && obj.rail === p.dropSource?.rail))) continue;
    const poly = obj.poly,
      front = obj.front || { x: 0, y: -1 };
    const edge = { x: poly[1].x - poly[0].x, y: poly[1].y - poly[0].y },
      len = Math.hypot(edge.x, edge.y);
    const tangent = { x: edge.x / len, y: edge.y / len },
      off = { x: p.x - poly[0].x, y: p.y - poly[0].y };
    const along = off.x * tangent.x + off.y * tangent.y,
      signed = off.x * front.x + off.y * front.y;
    const toward = p.vx * front.x + p.vy * front.y;
    if (
      along >= -p.r * 0.5 &&
      along <= len + p.r * 0.5 &&
      signed >= p.r - 8 &&
      signed < p.r + Math.max(4, Math.abs(toward) * DT * 2) &&
      toward <= 0 // zero counts: that is somebody standing still on it
    ) {
      if (front.y < -0.88 && Math.abs(p.r - signed) < 8 && lethalLanding(p.vy, front, previouslyGrounded)) {
        die('impact', true);
        return;
      }
      if (
        front.y < -0.88 &&
        Math.abs(p.r - signed) < 8 &&
        !previouslyGrounded &&
        p.vy > COMBAT.autoRollMinImpact &&
        (p.rollRequest > 0 || Math.abs(p.vx) >= COMBAT.autoRollMinHorizontal)
      )
        beginLandingRoll(p.vy);
      const correction = p.r - signed + 0.025;
      p.x += front.x * correction;
      p.y += front.y * correction;
      p.vx -= toward * front.x;
      p.vy -= toward * front.y;
      if (front.y < -0.55) {
        grounded = true;
        groundObject = obj;
        groundNormal = front;
      }
    }
  }
  p.onGround = grounded;
  p.wall = wall;
  p.wallMaterial = wallMaterial;
  p.wallNormal = wallNormal;
  p.groundObject = groundObject;
  p.groundNormal = groundNormal;
  if (grounded) {
    p.airJumpCharge = (p.doubleJump ? 1 : 0) + FIGHTERS[p.who].hop.again;
    if (!previouslyGrounded && p.airTime > 0.05) {
      p.landT = 0.05;
      // Landing cancels the remaining *recovery*, not an active blade sweep.
      // Players can immediately slash out of a jump or a landing roll.
      p.slashCD = Math.min(p.slashCD, p.slash);
    }
    p.coyote = 0.145;
    p.fallApexY = p.y;
    p.airTime = 0;
  }
  if (wall) {
    p.lastWall = wall;
    p.wallCoyote = 0.105;
  }
}

export function updateMovers(dt) {
  for (const m of world.movers) {
    if (moveContraption(m, dt)) continue;
    m.phase += dt * m.speed;
    const t = (1 - Math.cos(m.phase * TAU * 0.5)) * 0.5;
    let target = { x: lerp(m.a.x, m.b.x, t) - m.a.x, y: lerp(m.a.y, m.b.y, t) - m.a.y };
    m.delta = { x: target.x - m.offset.x, y: target.y - m.offset.y };
    m.offset = target;
    m.poly = m.refPoly.map((z) => ({ x: z.x + target.x, y: z.y + target.y }));
    m.bounds = polygonInfo(m.poly);
  }
}

// The cowboy can also hold towards a wall and ↑, and go up it hand over hand.
const CLIMB = 82;
function climbWall(input) {
  const holding = input && keys.has('ArrowUp') && !p.onGround && !p.rope && !unseen() && p.staggerT <= 0;
  if (holding && p.wall === input && p.wallMaterial !== 'slick' && p.wallNormal && p.vy > -CLIMB - 40) {
    let up = { x: p.wallNormal.y, y: -p.wallNormal.x };
    if (up.y > 0) up = { x: -up.x, y: -up.y };
    p.vx = up.x * CLIMB + input * 6;
    p.vy = up.y * CLIMB;
    p.wallGrip = true;
    p.climbing = 0.1;
    p.jumpActive = false;
    p.fallApexY = p.y;
    return true;
  }
  if (p.climbing > 0 && holding && !p.wall) {
    // Over the top.
    p.climbing = 0;
    p.vy = -205;
    p.vx = input * 80;
  }
  return false;
}
export function applyKatanaGrip(input) {
  if (p.mount) {
    p.wallGrip = false;
    return;
  }
  if (has('guns') && climbWall(input)) return;
  p.wallGrip = !!(
    !unseen() &&
    p.wall &&
    !p.onGround &&
    !p.rope &&
    p.wallMaterial !== 'slick' &&
    input === p.wall &&
    p.wallNormal &&
    p.vy >= -30
  );
  if (!p.wallGrip) return;
  // Angled walls would otherwise pull away from the ninja during descent.
  // A braced katana cancels only velocity separating from the supporting surface.
  const separating = p.vx * p.wallNormal.x + p.vy * p.wallNormal.y;
  if (separating > 0) {
    p.vx -= p.wallNormal.x * separating;
    p.vy -= p.wallNormal.y * separating;
  }
  // A katana can brace against vertical or angled surfaces. Tangential fall
  // speed is capped; releasing the arrow restores normal gravity.
  let tangent = { x: -p.wallNormal.y, y: p.wallNormal.x };
  if (tangent.y < 0) {
    tangent.x *= -1;
    tangent.y *= -1;
  }
  let along = p.vx * tangent.x + p.vy * tangent.y;
  if (along > PHYS.gripSlide) {
    p.vx -= tangent.x * (along - PHYS.gripSlide);
    p.vy -= tangent.y * (along - PHYS.gripSlide);
  }
  // Controlled descent always resets impact height; not a freefall.
  p.fallApexY = p.y;
}

export function surfaceFriction() {
  if (!p.onGround) return p.groundMu || PHYS.surfaces.stone;
  const mat = p.groundObject?.material;
  if (mat === 'slick' || mat === 'ice') return PHYS.surfaces.ice;
  if (p.groundObject?.life !== undefined) return PHYS.surfaces.crumble;
  if (p.groundObject?.delta || p.groundObject?.phase !== undefined) return PHYS.surfaces.metal;
  return PHYS.surfaces.stone;
}

// The input layer calls this only on a fresh direction press, not key repeat.
// Another direction, an expired tap, or a disabled movement state resets it.
export function registerDashTap(dir) {
  if (!p || p.dead || game.state !== 'playing' || ![-1, 1].includes(dir)) return false;
  if (p.swordHeld || unseen() || p.rope || p.batCarrier || p.heldDog) {
    p.lastDashDir = 0;
    return false;
  }
  const doubled = p.lastDashDir === dir && game.sceneTime - p.lastDashTap <= DASH.doubleTapWindow;
  p.lastDashDir = dir;
  p.lastDashTap = game.sceneTime;
  if (!doubled) return false;
  if (has('mind') && blink(dir, 0)) return true;
  if (ride()?.always) return false;
  // Every independent double tap triggers: no hidden cooldown or cooldown gate.
  p.dashStartup = DASH.startup;
  // A blow that has landed need not be stood and admired.
  if (paceOf().dash > 1 && p.move && phaseOf(p.move, moveTime()).name === 'recover') {
    p.move = null;
    p.slash = p.slashCD = 0;
  }
  p.sneaking = false;
  p.dashDir = dir;
  p.dashCooldown = 0;
  p.dashActive = 0;
  p.lastDashDir = 0;
  p.face = dir;
  return true;
}

export function updateDash(dt) {
  p.dashCooldown = Math.max(0, (p.dashCooldown || 0) - dt);
  if (p.dashActive > 0) p.dashActive = Math.max(0, p.dashActive - dt);
  if (p.dashStartup > 0) {
    p.dashStartup = Math.max(0, p.dashStartup - dt);
    if (p.dashStartup === 0 && !p.dead && !unseen() && !p.rope && !p.batCarrier && !p.heldDog) {
      const dir = p.dashDir || p.face;
      // Add to existing velocity; do not zero momentum from slopes or jumps.
      const { run, dash } = paceOf(),
        boost = (p.onGround ? DASH.groundImpulse : DASH.airImpulse) * dash,
        most = PHYS.groundMax * DASH.maxSpeedMultiplier * run;
      p.vx = clamp(p.vx + dir * boost, -most, most);
      p.dashActive = DASH.active;
      p.runCharge = Math.max(p.runCharge, 0.64);
      burst(p.x - dir * 8, p.y + 10, '#b9b5bc', 4, 24);
    }
  }
}

export const FLIP_TIME = 0.46;
export function getPose() {
  if (p.dead) return 'dead';
  if (p.batCarrier) return 'bat-grab';
  if (unseen()) return 'stealth';
  if (p.guardT > 0) return 'guard';
  if (p.crouching || (p.sneaking && p.onGround)) return 'crouch';
  if (p.dashStartup > 0) return 'dash-start';
  if (p.dashActive > 0) return 'dash';
  if (isSliding()) return 'slide';
  if (p.slideExitT > 0 && p.onGround) return 'slide-rise';
  if (p.rollT > 0) return 'roll';
  if (p.doubleJumpFlash > 0) return 'double-jump';
  if (p.wallGrip) return 'grip';
  if (p.slash > 0 && p.strikeStyle === 'lunge') return 'lunge';
  if (p.rope) {
    if (keys.has('ArrowUp') || keys.has('ArrowDown')) return 'rope-climb';
    return 'rope-swing';
  }
  if (!p.onGround) {
    return p.vy > 65 ? 'fall' : 'rise';
  }
  if (p.landT > 0.065) return 'land';
  const horizontal = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
  if (Math.abs(p.vx) < 12) return 'idle';
  if (!horizontal || horizontal * p.vx < 0) return 'brake';
  return 'run';
}

export function updateAnimation(dt) {
  const next = getPose();
  if (p.anim.state !== next) {
    p.anim.previous = p.anim.state;
    p.anim.state = next;
    p.anim.t = 0;
    p.anim.blend = 0;
  } else p.anim.t += dt;
  p.anim.blend = clamp((p.anim.blend || 0) + dt * 7.7, 0, 1);
  p.pose = next;
  p.footT += (p.climbing > 0 ? 95 : Math.abs(p.vx)) * dt * 0.055;
}

export function updatePlayer(dt) {
  p.dropThroughT = Math.max(0, (p.dropThroughT || 0) - dt);
  p.edgeDepartureT = Math.max(0, (p.edgeDepartureT || 0) - dt);
  if (p.dropSource) {
    const b = p.dropSource.bounds || polygonInfo(p.dropSource.poly);
    if (p.y - p.r > b.maxY + 3) p.dropSource = null;
    else if (p.dropThroughT === 0) p.dropThroughT = DT; // Prevent re-landing before feet clear the shelf.
  }
  if (p.dead) {
    updateDeathRagdoll(dt);
    p.deadT = Math.max(0, p.deadT - dt);
    return;
  }
  updateSword(dt);
  updateHands(dt);
  updateAltWeapons(dt);
  p.landT = Math.max(0, p.landT - dt);
  p.ropeWallDescent = Math.max(0, p.ropeWallDescent - dt);
  updateSpecials(dt);
  p.inv = Math.max(0, p.inv - dt);
  p.transformGrace = Math.max(0, p.transformGrace - dt);
  p.spawnGrace = Math.max(0, p.spawnGrace - dt);
  p.jumpLock = Math.max(0, p.jumpLock - dt);
  p.coyote = Math.max(0, p.coyote - dt);
  p.wallCoyote = Math.max(0, p.wallCoyote - dt);
  p.climbing = Math.max(0, (p.climbing || 0) - dt);
  p.rollT = Math.max(0, p.rollT - dt);
  const wasSliding = p.slideT > 0;
  // A slide lasts as long as the ground keeps falling away, and then runs out as usual.
  if (!(isSliding() && p.vy > 45)) p.slideT = Math.max(0, p.slideT - dt);
  p.slideCooldown = Math.max(0, p.slideCooldown - dt);
  p.slideExitT = Math.max(0, (p.slideExitT || 0) - dt);
  if (wasSliding && p.slideT <= 0 && p.onGround && !p.dead) {
    // Visual stand-up flows directly into the SAME running velocity.
    p.slideExitT = SLIDE.popDuration;
    p.runCharge = Math.max(p.runCharge, 0.72);
  }
  if (p.slideT <= 0 || !p.onGround) p.slideAttack = false;
  p.doubleJumpFlash = Math.max(0, (p.doubleJumpFlash || 0) - dt);
  p.rollRequest = Math.max(0, p.rollRequest - dt);
  p.birdSlow = Math.max(0, p.birdSlow - dt);
  p.exposureCooldown = Math.max(0, (p.exposureCooldown || 0) - dt);
  if (p.exposureCooldown <= 0 && !p.dead) p.vitality = Math.min(100, p.vitality + 4 * dt);
  if (p.ropeCast) p.ropeCast.life = Math.max(0, p.ropeCast.life - dt);
  p.ropePending = Math.max(0, (p.ropePending || 0) - dt);
  // A bat carries the ninja via an anchored pose. Attacks still animate, and
  // striking the bat releases the player instead of creating a frozen state.
  if (p.batCarrier?.alive && p.batCarrier.carrying) {
    p.onGround = false;
    p.airTime += dt;
    p.fallApexY = Math.min(p.fallApexY, p.y);
    p.pose = 'bat-grab';
    updateAnimation(dt);
    return;
  }
  const holdingDog = world.dogs?.find((d) => d.alive && d.latched && p.heldDog === d);
  if (!holdingDog) p.heldDog = null;
  updateDash(dt);
  if (p.onGround && p.groundObject?.delta) {
    p.x += p.groundObject.delta.x;
    p.y += p.groundObject.delta.y;
  }
  if (p.onGround) carryRound(p.groundObject, p, dt);
  const horizontal = steer((keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0)),
    mount = ride();
  // He faces where he is told to, in the middle of a blow as well: canTurn() has the exceptions.
  // Off a wall he faces the way he is going, whatever is still held, until he comes about.
  // (The wall is still in reach for a moment after he has left it.)
  const settled = p.onGround || p.rope || (p.wall && game.sceneTime - (p.lastWallJumpAt ?? -50) > 0.15);
  if (p.turned && (settled || p.vx * p.face < 20)) p.turned = false;
  p.flipT = settled || p.move || p.hand || p.guardT > 0 ? 0 : Math.max(0, p.flipT - dt);
  if (horizontal && canTurn() && !p.turned) p.face = horizontal;
  // Holding Down makes a controlled, quiet low stance. At speed, the
  // existing slide still takes precedence, and thin platforms still drop.
  // A slide always ends on its feet: Down must be pressed afresh to crouch.
  if (!keys.has('ArrowDown')) p.slideSpent = false;
  p.crouching = keys.has('ArrowDown') && !p.slideSpent && p.onGround && !p.rope && !isSliding() && p.guardT <= 0;
  if (p.onGround) {
    p.fallApexY = p.y;
    p.airTime = 0;
  } else {
    p.fallApexY = Math.min(p.fallApexY, p.y);
    p.airTime += dt;
  }
  if (p.jumpLock <= 0) {
    p.runCharge = clamp(
      p.runCharge + (horizontal ? dt / PHYS.runRampSeconds : (-dt / PHYS.runRampSeconds) * 0.72),
      0,
      1,
    );
    const mu = surfaceFriction();
    p.groundMu = mu;
    // Run-up is gradual; reversing direction plants the feet and brakes harder.
    const traction = p.onGround ? clamp(0.38 + 0.82 * mu, 0.35, 1.14) : 1;
    const stealthScale = unseen()
      ? STEALTH_SPEED_SCALE
      : p.staggerT > 0
        ? 0.2
        : p.guardT > 0
          ? 0.35
          : p.sneaking
            ? 0.62
            : p.crouching
              ? 0.46
              : p.charge > 0 || p.handCharge > 0
                ? 0.6
                : 1;
    const dogControl = holdingDog ? 0.5 : 1,
      nimble = paceOf();
    const accel =
      (p.onGround
        ? PHYS.groundAccel * (0.58 + 0.42 * Momentum.smooth(p.runCharge)) * traction
        : PHYS.airAccel * FIGHTERS[p.who].hop.reach) *
      stealthScale *
      dogControl *
      nimble.quick *
      (TUNING.horizontalControl / 100);
    const normalMax =
      (mount ? PHYS.groundMax * mount.speed : p.onGround ? PHYS.groundMax : PHYS.airMax * FIGHTERS[p.who].hop.reach) *
      stealthScale *
      (p.birdSlow > 0 ? 0.62 : 1) *
      dogControl *
      nimble.run;
    const maxSpeed =
      normalMax + (p.dashActive > 0 || p.dashStartup > 0 ? PHYS.groundMax * (DASH.maxSpeedMultiplier - 1) : 0);
    if (p.onGround && !p.rope && p.groundNormal.y < -0.4) {
      // Drive along the actual support edge. The same equations work for stone,
      // ice, flat floors and every ramp angle, even transformed room geometry.
      // Input points along a normalized tangent so rising terrain never behaves
      // like a vertical wall or stops all horizontal motion.
      const sliding = isSliding();
      const friction = sliding
        ? mu <= PHYS.surfaces.ice + 0.02
          ? SLIDE.iceDrag
          : SLIDE.stoneDrag
        : PHYS.dragBase + PHYS.dragScale * mu;
      Momentum.groundMotion(
        p,
        p.groundNormal,
        sliding ? 0 : horizontal,
        accel * (horizontal * p.vx < 0 ? 1 + mu * 0.68 : 1),
        maxSpeed,
        friction,
        dt,
        sliding,
      );
    } else if (p.rope && !p.onGround) {
      // While attached, steering is a TANGENTIAL force in Momentum.swing().
      // Never clip existing pendulum velocity to the much lower running-speed cap.
      // When the line is slack, air control can add velocity without erasing
      // the extra speed earned from an earlier rope swing.
      if (horizontal) {
        const endpoint = ropeEndpoint(p.rope);
        const freeLength = Math.max(20, p.rope.length - ropeSpent(p.rope));
        const stretched = distance(p, endpoint) >= freeLength - 3;
        if (!stretched) {
          const next = p.vx + horizontal * accel * dt;
          p.vx = Math.abs(p.vx) > maxSpeed && Math.sign(p.vx) === horizontal ? next : clamp(next, -maxSpeed, maxSpeed);
        }
      } else if (distance(p, ropeEndpoint(p.rope)) < Math.max(20, p.rope.length - ropeSpent(p.rope)) - 3) {
        p.vx = Momentum.drag(p.vx, PHYS.airDrag, dt);
      }
    } else if (horizontal) {
      const reversal = p.onGround && horizontal * p.vx < 0 ? 1 + mu * 0.68 : 1;
      // Overspeed after releasing a rope swing is conserved until friction
      // or an opposing input reduces it. An ordinary movement cap isn't a brake.
      const next = p.vx + horizontal * accel * reversal * dt;
      p.vx = Math.abs(p.vx) > maxSpeed && Math.sign(p.vx) === horizontal ? p.vx : clamp(next, -maxSpeed, maxSpeed);
    } else {
      const drag = p.onGround ? PHYS.dragBase + PHYS.dragScale * mu : PHYS.airDrag;
      p.vx = Momentum.drag(p.vx, drag, dt);
      if (p.onGround && Math.abs(p.vx) < 3) p.vx = 0;
    }
    // Smoothly ease dash excess back to the regular running cap while the
    // direction stays held. Never snap momentum down in one physics frame.
    if (
      horizontal !== 0 &&
      p.dashActive <= 0 &&
      p.dashStartup <= 0 &&
      p.onGround &&
      !p.rope &&
      horizontal === p.dashDir &&
      Math.abs(p.vx) > normalMax
    ) {
      p.vx = horizontal * (normalMax + (Math.abs(p.vx) - normalMax) * Math.exp(-DASH.overspeedDecay * dt));
    }
    if (!p.rope && game.sceneTime - (p.lastWallJumpAt ?? -50) < 1.0)
      p.vx = clamp(p.vx, -PHYS.wallChainTerminal, PHYS.wallChainTerminal);
    // Rope swing impulses and wall collisions must not bypass stealth's speed limit.
    if (unseen()) p.vx = clamp(p.vx, -PHYS.airMax * STEALTH_SPEED_SCALE, PHYS.airMax * STEALTH_SPEED_SCALE);
    if (holdingDog) {
      const target = dogDragTarget();
      holdingDog.dragTarget = target;
      if (target) {
        const pull = Math.sign(target.x - p.x);
        // A steady tug toward danger, still resistible with player controls.
        p.vx = clamp(p.vx + pull * (p.onGround ? 430 : 280) * dt, -maxSpeed, maxSpeed);
        if (!p.onGround && target.y < p.y - 45) p.vy -= Math.min(175, (p.y - target.y) * 0.34) * dt;
      } else p.vx = clamp(p.vx, -maxSpeed, maxSpeed);
    }
  }
  grabRope();
  if (game.jumpRequest) {
    p.jumpBufferT = 0.13;
    game.jumpRequest = false;
  }
  p.jumpBufferT = Math.max(0, (p.jumpBufferT || 0) - dt);
  if (p.jumpBufferT > 0) {
    let jumped = false;
    if (p.slideT > 0) {
      p.slideT = 0;
      p.slideAttack = false;
    }
    if (p.rope) {
      leaveRope(horizontal);
      jumped = true;
    } else if (p.onGround || p.coyote > 0) {
      p.wingTop = null;
      // Off a rising slope, the climb goes into the jump.
      const climb = p.onGround ? Math.min(0, p.vy) * 0.55 : 0;
      p.vy =
        climb -
        PHYS.jumpSpeed *
          (mount?.jump || FIGHTERS[p.who].hop.jump) *
          (unseen() ? STEALTH_JUMP_SCALE : 1) *
          (holdingDog ? Math.SQRT1_2 : 1);
      p.jumpAge = 0;
      p.jumpActive = true;
      p.onGround = false;
      p.coyote = 0;
      p.fallApexY = Math.min(p.fallApexY, p.y);
      jumped = true;
    } else if (mount ? mount.flies : has('charm') && !unseen()) {
      // Wings, his own or the dragon's: once a press, as often as he likes.
      if (flap(mount ? 1.15 : 1)) jumped = true;
    } else if (!mount && !unseen() && (p.wall || p.wallCoyote > 0) && p.wallMaterial !== 'slick') {
      const side = p.wall || p.lastWall;
      // Preserve the component already moving away from this wall, then add
      // the next jump impulse. Quick chains retain speed, up to a generous cap.
      const away = -side;
      const chained = game.sceneTime - (p.lastWallJumpAt ?? -50) < 0.85;
      const currentAway = p.vx * away;
      const impulse = PHYS.wallJumpBoost * (chained ? 1.26 : 1) * (horizontal === side ? 0.79 : 1);
      const outgoing = Math.min(PHYS.wallChainTerminal, Math.max(82, currentAway + impulse));
      p.vx = away * outgoing;
      const desired = -PHYS.wallJumpSpeed * (holdingDog ? Math.SQRT1_2 : 1);
      p.vy = Math.max(-PHYS.wallChainTerminal, Math.min(desired, p.vy - (chained ? 165 : 65)));
      p.lastWallJumpAt = game.sceneTime;
      if (!p.move) p.face = away;
      p.turned = true;
      p.jumpAge = 0;
      p.jumpActive = true;
      p.jumpLock = horizontal === -side ? 0.065 : 0.025;
      // The psychic goes further off a wall than anyone.
      if (has('mind')) Object.assign(p, { vx: away * Math.max(300, outgoing * 1.35), vy: p.vy * 1.32, jumpLock: 0.12 }); // prettier-ignore
      p.wall = 0;
      p.wallGrip = false;
      p.wallCoyote = 0;
      p.fallApexY = Math.min(p.fallApexY, p.y);
      jumped = true;
    } else if (!unseen() && !mount && p.airJumpCharge > 0) {
      p.airJumpCharge--;
      p.vy = -PHYS.jumpSpeed * 0.91 * (holdingDog ? Math.SQRT1_2 : 1);
      p.onGround = false;
      p.jumpAge = 0;
      p.jumpActive = true;
      p.fallApexY = p.y;
      p.doubleJumpFlash = 0.25;
      // Heels over head, and whatever he was throwing goes round with him.
      const flips = FIGHTERS[p.who].hop.again > 0;
      if (flips) p.vx = horizontal ? horizontal * Math.max(Math.abs(p.vx), 190) : p.vx;
      burst(p.x, p.y + 8, '#d7d2f5', 10, 75);
      jumped = true;
      if (flips)
        Object.assign(p, { hand: null, flipT: FLIP_TIME, flipDir: horizontal && horizontal !== p.face ? -1 : 1 });
    }
    if (jumped) {
      p.jumpBufferT = 0;
      // Now and then, for no reason but style. Chosen by the clock, so replays choose the same.
      const chance = (Math.imul(game.tickNo + 1, 2654435761) >>> 24) / 256;
      if (
        !unseen() &&
        !has('mind') &&
        !has('charm') &&
        !mount &&
        !holdingDog &&
        !p.hand &&
        !p.move &&
        chance < (p.turned ? 0.45 : 0.28)
      ) {
        p.flipT = FLIP_TIME;
        p.flipDir = p.turned || chance < 0.09 ? -1 : 1;
      }
    }
  }
  if (p.ropePending > 0 && !p.onGround && !p.rope && !p.heldDog) throwRope();
  p.jumpAge += dt;
  // Immediate, continuous gravity on walk-off, jump, and rope release.
  // Gravity only affects vertical acceleration. Horizontal velocity persists
  // through the edge until air steering, drag or terrain interaction changes it.
  const edgeEase = p.edgeDepartureT > 0 && !p.rope && p.vy >= 0 ? 1 - 0.48 * (p.edgeDepartureT / 0.12) : 1;
  const gravity =
    PHYS.gravityCoefficient *
    (!p.rope && !(p.plungeUntil > game.sceneTime) ? FIGHTERS[p.who].hop.float : 1) *
    edgeEase *
    (game.jumpHeld && p.jumpActive && p.vy < 0 && p.jumpAge < 0.24 ? PHYS.gravityHold : PHYS.gravityRelease);
  const wasOnGround = p.onGround;
  if (p.onGround) p.gliding = false;
  if (!p.onGround || p.rope) {
    // Gravity is a pure vertical acceleration. Never modify vx here.
    // Contact normals and left/right input exclusively own grounded motion.
    p.vy = Momentum.gravity(p.vy, gravity, dt, PHYS.terminalSpeed);
    glide(dt);
  }
  for (let sub = 0; sub < 3; sub++) {
    p.x += (p.vx * dt) / 3;
    p.y += (p.vy * dt) / 3;
    passPlayer(horizontal);
    resolveCollisions();
    if (p.dead) break;
    applyKatanaGrip(horizontal);
  }
  if (!p.dead) {
    if (wasOnGround && !p.onGround && !p.rope && !p.jumpActive && !p.dropThroughT && p.vy >= 0 && Math.abs(p.vx) > 20) {
      // At the final few pixels of a ledge, preserve horizontal velocity and
      // ease into gravity; never stick the character artificially to the rim.
      p.edgeDepartureT = 0.12;
    }
    if (p.onGround) p.edgeDepartureT = 0;
    if (!p.onGround) {
      p.slideT = 0;
      p.slideAttack = false;
    }
    updateRope(dt);
    if (unseen()) {
      const cap = PHYS.airMax * STEALTH_SPEED_SCALE;
      p.vx = clamp(p.vx, -cap, cap);
      p.wallGrip = false;
    }
    if (p.onGround) p.jumpActive = false;
    updateAnimation(dt);
  }
  if (p.x < -60 || p.x > world.w + 60 || p.y < -100 || p.y > world.h + 70) die('out of bounds');
}
