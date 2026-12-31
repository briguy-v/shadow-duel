import { ITEMS } from './catalog.js';
import { OFFSET, SIZE, blank, compile } from '../levels/format.js';
import { LAB, ROOMS } from '../levels/index.js';
import { canvas } from '../game/core/canvas.js';
import { fresh } from '../game/core/session.js';
import { game, p, world } from '../game/core/state.js';
import { view } from '../game/core/view.js';
import { drawWorld } from '../game/draw/draw-world.js';

// Pictures of everybody and everything, taken of the game itself: a room with one thing in it, less the
// same room with nothing in it. Taken once, the first time the editor opens.
// The painter draws these itself, at their real size.
export const MACHINES = new Set(
  'moving wheel seesaw rope ring trolley boulder pull draft cover bramble seal-paw seal-hand seal-wing'.split(' '),
);
const AT = { c: 20, r: 30 },
  WIDE = 5; // tiles
export const sprites = new Map(); // kind -> { image, size, box } with the middle of the tile in its middle; box is the part of it that is not empty
function photo(objects) {
  const doc = { ...blank(' '), objects: [{ kind: 'spawn', c: 2, r: 50 }, { kind: 'exit', c: 37, r: 50 }, ...objects], mission: { kind: 'escape' } }; // prettier-ignore
  ROOMS[LAB + 1] = compile(doc);
  fresh(LAB + 1);
  Object.assign(p, { x: OFFSET + 50, y: 1000 });
  for (const n of world.ninjas) Object.assign(n, { onGround: true, face: 1, requiredKey: false });
  for (const n of [...world.dogs, ...world.mounts]) Object.assign(n, { onGround: true, face: 1 });
  Object.assign(game, { shake: 0, cameraX: world.playfield.x, cameraY: 0 });
  drawWorld();
  const k = view.k,
    size = Math.round(WIDE * SIZE * k),
    x = Math.round((OFFSET + (AT.c + 0.5) * SIZE - game.cameraX) * k - size / 2),
    y = Math.round(((AT.r + 0.5) * SIZE - game.cameraY) * k - size / 2);
  return canvas.getContext('2d').getImageData(x, y, size, size);
}
export function takePictures() {
  if (sprites.size) return;
  const kept = ROOMS[LAB + 1],
    empty = photo([]);
  for (const { type, id } of ITEMS) {
    if ((type !== 'object' && type !== 'track') || MACHINES.has(id)) continue;
    const shot = photo([{ kind: id, ...AT, ...(type === 'track' && { toC: AT.c, toR: AT.r }) }]);
    let [x0, y0, x1, y1] = [shot.width, shot.height, 0, 0];
    for (let i = 0; i < shot.data.length; i += 4) {
      const same = Math.abs(shot.data[i] - empty.data[i]) + Math.abs(shot.data[i + 1] - empty.data[i + 1]) + Math.abs(shot.data[i + 2] - empty.data[i + 2]) < 12; // prettier-ignore
      if (same) shot.data[i + 3] = 0;
      else {
        const x = (i / 4) % shot.width,
          y = Math.floor(i / 4 / shot.width);
        [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
      }
    }
    if (x1 <= x0) continue;
    const image = document.createElement('canvas');
    image.width = shot.width;
    image.height = shot.height;
    image.getContext('2d').putImageData(shot, 0, 0);
    sprites.set(id, { image, size: WIDE * SIZE, box: [x0, y0, x1 - x0 + 1, y1 - y0 + 1] });
  }
  if (kept) ROOMS[LAB + 1] = kept;
  else ROOMS.length = LAB + 1;
}
