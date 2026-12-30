import * as G from './levels/format.js';
import { overlay, shell } from './hud.js';
import { DOCUMENTS, LAB, ROOMS } from './levels/index.js';
import { fresh } from './session.js';
import { game } from './state.js';

/* Grid-first in-browser editor with persistent localStorage and portable JSON.
 * The campaign and custom levels use exactly the same grid compiler. */
export const ShadowEditor = (() => {
  const STORE = 'shadowduel_custom_levels_v1';
  const panel = document.getElementById('editorPanel'),
    surface = document.getElementById('editorCanvas'),
    ctx = surface.getContext('2d');
  const nameInput = document.getElementById('editorName'),
    savedSelect = document.getElementById('editorSaved'),
    toolSelect = document.getElementById('editorTool'),
    status = document.getElementById('editorStatus');
  const tileKinds = { stone: '#', ice: 'i', oneway: '=', crumble: 'c', spring: 's', gate1: '1', gate2: '2' };
  const objectKinds = new Set([
    'dojo',
    'spawn',
    'exit',
    'goldmain',
    'key1',
    'key2',
    'gold',
    'dual',
    'doublejump',
    'shield',
    'stealth',
    'bow',
    'bowTarget',
    'chain',
    'teleport',
    'slow',
    'portal',
    'prisoner',
    'courier',
    'vaultKey',
    'mine',
    'ninja',
    'novice',
    'assassin',
    'samurai',
    'knight',
    'spearman',
    'berserker',
    'bulwark',
    'thrower',
    'sickle',
    'gunslinger',
    'psion',
    'heroShadow',
    'heroGunslinger',
    'heroSickle',
    'heroPsion',
    'heroElf',
    'heroBoxer',
    'heroDruid',
    'horse',
    'stag',
    'dragon',
    'unbroken',
    'jetninja',
    'archer',
    'dog',
    'bat',
    'eye',
    'blade',
    'saw',
    'rocket',
    'turret',
    'demon',
    'king',
    'cyclops',
    'moving',
  ]);
  const trackKinds = new Set(['eye', 'blade', 'saw', 'moving']);
  const uniqueKinds = new Set(['spawn', 'exit', 'goldmain', 'key1', 'key2', 'king', 'prisoner', 'courier', 'vaultKey']);
  const deep = (v) => JSON.parse(JSON.stringify(v)),
    clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  let saved = [],
    draft = null,
    history = [],
    active = false,
    sourceIndex = 0,
    testIndex = -1,
    drag = null,
    brush = 1;
  function blank() {
    return G.blank();
  }
  function migrate(old) {
    const t = G.parseTiles(G.blank(old.name || 'Old room'));
    for (const sh of old.terrain || []) {
      const c = clamp(Math.round(sh.x / 20), 1, 38),
        r = clamp(Math.round(sh.y / 20), 1, 50);
      const w = clamp(Math.ceil(sh.w / 20), 1, 38 - c),
        h = clamp(Math.ceil(sh.h / 20), 1, 51 - r);
      if (sh.kind === 'triangle') {
        for (let i = 0; i < w; i++) {
          const yy = clamp(
            r +
              (sh.orientation === 'bl' || sh.orientation === 'tr'
                ? h - 1 - Math.floor((i * h) / w)
                : Math.floor((i * h) / w)),
            1,
            50,
          );
          G.setCell(t, c + i, yy, sh.orientation === 'bl' || sh.orientation === 'tl' ? '/' : '\\');
          G.paintRect(t, c + i, yy + 1, 1, Math.max(0, r + h - yy - 1), '#');
        }
      } else
        G.paintRect(t, c, r, w, h, { stone: '#', ice: 'i', oneway: '=', crumble: 'c', spring: 's' }[sh.kind] || '#');
    }
    const o = (old.objects || []).map((p) => ({
      kind: p.kind,
      c: clamp(Math.floor(p.x / 20), 1, 38),
      r: clamp(Math.floor(p.y / 20), 1, 50),
      ...(trackKinds.has(p.kind)
        ? {
            toC: clamp(Math.floor((p.x + (p.dx || 100)) / 20), 1, 38),
            toR: clamp(Math.floor((p.y + (p.dy || 0)) / 20), 1, 50),
          }
        : {}),
    }));
    return { ...G.asDocument(old.name || 'Imported level', t, o), id: old.id || null };
  }
  function sanitize(raw) {
    if (!raw || typeof raw !== 'object') throw Error('Invalid level file');
    if (raw.version !== 2 || !Array.isArray(raw.tiles)) raw = migrate(raw);
    const rows = G.parseTiles(raw),
      obj = [];
    if ((raw.objects || []).length > 1000) throw Error('Too many objects');
    for (const p of raw.objects || []) {
      if (!objectKinds.has(p.kind) || !Number.isFinite(Number(p.c)) || !Number.isFinite(Number(p.r))) continue;
      const o = { kind: p.kind, c: clamp(Math.floor(Number(p.c)), 1, 38), r: clamp(Math.floor(Number(p.r)), 1, 50) };
      if (o.kind === 'dojo') o.rate = clamp(Number(p.rate) || 5, 1.8, 15);
      if (trackKinds.has(o.kind)) {
        o.toC = clamp(Math.floor(Number(p.toC) || o.c), 1, 38);
        o.toR = clamp(Math.floor(Number(p.toR) || o.r), 1, 50);
      }
      obj.push(o);
    }
    // Keep mission metadata when duplicating or importing a castle rescue room.
    // A newly placed prisoner also enables the escort rules in a custom room.
    const authoredKinds = new Set([
      'batHunt',
      'swordSwitch',
      'courier',
      'protect',
      'escort',
      'hunt',
      'relic',
      'escape',
      'boss',
      'keys',
      'bowTargets',
    ]);
    const original = raw.mission && authoredKinds.has(raw.mission.kind) ? raw.mission : null;
    const mission = original
      ? JSON.parse(JSON.stringify(original))
      : obj.some((o) => o.kind === 'prisoner') && !obj.some((o) => o.kind === 'goldmain')
        ? { kind: 'escort', label: 'RESCUE & ESCORT' }
        : { kind: 'keys' };
    return {
      ...G.asDocument(String(raw.name || 'Untitled Room').slice(0, 60), rows, obj),
      mission,
      initialTime: clamp(Number(raw.initialTime) || 150, 20, 600),
      startingWeapon: raw.startingWeapon,
      id: typeof raw.id === 'string' ? raw.id.slice(0, 60) : null,
    };
  }
  function notify(message, bad = false) {
    status.textContent = message;
    status.style.color = bad ? '#a12f40' : '#55505e';
  }
  function readStorage() {
    try {
      const v = JSON.parse(localStorage.getItem(STORE) || '[]');
      saved = Array.isArray(v) ? v.slice(0, 60).map(sanitize) : [];
    } catch (e) {
      saved = [];
      notify('Browser storage unavailable. Use Export JSON.', true);
    }
  }
  function writeStorage() {
    try {
      localStorage.setItem(STORE, JSON.stringify(saved));
      return true;
    } catch (e) {
      notify('Storage unavailable or full. Export JSON for backup.', true);
      return false;
    }
  }
  function refreshList() {
    savedSelect.replaceChildren(new Option('Saved levels…', ''));
    saved.forEach((s, i) => savedSelect.add(new Option(`${i + 1}. ${s.name}`, s.id)));
    ROOMS.length = LAB + 1;
    saved.forEach((s) => ROOMS.push({ ...G.compile(s), saved: true }));
  }
  function gridPoint(evt) {
    const b = surface.getBoundingClientRect();
    return {
      c: clamp(Math.floor((((evt.clientX - b.left) / b.width) * 800) / 20), 1, 38),
      r: clamp(Math.floor((((evt.clientY - b.top) / b.height) * 1067) / 20), 1, 50),
    };
  }
  function snapshot() {
    history.push(deep(draft));
    if (history.length > 60) history.shift();
  }
  function setGridCells(t, begin, end, ch) {
    const loC = Math.min(begin.c, end.c),
      hiC = Math.max(begin.c, end.c),
      loR = Math.min(begin.r, end.r),
      hiR = Math.max(begin.r, end.r);
    for (let r = loR; r <= hiR + brush - 1; r++)
      for (let c = loC; c <= hiC + brush - 1; c++) if (c > 0 && c < 39 && r > 0 && r < 51) G.setCell(t, c, r, ch);
  }
  function paintRamp(t, begin, end, curved = false) {
    const orientation = document.getElementById('editorSlope').value;
    const left = Math.min(begin.c, end.c),
      right = Math.max(begin.c, end.c),
      base = clamp(Math.max(begin.r, end.r), 2, 49);
    const risingRight = ['bl', 'tl'].includes(orientation);
    for (let c = left; c <= right; c++) {
      const u = right === left ? 0 : (c - left) / (right - left);
      const eased = curved ? u * u * (3 - 2 * u) : u;
      const step = Math.round((right - left) * eased);
      const top = clamp(base - (risingRight ? step : right - left - step), 2, 50);
      G.setCell(t, c, top, curved ? (risingRight ? '(' : ')') : risingRight ? '/' : '\\');

      G.paintRect(t, c, top + 1, 1, Math.max(0, 51 - top - 1), '#');
    }
  }
  function eraseRegion(t, start, end) {
    setGridCells(t, start, end, '.');
    draft.objects = draft.objects.filter(
      (o) =>
        o.c < Math.min(start.c, end.c) - 1 ||
        o.c > Math.max(start.c, end.c) + 1 ||
        o.r < Math.min(start.r, end.r) - 1 ||
        o.r > Math.max(start.r, end.r) + 1,
    );
  }
  function addObject(tool, p, end) {
    if (uniqueKinds.has(tool)) draft.objects = draft.objects.filter((o) => o.kind !== tool);
    const e = { kind: tool, c: p.c, r: p.r };
    if (tool === 'dojo') e.rate = clamp(Number(document.getElementById('editorDojoRate')?.value) || 5, 1.8, 15);
    if (trackKinds.has(tool)) Object.assign(e, { toC: end.c, toR: end.r });
    if (G.getCell(G.parseTiles(draft), e.c, e.r) !== '.') {
      notify('That cell is occupied by terrain; clear it first.', true);
      return;
    }
    draft.objects = draft.objects.filter((o) => !(o.c === e.c && o.r === e.r));
    draft.objects.push(e);
  }
  function apply(tool, start, end) {
    const t = G.parseTiles(draft);
    if (tool === 'erase') eraseRegion(t, start, end);
    else if (tileKinds[tool]) setGridCells(t, start, end, tileKinds[tool]);
    else if (tool === 'triangle' || tool === 'curve') paintRamp(t, start, end, tool === 'curve');
    else if (tool === 'vault1' || tool === 'vault2') {
      const stage = tool === 'vault1' ? 1 : 2,
        side = start.c < 20 ? 'left' : 'right';
      const p = G.makeVault(t, side, Math.max(4, Math.min(40, start.r - 4)), stage);
      draft.objects = draft.objects.filter((o) => o.kind !== (stage === 1 ? 'key2' : 'goldmain'));
      draft.objects.push({ kind: stage === 1 ? 'key2' : 'goldmain', c: p.c, r: p.r });
    } else if (objectKinds.has(tool)) addObject(tool, start, end);
    G.frame(t);
    draft.tiles = t.map((row) => row.join(''));
    // Erase objects colliding with freshly painted solid cells, except new vault content.
    draft.objects = draft.objects.filter((o) => !'#i/\\()12'.includes(G.getCell(t, o.c, o.r)));
    refreshWorld();
  }
  function drawOverlay() {
    if (!active) return;
    ctx.clearRect(0, 0, 800, 1067);
    ctx.save();
    for (let x = 0; x <= 800; x += 20) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 1067);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(40,42,52,.12)';
      ctx.stroke();
    }
    for (let y = 0; y <= 1067; y += 20) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(800, y);
      ctx.strokeStyle = 'rgba(40,42,52,.12)';
      ctx.stroke();
    }
    const o = draft?.objects || [];
    for (const obj of o) {
      if (!trackKinds.has(obj.kind)) continue;
      ctx.beginPath();
      ctx.moveTo(obj.c * 20 + 10, obj.r * 20 + 10);
      ctx.lineTo((obj.toC || obj.c) * 20 + 10, (obj.toR || obj.r) * 20 + 10);
      ctx.strokeStyle = 'rgba(120,33,63,.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (drag) {
      const { start, end, tool } = drag;
      const x = Math.min(start.c, end.c) * 20,
        y = Math.min(start.r, end.r) * 20;
      const w = (Math.abs(start.c - end.c) + 1) * 20,
        h = (Math.abs(start.r - end.r) + 1) * 20;
      ctx.strokeStyle = '#e39b2f';
      ctx.fillStyle = 'rgba(246,179,65,.22)';
      ctx.lineWidth = 2;
      if (trackKinds.has(tool)) {
        ctx.beginPath();
        ctx.moveTo(start.c * 20 + 10, start.r * 20 + 10);
        ctx.lineTo(end.c * 20 + 10, end.r * 20 + 10);
        ctx.stroke();
      } else if (tool === 'triangle') {
        ctx.beginPath();
        ctx.moveTo(start.c * 20 + 10, start.r * 20 + 10);
        ctx.lineTo(end.c * 20 + 10, end.r * 20 + 10);
        ctx.stroke();
      } else {
        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x, y, w, h);
      }
    }
    ctx.fillStyle = '#48404a';
    ctx.font = 'bold 12px ui-monospace,monospace';
    ctx.fillText('20PX TILE GRID · ' + toolSelect.value.toUpperCase(), 30, 40);
    ctx.restore();
  }
  function refreshWorld() {
    testIndex = LAB + 1 + saved.length;
    ROOMS[testIndex] = G.compile(draft);
    fresh(testIndex);
    game.state = 'editing';
    game.cameraX = 400;
    game.cameraY = 0;
    surface.hidden = false;
    panel.hidden = false;
    shell.classList.add('editing');
    drawOverlay();
  }
  function open(source = 'new') {
    if (active) return;
    if (!draft) draft = blank();
    sourceIndex = game.levelIndex;
    active = true;
    history = [];
    nameInput.value = draft.name;
    overlay.classList.add('hidden');
    refreshWorld();
    notify('Paint 20px cells. Drag hazards to define tracks; sealed vault tools create physical key doors.');
  }
  function leave() {
    active = false;
    panel.hidden = true;
    surface.hidden = true;
    shell.classList.remove('editing');
    fresh(Math.min(LAB, Math.max(0, sourceIndex)));
  }
  function newDraft() {
    draft = blank();
    nameInput.value = draft.name;
    history = [];
    refreshWorld();
    notify('New tile map. Use the vault tools to make sealed locked rooms.');
  }
  function undo() {
    if (history.length) {
      draft = history.pop();
      nameInput.value = draft.name;
      refreshWorld();
      notify('Undo successful.');
    }
  }
  function validate() {
    const result = G.validate(draft);
    notify(
      result.ok
        ? 'Grid check passed: key and gold chambers cannot be bypassed.'
        : result.errors.slice(0, 3).join(' | '),
      !result.ok,
    );
    return result;
  }
  function save() {
    if (!draft) return false;
    draft.name = (nameInput.value.trim() || 'Untitled Room').slice(0, 60);
    const copy = sanitize(draft);
    copy.id = copy.id || 'custom-' + Date.now() + '-' + Math.floor(Math.random() * 10000);
    const i = saved.findIndex((s) => s.id === copy.id);
    if (i >= 0) saved[i] = copy;
    else saved.push(copy);
    if (saved.length > 60) {
      saved.pop();
      notify('Storage limit: 60 levels.', true);
      return false;
    }
    draft = deep(copy);
    const ok = writeStorage();
    refreshList();
    savedSelect.value = draft.id;
    if (active) refreshWorld();
    const check = G.validate(draft);
    notify(
      ok
        ? check.ok
          ? 'Saved to localStorage; route valid.'
          : 'Saved draft; route warning: ' + check.errors[0]
        : 'Saved this session only; export JSON.',
      !ok || !check.ok,
    );
    return ok;
  }
  function load(id) {
    const item = saved.find((s) => s.id === id);
    if (!item) {
      notify('Choose a saved level first.', true);
      return;
    }
    draft = deep(item);
    history = [];
    nameInput.value = draft.name;
    active = true;
    refreshWorld();
    validate();
  }
  function remove() {
    const id = savedSelect.value;
    if (!id) {
      notify('Select a saved level.', true);
      return;
    }
    saved = saved.filter((s) => s.id !== id);
    writeStorage();
    refreshList();
    notify('Deleted saved level. Current draft kept.');
  }
  function test() {
    if (!active) return;
    draft.name = (nameInput.value.trim() || 'Untitled Room').slice(0, 60);
    const check = G.validate(draft);
    // Allow testing unfinished drafts as a sandbox. The CHECK ROUTE action
    // still reports any bypass/unreachable key before publishing a puzzle.
    testIndex = LAB + 1 + saved.length;
    ROOMS[testIndex] = G.compile(draft);
    if (!check.ok) ROOMS[testIndex].sandbox = true;
    active = false;
    surface.hidden = true;
    panel.hidden = true;
    shell.classList.remove('editing');
    fresh(testIndex);
    notify(
      check.ok
        ? 'Testing validated level. Click EDIT to return.'
        : 'Testing unfinished draft in sandbox mode. Fix: ' + check.errors[0],
      !check.ok,
    );
  }
  function copyCurrent() {
    const doc = DOCUMENTS[sourceIndex] || saved[sourceIndex - LAB - 1];
    if (!doc) {
      notify('This level cannot be copied.', true);
      return;
    }
    if (doc.tiles.length > G.ROWS || doc.tiles[0].length > G.COLS || doc.forms) {
      notify('This room is too big, or too round, for the tile editor. Rooms with square ground can be copied.', true);
      return;
    }
    draft = sanitize(doc);
    draft.id = null;
    draft.name += ' — remix';
    history = [];
    nameInput.value = draft.name;
    refreshWorld();
    notify('Copied the current grid. Edit and save under a new name.');
  }
  function exportJSON() {
    if (!draft) return;
    draft.name = (nameInput.value.trim() || 'Untitled Room').slice(0, 60);
    const blob = new Blob([JSON.stringify(sanitize(draft), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = url;
    a.download = (draft.name.replace(/[^a-z0-9_-]/gi, '_') || 'shadow_grid') + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 500);
    notify('Exported portable level JSON.');
  }
  async function importJSON(file) {
    try {
      if (!file || file.size > 300000) throw Error('Select JSON under 300 KB');
      draft = sanitize(JSON.parse(await file.text()));
      draft.id = null;
      history = [];
      nameInput.value = draft.name;
      if (!active) open();
      else refreshWorld();
      validate();
    } catch (e) {
      notify('Import failed: ' + e.message, true);
    }
  }
  surface.addEventListener('pointerdown', (e) => {
    if (!active || e.button > 0) return;
    e.preventDefault();
    try {
      surface.setPointerCapture(e.pointerId);
    } catch (_) {}
    const p = gridPoint(e);
    drag = { tool: toolSelect.value, start: p, end: p };
    drawOverlay();
  });
  surface.addEventListener('pointermove', (e) => {
    if (!drag) return;
    drag.end = gridPoint(e);
    drawOverlay();
  });
  surface.addEventListener('pointerup', (e) => {
    if (!drag) return;
    drag.end = gridPoint(e);
    const d = drag;
    drag = null;
    snapshot();
    apply(d.tool, d.start, d.end);
    notify(
      'Placed ' +
        d.tool +
        '. ' +
        (G.validate(draft).ok ? 'Route validation passed.' : 'Use CHECK ROUTE to find bypasses.'),
    );
  });
  surface.addEventListener('pointercancel', () => {
    drag = null;
    drawOverlay();
  });
  document.getElementById('openEditor').addEventListener('click', () => {
    if (active) return;
    if (game.levelIndex === testIndex && draft) open('current');
    else if (game.levelIndex > LAB && game.levelIndex <= LAB + saved.length) {
      draft = deep(saved[game.levelIndex - LAB - 1]);
      open('current');
    } else {
      draft = null;
      open();
    }
  });
  for (const [id, fn] of [
    ['editorNew', newDraft],
    ['editorCopy', copyCurrent],
    ['editorSave', save],
    ['editorLoad', () => load(savedSelect.value)],
    ['editorDelete', remove],
    ['editorUndo', undo],
    ['editorValidate', validate],
    ['editorPlay', test],
    ['editorExit', leave],
    ['editorExport', exportJSON],
  ]) {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', fn);
  }
  document.getElementById('editorImport').addEventListener('change', (e) => {
    importJSON(e.target.files?.[0]);
    e.target.value = '';
  });
  document.getElementById('editorGrid').addEventListener('change', (e) => {
    brush = Math.max(1, Math.floor((Number(e.target.value) || 20) / 20));
    drawOverlay();
  });
  toolSelect.addEventListener('change', drawOverlay);
  document.getElementById('editorSlope').addEventListener('change', drawOverlay);
  window.addEventListener('keydown', (e) => {
    if (!active) return;
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
      e.preventDefault();
      undo();
    }
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') {
      e.preventDefault();
      save();
    }
  });
  readStorage();
  refreshList();
  return {
    open,
    leave,
    newDraft,
    copyCurrent,
    save,
    load,
    remove,
    undo,
    compile: G.compile,
    sanitize,
    test,
    exportJSON,
    importJSON,
    validate,
    refreshWorld,
    get active() {
      return active;
    },
    get draft() {
      return draft;
    },
    get savedLevels() {
      return saved;
    },
    get testIndex() {
      return testIndex;
    },
    get editorCanvas() {
      return surface;
    },
  };
})();
