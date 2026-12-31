import { goesOn, nextStep } from '../../engine/characters/index.js';
import { FIGHTERS } from '../../characters/index.js';
import { has } from '../core/fighters.js';
import { game, p } from '../core/state.js';
import { blowOf, markPress } from './rhythm.js';
import { award, finishing } from './style.js';

// S is always what he does up close, D what he does from where he stands, and A what nobody else
// can do; a string is made of all three.
// Strings for everyone but the ninja (rhythm.js) and the boxer (karate.js). A path is the
// keys so far: S and D as they are, u and l for S with ↑ or ↓, w and x for D with ↑ or ↓, and for
// the psychic E is his A and P is ↓ + A. Each step is a move in moves.js, or
// something only heroes.js can do, with the word the strip shows and, at the end of a
// string, what it is worth.
export const kitOf = (who = p.who) => FIGHTERS[who]?.kit;
export const kitPath = () => (game.sceneTime < p.kitUntil && p.kitPath) || '';
// What this key would do now, without doing it.
export const peekKit = (token) => nextStep(kitOf(), kitPath(), token);
// Is there a string that goes on this way, or would this key start again?
export const kitGoes = (token) => goesOn(kitOf(), kitPath(), token);
export function takeStep(next, seconds = 0.2) {
  p.lastStep = { at: game.sceneTime, base: p.lost?.at === game.sceneTime ? p.lost.path : next.path.slice(0, -1) };
  const box = markPress(next.path.at(-1), next.path.length === 1, seconds, next.path);
  p.kitPath = next.path;
  p.kitUntil = box.shut + (has('mind') ? 0.2 : 0);
  p.blow = blowOf(next.path, !!next.call);
  if (next.call) {
    award(...next.call);
    finishing(next.call[0], seconds + (has('bow') || has('guns') ? 1.1 : 0.3));
  }
}
export const dropString = () => (p.kitPath = '');
