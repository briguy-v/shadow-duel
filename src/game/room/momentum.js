import { createMomentum } from '../../engine/physics/index.js';
import { PHYS, TUNING } from '../core/config.js';

// PHYS is live: the tuning panel changes it while the game runs.
export const Momentum = createMomentum(Object.assign(PHYS, { pump: () => 175 * (TUNING.horizontalControl / 100) }));
