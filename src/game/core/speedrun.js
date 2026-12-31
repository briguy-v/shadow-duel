import { drawFigure } from '../draw/draw-figure.js';
import { c } from './canvas.js';
import { bestRun, loadRun, replay, shadowAt } from './replays.js';
import { fresh } from './session.js';
import { game, world } from './state.js';

// Racing a shadow: your best clear of this room, or any run picked from the list.
let chosen = null, // a run picked to race; it stays until you leave its room
  enabled = false,
  current = null;

export const SPEEDRUN = {
  get enabled() {
    return enabled || !!chosen;
  },
  // Seconds of the run being raced.
  get best() {
    return current ? current.ticks / 120 : null;
  },
  begin() {
    if (chosen && chosen.level !== game.levelIndex) chosen = null;
    const best = enabled && bestRun(game.levelIndex);
    current = chosen || (best ? loadRun(best.id) : null);
  },
  race(id) {
    const run = loadRun(id);
    if (!run) return;
    chosen = run;
    // Endless ground is only the same ground from the same seed.
    fresh(run.level, false, run.level < 0 ? run.seed : undefined);
  },
  toggle() {
    enabled = !this.enabled;
    chosen = null;
    fresh(game.levelIndex);
  },
  // After retrying an endless race the ground must match again.
  seedFor: (level) => (chosen && level < 0 && chosen.level === level ? chosen.seed : undefined),
  refresh() {
    const button = document.getElementById('speedrunToggle');
    if (!button) return;
    button.textContent = this.enabled ? 'GHOST ON' : 'GHOST OFF';
    button.setAttribute('aria-pressed', String(this.enabled));
  },
  draw() {
    // A replay that has drifted shows where he really went.
    const run = game.replaying ? (replay.drifted ? replay.run : null) : current;
    if (!run || world.sandbox) return;
    const shadow = shadowAt(run, game.tickNo);
    if (!shadow) return;
    c.save();
    c.globalAlpha = 0.3;
    drawFigure(shadow, false);
    c.restore();
  },
};
