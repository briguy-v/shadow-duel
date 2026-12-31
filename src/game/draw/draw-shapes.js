import { aimCamera, createPen } from '../../engine/render/index.js';
import { c } from '../core/canvas.js';
import { game, world } from '../core/state.js';
import { view } from '../core/view.js';
import { focus } from '../fight/thrall.js';

export const pen = createPen(c);
export const { boxShape, line, tracePoly, drawStar } = pen;

// The part of the world on screen: the whole room, or the camera's view of a longer one.
export const viewport = () =>
  world.playfield.width <= view.w && world.playfield.height <= view.h - view.pad
    ? world.playfield
    : { x: game.cameraX, y: game.cameraY, width: view.w, height: view.h - view.pad };

// Where the camera would like to be: centred on a room that fits, following in one that does not.
export const cameraGoal = () =>
  aimCamera(focus(), world.playfield, view, {
    across: world.endless ? 0.375 : 0.5,
    ahead: world.endless ? 0 : 40,
    down: world.endless ? 0.58 : world.dragon ? 0.7 : 0.55,
  });
