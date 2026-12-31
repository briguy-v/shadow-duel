import { CALLS, LABELS, STRINGS } from '../../characters/boxer/hands.js';
import { game, p } from '../core/state.js';
import { kitOf, kitPath } from '../fight/kits.js';
import { majorOf } from '../fight/majors.js';
import { COMBOS } from '../fight/rhythm.js';

// Every string with a name, for whoever is being played, in the words of the page under the board.
const KEYS = {
  ...{ S: ['S', 's'], D: ['D', 'd'], A: ['A', 'a'], E: ['A', 'a'], P: ['↓A', 'a'], C: ['S+D', 'c'], T: ['A+S+D', 'c'] },
  ...{ u: ['↑S', 's'], l: ['↓S', 's'] },
};
const FEET = { k: ['↑D', 'd'], w: ['↓D', 'd'] },
  KIT = { w: ['↑D', 'd'], x: ['↓D', 'd'] };
const key = ([text, tone]) => `<kbd class="k-${tone}">${text}</kbd>`;
const row = ([keys, name, ends, path, major]) =>
  `<li data-path="${path}"${major ? ' class="major"' : ''}>${keys}<span>${name}</span><small>${ends}</small></li>`;
// Shortest first, and alphabetically by keys within a length.
const sorted = (paths) => paths.sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
const spell = (path, special) => [...path].map((q) => key(special[q] || KEYS[q])).join('');
function rhythm() {
  // A short gap or a long one between cuts: that is the whole of it.
  return COMBOS.map(({ name, beats }) => [
    key(KEYS.S) + [...beats].map((b) => (b === 'L' ? '<i>wait</i>' : '') + key(KEYS.S)).join(''),
    name,
    'IN TIME',
    `~${beats}`,
  ]);
}
export function comboList() {
  const bare = p.swordLost,
    kit = bare ? STRINGS : kitOf(),
    rows = !bare && ['shadow', 'psion', 'boxer'].includes(p.who) ? rhythm() : [];
  for (const path of sorted(Object.keys(kit || {}))) {
    const call = bare ? CALLS[path] : kit[path].call;
    if (!call) continue;
    const jump = bare && path[0] === 'a';
    rows.push([
      (jump ? '<i>jump</i>' : '') + spell(jump ? path.slice(1) : path, bare ? FEET : KIT),
      call[0],
      (bare ? LABELS[STRINGS[path]] : kit[path].label) || '',
      path,
      !!majorOf(bare ? STRINGS[path] : kit[path].does),
    ]);
  }
  // The great ones first: they are the point of all the others.
  rows.sort((a, b) => !!b[4] - !!a[4]);
  return `<h2>ALL ${rows.length} COMBOS</h2><ul>${rows.map(row).join('')}</ul>`;
}

// As he goes, whatever is still open to him stays lit and the rest goes quiet.
let lit = null;
export function lightCombos(list) {
  const beat = !p.swordLost && p.beat?.state === 'live' && p.beat.path ? `~${p.beat.path}` : '',
    path = p.swordLost ? (game.sceneTime < p.handUntil && p.handPath) || '' : kitPath(),
    now = `${beat}|${path}|${list.childElementCount}`;
  if (now === lit) return;
  lit = now;
  list.classList.toggle('going', !!(beat || path));
  for (const row of list.querySelectorAll('li')) {
    const q = row.dataset.path;
    row.classList.toggle('on', (!!beat && q.startsWith(beat)) || (!!path && q.startsWith(path)));
  }
}
