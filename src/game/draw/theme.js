import { createScenery } from '../../engine/render/index.js';
import { c } from '../core/canvas.js';
import { game, world } from '../core/state.js';
import { view } from '../core/view.js';

// This game's rooms, handed to the scenery engine. Endless paints itself (endless.js).
const scenery = createScenery({
  ctx: c,
  view,
  scene: {
    get place() {
      return world;
    },
    get plain() {
      return !!world?.endless;
    },
    get time() {
      return game.worldTime;
    },
    get x() {
      return game.cameraX;
    },
    get y() {
      return game.cameraY;
    },
  },
});
export const { theme, stoneFill, drawBackdrop, drawWeather, drawWindows, drawTrim, drawProps, drawMark } = scenery;
