import { FIGHTERS } from '../../characters/index.js';
import { DT } from '../core/config.js';
import { has } from '../core/fighters.js';
import { clamp, distance, lerp } from '../core/math.js';
import { rand } from '../core/rng.js';
import { game, keys, p, unseen, world } from '../core/state.js';
import { burst } from '../draw/effects.js';
import { circlePoly, nearby, pointInSolid } from '../room/collision.js';
import { claimChainPayload, claimNinjaKeyDrop, openCrate } from '../room/missions.js';
import { isSliding } from '../room/movement.js';
import { fireGate } from '../room/portals.js';
import { renderHUD } from '../ui/hud.js';
import { hostiles } from './druid.js';
import { arrowLands, elfShot, keepsWeapon } from './heroes.js';
import { grantSpecial } from './specials.js';
import { splash } from './splash.js';
import { award } from './style.js';
import { damageArmoredEnemy, segmentDistance, slashObject } from './sword.js';
import { hitCourier } from './thrown-sword.js';

/* Additional weapons — no dependencies. The bow launches ballistic arrows.
 * The bladed chain launches nearly straight with inherited player momentum,
 * uses weighted constrained links and retracts only on a second F press. */
export const ALT_WEAPONS = {
  bow: {
    minSpeed: 405,
    maxSpeed: 710,
    gravity: 335,
    drawTime: 1.45,
    resetTime: 0.12,
    perfectStart: 0.91,
    perfectEnd: 0.97,
    cooldown: 0.27,
  },
  chain: { links: 11, segmentLength: 18, maxWindup: 1.2, throwSpeed: 740, retractRate: 165 },
};

// The elf's own: quicker to draw. A tap only drops an arrow in front of him; how far one goes
// is how far he has drawn it.
const ELF_BOW = {
  ...ALT_WEAPONS.bow,
  minSpeed: 350,
  maxSpeed: 800,
  gravity: 330,
  drawTime: 1.05,
  cooldown: 0.34,
  perfectStart: 0.88,
};
// Out of a box: heavier to draw, and it goes through people. So many arrows.
const LONGBOW = {
  ...ELF_BOW,
  minSpeed: 430,
  maxSpeed: 1080,
  gravity: 210,
  drawTime: 1.25,
  cooldown: 0.42,
  perfectStart: 0.84,
  perfectEnd: 0.98,
  steady: 0.45,
};
export const LONG_ARROWS = 14;
export function takeLongbow() {
  if (!has('bow')) return false;
  p.longbow = (p.longbow || 0) + LONG_ARROWS;
  burst(p.x, p.y - 8, '#8fd08a', 16, 110);
  award('LONGBOW', 40);
  return true;
}
export const bowSpec = () => (!has('bow') ? ALT_WEAPONS.bow : p.longbow > 0 ? LONGBOW : ELF_BOW);
// No two arrows go quite the same way: a snatched one least of all, a full draw nearly true. Running or in the
// air is worse.
function waver(charge) {
  if (!has('bow')) return 0;
  const hurry = 0.22 - 0.15 * charge,
    restless = !p.onGround ? 1.35 : Math.abs(p.vx) > 90 ? 1.2 : 1;
  return (rand() + rand() - 1) * hurry * restless * (bowSpec().steady || 1);
}
const turned = ({ x, y }, a) => ({ x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) });
// F opens gates for the elf as well, though the bow never leaves his hand.
export const gating = () => p.rangedMode === 'gates' || (has('bow') && p.gatesOwned);

export function aimWeapon() {
  const h = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
  const v = (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0);
  if (p.gliding) return { x: h || p.face, y: 0 }; // one hand on the bar
  let x = h || (v ? 0 : p.face),
    y = v;
  const m = Math.hypot(x, y) || 1;
  return { x: x / m, y: y / m };
}

// F holds an acquired ranged tool; D permanently throws a katana.
// New pickups swap F's equipped tool without deleting the unlocked chain.
export function collectBow() {
  // Bows are for the elf. The lab will let anyone try one, with empty hands.
  if (!has('bow') && !world.sandbox) return false;
  if (!p || p.dead || (p.swordsHeld > 0 && !keepsWeapon()) || p.rangedMode === 'bow') return false;
  p.rangedMode = 'bow';
  p.weaponMode = 'bow';
  p.swordHeld = false;
  p.slash = 0;
  p.slashCD = 0;
  p.guardT = 0;
  p.move = null;
  p.hand = null;
  p.weaponHold = false;
  p.bowCharge = 0;
  p.bowResetT = 0;
  burst(p.x, p.y - 8, '#b88e62', 12, 67);
  renderWeaponButtons();
  renderHUD();
  return true;
}

// Discard the bow on D. It remains physically collectible; D can throw the
// player's katana on a later press after the bow has left their hands.
export function discardBow() {
  if (!p || p.rangedMode !== 'bow' || p.dead || has('bow')) return false;
  const dir = aimWeapon();
  p.rangedMode = p.gatesOwned ? 'gates' : p.chainOwned ? 'chain' : 'none';
  p.weaponMode = 'katana';
  p.weaponHold = false;
  p.bowCharge = 0;
  p.bowResetT = 0;
  p.bowCooldown = 0;
  world.bowPickups.push({
    x: p.x + dir.x * 22,
    y: p.y - 12 + dir.y * 8,
    vx: dir.x * 230 + p.vx * 0.35,
    vy: dir.y * 185 - 95 + p.vy * 0.2,
    collected: false,
    settled: false,
    pickupDelay: 0.65,
    discarded: true,
  });
  burst(p.x, p.y - 10, '#b58a60', 6, 46);
  renderWeaponButtons();
  renderHUD();
  return true;
}

export function collectChain() {
  if (!has('chain')) return grantSpecial('barrier'); // for the one who knows how
  if (!p || p.dead) return false;
  p.chainOwned = true;
  p.rangedMode = 'chain';
  p.weaponMode = 'katana';
  p.weaponHold = false;
  p.bowCharge = 0;
  burst(p.x, p.y - 8, '#8a879a', 12, 67);
  renderWeaponButtons();
  renderHUD();
  return true;
}

export function renderWeaponButtons() {
  if (!p) return;
  const label = document.getElementById('weaponModeLabel');
  if (label)
    label.textContent =
      p.rangedMode === 'bow' && !has('bow')
        ? `D DROP BOW · HOLD S TO CHARGE, RELEASE TO FIRE · F ${p.chainOwned ? 'CHAIN' : '—'}`
        : `${p.swordLost ? 'A BLOCK · S HANDS · D FEET · A+S GRAB · A+D SWEEP' : FIGHTERS[p.who].keys} · F ${gating() ? 'GATES (AIM WITH ARROWS)' : p.rangedMode === 'chain' ? 'CHAIN' : 'EMPTY'}`;
  const meter = document.getElementById('bowChargeWrap'),
    fill = document.getElementById('bowChargeFill'),
    value = document.getElementById('bowChargeValue');
  if (meter) {
    meter.hidden = p.rangedMode !== 'bow' || has('bow'); // his is on the combo bar
    if (fill) fill.style.width = (100 * clamp(p.bowCharge / bowSpec().drawTime, 0, 1)).toFixed(1) + '%';
    const perfect = bowPerfectPower();
    meter.classList.toggle('perfect', perfect);
    if (value)
      value.textContent = p.weaponHold
        ? p.bowResetT > 0
          ? 'RESET'
          : perfect
            ? 'PIERCE!'
            : Math.round((100 * p.bowCharge) / bowSpec().drawTime) + '%'
        : 'HOLD S';
  }
  const swordButton = document.querySelector('[data-action="a"]');
  if (swordButton) {
    swordButton.innerHTML = p.rangedMode === 'bow' ? '➶ <kbd>S</kbd> CHARGE' : '刀 <kbd>S</kbd>';
    swordButton.title =
      p.rangedMode === 'bow'
        ? 'Hold S and release near the narrow green band for a piercing arrow'
        : 'S sword, or Muay Thai when unarmed';
  }
  for (const b of document.querySelectorAll('[data-action="ranged"]')) {
    b.innerHTML = gating()
      ? '◎ <kbd>F</kbd> GATE'
      : p.rangedMode === 'chain'
        ? '◉ <kbd>F</kbd> CHAIN'
        : '◌ <kbd>F</kbd>';
    b.title = gating()
      ? 'F opens a gate where you aim'
      : p.rangedMode === 'chain'
        ? 'F casts or retrieves the chain'
        : 'F: collected chain';
    b.setAttribute('aria-label', b.title);
  }
}

export function bowPerfectPower() {
  if (!p || p.bowResetT > 0) return false;
  const fraction = (p.bowCharge || 0) / bowSpec().drawTime;
  return fraction >= bowSpec().perfectStart && fraction <= bowSpec().perfectEnd;
}

export function bowDrawDown() {
  if (
    !p ||
    p.dead ||
    game.state !== 'playing' ||
    unseen() ||
    p.rangedMode !== 'bow' ||
    p.weaponHold ||
    (p.bowCooldown > 0 && !has('bow'))
  )
    return false;
  p.weaponHold = true;
  p.bowCharge = 0;
  p.bowResetT = 0;
  renderWeaponButtons();
  return true;
}

export function bowDrawUp(cancel = false) {
  if (!p || p.rangedMode !== 'bow') return false;
  const wasHolding = p.weaponHold;
  p.weaponHold = false;
  if (!wasHolding) return false;
  if (!cancel && !p.dead && game.state === 'playing') firePlayerBow();
  else {
    p.bowCharge = 0;
    p.bowResetT = 0;
  }
  renderWeaponButtons();
  return true;
}

export function altWeaponDown() {
  if (!p || p.dead || game.state !== 'playing' || unseen()) return;
  // The second F always recalls, including during slide, roll or landing.
  if (p.chain) {
    recallBladeChain();
    return;
  }
  if (gating()) {
    fireGate();
    return;
  }
  if (isSliding() || p.slideT > 0 || p.weaponHold) return;
  if (p.rangedMode === 'chain' && p.chainOwned) {
    startBladeChain();
    castBladeChain();
    renderWeaponButtons();
  }
}

export function altWeaponUp(cancel = false) {
  if (!p) return;
  const held = p.weaponHold;
  p.weaponHold = false;
  // Release never recalls a chain: only the next distinct F press does.
  if (!held) {
    renderWeaponButtons();
    return;
  }
  if (cancel) {
    p.bowCharge = 0;
    renderWeaponButtons();
    return;
  }
  renderWeaponButtons();
}

export function recallBladeChain() {
  if (!p?.chain) return false;
  if (p.chain.mode !== 'retract') {
    p.chain.mode = 'retract';
    p.chain.castVelocity = null;
    p.chain.stuckAt = null;
    renderWeaponButtons();
  }
  return true;
}

export function cancelAltWeapon() {
  if (!p) return;
  p.weaponHold = false;
  p.bowCharge = 0;
  p.bowResetT = 0;
}

export function firePlayerBow() {
  if (!p || p.rangedMode !== 'bow') return false;
  if (has('bow') && p.bowCooldown > 0) {
    // The next arrow is not on the string yet.
    p.bowCharge = 0;
    return false;
  }
  const charge = clamp((p.bowCharge || 0.02) / bowSpec().drawTime, 0, 1);
  const pierce = bowPerfectPower(),
    aim = aimWeapon();
  if (aim.x !== 0) p.face = Math.sign(aim.x);
  // Perfect-release arrow is a straight horizontal shot through enemies ahead,
  // rather than another ballistic arrow. Terrain still blocks it.
  const long = has('bow') && p.longbow > 0,
    dir = pierce ? { x: p.face || 1, y: 0 } : turned(aim, waver(charge));
  const speed = pierce
    ? 1250
    : lerp(bowSpec().minSpeed, bowSpec().maxSpeed, has('bow') ? charge ** 0.8 : Math.sqrt(charge));
  const x = p.x + dir.x * 18,
    y = p.y - 5 + dir.y * 12;
  if (pointInSolid(x, y, 2)) {
    p.bowCooldown = 0.2;
    p.bowCharge = 0;
    return false;
  }
  const ambush = p.sneaking;
  p.sneaking = false;
  const loose = () =>
    world.playerArrows.push({
      x,
      y,
      lastX: x,
      lastY: y,
      vx: dir.x * speed + (pierce ? 0 : p.vx * 0.18),
      vy: pierce ? 0 : dir.y * speed + p.vy * 0.1 - (has('bow') ? 20 : 34),
      life: pierce ? (has('bow') ? 0.42 : 1.3) : 3.6,
      r: 4,
      gravity: bowSpec().gravity,
      angle: Math.atan2(dir.y, dir.x),
      damage: (ambush ? 3 : has('bow') && charge > 0.8 ? 2 : 1) + (long ? 1 : 0),
      posture: long ? 70 : undefined,
      knock: long ? 190 : undefined,
      through: long && charge > 0.5,
      long,
      ambush,
      pierce,
      hitTargets: new Set(),
    });
  if (has('bow')) elfShot((shot) => (shot ? looseArrow(shot, Math.max(charge, 0.45), ambush) : loose()), dir, charge);
  else loose();
  if (pierce) {
    burst(p.x, p.y - 5, '#45a9a5', 14, 85);
  }
  if (long && --p.longbow <= 0) award('LAST LONG ARROW', 0);
  p.shotAt = game.tickNo;
  p.bowCooldown = bowSpec().cooldown;
  p.bowCharge = 0;
  p.bowResetT = 0;
  return true;
}

// The elf's trick shots.
//   pin   holds them where they stand    split  goes through everybody in the way
//   skips bounces off so many walls      lob    comes down on a head
export function looseArrow(shot, charge = 0.6, ambush = false) {
  const speed = lerp(bowSpec().minSpeed, bowSpec().maxSpeed, charge ** 0.8),
    long = p.longbow > 0,
    way = shot.lob ? shot : turned(shot, waver(charge) * 0.8),
    vx = shot.lob ? shot.vx + (rand() - 0.5) * 34 : way.x * speed,
    vy = shot.lob ? shot.vy : way.y * speed - 20,
    x = p.x + Math.sign(vx) * 16,
    y = p.y + (shot.low ? 5 : -5);
  if (pointInSolid(x, y, 2)) return;
  world.playerArrows.push({
    x,
    y,
    lastX: x,
    lastY: y,
    vx,
    vy,
    life: 3.2,
    r: 4,
    gravity: shot.split || shot.skips || shot.vine || shot.gale || shot.hops ? 130 : bowSpec().gravity,
    angle: Math.atan2(vy, vx),
    damage: (ambush ? 3 : shot.lob ? 2 : 1) + (long ? 1 : 0),
    long,
    ambush: ambush || shot.lob, // nobody guards the top of his head
    pin: shot.pin,
    through: shot.split,
    skips: shot.skips || 0,
    vine: shot.vine,
    gale: shot.gale,
    hops: shot.hops || 0,
    hitTargets: new Set(),
  });
}
export function chainHand() {
  return { x: p.x + p.face * 6, y: p.y - 4 };
}

export function startBladeChain() {
  const dir = aimWeapon();
  if (dir.x !== 0) p.face = Math.sign(dir.x);
  const h = chainHand(),
    segments = ALT_WEAPONS.chain.links;
  const nodes = Array.from({ length: segments + 1 }, (_, i) => {
    const x = h.x + dir.x * i * 4,
      y = h.y + dir.y * i * 4;
    return { x, y, px: x, py: y };
  });
  p.chain = {
    nodes,
    mode: 'windup',
    charge: 0,
    spin: Math.atan2(dir.y, dir.x),
    age: 0,
    segLength: ALT_WEAPONS.chain.segmentLength,
    hitIds: new Set(),
    carried: [],
    castVelocity: null,
    stuckAt: null,
  };
}

export function castBladeChain() {
  const ch = p.chain;
  if (!ch || ch.mode !== 'windup') return;
  const dir = aimWeapon(),
    tip = ch.nodes[ch.nodes.length - 1];
  const power = ALT_WEAPONS.chain.throwSpeed;
  // The launch is nearly straight. Inherit actual player momentum, so running,
  // dashing and jumping modify the trajectory without an arbitrary canned arc.
  ch.castVelocity = { x: dir.x * power + p.vx * 0.68, y: dir.y * power + p.vy * 0.58 };
  ch.aimDir = { ...dir };
  tip.px = tip.x - ch.castVelocity.x * DT;
  tip.py = tip.y - ch.castVelocity.y * DT;
  ch.mode = 'cast';
  ch.age = 0;
}

export function chainBlocked(x, y, r = 3) {
  for (const solid of nearby(x, y)) {
    if (solid.gateStage || solid.pressureDoor) continue;
    if (circlePoly(x, y, r, solid.poly, solid.bounds)) return true;
  }
  return false;
}

export function chainSightClear(a, b) {
  const d = distance(a, b),
    steps = Math.max(1, Math.ceil(d / 5));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (chainBlocked(lerp(a.x, b.x, t), lerp(a.y, b.y, t), 2)) return false;
  }
  return true;
}

export function chainCarry(ch, payload, at) {
  ch.carried.push(payload);
  burst(at.x, at.y, '#ead19c', 6, 45);
}

export function chainRetrieveNearby(tip, previous) {
  const ch = p.chain;
  if (!ch) return;
  const touched = (o, r) =>
    segmentDistance(o.x, o.y, previous.x, previous.y, tip.x, tip.y) < r && chainSightClear(previous, o);
  for (const g of world.gold) {
    if (!g.got && touched(g, 12)) {
      g.got = true;
      chainCarry(ch, { kind: 'gold' }, g);
    }
  }
  if (world.mainGold && !world.mainGold.got && touched(world.mainGold, 21)) {
    world.mainGold.got = true;
    chainCarry(ch, { kind: 'mainGold' }, world.mainGold);
  }
  for (const b of world.bowPickups || []) {
    if (!b.collected && touched(b, 17)) {
      b.collected = true;
      chainCarry(ch, { kind: 'bow' }, b);
    }
  }
  for (const drop of world.ninjaKeyDrops || []) {
    if (!drop.collected && touched(drop, 16)) {
      drop.collected = true;
      chainCarry(ch, { kind: 'ninjaKey' }, drop);
    }
  }
}

export function chainEnemyHit(tip, previous, velocity) {
  if (velocity < 110) return;
  const ch = p.chain;
  if (!ch) return;
  // A swept knife tip can smash boxes, not merely enemies. Each box pays out once.
  for (const box of world.crates) {
    if (!box.alive || ch.hitIds.has(box)) continue;
    if (segmentDistance(box.x, box.y, previous.x, previous.y, tip.x, tip.y) > 16) continue;
    if (!chainSightClear(previous, box)) continue;
    ch.hitIds.add(box);
    box.alive = false;
    burst(box.x, box.y, '#e4d4a9', 10, 85);
    chainCarry(ch, { kind: 'crate', item: box.item, stage: box.stage }, box);
  }
  const targets = [
    ...world.ninjas,
    ...world.bats,
    ...world.dogs,
    ...world.demons,
    ...world.drones,
    ...world.turrets,
    ...world.rockets,
  ].filter((o) => o.alive);
  for (const target of targets) {
    if (ch.hitIds.has(target)) continue;
    if (segmentDistance(target.x, target.y, previous.x, previous.y, tip.x, tip.y) > (target.r || 9) + 6) continue;
    if (!chainSightClear(previous, target)) continue;
    ch.hitIds.add(target);
    if (world.ninjas.includes(target)) {
      damageArmoredEnemy(target, 1, `chain-${ch.age.toFixed(3)}`);
    } else {
      if (world.dogs.includes(target) && p.heldDog === target) p.heldDog = null;
      slashObject(target);
    }
    // If the knife killed a key carrier, hook the newly dropped key immediately.
    for (const drop of world.ninjaKeyDrops || []) {
      if (!drop.collected && drop.source === target) {
        drop.collected = true;
        chainCarry(ch, { kind: 'ninjaKey' }, drop);
      }
    }
    burst(target.x, target.y, '#d2c6be', 6, 70);
  }
  chainRetrieveNearby(tip, previous);
  if (world.king?.alive) {
    const k = world.king;
    if (segmentDistance(k.x, k.y, previous.x, previous.y, tip.x, tip.y) < k.r + 5 && k.inv <= 0) {
      k.hp = Math.max(0, k.hp - 1);
      k.inv = 0.38;
      if (k.hp === 0) {
        k.alive = false;
        world.bossBolts = [];
      } else burst(k.x, k.y, '#ba7b83', 8, 60);
    }
  }
}

export function updateAltWeapons(dt) {
  if (!p || p.dead) return;
  p.bowCooldown = Math.max(0, (p.bowCooldown || 0) - dt);
  if (p.rangedMode === 'bow' && p.weaponHold) {
    if (p.bowResetT > 0) {
      p.bowResetT = Math.max(0, p.bowResetT - dt);
      p.bowCharge = bowSpec().drawTime * (p.bowResetT / bowSpec().resetTime);
      if (p.bowResetT === 0) p.bowCharge = 0;
    } else {
      p.bowCharge = Math.min(
        bowSpec().drawTime,
        p.bowCharge + dt * (has('bow') && p.specials.dual.active > 0 ? 1.8 : 1),
      );
      if (p.bowCharge >= bowSpec().drawTime) p.bowResetT = bowSpec().resetTime;
    }
  }
  const ch = p.chain;
  if (!ch) return;
  if (ch.mode === 'idle') {
    p.chain = null;
    return;
  }
  const hand = chainHand(),
    nodes = ch.nodes,
    tip = nodes[nodes.length - 1];
  const previousTip = { x: tip.x, y: tip.y };
  ch.age += dt;
  if (ch.mode === 'retract') {
    ch.stuckAt = null;
    ch.segLength = Math.max(2, ch.segLength - ALT_WEAPONS.chain.retractRate * dt);
    if (ch.segLength <= 2.1 && Math.hypot(tip.x - hand.x, tip.y - hand.y) < 23) {
      for (const payload of ch.carried || []) claimChainPayload(payload);
      p.chain = null;
      renderWeaponButtons();
      renderHUD();
      return;
    }
  }
  // A chain is freely jointed: individual links keep their inertial velocity.
  // The knife is heavier, with its throw impulse resolved in world coordinates.
  for (let i = 1; i < nodes.length; i++) {
    const n = nodes[i];
    if (i === nodes.length - 1 && ch.mode === 'cast' && ch.castVelocity) {
      n.px = n.x;
      n.py = n.y;
      n.x += ch.castVelocity.x * dt;
      n.y += ch.castVelocity.y * dt;
      const damping = Math.exp(-0.2 * dt);
      ch.castVelocity.x *= damping;
      ch.castVelocity.y = ch.castVelocity.y * damping + 80 * dt;
    } else {
      const vx = (n.x - n.px) * 0.993,
        vy = (n.y - n.py) * 0.993;
      n.px = n.x;
      n.py = n.y;
      n.x += vx;
      n.y += vy + 180 * dt * dt;
    }
  }
  if (ch.stuckAt && ch.mode === 'extended') {
    tip.x = ch.stuckAt.x;
    tip.y = ch.stuckAt.y;
    tip.px = tip.x;
    tip.py = tip.y;
  }
  if (ch.mode === 'retract') {
    tip.x += (hand.x - tip.x) * clamp(dt * 9.0, 0, 1);
    tip.y += (hand.y - tip.y) * clamp(dt * 9.0, 0, 1);
  }
  // Tension-only Verlet link constraints. No instantaneous recall after impact.
  for (let pass = 0; pass < 10; pass++) {
    nodes[0].x = hand.x;
    nodes[0].y = hand.y;
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[i - 1],
        b = nodes[i],
        dx = b.x - a.x,
        dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1,
        diff = (dist - ch.segLength) / dist;
      if (diff <= 0) continue;
      if (i === 1) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      } else if (i === nodes.length - 1 && ch.stuckAt && ch.mode === 'extended') {
        a.x += dx * diff;
        a.y += dy * diff;
      } else {
        a.x += dx * diff * 0.44;
        a.y += dy * diff * 0.44;
        b.x -= dx * diff * 0.56;
        b.y -= dy * diff * 0.56;
      }
    }
    nodes[0].x = hand.x;
    nodes[0].y = hand.y;
    if (ch.stuckAt && ch.mode === 'extended') {
      tip.x = ch.stuckAt.x;
      tip.y = ch.stuckAt.y;
    }
  }
  // Ray-march the swept knife path, not just its endpoint, to prevent wall
  // tunneling even at high launch speed. It stops at a wall and stays deployed.
  if (ch.mode === 'cast' || ch.mode === 'extended') {
    const nsteps = Math.max(1, Math.ceil(Math.hypot(tip.x - previousTip.x, tip.y - previousTip.y) / 3));
    for (let i = 1; i <= nsteps; i++) {
      const x = lerp(previousTip.x, tip.x, i / nsteps);
      const y = lerp(previousTip.y, tip.y, i / nsteps);
      if (chainBlocked(x, y, 3.5)) {
        const ratio = (i - 1) / nsteps;
        tip.x = lerp(previousTip.x, tip.x, ratio);
        tip.y = lerp(previousTip.y, tip.y, ratio);
        tip.px = tip.x;
        tip.py = tip.y;
        ch.castVelocity = null;
        ch.stuckAt = { x: tip.x, y: tip.y };
        ch.mode = 'extended';
        break;
      }
    }
  }
  // The knife remains deployed until the user presses F again. At full length
  // the chain can swing and sag but does not spring back to the hand.
  if (ch.mode === 'cast' && ch.age > 0.45) {
    ch.mode = 'extended';
    ch.castVelocity = null;
  }
  const velocity = Math.hypot(tip.x - previousTip.x, tip.y - previousTip.y) / Math.max(dt, 1e-5);
  if (ch.mode === 'cast' || ch.mode === 'extended') chainEnemyHit(tip, previousTip, velocity);
}

export function rangedHit(target, projectile) {
  target.hitBy = projectile.pellet ? 'blast' : projectile.slug ? 'shot' : 'arrow';
  // A charge of shot is worst up close.
  const worth = projectile.pellet
    ? Math.max(1, 3 - Math.floor((game.sceneTime - projectile.born) / 0.075))
    : projectile.damage || 1;
  if (world.ninjas.includes(target)) {
    damageArmoredEnemy(
      target,
      worth,
      `arrow-${projectile.life.toFixed(4)}`,
      p,
      projectile.ambush,
      projectile.posture,
      projectile.knock,
    );
    if (projectile.ambush && !target.alive) award('NEVER SAW HIM', 80);
    return true;
  }
  if (world.king === target) {
    if (target.inv <= 0) {
      target.hp = Math.max(0, target.hp - 1);
      target.inv = 0.38;
      if (target.hp <= 0) {
        target.alive = false;
        world.bossBolts = [];
      }
    }
    return true;
  }
  slashObject(target);
  return true;
}

// A rocket, wherever it got to.
function goOff({ x, y, bursts: r, hitTargets }) {
  splash(x, y, { r, knock: 260, posture: 60, ink: '#ffb347', spikes: 13 });
  burst(x, y, '#ffe0a0', 26, 300);
  burst(x, y, '#5a5662', 18, 120);
  const near = (o) => o.alive && !o.friend && !hitTargets.has(o) && Math.hypot(o.x - x, o.y - y) < r;
  for (const n of world.ninjas) {
    if (!near(n) || n.charm > 0) continue;
    n.hitBy = 'blast';
    damageArmoredEnemy(n, 2, `rocket-${game.tickNo}`, { x, y }, true, 60, 200);
  }
  for (const list of [world.dogs, world.bats, world.demons, world.drones, world.turrets])
    for (const o of list) if (near(o)) slashObject(o);
  for (const box of world.crates) if (box.alive && Math.hypot(box.x - x, box.y - y) < r) openCrate(box);
}
export function updatePlayerArrows(dt) {
  for (const arrow of world.playerArrows) {
    arrow.lastX = arrow.x;
    arrow.lastY = arrow.y;
    arrow.life -= dt;
    if (arrow.homes) {
      // It leans towards whoever is nearest in front of it.
      const mark = hostiles(arrow, 230).find((n) => (n.x - arrow.x) * arrow.vx > 0 && !arrow.hitTargets.has(n));
      if (mark) {
        const speed = Math.hypot(arrow.vx, arrow.vy),
          far = Math.hypot(mark.x - arrow.x, mark.y - 5 - arrow.y) || 1,
          k = Math.min(1, arrow.homes * dt);
        arrow.vx += (((mark.x - arrow.x) / far) * speed - arrow.vx) * k;
        arrow.vy += (((mark.y - 5 - arrow.y) / far) * speed - arrow.vy) * k;
      }
    }
    if (!arrow.pierce) arrow.vy += arrow.gravity * dt;
    const x = arrow.x + arrow.vx * dt,
      y = arrow.y + arrow.vy * dt;
    const length = Math.hypot(x - arrow.x, y - arrow.y),
      steps = Math.max(1, Math.ceil(length / 3.5));
    for (let i = 1; i <= steps; i++) {
      const ax = lerp(arrow.x, x, i / steps),
        ay = lerp(arrow.y, y, i / steps);
      if (pointInSolid(ax, ay, 2)) {
        if (arrow.skips > 0) {
          // Off the wall or the floor, whichever it was, and on.
          arrow.skips--;
          const back = lerp(arrow.x, x, (i - 1) / steps),
            up = lerp(arrow.y, y, (i - 1) / steps);
          if (pointInSolid(ax, up, 2)) arrow.vx *= -0.94;
          else arrow.vy = arrow.vy > 0 ? -Math.max(70, arrow.vy * 0.8) : -arrow.vy * 0.8;
          burst(back, up, '#e9e2c8', 5, 70);
          Object.assign(arrow, { x: back, y: up, skipped: true });
          break;
        }
        arrow.life = 0;
        if (arrow.gale) arrowLands({ ...arrow, hops: 0 }, { x: ax, y: ay });
        if (arrow.slug) burst(ax, ay, '#b9b5bc', 3, 60);
        break;
      }
      const bowSwitch = (world.bowTargets || []).find((t) => !t.hit && Math.hypot(ax - t.x, ay - t.y) < 17);
      if (bowSwitch) {
        bowSwitch.hit = true;
        burst(bowSwitch.x, bowSwitch.y, '#55b7ab', 16, 70);
        arrow.life = 0;
        renderHUD();
        break;
      }
      const button = keepsWeapon() && world.pressurePuzzle?.button;
      if (button && Math.hypot(ax - button.x, ay - button.y) < 16) {
        world.pressurePuzzle.forced = true;
        arrow.life = 0;
        break;
      }
      const crate = world.crates.find((box) => box.alive && Math.hypot(ax - box.x, ay - box.y) < 15);
      if (crate) {
        openCrate(crate);
        arrow.life = 0;
        break;
      }
      const keyDrop = (world.ninjaKeyDrops || []).find(
        (drop) => !drop.collected && Math.hypot(ax - drop.x, ay - drop.y) < 16,
      );
      if (keyDrop) {
        claimNinjaKeyDrop(keyDrop);
        arrow.life = 0;
        break;
      }
      if (world.courier?.alive && Math.hypot(ax - world.courier.x, ay - world.courier.y) < 19) {
        hitCourier(arrow);
        arrow.life = 0;
        break;
      }
      const targets = [
        ...world.ninjas,
        ...world.bats,
        ...world.dogs,
        ...world.demons,
        ...world.drones,
        ...world.turrets,
        ...world.rockets,
        ...(world.king?.alive ? [world.king] : []),
      ];
      const target = targets.find(
        (o) =>
          o.alive &&
          !o.friend &&
          !(o.charm > 0) &&
          !arrow.hitTargets?.has(o) &&
          Math.hypot(ax - o.x, ay - o.y) < (o.r || 9) + (world.bats.includes(o) ? 13 : 3),
      );
      if (target && !arrow.hitTargets?.has(target)) {
        arrow.hitTargets?.add(target);
        rangedHit(target, arrow);
        if (arrow.pin && target.alive && !target.undying && target.stun !== undefined) {
          target.stun = Math.max(target.stun, 1.7);
          target.vx = 0;
          award('PINNED', 35);
        }
        if (arrowLands(arrow, target)) break;
        // A killing arrow also retrieves that enemy's key from the same hit.
        for (const drop of world.ninjaKeyDrops || []) {
          if (!drop.collected && drop.source === target) claimNinjaKeyDrop(drop);
        }
        if (!arrow.pierce && !arrow.through) {
          arrow.life = 0;
          break;
        }
      }
    }
    if (arrow.skipped || arrow.echoed) arrow.skipped = arrow.echoed = false;
    else if (arrow.life > 0) {
      arrow.x = x;
      arrow.y = y;
      arrow.angle = Math.atan2(arrow.vy, arrow.vx);
    }
  }
  for (const a of world.playerArrows) if (a.bursts && a.life <= 0) goOff(a);
  world.playerArrows = world.playerArrows.filter((o) => o.life > 0);
}
