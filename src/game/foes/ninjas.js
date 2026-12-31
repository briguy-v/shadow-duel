import { PHYS } from '../core/config.js';
import { has } from '../core/fighters.js';
import { clamp, distance, lerp } from '../core/math.js';
import { rand } from '../core/rng.js';
import { die } from '../core/session.js';
import { game, hiddenFrom, p, world } from '../core/state.js';
import { burst, shake, slashMark, slowMotion } from '../draw/effects.js';
import { clinch } from '../fight/clinch.js';
import { allyFight, allyPlan } from '../fight/druid.js';
import { clash, makeNoise, strainFighter, strikeFighter, updateBodies, woundFighter } from '../fight/duel.js';
import { loosen, reelTo, snag, whoSaw } from '../fight/heroes.js';
import { handHits, landHand, throwFoe } from '../fight/karate.js';
import { updateLine } from '../fight/lines.js';
import { phaseOf, strokeAt, total } from '../fight/moves.js';
import { updatePsion } from '../fight/psion.js';
import { takeEnemyKatana } from '../fight/specials.js';
import { splash } from '../fight/splash.js';
import { award, awardKill } from '../fight/style.js';
import {
  answerBlow,
  deflectedHitsEnemy,
  hurried,
  moveTime,
  parryProjectile,
  rewardParry,
  slashHits,
  spendGuard,
  swinging,
} from '../fight/sword.js';
import { hurtThrall, led, mark, personPlan } from '../fight/thrall.js';
import { circlePoly, nearby, pointInSolid } from '../room/collision.js';
import { damageEscort, releaseNinjaKey } from '../room/missions.js';
import { lineOpenForRope } from '../room/rope.js';
import { bowman } from './bowman.js';
import { druidFoe } from './druid-foe.js';
import { gunfight } from './gunslinger.js';
import { MOODS, beginMove, decide, hopBack, perceive, slidingUnder, updateSquad } from './minds.js';
import { aheadDanger, navAim } from './nav.js';
import { HASTE, MINDS } from './profiles.js';
import { updateRival } from './rival.js';
import { pointToSegment, sightClear } from './senses.js';

// Bodies in motion: chasing, climbing, jet packs, thrown blades and landing blows.
// What a fighter *wants* is decided in minds.js.
// Enemy katana flight, collisions, and physical retrieval. This is not unlimited ammunition.
export function launchEnemyKatana(n, target = n.throwAim || p) {
  const delta = { x: target.x - n.x, y: target.y - n.y };
  const mag = Math.hypot(delta.x, delta.y) || 1;
  const dirX = delta.x / mag,
    dirY = delta.y / mag;
  n.face = dirX >= 0 ? 1 : -1;
  n.swordLost = true;
  n.throwWindup = 0;
  n.throwAim = null;
  n.move = null;
  n.attackCD = Math.max(n.attackCD, 0.72);
  n.thrownSword = {
    x: n.x + n.face * 12,
    y: n.y - 10,
    vx: dirX * 240 + n.vx * 0.08,
    vy: dirY * 240 - 32,
    angle: Math.atan2(dirY, dirX),
    spin: n.face * 7.2,
    life: 0,
    grounded: false,
    deflected: false,
    delay: 0.23,
  };
  burst(n.x + n.face * 12, n.y - 7, '#f0eef4', 4, 45);
}

export function updateEnemyThrownSword(n, dt) {
  const blade = n.thrownSword;
  if (!n.swordLost || !blade) return;
  if (blade.deflected && blade.life > 4.5 && !blade.grounded) {
    blade.grounded = true;
    blade.vx = 0;
    blade.vy = 0;
  }
  blade.life += dt;
  blade.delay = Math.max(0, blade.delay - dt);
  if (!blade.grounded) {
    blade.vy = clamp(blade.vy + PHYS.gravityRelease * PHYS.gravityCoefficient * 0.65 * dt, -640, 755);
    blade.angle += blade.spin * dt;
    for (let i = 0; i < 3; i++) {
      const oldX = blade.x,
        oldY = blade.y;
      let struckWall = false;
      blade.x += (blade.vx * dt) / 3;
      blade.y += (blade.vy * dt) / 3;
      if (pointInSolid(blade.x, blade.y, 3) || blade.y > world.h - 22 || blade.x < 15 || blade.x > world.w - 15) {
        struckWall = true;
        blade.x = clamp(oldX, 15, world.w - 15);
        blade.y = clamp(oldY, 15, world.h - 22);
        if (blade.vy > 0) {
          blade.vy *= -0.14;
          blade.vx *= 0.6;
        } else {
          blade.vx *= -0.2;
          blade.vy *= 0.45;
        }
        blade.spin *= 0.55;
        if (Math.hypot(blade.vx, blade.vy) < 105 || blade.life > 2.6) {
          blade.grounded = true;
          blade.vx = 0;
          blade.vy = 0;
          blade.spin = 0;
          blade.angle = -Math.PI / 4;
        }
      }
      if (!struckWall && !p.dead && !blade.deflected && blade.delay <= 0 && lineOpenForRope({ x: oldX, y: oldY }, p)) {
        // Check the guarded catch zone before the dangerous body-contact zone.
        // This gives the visibly spinning blade a reasonable parry margin.
        if (distance(blade, p) < p.r + 33 && parryProjectile(blade)) {
          n.throwAim = null;
          n.attackCD = Math.max(n.attackCD, 0.55);
          n.alertT = Math.max(n.alertT, 2.8);
        } else if (distance(blade, p) < p.r + 7) {
          die('thrown katana');
        }
      }
      if (blade.deflected && deflectedHitsEnemy(blade)) {
        blade.grounded = true;
        blade.vx = 0;
        blade.vy = 0;
        break;
      }
    }
  }
  // The ninja wins the race to a fallen katana when in pickup range.
  // Check BEFORE its owner retrieves it, so a simultaneous arrival is fair.
  if (blade.grounded && takeEnemyKatana(n, blade)) return;
  // The owner has to physically reach the fallen blade, not conjure a new sword.
  if (n.alive && blade.grounded && Math.abs(n.x - blade.x) < n.r + 18 && Math.abs(n.y - blade.y) < n.r + 27) {
    n.thrownSword = null;
    n.swordLost = false;
    n.throwCD = 2.6;
    burst(n.x, n.y - 6, '#fafafa', 4, 32);
  }
}

// Plan a deliberate approach to the nearest usable wall leading toward a higher target.
// This keeps ninjas from repeatedly jumping in place when the target is above them.
export function nearestScaleWall(actor, target, maxDistance = 225) {
  if (!target) return null;
  const f = world.playfield || { x: 400, width: 800 };
  let best = null,
    score = Infinity;
  for (const solid of world.solids) {
    const b = solid.bounds;
    if (!b || solid.smooth) continue;
    const w = b.maxX - b.minX,
      h = b.maxY - b.minY;
    if (w < 20 || h < 8 || w > 720) continue;
    if (b.minY > actor.y - 16 || b.minY < actor.y - 620) continue;
    if (b.maxY < actor.y - 195) continue;
    for (const side of [-1, 1]) {
      const x = side < 0 ? b.minX - actor.r - 2 : b.maxX + actor.r + 2;
      if (x < f.x + 35 || x > f.x + f.width - 35) continue;
      const dist = Math.abs(x - actor.x);
      if (dist > maxDistance) continue;
      // Prefer nearby, reachable walls that lead toward the desired height.
      const scoreNow = dist + 0.23 * Math.abs(target.x - x) + 0.2 * Math.abs(b.minY - target.y);
      // Don't choose a nominal 'wall face' hidden under another solid.
      // This is what made climbers glue themselves to an overhang's underside.
      let laneClear = true;
      for (let yy = actor.y - 20; yy > b.minY + actor.r + 6; yy -= 12) {
        if (pointInSolid(x, yy, actor.r - 2)) {
          laneClear = false;
          break;
        }
      }
      if (scoreNow < score && laneClear && !pointInSolid(x, b.minY - actor.r - 8, actor.r - 1)) {
        score = scoreNow;
        best = { x, top: b.minY, bottom: b.maxY, dir: side < 0 ? 1 : -1 };
      }
    }
  }
  return best;
}

const TIMERS = [
  'jumpCD',
  'attackCD',
  'hookCD',
  'arrowCD',
  'stun',
  'brokenT',
  'postureRest',
  'vault',
  'shieldT',
  'downT',
];

function pace(n, dt) {
  const m = MINDS[n.type];
  n.arrowCD ??= n.type === 'thrower' ? 1.1 : 0.8;
  n.hookCD ??= 1;
  n.throwCD ??= 2.7 + world.ninjas.indexOf(n) * 0.29;
  const wasBroken = n.brokenT > 0;
  for (const key of TIMERS) n[key] = Math.max(0, (n[key] || 0) - dt);
  n.throwCD -= dt;
  if (wasBroken && n.brokenT <= 0) n.posture = n.maxPosture * 0.6;
  if (n.postureRest <= 0 && n.brokenT <= 0) n.posture = Math.min(n.maxPosture, n.posture + m.posture * 0.22 * dt);
  if (n.says && (n.says.t -= dt) <= 0) n.says = null;
}

// Carries a chosen move through wind-up, cut and recovery.
function fight(n, s, dt) {
  const m = MINDS[n.type],
    move = n.move;
  if (!move) return;
  n.moveT += dt * HASTE.blade;
  const now = phaseOf(move, n.moveT);
  if (now.name === 'windup') {
    // Track the target until late in the wind-up, then commit.
    if (now.k < 0.7 && m.tier > 0) n.face = Math.sign(s.dx) || n.face;
    if (now.k < 0.75 && move.links) n.castAngle = clamp(Math.atan2(s.dy, Math.abs(s.dx)), -0.6, 0.6);
    if (n.feint && now.k > 0.62) {
      // A fake: pull the cut, let the parry whiff, then strike for real.
      n.move = null;
      n.feint = false;
      n.attackCD = 0;
      n.token = true;
      n.tokenT = 1.2;
      n.pending = 0.16;
    }
    return;
  }
  if (now.name === 'active') {
    if (!n.stepped) {
      n.stepped = true;
      n.vx = n.face * Math.max(move.step, n.vx * n.face);
      if (move.name === 'dive') n.vy = Math.max(n.vy, 440);
    }
    if (!n.moveHit) landBlow(n, move, s);
    if (move.name === 'dive' && n.onGround && now.k > 0.15) n.moveT = Math.max(n.moveT, move.windup + move.active);
    return;
  }
  if (n.moveT < total(move)) return;
  if (move.follow) return beginMove(n, move.follow, { quick: n.rage ? 0.85 : 1 });
  // Trained fighters may follow with a second cut when the first was dodged or blocked.
  if (m.chain && move.name === 'slash' && s.range < 84 && rand() < m.chainChance) {
    beginMove(n, m.chain, { quick: 0.75 });
    return;
  }
  n.move = null;
  n.token = false;
  n.attackCD = m.rest * (MOODS[n.mood]?.rest || 1) * (n.rage ? 0.6 : 1) * (0.8 + rand() * 0.5);
  // Hit, then get out of range before the answer comes.
  if (m.tier === 1 && s.range < 70 && rand() < m.evade) hopBack(n, s);
}
// A light one rocks him back on his heels. The fourth in quick succession does more than that.
function tapped(n) {
  p.taps = (p.taps || []).filter((t) => game.sceneTime - t < 2.5);
  p.taps.push(game.sceneTime);
  if (p.taps.length >= 4) {
    p.taps = [];
    return false;
  }
  p.vx = n.face * 170;
  p.staggerT = Math.max(p.staggerT, 0.13);
  p.transformGrace = Math.max(p.transformGrace, 0.08);
  burst(p.x - n.face * 5, p.y - 8, '#f4f2f6', 5, 70);
  game.hitStop = Math.max(game.hitStop, 0.03);
  shake(2);
  return true;
}
function landBlow(n, move, s) {
  const victim = s.escortTarget && distance(n, s.escortTarget) < distance(n, p) ? s.escortTarget : p;
  if (victim === p && (p.dead || hiddenFrom(n))) return;
  const blade = strokeAt(n, move, n.moveT),
    reach = victim.r + (move.name === 'dive' ? 12 : 9),
    ahead = (victim.x - n.x) * n.face > -6 || move.name === 'dive' || move.around;
  const other = (n.type === 'berserker' || n.twin) && strokeAt(n, move, n.moveT, { off: 'cross' }),
    // On a chain only the head cuts; brought down overhead, the last third of the chain does too.
    from = (b) => {
      if (!move.links) return b.hand;
      return move.name === 'lash' ? { x: lerp(b.tip.x, b.hand.x, 0.35), y: lerp(b.tip.y, b.hand.y, 0.35) } : b.tip;
    },
    touches = (b) => pointToSegment(victim, from(b), b.tip) <= reach;
  if (!ahead || !(touches(blade) || (other && touches(other))) || !sightClear(n, victim)) return;
  if (move.near && Math.abs(victim.x - n.x) < move.near) return; // inside the point
  if (victim !== p) {
    n.moveHit = true;
    if (victim === world.escort) damageEscort('enemy sword');
    else hurtThrall(victim, n);
    return;
  }
  if (slidingUnder(move)) {
    if (!n.dodged) {
      n.dodged = true;
      world.defences.push('slide');
      award('SLID UNDER', 50);
    }
    return;
  }
  if (move.height === 'low' && !p.onGround) {
    n.moveHit = true;
    world.defences.push('jump');
    award('LEAPT OVER', 50);
    return;
  }
  n.moveHit = true;
  const answer = answerBlow(n, move);
  if (answer === 'perfect') {
    n.move = null;
    n.vx = Math.sign(n.x - p.x) * 150;
    n.stun = n.undying ? 1.1 : 0.62;
    strainFighter(n, 55);
    rewardParry(n);
  } else if (answer === 'block') {
    spendGuard(move.cost, n);
    n.vx *= 0.2;
  } else if (answer === 'clash') clash(n);
  else if (answer === 'caught') n.undying ? throwFoe(n, true) : clinch(n, true);
  else if (answer === 'busy') return;
  else if (move.tap && tapped(n)) return;
  else if (move.shove) {
    p.vx = n.face * 330;
    p.vy = Math.min(p.vy, -120);
    p.staggerT = 0.32;
    p.transformGrace = Math.max(p.transformGrace, 0.3); // no friend of his may finish it for free
    burst(p.x, p.y - 6, '#f4f2f6', 7, 90);
    shake(4);
  } else if (!grazes(n, move)) die(`${n.type === 'jetninja' ? 'jet ninja' : n.type} ${move.name}`);
}
// Hazards do not take sides. Knock someone into them, or let a novice blunder in.
function hazards(n) {
  const mine = world.mines.find((q) => q.active && distance(q, n) < n.r + 7);
  if (mine) {
    mine.active = false;
    burst(mine.x, mine.y, '#8a5a68', 18, 200);
    makeNoise(mine.x, mine.y, 320);
    shake(4);
    n.vy = -190;
    n.brokenT = 0;
    if (woundFighter(n, n.armored ? 2 : 3) === 'killed') awardKill(n, ['INTO THE MINE', 130]);
    return;
  }
  const blade = [...world.saws, ...world.bladeRunners].find((q) => q.alive && distance(q, n) < n.r + 13);
  if (blade && !(n.hazardT > game.sceneTime)) {
    n.hazardT = game.sceneTime + 0.6;
    n.vx = (Math.sign(n.x - blade.x) || 1) * 200;
    if (woundFighter(n, n.armored ? 1 : 3) === 'killed') awardKill(n, ['INTO THE SAW', 130]);
  }
}
// My cut reaches him while his is on its way to me: neither goes through.
const bladesCross = (n) =>
  swinging() &&
  !hurried() &&
  !p.move.pierce &&
  n.move &&
  !n.moveHit &&
  !n.move.shove &&
  phaseOf(n.move, n.moveT).name === 'active' &&
  Math.abs(n.x - p.x) < 64 &&
  (p.x - n.x) * n.face > -6 &&
  (n.x - p.x) * p.face > -6;
function kicked(n) {
  const away = Math.sign(n.x - p.x) || p.face,
    heavy = n.undying ? 0.4 : n.armored || n.tower ? 0.65 : 1,
    wasUp = n.guard > 0 || n.tower;
  burst(n.x - away * 6, n.y, '#f4f2f6', 9, 110);
  game.hitStop = Math.max(game.hitStop, 0.05);
  shake(4);
  if (!n.undying) loosen(n, wasUp ? 0.46 : 0.28);
  n.bootedAt = game.sceneTime;
  n.guardRest = 0.9;
  n.vx = away * 330 * heavy;
  n.vy = -70;
  n.onGround = false;
  n.alertT = Math.max(n.alertT, 3);
  strainFighter(n, wasUp ? 34 : 18);
  award(wasUp ? 'GUARD KICKED IN' : 'BOOT', wasUp ? 60 : 25);
}
// One on one, a light cut from somebody good need not be the end: he turns with it. It costs
// most of his balance, so it will not work twice running.
const GRAZE = 50;
function grazes(n, move) {
  const alone = !world.ninjas.some((o) => o !== n && o.alive && o.alertT > 0 && distance(o, p) < 250);
  if (move.heavy || move.counter || MINDS[n.type].tier < 2 || !alone || p.posture < GRAZE || (n.x - p.x) * p.face < -6)
    return false;
  const away = Math.sign(p.x - n.x) || -p.face;
  p.posture -= GRAZE;
  p.postureRest = 1.5;
  p.vx = away * 210;
  p.staggerT = Math.max(p.staggerT, 0.15);
  p.transformGrace = Math.max(p.transformGrace, 0.4);
  burst(p.x, p.y - 7, '#bf3a48', 7, 90);
  shake(4);
  game.hitStop = Math.max(game.hitStop, 0.05);
  award('GRAZED', 0);
  return true;
}
function takeHits(n) {
  if (handHits(n)) landHand(n);
  if (!n.alive || !p.move || n.lastSlash === p.slashSerial || !slashHits(n)) return;
  n.lastSlash = p.slashSerial;
  if (p.borrowed) p.borrowed.left--;
  n.hitBy = p.move.name;
  if (p.move.hook) return snag(n);
  if (p.move.boot) return kicked(n);
  if (p.move.zip) return reelTo(n);
  if (bladesCross(n)) return clash(n);
  const m = p.move,
    // A knife in the back of somebody who had no idea is the end of him, hidden or not.
    behind = m.name === 'dagger' && !(n.alertT > 0) && (p.x - n.x) * n.face < 0,
    ambush = p.ambush === p.slashSerial || behind,
    result = strikeFighter(n, {
      from: p,
      posture: m.posture * p.beatForce * (has('chain') ? 1.35 : 1),
      damage: m.damage + (ambush ? ((p.sneaking || behind) && !n.boss && !n.rival ? 9 : 2) : 0),
      knock: m.knock * (p.blow || 1),
      lift: m.lift,
      pierce: m.pierce || ambush || (m.name === 'orbit' && p.spin?.t > 0.35), // a guard does not hold it for long
      again: has('chain'),
    });
  if (result === 'blocked') {
    // Steel on a raised guard jars the arm, unless the cut was on the beat
    // or a second blade is already following it.
    if (!p.onBeat && !p.dualSweep && m.name !== 'orbit') {
      p.vx = -p.face * 90;
      p.queued = false;
      p.comboNext = null;
      p.slashCD = Math.max(p.slashCD, p.slash + 0.16);
    }
    game.hitStop = Math.max(game.hitStop, 0.03);
  } else game.hitStop = Math.max(game.hitStop, m.damage > 1 ? 0.075 : 0.045);
  if (result === 'killed' && has('bow')) whoSaw(n);
  if (result === 'killed') awardKill(n, p.reached ? ['THROUGH THE GATE', 150] : ambush ? ['NEVER SAW HIM', 140] : m);
  if (result === 'wounded' || result === 'killed') {
    const cutAngle = strokeAt(p, m, moveTime()).angle + Math.PI / 2;
    slashMark(
      n.x,
      n.y - 5,
      m.name === 'heron' || m.name === 'riposte' ? (p.face > 0 ? 0 : Math.PI) : cutAngle,
      m.damage > 1 ? 46 : 30,
    );
    if (m.name === 'tiger') slashMark(n.x, n.y - 5, -cutAngle, 46);
  }
  // The ninja's own endings, each with a look of its own.
  if (has('blade') && result !== 'blocked' && (FLAIR[m.name] || (p.blow > 1.2 && m.damage > 1)))
    splash(n.x, n.y - 5, { r: 62, knock: 130, posture: 18, except: n, ...FLAIR[m.name] });
  if (m.finish && result !== 'blocked') {
    slowMotion(0.13);
    shake(5);
  }
  if (m.name === 'execute' && result === 'killed') {
    slowMotion(0.24);
    shake(6);
  }
}
const FLAIR = {
  swallow: { ink: '#8fc7ff', spikes: 5 },
  heron: { ink: '#dff1ff', spikes: 3, r: 54 },
  tiger: { ink: '#ff9d3c', spikes: 11, r: 70 },
  mountain: { ink: '#c8a878', spikes: 6, r: 84, knock: 200 },
  hornet: { ink: '#ffd23c', spikes: 13, r: 52 },
  crane: { ink: '#f4f2f6', spikes: 7 },
  wolf: { ink: '#a9bbd6', spikes: 9, r: 72 },
  avalanche: { ink: '#cfe9ff', spikes: 15, r: 92, knock: 230 },
};
// Two stars, a hand's breadth apart: one parry answers both, one step sideways neither.
function hurlStars(n) {
  const at = mark(n),
    from = { x: n.x + n.face * 12, y: n.y - 9 },
    angle = Math.atan2(at.y - 4 + at.vy * 0.12 - from.y, at.x + at.vx * 0.2 - from.x);
  for (const spread of [-0.045, 0.045])
    world.bullets.push({
      ...from,
      vx: Math.cos(angle + spread) * 345,
      vy: Math.sin(angle + spread) * 345,
      life: 2.2,
      r: 3.4,
      star: true,
    });
  n.arrowCD = 1.9 + rand() * 0.6;
}
function shoot(n, s, dt) {
  if (n.type === 'gunslinger') return gunfight(n, s, dt);
  if (n.type === 'elf') return bowman(n, s, dt);
  if (n.type === 'druid') return druidFoe(n, s, dt);
  if (
    !MINDS[n.type].ranged ||
    n.arrowCD > 0 ||
    !s.sees ||
    s.range >= 650 ||
    n.stun > 0 ||
    n.brokenT > 0 ||
    n.panicT > 0
  )
    return;
  if (n.type === 'thrower') return hurlStars(n);
  const flight = clamp(0.66 + s.range / 830, 0.79, 1.38),
    startX = n.x + n.face * 11,
    startY = n.y - 8,
    gravity = 590;
  const at = mark(n),
    x = clamp(at.x + at.vx * flight * 0.35, 16, world.w - 16),
    y = clamp(at.y + at.vy * flight * 0.18, 16, world.h - 16);
  world.bullets.push({
    x: startX,
    y: startY,
    vx: clamp((x - startX) / flight, -480, 480),
    vy: clamp((y - startY - 0.5 * gravity * flight * flight) / flight, -660, 200),
    gravity,
    life: 3.3,
    r: 3.8,
    arrow: true,
  });
  n.arrowCD = 1.75;
}

export function updateNinjas(dt) {
  updateBodies(dt);
  updateSquad(dt);
  updateRival(dt);
  for (const n of world.ninjas) {
    // A fallen fighter's thrown katana keeps flying and stays collectible.
    if (!n.alive) {
      if (n.thrownSword) updateEnemyThrownSword(n, dt);
      continue;
    }
    if (game.lock?.n === n) continue;
    updateLine(n, dt);
    // Whoever is being thrown goes where the thrower puts them.
    if (n.held && (p.hand?.target === n || p.grasp?.n === n) && !p.dead) continue;
    n.held = false;
    pace(n, dt);
    updateEnemyThrownSword(n, dt);
    let s = perceive(n, dt);
    if (n.charm > 0) {
      s = { ...s, hostile: !led(n), sees: false, range: 999 };
      n.sees = false;
      n.pending = 0;
    }
    if (n.pending > 0 && (n.pending -= dt) <= 0 && n.stun <= 0 && n.brokenT <= 0 && !n.move && !n.swordLost)
      beginMove(n, n.type === 'samurai' ? 'return' : 'stab', { quick: 0.8 });
    const facing = n.face;
    const plan = n.charm > 0 ? (led(n) ? personPlan(n) : allyPlan(n)) : decide(n, s, dt),
      aim = plan.aim,
      preset = plan.dir;
    // Prefer a reachable platform edge, not a waypoint directly underneath its underside.
    let overhead = null;
    if (s.hostile && p.y < n.y - 45) {
      overhead = world.solids.find(
        (s) =>
          n.x >= s.bounds.minX &&
          n.x <= s.bounds.maxX &&
          s.bounds.minY > p.y + 8 &&
          s.bounds.minY < n.y - 20 &&
          p.x >= s.bounds.minX - 30 &&
          p.x <= s.bounds.maxX + 30,
      );
    }
    n.climbReplan = (n.climbReplan || 0) - dt;
    n.climbCooldown = Math.max(0, (n.climbCooldown || 0) - dt);
    n.jetCooldown = Math.max(0, (n.jetCooldown || 0) - dt);
    if (n.jetT > 0) n.jetT = Math.max(0, n.jetT - dt);
    // Also scale obstacles when the player is on the OTHER side at the same elevation.
    const towardAim = Math.sign(aim.x - n.x) || n.face;
    const blockedAhead =
      pointInSolid(n.x + towardAim * 26, n.y - 5, 6) || pointInSolid(n.x + towardAim * 25, n.y - 25, 6);
    const wantsHeight =
      s.hostile &&
      !s.retrieving &&
      (!n.swordLost || MINDS[n.type].ranged) &&
      (aim.y < n.y - 48 || (blockedAhead && Math.abs(aim.x - n.x) > 38));
    if (!wantsHeight) {
      n.climbTarget = null;
      n.climbing = false;
    } else if (n.climbReplan <= 0 && !n.jetT) {
      n.climbReplan = 0.52;
      // Keep an active climb target while approaching/latching; replanning
      // each half-second used to discard the wall during the takeoff jump.
      if (!n.climbTarget || Math.abs(n.x - n.climbTarget.x) > 65 || n.y < n.climbTarget.top - 22) {
        n.climbTarget = nearestScaleWall(n, aim, n.armored ? 210 : 290);
      }
    }
    // Use walls on purpose before resorting to a jump against a platform underside.
    const climbGoal = n.climbTarget
      ? { x: n.climbTarget.x, y: aim.y }
      : overhead
        ? {
            x:
              Math.abs(n.x - (overhead.bounds.minX - 18)) < Math.abs(n.x - (overhead.bounds.maxX + 18))
                ? overhead.bounds.minX - 18
                : overhead.bounds.maxX + 18,
            y: aim.y,
          }
        : aim;
    const goal = n.climbTarget ? climbGoal : !s.sees && s.hostile ? navAim(n, climbGoal, dt) : climbGoal;
    n.progressProbeT = (n.progressProbeT || 0) + dt;
    if (n.progressProbeT >= 0.85) {
      const moved = Math.hypot(n.x - (n.progressProbeX ?? n.x), n.y - (n.progressProbeY ?? n.y));
      if (s.hostile && n.onGround && n.jumpCD <= 0.4 && moved < 13 && distance(n, goal) > 65) {
        // Recover from an underside or ledge corner without teleporting.
        n.vy = -425;
        n.vx += Math.sign(goal.x - n.x) * 135;
        n.onGround = false;
        n.jumpCD = 1;
        n.climbTarget = null;
        n.climbReplan = 0;
      }
      n.progressProbeX = n.x;
      n.progressProbeY = n.y;
      n.progressProbeT = 0;
    }
    let dir = Math.abs(goal.x - n.x) > 10 ? Math.sign(goal.x - n.x) : 0;
    if (n.jetpack && wantsHeight && n.jetCooldown <= 0 && n.jetT <= 0 && n.stun <= 0) {
      n.jetT = n.jetDuration || 1.25;
      n.jetCooldown = 3.35;
      n.climbTarget = null;
    }
    const jetting = n.jetpack && n.jetT > 0 && n.stun <= 0;
    if (jetting) {
      n.climbing = false;
      dir = Math.abs(aim.x - n.x) > 20 ? Math.sign(aim.x - n.x) : 0;
    } else if (n.climbTarget && wantsHeight && n.climbCooldown <= 0) {
      const wall = n.climbTarget;
      const near = Math.abs(n.x - wall.x) < n.r + 6 && n.y > wall.top + n.r + 4;
      n.climbing = near && n.y < wall.bottom + 95;
      if (n.climbing) {
        dir = 0;
      }
      if (n.y <= wall.top + n.r + 5) {
        n.climbing = false;
        n.climbTarget = null;
        n.climbCooldown = 0.72;
        n.vy = -215;
        n.vx = wall.dir * (n.armored ? 90 : 120);
        n.jumpCD = 1.1;
      }
    } else n.climbing = false;
    // Climb entry: vault toward the wall face when its lower edge is above
    // head height. Otherwise ninjas can jump repeatedly beneath the lip.
    if (
      n.climbTarget &&
      wantsHeight &&
      n.onGround &&
      n.jumpCD <= 0 &&
      Math.abs(n.x - n.climbTarget.x) < n.r + 23 &&
      n.y > n.climbTarget.bottom + 42 &&
      n.y < n.climbTarget.bottom + 235
    ) {
      n.vy = -525;
      n.onGround = false;
      n.jumpCD = 0.98;
      n.vx = clamp((n.climbTarget.x - n.x) * 8, -100, 100);
    }
    if (preset !== undefined && !jetting && !n.climbing) dir = preset;
    const blocking = !!dir && pointInSolid(n.x + dir * 22, n.y, 5);
    const gap =
      !!dir &&
      !pointInSolid(n.x + dir * 27, n.y + 25, 4) &&
      !pointInSolid(n.x + dir * 27, n.y + 53, 4) &&
      !onThinFloor(n.x + dir * 27, n.y);
    // Novices, and anyone running for their life, forget to look where they are going.
    const mineAhead = MINDS[n.type].tier > 0 && !plan.reckless && aheadDanger(n, dir);
    if ((plan.cautious && gap && n.onGround) || (n.onGround && mineAhead && n.jumpCD > 0)) dir = 0;
    if (!n.move && n.stun <= 0 && n.brokenT <= 0) {
      if (plan.facing) n.face = plan.facing;
      else if (dir) n.face = dir;
    }
    const profile = MINDS[n.type],
      max =
        profile.speed *
        HASTE.feet *
        (s.hostile ? 1 : 0.62) *
        (plan.pace ?? 1) *
        (n.guard > 0 ? 0.6 : 1) *
        (n.rage ? 1.12 : 1) *
        (n.jetpack && n.vault > 0 ? 1.2 : 1);
    // Whoever carries the tower shield has to walk it round.
    if (n.tower && n.stun <= 0 && n.face !== facing) {
      n.turnT += dt;
      if (n.turnT < 0.5) n.face = facing;
    }
    if (n.face !== facing || !n.tower) n.turnT = 0;
    if (dir && n.wallJumpLock <= 0) {
      const accel = n.onGround ? 760 : 430;
      // Never brake a body that a blow or a leap already sent faster than walking pace.
      n.vx =
        Math.abs(n.vx) > max && Math.sign(n.vx) === dir
          ? n.vx * Math.exp(-(n.onGround ? 3 : 0.4) * dt)
          : clamp(n.vx + dir * accel * dt, -Math.max(max, Math.abs(n.vx)), Math.max(max, Math.abs(n.vx)));
    } else n.vx *= Math.exp(-(n.onGround ? (n.move && n.stepped ? 4.2 : 6.5) : 0.8) * dt);
    const nearbyLedge = wantsHeight && !n.climbTarget && Math.abs(aim.x - n.x) < 70 && aim.y > n.y - 150;
    if (
      s.hostile &&
      !n.move &&
      n.stun <= 0 &&
      n.brokenT <= 0 &&
      !plan.cautious &&
      !jetting &&
      !n.climbing &&
      n.jumpCD <= 0 &&
      n.onGround &&
      (blocking || gap || mineAhead || nearbyLedge || (wantsHeight && !n.climbTarget && Math.abs(aim.x - n.x) < 120)) &&
      (!n.climbTarget || blocking || gap || mineAhead)
    ) {
      n.vy = n.armored ? -395 : n.type === 'psion' ? -545 : -465;
      if (n.type === 'psion') n.vx *= 1.5;
      n.onGround = false;
      n.jumpCD = 0.87;
    }
    // Hug the exposed wall face while climbing, or the lip shoves climbers underneath it.
    const onFace =
      n.climbTarget &&
      wantsHeight &&
      !jetting &&
      Math.abs(n.climbTarget.x - n.x) < 24 &&
      n.y > n.climbTarget.top &&
      n.y < n.climbTarget.bottom + 235;
    if (onFace || n.climbing) n.vx = clamp((n.climbTarget.x - n.x) * 9, -65, 65);
    if (n.climbing) n.vy = -(n.undying ? 78 : n.armored ? 146 : 205);
    else if (jetting) {
      n.vx = lerp(n.vx, clamp((aim.x - n.x) * 2.3, -132, 132), Math.min(1, 3.2 * dt));
      n.vy = lerp(n.vy, -126, Math.min(1, 8 * dt));
      // Overhead with fuel to spare: cut the engine and drop on the player.
      if (s.sees && s.dy > 70 && Math.abs(s.dx) < 46 && !n.move && n.attackCD <= 0) {
        n.jetT = 0;
        beginMove(n, 'dive');
        n.moveT = 0.12;
      }
    } else n.vy = clamp(n.vy + 1390 * PHYS.gravityCoefficient * dt, -550, 735);
    let grounded = false,
      wall = 0;
    const oldFeet = n.y + n.r;
    for (let step = 0; step < 3; step++) {
      n.x += (n.vx * dt) / 3;
      n.y += (n.vy * dt) / 3;
      const fall =
        n.vy >= 0
          ? world.oneways.filter(
              (o) =>
                n.x > o.bounds.minX - 4 &&
                n.x < o.bounds.maxX + 4 &&
                oldFeet <= o.bounds.minY + 3 &&
                !(plan.aim.y > n.y + 60 && (s.hostile || led(n)) && !plan.cautious),
            )
          : [];
      const shapes = [...nearby(n.x, n.y), ...fall, ...world.movers, ...world.crumbles.filter((o) => o.life < 0.5)];
      for (let pass = 0; pass < 3; pass++) {
        let hitAny = false;
        for (const obj of shapes) {
          const hit = circlePoly(n.x, n.y, n.r, obj.poly, obj.bounds);
          if (!hit) continue;
          hitAny = true;
          const v = n.vx * hit.normal.x + n.vy * hit.normal.y;
          n.x += hit.normal.x * (hit.depth + 0.05);
          n.y += hit.normal.y * (hit.depth + 0.05);
          if (v < 0) {
            n.vx -= hit.normal.x * v;
            n.vy -= hit.normal.y * v;
          }
          if (hit.normal.y < -0.55) grounded = true;
          if (Math.abs(hit.normal.x) > 0.65) wall = hit.normal.x > 0 ? -1 : 1;
        }
        if (!hitAny) break;
      }
    }
    n.onGround = grounded;
    n.wall = wall;
    if (n.y > world.h + 50 || n.x < -40 || n.x > world.w + 40) {
      n.alive = false;
      releaseNinjaKey(n, true);
      continue;
    }
    hazards(n);
    if (!n.alive) continue;
    if (n.charm > 0) {
      allyFight(n, dt);
      continue;
    }
    takeHits(n);
    if (!n.alive) continue;
    fight(n, s, dt);
    if (!n.alive) continue;
    shoot(n, s, dt);
    if (n.type === 'psion') updatePsion(n, s, dt);
    // Assassins can throw an overhead hook and pull up toward a higher platform.
    if (n.type === 'assassin' && s.hostile && aim.y < n.y - 65 && n.hookCD <= 0 && !n.grapple) {
      const candidate = world.solids
        .filter((o) => o.bounds.maxY < n.y - 17 && o.bounds.minY > n.y - 305 && Math.abs(o.bounds.center.x - n.x) < 195)
        .sort(
          (a, b) =>
            Math.hypot(a.bounds.center.x - n.x, a.bounds.maxY - n.y) -
            Math.hypot(b.bounds.center.x - n.x, b.bounds.maxY - n.y),
        )[0];
      if (candidate) {
        n.grapple = {
          x: clamp(n.x, candidate.bounds.minX + 8, candidate.bounds.maxX - 8),
          y: candidate.bounds.maxY + 4,
          t: 0.62,
        };
        n.hookCD = 2.9;
      }
    }
    if (n.grapple) {
      const hook = n.grapple;
      hook.t -= dt;
      const ux = hook.x - n.x,
        uy = hook.y - n.y,
        mag = Math.hypot(ux, uy) || 1;
      n.vx += clamp((ux / mag) * 530 * dt, -15, 15);
      n.vy += (uy / mag) * 590 * dt;
      if (hook.t <= 0 || mag < 22) n.grapple = null;
    }
    // The throw has a fixed, readable preparation, aimed once before release.
    // A prepared throw is cancelled by a stun, not fired invisibly from it.
    if (n.throwWindup > 0) {
      if (n.stun > 0) {
        n.throwWindup = 0;
        n.throwAim = null;
      } else {
        n.throwWindup = Math.max(0, n.throwWindup - dt);
        n.face = (n.throwAim?.x ?? p.x) >= n.x ? 1 : -1;
        n.vx = clamp(n.vx, -22, 22);
        if (n.throwWindup === 0) launchEnemyKatana(n, n.throwAim);
      }
    }
    // Trained and cunning fighters sometimes commit the blade itself, from mid range.
    if (
      MINDS[n.type].hurls &&
      !n.swordLost &&
      !n.move &&
      n.throwWindup <= 0 &&
      s.sees &&
      n.stun <= 0 &&
      n.brokenT <= 0 &&
      n.throwCD <= 0 &&
      s.range > 130 &&
      s.range < 360
    ) {
      n.throwCD = 4.5 + rand() * 3;
      if (rand() < 0.4) {
        n.throwWindup = 0.65;
        n.throwAim = { x: p.x + p.vx * 0.08, y: p.y + p.vy * 0.05 };
        n.face = Math.sign(n.throwAim.x - n.x) || n.face;
      }
    }
  }
}
const onThinFloor = (x, y) =>
  [...world.oneways, ...world.movers, ...world.crumbles].some(
    (o) => x > o.bounds.minX && x < o.bounds.maxX && o.bounds.minY > y && o.bounds.minY < y + 58,
  );
