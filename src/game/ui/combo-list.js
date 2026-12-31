import { CALLS, LABELS, STRINGS } from '../../characters/boxer/hands.js';
import { has } from '../core/fighters.js';
import { game, p } from '../core/state.js';
import { kitOf, kitPath } from '../fight/kits.js';
import { majorOf } from '../fight/majors.js';
import { UNWAITED } from '../fight/rhythm.js';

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
const spell = (path, special) =>
  [...path]
    .map((q) => (UNWAITED[q] ? '<i>wait</i>' : '') + key(special[UNWAITED[q] || q] || KEYS[UNWAITED[q] || q]))
    .join('');
export function comboList() {
  const bare = p.swordLost,
    kit = bare ? STRINGS : kitOf(),
    rows = [];
  // Without his weapon he has no combos, unless hands were his weapon.
  if (bare && !has('fists')) return '<h2>NO WEAPON, NO COMBOS · PICK IT UP AGAIN</h2>';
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
  const path = p.swordLost ? (game.sceneTime < p.handUntil && p.handPath) || '' : kitPath(),
    now = `${path}|${list.childElementCount}`;
  if (now === lit) return;
  lit = now;
  list.classList.toggle('going', !!path);
  for (const row of list.querySelectorAll('li')) {
    const q = row.dataset.path;
    row.classList.toggle('on', !!path && q.startsWith(path));
  }
}
