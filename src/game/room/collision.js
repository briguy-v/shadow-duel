import { createSpace, polygonInfo } from '../../engine/physics/index.js';
import { CELL } from '../core/config.js';
import { world } from '../core/state.js';
import { buildNavGrid } from '../foes/nav.js';

export { circlePoly, polygonInfo } from '../../engine/physics/index.js';
// The room being played is the only place this game ever asks about.
const space = createSpace({ cell: CELL });
export const nearby = (x, y) => space.near(world, x, y);
export const pointInSolid = (x, y, r = 2) => space.solidAt(world, x, y, r);
export function rebuildGrid() {
  space.index(world);
  for (const a of [...world.oneways, ...world.crumbles, ...world.springs, ...world.movers])
    a.bounds = polygonInfo(a.poly);
  buildNavGrid();
}
