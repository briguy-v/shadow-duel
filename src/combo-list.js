import { CALLS, LABELS, STRINGS } from './karate.js';
import { KITS } from './kits.js';
import { COMBOS } from './rhythm.js';
import { p } from './state.js';

// Every string with a name, for whoever is being played, in the words of the page under the board.
const KEYS = {
  ...{ S: ['S', 's'], D: ['D', 'd'], A: ['A', 'a'], E: ['A', 'a'], P: ['↓A', 'a'], C: ['S+D', 'c'], T: ['A+S+D', 'c'] },
  ...{ u: ['↑S', 's'], l: ['↓S', 's'] },
};
const FEET = { k: ['↑D', 'd'], w: ['↓D', 'd'] },
  KIT = { w: ['↑D', 'd'], x: ['↓D', 'd'] };
const key = ([text, tone]) => `<kbd class="k-${tone}">${text}</kbd>`;
const row = ([keys, name, ends]) => `<li>${keys}<span>${name}</span><small>${ends}</small></li>`;
// Shortest first, and alphabetically by keys within a length.
const sorted = (paths) => paths.sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
const spell = (path, special) => [...path].map((q) => key(special[q] || KEYS[q])).join('');
function rhythm() {
  // A short gap or a long one between cuts: that is the whole of it.
  return COMBOS.map(({ name, beats }) => [
    key(KEYS.S) + [...beats].map((b) => (b === 'L' ? '<i>wait</i>' : '') + key(KEYS.S)).join(''),
    name,
    'IN TIME',
  ]);
}
export function comboList() {
  const bare = p.swordLost,
    kit = bare ? STRINGS : KITS[p.who],
    rows = !bare && ['shadow', 'psion', 'boxer'].includes(p.who) ? rhythm() : [];
  for (const path of sorted(Object.keys(kit || {}))) {
    const call = bare ? CALLS[path] : kit[path].call;
    if (!call) continue;
    const jump = bare && path[0] === 'a';
    rows.push([
      (jump ? '<i>jump</i>' : '') + spell(jump ? path.slice(1) : path, bare ? FEET : KIT),
      call[0],
      (bare ? LABELS[STRINGS[path]] : kit[path].label) || '',
    ]);
  }
  return `<h2>ALL ${rows.length} COMBOS</h2><ul>${rows.map(row).join('')}</ul>`;
}
