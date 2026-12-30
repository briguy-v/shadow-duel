import { c } from './canvas.js';
import { TAU, clamp } from './math.js';
import { game, world } from './state.js';
import { focus } from './thrall.js';
import { view } from './view.js';

export function boxShape(points, fill, stroke) {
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

// The part of the world on screen: the whole room, or the camera's view of a longer one.
export const viewport = () =>
  world.playfield.width <= view.w && world.playfield.height <= view.h - view.pad
    ? world.playfield
    : { x: game.cameraX, y: game.cameraY, width: view.w, height: view.h - view.pad };

// Where the camera would like to be: centred on a room that fits, following in one that does not.
export function cameraGoal() {
  const f = world.playfield,
    tall = view.h - view.pad,
    axis = (at, start, size, view, lead) =>
      size <= view ? start + (size - view) / 2 : clamp(at - lead, start, start + size - view);
  const at = focus();
  return {
    x: axis(
      at.x,
      f.x,
      f.width,
      view.w,
      view.w * (world.endless ? 0.375 : 0.5) - (world.endless ? 0 : (at.face || 1) * 40),
    ),
    y: axis(at.y, f.y, f.height + view.pad, view.h, tall * (world.endless ? 0.58 : world.dragon ? 0.7 : 0.55)),
  };
}
export function line(x1, y1, x2, y2, width, color) {
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}
export function tracePoly(points) {
  c.beginPath();
  points.forEach((v, i) => (i ? c.lineTo(v.x, v.y) : c.moveTo(v.x, v.y)));
  c.closePath();
}

// A four-pointed throwing star.
export function drawStar(x, y, r, turn, color) {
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
