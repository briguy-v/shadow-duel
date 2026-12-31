import { MOVE } from '../controls.js';
import kit from './kit.js';
import rooms from './rooms.js';

export default {
  id: 'gunslinger', // what he was called first; saved runs know him by it
  name: 'COWBOY',
  ink: '#e8833a',
  about:
    'Six shots, then A to reload. He keeps every gun he finds, two pistols among them: Q picks one up off the floor, and Q goes through them. Out of bullets it is his boot, the butt of the gun or a bullwhip. W is his lasso. He climbs walls, or jumps off them, and there is a small horse that never stands still.',
  keys: 'S HIT WITH THE GUN · ↓ + S KICK · D SHOOT, HOLD TO FAN · ARROWS AIM · A RELOAD · Q PICK UP A GUN, OR CHANGE GUNS · W LASSO · S + D WHIP · E GUARD · ↑ AGAINST A WALL CLIMBS',
  skills: ['guns'],
  keeps: true,
  reach: 0.75,
  words: { S: 'BUTT', A: 'RELOAD', D: 'SHOOT', E: 'GUARD', W: 'LASSO' },
  // What six keys or more end in: seconds before it can be done again, what it is worth, and the plain
  // blow that stands in for it until then. What they do is in game/fight/majors.js.
  majors: {
    highnoon: { rest: 16, worth: 350, instead: 'deadeye' },
    stampede: { rest: 14, worth: 350, instead: 'spinwhip' },
  },
  controls: [
    ...MOVE,
    ['S', 'GUN BUTT'],
    ['↓ S', 'KICK'],
    ['D + ARROWS', 'SHOOT'],
    ['HOLD D', 'FAN, OR FULL AUTO'],
    ['S + D', 'WHIP'],
    ['A', 'RELOAD'],
    ['Q', 'PICK UP A GUN'],
    ['Q', 'CHANGE GUNS'],
    ['W', 'LASSO'],
    ['E', 'GUARD, PARRY'],
    ['→ ↑ AT A WALL', 'CLIMB'],
    ['JUMP AT A WALL', 'JUMP OFF IT'],
    ['RIDING: ← →', 'TURN'],
    ['RIDING: ↓', 'GET OFF'],
  ],
  kit,
  rooms,
};
