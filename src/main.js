import { createLoop } from './engine/core/index.js';
import './game/core/input.js';
import { canvas } from './game/core/canvas.js';
import { DT, MAX_FRAME } from './game/core/config.js';
import { drawWorld } from './game/draw/draw-world.js';
import { renderHUD } from './game/ui/hud.js';
import { clamp } from './game/core/math.js';
import { renderWeaponButtons } from './game/fight/ranged.js';
import { replay } from './game/core/replays.js';
import { run } from './game/core/run.js';
import { fresh, tick } from './game/core/session.js';
import { game } from './game/core/state.js';
import { updateTouch } from './game/ui/touch.js';

let slow = false;
const loop = createLoop({
  step: DT,
  maxFrame: MAX_FRAME,
  tick,
  // Slow motion stretches time without touching the fixed simulation step.
  pace: () => (replay.run ? (replay.paused ? 0 : replay.speed) : 1) * (slow ? 0.28 : 1),
  before(delta) {
    game.frameAt = performance.now();
    slow = game.slowT > 0;
    game.slowT = Math.max(0, game.slowT - delta);
    game.shake = Math.max(0, game.shake - delta * 22);
    game.visualDelta = clamp(delta, 0.008, 0.045);
  },
  draw() {
    if (game.state === 'editing') return; // the editor has the window
    renderHUD();
    updateTouch();
    renderWeaponButtons();
    drawWorld();
  },
});
fresh(run.room, true); // pick up where the last visit left off
canvas.focus({ preventScroll: true });
loop.start();
