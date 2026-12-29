import './editor.js';
import './input.js';
import { canvas } from './canvas.js';
import { DT, MAX_FRAME } from './config.js';
import { drawWorld } from './draw-world.js';
import { renderHUD } from './hud.js';
import { clamp } from './math.js';
import { renderWeaponButtons } from './ranged.js';
import { replay } from './replays.js';
import { run } from './run.js';
import { fresh, tick } from './session.js';
import { game } from './state.js';
import { updateTouch } from './touch.js';

let last = 0,
  pending = 0;
function render(now) {
  const delta = Math.min(MAX_FRAME, (now - (last || now)) / 1000);
  last = now;
  game.frameAt = performance.now();
  // Slow motion stretches time without touching the fixed simulation step.
  const pace = replay.run ? (replay.paused ? 0 : replay.speed) : 1;
  pending += delta * pace * (game.slowT > 0 ? 0.28 : 1);
  game.slowT = Math.max(0, game.slowT - delta);
  game.shake = Math.max(0, game.shake - delta * 22);
  game.visualDelta = clamp(delta, 0.008, 0.045);
  for (let i = 0; pending >= DT && i < 8 * Math.max(1, pace); i++) {
    tick(DT);
    pending -= DT;
  }
  renderHUD();
  updateTouch();
  renderWeaponButtons();
  drawWorld();
  requestAnimationFrame(render);
}

fresh(run.room, true); // pick up where the last visit left off
canvas.focus({ preventScroll: true });
requestAnimationFrame(render);
