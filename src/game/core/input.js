import { editor } from '../../editor/editor.js';
import { LAB } from '../../levels/index.js';
import { blink, chord, ownDown, ownUp, qDown, rangeUp, shoots, stringA, tapUpright, wDown } from '../fight/heroes.js';
import { aimUp } from '../fight/karate.js';
import { hopOff } from '../fight/mounts.js';
import { altWeaponDown, altWeaponUp, bowDrawDown, bowDrawUp, cancelAltWeapon } from '../fight/ranged.js';
import { specialUse } from '../fight/specials.js';
import {
  askGuard,
  askPlunge,
  canTurn,
  facingFoe,
  feint,
  swordButtonDown,
  swordButtonUp,
  tapDirection,
} from '../fight/sword.js';
import { playKey, possessing } from '../fight/thrall.js';
import { ENDLESS, NIGHT } from '../room/endless.js';
import { beginSlide, dropThroughPlatform, registerDashTap } from '../room/movement.js';
import { leaveRope } from '../room/rope.js';
import { closeOverlay, overlay, showOverlay } from '../ui/hud.js';
import { turnPage } from '../ui/touch.js';
import { COMBAT } from './config.js';
import { chooseFighter, has } from './fighters.js';
import { spawnLab } from './lab.js';
import { forget, noteInput, replay, shelf, stopWatching, toggleKeep, watchRun } from './replays.js';
import { bookOf, bookStart, newRun, ownBook, pickUp, run } from './run.js';
import { fillScreen } from './screen.js';
import { fresh } from './session.js';
import { chooseDifficulty, toggleAllRooms, toggleNextKeys, toggleStickJump } from './settings.js';
import { SPEEDRUN } from './speedrun.js';
import { barrierUp, game, guardKey, jumpKeys, keys, p, unseen } from './state.js';

// ---------------------------------------------------------------- what the ninja is told
// Every control ends up here as a command, live or from a replay. Nothing else may
// change the fight from outside, or a saved run would not play back the same.
const COMMANDS = {
  // A key goes down for the first time.
  press(key) {
    keys.add(key);
    if (key !== 'KeyA' && possessing()) {
      if (key === 'Space' || key === 'ArrowUp') game.jumpHeld = true;
      return playKey(key);
    }
    if (key === 'ArrowUp') {
      // On a rope ↑ climbs. Tapped twice, or with ← or →, it is off and away.
      const way = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
      if (p.rope && (way || game.sceneTime - (p.upTap ?? -9) < 0.28)) leaveRope(way);
      p.upTap = p.onGround ? -9 : game.sceneTime;
    }
    if (key === 'ArrowDown' && p.mount && p.onGround) hopOff();
    else if (key === 'ArrowDown' && !p.rope) {
      p.downAt = game.sceneTime;
      if (p.swordHeld && askPlunge()) return;
      if (feint()) return;
      // With somebody in front of him it is the low line he wants, not the floor below.
      if (!p.onGround) p.rollRequest = COMBAT.rollWindow;
      else if (facingFoe(64) || !dropThroughPlatform()) beginSlide();
    }
    if (chord(key)) return;
    if (key === 'KeyA' && stringA()) return;
    if (key === 'KeyS') COMMANDS.strike();
    if (key === guardKey()) askGuard();
    else if (key === 'KeyA') ownDown();
    if (key === 'KeyW') wDown();
    if (key === 'KeyD') specialUse('star');
    if (key === 'KeyQ') has('guns') ? qDown() : specialUse('queue');
    if (key === 'KeyE' && guardKey() !== 'KeyE') specialUse('dual');
    if (key === 'ArrowUp' || key === 'ArrowDown') tapUpright(key === 'ArrowUp' ? -1 : 1);
    if (key === 'KeyF') toolDown();
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const dir = key === 'ArrowRight' ? 1 : -1;
      // No dead first press: facing and momentum are set synchronously.
      if (canTurn()) p.face = dir;
      if (Math.abs(p.vx) < 65) p.vx = dir * 85;
      if (game.sceneTime > 0.3) registerDashTap(dir);
      tapDirection(dir);
      p.lastDirectionTap = game.sceneTime;
    }
    const waits = key === 'ArrowUp' && aimUp();
    if (key === 'Space' || key === 'ArrowUp') {
      if (!waits && (!p.rope || key === 'Space')) game.jumpRequest = true;
      game.jumpHeld = true;
    }
  },
  release(key) {
    if (key === 'KeyS') COMMANDS.unstrike();
    if (key === 'KeyF') altWeaponUp();
    if (key === 'KeyD' && shoots()) rangeUp();
    if (key === 'KeyA') ownUp();
    keys.delete(key);
    if (key === 'Space' || key === 'ArrowUp') {
      game.jumpHeld = jumpKeys();
      if (!game.jumpHeld && p.jumpActive && p.vy < -170) p.vy *= 0.62;
    }
  },
  strike() {
    if (possessing()) return playKey('KeyS');
    if (p.rangedMode === 'bow' && !has('bow')) bowDrawDown();
    else swordButtonDown();
  },
  unstrike(cancel) {
    if (p.rangedMode === 'bow' && !has('bow')) bowDrawUp(!!cancel);
    else swordButtonUp(!!cancel);
  },
  tool: () => toolDown(),
  untool: (cancel) => altWeaponUp(!!cancel),
  hook: () => wDown(),
  power(id) {
    if (id !== 'dual') {
      specialUse(id);
      if (id === 'star' && shoots() && !keys.has('KeyD')) rangeUp();
      return;
    }
    if (guardKey() !== 'KeyE') return specialUse(id);
    askGuard();
  },
  // Up on a phone's stick when it is set not to jump: it aims, climbs and blinks.
  look(on) {
    if (!on) {
      keys.delete('ArrowUp');
      game.stickUp = false;
    } else if (!keys.has('ArrowUp')) {
      keys.add('ArrowUp');
      game.stickUp = true;
      p.upTap = p.onGround ? -9 : game.sceneTime;
      aimUp();
      p.upAt = -1;
      tapUpright(-1);
    }
  },
  // One button for a double tap.
  dash() {
    const rise = (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0);
    if (has('mind') && rise) {
      blink((keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0), rise);
      return;
    }
    const dir = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0) || p.face;
    p.lastDashDir = dir;
    p.lastDashTap = game.sceneTime;
    registerDashTap(dir);
  },
  // The window lost focus: everything is let go.
  letGo() {
    swordButtonUp(true);
    bowDrawUp(true);
    cancelAltWeapon();
    keys.clear();
    game.stickUp = false;
    game.jumpHeld = false;
  },
};
// F: the odd tool out of a crate. For the cowboy, whose Q is for guns, his powers are here as well.
function toolDown() {
  if (has('guns') && (p.specials.queue.pending.length || unseen() || barrierUp())) return specialUse('queue');
  altWeaponDown();
}
const perform = (command, detail) => {
  return COMMANDS[command](detail);
};
replay.perform = perform;
export function send(command, detail) {
  if (game.replaying || !p || game.state === 'editing') return;
  // Presses arrive between frames; the sliver of time since the last one counts on the beat.
  const since = (performance.now() - game.frameAt) / 1000;
  game.pressLag = since > 0 && since < 0.034 ? Math.round(since * 1e4) / 1e4 : 0;
  noteInput(command, detail, game.pressLag);
  perform(command, detail);
  game.pressLag = 0;
}

// ---------------------------------------------------------------- buttons
export function act(action) {
  if (action === 'a') {
    send('strike');
    send('unstrike');
  } else if (action === 'ranged') {
    send('tool');
    send('untool');
  } else if (action === 'rope') send('hook');
  else if (action === 'lab') fresh(LAB);
  else if (action === 'endless') fresh(ENDLESS);
  else if (action === 'night') fresh(NIGHT);
  else if (action === 'speedrun') SPEEDRUN.toggle();
  else if (action === 'restart') fresh(game.levelIndex);
  else if (action === 'pause') pause();
  else if (action === 'turn') turnPage();
  else if (action === 'menu' || action === 'runs' || action === 'fighters') {
    game.state = 'paused';
    showOverlay(action === 'menu' ? 'levels' : action);
  }
}
const watchLast = () => shelf[0] && watchRun(shelf[0].id);

// ---------------------------------------------------------------- keyboard
const PLAY_KEYS = new Set([
  ...['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'],
  ...['KeyA', 'KeyS', 'KeyD', 'KeyW', 'KeyF', 'KeyQ', 'KeyE'],
]);
// First presses are judged by our own set of held keys, not the browser's repeat flag,
// which can be true for the first event after the page regains focus.
export function handleKeyDown(e) {
  if (game.state === 'editing' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target?.matches?.('input[type=text],input[type=number],textarea,select')) return;
  const key = e.code || (e.key === ' ' ? 'Space' : e.key.length === 1 ? 'Key' + e.key.toUpperCase() : e.key);
  if (game.replaying) {
    if (key === 'Escape') stopWatching();
    else if (key === 'Space' && game.state === 'playing') replay.paused = !replay.paused;
    else return;
    e.preventDefault();
    return;
  }
  if (key === 'KeyR' && !e.repeat && (p.dead ? p.deadT <= 0.4 : game.offer || game.state !== 'playing')) {
    e.preventDefault();
    if (game.offer && !p.dead) watchRun(game.offer.id);
    else watchLast();
    return;
  }
  const pauses = key === 'Escape' || key === 'KeyP';
  if (!PLAY_KEYS.has(key) && !pauses && key !== 'KeyT') return;
  e.preventDefault();
  const first = !keys.has(key);
  if (pauses || key === 'KeyT') {
    if (e.repeat) return;
    if (pauses) pause();
    else if (game.state === 'playing' && (!p.dead || p.deadT <= 0)) fresh(game.levelIndex);
    return;
  }
  if (p.dead) {
    if (game.state !== 'playing') return; // a menu is open
    // One full second of death cannot be skipped. After it the same key that starts
    // the next try also does its own job.
    keys.add(key);
    if (p.deadT > 0 || !first) return;
    keys.clear();
    keys.add(key);
    fresh(game.levelIndex);
  }
  if (game.state === 'paused' && first) {
    game.state = 'playing';
    closeOverlay();
  }
  if (game.state === 'playing' && first) send('press', key);
}
export function handleKeyUp(e) {
  if (PLAY_KEYS.has(e.code)) send('release', e.code);
}

// The menus work whether he is alive or not.
const MENUS = new Set(['menu', 'runs', 'fighters', 'pause', 'speedrun', 'restart', 'endless', 'night', 'lab', 'turn']);
// Any on-screen gameplay button also restarts a completed death animation.
// Capture interception prevents that same press from additionally attacking.
export const deadRestartButtons = new WeakSet();

for (const button of document.querySelectorAll('[data-action],[data-control],[data-special],[data-spawn]')) {
  button.addEventListener(
    'pointerdown',
    (e) => {
      if (p?.dead && !MENUS.has(button.dataset.action)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        deadRestartButtons.add(button);
        if (p.deadT <= 0) fresh(game.levelIndex);
      }
    },
    true,
  );
  button.addEventListener(
    'click',
    (e) => {
      if (deadRestartButtons.has(button)) {
        deadRestartButtons.delete(button);
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
}

window.addEventListener('keydown', handleKeyDown, { capture: true, passive: false });
window.addEventListener('keyup', handleKeyUp, { capture: true });

window.addEventListener('blur', () => send('letGo'));
// A call, another app, another tab: the fight waits.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.state === 'playing' && !game.replaying) pause();
});

document.querySelectorAll('[data-action]').forEach((btn) => {
  const { action } = btn.dataset;
  if (action !== 'a' && action !== 'ranged') {
    btn.addEventListener('click', () => act(action));
    return;
  }
  const [down, up] = action === 'a' ? ['strike', 'unstrike'] : ['tool', 'untool'];
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    send(down);
    try {
      btn.setPointerCapture(e.pointerId);
    } catch (_) {}
  });
  btn.addEventListener('pointerup', (e) => {
    e.preventDefault();
    send(up);
  });
  btn.addEventListener('pointercancel', () => send(up, true));
  // Accessibility keyboard activation generates a click without pointer activity.
  btn.addEventListener('click', (e) => {
    if (e.detail === 0) act(action);
  });
});

document.getElementById('nextKeys').addEventListener('click', (e) => {
  toggleNextKeys();
  e.currentTarget.blur(); // or Space would press it again
});
document.getElementById('levelInfo').addEventListener('click', () => {
  game.state = 'paused';
  showOverlay('levels');
});

document.querySelectorAll('[data-spawn]').forEach((b) => b.addEventListener('click', () => spawnLab(b.dataset.spawn)));

document
  .querySelectorAll('[data-special]')
  .forEach((btn) => btn.addEventListener('click', () => send('power', btn.dataset.special)));

overlay.addEventListener('click', (e) => {
  const target = e.target.closest('button');
  if (!target) return;
  if (target.hasAttribute('data-level')) {
    fresh(+target.dataset.level);
    closeOverlay();
    return;
  }
  const { go, run: id, does, fighter, book, hard } = target.dataset;
  if (hard) {
    chooseDifficulty(hard);
    showOverlay(overlay.dataset.shows);
    return;
  }
  if (go === 'all') {
    toggleAllRooms();
    showOverlay('levels');
    return;
  }
  if (fighter) {
    chooseFighter(fighter);
    // On from wherever the last run of it got to.
    pickUp(+book);
    fresh(run.room, true);
    return;
  }
  if (go === 'fill') {
    fillScreen();
    pause();
    return;
  }
  if (go === 'keys') {
    toggleNextKeys();
    showOverlay('pause');
    return;
  }
  if (go === 'stick') {
    toggleStickJump();
    showOverlay('pause');
    return;
  }
  if (id) {
    if (does === 'watch') watchRun(id);
    else if (does === 'race') SPEEDRUN.race(id);
    else {
      if (does === 'keep') toggleKeep(id);
      else forget(id);
      showOverlay('runs');
    }
    return;
  }
  if (go === 'resume') {
    // Backing out of the level list after time ran out returns to that screen.
    if (game.replaying) return showOverlay('replayOver');
    if (game.levelIndex < LAB && game.levelIndex === run.room && run.over) return showOverlay('timeUp');
    game.state = 'playing';
    closeOverlay();
  } else if (go === 'levels') {
    game.state = 'paused';
    showOverlay('levels');
  } else if (go === 'restart') {
    fresh(game.levelIndex);
  } else if (go === 'endless' || go === 'night') {
    fresh(go === 'night' ? NIGHT : ENDLESS);
  } else if (go === 'new-run') {
    newRun(game.levelIndex >= 0 && game.levelIndex < LAB ? bookOf(game.levelIndex) : 0);
    fresh(run.room, true);
  } else if (go === 'own') {
    startBook(ownBook(p.who));
  } else if (go === 'main') {
    startBook(0);
  } else if (go === 'lab') {
    fresh(LAB);
  } else if (go === 'runs' || go === 'fighters' || go === 'help') {
    game.state = 'paused';
    showOverlay(go);
  } else if (go === 'last-run') {
    watchLast();
  } else if (go === 'replay-again') {
    watchRun(replay.run.id);
  } else if (go === 'replay-race') {
    raceWatched();
  } else if (go === 'replay-close') {
    stopWatching();
  } else if (go === 'editor') {
    editor.start();
  }
});

function startBook(book) {
  newRun(book);
  fresh(bookStart(book), true);
}
document.getElementById('replayOffer').addEventListener('click', () => game.offer && watchRun(game.offer.id));

// Watching a run: the bar above the board.
function raceWatched() {
  const { id, level } = replay.run;
  stopWatching(level);
  SPEEDRUN.race(id);
}
document.getElementById('replayBar').addEventListener('click', (e) => {
  const does = e.target.closest('button')?.dataset.replay;
  if (does === 'pause') replay.paused = !replay.paused;
  if (does === 'speed') replay.speed = replay.speed >= 8 ? 1 : replay.speed * 2;
  if (does === 'again') watchRun(replay.run.id);
  if (does === 'race') raceWatched();
  if (does === 'close') stopWatching();
});

// Virtual touch controls: pointer events use pointer capture, and release on cancel.
for (const b of document.querySelectorAll('[data-control]')) {
  const code = {
    left: 'ArrowLeft',
    right: 'ArrowRight',
    jump: 'Space',
    'aim-up': 'ArrowUp',
    'aim-down': 'ArrowDown',
    guard: 'KeyA',
  }[b.dataset.control];
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    if (game.state === 'playing' && !keys.has(code)) send('press', code);
    b.classList.add('held');
  });
  const up = () => {
    if (keys.has(code)) send('release', code);
    b.classList.remove('held');
  };
  b.addEventListener('pointerup', up);
  b.addEventListener('pointercancel', up);
  b.addEventListener('lostpointercapture', up);
}
function pause() {
  if (game.state === 'playing') {
    game.state = 'paused';
    showOverlay('pause');
  } else if (game.state === 'paused') {
    game.state = 'playing';
    closeOverlay();
  }
}
