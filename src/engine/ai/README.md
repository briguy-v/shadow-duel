# ai

**Responsibility:** what somebody on the other side can see, where he should go, whose turn it is, and what he has noticed about you. It returns wishes; something else moves the bodies.

| Export | What it does |
| --- | --- |
| `createSenses({ solid, inside?, behind?, close? })` → `{ sees(n, target, range), clear(from, to), reach(from, to, range) }` | Eyes that do not work through stone or backwards |
| `suspect(sure, looking, dt, { gain, lose })` | Being sure takes a moment |
| `createNav({ cell, blocked, climb })` → `{ build(place), path(place, a, b), aim(place, n, goal, dt) }` | A* over a coarse grid. `aim` keeps its plan on the walker |
| `shareTokens(squad, foe, dt, { limit, lost, ready })` | Only so many may attack at once, the nearest first |
| `createMoods(moods, { rand })` | Changes how somebody fights every few seconds |
| `habitOf(deeds, { key, last, times })` | What the player keeps doing |
| `pickFresh(list, last, rand)` | Something, but not the same as last time |
| `createGuard({ senses, nav, config })` → `think(n, foe, place, dt)` → `{ way, jump, attack, face? }` | A whole small mind built from the parts above, ready for `walker.step` |

Give it a seeded `rand` (`createDice().next`) and the same fight plays out the same way.
