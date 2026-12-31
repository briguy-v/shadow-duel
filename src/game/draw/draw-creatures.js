import { c } from '../core/canvas.js';
import { TAU, clamp, lerp } from '../core/math.js';
import { game } from '../core/state.js';
import { ENEMY_INK, OUTLINE, drawFigure } from './draw-figure.js';
import { line } from './draw-shapes.js';

// Beasts and bystanders: one flat silhouette each, moving the way the real thing does.
const HIDE = '#46362f';
const WING = '#26222a';

function limb(width, ...points) {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.lineWidth = width;
  c.stroke();
}

// A lean hound seen from the side. Its feet are 11 below its centre.
export function drawDog(dog) {
  const held = dog.latched,
    speed = held ? 0 : Math.min(1, Math.abs(dog.vx) / 268),
    airborne = !held && Math.abs(dog.vy) > 90 && !dog.onGround,
    // Strides are tied to ground covered, so the paws never skate.
    beat = airborne ? 0.9 : ((dog.stepX ?? dog.x * dog.face) / lerp(34, 74, speed)) * TAU,
    tug = held ? Math.sin(game.sceneTime * 26) : 0,
    // At a gallop the spine folds and opens; standing, it only breathes.
    flex = airborne ? -1 : Math.sin(beat) * speed,
    breath = Math.sin(game.sceneTime * 3) * 0.3 * (1 - speed);
  c.save();
  c.translate(dog.x, dog.y);
  // While biting it faces the leg it has hold of and hauls backwards.
  c.scale((dog.face || 1) * (held ? -1 : 1), 1);
  c.translate(held ? -6 + tug * 0.8 : 0, (held ? -7 : 0) - Math.abs(flex) * 1.6 * speed);
  c.rotate(airborne ? clamp(dog.vy / 900, -0.35, 0.3) : held ? 0.14 : flex * 0.07);
  c.fillStyle = c.strokeStyle = HIDE;
  c.lineCap = c.lineJoin = 'round';
  // Legs: far pair, then near pair, a fraction of a stride apart.
  for (const late of [0.55, 0]) {
    const stride = 4 + speed * 8,
      hind = beat + Math.PI - late * (speed > 0.6 ? 1 : 5.7),
      fore = beat - late * (speed > 0.6 ? 1 : 5.7),
      still = speed < 0.06 ? 0 : 1,
      reach = (a) => (airborne ? 0 : Math.sin(a) * stride * still),
      rise = (a) => (airborne ? 0 : Math.max(0, Math.cos(a)) * (2 + speed * 4) * still);
    const hx = -10 + late * 3 + (airborne ? -8 : held ? 4 : reach(hind)),
      hy = (airborne ? 8 : 10.6) - rise(hind),
      fx = 7.5 - late * 3 + (airborne ? 10 : held ? 5 : reach(fore)),
      fy = (airborne ? 6 : 10.6) - rise(fore);
    // Hind: thigh forward, hock back. Fore: nearly straight, slight wrist.
    limb(3.4, [-8, 0], [(-8 + hx) / 2 + 3, 4.6 - rise(hind) * 0.4]);
    limb(2.1, [(-8 + hx) / 2 + 3, 4.6 - rise(hind) * 0.4], [hx - 1.8, hy - 3.6], [hx, hy], [hx + 1.6, hy]);
    limb(2.4, [7, 0], [(7 + fx) / 2 - 0.8, 5.4 - rise(fore) * 0.5]);
    limb(2, [(7 + fx) / 2 - 0.8, 5.4 - rise(fore) * 0.5], [fx, fy], [fx + 1.6, fy]);
  }
  // Rump, back, withers, deep chest, tucked belly.
  c.beginPath();
  c.moveTo(-12, -2);
  c.quadraticCurveTo(-11, -6.4, -6, -6 - flex);
  c.quadraticCurveTo(1, -5 - flex * 1.8, 7, -7);
  c.quadraticCurveTo(12, -6, 11, 0);
  c.quadraticCurveTo(9.5, 5.4 + breath, 5, 4.6 + breath);
  c.quadraticCurveTo(0, 1.6 - flex, -5, 1.6 - flex);
  c.quadraticCurveTo(-11, 4, -12, -2);
  c.fill();
  // Neck and head stay level while the body works underneath.
  const hx = 14.5 + speed * 2,
    hy = held ? 1 + tug * 0.8 : -10 + speed * 3.4;
  c.beginPath();
  c.moveTo(4, -6.4);
  c.lineTo(hx - 3, hy - 2.4);
  c.lineTo(hx + 1, hy + 3);
  c.lineTo(11, 1);
  c.fill();
  c.translate(hx, hy);
  c.rotate(held ? 0.25 + tug * 0.12 : -flex * 0.05);
  c.beginPath();
  c.moveTo(-3.6, 1.6);
  c.quadraticCurveTo(-4, -3.4, 0.4, -3.6);
  c.lineTo(3, -2.2); // the stop, between brow and muzzle
  c.lineTo(8.6, -0.9);
  c.quadraticCurveTo(9.6, 0.4, 8.4, 1.4);
  c.lineTo(3, 3);
  c.quadraticCurveTo(-1, 4, -3.6, 1.6);
  c.fill();
  // Ear: pricked at rest, laid back at speed.
  c.beginPath();
  c.moveTo(-2.8, -1.6);
  c.lineTo(-2.6 - speed * 3.4, -8 + speed * 3);
  c.lineTo(1, -3.2);
  c.fill();
  c.rotate(held ? -0.25 - tug * 0.12 : flex * 0.05);
  c.translate(-hx, -hy);
  // Tail: a low curve, streaming behind when it runs.
  const wag = Math.sin(game.sceneTime * 5) * (1 - speed) * 1.2 + flex * 1.5;
  c.beginPath();
  c.moveTo(-11, -3.4);
  c.quadraticCurveTo(-16, -3 + speed * -1.6, -20 - speed * 2, lerp(3, -5, speed) + wag);
  c.lineWidth = 2.2;
  c.stroke();
  c.restore();
}

// A bat from the front: small furred body, long fingers, scalloped wings.
export function drawBat(b) {
  const t = b.phase * 3.2,
    beat = Math.sin(t),
    tip = Math.sin(t - 0.9), // wingtips lag the wrists
    span = 0.86 + 0.14 * Math.cos(t); // half folded on the way up
  c.save();
  c.translate(b.x, b.y + beat * 1.6);
  c.rotate(clamp(b.vx / 900, -0.3, 0.3));
  c.fillStyle = WING;
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side * span, 1);
    const wrist = -5 - beat * 6,
      end = -1 - tip * 10;
    c.beginPath();
    c.moveTo(0, -3);
    c.quadraticCurveTo(5, -3, 10, wrist);
    c.quadraticCurveTo(19, wrist + 0.5, 24, end);
    c.quadraticCurveTo(18, lerp(end, wrist, 0.5) + 3, 16.5, lerp(end, 5, 0.6) + 2);
    c.quadraticCurveTo(12, lerp(end, wrist, 0.5) + 5, 9, 5 - beat);
    c.quadraticCurveTo(5, 1.5, 1.5, 6);
    c.closePath();
    c.fill();
    c.restore();
  }
  c.beginPath();
  c.ellipse(0, 1, 3, 5.4, 0, 0, TAU);
  c.arc(0, -5, 3.2, 0, TAU);
  c.fill();
  c.beginPath();
  c.moveTo(-3.1, -5.4);
  c.lineTo(-3.4, -11);
  c.lineTo(0, -7.6);
  c.lineTo(3.4, -11);
  c.lineTo(3.1, -5.4);
  c.fill();
  c.restore();
}

// The key bearer: an unarmed runner holding up what you came for.
export function drawCourier(q) {
  drawFigure({ ...q, type: 'courier', unarmed: true, onGround: Math.abs(q.vy || 0) < 60 }, true);
  if (q.keyLost) return;
  c.save();
  c.translate(q.x, q.y);
  c.strokeStyle = c.fillStyle = '#d9a92f';
  c.lineWidth = 2.4;
  c.beginPath();
  c.arc(-5, -31, 4.4, 0, TAU);
  c.stroke();
  c.fillRect(-0.6, -32.2, 12, 2.4);
  c.fillRect(8.6, -31, 2.6, 5);
  c.restore();
}

// Hood and robe in one sweep, with two blades held above the low, slide-safe lane.
export function drawDervish(d) {
  const turning = d.mode === 'spin',
    winding = d.mode === 'windup',
    phase = game.sceneTime * (turning ? 16 : winding ? 22 : 3),
    sway = Math.sin(phase) * (turning ? 4 : 1.2),
    radius = turning ? 33 * Math.max(0.35, Math.abs(Math.cos(phase))) : 24,
    tilt = turning ? Math.sin(phase) * 4 : winding ? Math.sin(phase) * 1.5 : 4;
  c.save();
  c.translate(d.x, d.y);
  if (turning || winding) {
    c.beginPath();
    c.ellipse(0, -21, 35, 8, 0, 0, TAU);
    c.strokeStyle = winding ? 'rgba(208,42,60,.8)' : 'rgba(9,9,12,.3)';
    c.lineWidth = 2;
    c.stroke();
  }
  line(-radius, -22 + tilt, radius, -22 - tilt, 3, '#09090c');
  c.fillStyle = ENEMY_INK;
  c.beginPath();
  c.moveTo(1, -42);
  c.quadraticCurveTo(7, -31, 7, -23);
  c.quadraticCurveTo(8, -6, 14 + sway, 13);
  c.quadraticCurveTo(0, 9, -14 + sway, 13);
  c.quadraticCurveTo(-8, -6, -7, -23);
  c.quadraticCurveTo(-6, -31, 1, -42);
  c.fill();
  c.strokeStyle = OUTLINE;
  c.lineWidth = 1.3;
  c.stroke();
  c.restore();
}
