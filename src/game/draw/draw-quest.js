import { c } from '../core/canvas.js';
import { TAU, clamp } from '../core/math.js';
import { game, world } from '../core/state.js';
import { exitObjectiveStatus, keysHeld } from '../room/quest.js';
import { line } from './draw-shapes.js';

// The star, and the portal with the little machine that runs it.
function fivePoints(r, inner = 0.45) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * TAU) / 10,
      q = i % 2 ? r * inner : r;
    c.lineTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  c.closePath();
}
export function drawPrize(x, y) {
  const t = game.sceneTime;
  c.save();
  c.translate(x, y + Math.sin(t * 2.4) * 2.5);
  c.fillStyle = 'rgba(255,215,106,.2)';
  c.beginPath();
  c.arc(0, 0, 25 + Math.sin(t * 4) * 2, 0, TAU);
  c.fill();
  c.save();
  c.rotate(t * 0.35);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    line(Math.cos(a) * 19, Math.sin(a) * 19, Math.cos(a) * (i % 2 ? 24 : 29), Math.sin(a) * (i % 2 ? 24 : 29), 2, 'rgba(231,185,58,.75)'); // prettier-ignore
  }
  c.restore();
  c.rotate(Math.sin(t * 1.8) * 0.14);
  c.lineJoin = 'round';
  fivePoints(17);
  c.fillStyle = '#f7c62c';
  c.strokeStyle = '#7a5312';
  c.lineWidth = 3;
  c.stroke();
  c.fill();
  c.translate(-1.5, -2);
  fivePoints(8.5);
  c.fillStyle = '#fff1b0';
  c.fill();
  c.restore();
}
export function drawPortal() {
  const { exit } = world,
    t = game.sceneTime,
    open = world.unlocked,
    side = exit.side || -1,
    foot = 13;
  c.save();
  c.translate(exit.x, exit.y);
  // The machine: a squat box with a dial, a lamp for each key, and a cable to the ring.
  const mx = side * 34;
  c.strokeStyle = '#2b2833';
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(mx - side * 8, foot - 5);
  c.quadraticCurveTo(side * 21, foot + 1, side * 12, foot - 2);
  c.stroke();
  c.fillStyle = '#4a4757';
  c.beginPath();
  c.roundRect(mx - 11, foot - 22, 22, 22, 3);
  c.fill();
  c.fillStyle = '#6a6679';
  c.fillRect(mx - 11, foot - 22, 22, 4);
  line(mx + side * 6, foot - 22, mx + side * 6, foot - 33, 1.8, '#2b2833');
  c.fillStyle = open ? '#6ff0c9' : Math.sin(t * 5) > 0 ? '#e0566a' : '#6b2530';
  c.beginPath();
  c.arc(mx + side * 6, foot - 34.5, 2.8, 0, TAU);
  c.fill();
  c.fillStyle = '#1c1922';
  c.beginPath();
  c.arc(mx - side * 3, foot - 11.5, 4.6, 0, TAU);
  c.fill();
  const turn = open ? t * 9 : -2.2 + Math.sin(t * 1.3) * 0.2;
  line(mx - side * 3, foot - 11.5, mx - side * 3 + Math.cos(turn) * 3.8, foot - 11.5 + Math.sin(turn) * 3.8, 1.4, open ? '#6ff0c9' : '#ffd76a'); // prettier-ignore
  const [have, need] = world.quest ? keysHeld() : [0, 0];
  for (let i = 0; i < Math.min(need, 7); i++) {
    c.fillStyle = i < have || open ? '#ffd76a' : '#262330';
    c.fillRect(mx - 9 + i * (18 / Math.min(need, 7)), foot - 4.5, Math.max(1.6, 18 / Math.min(need, 7) - 1.4), 2.6);
  }
  // The ring.
  c.translate(0, -10);
  const rx = 16,
    ry = 23;
  if (open) {
    const glow = c.createRadialGradient(0, 0, 3, 0, 0, 40);
    glow.addColorStop(0, 'rgba(111,240,201,.55)');
    glow.addColorStop(1, 'rgba(111,240,201,0)');
    c.fillStyle = glow;
    c.fillRect(-42, -42, 84, 84);
    c.fillStyle = '#123c48';
    c.beginPath();
    c.ellipse(0, 0, rx, ry, 0, 0, TAU);
    c.fill();
    for (let arm = 0; arm < 4; arm++) {
      c.beginPath();
      for (let k = 0; k <= 1.001; k += 0.1) {
        const a = arm * (TAU / 4) + t * 3.4 + k * 3.2;
        c.lineTo(Math.cos(a) * rx * k * 0.96, Math.sin(a) * ry * k * 0.96);
      }
      c.strokeStyle = arm % 2 ? '#6ff0c9' : '#b79cff';
      c.lineWidth = 2.6;
      c.stroke();
    }
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(0, 0, 3 + Math.sin(t * 8), 0, TAU);
    c.fill();
    for (let i = 0; i < 6; i++) {
      const k = (t * 0.8 + i / 6) % 1,
        a = i * 2.4 + t;
      c.globalAlpha = k;
      c.fillStyle = '#dffcf2';
      c.fillRect(Math.cos(a) * (38 - 30 * k), Math.sin(a) * (44 - 34 * k), 2.4, 2.4);
    }
    c.globalAlpha = 1;
  } else {
    c.fillStyle = 'rgba(43,40,51,.35)';
    c.beginPath();
    c.ellipse(0, 0, rx, ry, 0, 0, TAU);
    c.fill();
  }
  c.strokeStyle = '#3a3745';
  c.lineWidth = 6.5;
  c.beginPath();
  c.ellipse(0, 0, rx, ry, 0, 0, TAU);
  c.stroke();
  c.strokeStyle = open ? '#6ff0c9' : '#85818f';
  c.lineWidth = 2;
  c.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.52;
    c.fillStyle = open ? '#d8fff2' : '#5d5969';
    c.beginPath();
    c.arc(Math.cos(a) * rx, Math.sin(a) * ry, 2.3, 0, TAU);
    c.fill();
  }
  c.fillStyle = '#3a3745';
  c.fillRect(-13, 20, 26, 4);
  c.restore();
}
// While he waits by a dead portal: what it still wants.
export function drawWants(p) {
  if (world.unlocked || !world.quest || p.dead) return;
  const near = clamp(1.6 - Math.hypot(p.x - world.exit.x, p.y - world.exit.y) / 60, 0, 1);
  if (!near) return;
  const words = exitObjectiveStatus().label;
  c.save();
  c.globalAlpha = near;
  c.font = '800 11px ui-monospace,monospace';
  c.textAlign = 'center';
  const w = c.measureText(words).width + 16,
    x = clamp(world.exit.x, world.playfield.x + w / 2 + 6, world.playfield.x + world.playfield.width - w / 2 - 6);
  c.fillStyle = 'rgba(28,25,34,.86)';
  c.beginPath();
  c.roundRect(x - w / 2, world.exit.y - 66, w, 20, 6);
  c.fill();
  c.fillStyle = '#ffd76a';
  c.fillText(words, x, world.exit.y - 52);
  c.restore();
}
