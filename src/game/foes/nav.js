import { createNav } from '../../engine/ai/index.js';
import { world } from '../core/state.js';
import { pointInSolid } from '../room/collision.js';

export const NAV = 40;
const nav = createNav({
  cell: NAV,
  blocked: (room, x, y) =>
    pointInSolid(x, y, 13) || room.mines.some((m) => m.active && Math.hypot(x - m.x, y - m.y) < 35),
});
export const buildNavGrid = () => world?.grid && nav.build(world);

export const navAim = (n, goal, dt) => nav.aim(world, n, goal, dt, { uneven: !!world.looks.length });

export function aheadDanger(n, dir) {
  if (!dir) return false;
  const nx = n.x + dir * 31;
  return (
    world.mines.some((m) => m.active && Math.abs(m.x - nx) < 29 && Math.abs(m.y - n.y) < 45) ||
    world.saws.some((m) => m.alive && Math.abs(m.x - nx) < 31 && Math.abs(m.y - n.y) < 37)
  );
}
