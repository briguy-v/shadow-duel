import { FIGHTERS } from '../../characters/index.js';

// Every mutable value shared between modules lives here.
export const game = {
  state: 'playing',
  levelIndex: 0,
  time: 90,
  sceneTime: 0,
  worldTime: 0, // like sceneTime, but slowed with everyone else
  transition: 0,
  hitStop: 0,
  slowT: 0, // seconds of slow motion left
  shake: 0,
  lock: null, // {n, t, meter} while two blades are locked
  nextLock: 0,
  marks: [], // glowing cut lines
  frameAt: 0, // real time of the last frame, for judging presses
  pressLag: 0, // how long after that frame the press being handled came
  tickNo: 0, // ticks since this attempt began
  replaying: false, // watching a saved run: nothing it does may be remembered
  offer: null, // the run that cleared it, while it can still be watched
  banner: null, // the grade for the room just left
  bank: 0,
  deaths: 0,
  lastDeath: null,
  particles: [],
  jumpHeld: false,
  stickUp: false, // up is held on a touch stick: it aims, but does not jump
  jumpRequest: false,
  cameraX: 400,
  cameraY: 0,
  visualDelta: 0.016,
  highs: [],
  grades: [], // best letter for each room
};
try {
  game.highs = JSON.parse(localStorage.getItem('shadowduelthrowprogress') || '[]');
  game.grades = JSON.parse(localStorage.getItem('shadowduel_grades') || '[]');
  // The campaigns grew from a handful of rooms to thirty: marks past the first hundred start again.
  if (localStorage.getItem('shadowduel_rooms') !== '2') {
    game.highs.length = Math.min(game.highs.length, 100);
    game.grades.length = Math.min(game.grades.length, 100);
    localStorage.setItem('shadowduel_rooms', '2');
  }
} catch {
  /* storage blocked */
}
export const keys = new Set();
// The room and the player are replaced wholesale on every restart.
export let world = null,
  p = null;
export const setWorld = (next) => {
  world = next;
};
export const setPlayer = (next) => {
  p = next;
};

export const jumpKeys = () => keys.has('Space') || (keys.has('ArrowUp') && !game.stickUp);
// A guards for the two who fight with a sword or fists. The others have something of their own
// on A, and guard with E.
export const guardKey = () => (p.swordLost ? 'KeyA' : FIGHTERS[p.who].guard);
export const unseen = () => !!(p?.specials?.stealth?.active > 0);
// What others go by: the stealth box, the elf sneaking, who can still shoot, or tall grass.
export const hidden = () => unseen() || !!p?.sneaking || !!p?.covered;
// Bats hear him, and he knows his own tricks.
export const hiddenFrom = (n) => (n?.rival ? unseen() : hidden());
// approx. half the standard jump height
export const barrierUp = () => !!(p?.specials?.barrier?.active > 0);
