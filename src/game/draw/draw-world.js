import { FIGHTERS } from '../../characters/index.js';
import { c } from '../core/canvas.js';
import { KATANA } from '../core/config.js';
import { has, inkOf } from '../core/fighters.js';
import { TAU, clamp } from '../core/math.js';
import { SPEEDRUN } from '../core/speedrun.js';
import { barrierUp, game, p, world } from '../core/state.js';
import { view } from '../core/view.js';
import { clinching } from '../fight/clinch.js';
import { GUNS } from '../fight/guns.js';
import { fences, guardedLine } from '../fight/lines.js';
import { aimWeapon, bowSpec } from '../fight/ranged.js';
import { shieldRadius } from '../fight/specials.js';
import { nock } from '../foes/bowman.js';
import { eyeBeamEndpoint } from '../foes/senses.js';
import { polygonInfo } from '../room/collision.js';
import { drawDark, drawNight } from '../room/endless.js';
import { GATE_INKS, drawPortals } from '../room/portals.js';
import { drawKama, drawLongGun, drawRipples, drawSpinningBeam } from './draw-arms.js';
import { drawBoss, drawBossBar, drawHearts } from './draw-boss.js';
import { drawCord, drawHeldChain } from './draw-chain.js';
import { drawContraptions, drawCovers, drawForms, drawPointers } from './draw-contraptions.js';
import { drawBat, drawCourier, drawDervish, drawDog } from './draw-creatures.js';
import { ENEMY_INK, OUTLINE, drawFallen, drawFigure, drawNinja } from './draw-figure.js';
import { drawMajor } from './draw-majors.js';
import { drawBarrier, drawMount, drawMounts, drawNature, drawOrb, drawTrick } from './draw-mounts.js';
import { drawPortal, drawPrize, drawWants } from './draw-quest.js';
import { drawRhythm, drawStripBelow } from './draw-rhythm.js';
import { boxShape, cameraGoal, drawStar, line, pen, tracePoly, viewport } from './draw-shapes.js';
import { drawSplashes } from './draw-splash.js';
import { drawStyle } from './draw-style.js';
import { drawTimers } from './draw-timers.js';
import { drawDeathRagdoll } from './ragdoll.js';
import { drawBackdrop, drawMark, drawProps, drawTrim, drawWeather, drawWindows, stoneFill, theme } from './theme.js';

export function drawPressurePuzzle() {
  const puzzle = world.pressurePuzzle;
  if (!puzzle) return;
  const b = puzzle.button,
    ratio = puzzle.progress;
  c.save();
  c.translate(b.x, b.y);
  c.fillStyle = puzzle.opened ? '#56aa9f' : puzzle.pinned ? '#d6be6c' : '#a77844';
  c.fillRect(-11, -14, 22, 28);
  c.strokeStyle = '#47392d';
  c.lineWidth = 2.1;
  c.strokeRect(-13, -16, 26, 32);
  c.fillStyle = '#292a33';
  c.fillRect(-6, -9, 12, 18);
  c.fillStyle = '#f5d980';
  c.fillRect(-2, -9, 4, 18);
  c.fillStyle = '#554b58';
  c.fillRect(-20, -26, 40, 4);
  c.fillStyle = '#f0d05c';
  c.fillRect(-20, -26, 40 * ratio, 4);
  c.restore();
  if (!puzzle.opened) {
    const gate = world.solids.find((s) => s.pressureDoor);
    if (gate) {
      const bounds = polygonInfo(gate.poly);
      c.fillStyle = 'rgba(240,204,94,.58)';
      c.fillRect(bounds.minX - 2, bounds.minY, 4, bounds.maxY - bounds.minY);
    }
  }
}

export function drawKing() {
  const k = world.king;
  if (!k || !k.alive) return;
  c.save();
  c.translate(k.x, k.y);
  c.scale(k.face || 1, 1);
  if (k.inv > 0 && Math.floor(game.sceneTime * 18) % 2 === 0) c.globalAlpha = 0.62;
  const walking = Math.sin(game.sceneTime * 3.6) * Math.min(3.5, Math.abs(k.vx) * 0.056);
  // Broad, lumbering cyclops body and a single unmistakable eye.
  c.fillStyle = '#555663';
  c.strokeStyle = '#262731';
  c.lineWidth = 2.8;
  c.beginPath();
  c.ellipse(0, -4, 21, 24, 0, 0, TAU);
  c.fill();
  c.stroke();
  line(-10, 12, -14 + walking, 27, 9, '#444956');
  line(9, 12, 15 - walking, 27, 9, '#444956');
  c.fillStyle = '#777c87';
  c.beginPath();
  c.ellipse(1, -25, 17, 17, 0, 0, TAU);
  c.fill();
  c.stroke();
  c.fillStyle = '#f0e6cb';
  c.beginPath();
  c.ellipse(5, -27, 8.5, 8, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#b35c62';
  c.beginPath();
  c.arc(7, -27, 3.2, 0, TAU);
  c.fill();
  c.fillStyle = '#252731';
  c.beginPath();
  c.arc(7.5, -27, 1.4, 0, TAU);
  c.fill();
  c.strokeStyle = '#292d36';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(-5, -38);
  c.quadraticCurveTo(4, -42, 13, -37);
  c.stroke();
  const winding = k.state === 'windup',
    smashing = k.state === 'attack';
  if (winding) {
    const pulse = 0.5 + 0.3 * Math.sin(game.sceneTime * 18);
    line(-15, -13, -23, -45, 10, '#676c76');
    line(15, -13, 24, -45, 10, '#676c76');
    c.fillStyle = '#777c85';
    c.beginPath();
    c.arc(-24, -47, 9, 0, TAU);
    c.arc(25, -47, 9, 0, TAU);
    c.fill();
    c.strokeStyle = `rgba(188,63,75,${pulse})`;
    c.lineWidth = 3;
    c.beginPath();
    c.arc(19, 18, 66, 0.05, Math.PI - 0.05);
    c.stroke();
    c.fillStyle = 'rgba(49,37,43,.68)';
    c.fillRect(-28, -61, 56, 4);
    c.fillStyle = '#d16b6e';
    c.fillRect(-27, -60, 54 * (1 - clamp(k.stateT / 0.82, 0, 1)), 2);
  } else if (smashing) {
    line(-16, -12, 14, 13, 11, '#676c76');
    line(15, -13, 20, 16, 11, '#676c76');
    c.fillStyle = '#888c95';
    c.beginPath();
    c.arc(16, 16, 12, 0, TAU);
    c.fill();
    if (k.attackDone) {
      c.strokeStyle = 'rgba(214,78,75,.75)';
      c.lineWidth = 4;
      c.beginPath();
      c.ellipse(23, 25, 57, 10, 0, Math.PI, TAU);
      c.stroke();
    }
  } else {
    line(-16, -13, -23, 5, 10, '#676c76');
    line(15, -13, 25, 5, 10, '#676c76');
    c.fillStyle = '#777c85';
    c.beginPath();
    c.arc(-23, 6, 10, 0, TAU);
    c.arc(25, 6, 10, 0, TAU);
    c.fill();
  }
  c.restore();
}

export function drawEscort() {
  const e = world.escort;
  if (!e || !e.alive) return;
  c.save();
  c.translate(e.x, e.y);
  drawFigure({ ...e, x: 0, y: 0, type: 'escort', unarmed: true, onGround: Math.abs(e.vy || 0) < 60 }, true);
  c.textAlign = 'center';
  c.font = 'bold 10px ui-monospace,monospace';
  c.fillStyle = e.rescued ? '#405e57' : '#66523b';
  c.fillText(e.rescued ? 'ESCORT' : 'RESCUE', 0, -36);
  if (e.rescued) {
    c.fillStyle = '#4d4651';
    c.fillRect(-14, -34, 28, 3);
    c.fillStyle = e.hp === 1 ? '#cd5366' : '#5da78c';
    c.fillRect(-14, -34, (28 * e.hp) / (world.mission?.kind === 'protect' ? 4 : 3), 3);
  }
  c.restore();
}

// A coin on its edge, turning. No two in step.
function drawCoin(x, y) {
  const turn = Math.cos(game.worldTime * 3.2 + x * 0.05 + y * 0.03),
    w = Math.max(1.4, Math.abs(turn) * 7),
    side = Math.sign(turn) || 1;
  c.fillStyle = '#a8792a';
  c.beginPath();
  c.ellipse(x + side * 1.6, y, w, 7.2, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#f4c93d';
  c.beginPath();
  c.ellipse(x, y, w, 7.2, 0, 0, TAU);
  c.fill();
  if (w < 3) return;
  c.strokeStyle = '#c4932f';
  c.lineWidth = 1.3;
  c.beginPath();
  c.ellipse(x, y, w * 0.66, 4.8, 0, 0, TAU);
  c.stroke();
  c.fillStyle = 'rgba(255,250,214,.95)';
  c.beginPath();
  c.ellipse(x - w * 0.36, y - 2.6, w * 0.2, 1.7, 0.5, 0, TAU);
  c.fill();
}
export function drawWorld() {
  if (!view.phone) drawStripBelow();
  if (!p) return;
  const eye = cameraGoal();
  game.cameraX += (eye.x - game.cameraX) * (world.endless ? 0.18 : 0.12);
  game.cameraY += (eye.y - game.cameraY) * (world.endless ? 0.18 : 0.12);
  c.setTransform(view.k, 0, 0, view.k, 0, 0);
  const look = theme(),
    stone = stoneFill();
  c.fillStyle = view.phone ? look.stone : '#cfced6'; // a phone may see past the walls
  c.fillRect(0, 0, view.w, view.h);
  c.save();
  const jolt = () => (game.shake > 0 ? (Math.random() - 0.5) * game.shake * 2 : 0);
  c.translate(-game.cameraX + jolt(), -game.cameraY + jolt());
  c.fillStyle = stone;
  c.fillRect(0, 0, world.w, world.h);
  drawBackdrop();
  drawProps();
  for (const s of world.solids) {
    if (s.look) continue; // drawn whole, below
    if (s.seal || s.bramble) {
      drawBarrier(s);
      continue;
    }
    const fill = s.gateStage || s.pullGate !== undefined ? '#cba747' : s.material === 'slick' ? '#98adb8' : stone;
    tracePoly(s.poly);
    c.fillStyle = fill;
    c.fill();
    drawWindows(s);
    if (s.gateStage) {
      const b = s.bounds;
      c.fillStyle = '#725a22';
      c.fillRect(b.center.x - 4, b.center.y - 7, 8, 14);
      c.fillStyle = '#fff4b9';
      c.font = 'bold 10px monospace';
      c.textAlign = 'center';
      c.fillText(String(s.gateStage), b.center.x, b.center.y + 4);
    }
    if (s.material === 'slick') {
      c.save();
      tracePoly(s.poly);
      c.clip();
      const b = s.bounds;
      for (let y = b.minY - 200; y < b.maxY + 200; y += 17) {
        line(b.minX - 20, y, b.maxX + 20, y + 33, 1, 'rgba(238,248,252,.48)');
      }
      c.restore();
    }
  }
  drawForms();
  // A lit lip on every walkable top edge makes the route readable at a glance.
  c.fillStyle = look.lit;
  for (const e of world.edges) c.fillRect(e.x, e.y, e.w, 3);
  drawTrim();
  drawPressurePuzzle();
  for (const m of world.movers) boxShape(m.poly, '#6a7581', '#444451');
  for (const a of world.oneways) if (!a.rail) boxShape(a.poly, look.ledge);
  drawContraptions();
  for (const cr of world.crumbles) {
    if (cr.life > 0.5) continue;
    boxShape(cr.poly, cr.life > 0 ? '#a0a0a8' : '#86838d');
    const b = cr.bounds;
    for (let x = b.minX + 8; x < b.maxX - 3; x += 12) line(x, b.minY + 1, x + 5, b.maxY - 1, 1, '#cbc9d0');
  }
  for (const spring of world.springs) {
    boxShape(spring.poly, spring.glow > 0 ? '#92d0d1' : '#5f96a5');
    let b = spring.bounds;
    for (let x = b.minX + 8; x < b.maxX - 4; x += 17) line(x, b.minY, x + 5, b.minY + 6, 2, '#d4eff1');
  }
  for (const bow of world.bowPickups || []) {
    if (bow.collected) continue;
    c.save();
    c.translate(bow.x, bow.y);
    c.strokeStyle = '#704a32';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(-3, -11);
    c.quadraticCurveTo(9, 0, -3, 11);
    c.stroke();
    line(-3, -11, -3, 11, 1.3, '#c2a583');
    line(-3, 0, 10, 0, 1.6, '#38343c');
    c.fillStyle = '#b9906b';
    c.beginPath();
    c.moveTo(13, 0);
    c.lineTo(7, -3.4);
    c.lineTo(7, 3.4);
    c.fill();
    c.restore();
  }
  for (const target of world.bowTargets || []) drawMark(target);
  for (const g of world.gold) if (!g.got) drawCoin(g.x, g.y);
  if (world.mainGold && !world.mainGold.got) {
    drawPrize(world.mainGold.x, world.mainGold.y);
  }
  // A dojo is a fixed tile-grid enemy source, not a teleporting foe.
  for (const d of world.dojos || []) {
    c.save();
    c.translate(d.x, d.y - 10);
    c.fillStyle = '#575360';
    c.fillRect(-16, -14, 32, 28);
    c.fillStyle = '#d7d0cf';
    c.fillRect(-11, -10, 22, 18);
    c.fillStyle = '#55505d';
    c.fillRect(-4, -1, 8, 9);
    c.strokeStyle = '#45404d';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-20, -15);
    c.lineTo(0, -23);
    c.lineTo(20, -15);
    c.stroke();
    c.fillStyle = '#bd765e';
    c.fillRect(-8, -14, 16, 3);
    c.fillStyle = '#d9c8af';
    c.fillRect(-13, 12, 26, 2);
    c.restore();
  }
  for (const m of world.mines) {
    if (!m.active) continue;
    c.save();
    c.translate(m.x, m.y);
    c.fillStyle = '#735b6a';
    c.strokeStyle = '#4d4350';
    c.lineWidth = 1.2;
    for (let i = 0; i < 8; i++) {
      let a = (i * TAU) / 8;
      line(Math.cos(a) * 5, Math.sin(a) * 5, Math.cos(a) * 9, Math.sin(a) * 9, 2, '#5d4c58');
    }
    c.beginPath();
    c.arc(0, 0, 5.5, 0, TAU);
    c.fill();
    c.stroke();
    c.fillStyle = '#b7657d';
    c.fillRect(-2, -2, 4, 4);
    c.restore();
  }
  for (const b of world.crates) {
    if (!b.alive) continue;
    c.fillStyle = '#8b7e78';
    c.fillRect(b.x - 12, b.y - 12, 24, 24);
    c.strokeStyle = '#544c4b';
    c.lineWidth = 1.8;
    c.strokeRect(b.x - 12, b.y - 12, 24, 24);
    c.fillStyle = '#e5dcc7';
    c.fillRect(b.x - 9, b.y - 9, 18, 18);
    c.fillStyle =
      {
        key: '#c4a046',
        rope: '#658e96',
        chain: '#677b92',
        gold: '#deb34e',
        shield: '#8bc1b6',
        barrier: '#38a7bc',
        stealth: '#6d6b8e',
        dual: '#9a6b81',
        star: '#41475a',
        doublejump: '#8a80ce',
        teleport: '#55acac',
        slow: '#5f6fae',
        portal: '#2fa7b5',
        shotgun: '#5b4030',
        rifle: '#33343c',
        rocketgun: '#4c5a3c',
        longbow: '#6b4a2a',
        time: '#af819c',
      }[b.item] || '#666';
    if (b.item === 'chain') {
      c.fillStyle = '#39475a';
      c.fillRect(b.x - 7, b.y - 3, 14, 6);
      c.fillStyle = '#a9c1d0';
      c.fillRect(b.x + 3, b.y - 6, 4, 4);
    }
    if (b.item === 'key') {
      if (b.stage) {
        c.fillStyle = '#4d442b';
        c.font = 'bold 10px monospace';
        c.textAlign = 'center';
        c.fillText(String(b.stage), b.x + 8, b.y - 10);
        c.fillStyle = '#c4a046';
      }
      c.beginPath();
      c.arc(b.x - 3, b.y - 3, 4, 0, TAU);
      c.fill();
      c.fillRect(b.x, b.y - 4, 3, 12);
      c.fillRect(b.x + 1, b.y + 4, 6, 3);
    } else if (b.item === 'rope') {
      c.beginPath();
      c.arc(b.x, b.y, 6, 0, TAU * 1.5);
      c.lineWidth = 2.7;
      c.strokeStyle = '#658e96';
      c.stroke();
      c.fillRect(b.x + 4, b.y + 4, 4, 4);
    } else if (b.item === 'longbow' || b.item === 'bow') {
      c.strokeStyle = '#6b4a2a';
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(b.x - 3, b.y - 8);
      c.quadraticCurveTo(b.x + 7, b.y, b.x - 3, b.y + 8);
      c.stroke();
      line(b.x - 3, b.y - 8, b.x - 3, b.y + 8, 1, '#4fae5a');
      line(b.x - 7, b.y, b.x + 7, b.y, 1.5, '#2b2a24');
    } else if (GUNS[b.item]) {
      drawLongGun(b.x - 5, b.y + 1, -0.35, 1, b.item, 0.72);
    } else if (b.item === 'time') {
      c.beginPath();
      c.arc(b.x, b.y, 6, 0, TAU);
      c.strokeStyle = '#af819c';
      c.lineWidth = 2;
      c.stroke();
      line(b.x, b.y, b.x, b.y - 4, 1.7, '#af819c');
      line(b.x, b.y, b.x + 3, b.y + 1, 1.7, '#af819c');
    } else if (b.item === 'shield' || b.item === 'barrier') {
      c.beginPath();
      c.moveTo(b.x, b.y - 8);
      c.lineTo(b.x + 7, b.y - 4);
      c.lineTo(b.x + 6, b.y + 4);
      c.lineTo(b.x, b.y + 9);
      c.lineTo(b.x - 6, b.y + 4);
      c.lineTo(b.x - 7, b.y - 4);
      c.closePath();
      c.fill();
    } else if (b.item === 'stealth') {
      c.beginPath();
      c.ellipse(b.x, b.y, 7, 4.5, 0, 0, TAU);
      c.strokeStyle = '#6d6b8e';
      c.lineWidth = 2;
      c.stroke();
      c.beginPath();
      c.arc(b.x, b.y, 2, 0, TAU);
      c.fill();
      line(b.x - 8, b.y + 7, b.x + 8, b.y - 8, 2.2, '#6d6b8e');
    } else if (b.item === 'dual') {
      line(b.x - 6, b.y - 7, b.x + 6, b.y + 7, 2.5, '#9a6b81');
      line(b.x + 6, b.y - 7, b.x - 6, b.y + 7, 2.5, '#9a6b81');
      line(b.x - 9, b.y + 3, b.x - 3, b.y + 8, 2, '#9a6b81');
      line(b.x + 9, b.y + 3, b.x + 3, b.y + 8, 2, '#9a6b81');
    } else if (b.item === 'slow') {
      // An hourglass.
      c.beginPath();
      c.moveTo(b.x - 6, b.y - 8);
      c.lineTo(b.x + 6, b.y - 8);
      c.lineTo(b.x - 6, b.y + 8);
      c.lineTo(b.x + 6, b.y + 8);
      c.closePath();
      c.fill();
    } else if (b.item === 'portal') {
      GATE_INKS.forEach((ink, i) => {
        c.beginPath();
        c.ellipse(b.x - 4 + i * 8, b.y, 3, 7, 0, 0, TAU);
        c.strokeStyle = ink;
        c.lineWidth = 2.4;
        c.stroke();
      });
    } else if (b.item === 'doublejump') {
      c.font = 'bold 17px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('↟²', b.x, b.y + 1);
    } else if (b.item === 'star') {
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        line(b.x, b.y, b.x + Math.cos(a) * 8, b.y + Math.sin(a) * 8, 3, '#41475a');
      }
      c.fillRect(b.x - 2, b.y - 2, 4, 4);
    } else {
      c.fillRect(b.x - 5, b.y - 5, 10, 10);
    }
    line(b.x - 12, b.y - 12, b.x - 5, b.y - 5, 1, '#6f6660');
    line(b.x + 12, b.y - 12, b.x + 5, b.y - 5, 1, '#6f6660');
  }
  drawPortal();
  for (const d of world.drones) {
    if (!d.alive) continue;
    c.save();
    c.translate(d.x, d.y);
    c.fillStyle = d.alert > 0.38 ? '#7ba6b0' : '#5e9cac';
    c.beginPath();
    c.arc(0, 0, d.r, 0, TAU);
    c.fill();
    c.strokeStyle = '#2f5560';
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = '#f4f8fb';
    c.beginPath();
    c.ellipse(0, 0, 7.8, 5.5, 0, 0, TAU);
    c.fill();
    c.fillStyle = d.sees ? '#c62029' : '#2d4956';
    c.beginPath();
    c.arc(0, 0, 2.8, 0, TAU);
    c.fill();
    if ((d.laserCharge || 0) > 0 && d.laserAim) {
      const end = eyeBeamEndpoint(d, d.laserAim);
      const progress = 1 - d.laserCharge / 0.58;
      c.strokeStyle = 'rgba(255,70,84,' + (0.44 + progress * 0.48) + ')';
      c.lineWidth = 1.3 + progress * 1.8;
      c.setLineDash([8, 5]);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(end.x - d.x, end.y - d.y);
      c.stroke();
      c.setLineDash([]);
      c.strokeStyle = '#e44257';
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(0, 0, d.r + 5, -Math.PI / 2, -Math.PI / 2 + TAU * progress);
      c.stroke();
    } else if (d.sees) {
      c.strokeStyle = 'rgba(198,32,41,.25)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(p.x - d.x, p.y - d.y);
      c.stroke();
      c.strokeStyle = 'rgba(198,32,41,.58)';
      c.beginPath();
      c.arc(0, 0, d.r + 4, 0, TAU);
      c.stroke();
    }
    c.restore();
  }
  for (const s of world.saws) {
    c.save();
    c.translate(s.x, s.y);
    c.rotate(game.sceneTime * 5);
    c.fillStyle = '#685d71';
    c.beginPath();
    for (let i = 0; i < 24; i++) {
      let a = (i / 24) * TAU,
        r = i % 2 ? 12 : 17;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    c.fill();
    c.fillStyle = '#d4cfd8';
    c.beginPath();
    c.arc(0, 0, 5, 0, TAU);
    c.fill();
    c.restore();
  }
  for (const blade of world.bladeRunners) {
    if (!blade.alive) continue;
    c.save();
    c.translate(blade.x, blade.y);
    c.rotate(blade.angle);
    c.fillStyle = '#4b4652';
    c.strokeStyle = '#201e27';
    c.lineWidth = 1.3;
    for (let arm = 0; arm < 4; arm++) {
      c.rotate(Math.PI / 2);
      c.beginPath();
      c.moveTo(-4, -3);
      c.lineTo(16, 0);
      c.lineTo(-4, 3);
      c.closePath();
      c.fill();
      c.stroke();
    }
    c.beginPath();
    c.arc(0, 0, 5, 0, TAU);
    c.fillStyle = '#e1d5da';
    c.fill();
    c.beginPath();
    c.arc(0, 0, 2, 0, TAU);
    c.fillStyle = '#413e4a';
    c.fill();
    c.restore();
  }
  for (const t of world.turrets) {
    if (!t.alive) continue;
    c.save();
    c.translate(t.x, t.y);
    c.fillStyle = '#77717f';
    c.fillRect(-13, -11, 26, 22);
    c.strokeStyle = '#423b4b';
    c.lineWidth = 2;
    c.strokeRect(-13, -11, 26, 22);
    if ((t.lock || 0) > 0.12) {
      c.strokeStyle = t.lock > 0.45 ? '#c62029' : '#e5a2b1';
      c.lineWidth = 1.5;
      c.strokeRect(-16, -14, 32, 28);
    }
    c.rotate(Math.atan2(p.y - t.y, p.x - t.x));
    c.fillStyle = '#4c4656';
    c.fillRect(0, -4, 21, 8);
    c.fillStyle = t.lock > 0.45 ? '#c62029' : '#d47088';
    c.fillRect(-4, -3, 7, 6);
    c.restore();
  }
  for (const k of world.rockets) {
    if (!k.alive) continue;
    c.save();
    c.translate(k.x, k.y);
    c.strokeStyle = '#5c5160';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, 16, 0, TAU);
    c.stroke();
    c.fillStyle = '#8f617d';
    c.beginPath();
    c.arc(0, 0, 7, 0, TAU);
    c.fill();
    c.restore();
  }
  for (const t of world.thwumps) {
    if (!t.alive) continue;
    c.fillStyle = '#595664';
    c.fillRect(t.x - 20, t.y - 20, 40, 40);
    c.fillStyle = '#978e9c';
    c.fillRect(t.x - 12, t.y - 12, 24, 24);
    c.fillStyle = '#c9c3cf';
    c.fillRect(t.x - 20, t.y - 22, 40, 3);
    c.fillStyle = '#393844';
    c.fillRect(t.x - 8, t.y - 3, 5, 6);
    c.fillRect(t.x + 3, t.y - 3, 5, 6);
  }
  drawPortals();
  for (const b of world.bats) if (b.alive) drawBat(b);
  if (world.courier?.alive) drawCourier(world.courier);
  for (const dog of world.dogs) if (dog.alive) drawDog(dog);
  for (const d of world.demons) if (d.alive) drawDervish(d);
  drawMajor(false);
  drawBodies();
  drawMounts();
  for (const n of world.ninjas) {
    if (n.type === 'assassin' && n.grapple) line(n.x, n.y - 8, n.grapple.x, n.grapple.y, 1.4, '#84818c');
    if (n.clone) c.globalAlpha = 0.8; // look closely
    drawFigure(n, true);
    c.globalAlpha = 1;
    if (n.alive && (n.throwWindup || 0) > 0) {
      const progress = 1 - clamp(n.throwWindup / 0.65, 0, 1);
      // Telegraph: overhead raised blade, a filling bar, and a short aiming trace.
      c.fillStyle = 'rgba(26,23,29,.73)';
      c.fillRect(n.x - 16, n.y - 36, 32, 4.5);
      c.fillStyle = '#bc5960';
      c.fillRect(n.x - 15, n.y - 35, 30 * progress, 2.5);
      const target = n.throwAim || p;
      const mag = Math.hypot(target.x - n.x, target.y - n.y) || 1;
      line(
        n.x + n.face * 8,
        n.y - 13,
        n.x + ((target.x - n.x) / mag) * 37,
        n.y - 13 + ((target.y - n.y) / mag) * 37,
        1.4,
        'rgba(169,62,73,.72)',
      );
    }
    if (n.jetpack && n.alive) {
      c.save();
      c.translate(n.x, n.y);
      c.scale(n.face || 1, 1);
      c.fillStyle = ENEMY_INK;
      c.fillRect(-9, -5, 5, 11);
      c.strokeStyle = OUTLINE;
      c.lineWidth = 1.2;
      c.strokeRect(-9, -5, 5, 11);
      if (n.jetT > 0) {
        const h = 4 + Math.sin(game.sceneTime * 23 + n.x) * 2;
        c.fillStyle = '#f1a65b';
        c.beginPath();
        c.moveTo(-7, 6);
        c.lineTo(-7 - h * 0.35, 8 + h);
        c.lineTo(-3, 6);
        c.fill();
      }
      c.restore();
    }
    if (n.hero && n.alive && n.alertT > 0) drawName(n);
    if (n.type === 'elf' && n.alive && !(n.downT > 0)) drawElfBow(n);
    if (n.type === 'archer' && n.alive) {
      // Dedicated archer animation: planted stance, drawn string, visible nocked arrow.
      // The draw ramps as the next ballistic shot approaches.
      const draw = clamp(1 - (n.arrowCD ?? 1.8) / 0.68, 0, 1);
      const bob = Math.sin(game.sceneTime * 3.6 + n.x * 0.11) * 0.36;
      c.save();
      c.translate(n.x, n.y - 7 + bob);
      c.scale(n.face, 1);
      c.strokeStyle = '#181819';
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(7, -13);
      c.quadraticCurveTo(21, 0, 7, 13);
      c.stroke();
      c.strokeStyle = '#77737a';
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(7, -13);
      c.lineTo(-8 * draw, 0);
      c.lineTo(7, 13);
      c.stroke();
      line(-8 * draw, 0, 20 - 8 * draw, 0, 1.5, '#101115');
      c.fillStyle = '#202027';
      c.beginPath();
      c.moveTo(22 - 8 * draw, 0);
      c.lineTo(15 - 8 * draw, -2.7);
      c.lineTo(15 - 8 * draw, 2.7);
      c.fill();
      c.restore();
    }
  }
  drawWants(p);
  drawSplashes();
  drawGunDrops();
  drawTimers();
  // Gold key above each required fighter; the key remains visible after defeat.
  for (const n of world.ninjas) {
    if (!n.alive || !n.requiredKey || n.keyReleased) continue;
    c.save();
    c.translate(n.x - 4, n.y - 30);
    c.fillStyle = '#e9c053';
    c.strokeStyle = '#7e5e29';
    c.lineWidth = 1;
    c.beginPath();
    c.arc(0, 0, 3.4, 0, TAU);
    c.fill();
    c.stroke();
    c.fillRect(2.8, -1.3, 9.2, 2.6);
    c.fillRect(9.2, 0, 2.3, 4);
    c.restore();
  }
  for (const key of world.ninjaKeyDrops || []) {
    c.save();
    c.translate(key.x, key.y);
    c.fillStyle = '#f1c85b';
    c.strokeStyle = '#886a28';
    c.lineWidth = 1;
    c.beginPath();
    c.arc(0, 0, 4.2, 0, TAU);
    c.fill();
    c.stroke();
    c.fillRect(3, -1.6, 12, 3.2);
    c.fillRect(11, 0, 2.6, 5);
    c.restore();
  }
  // Enemy katana remains visible in flight and on the ground; owner must retrieve it.
  for (const n of world.ninjas) {
    const sw = n.thrownSword;
    if (!sw) continue;
    c.save();
    if (!sw.grounded) {
      line(
        sw.x - sw.vx * 0.065,
        sw.y - sw.vy * 0.065,
        sw.x,
        sw.y,
        3,
        sw.deflected ? 'rgba(48,165,170,.55)' : 'rgba(196,73,87,.48)',
      );
    } else {
      const claimable = !p.dead && p.swordsHeld < 2 && p.rangedMode !== 'bow';
      c.strokeStyle = claimable ? 'rgba(45,165,140,.88)' : sw.deflected ? 'rgba(48,165,170,.8)' : 'rgba(139,94,107,.8)';
      c.lineWidth = claimable ? 2 : 1.4;
      c.beginPath();
      c.arc(sw.x, sw.y, 12 + Math.sin(game.sceneTime * 4) * 1.3, 0, TAU);
      c.stroke();
      if (claimable && Math.hypot(sw.x - p.x, sw.y - p.y) < 90) {
        c.save();
        c.fillStyle = '#197d69';
        c.textAlign = 'center';
        c.font = 'bold 9px monospace';
        c.fillText('TAKE SWORD', sw.x, sw.y - 21);
        c.restore();
      }
    }
    c.translate(sw.x, sw.y);
    c.rotate(sw.grounded ? -0.45 : sw.angle);
    line(-8, 0, 5, 0, 4.5, '#292a33');
    line(4, 0, 23, 0, 4, '#f3eee3');
    line(5, -5, 5, 5, 2.9, sw.deflected ? '#3eacb5' : '#bb4356');
    c.restore();
  }
  drawKing();
  drawBoss();
  drawEscort();
  drawPlayerArrowProjectiles();
  for (const b of world.bossBolts) {
    c.fillStyle = '#b06487';
    c.beginPath();
    c.arc(b.x, b.y, b.r, 0, TAU);
    c.fill();
    c.fillStyle = '#f2c9df';
    c.fillRect(b.x - 1.5, b.y - 1.5, 3, 3);
  }
  for (const b of world.bullets) {
    if (b.slug) {
      const k = 0.022;
      line(b.x - b.vx * k, b.y - b.vy * k, b.x, b.y, 2.6, b.deflected ? '#469b9b' : 'rgba(178,120,60,.55)');
      line(b.x - b.vx * 0.006, b.y - b.vy * 0.006, b.x, b.y, 3.4, '#24232a');
      continue;
    }
    if (b.seed) {
      drawOrb(b);
      continue;
    }
    if (b.star) {
      drawStar(b.x, b.y, 5.4, game.worldTime * 22, b.deflected ? '#469b9b' : '#24232a');
      continue;
    }
    if (b.arrow) {
      const angle = Math.atan2(b.vy, b.vx),
        len = 9;
      line(
        b.x - Math.cos(angle) * len * 0.6,
        b.y - Math.sin(angle) * len * 0.6,
        b.x + Math.cos(angle) * len * 0.5,
        b.y + Math.sin(angle) * len * 0.5,
        1.9,
        b.deflected ? '#469b9b' : '#24232a',
      );
      continue;
    }
    if (b.laser) {
      const hot = b.life < 0.3 && b.life > 0.045;
      line(b.a.x, b.a.y, b.b.x, b.b.y, hot ? 9 : 3, hot ? 'rgba(228,46,68,.28)' : 'rgba(190,56,71,.48)');
      line(b.a.x, b.a.y, b.b.x, b.b.y, hot ? 3.7 : 1.5, hot ? '#fff2f1' : 'rgba(255,175,184,.7)');
    } else {
      c.fillStyle = b.eye ? '#c62029' : '#cb618a';
      c.beginPath();
      c.arc(b.x, b.y, 4, 0, TAU);
      c.fill();
      if (b.eye) {
        c.strokeStyle = '#3d0910';
        c.lineWidth = 1;
        c.stroke();
      }
    }
  }
  for (const m of world.missiles) {
    c.save();
    c.translate(m.x, m.y);
    c.rotate(Math.atan2(m.vy, m.vx));
    c.fillStyle = '#a65480';
    c.beginPath();
    c.moveTo(10, 0);
    c.lineTo(-8, -5);
    c.lineTo(-8, 5);
    c.closePath();
    c.fill();
    c.restore();
  }
  drawRipples();
  for (const { psi } of world.ninjas) if (psi?.saber) drawSpinningBeam(psi.saber.x, psi.saber.y, psi.saber.spin);
  for (const sw of world.thrownSwords) {
    if (sw.beam) {
      drawSpinningBeam(sw.x, sw.y, sw.angle);
      continue;
    }
    c.save();
    c.translate(sw.x, sw.y);
    c.rotate(sw.grounded ? -0.53 : sw.angle);
    line(-5, 0, 0, 0, 3.3, '#111116');
    line(0, 0, KATANA.length, 0, 2.7, '#080809');
    line(-2, -4, -2, 4, 2, '#5e5a63');
    c.restore();
    if (sw.grounded) {
      c.strokeStyle = 'rgba(44,43,49,.5)';
      c.lineWidth = 1.1;
      c.beginPath();
      c.arc(sw.x, sw.y, 12 + Math.sin(game.sceneTime * 5) * 1.4, 0, TAU);
      c.stroke();
    }
  }
  if (p.ropeCast?.life > 0 && !p.rope) {
    const cast = p.ropeCast,
      progress = 1 - cast.life / cast.duration;
    const length = cast.range * clamp(progress * 5, 0, 1);
    // Launch point follows the moving character for the whole firing animation.
    const root = { x: p.x, y: p.y - 8 };
    const tip = { x: root.x + cast.dx * length, y: root.y + cast.dy * length };
    line(root.x, root.y, tip.x, tip.y, 1.6, 'rgba(70,66,78,.68)');
    c.fillStyle = '#39353d';
    c.beginPath();
    c.arc(tip.x, tip.y, 2.5, 0, TAU);
    c.fill();
  }
  if (p.hovering && has('chain')) {
    // The propeller: the chain nearly flat over his head, and what is left of its last few turns.
    const hub = { x: p.x + p.face * 2.5, y: p.y - 19 },
      turn = game.worldTime * 27,
      end = (back) => ({ x: hub.x + Math.cos(turn - back) * 36, y: hub.y - 2 + Math.sin(turn - back) * 6 });
    c.save();
    c.strokeStyle = 'rgba(70,66,78,.16)';
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(hub.x, hub.y - 2, 36, 6, 0, 0, TAU);
    c.stroke();
    for (const back of [0.9, 0.6, 0.3]) line(hub.x, hub.y, end(back).x, end(back).y, 1.4, `rgba(70,66,78,${0.34 - back * 0.28})`); // prettier-ignore
    c.restore();
    drawHeldChain([end(0), hub]);
    drawKama(end(0).x, end(0).y, Math.atan2(Math.sin(turn) * 6, Math.cos(turn) * 36), p.face);
  }
  if (p.rope) {
    const rope = p.rope;
    const points = [rope, ...(rope.pivots || []), p];
    if (has('chain') && !rope.hook?.hangs) {
      drawHeldChain(points);
      drawKama(rope.x, rope.y, Math.atan2(rope.y - points[1].y, rope.x - points[1].x), p.face);
    } else drawCord(points, rope.hook?.hangs - rope.length);
    for (const pivot of rope.pivots || []) {
      c.fillStyle = '#6f6c77';
      c.beginPath();
      c.arc(pivot.x, pivot.y, 3, 0, TAU);
      c.fill();
    }
    c.fillStyle = '#48484e';
    c.beginPath();
    c.arc(rope.x, rope.y, 4.5, 0, TAU);
    c.fill();
    c.strokeStyle = '#b5b4b9';
    c.lineWidth = 1.3;
    c.stroke();
  }
  if (barrierUp()) {
    const left = clamp(p.specials.barrier.active / p.specials.barrier.duration, 0, 1);
    const integrity = clamp(p.shieldIntegrity ?? 1, 0, 1);
    // Shrinks with every blocked impact and also ages gently during its 3s life.
    const size = shieldRadius();
    const fade = left * left * (0.28 + 0.72 * integrity);
    c.beginPath();
    c.arc(p.x, p.y, size + Math.sin(game.sceneTime * 13) * 0.6, 0, TAU);
    c.strokeStyle = `rgba(41,167,182,${(0.8 * fade).toFixed(3)})`;
    c.lineWidth = 1.6 + 1.2 * integrity;
    c.stroke();
    c.beginPath();
    c.arc(p.x, p.y, size + 4, 0, TAU);
    c.strokeStyle = `rgba(115,216,227,${(0.28 * fade).toFixed(3)})`;
    c.lineWidth = 1.2;
    c.stroke();
  }
  if (p.birdSlow > 0) {
    c.fillStyle = 'rgba(125,116,161,.55)';
    c.beginPath();
    c.arc(p.x, p.y - 20, 2.5, 0, TAU);
    c.fill();
  }
  if (p.shield > 0) {
    c.beginPath();
    c.arc(p.x, p.y, 19, 0, TAU);
    c.strokeStyle = 'rgba(91,152,152,.56)';
    c.lineWidth = 1.9;
    c.stroke();
  }
  drawMajor(true);
  game.particles.forEach(pen.particle);
  SPEEDRUN.draw();
  if (p.dead) drawDeathRagdoll();
  else {
    if (p.mount) drawMount(p.mount);
    drawNinja();
    drawAlternativeWeapon();
    drawDuel();
  }
  // Small three-second capture indicator: no text obscuring the tiny ninja.
  const captureProgress = p.batCarrier?.carrying
    ? (p.batCarrier.grabAge || 0) / 1.5
    : p.heldDog?.latched
      ? (p.heldDog.latchT || 0) / 1.5
      : null;
  if (captureProgress !== null && !p.dead) {
    c.fillStyle = 'rgba(35,33,39,.50)';
    c.fillRect(p.x - 16, p.y - 36, 32, 4);
    c.fillStyle = captureProgress > 0.72 ? '#d23843' : '#dda95e';
    c.fillRect(p.x - 15, p.y - 35, 30 * clamp(captureProgress, 0, 1), 2);
  }
  if (p.dead && game.lastDeath) {
    c.save();
    c.textAlign = 'center';
    c.font = '600 13px ui-monospace,monospace';
    c.fillStyle = '#5d2832';
    c.fillText(game.lastDeath.reason.toUpperCase(), game.lastDeath.x, game.lastDeath.y - 43);
    c.font = '700 12px ui-monospace,monospace';
    c.fillStyle = '#332d3a';
    c.fillText(
      p.deadT > 0 ? 'DEFEATED' : view.phone ? 'TAP TO TRY AGAIN' : 'PRESS ANY KEY OR BUTTON TO RETRY',
      game.cameraX + view.w / 2,
      game.cameraY + (view.h - view.pad) / 2 - 70,
    );
    c.restore();
  }
  drawNature();
  drawProps(true);
  drawWeather();
  drawCovers();
  drawPointers();
  drawBossBar();
  drawHearts();
  drawDark();
  drawNight();
  if (world.endless?.light) drawPortals(); // gates burn through the dark
  drawSlowTime();
  if (view.phone) drawRhythm();
  drawStyle();
  if (game.transition > 0) {
    c.fillStyle = 'rgba(228,228,234,.7)';
    c.fillRect(game.cameraX, game.cameraY, view.w, view.h);
    c.font = '700 100px ui-monospace,monospace';
    c.textAlign = 'center';
    c.fillStyle = '#686671';
    c.fillText('✓', game.cameraX + view.w / 2, game.cameraY + (view.h - view.pad) / 2);
  }
  c.restore();
}

function drawRocket(a) {
  const way = Math.atan2(a.vy, a.vx);
  c.save();
  c.translate(a.x, a.y);
  c.rotate(way);
  for (let i = 5; i > 0; i--) {
    c.fillStyle = `rgba(120,112,108,${0.34 - i * 0.055})`;
    c.beginPath();
    c.arc(-10 - i * 9, Math.sin(game.sceneTime * 30 + i * 2) * i * 0.8, 2.5 + i * 1.3, 0, TAU);
    c.fill();
  }
  line(-8, 0, -15 - Math.sin(game.sceneTime * 70) * 4, 0, 4.4, '#ffb347');
  line(-8, 0, -11, 0, 2.4, '#fff3cf');
  line(-8, 0, 5, 0, 5.6, '#4c5a3c');
  c.fillStyle = '#c02a3a';
  c.beginPath();
  c.moveTo(5, -2.8);
  c.lineTo(11, 0);
  c.lineTo(5, 2.8);
  c.fill();
  line(-7, -5.5, -4, 0, 2, '#2f3826');
  line(-7, 5.5, -4, 0, 2, '#2f3826');
  c.restore();
}
/* Visuals use the exact projectile and knife positions used for collisions. */
export function drawPlayerArrowProjectiles() {
  for (const a of world.playerArrows || []) {
    if (a.orb || a.flame) {
      drawOrb(a);
      continue;
    }
    if (a.bursts) {
      drawRocket(a);
      continue;
    }
    if (a.slug) {
      const k = a.pellet ? 0.018 : 0.03;
      line(a.x - a.vx * k, a.y - a.vy * k, a.x, a.y, a.pellet ? 1.8 : 2.6, 'rgba(255,190,90,.55)');
      line(a.x - a.vx * k * 0.4, a.y - a.vy * k * 0.4, a.x, a.y, a.pellet ? 2 : 3, '#5a3b16');
      continue;
    }
    const ang = Math.atan2(a.vy, a.vx),
      dx = Math.cos(ang),
      dy = Math.sin(ang);
    if (a.vine || a.gale || (a.hops !== undefined && a.hops > 0)) drawTrick(a, dx, dy);
    if (a.pierce) {
      line(a.x - dx * 27, a.y - dy * 27, a.x + dx * 10, a.y + dy * 10, 5, 'rgba(14,159,137,.5)');
    }
    line(a.x - dx * 12, a.y - dy * 12, a.x + dx * 7, a.y + dy * 7, 2.2, '#16171b');
    line(a.x + dx * 5, a.y + dy * 5, a.x + dx * 9 - dy * 2.9, a.y + dy * 9 + dx * 2.9, 1.8, '#42414a');
    line(a.x + dx * 5, a.y + dy * 5, a.x + dx * 9 + dy * 2.9, a.y + dy * 9 - dx * 2.9, 1.8, '#42414a');
    line(a.x - dx * 10, a.y - dy * 10, a.x - dx * 13 + dy * 3, a.y - dy * 13 - dx * 3, 1.1, '#b0a2a0');
  }
}

export function drawAlternativeWeapon() {
  const aim = aimWeapon();
  if (p.rangedMode === 'bow' && !(has('bow') && (p.move || p.guardT > 0 || (p.gliding && !p.weaponHold)))) {
    const angle = Math.atan2(aim.y, aim.x),
      draw = clamp(p.bowCharge / bowSpec().drawTime, 0, 1);
    c.save();
    c.translate(p.x + p.face * 6, p.y - 4);
    c.rotate(angle);
    const tall = has('bow') && p.longbow > 0 ? 19 : 13;
    c.strokeStyle = tall > 13 ? '#4a3018' : has('bow') ? '#8a6236' : '#18191d';
    c.lineWidth = tall > 13 ? 3.4 : has('bow') ? 2.8 : 2.3;
    c.beginPath();
    c.moveTo(3, -tall);
    c.quadraticCurveTo(15, 0, 3, tall);
    c.stroke();
    c.strokeStyle = '#817471';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(3, -tall);
    c.lineTo(-draw * 11, 0);
    c.lineTo(3, tall);
    c.stroke();
    if (p.weaponHold) {
      line(-draw * 11, 0, 14 - draw * 11, 0, 1.4, '#111');
      c.fillStyle = '#303038';
      c.beginPath();
      c.moveTo(16 - draw * 11, 0);
      c.lineTo(9 - draw * 11, -3);
      c.lineTo(9 - draw * 11, 3);
      c.fill();
    }
    c.restore();
    return;
  }
  const ch = p.chain;
  if (!ch) return;
  c.lineJoin = 'round';
  c.beginPath();
  for (let i = 0; i < ch.nodes.length; i++) {
    const n = ch.nodes[i];
    if (i === 0) c.moveTo(n.x, n.y);
    else c.lineTo(n.x, n.y);
  }
  c.strokeStyle = '#2b2c35';
  c.lineWidth = 1.65;
  c.stroke();
  for (let i = 1; i < ch.nodes.length - 1; i++) {
    const n = ch.nodes[i];
    c.fillStyle = '#77747f';
    c.fillRect(n.x - 1, n.y - 1, 2, 2);
  }
  const tip = ch.nodes[ch.nodes.length - 1],
    prev = ch.nodes[ch.nodes.length - 2],
    ang = Math.atan2(tip.y - prev.y, tip.x - prev.x);
  c.save();
  c.translate(tip.x, tip.y);
  c.rotate(ang);
  c.fillStyle = '#17171c';
  c.beginPath();
  c.moveTo(10, 0);
  c.lineTo(-2, -3.2);
  c.lineTo(-5, 0);
  c.lineTo(-2, 3.2);
  c.closePath();
  c.fill();
  c.fillStyle = '#777680';
  c.fillRect(-8, -1.6, 5, 3.2);
  c.restore();
  if (ch.carried?.length) {
    c.save();
    c.fillStyle = '#e5c54e';
    c.strokeStyle = '#65543d';
    c.lineWidth = 1.1;
    c.beginPath();
    c.arc(tip.x, tip.y - 9, 5.5, 0, TAU);
    c.fill();
    c.stroke();
    c.restore();
  }
}

const bar = (x, y, w, k, color) => {
  c.fillStyle = 'rgba(25,22,31,.6)';
  c.fillRect(x - w / 2 - 1, y - 1, w + 2, 4);
  c.fillStyle = color;
  c.fillRect(x - (w * k) / 2, y, w * k, 2);
};
// Posture, wounds, thoughts, and the blade lock.
function drawDuel() {
  c.save();
  for (const mark of game.marks) {
    const k = mark.life / 0.16,
      half = mark.size * (1.25 - k * 0.45),
      x = Math.cos(mark.angle) * half,
      y = Math.sin(mark.angle) * half;
    c.globalAlpha = k;
    line(mark.x - x, mark.y - y, mark.x + x, mark.y + y, 5 * k, '#fff3c4');
    line(mark.x - x, mark.y - y, mark.x + x, mark.y + y, 2, '#ffffff');
  }
  c.globalAlpha = 1;
  c.textAlign = 'center';
  for (const n of world.ninjas) {
    if (!n.alive) continue;
    const top = n.y - (n.requiredKey ? 40 : 29);
    if (n.brokenT <= 0 && n.posture < n.maxPosture - 1)
      bar(
        n.x,
        n.y - 23,
        26,
        clamp(n.posture / n.maxPosture, 0, 1),
        n.posture < n.maxPosture * 0.35 ? '#e0523f' : '#e3b64b',
      );
    if (n.maxHP > 1 && !n.undying && !(n.boss && world.boss.stage === 3))
      for (let i = 0; i < n.maxHP; i++) {
        c.fillStyle = i < n.hp ? '#b3303c' : 'rgba(25,22,31,.35)';
        c.fillRect(n.x - n.maxHP * 3 + i * 6 + 0.5, n.y - 28, 5, 3);
      }
    if (n.says) {
      const age = n.says.max - n.says.t;
      c.globalAlpha = clamp(n.says.t * 5, 0, 1);
      c.font = `800 ${n.says.text.length > 2 ? 10 : 15}px ui-monospace,monospace`;
      c.fillStyle = n.says.color;
      c.fillText(n.says.text, n.x, top - Math.min(5, age * 40));
      c.globalAlpha = 1;
    }
  }
  // The line being covered, as an arc in front of whoever is covering it.
  for (const n of [...world.ninjas, world.abbot]) {
    if (!n?.alive || !fences(n) || n.stun > 0 || n.held || n.downT > 0 || n.move || n.hand) continue;
    if (n === world.abbot ? n.open > 0 || n.shout > 0 : !(n.guard > 0) || n.brokenT > 0) continue;
    const at = { high: -13, mid: -2, low: 9 }[guardedLine(n)],
      x = n.x + n.face * 19;
    c.strokeStyle = '#3f7a80';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(x - n.face * 9, n.y + at, 10, n.face > 0 ? -0.6 : Math.PI - 0.6, n.face > 0 ? 0.6 : Math.PI + 0.6);
    c.stroke();
  }
  if (clinching()) bar(p.x + p.hand.side * 9, p.y - 44, 34, p.hand.grip, p.hand.grip < 0.35 ? '#e0523f' : '#6fc3c4');
  if (p.posture < 99) bar(p.x, p.y - 24, 26, p.posture / 100, p.posture < 35 ? '#e0523f' : '#5aa3ad');
  if (game.sceneTime < p.riposteUntil) {
    c.font = '800 10px ui-monospace,monospace';
    c.fillStyle = '#b07d10';
    c.fillText('RIPOSTE', p.x, p.y - 30);
  }
  if (game.lock) {
    const { n, meter } = game.lock,
      x = (n.x + p.x) / 2,
      y = p.y - 46,
      mine = p.x < n.x;
    c.fillStyle = '#26222c';
    c.fillRect(x - 41, y - 1, 82, 9);
    c.fillStyle = '#b3303c';
    c.fillRect(x - 40, y, 80, 7);
    c.fillStyle = '#3f7a80';
    c.fillRect(mine ? x - 40 : x + 40 - 80 * meter, y, 80 * meter, 7);
    c.font = `800 ${11 + Math.sin(game.sceneTime * 22) * 1.2}px ui-monospace,monospace`;
    c.fillStyle = '#26222c';
    c.fillText('S  S  S', x, y - 7);
  }
  c.restore();
}
function drawGunDrops() {
  for (const g of world.gunDrops || []) {
    if (g.kind === 'twin') {
      for (const [dx, a] of [
        [-4, 0.25],
        [5, -0.15],
      ]) {
        line(g.x + dx - 4, g.y + 3, g.x + dx + 9, g.y + 3 - a * 8, 2.8, '#09090c');
        line(g.x + dx - 4, g.y + 3, g.x + dx - 7, g.y + 8, 3.2, '#4a3a34');
      }
    } else drawLongGun(g.x - 6, g.y + 3, 0.08, 1, g.kind);
    if (!has('guns')) continue;
    c.save();
    c.font = '800 11px ui-monospace,monospace';
    c.textAlign = 'center';
    c.fillStyle = inkOf(p.who);
    c.strokeStyle = 'rgba(255,255,255,.85)';
    c.lineWidth = 3;
    const words = Math.hypot(g.x - p.x, g.y - p.y) < 36 ? 'Q: TAKE IT' : GUNS[g.kind].name;
    c.strokeText(words, g.x, g.y - 13);
    c.fillText(words, g.x, g.y - 13);
    c.restore();
  }
}
const LIES = 9; // seconds before they are gone
function drawBodies() {
  for (const b of world.bodies) {
    if (b.age > LIES + 1.6) continue;
    if (b.age > LIES) pen.unravel(b, inkOf(p.who), b.age - LIES);
    c.save();
    c.globalAlpha = clamp((LIES + 0.7 - b.age) / 0.7, 0, 0.92);
    drawFallen(b, b.ragdoll.nodes, true, b.ragdoll.parted);
    c.restore();
  }
}

// Which of the six this is.
function drawName(n) {
  c.save();
  c.font = '800 8.5px ui-monospace,monospace';
  c.textAlign = 'center';
  c.fillStyle = n.rival ? '#6a4fc0' : '#8f1f2c';
  c.globalAlpha = 0.85;
  c.fillText(n.rival ? 'YOU' : FIGHTERS[n.type].name, n.x, n.y - 31);
  c.restore();
}
function drawElfBow(n) {
  const aim = n.bow?.aim > 0,
    angle = aim ? n.bow.angle : n.face > 0 ? 0.4 : Math.PI - 0.4,
    pull = aim ? clamp(1 - n.bow.aim / 0.55, 0, 1) : 0;
  c.save();
  if (n.faint) c.globalAlpha = 0.3;
  if (aim) {
    const { x, y } = nock(n);
    c.globalAlpha = n.bow.aim < 0.15 ? 0.7 : 0.25;
    line(x, y, x + Math.cos(angle) * 420, y + Math.sin(angle) * 420, 1.1, '#2f7a4c');
    c.globalAlpha = 1;
  }
  c.translate(n.x + n.face * 7, n.y - 5);
  c.rotate(angle);
  c.strokeStyle = '#8a6236';
  c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(2, -12);
  c.quadraticCurveTo(13, 0, 2, 12);
  c.stroke();
  c.strokeStyle = '#817471';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(2, -12);
  c.lineTo(-pull * 9, 0);
  c.lineTo(2, 12);
  c.stroke();
  if (aim) line(-pull * 9, 0, 13, 0, 1.6, '#16171b');
  c.restore();
}

// Time slowed: the colour drains to blue at the edges, and a ring round him counts it out.
function drawSlowTime() {
  const { active, duration } = p.specials.slow;
  if (!(active > 0) || p.dead) return;
  const seen = viewport(),
    k = Math.min(1, active * 3, (duration - active) * 6),
    x = seen.x + seen.width / 2,
    y = seen.y + seen.height / 2,
    shade = c.createRadialGradient(x, y, 180, x, y, 720);
  shade.addColorStop(0, 'rgba(70,86,160,.06)');
  shade.addColorStop(1, 'rgba(50,62,130,.42)');
  c.save();
  c.globalAlpha = k;
  c.fillStyle = shade;
  c.fillRect(seen.x - 20, seen.y - 20, seen.width + 40, seen.height + view.pad + 40);
  c.restore();
}
