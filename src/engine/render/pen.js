import { TAU, clamp } from '../core/index.js';

// Small shapes on a 2D canvas context. createPen(ctx) returns functions that draw with it.
export function createPen(c) {
  function boxShape(points, fill, stroke) {
    // Lightly softened silhouette corners, like N's spare geometric scenery.
    c.beginPath();
    for (let i = 0; i < points.length; i++) {
      let prev = points[(i + points.length - 1) % points.length],
        here = points[i],
        next = points[(i + 1) % points.length];
      let a = Math.hypot(prev.x - here.x, prev.y - here.y),
        b = Math.hypot(next.x - here.x, next.y - here.y);
      let radius = Math.min(10, a * 0.33, b * 0.33),
        u = { x: here.x + ((prev.x - here.x) * radius) / a, y: here.y + ((prev.y - here.y) * radius) / a },
        v = { x: here.x + ((next.x - here.x) * radius) / b, y: here.y + ((next.y - here.y) * radius) / b };
      if (i === 0) c.moveTo(u.x, u.y);
      else c.lineTo(u.x, u.y);
      c.quadraticCurveTo(here.x, here.y, v.x, v.y);
    }
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = 1;
      c.stroke();
    }
  }

  function line(x1, y1, x2, y2, width, color) {
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  function tracePoly(points) {
    c.beginPath();
    points.forEach((v, i) => (i ? c.lineTo(v.x, v.y) : c.moveTo(v.x, v.y)));
    c.closePath();
  }

  // A four-pointed throwing star.
  function drawStar(x, y, r, turn, color) {
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = turn + (i * TAU) / 8,
        q = i % 2 ? r * 0.36 : r;
      c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  // Anything that runs out is a ring that empties, over the head of whoever it is about, in the
  // colour of whoever did it.
  function ring(x, y, left, ink, r = 5) {
    c.save();
    c.lineWidth = 2.6;
    c.strokeStyle = 'rgba(28,25,34,.35)';
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.stroke();
    c.strokeStyle = ink;
    c.beginPath();
    c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(left, 0, 1));
    c.stroke();
    c.restore();
  }
  // The end of something big: a white flash, a star of spikes, a ring running outwards, and dust along
  // the floor. t runs from 0 to 0.5.
  function splash({ x, y, r, ink, spikes, t, turn }) {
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
  // Nobody lies about for ever: sooner or later they come apart into small squares and go up, as if
  // they had never been there.
  function unravel({ ragdoll }, ink, age) {
    const names = Object.keys(ragdoll.nodes);
    c.save();
    for (let i = 0; i < 34; i++) {
      const n = ragdoll.nodes[names[i % names.length]],
        k = age * 1.35 - ((i * 7) % 34) / 60;
      if (k <= 0 || k >= 1) continue;
      const size = 4.6 * (1 - k) + 0.8;
      c.globalAlpha = (1 - k) * 0.95;
      c.fillStyle = i % 3 ? ink : '#ffffff';
      c.fillRect(n.x + Math.sin(i * 2.4 + k * 5) * (5 + 15 * k), n.y - k * (34 + (i % 5) * 13), size, size);
    }
    c.restore();
  }

  // A three-point limb (shoulder, elbow, hand) as one bent line; points are [x, y].
  function limb([a, b, d], width, color) {
    if (color) c.strokeStyle = color;
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    c.quadraticCurveTo(b[0], b[1], (b[0] + d[0]) / 2, (b[1] + d[1]) / 2);
    c.lineTo(d[0], d[1]);
    c.lineWidth = width;
    c.stroke();
  }
  // Bits of anything: { x, y, r, color, life, vx, vy, streak }.
  function particle(q) {
    c.globalAlpha = clamp(q.life * (q.streak ? 6 : 2), 0, 1);
    c.fillStyle = q.color;
    if (q.streak) line(q.x, q.y, q.x - q.vx * 0.022, q.y - q.vy * 0.022, q.r, q.color);
    else c.fillRect(q.x - q.r / 2, q.y - q.r / 2, q.r, q.r);
    c.globalAlpha = 1;
  }
  return { boxShape, line, tracePoly, drawStar, ring, splash, unravel, limb, particle };
}
