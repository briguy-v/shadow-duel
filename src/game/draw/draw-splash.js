import { world } from '../core/state.js';
import { pen } from './draw-shapes.js';

export const drawSplashes = () => (world.splashes || []).forEach(pen.splash);
