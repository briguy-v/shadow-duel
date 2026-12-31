import { createRegistry } from '../core/index.js';

// Everyone who can be played. A character is plain data; what the game makes of it is found by
// name, in `skills`. The game decides what the other fields are, and which cannot be left out.
//   createRoster({ defaults, needs })
//     .define({ id, name, skills: ['sword'], kit, … })
//     .extend(id, { … })      change one from outside
//     .can(id, skill)
export function createRoster({ defaults = {}, needs = ['name', 'skills'] } = {}) {
  const list = createRegistry('character', { defaults, needs }),
    known = new Map(); // id -> its skills, as a set
  const learn = (one) => (known.set(one.id, new Set(one.skills)), one);
  return {
    ...list,
    define: ({ id, ...data }) => learn(list.define(id, data)),
    extend: (id, changes) => learn(list.extend(id, changes)),
    can: (id, skill) => !!known.get(id)?.has(skill),
  };
}
