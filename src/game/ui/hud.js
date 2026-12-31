import { BORROWED, HANDS } from '../../characters/controls.js';
import { FIGHTERS } from '../../characters/index.js';
import { LAB, ROOMS } from '../../levels/index.js';
import { canvas } from '../core/canvas.js';
import { TUNING, resetTuning, updateTuning } from '../core/config.js';
import { has, inkOf } from '../core/fighters.js';
import { replay, shelf } from '../core/replays.js';
import {
  BOOKS,
  MAIN,
  bestOf,
  bookSize,
  bookStart,
  clock,
  inRun,
  ownBook,
  pace,
  roomNumber,
  run,
  timeLeft,
  whereIs,
  worldPace,
} from '../core/run.js';
import { screenOffer } from '../core/screen.js';
import { LIVES, livesNow, settings } from '../core/settings.js';
import { SPEEDRUN } from '../core/speedrun.js';
import { game, p, unseen, world } from '../core/state.js';
import { view } from '../core/view.js';
import { WORLD_RECORDS } from '../core/world-record.js';
import { gating } from '../fight/ranged.js';
import { scoreRoom } from '../fight/style.js';
import { meetsRival } from '../foes/rival.js';
import { depth, endlessBest, lightLeft, metres } from '../room/endless.js';
import { exitObjectiveStatus } from '../room/quest.js';
import { hasRope } from '../room/rope.js';
import { comboList, lightCombos } from './combo-list.js';

const el = (id) => document.getElementById(id);
export const shell = document.querySelector('.shell'),
  overlay = el('overlay'),
  levelInfo = el('levelInfo');
const SPECIALS = ['queue', 'dual', 'star'];
const number = (i) => String(i >= 0 && i < LAB ? roomNumber(i) : i + 1).padStart(2, '0');
const hearts = (n, of) => '♥'.repeat(n) + '♡'.repeat(Math.max(0, of - n));
const write = (node, text) => {
  if (node.textContent !== text) node.textContent = text;
}; // runs every frame: skip no-op DOM work

function roomLabel() {
  if (world.endless) return world.endless.light ? 'DARK MODE' : 'ENDLESS';
  if (world.sandbox) return 'TRAINING LAB';
  return game.levelIndex > LAB
    ? `CUSTOM · ${world.name}`
    : `${number(game.levelIndex)}${meetsRival(game.levelIndex) ? ' ★' : ''} · ${world.name}`;
}
function objectiveText() {
  const objective = exitObjectiveStatus(),
    e = world.escort;
  return [
    objective.label,
    !world.endless && `PORTAL ${objective.done ? 'OPEN' : 'OFF'}`,
    e && `GUIDE ♥ ${e.hp}/${e.maxHP}`,
    p.doubleJump && `AIR JUMP ${p.airJumpCharge}`,
    p.heldDog && 'SHAKE OFF THE DOG',
    p.vitality < 100 && `HEALTH ${Math.ceil(p.vitality)}%`,
  ]
    .filter(Boolean)
    .join('  ·  ');
}
function specialState(id) {
  const s = p.specials[id],
    { stealth, barrier } = p.specials,
    slots = p.specials.dual.active > 0 ? 2 : 1;
  if (id === 'queue') {
    const active =
        stealth.active > 0
          ? 'STEALTH'
          : barrier.active > 0
            ? 'SHIELD'
            : p.specials.slow.active > 0
              ? 'SLOW TIME'
              : null,
      next = s.pending[0];
    return {
      owned: !!(active || next),
      active: !!active,
      fill: active || next ? 100 : 0,
      value: active
        ? `${active} ${Math.max(stealth.active, barrier.active, p.specials.slow.active).toFixed(1)}s`
        : next
          ? `${next.toUpperCase()} ×${s.pending.length}`
          : 'EMPTY',
    };
  }
  if (id === 'dual')
    return {
      owned: s.owned,
      active: p.dualEquipped,
      fill: (s.active / s.duration) * 100,
      value: s.owned ? `${s.active.toFixed(1)}s` : '—',
    };
  return { owned: s.owned, active: false, fill: (p.swordsHeld / slots) * 100, value: `${p.swordsHeld}/${slots}` };
}

// What every key does for whoever is being played, on a page with room for it.
let listed = null;
function renderKeys() {
  const bow = p.rangedMode === 'bow' && !has('bow'),
    list =
      p.swordLost && !bow
        ? has('fists')
          ? FIGHTERS.boxer.controls
          : HANDS
        : has('fists')
          ? BORROWED
          : FIGHTERS[p.who].controls,
    extra = [
      ...(bow ? [['BOW: HOLD S', 'DRAW'], ['D', 'DROP BOW']] : []), // prettier-ignore
      ...(hasRope() && !list.some(([key]) => key.startsWith('W')) ? [['W', has('guns') ? 'LASSO' : 'ROPE']] : []),
      ...(gating() ? [['F', 'GATE']] : p.rangedMode === 'chain' ? [['F', 'CHAIN']] : []),
      ...(p.specials.queue.pending.length
        ? [[has('guns') ? 'F' : 'Q', p.specials.queue.pending[0].toUpperCase()]]
        : []),
    ],
    html = [...list, ...extra, ['T', 'RESTART'], ['P', 'PAUSE']]
      .map(([key, does]) => `<span><kbd>${key}</kbd>${does}</span>`)
      .join('');
  if (html === listed) return;
  el('keysNow').innerHTML = `<b style="color:${inkOf(p.who)}">${FIGHTERS[p.who].name}</b>` + html;
  el('combosNow').innerHTML = comboList();
  listed = html;
}
export function renderHUD() {
  if (!view.phone) {
    const told = `NEXT KEYS: ${settings.nextKeys ? 'ON' : 'OFF'}`;
    if (el('nextKeys').textContent !== told) {
      el('nextKeys').textContent = told;
      el('nextKeys').setAttribute('aria-pressed', settings.nextKeys);
    }
    renderKeys();
    lightCombos(el('combosNow'));
  }
  const offered = !!game.offer && !game.replaying && game.state === 'playing' && game.offer.t < 9.5;
  if (el('replayOffer').hidden === offered) el('replayOffer').hidden = !offered;
  write(levelInfo, roomLabel() + ' ▾');
  write(
    el('speedrunInfo'),
    SPEEDRUN.enabled ? `${game.sceneTime.toFixed(1)}s / ${SPEEDRUN.best?.toFixed(1) ?? '—'}s` : '',
  );
  write(el('timerInfo'), world.sandbox || world.endless ? '∞' : `ROOM ${Math.max(0, Math.ceil(game.time))}s`);
  renderRun();
  renderReplay();
  write(el('goldInfo'), '● ' + game.bank);
  write(el('livesInfo'), game.maxLives > 1 || game.lives > 1 ? hearts(game.lives, game.maxLives) : '');
  write(el('deathInfo'), '× ' + game.deaths);
  write(el('ownLabel'), p.swordLost ? 'GUARD' : FIGHTERS[p.who].words.A);
  write(el('tip'), world.sandbox || (game.replaying && view.phone) ? '' : world.tip);
  if (view.phone) el('tip').classList.toggle('stale', game.sceneTime > 7 || !!game.banner?.score);
  write(el('inventory'), world.sandbox ? 'SPAWN ANYTHING FROM THE PANEL BELOW' : objectiveText());
  el('trainingPanel').hidden = !world.sandbox;
  for (const id of SPECIALS) {
    const slot = document.querySelector(`[data-special="${id}"]`),
      s = specialState(id);
    slot.classList.toggle('owned', s.owned);
    slot.classList.toggle('active', s.active);
    slot.classList.toggle('locked', id !== 'queue' && unseen());
    slot.style.setProperty('--fill', Math.round(s.fill) + '%');
    write(slot.querySelector('.specialValue'), s.value);
  }
  write(el('starLabel'), p.swordLost && p.rangedMode !== 'bow' ? 'KICK' : FIGHTERS[p.who].words.D);
  write(el('dualLabel'), FIGHTERS[p.who].words.E);
  document.querySelector('[data-action="rope"]').hidden = !hasRope();
  write(el('fighterButton'), FIGHTERS[p.who].name + ' ▾');
}

const TITLES = {
  runLeft: 'TIME LEFT',
  runBest: 'TO BEAT YOUR BEST',
  runWorld: 'TO BEAT THE WORLD',
  runStyle: 'STYLE',
};
// Muns, style, speed and bodies: everything so far, with this room's on top.
function renderTally() {
  const here = world.sandbox || game.replaying ? null : scoreRoom(world.style.points),
    { tally } = run;
  el('tally').hidden = false;
  for (const [id, key] of [
    ['tallyMuns', 'muns'],
    ['tallyStyle', 'style'],
    ['tallySpeed', 'speed'],
    ['tallyBodies', 'bodies'],
  ])
    write(
      el(id),
      (tally[key] + (here && key !== 'speed' && !(game.transition > 0) ? here[key] : 0)).toLocaleString('en'),
    );
}
// The strip above the board: time left, and the race against your best and the world.
function renderRun() {
  const show = (id, value, note, mood = '', title = TITLES[id]) => {
    const cell = el(id);
    write(cell.querySelector('span'), title);
    write(cell.querySelector('b'), value);
    write(cell.querySelector('small'), note);
    if (cell.dataset.mood !== mood) cell.dataset.mood = mood;
  };
  if (world.endless) {
    const e = world.endless,
      best = endlessBest(),
      far = metres(e.far),
      gap = metres(e.along - e.front),
      points = world.style.points;
    show('runLeft', `${far} m`, `depth ${depth() + 1}`, '', 'DISTANCE');
    if (e.light && !p.dead) {
      const lit = Math.round(lightLeft() * 100);
      show('runWorld', `${lit}%`, `dark ${gap} m behind`, lit < 20 || gap < 12 ? 'bad' : '', 'YOUR LIGHT');
    } else show('runWorld', p.dead ? 'CAUGHT' : `${gap} m`, 'behind you', gap < 12 ? 'bad' : '', 'THE DARK');
    show(
      'runBest',
      `${Math.max(far, best.metres)} m`,
      e.record || far > best.metres ? 'a new best' : best.metres ? `${best.metres - far} m to go` : 'no best yet',
      e.record || far > best.metres ? 'good' : '',
      'YOUR BEST',
    );
    show('runStyle', points.toLocaleString('en'), best.style ? `best ${best.style.toLocaleString('en')}` : 'this try');
    el('tally').hidden = true;
    return;
  }
  renderTally();
  const best = bestOf(),
    range = BOOKS[run.book].who
      ? `all ${bookSize(run.book)} rooms`
      : `rooms ${bookStart(run.book) + 1}–${bookStart(run.book + 1)}`;
  if (!inRun() && !(game.transition > 0 && !run.over)) {
    const where = run.over ? 'pause for a new run' : `run waits in room ${number(run.room)}`;
    show('runLeft', 'PRACTICE', where);
    show('runBest', best ? clock(best.total) : '—', best ? 'your best run' : 'no finished run yet');
    show(
      'runWorld',
      clock(worldPace().total),
      WORLD_RECORDS[run.book] ? `held by ${WORLD_RECORDS[run.book].name}` : 'par until someone sets one',
    );
    return;
  }
  const left = timeLeft();
  show('runLeft', clock(left), `for ${range}`, left < 180 ? 'bad' : '');
  const race = (id, target, noun) => {
    const { left, delta } = pace(target),
      gap = Math.round(Math.abs(delta)),
      ahead = delta <= 0;
    if (left <= 0) return show(id, `+${clock(-left)}`, `past ${noun}`, 'bad');
    show(
      id,
      `${clock(left)} left`,
      gap ? `${gap}s ${ahead ? 'ahead of' : 'behind'} ${noun}` : `level with ${noun}`,
      ahead ? 'good' : 'bad',
    );
  };
  if (best) race('runBest', best, 'your best');
  else show('runBest', 'none yet', 'finish a run to set one');
  race('runWorld', worldPace(), WORLD_RECORDS[run.book] ? 'the record' : 'par');
}

const button = (action, label) => `<button data-go="${action}">${label}</button>`;
const escapeHTML = (s) => String(s).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
// Easy, medium, hard: how many lives a room starts with.
const livesRow = () =>
  '<div class="hard" role="group" aria-label="Lives in each room">' +
  Object.entries(LIVES)
    .map(
      ([id, lives]) =>
        `<button data-hard="${id}" aria-pressed="${settings.difficulty === id}">${id.toUpperCase()}<small>${hearts(lives, lives)}</small></button>`,
    )
    .join('') +
  '</div>' +
  (world && !world.endless && !world.sandbox && livesNow() !== game.maxLives
    ? '<div class="overlay-note">From the next try.</div>'
    : '');
function levelGrid() {
  const cell = (i, label, title) =>
    `<button data-level="${i}" title="${escapeHTML(title)}" class="${i === game.levelIndex ? 'selected' : ''}">` +
    `${escapeHTML(label)}${meetsRival(i) ? '<i class="nemesis">★</i>' : ''}` +
    `</button>`;
  const grid = (cells) => `<div class="level-grid">${cells.join('')}</div>`;
  const custom = ROOMS.slice(LAB + 1).filter((room) => room.saved);
  let books = '';
  for (let book = 0; book < BOOKS.length; book++) {
    if (!settings.allRooms && BOOKS[book].who !== game.who) continue;
    const { from, who } = BOOKS[book],
      best = bestOf(book);
    books +=
      `<div class="overlay-note">${who ? `THE ${FIGHTERS[who].name}` : `FOR ANYONE · BOOK ${book + 1}`}${best ? ` · best ${clock(best.total)}` : ''}</div>` +
      grid(
        ROOMS.slice(from, bookStart(book + 1)).map((room, i) =>
          cell(
            from + i,
            number(from + i) + (game.highs[from + i] ? ` ${game.grades[from + i] || '✓'}` : ''),
            room.name + (meetsRival(from + i) ? ' · your nemesis is here' : ''),
          ),
        ),
      );
  }
  return (
    '<div class="overlay-title">LEVELS</div><div class="overlay-note"><i class="nemesis">★</i> you are waiting for you</div>' +
    livesRow() +
    `<div class="scroller">${books}` +
    (custom.length
      ? '<div class="overlay-note">MY LEVELS</div>' +
        grid(custom.map((room, i) => cell(LAB + 1 + i, room.name.slice(0, 14), room.name)))
      : '') +
    '</div>' +
    button('all', `EVERY ROOM IN THE GAME: ${settings.allRooms ? 'SHOWN' : 'HIDDEN'}`) +
    button('resume', 'BACK')
  );
}
// Saved runs, newest first.
function runList() {
  const row = (q) => {
    const how =
      q.outcome === 'clear' ? `cleared ${q.grade || ''}` : q.outcome === 'death' ? `died · ${q.reason}` : 'left early';
    const does = (what, label, title) =>
      `<button data-run="${q.id}" data-does="${what}" title="${title}" aria-label="${title}">${label}</button>`;
    return (
      `<div class="run-row"><span><b>${q.level >= 0 ? number(q.level) + ' ' : ''}${escapeHTML(q.name)}</b>` +
      `<small>${clock(q.ticks / 120)} · ${escapeHTML(how)}${q.metres ? ` · ${q.metres} m` : ''} · ${ago(q.date)}</small></span>` +
      does('watch', '▶', 'Watch this run') +
      does('race', 'RACE', 'Race the ghost of this run') +
      does('keep', q.keep ? '★' : '☆', q.keep ? 'Stop keeping this run' : 'Keep this run for good') +
      does('forget', '×', 'Delete this run') +
      '</div>'
    );
  };
  return (
    '<div class="overlay-title">SAVED RUNS</div>' +
    `<div class="overlay-note">The last 40, your best of every room, and any you star.</div>` +
    `<div class="scroller">${shelf.map(row).join('') || '<div class="overlay-note">Play a room and it will appear here.</div>'}</div>` +
    button('resume', 'BACK')
  );
}
const ago = (date) => {
  const m = Math.floor((Date.now() - date) / 60000);
  return m < 1
    ? 'just now'
    : m < 60
      ? `${m} min ago`
      : m < 1440
        ? `${Math.floor(m / 60)} h ago`
        : `${Math.floor(m / 1440)} d ago`;
};
function renderReplay() {
  const bar = el('replayBar'),
    { run: seen } = replay;
  if (bar.hidden !== !seen) {
    bar.hidden = !seen;
    document.querySelector('.run').hidden = !!seen; // one takes the other's place
  }
  if (!seen) return;
  write(
    el('replayInfo'),
    `REPLAY · ${seen.name} · ${clock(Math.min(game.tickNo, seen.ticks) / 120)} / ${clock(seen.ticks / 120)}` +
      (replay.drifted ? ' · the game has changed since: follow the grey ghost' : ''),
  );
  el('replayProgress').value = Math.min(1, game.tickNo / seen.ticks);
  write(bar.querySelector('[data-replay="pause"]'), replay.paused ? '▶' : '❚❚');
  write(bar.querySelector('[data-replay="speed"]'), `${replay.speed}×`);
}
function runResult() {
  const before = run.previous,
    gap = before && clock(Math.abs(before.total - run.elapsed)),
    target = worldPace().total;
  return [
    `Time ${clock(run.elapsed)}` +
      (!before
        ? ', your first best'
        : run.elapsed < before.total
          ? `, a new best by ${gap}`
          : `, ${gap} off your best`),
    `Style ${run.style.toLocaleString('en')}` + (before && run.style > before.style ? ', a new best' : ''),
    `${run.elapsed < target ? 'Faster' : 'Slower'} than ${WORLD_RECORDS[run.book] ? 'the world record' : 'par'} by ${clock(Math.abs(target - run.elapsed))}`,
  ].join('<br>');
}
const OVERLAYS = {
  pause: () =>
    '<div class="overlay-title">PAUSED</div>' +
    livesRow() +
    (view.phone
      ? [
          ['comboBox', 'COMBO BOX', 120, 520, 10, TUNING.comboBox * 2, ' ms'],
          ['comboSpeed', 'COMBO SPEED', 60, 160, 5, TUNING.comboSpeed, '%'],
        ]
          .map(
            ([key, name, min, max, by, now, unit]) =>
              `<label class="comboTune">${name} <input type="range" data-tune="${key}" min="${min}" max="${max}" step="${by}" value="${now}"><output>${now}${unit}</output></label>`,
          )
          .join('')
      : '') +
    button('resume', 'RESUME') +
    button('levels', 'LEVELS') +
    button('fighters', `PLAY AS: ${FIGHTERS[p?.who || game.who].name}`) +
    button('keys', `NEXT KEYS ON THE COMBO BAR: ${settings.nextKeys ? 'ON' : 'OFF'}`) +
    (view.phone ? button('stick', `STICK UP JUMPS: ${settings.stickJumps ? 'ON' : 'OFF'}`) : '') +
    ({ fill: button('fill', 'FULL SCREEN'), leave: button('fill', 'LEAVE FULL SCREEN') }[screenOffer()] || '') +
    button('restart', 'RESTART ROOM') +
    button('new-run', 'NEW RUN') +
    button('last-run', '▶ WATCH LAST RUN') +
    button('runs', 'SAVED RUNS') +
    button('endless', 'ENDLESS') +
    button('night', 'DARK MODE') +
    (view.phone ? button('lab', 'TRAINING LAB') + button('help', 'HOW TO PLAY') : '') +
    (screenOffer() === 'home'
      ? '<div class="overlay-note">Full screen on iPhone: tap Share, then Add to Home Screen.</div>'
      : ''),
  timeUp: () =>
    '<div class="overlay-title">TIME UP</div>' +
    `<div class="overlay-note">${run.splits.length} of ${bookSize(run.book)} rooms · ${run.style.toLocaleString('en')} style</div>` +
    button('new-run', 'NEW RUN') +
    button('levels', 'PRACTISE A ROOM'),
  victory: () =>
    `<div class="overlay-title">${game.levelIndex < MAIN ? `ROOM ${game.levelIndex + 1} · THE END` : `THE ${FIGHTERS[p.who].name}'S CAMPAIGN, DONE`}</div>` +
    (run.over && run.splits.length === bookSize(run.book) ? `<div class="overlay-note">${runResult()}</div>` : '') +
    (shelf[0]?.level === game.levelIndex ? button('last-run', '▶ WATCH THAT ROOM') : '') +
    (game.levelIndex < MAIN
      ? button('own', `THE ${FIGHTERS[p.who].name}'S OWN CAMPAIGN`)
      : settings.allRooms
        ? button('main', 'THE HUNDRED ROOMS')
        : '') +
    button('fighters', 'PLAY AS SOMEONE ELSE') +
    button('new-run', 'AGAIN') +
    button('levels', 'LEVELS'),
  customVictory: () =>
    '<div class="overlay-title">COMPLETE</div>' + button('editor', 'EDIT') + button('levels', 'LEVELS'),
  levels: levelGrid,
  runs: runList,
  // The same list the desktop page keeps in a drawer.
  help: () =>
    '<div class="overlay-title">HOW TO PLAY</div>' +
    '<div class="overlay-note">Buttons carry their letters, and ↑ ↓ ← → are the stick. DASH is the double tap. Roll a thumb across A and S, A and D, or S and D, to press both.</div>' +
    `<div class="scroller help"><div class="combos">${comboList()}</div><dl class="keys">${document.querySelector('.drawers .keys').innerHTML}</dl></div>` +
    button('resume', 'BACK'),
  fighters() {
    const card = ([id, f]) => {
      const book = ownBook(id);
      return (
        `<div class="fighter${id === p.who ? ' selected' : ''}"><div><b>${f.name}</b><small>${f.about}</small></div>` +
        `<button data-fighter="${id}" data-book="${book}">ROOM ${roomNumber(whereIs(book))} OF ${bookSize(book)}</button>` +
        (settings.allRooms ? `<button data-fighter="${id}" data-book="0">THE HUNDRED ROOMS</button>` : '') +
        '</div>'
      );
    };
    return (
      '<div class="overlay-title">PLAY AS</div>' +
      '<div class="overlay-note">Thirty rooms each, made for one fighter. The others will be in them, and none of them are friends.</div>' +
      livesRow() +
      `<div class="scroller"><div class="fighters">${Object.entries(FIGHTERS).map(card).join('')}</div></div>` +
      button('resume', 'BACK')
    );
  },
  replayOver: () =>
    '<div class="overlay-title">END OF REPLAY</div>' +
    button('replay-again', 'WATCH AGAIN') +
    button('replay-race', 'RACE THIS GHOST') +
    button('runs', 'SAVED RUNS') +
    button('replay-close', 'CARRY ON'),
};
export function showOverlay(type) {
  el('overlayContent').innerHTML = OVERLAYS[type]();
  overlay.dataset.shows = type;
  overlay.classList.remove('hidden');
  if (type === 'levels') overlay.querySelector('.selected')?.scrollIntoView({ block: 'center' });
}
export function closeOverlay() {
  overlay.classList.add('hidden');
  canvas.focus({ preventScroll: true });
}

function syncTuningControls() {
  for (const slider of document.querySelectorAll('[data-tune]')) {
    const key = slider.dataset.tune;
    slider.value = String(TUNING[key] * (key === 'comboBox' ? 2 : 1));
    slider.closest('label').querySelector('output').value =
      Math.round(+slider.value) + (['swingRest', 'comboBox'].includes(key) ? ' ms' : '%');
  }
}
document.addEventListener('input', ({ target: slider }) => {
  if (!slider.dataset.tune) return;
  updateTuning(slider.dataset.tune, slider.dataset.tune === 'comboBox' ? slider.value / 2 : slider.value);
  syncTuningControls();
});
el('resetTuning').addEventListener('click', () => {
  resetTuning();
  syncTuningControls();
});
syncTuningControls();
