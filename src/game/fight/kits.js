import { nextStep } from '../../engine/characters/index.js';
import { FIGHTERS } from '../../characters/index.js';
import { has } from '../core/fighters.js';
import { game, p } from '../core/state.js';
import { asTimed, blowOf, markPress, waitsIn } from './rhythm.js';
import { award, feat, finishing } from './style.js';

// S is always what he does up close, D what he does from where he stands, and A what nobody else
// can do; a string is made of all three.
// Strings for everyone but the boxer (karate.js). After a wait a key is a small letter (rhythm.js). A path is the
// keys so far: S and D as they are, u and l for S with ↑ or ↓, w and x for D with ↑ or ↓, and for
// the psychic E is his A and P is ↓ + A. Each step is a move in moves.js, or
// something only heroes.js can do, with the word the strip shows and, at the end of a
// string, what it is worth.
export const kitOf = (who = p.who) => FIGHTERS[who]?.kit;
export const kitPath = () => (game.sceneTime < p.kitUntil && p.kitPath) || '';
// What this key would do now, without doing it.
export function peekKit(token) {
  const path = kitPath() + asTimed(token);
  return kitPath() && kitOf()?.[path] ? { path, ...kitOf()[path] } : nextStep(kitOf(), '', token);
}
// Is there a string that goes on this way, or would this key start again?
export const kitGoes = (token) => !!kitPath() && !!kitOf()?.[kitPath() + asTimed(token)];
export function takeStep(next, seconds = 0.2, free = 0) {
  p.lastStep = { at: game.sceneTime, base: p.lost?.at === game.sceneTime ? p.lost.path : next.path.slice(0, -1) };
  const box = markPress(next.path.at(-1), next.path.length === 1, seconds, next.path, {
    free,
    waits: waitsIn(kitOf(), next.path),
  });
  p.kitPath = next.path;
  p.kitUntil = box.end;
  p.blow = blowOf(next.path, !!next.call);
  if (next.call) {
    award(...next.call);
    if (next.call[0] !== 'NOT YET') feat(next.call[0]);
    finishing(next.call[0], seconds + (has('bow') || has('guns') ? 1.1 : 0.3));
  }
}
export const dropString = () => (p.kitPath = '');
