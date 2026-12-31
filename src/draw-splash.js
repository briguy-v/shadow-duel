import { c } from './canvas.js';
import { line } from './draw-shapes.js';
import { TAU } from './math.js';
import { world } from './state.js';

// A white flash, a star of spikes, a ring running outwards, and dust along the floor.
export function drawSplashes() {
  for (const { x, y, r, ink, spikes, t, turn } of world.splashes || []) {
    const k = t / 0.5,
      out = 1 - (1 - k) ** 3;
    c.save();
    c.translate(x, y);
    if (k < 0.24) {
      c.globalAlpha = 1 - k / 0.24;
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(0, 0, 12 + 60 * k, 0, TAU);
      c.fill();
    }
    c.globalAlpha = (1 - k) ** 1.4;
    for (let i = 0; i < spikes; i++) {
      const a = (i / spikes) * TAU + turn,
        long = i % 2 ? 0.75 : 1.08,
        from = r * out * 0.45,
        to = r * out * long;
      line(Math.cos(a) * from, Math.sin(a) * from * 0.8, Math.cos(a) * to, Math.sin(a) * to * 0.8, 5 * (1 - k), i % 2 ? '#ffffff' : ink); // prettier-ignore
    }
    for (const [size, wide, color] of [
      [1, 6, ink],
      [0.78, 2.5, '#ffffff'],
    ]) {
      c.strokeStyle = color;
      c.lineWidth = wide * (1 - k) + 0.4;
      c.beginPath();
      c.ellipse(0, 0, r * out * size, r * out * size * 0.72, 0, 0, TAU);
      c.stroke();
    }
    c.fillStyle = '#c9c6cf';
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.arc(side * r * out * (0.6 + i * 0.24), 12 - i * 3 * k * 4, 5 * (1 - k) + 1, 0, TAU);
        c.fill();
      }
    c.restore();
  }
}
