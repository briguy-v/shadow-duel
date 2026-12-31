import { clamp, distance, lerp } from '../core/math.js';
import { die, markClear } from '../core/session.js';
import { barrierUp, game, hidden, p, world } from '../core/state.js';
import { burst, shake } from '../draw/effects.js';
import { handHits } from '../fight/karate.js';
import { updatePlayerArrows } from '../fight/ranged.js';
import { shieldRadius } from '../fight/specials.js';
import { award } from '../fight/style.js';
import { deflectedHitsEnemy, parryProjectile, slashHits, slashObject } from '../fight/sword.js';
import { focus, hurtThrall, thrall } from '../fight/thrall.js';
import { updateThrownSword } from '../fight/thrown-sword.js';
import { updateBats, updateDemons, updateDogs } from '../foes/beasts.js';
import { updateBoss } from '../foes/boss.js';
import { updateKing } from '../foes/cyclops.js';
import { navAim } from '../foes/nav.js';
import { updateNinjas } from '../foes/ninjas.js';
import { eyeBeamEndpoint, playerAtUntouchedSpawn, pointToSegment, raiseAlert, sightClear } from '../foes/senses.js';
import { circlePoly, pointInSolid } from './collision.js';
import { updateContraptions } from './contraptions.js';
import { feedLight } from './endless.js';
import {
  openCrate,
  updateBowPickups,
  updateCourier,
  updateDojos,
  updateEscort,
  updateNinjaKeys,
  updatePressurePuzzle,
} from './missions.js';
import { exitObjectiveStatus } from './quest.js';

// `dt` is the world's time; `mine` is the player's, which differs while time is slowed.
export function updateObjects(dt, mine = dt) {
  updateCourier(dt);
  updateEscort(dt);
  updateNinjaKeys(dt);
  updateBowPickups(dt);
  updatePressurePuzzle(dt);
  updateDojos(dt);
  for (const t of world.bowTargets) {
    if (!t.from || t.hit) continue;
    const k = 0.5 - 0.5 * Math.cos(game.worldTime * t.pace);
    t.x = t.from.x + (t.to.x - t.from.x) * k;
    t.y = t.from.y + (t.to.y - t.from.y) * k;
  }
  for (const box of world.crates) {
    if (!box.alive) continue;
    if (slashHits(box, 9) || handHits(box)) openCrate(box);
  }
  for (const g of world.gold) {
    if (!g.got && !p.dead && Math.min(distance(p, g), distance(focus(), g)) < p.r + 17) {
      g.got = true;
      game.bank++;
      feedLight();
      game.time = Math.min(world.initialTime, game.time + 1.6);
      burst(g.x, g.y, '#f5cf3e', 4, 45);
    }
  }
  if (
    world.mainGold &&
    !world.mainGold.got &&
    !p.dead &&
    Math.min(distance(p, world.mainGold), distance(focus(), world.mainGold)) < p.r + 23
  ) {
    world.mainGold.got = true;
    world.mainGoldCollected = true;
    game.bank += 10;
    burst(world.mainGold.x, world.mainGold.y, '#ffd76a', 34, 170);
    if (world.quest) award('THE STAR', 120);
    shake(3);
  }
  world.exitObjective = exitObjectiveStatus();
  // In a level of somebody's own, style is the other way to win. In ours it is worth all the keys.
  if (!world.quest && world.style.won && !world.exitObjective.done)
    world.exitObjective = { done: true, label: 'WON ON STYLE' };
  world.unlocked = !world.sandbox && world.exitObjective.done;
  if (world.unlocked && world.quest && !world.told) {
    world.told = true;
    game.notice = { text: 'PORTAL OPENED', t: 2.4 };
    burst(world.exit.x, world.exit.y - 8, '#6ff0c9', 30, 190);
    shake(3);
  }
  if (world.unlocked && !p.dead && distance(p, world.exit) < 26) markClear();
  for (const m of world.mines) {
    if (!m.active) continue;
    if (!p.dead && distance(p, m) < p.r + 6) die('mine');
  }
  for (const d of world.drones) {
    if (!d.alive) continue;
    d.phase += dt * (d.speed * 0.88);
    let t = (1 - Math.cos(d.phase * Math.PI)) * 0.5;
    const bx = lerp(d.a.x, d.b.x, t),
      by = lerp(d.a.y, d.b.y, t);
    const alerted = !p.dead && !hidden() && distance(d, p) < 205 && sightClear(d, p);
    d.cool = (d.cool ?? 1.15) - dt;
    d.mode = d.mode || 'path';
    d.sees = alerted;
    if (alerted && d.alert > 0.13) raiseAlert('eye', p);
    if (hidden()) d.alert = 0;
    d.alert = clamp((d.alert || 0) + (alerted ? dt * 0.95 : -dt * 0.72), 0, 1);
    // Sentry lasers have a long, visible acquisition cue. The eye follows
    // the player initially, then locks its target for the final 0.14 seconds
    // before firing a beam. Once locked, the player can dodge the fixed ray.
    if ((d.laserCharge || 0) > 0) {
      d.laserCharge = Math.max(0, d.laserCharge - dt);
      if (d.laserCharge > 0.14 && !p.dead && !hidden()) {
        d.laserAim = { x: p.x + p.vx * 0.075, y: p.y + p.vy * 0.035 };
      }
      if (d.laserCharge === 0) {
        const end = eyeBeamEndpoint(d, d.laserAim || p);
        world.bullets.push({
          x: d.x,
          y: d.y,
          life: 0.34,
          r: 4,
          laser: true,
          a: { x: d.x, y: d.y },
          b: end,
          fromEye: true,
        });
        d.cool = 1.35;
        d.laserAim = null;
        burst(d.x, d.y, '#e65e6c', 8, 48);
      }
    }
    let targetX = bx,
      targetY = by;
    if (d.alert > 0.4) {
      d.mode = d.laserCharge > 0 ? 'laser-charge' : 'chase';
      targetX = lerp(bx, clamp(p.x + p.vx * 0.1, bx - 45, bx + 45), Math.min(0.6, d.alert * 0.56));
      targetY = lerp(by, clamp(p.y + p.vy * 0.08, by - 34, by + 34), Math.min(0.6, d.alert * 0.56));
      if (d.cool <= 0 && alerted && !(d.laserCharge > 0)) {
        // Alternate a visible eye bolt and a telegraphed line laser.
        d.shotMode = (d.shotMode || 0) + 1;
        if (d.shotMode % 2 === 0) {
          d.laserCharge = 0.58;
          d.laserAim = { x: p.x + p.vx * 0.075, y: p.y + p.vy * 0.035 };
          d.cool = 1.95;
        } else {
          const ang = Math.atan2(p.y + d.vy * 0.03 - d.y, p.x + d.vx * 0.03 - d.x),
            speed = 345;
          world.bullets.push({
            x: d.x,
            y: d.y,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            life: 2.8,
            r: 4,
            eye: true,
          });
          d.cool = 1.35;
        }
      }
    } else d.mode = d.laserCharge > 0 ? 'laser-charge' : 'path';
    const nx = lerp(d.x, targetX, clamp(dt * 4.1, 0, 1)),
      ny = lerp(d.y, targetY, clamp(dt * 4.1, 0, 1));
    if (!pointInSolid(nx, ny, d.r - 2)) {
      d.vx = (nx - d.x) / Math.max(dt, 0.0001);
      d.vy = (ny - d.y) / Math.max(dt, 0.0001);
      d.x = nx;
      d.y = ny;
    } else {
      d.alert = Math.max(0, d.alert - dt * 1.8);
      if (!pointInSolid(bx, by, d.r - 2)) {
        d.x = bx;
        d.y = by;
      }
    }
    if (slashHits(d, d.r)) {
      slashObject(d);
      continue;
    }
    if (!p.dead && distance(p, d) < p.r + d.r - 3) die('drone');
  }
  for (const s of world.saws) {
    if (!s.alive) continue;
    s.phase += dt * s.speed;
    let t = (1 - Math.cos(s.phase * Math.PI)) * 0.5;
    s.x = lerp(s.a.x, s.b.x, t);
    s.y = lerp(s.a.y, s.b.y, t);
    if (!p.dead && distance(p, s) < p.r + 10) die('saw');
  }
  for (const blade of world.bladeRunners) {
    if (!blade.alive) continue;
    blade.phase += dt * blade.speed;
    const tt = (1 - Math.cos(blade.phase * Math.PI)) * 0.5;
    blade.x = lerp(blade.a.x, blade.b.x, tt);
    blade.y = lerp(blade.a.y, blade.b.y, tt);
    blade.angle += dt * 6.8;
    if (!p.dead && distance(p, blade) < p.r + blade.r + 2) die('blade sentry');
  }
  for (const t of world.turrets) {
    if (!t.alive) continue;
    if (slashHits(t, 9)) {
      slashObject(t);
      continue;
    }
    t.cool -= dt;
    const visible = !p.dead && !hidden() && !playerAtUntouchedSpawn() && distance(t, p) < 385 && sightClear(t, p);
    if (hidden()) t.lock = 0;
    t.lock = clamp((t.lock || 0) + (visible ? dt : -dt * 0.9), 0, 0.65);
    // Turret locks are local: only eye drones can raise a group alert.
    if (t.cool <= 0 && visible && t.lock >= 0.55) {
      // Visible half-second aim, then predicted shot; resets target lock on firing.
      const flight = distance(t, p) / 285;
      const dx = p.x + clamp(p.vx * flight * 0.58, -85, 85) - t.x;
      const dy = p.y + clamp(p.vy * flight * 0.37, -70, 70) - t.y;
      const ang = Math.atan2(dy, dx),
        speed = 372;
      world.bullets.push({ x: t.x, y: t.y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, life: 3.2, r: 4 });
      t.cool = 1.95;
      t.lock = 0;
    }
  }
  for (const k of world.rockets) {
    if (!k.alive) continue;
    if (slashHits(k, 10)) {
      slashObject(k);
      continue;
    }
    k.cool -= dt;
    if (k.cool <= 0 && !p.dead && !hidden() && distance(k, p) < 495 && sightClear(k, p)) {
      let a = Math.atan2(p.y + p.vy * 0.15 - k.y, p.x + p.vx * 0.15 - k.x);
      world.missiles.push({ x: k.x, y: k.y, vx: Math.cos(a) * 128, vy: Math.sin(a) * 128, life: 4.3, r: 6 });
      k.cool = 3.5;
    }
  }
  for (const bullet of world.bullets) {
    bullet.life -= dt;
    if (bullet.laser) {
      if (bullet.life < 0.3 && bullet.life > 0.045) {
        if (!p.dead && pointToSegment(p, bullet.a, bullet.b) < p.r + 3 && sightClear(bullet.a, p)) die('sentry laser');
      }
    } else {
      if (bullet.arrow) bullet.vy += bullet.gravity * dt;
      bullet.previousX = bullet.x;
      bullet.previousY = bullet.y;
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      if (!bullet.deflected) parryProjectile(bullet);
      if (deflectedHitsEnemy(bullet)) {
        bullet.life = 0;
        continue;
      }
      if (pointInSolid(bullet.x, bullet.y, 1)) bullet.life = 0;
      const taken = bullet.life > 0 && !bullet.deflected && thrall()?.o;
      if (taken && distance(bullet, taken) < taken.r + bullet.r) {
        bullet.life = 0;
        hurtThrall(taken, bullet);
        continue;
      }
      if (
        !bullet.deflected &&
        bullet.life > 0 &&
        !p.dead &&
        distance(bullet, p) <
          (barrierUp() ? shieldRadius() : bullet.slug && (p.crouching || p.slideT > 0) ? 4 : p.r) + bullet.r - 1
      ) {
        die(
          bullet.fire
            ? 'dragon fire'
            : bullet.slug
              ? 'gunslinger'
              : bullet.star
                ? 'throwing star'
                : bullet.arrow
                  ? 'arrow'
                  : bullet.eye
                    ? 'eye'
                    : 'turret',
        );
        bullet.life = 0;
      }
    }
  }
  world.bullets = world.bullets.filter((o) => o.life > 0);
  for (const r of world.missiles) {
    let target = { x: p.x + p.vx * 0.12, y: p.y + p.vy * 0.12 };
    if (hidden()) {
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.life -= dt;
      continue;
    }
    if (!sightClear(r, target)) {
      const near = navAim(r, target, dt);
      target = { x: near.x, y: near.y };
    }
    const ang = Math.atan2(target.y - r.y, target.x - r.x),
      speed = Math.hypot(r.vx, r.vy);
    const targetV = { x: Math.cos(ang) * speed, y: Math.sin(ang) * speed };
    r.previousX = r.x;
    r.previousY = r.y;
    r.vx = lerp(r.vx, targetV.x, dt * 2.25);
    r.vy = lerp(r.vy, targetV.y, dt * 2.25);
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    r.life -= dt;
    if (!r.deflected) parryProjectile(r);
    if (deflectedHitsEnemy(r)) r.life = 0;
    if (!r.deflected && r.life > 0 && !p.dead && distance(p, r) < (barrierUp() ? shieldRadius() : p.r) + r.r - 1) {
      die('rocket');
      r.life = 0;
    }
    if (pointInSolid(r.x, r.y, 2)) r.life = 0;
  }
  world.missiles = world.missiles.filter((o) => o.life > 0);
  for (const s of world.thwumps) {
    if (!s.alive) continue;
    if (slashHits(s, 14)) {
      slashObject(s);
      continue;
    }
    const oldY = s.y,
      oldTop = oldY - 20;
    const onTop =
      !p.dead && Math.abs(p.x - s.x) < p.r + 16 && p.vy >= -35 && p.y + p.r >= oldTop - 10 && p.y + p.r <= oldTop + 11;
    const nearX = Math.abs(p.x - s.x) < 68,
      below = p.y > s.y + 24;
    if (s.state === 0 && nearX && below && p.y - s.y < 300) {
      s.state = 1;
      s.t = 0;
    }
    if (s.state === 1) {
      s.y += 420 * dt;
      s.t += dt;
      if (s.t > 0.85 || pointInSolid(s.x, s.y + 23, 3)) {
        s.state = 2;
        s.t = 0.7;
      }
    } else if (s.state === 2) {
      s.t -= dt;
      if (s.t <= 0) s.state = 3;
    } else if (s.state === 3) {
      s.x = lerp(s.x, s.base.x, dt * 3);
      s.y = lerp(s.y, s.base.y, dt * 3);
      if (distance(s, s.base) < 2) {
        s.x = s.base.x;
        s.y = s.base.y;
        s.state = 0;
      }
    }
    // The upper face is a proper riding surface. Carry the ninja on both the
    // downward strike and the return without disabling side/bottom crush damage.
    const newTop = s.y - 20;
    if (onTop) {
      p.y = newTop - p.r - 0.08;
      p.vy = s.y - oldY > 0 ? (s.y - oldY) / Math.max(dt, 0.001) : 0;
      p.onGround = true;
      p.groundNormal = { x: 0, y: -1 };
      p.coyote = 0.145;
      p.fallApexY = p.y;
    } else if (!p.dead && Math.abs(p.x - s.x) < p.r + 19 && Math.abs(p.y - s.y) < p.r + 19) {
      const landedTop = p.vy >= 0 && p.y < newTop && p.y + p.r >= newTop - 8;
      if (landedTop) {
        p.y = newTop - p.r - 0.08;
        p.vy = 0;
        p.onGround = true;
        p.coyote = 0.145;
      } else die('crusher');
    }
  }
  for (const b of world.springs) {
    if (p.dropThroughT > 0 && p.dropSource === b) continue;
    const hit = circlePoly(p.x, p.y, p.r + 2, b.poly, b.bounds);
    if (hit && p.vy >= 0 && p.y < b.bounds.center.y) {
      p.vy = -710;
      p.onGround = false;
      p.jumpActive = false;
      b.glow = 0.24;
      burst(p.x, p.y, '#5c9eaa', 7, 90);
    }
    b.glow = Math.max(0, b.glow - dt);
  }
  for (const cc of world.crumbles) {
    if (cc.life > 0) cc.life += dt;
  }
  updateContraptions(dt);
  updateNinjas(dt);
  updateDogs(dt);
  updateDemons(dt);
  updateBats(dt);
  updateKing(dt);
  updateBoss(dt);
  updateThrownSword(mine);
  updatePlayerArrows(mine);
}
