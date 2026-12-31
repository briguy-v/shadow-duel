import { clamp } from '../core/index.js';

// Where the camera should be: centred on a field that fits the view, following `at` in one that does
// not, and never past the edges.
//   field    { x, y, width, height }       view   { w, h, pad }: pad is kept clear along the bottom
//   across, down   where on screen he should be, 0 to 1      ahead   how far to look the way he faces
export function aimCamera(at, field, view, { across = 0.5, down = 0.55, ahead = 40 } = {}) {
  const pad = view.pad || 0,
    axis = (from, start, size, seen, lead) =>
      size <= seen ? start + (size - seen) / 2 : clamp(from - lead, start, start + size - seen);
  return {
    x: axis(at.x, field.x, field.width, view.w, view.w * across - (at.face || 1) * ahead),
    y: axis(at.y, field.y, field.height + pad, view.h, (view.h - pad) * down),
  };
}
