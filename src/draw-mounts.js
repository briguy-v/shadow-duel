import { c } from './canvas.js';
import { drawDog } from './draw-creatures.js';
import { line } from './draw-shapes.js';
import { GREEN } from './druid.js';
import { TAU, clamp } from './math.js';
import { RIDES } from './mounts.js';
import { game, p, world } from './state.js';
import { thrall } from './thrall.js';

// What the druid and the cowboy ride, and the druid's wings and staff. A mount's feet are 11 below
// its centre, like a dog's.
const COATS = { horse: ['#7a5236', '#3a241a'], stag: ['#8a6a48', '#4a3524'], dragon: ['#3f7d5c', '#24503b'] };
const curve = (width, [x, y], ...points) => {
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x, y);
  for (let i = 0; i < points.length; i += 2) c.quadraticCurveTo(...points[i], ...(points[i + 1] || points[i]));
  c.stroke();
};
export function drawMount(m) {
  if (m.kind === 'wolf') return drawWolf(m);
  c.save();
  c.translate(m.x, m.y);
  c.scale(m.face || 1, 1);
  c.lineCap = c.lineJoin = 'round';
  if (m.kind === 'dragon') drawDragon(m);
  else drawHoofed(m);
  c.restore();
}
function drawWolf(m) {
  c.save();
  c.translate(m.x, m.y - 4);
  c.scale(1.4, 1.4);
  drawDog({ ...m, x: 0, y: 0, stepX: m.step });
  c.restore();
}
function drawHoofed(m) {
  const [coat, dark] = COATS[m.kind],
    speed = Math.min(1, Math.abs(m.vx) / 260),
    air = !m.onGround,
    beat = (m.step / 46) * TAU * 0.5,
    lift = air ? 0 : Math.abs(Math.sin(beat)) * 2.4 * speed,
    lean = air ? clamp(m.vy / 1100, -0.32, 0.26) : Math.sin(beat * 2) * 0.05 * speed;
  c.translate(0, -9 - lift);
  c.rotate(lean);
  // Legs: the far pair darker. At a gallop they gather and reach.
  for (const [far, ink] of [
    [1, dark],
    [0, coat],
  ])
    // prettier-ignore
    for (const [x, turn] of [[-11, Math.PI], [10, 0]]) { // prettier-ignore
      const a = beat * 2 + turn + far * 0.8,
        out = air ? (x > 0 ? 11 : -11) : Math.sin(a) * 11 * speed,
        up = air ? 7 : Math.max(0, Math.cos(a)) * 6 * speed;
      c.strokeStyle = ink;
      curve(3.6, [x - far * 2, 2], [x + out * 0.5 + (x > 0 ? 2 : -2), 10 - up * 0.4], [x + out, 19 + lift - up]);
      line(x + out, 18 + lift - up, x + out + 2, 20 + lift - up, 3.6, '#1f1712');
    }
  // Tail
  c.strokeStyle = dark;
  const fly = Math.sin(game.worldTime * 9) * 2;
  curve(m.kind === 'horse' ? 4 : 2.6, [-16, -4], [-22 - speed * 6, -6 + fly], m.kind === 'horse' ? [-25 - speed * 9, 6 - speed * 8 + fly] : [-20, 0]); // prettier-ignore
  // Barrel, neck, head
  c.fillStyle = coat;
  c.beginPath();
  c.moveTo(-17, -4);
  c.quadraticCurveTo(-14, -10, -5, -8);
  c.quadraticCurveTo(4, -6, 11, -10);
  c.quadraticCurveTo(17, -8, 15, 1);
  c.quadraticCurveTo(10, 7, 2, 5);
  c.quadraticCurveTo(-8, 7, -14, 5);
  c.quadraticCurveTo(-19, 3, -17, -4);
  c.fill();
  const nod = Math.sin(beat * 2 + 1) * 1.6 * speed;
  c.beginPath();
  c.moveTo(7, -7);
  c.lineTo(17 + nod, -24);
  c.lineTo(24 + nod, -21);
  c.lineTo(16, 0);
  c.fill();
  c.beginPath();
  c.moveTo(15 + nod, -26);
  c.quadraticCurveTo(22 + nod, -29, 26 + nod, -23);
  c.lineTo(33 + nod, -17);
  c.quadraticCurveTo(34 + nod, -13, 30 + nod, -13);
  c.quadraticCurveTo(22 + nod, -15, 17 + nod, -19);
  c.fill();
  c.beginPath();
  c.moveTo(18 + nod, -26);
  c.lineTo(17 + nod, -32);
  c.lineTo(22 + nod, -27);
  c.fill();
  c.fillStyle = '#120d0a';
  c.fillRect(24 + nod, -22, 2, 2);
  c.strokeStyle = dark;
  if (m.kind === 'horse') {
    for (let i = 0; i < 5; i++) curve(3.4, [18 + nod - i * 2.4, -26 + i * 4.4], [11 - i * 2 - speed * 6, -26 + i * 4 + fly * 0.5], [9 - i * 2 - speed * 9, -20 + i * 4 + fly]); // prettier-ignore
    // Saddle and a red blanket.
    c.fillStyle = '#b8323f';
    c.fillRect(-8, -9.5, 13, 7);
    c.fillStyle = '#4a2c1a';
    c.beginPath();
    c.ellipse(-1.5, -9.4, 7, 2.6, 0, 0, TAU);
    c.fill();
  } else
    for (const back of [0, 4]) {
      const ax = 19 + nod - back;
      curve(2, [ax, -27], [ax - 6, -36], [ax - 1, -45]);
      line(ax - 4, -35, ax + 4, -40, 1.7, dark);
      line(ax - 3, -40, ax - 9, -44, 1.6, dark);
    }
}
function drawDragon(m) {
  const [coat, dark] = COATS.dragon,
    t = game.worldTime,
    beat = m.onGround ? 0.2 : Math.sin(t * 9) * 0.5 + (m.flapT || 0) * 2.4,
    wing = (far) => {
      c.fillStyle = far ? dark : '#5aa37b';
      c.beginPath();
      const up = -26 * beat - 6;
      c.moveTo(-3, -8);
      c.quadraticCurveTo(-8, -14 + up * 0.5, -20, -12 + up);
      c.lineTo(-34, -6 + up * 0.8);
      c.quadraticCurveTo(-26, -3 + up * 0.5, -25, 2 + up * 0.25);
      c.quadraticCurveTo(-18, -4 + up * 0.3, -14, 3);
      c.quadraticCurveTo(-9, -5, 4, -5);
      c.fill();
      c.strokeStyle = dark;
      c.lineWidth = 1.1;
      c.stroke();
    };
  c.translate(0, -6 + (m.onGround ? 0 : Math.sin(t * 5) * 1.5));
  c.rotate(clamp(m.vy / 1600, -0.2, 0.2));
  wing(true);
  c.strokeStyle = coat;
  curve(6, [-12, 0], [-24, 4], [-32, -2 + Math.sin(t * 4) * 4]);
  curve(3, [-30, -1 + Math.sin(t * 4) * 3], [-38, -6], [-42, -3 + Math.sin(t * 4 + 1) * 5]);
  for (const x of [-8, 7]) line(x, 4, x + (m.onGround ? 1 : -6), m.onGround ? 15 : 12, 4, dark);
  c.fillStyle = coat;
  c.beginPath();
  c.ellipse(0, 0, 16, 8, -0.06, 0, TAU);
  c.fill();
  c.fillStyle = '#cfe3b4';
  c.beginPath();
  c.ellipse(2, 4, 11, 3.4, -0.06, 0, TAU);
  c.fill();
  c.strokeStyle = coat;
  curve(8, [11, -3], [20, -8], [22, -16]);
  c.fillStyle = coat;
  c.beginPath();
  c.moveTo(16, -22);
  c.quadraticCurveTo(24, -27, 29, -20);
  c.lineTo(38, -16);
  c.quadraticCurveTo(38, -11, 32, -11);
  c.lineTo(18, -13);
  c.fill();
  line(19, -23, 11, -29, 2.4, dark);
  line(23, -24, 17, -31, 2.2, dark);
  c.fillStyle = '#ffd76a';
  c.fillRect(26, -20, 3, 2.4);
  for (let i = 0; i < 4; i++) {
    c.fillStyle = dark;
    c.beginPath();
    c.moveTo(-14 + i * 6, -6);
    c.lineTo(-11 + i * 6, -12);
    c.lineTo(-8 + i * 6, -6);
    c.fill();
  }
  wing(false);
}
export function drawMounts() {
  for (const m of world.mounts) {
    if (m.ridden) continue;
    drawMount(m);
    if (m.tame || m.leaving) continue;
    c.save();
    c.font = '800 8.5px ui-monospace,monospace';
    c.textAlign = 'center';
    c.fillStyle = '#3b7d47';
    c.fillText(p.who === 'druid' ? 'A: RIDE' : m.kind === 'horse' && p.who === 'gunslinger' ? 'GET ON' : '', m.x, m.y - (m.kind === 'wolf' ? 26 : 44)); // prettier-ignore
    c.restore();
  }
}
export const seat = (a) => (a.mount ? RIDES[a.mount.kind].seat : 0);

// ---------------------------------------------------------------- the druid himself
// Feathers from the shoulders: folded on the ground, spread in the air, down hard with every beat.
export function drawWings([x, y], a, enemy) {
  const open = a.onGround || a.mount ? 0 : 1,
    down = clamp((a.flapT || 0) / 0.3, 0, 1),
    sway = Math.sin(game.worldTime * 4) * 0.06,
    lift = open ? 0.75 - 1.75 * Math.sin(down * Math.PI) + sway : -1.05;
  for (const [far, side] of [
    [1, 0.82],
    [0, 1],
  ]) {
    // prettier-ignore
    c.save();
    c.translate(x - 2 + far * 3, y + 1);
    c.rotate(open ? 0 : 0.1);
    c.fillStyle = enemy ? (far ? '#cfc4ae' : '#e9dfc9') : far ? '#4c3b2c' : '#6b533c';
    c.strokeStyle = enemy ? '#2b2832' : '#2c2119';
    c.lineWidth = 0.8;
    for (let i = 5; i >= 0; i--) {
      const k = i / 5,
        long = (open ? 19 + 21 * k : 9 + 9 * k) * side,
        turn = open ? Math.PI + lift * (0.45 + 0.75 * k) - 0.5 + (1 - k) * 1.05 * -1 : Math.PI * 0.62 + k * 0.16;
      c.save();
      c.rotate(turn);
      c.beginPath();
      c.moveTo(0, -2);
      c.quadraticCurveTo(long * 0.6, -4.4, long, 0);
      c.quadraticCurveTo(long * 0.6, 3.6, 0, 2);
      c.fill();
      c.stroke();
      c.restore();
    }
    c.restore();
  }
}
export function drawStaff(hand, angle, length, lit = 0) {
  const x = Math.cos(angle),
    y = Math.sin(angle),
    top = { x: hand.x + x * length, y: hand.y + y * length };
  line(hand.x - x * length * 0.62, hand.y - y * length * 0.62, top.x, top.y, 2.8, '#6b4a2d');
  // The wood curls round what it holds.
  c.save();
  c.translate(top.x, top.y);
  c.rotate(angle);
  c.strokeStyle = '#6b4a2d';
  c.lineWidth = 2.2;
  c.beginPath();
  c.arc(4, 0, 5, -2.5, 1.7);
  c.stroke();
  c.fillStyle = `rgba(111,206,122,${0.22 + 0.3 * lit})`;
  c.beginPath();
  c.arc(4, 0, 6.5 + lit * 5, 0, TAU);
  c.fill();
  c.fillStyle = lit > 0.6 ? '#eafff0' : '#8fe39a';
  c.beginPath();
  c.arc(4, 0, 2.8 + lit * 1.6, 0, TAU);
  c.fill();
  c.restore();
}
// Light, fire and leaves.
export function drawOrb(a) {
  const big = a.orb === 2,
    r = big ? 8 : 4.6;
  if (a.flame) {
    const k = clamp(a.life / 0.5, 0, 1);
    c.fillStyle = k > 0.6 ? 'rgba(255,214,110,.85)' : 'rgba(232,110,50,.6)';
    c.beginPath();
    c.arc(a.x, a.y, 4 + (1 - k) * 9, 0, TAU);
    c.fill();
    return;
  }
  line(a.x - a.vx * 0.05, a.y - a.vy * 0.05, a.x, a.y, r * 1.5, 'rgba(111,206,122,.3)');
  c.fillStyle = 'rgba(111,206,122,.35)';
  c.beginPath();
  c.arc(a.x, a.y, r * 1.8, 0, TAU);
  c.fill();
  c.fillStyle = '#eafff0';
  c.beginPath();
  c.arc(a.x, a.y, r * 0.8, 0, TAU);
  c.fill();
}
export function drawNature() {
  for (const q of world.roots || [])
    for (let i = -2; i <= 2; i++) {
      const up = Math.min(1, (1.9 - q.t) * 7) * (20 - Math.abs(i) * 4);
      c.strokeStyle = i % 2 ? '#5b7a3e' : '#4a3524';
      c.lineCap = 'round';
      curve(2.4, [q.x + i * 6, q.y + 1], [q.x + i * 8, q.y - up * 0.5], [q.x + i * 2.5, q.y - up]);
    }
  for (const { to, t } of world.charms || []) {
    const k = t / 0.4;
    c.save();
    c.globalAlpha = 1 - k;
    c.strokeStyle = GREEN;
    c.lineWidth = 2;
    c.setLineDash([4, 5]);
    c.beginPath();
    c.moveTo(p.x, p.y - 10);
    c.quadraticCurveTo((p.x + to.x) / 2, Math.min(p.y, to.y) - 40, to.x, to.y - 8);
    c.stroke();
    c.restore();
  }
  drawSeals();
  const q = thrall();
  if (!q || p.mount) return;
  const { o } = q,
    top = o.y - (q.kind === 'person' ? 29 : q.kind === 'bat' ? 19 : 34),
    beat = 0.5 + 0.5 * Math.sin(game.worldTime * 6);
  // The thread between them: faint while it is slipping, bright while he is on the other end of it.
  c.save();
  c.strokeStyle = GREEN;
  c.globalAlpha = p.playing ? 0.5 + 0.25 * beat : 0.22;
  c.lineWidth = p.playing ? 2 : 1.2;
  c.setLineDash([3, 6]);
  c.lineDashOffset = -game.worldTime * 40;
  c.beginPath();
  c.moveTo(p.x, p.y - 12);
  c.quadraticCurveTo((p.x + o.x) / 2, Math.min(p.y, o.y) - 60, o.x, o.y - 8);
  c.stroke();
  c.setLineDash([]);
  c.globalAlpha = 1;
  // Leaves round its head, and how long is left if nobody takes hold.
  for (let i = 0; i < 3; i++) {
    const a = game.worldTime * 4 + (i / 3) * TAU;
    c.fillStyle = GREEN;
    c.beginPath();
    c.ellipse(o.x + Math.cos(a) * 9, top + Math.sin(a) * 2.6, 3, 1.6, a, 0, TAU);
    c.fill();
  }
  c.lineWidth = 2.6;
  c.strokeStyle = 'rgba(28,25,34,.35)';
  c.beginPath();
  c.arc(o.x, top - 9, 5, 0, TAU);
  c.stroke();
  c.strokeStyle = GREEN;
  c.beginPath();
  c.arc(o.x, top - 9, 5, -Math.PI / 2, -Math.PI / 2 + TAU * (p.playing ? 1 : clamp(q.t / 6, 0, 1)));
  c.stroke();
  if (p.playing) {
    // He is not at home.
    c.globalAlpha = 0.35 + 0.3 * beat;
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(p.x, p.y + 12, 17 + beat * 3, 4.5, 0, 0, TAU);
    c.stroke();
  }
  c.restore();
}
// A plate with a paw, a hand or a wing on it.
function drawSeals() {
  for (const q of world.seals) {
    const hung = q.kind === 'seal-wing',
      ink = q.done ? '#8a8f86' : q.lit ? '#d9ffd8' : GREEN;
    c.save();
    c.translate(q.x, q.y + (hung ? 0 : 9));
    if (hung) {
      c.strokeStyle = '#6b4a2d';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, -12);
      c.lineTo(0, -34);
      c.stroke();
    } else {
      c.fillStyle = '#4b4640';
      c.fillRect(-17, q.done ? -1 : -4, 34, 6);
    }
    const y = hung ? 0 : -21 + Math.sin(game.worldTime * 2.4) * 1.5;
    c.fillStyle = 'rgba(28,32,28,.82)';
    c.beginPath();
    c.arc(0, y, 13, 0, TAU);
    c.fill();
    c.strokeStyle = c.fillStyle = ink;
    c.lineWidth = 1.8;
    c.stroke();
    const spot = (x, dy, rx, ry = rx, turn = 0) => {
      c.beginPath();
      c.ellipse(x, y + dy, rx, ry, turn, 0, TAU);
      c.fill();
    };
    if (q.kind === 'seal-paw') {
      spot(0, 3, 4.6, 3.6);
      for (const [x, dy] of [[-6, -1.5], [-2.3, -5], [2.3, -5], [6, -1.5]]) spot(x, dy, 1.8, 2.4); // prettier-ignore
    } else if (hung) {
      spot(0, 0, 2.2, 3);
      spot(-5, -1, 4.6, 1.8, 0.45);
      spot(5, -1, 4.6, 1.8, -0.45);
    } else {
      spot(0, 3, 4, 4);
      for (const [x, dy, turn] of [[-4.4, -2, -0.35], [-1.6, -4.6, -0.1], [1.4, -4.6, 0.1], [4.2, -2.6, 0.3]]) spot(x, dy, 1.2, 3.4, turn); // prettier-ignore
      spot(-6, 3, 1.2, 2.6, -1);
    }
    c.restore();
  }
}
// A gate of roots, or a bank of thorns.
export function drawBarrier(s) {
  const { minX, maxX, minY, maxY } = s.bounds;
  c.save();
  c.lineCap = 'round';
  if (s.seal) {
    c.fillStyle = '#3d2f22';
    c.fillRect(minX + 2, minY, maxX - minX - 4, maxY - minY);
    for (let i = 0; i < 3; i++) {
      c.strokeStyle = i === 1 ? '#7a5b3a' : '#5a432c';
      c.lineWidth = 5;
      c.beginPath();
      for (let y = minY; y <= maxY; y += 6) c.lineTo((minX + maxX) / 2 + Math.sin(y * 0.09 + i * 2.1) * 8, y);
      c.stroke();
    }
    c.fillStyle = GREEN;
    for (let y = minY + 10; y < maxY; y += 22) {
      c.beginPath();
      c.ellipse((minX + maxX) / 2 + Math.sin(y) * 9, y, 4.5, 2.2, y, 0, TAU);
      c.fill();
    }
  } else {
    for (let i = 0; i < (maxX - minX) / 7; i++) {
      const x = minX + 4 + i * 7;
      c.strokeStyle = i % 2 ? '#3f5a35' : '#587544';
      c.lineWidth = 3;
      c.beginPath();
      for (let y = minY; y <= maxY + 2; y += 7) c.lineTo(x + Math.sin(y * 0.13 + i * 1.7) * 6, y);
      c.stroke();
      c.lineWidth = 1.3;
      for (let y = minY + 5 + (i % 3) * 4; y < maxY; y += 15) {
        const at = x + Math.sin(y * 0.13 + i * 1.7) * 6;
        line(at, y, at + (i % 2 ? 6 : -6), y - 5, 1.4, '#a9b98a');
      }
    }
  }
  c.restore();
}
// What is tied to the arrow.
export function drawTrick(a, dx, dy) {
  if (a.vine) {
    c.strokeStyle = '#5b8a4a';
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(p.x + p.face * 8, p.y - 5);
    const mx = (p.x + a.x) / 2;
    c.quadraticCurveTo(mx, (p.y + a.y) / 2 + 14, a.x, a.y);
    c.stroke();
  } else {
    c.fillStyle = c.strokeStyle = a.gale ? 'rgba(191,227,207,.85)' : 'rgba(217,239,201,.9)';
    c.lineWidth = 1.6;
    for (let i = 1; i < 4; i++) {
      const w = Math.sin(game.worldTime * 26 + i) * (a.gale ? 5 : 2.5);
      c.beginPath();
      c.arc(a.x - dx * i * 9 - dy * w, a.y - dy * i * 9 + dx * w, a.gale ? 4 - i * 0.6 : 2, 0, a.gale ? 4.4 : TAU);
      a.gale ? c.stroke() : c.fill();
    }
  }
}
