import { PHYS, STEALTH_SPEED_SCALE } from '../core/config.js';
import { has } from '../core/fighters.js';
import { clamp } from '../core/math.js';
import { barrierUp, game, keys, p, unseen, world } from '../core/state.js';
import { burst } from '../draw/effects.js';
import { pointInSolid } from '../room/collision.js';
import { GATE_INKS } from '../room/portals.js';
import { clinching } from './clinch.js';
import { staffSpell } from './druid.js';
import { chainPull, dropGun, keepsWeapon, kitKey, rangeDown, shoots, takeGun } from './heroes.js';
import { startHand } from './karate.js';
import { kitGoes } from './kits.js';
import { aimWeapon, discardBow, takeLongbow } from './ranged.js';
import { award } from './style.js';
import { boot } from './sword.js';

export function grantSpecial(item, at = null) {
  const s = p.specials;
  // Guns fall out on the floor, for whoever knows how to use one.
  if (has('guns') && at && ['shotgun', 'rifle', 'rocketgun', 'twin', 'dual'].includes(item)) {
    dropGun(at.x, at.y, item === 'dual' ? 'twin' : item);
    return true;
  }
  if (item === 'doublejump') {
    p.doubleJump = true;
    p.airJumpCharge = 1;
    burst(p.x, p.y, '#b0a7e1', 16, 90);
    return true;
  }
  if (item === 'portal') {
    p.gatesOwned = true;
    if (p.rangedMode !== 'bow') p.rangedMode = 'gates';
    burst(p.x, p.y, GATE_INKS[0], 12, 90);
    burst(p.x, p.y, GATE_INKS[1], 12, 90);
    return true;
  }
  if (item === 'longbow') return takeLongbow() || grantSpecial('barrier');
  if (['shotgun', 'rifle', 'rocketgun'].includes(item)) {
    if (takeGun(item)) return true;
    item = 'barrier'; // guns are for the one who knows how
  }
  // Two of whatever they carry: pistols for the cowboy, a second chain and scythe.
  if (item === 'dual' && has('guns')) item = 'twin';
  if (item === 'twin') return takeGun('twin') || grantSpecial('barrier');
  if (item === 'dual' && has('chain')) {
    p.twin = true;
    award('TWO SCYTHES', 40);
    burst(p.x, p.y, '#8a879a', 16, 110);
    return true;
  }
  if (item === 'dual' && has('fists')) item = 'barrier';
  if (item === 'shield') item = 'barrier';
  if (item === 'chain' && !has('chain')) item = 'barrier'; // chains are for the one who knows how
  if (item === 'star') {
    s.star.owned = true;
    game.time = Math.min(world.initialTime, game.time + 10);
  } else if (item === 'stealth' || item === 'barrier' || item === 'slow' || item === 'teleport') {
    // Each package is a consumable charge, played in collection order with Q.
    s.queue.pending.push(item);
    s.queue.owned = true;
  } else if (s[item]) {
    s[item].owned = true;
    s[item].charge = 1;
    if (item === 'dual') {
      // Both crate rewards and stolen enemy katanas grant the same five-second stance.
      if (has('fists')) return true;
      if (!keepsWeapon()) p.swordsHeld = Math.min(2, Math.max(1, p.swordsHeld ?? 1) + 1);
      p.swordLost = false;
      activateDualPower();
    }
  } else return false;
  burst(p.x, p.y, '#a4bfc4', 11, 90);
  return true;
}

export const SLOWED = 0.3; // everyone else's pace while the slow-time box runs
export const DUAL_POWER_SECONDS = 5;
const BORROWED = 9; // blows until somebody else's sword is in pieces
export function wearBorrowed() {
  if (!p.borrowed || p.borrowed.left > 0 || p.swordLost || p.move) return;
  Object.assign(p, {
    borrowed: null,
    swordsHeld: 0,
    swordLost: true,
    move: null,
    slash: 0,
    slashCD: 0.1,
    swordHeld: false,
  });
  burst(p.x + p.face * 14, p.y - 8, '#cfd3da', 18, 190);
  award('THAT WAS NOT MINE', 20);
}

export function activateDualPower() {
  const s = p.specials.dual;
  s.owned = true;
  s.active = DUAL_POWER_SECONDS;
  s.charge = 1;
  p.dualEquipped = !unseen() && p.swordsHeld >= 2;
  if (p.dualEquipped) {
    p.rope = null;
    p.ropePending = 0;
    p.ropeCast = null;
  }
}

export function dualReady() {
  return !!(p.dualEquipped && p.swordsHeld >= 2 && p.specials.dual.active > 0);
}

export function takeEnemyKatana(n, blade) {
  if (
    !p ||
    p.dead ||
    !n ||
    !blade ||
    !['shadow', 'boxer'].includes(p.who) || // the rest keep to what they carry
    p.swordsHeld >= 2 ||
    p.rangedMode === 'bow'
  )
    return false;
  if (!blade.grounded || Math.hypot(p.x - blade.x, p.y - blade.y) > p.r + 19) return false;
  // A boxer may fight with what is lying about, until it breaks, but he has to stoop for it. D throws it.
  if (has('fists')) {
    if (p.swordsHeld > 0 || clinching() || p.hand || !keys.has('ArrowDown')) return false;
    p.borrowed = { kind: n.type, left: BORROWED };
    p.hand = null;
    p.handPath = '';
    award('FINDERS KEEPERS', 50);
  } else if (world.bare) {
    n.thrownSword = null;
    burst(blade.x, blade.y, '#cfd3da', 14, 150);
    return true;
  }
  n.thrownSword = null;
  n.swordLost = true;
  n.disarmedByPlayer = true;
  n.throwWindup = 0;
  n.move = null;
  n.guard = 0;
  n.alertT = Math.max(n.alertT, 1.5);
  p.swordsHeld = Math.min(2, p.swordsHeld + 1);
  p.swordLost = false;
  if (p.swordsHeld === 2) activateDualPower();
  burst(p.x, p.y - 7, '#d9e6e7', 13, 95);
  return true;
}

// A precise grounded Down + S guard, followed by an automatic short riposte
// ONLY if a real attack or projectile is parried. Whiffing has recovery.
export function directionalTeleport() {
  const x = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0),
    y = (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0),
    mag = Math.hypot(x, y) || 1;
  const dx = x ? x / mag : y ? 0 : p.face || 1,
    dy = y / mag;
  const size = 200,
    oldX = p.x,
    oldY = p.y;
  for (let length = size; length >= 70; length -= 10) {
    const xx = oldX + dx * length,
      yy = oldY + dy * length;
    if (
      xx < world.playfield.x + 25 ||
      xx > world.playfield.x + world.playfield.width - 25 ||
      yy < 35 ||
      yy > world.playfield.height - 38
    )
      continue;
    const safe = [
      [0, 0],
      [-10, -10],
      [10, -10],
      [-10, 10],
      [10, 10],
    ].every(([ox, oy]) => !pointInSolid(xx + ox, yy + oy, 3));
    if (!safe || world.mines.some((m) => m.active && Math.hypot(m.x - xx, m.y - yy) < 30)) continue;
    p.x = xx;
    p.y = yy;
    p.onGround = false;
    p.groundObject = null;
    p.rope = null;
    p.ropeCast = null;
    p.ropePending = 0;
    p.coyote = 0;
    p.jumpActive = false;
    p.vx = p.vx * 0.75 + dx * 40;
    p.vy = p.vy * 0.6 + dy * 40;
    p.fallApexY = p.y;
    p.transformGrace = 0.25;
    burst(oldX, oldY, '#77b9b4', 18, 115);
    burst(p.x, p.y, '#77b9b4', 18, 115);
    return true;
  }
  return false;
}

export function specialUse(id) {
  if (p.dead || game.state !== 'playing') return;
  const s = p.specials[id];
  if (!s?.owned && !(id === 'queue' && (unseen() || barrierUp()))) return;
  if (id === 'queue') {
    if (unseen() || barrierUp()) {
      p.specials.stealth.active = 0;
      p.specials.barrier.active = 0;
      return;
    }
    if (!s.pending.length) return;
    const next = s.pending[0];
    if (next === 'teleport') {
      if (!directionalTeleport()) return;
      s.pending.shift();
      s.owned = s.pending.length > 0;
      return;
    }
    s.pending.shift();
    const effect = p.specials[next];
    effect.active = effect.duration;
    if (next === 'barrier') {
      p.shieldIntegrity = 1;
      p.shieldImpactCooldown = 0;
    }
    s.owned = s.pending.length > 0;
    if (next === 'stealth') {
      p.dualEquipped = false;
      p.slash = 0;
      p.wallGrip = false;
      p.wallCoyote = 0;
      const cap = PHYS.groundMax * STEALTH_SPEED_SCALE;
      p.vx = clamp(p.vx, -cap, cap);
      for (const n of world.ninjas) n.alertT = 0;
    }
    return;
  }
  if (id === 'dual') {
    // E changes stance, but never pauses or resets the five-second expiry.
    if (unseen() || s.active <= 0 || p.swordsHeld < 2) return;
    p.dualEquipped = !p.dualEquipped;
    if (p.dualEquipped) {
      p.rope = null;
      p.ropePending = 0;
      p.ropeCast = null;
    }
    return;
  }
  // Consumable powers are only activated through the Q queue.
  if (unseen()) return;
  if (id === 'star') {
    if (shoots()) return rangeDown();
    if (boot()) return;
    if (p.rangedMode === 'bow') {
      discardBow();
      return;
    }
    if (p.weaponMode !== 'katana') return;
    if (p.swordLost) return startHand('D');
    if (has('chain')) return chainPull();
    if (has('charm')) return staffSpell();
    if (keepsWeapon()) return kitKey('D');
    if ((has('blade') || has('mind')) && kitGoes('D')) return kitKey('D');
    if (p.swordsHeld <= 0 || p.slash > 0 || p.slashCD > 0 || game.sceneTime < (p.lastSwordThrowAt ?? -1) + 0.14) return;
    // Use the same facing-or-held-arrows direction as every other attack.
    const direction = aimWeapon();
    if (direction.x !== 0) p.face = Math.sign(direction.x);
    p.swordsHeld--;
    p.swordLost = p.swordsHeld === 0;
    p.dualSweep = false;
    p.lastSwordThrowAt = game.sceneTime;
    const speed = 365;
    // Slight upward launch bias keeps the blade flatter without overriding aim.
    world.thrownSwords.push({
      x: p.x + direction.x * 17,
      y: p.y - 7 + direction.y * 12,
      vx: direction.x * speed + p.vx * 0.18,
      vy: direction.y * speed + p.vy * 0.1 - 34,
      angle: Math.atan2(direction.y, direction.x),
      spin: 18 * (direction.x || p.face),
      grounded: false,
      air: 0,
      delay: 0.28,
      hitTargets: [],
      bounces: 0,
      ...(has('mind') && {
        beam: true, // straight out, and home again by itself
        vx: direction.x * 520,
        vy: direction.y * 520,
        spin: 26 * (direction.x || p.face),
        delay: 0,
      }),
    });
    burst(p.x + direction.x * 12, p.y - 7 + direction.y * 8, '#d4d2dc', 4, 38);
    return;
  }
  if (id === 'stealth' || id === 'barrier') return;
  if (s.active > 0 || s.charge < 0.999) return;
  s.active = s.duration;
  s.charge = 0;
  if (id === 'stealth') {
    // Stealth disables all combat and suspends dual stance until toggled again.
    p.dualEquipped = false;
    p.specials.barrier.active = 0;
    p.slash = 0;
    p.dualSweep = false;
    p.wallGrip = false;
    p.wallCoyote = 0;
    const cap = PHYS.groundMax * STEALTH_SPEED_SCALE;
    p.vx = clamp(p.vx, -cap, cap);
    for (const n of world.ninjas) n.alertT = 0;
  }
}

export function updateSpecials(dt) {
  for (const id of ['stealth', 'barrier', 'slow']) {
    // Queue consumables have no persistent 'owned' flag after activation;
    // their live effect must still count down every frame.
    const s = p.specials[id];
    if (s.active > 0) s.active = Math.max(0, s.active - dt);
    // No recharge: only another collected box grants another activation.
  }
  if (p.shieldImpactCooldown > 0) p.shieldImpactCooldown = Math.max(0, p.shieldImpactCooldown - dt);
  const dual = p.specials.dual;
  if (dual.active > 0) {
    dual.active = Math.max(0, dual.active - dt);
    if (dual.active === 0) {
      dual.owned = false;
      p.dualEquipped = false;
      p.dualSweep = false;
      // The timed second blade disappears; a recovered thrown blade may
      // restore the regular sword but may not prolong the dual power-up.
      p.swordsHeld = Math.min(p.swordsHeld, 1);
      p.swordLost = p.swordsHeld === 0;
    }
  }
}

/* KING BOSS — three predictable phases, intentional telegraphs and a melee weak point.
 * No contact-damage while walking; only specific, visible attacks are dangerous. */

export function shieldRadius() {
  const s = p.specials.barrier;
  const fraction = clamp((s.active || 0) / s.duration, 0, 1);
  return (14 + 12 * clamp(p.shieldIntegrity ?? 1, 0, 1)) * (0.82 + 0.18 * fraction);
}

export function absorbShieldHit(reason = 'hit') {
  if (!barrierUp()) return false;
  if (p.shieldImpactCooldown > 0) return true; // one overlapping attack is one impact
  p.shieldImpactCooldown = 0.24;
  p.shieldIntegrity = Math.max(0, (p.shieldIntegrity ?? 1) - 0.17);
  burst(p.x, p.y, '#7ec8d2', 7, 62);

  if (p.shieldIntegrity <= 0.12) p.specials.barrier.active = 0;
  return true;
}
