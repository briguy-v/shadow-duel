// The run: one book of twenty rooms against one clock, and how that compares with your
// best and with the world. Deaths and retries cost time; pausing does not.
import { FIGHTERS } from './fighters.js';
import { showOverlay } from './hud.js';
import { CAMPAIGNS } from './levels/campaigns.js';
import { LAB, ROOMS } from './levels/index.js';
import { game, p, world } from './state.js';
import { WORLD_RECORDS } from './world-record.js';

export const RUN_LIMIT = 55 * 60; // for twenty rooms; shorter books get their share
export const MAIN = 100; // the last room of the story
// Where each book starts. Five of twenty rooms for anyone, then a campaign for each fighter.
export const BOOKS = [{ from: 0 }, { from: 20 }, { from: 40 }, { from: 60 }, { from: 80 }];
let next = MAIN;
for (const [who, rooms] of Object.entries(CAMPAIGNS)) {
  BOOKS.push({ from: next, who });
  next += rooms.length;
}
export const ownBook = (who) => BOOKS.findIndex((book) => book.who === who);
// A room's number, counted from the start of the campaign it belongs to.
export const roomNumber = (level) => level + 1 - (BOOKS[bookOf(level)].who ? bookStart(bookOf(level)) : 0);
export const bookStart = (book) => BOOKS[book]?.from ?? LAB;
export const bookSize = (book) => bookStart(book + 1) - bookStart(book);
export const bookOf = (level) =>
  Math.max(
    0,
    BOOKS.findLastIndex(({ from }) => level >= from),
  );
const SAVE = 'shadowduel_run_v1',
  BEST = 'shadowduel_best_run_v1';
const PAR = 0.3; // par for a room, as a share of its own time limit

const load = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || null;
  } catch {
    return null;
  }
};
const store = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage blocked: the run still works, it just is not remembered */
  }
};
// splits[i] is the run clock when the book's room i was cleared.
const blank = (book = 0) => ({
  book,
  room: bookStart(book),
  elapsed: 0,
  splits: [],
  style: 0,
  bonus: 0,
  tally: { muns: 0, style: 0, speed: 0, bodies: 0 },
  over: false,
  who: null,
  mixed: false,
});
const valid = (r) =>
  Number.isFinite(r?.elapsed) && Array.isArray(r.splits) && r.splits.length === r.room - bookStart(r.book || 0);
// Each campaign keeps its own place; the rooms for anyone share one between them.
const placeOf = (book) => (BOOKS[book]?.who ? `${SAVE}_${BOOKS[book].who}` : SAVE);
const left = (book) => {
  const saved = load(placeOf(book));
  return valid(saved) && !saved.over && saved.room < LAB && !!BOOKS[saved.book]?.who === !!BOOKS[book].who
    ? { ...blank(), ...saved, tally: { ...blank().tally, ...saved.tally } }
    : blank(book);
};
// Everyone starts in rooms of his own.
export const run = left(ownBook(FIGHTERS[game.who] ? game.who : 'shadow'));
export const whereIs = (book) => (run.book === book ? run : left(book)).room;
export const pickUp = (book) => run.book !== book && Object.assign(run, left(book));
// One best per book. The first version of the game had a single book and a single best.
const kept = load(BEST),
  bests = Array.isArray(kept) ? kept : kept ? [kept] : [];
// The ninja's, and anyone's in his own book, are in that list. The others have one each for the main books.
const theirs = {};
const listOf = (book) => {
  const { who } = game;
  if (BOOKS[book]?.who || who === 'shadow') return bests;
  return (theirs[who] ??= load(`${BEST}_${who}`) || []);
};
export const bestOf = (book = run.book) => {
  const best = listOf(book)[book];
  return best?.splits?.length === bookSize(book) ? best : null;
};
let unsaved = 0;

export const inRun = () =>
  !run.over && !game.replaying && !world.sandbox && game.levelIndex < LAB && game.levelIndex === run.room;
export const timeLeft = () => Math.max(0, (RUN_LIMIT * bookSize(run.book)) / 20 + run.bonus - run.elapsed);
export function newRun(book = 0) {
  Object.assign(run, blank(book));
  store(placeOf(run.book), run);
}
// Until the first room is behind you, starting it again starts the clock again.
// Walking out of one book and into the next starts the next one's clock.
export function enterRoom() {
  if (game.replaying) return;
  const book = bookOf(game.levelIndex),
    first = game.levelIndex >= 0 && game.levelIndex < LAB && game.levelIndex === bookStart(book);
  if (first && game.levelIndex === run.room && (!run.over || run.book !== book)) newRun(book);
  store(placeOf(run.book), run);
}
export function tickRun(dt) {
  if (!inRun()) return;
  run.elapsed += dt;
  if ((unsaved += dt) > 5) {
    unsaved = 0;
    store(placeOf(run.book), run);
  }
  if (timeLeft() > 0) return;
  run.over = true;
  store(placeOf(run.book), run);
  game.state = 'over';
  showOverlay('timeUp');
}
// Returns a line for the banner when that was the last room of the book.
export function clearRoom(score) {
  // Any room of the game adds to the tally, in the run or for practice.
  if (!game.replaying && !world.sandbox && !world.endless && game.levelIndex < LAB)
    for (const key in run.tally) run.tally[key] += score[key];
  if (!inRun()) return '';
  run.splits.push(run.elapsed);
  run.style += score.style;
  // A run is one fighter's, or it is nobody's best.
  run.who ??= p.who;
  if (run.who !== p.who) run.mixed = true;
  run.room++;
  let news = '';
  if (run.splits.length >= bookSize(run.book)) {
    const before = bestOf();
    run.over = true;
    run.previous = before && { total: before.total, style: before.style };
    const faster = !run.mixed && (!before || run.elapsed < before.total),
      list = listOf(run.book);
    if (faster) list[run.book] = { total: run.elapsed, splits: [...run.splits], style: run.style };
    if (!run.mixed) {
      list[run.book].style = Math.max(run.style, before?.style || 0);
      store(list === bests ? BEST : `${BEST}_${game.who}`, list);
    }
    news = `${BOOKS[run.book].who ? 'CAMPAIGN' : `BOOK ${run.book + 1}`} IN ${clock(run.elapsed)}${faster ? ' · A NEW BEST' : ''}`;
  }
  store(placeOf(run.book), run);
  return news;
}
export function addTime(seconds) {
  if (inRun()) run.bonus += seconds;
}

// ---------------------------------------------------------------- pace
const par = (book) => {
  let total = 0;
  const splits = ROOMS.slice(bookStart(book), bookStart(book + 1)).map((room) => (total += room.initialTime * PAR));
  return { total, splits };
};
const parTimes = [];
export const worldPace = (book = run.book) => WORLD_RECORDS[book] || (parTimes[book] ??= par(book));
// Seconds ahead (negative) or behind a target. Time in this room only starts to
// count against you once you have used more than the target did.
export function pace(target) {
  const i = run.splits.length,
    before = i ? target.splits[i - 1] : 0,
    mine = i ? run.splits[i - 1] : 0,
    here = run.elapsed - mine,
    theirs = (target.splits[i] ?? target.total) - before;
  return { left: target.total - run.elapsed, delta: mine - before + Math.max(0, here - theirs) };
}
export function clock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
