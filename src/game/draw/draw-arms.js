import { c } from '../core/canvas.js';
import { TAU, clamp } from '../core/math.js';
import { world } from '../core/state.js';
import { GUNS, pistol } from '../fight/guns.js';
import { muzzle } from '../foes/gunslinger.js';
import { line } from './draw-shapes.js';

// The weapons that are not swords: a scythe on a chain, and a revolver.
const STEEL = '#09090c';

// The scythe head: a stub of handle and a hooked blade, pointing the way it travels.
export function drawKama(x, y, angle, side = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(1, side);
  line(-7, 0, 3, 0, 2.6, '#4a3a34');
  c.fillStyle = STEEL;
  c.beginPath();
  c.moveTo(1, -2.5);
  c.quadraticCurveTo(17, -3, 18.5, 15);
  c.quadraticCurveTo(10.5, 5, 1, 3);
  c.fill();
  c.restore();
}
// `swung` is the angle of a blow with the gun itself.
export function drawRevolver(a, hand, swung = null) {
  const g = a.gun,
    live = g && (g.aim > 0 || g.left > 0);
  let angle = a.face > 0 ? 0.5 : Math.PI - 0.5;
  if (live) angle = g.angle;
  if (g?.reload > 0) angle = a.face > 0 ? -1.1 : Math.PI + 1.1;
  angle -= (g?.kick || 0) * 0.5 * a.face;
  if (swung !== null) angle = swung;
  if (live && g.aim > 0) {
    // Where the shot will go. It brightens once he has stopped following you.
    const from = muzzle(a);
    c.save();
    c.globalAlpha = g.aim < 0.17 ? 0.75 : 0.28;
    line(from.x, from.y, from.x + Math.cos(g.angle) * 520, from.y + Math.sin(g.angle) * 520, 1.2, '#c02a3a');
    c.restore();
  }
  if (GUNS[g?.kind] && !pistol(g)) return drawLongGun(hand.x, hand.y, angle, a.face, g.kind);
  c.save();
  c.translate(hand.x, hand.y);
  c.rotate(angle);
  c.scale(1, a.face);
  line(-2, 0, 12, -1, 2.6, STEEL);
  line(-1, 0, -4, 6, 3, '#4a3a34');
  c.fillStyle = STEEL;
  c.beginPath();
  c.arc(2.5, 0.4, 3, 0, TAU);
  c.fill();
  c.restore();
}

// Plaited leather, thick at the hand and nothing at the tip, which arrives last and cracks.
export function drawWhip({ hand, tip, phase, k }) {
  const dx = tip.x - hand.x,
    dy = tip.y - hand.y,
    bow = phase === 'active' ? 26 * (1 - k) : phase === 'windup' ? 20 : 10 * k,
    at = (t) => ({
      x: hand.x + dx * t + Math.sin(t * Math.PI * 1.6) * bow * (dy > 0 ? -0.3 : 0.3),
      y: hand.y + dy * t - Math.sin(t * Math.PI * 1.6) * bow + Math.sin(t * Math.PI) * 5,
    });
  let a = at(0);
  for (let i = 1; i <= 18; i++) {
    const b = at(i / 18);
    line(a.x, a.y, b.x, b.y, 3.4 * (1 - i / 21) + 0.5, i < 4 ? '#3b2a20' : '#6b4429');
    a = b;
  }
  if (phase !== 'active' || k < 0.6) return;
  for (let i = 0; i < 5; i++) {
    const way = (i / 5) * TAU + 0.4;
    line(tip.x + Math.cos(way) * 3, tip.y + Math.sin(way) * 3, tip.x + Math.cos(way) * 9, tip.y + Math.sin(way) * 9, 1.6, '#fff3cf'); // prettier-ignore
  }
}

// A bar of red light: a wide soft glow, a bright edge, a nearly white core.
export function drawBeam(hand, angle, length) {
  const x = Math.cos(angle),
    y = Math.sin(angle),
    to = [hand.x + x * length, hand.y + y * length],
    from = [hand.x + x * 4, hand.y + y * 4];
  line(hand.x - x * 5, hand.y - y * 5, ...from, 3.6, '#3a3740');
  if (length < 6) return;
  line(...from, ...to, 10, 'rgba(255,40,60,.16)');
  line(...from, ...to, 6.4, 'rgba(255,40,60,.34)');
  line(...from, ...to, 3.6, '#f0243c');
  line(...from, ...to, 1.5, '#ffe3e3');
}
// Black cloth from the shoulders. It trails when he moves, lifts when he falls, never hangs still.
export function drawCloak(neck, hip, { vx, vy, face, onGround, hovering }, time, dark) {
  const drag = clamp((vx * face) / 14, -7, 17),
    lift = onGround ? 0 : hovering ? 9 + Math.sin(time * 3.1) * 3 : clamp(vy / 24, 1, 17),
    flap = onGround ? 1 : hovering ? 2.6 : 1.9,
    hem = [];
  for (let i = 0; i <= 5; i++) {
    const k = i / 5,
      wave = Math.sin(time * (onGround ? 6.5 : 12) - k * 3.4) * (1.6 + Math.abs(drag) * 0.16) * flap;
    hem.push([
      hip[0] + 6 - k * 22 - drag * (0.35 + k * 0.75),
      14.5 - k * 2 - lift * (0.4 + k * 0.8) + wave * (0.4 + k),
    ]);
  }
  c.beginPath();
  c.moveTo(neck[0] + 4.5, neck[1] - 1);
  c.quadraticCurveTo(hip[0] + 5, hip[1], ...hem[0]);
  for (let i = 1; i < hem.length; i++) {
    const [x, y] = hem[i],
      [bx, by] = hem[i - 1];
    c.quadraticCurveTo((x + bx) / 2, (y + by) / 2 - 2.6, x, y);
  }
  c.quadraticCurveTo(hip[0] - 13 - drag * 0.5, hip[1] - 3 - lift * 0.4, neck[0] - 5.5, neck[1] - 3);
  c.closePath();
  c.fillStyle = dark;
  c.fill();
  c.strokeStyle = '#4a4356';
  c.lineWidth = 0.9;
  c.stroke();
}
// A push goes out as widening arcs, a pull comes in as closing ones.
export function drawRipples() {
  for (const q of world.ripples || []) {
    const k = q.t / 0.45;
    c.save();
    c.strokeStyle = q.color;
    for (const lag of [0, 0.16, 0.32]) {
      const at = clamp((k - lag) / (1 - lag), 0, 1);
      if (at <= 0 || at >= 1) continue;
      const r = 10 + (q.pull ? 1 - at : at) * 120;
      c.globalAlpha = 0.6 * (1 - at) * (q.pull ? at * 3 : 1);
      c.lineWidth = 3.2 - lag * 5;
      c.beginPath();
      c.ellipse(q.x, q.y, r, r * 0.55, 0, q.face > 0 ? -0.8 : Math.PI - 0.8, q.face > 0 ? 0.8 : Math.PI + 0.8);
      c.stroke();
    }
    c.restore();
  }
}
export function drawSpinningBeam(x, y, angle) {
  c.save();
  c.globalAlpha = 0.22;
  c.fillStyle = '#ff2a42';
  c.beginPath();
  c.arc(x, y, 17, 0, TAU);
  c.fill();
  c.restore();
  const hand = { x: x - Math.cos(angle) * 11, y: y - Math.sin(angle) * 11 };
  drawBeam(hand, angle, 27);
}
// The flash at the muzzle. What came out of it is on its own way.
export function drawTracer(stroke) {
  if (stroke.phase === 'recover' && stroke.k > 0.35) return;
  const { x, y } = stroke.tip,
    ux = Math.cos(stroke.angle),
    uy = Math.sin(stroke.angle);
  line(x - ux * 4, y - uy * 4, x + ux * 9, y + uy * 9, 6, 'rgba(255,205,110,.75)');
  line(x - ux * 2, y - uy * 2, x + ux * 5, y + uy * 5, 3, '#fff3cf');
}
export function drawLongGun(x, y, angle, side, kind, size = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(size, side * size);
  if (kind === 'rocketgun') {
    // A tube on the shoulder.
    line(-15, -3, 17, -3, 7, '#4c5a3c');
    line(-17, -3, -13, -3, 9, '#2f3826');
    line(15, -3, 19, -3, 9, '#2f3826');
    line(2, 0, 1, 6, 2.6, STEEL);
    return c.restore();
  }
  line(-9, 4, -1, 0.5, 4, kind === 'rifle' ? STEEL : '#5b4030'); // stock
  if (kind === 'shotgun') {
    line(-2, -0.6, 19, -0.6, 3.6, STEEL);
    line(6, 1.6, 12, 1.6, 3, '#5b4030');
  } else {
    line(-2, 0, 21, -0.5, 3, STEEL);
    line(1, -3.4, 8, -3.6, 1.8, STEEL);
    line(3, 1, 5.5, 8.5, 3.6, '#3d3a46');
    line(-1, 1, -2.5, 6, 2.4, STEEL);
  }
  c.restore();
}
