import { FIGHTERS, roster } from '../../characters/index.js';
import { game, p } from './state.js';

// Who you play as. The choice is kept, goes into every saved run, and starts with the next
// room. Who they are is in src/characters; what a skill lets anyone do is in fight/heroes.js.
const KEY = 'shadowduel_fighter';

export const inkOf = (who = game.who) => FIGHTERS[who]?.ink || '#ffd76a';
// Has the one being played this skill? (`who` asks about somebody else.)
export const has = (skill, who = p?.who) => roster.can(who, skill);
// Whose clothes and weapon he is drawn with.
export const looksOf = (who) => FIGHTERS[who]?.look || who;
game.who = 'shadow';
try {
  const kept = localStorage.getItem(KEY);
  if (FIGHTERS[kept]) game.who = kept;
} catch {
  /* storage blocked */
}
export function chooseFighter(id) {
  if (!FIGHTERS[id]) return;
  game.who = id;
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* storage blocked: it lasts until the page closes */
  }
}
