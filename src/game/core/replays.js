// Shadows: every attempt is saved as its seed and the keys that were pressed, with
// the tick each one landed on. That is a few kilobytes, and playing it back is the
// game itself running again, so enemies, arrows and all come out exactly the same.
// A light trace of where he was goes with it, for racing his shadow.
import { createStore, createTape, playTape } from '../../engine/core/index.js';
import { HAND_MOVES } from '../../characters/boxer/hands.js';
import { LAB, ROOMS } from '../../levels/index.js';
import { PLAYER_MOVES, total } from '../fight/moves.js';
import { moveTime } from '../fight/sword.js';
import { habits, setHabits } from '../foes/rival.js';
import { showOverlay } from '../ui/hud.js';
import { TUNING } from './config.js';
import { lerp } from './math.js';
import { fresh } from './session.js';
import { game, keys, p, world } from './state.js';

const INDEX = 'shadowduel_shadows_v1',
  BODY = 'shadowduel_shadow_',
  KEPT = 40, // recent runs; starred ones and the best of each room stay regardless
  WORTH = 360, // ticks: shorter restarts are not worth keeping
  STEP = 12; // ticks between trace samples
const { read, write, drop } = createStore(),
  tape = createTape();
// `shelf` lists the runs, newest first. The recording itself is stored apart from it,
// or kept in `loose` for this visit when storage is full or blocked.
export let shelf = read(INDEX) || [];
const loose = new Map();

// ---------------------------------------------------------------- recording
export function beginRecording(seed) {
  tape.end();
  if (game.replaying || world.sandbox || game.levelIndex > LAB) return;
  tape.begin({
    seed,
    level: game.levelIndex,
    keys: [...keys],
    tuning: { ...TUNING },
    habits: habits(),
    who: p.who,
    lives: game.maxLives,
    trace: [],
    words: [],
  });
}
export const noteInput = (command, detail, lag) => tape.note(game.tickNo, command, detail, lag);
const word = (w) => {
  if (!w) return -1;
  const { words } = tape.run,
    i = words.indexOf(w);
  return i >= 0 ? i : words.push(w) - 1;
};
const east = () => p.x + (world.endless ? world.endless.ox * 20 : 0),
  south = () => p.y + (world.endless ? world.endless.oy * 20 : 0);
export function sampleShadow() {
  if (!tape.run || game.tickNo % STEP || p.dead) return;
  const act = p.move || p.hand?.move;
  tape.run.trace.push(
    Math.round(east()),
    Math.round(south()),
    word(p.pose || 'idle') * 4 + (p.swordLost ? 2 : 0) + (p.face > 0 ? 1 : 0),
    word(act?.name),
    Math.round((p.move ? moveTime() : p.hand?.t || 0) * 100),
  );
}
export function endRecording(outcome, more = {}) {
  const run = tape.end();
  if (!run || (outcome === 'restart' && game.tickNo < WORTH)) return;
  const id = Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
  const entry = {
    id,
    date: Date.now(),
    level: run.level,
    name: world.endless ? (world.endless.light ? 'DARK MODE' : 'ENDLESS') : world.name,
    outcome,
    ticks: game.tickNo,
    points: world.style.points,
    keep: false,
    ...more,
  };
  shelf = [entry, ...shelf];
  prune();
  loose.set(id, run);
  // Full? Make room from the oldest end.
  for (let tries = 0; tries < 12; tries++) {
    if (write(BODY + id, run)) {
      loose.delete(id);
      break;
    }
    const old = shelf.findLast((q) => q.id !== id && !q.keep);
    if (!old) break;
    forget(old.id);
  }
  saveShelf();
}
const saveShelf = () => write(INDEX, shelf); // if it cannot be, runs last until the page closes
export function forget(id) {
  shelf = shelf.filter((q) => q.id !== id);
  loose.delete(id);
  drop(BODY + id);
  saveShelf();
}
export function toggleKeep(id) {
  const q = shelf.find((r) => r.id === id);
  if (q) q.keep = !q.keep;
  saveShelf();
}
export const bestRun = (level) =>
  shelf.filter((q) => q.level === level && q.outcome === 'clear').sort((a, b) => a.ticks - b.ticks)[0] || null;
function prune() {
  let recent = 0;
  for (const q of [...shelf]) if (!q.keep && bestRun(q.level)?.id !== q.id && ++recent > KEPT) forget(q.id);
}
export const loadRun = (id) => {
  const entry = shelf.find((q) => q.id === id),
    body = loose.get(id) || read(BODY + id);
  return entry && body ? { ...body, ...entry } : null;
};

// ---------------------------------------------------------------- watching
// input.js fills in `perform`: it is what turns a saved command back into a key press.
export const replay = {
  perform: null,
  run: null,
  next: 0,
  speed: 1,
  paused: false,
  drifted: false,
  back: 0,
  after: false,
  mine: null,
};
export function watchRun(id) {
  const run = loadRun(id);
  if (!run) return false;
  // Rooms may have been added since: it was the one with this name.
  const { name } = shelf.find((q) => q.id === id) || {},
    at = run.level >= 0 && ROOMS[run.level]?.name !== name ? ROOMS.findIndex((room) => room.name === name) : -1;
  if (at >= 0) run.level = at;
  if (!replay.run) {
    endRecording('restart');
    replay.back = game.levelIndex;
    replay.after = game.state === 'victory';
    game.offer = null;
    replay.mine = { tuning: { ...TUNING }, habits: habits(), who: game.who };
  }
  Object.assign(replay, { run, next: 0, paused: false, drifted: false });
  game.replaying = true;
  Object.assign(TUNING, run.tuning);
  setHabits(run.habits);
  game.who = run.who || 'shadow';
  game.replayLives = run.lives || 1;
  keys.clear();
  for (const k of run.keys) keys.add(k);
  fresh(run.level, false, run.seed);
  return true;
}
export function stopWatching(goTo = replay.back) {
  if (!replay.run) return;
  Object.assign(TUNING, replay.mine.tuning);
  setHabits(replay.mine.habits);
  game.who = replay.mine.who;
  Object.assign(replay, { run: null, mine: null, speed: 1, paused: false });
  game.replaying = false;
  keys.clear();
  const { after } = replay;
  replay.after = false;
  fresh(goTo);
  if (!after || goTo !== replay.back) return;
  // It was watched from the end of a campaign: back to that screen.
  game.state = 'victory';
  showOverlay('victory');
}
// Before each tick of a replay: press what was pressed. Returns true once it is over.
export function stepReplay() {
  const { run } = replay,
    t = game.tickNo;
  replay.next = playTape(run.events, replay.next, t, (command, detail, lag) => {
    game.pressLag = lag;
    replay.perform(command, detail);
    game.pressLag = 0;
  });
  // The game may have been changed since. Then the fight differs, but the trace is still true.
  const i = (t / STEP) * 5;
  if (t % STEP === 0 && i < run.trace.length && !p.dead)
    if (Math.abs(run.trace[i] - east()) > 3 || Math.abs(run.trace[i + 1] - south()) > 3) replay.drifted = true;
  return t > run.ticks + (run.outcome === 'restart' ? 10 : 130);
}

// ---------------------------------------------------------------- the shadow itself
// Where a run's shadow is at a given tick, as something drawFigure can draw.
export function shadowAt(run, tick) {
  const { trace, words } = run,
    at = tick / STEP,
    i = Math.floor(at) * 5;
  if (i < 0 || i + 9 >= trace.length) return null;
  const k = at % 1,
    [x, y, look, act, time, x2, y2] = trace.slice(i, i + 7),
    far = Math.hypot(x2 - x, y2 - y) > 90, // a gate or a teleport: jump, do not glide
    pose = words[look >> 2],
    name = words[act],
    t = time / 100 + (k * STEP) / 120,
    move = PLAYER_MOVES[name],
    hand = name !== 'throw' && HAND_MOVES[name];
  return {
    x: (far ? x : lerp(x, x2, k)) - (world.endless ? world.endless.ox * 20 : 0),
    y: (far ? y : lerp(y, y2, k)) - (world.endless ? world.endless.oy * 20 : 0),
    vx: far ? 0 : ((x2 - x) * 120) / STEP,
    vy: far ? 0 : ((y2 - y) * 120) / STEP,
    who: run.who || 'shadow',
    face: look & 1 ? 1 : -1,
    pose,
    move: move && t < total(move) ? move : null,
    slash: move ? Math.max(0, 1 - t / total(move)) : 0,
    slashDuration: 1,
    hand: hand && t < total(hand) ? { move: hand, t } : null,
    swordLost: !!(look & 2),
    swordsHeld: look & 2 ? 0 : 1,
    weaponMode: 'katana',
    anim: { t: tick / 120, blend: 1 },
    footT: (tick / 120) * 4,
    onGround: pose === 'run' || pose === 'idle',
    inv: 0,
    specials: { dual: { active: 0 }, slow: { active: 0 } },
  };
}
