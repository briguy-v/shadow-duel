export const TAU = Math.PI * 2,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const lerp = (a, b, t) => a + (b - a) * t;

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
