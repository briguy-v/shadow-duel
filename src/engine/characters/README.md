# characters

**Responsibility:** who can be played, what strings of moves they know, and whether a press was in time. It decides *which* move comes next; what the move does is the game's.

| Export | What it does |
| --- | --- |
| `createRoster({ defaults, needs })` → `{ define, extend, get, all, ids, can(id, skill) }` | Characters as plain data. `extend('elf', { pace: { run: 1.4 } })` changes one from outside |
| `step(does, label, call?)` | One step of a kit |
| `nextStep(kit, path, token)` | What this press would do now |
| `goesOn(kit, path, token)`, `waysOn(kit, path)`, `namedStrings(kit)` | For showing what comes next |
| `checkKit(kit, can)` → list of problems | Steps nobody can reach, moves nobody knows |
| `createTiming({ half, pace, perfect, drift })` → `{ press, early, waited, miss, blow }` | The box each press has to land in, and a second one later for strings with a wait in them. One size for everybody |
| `createBeat({ combos, gap, half })` → `{ start, tick, tap, next, end }` | Combos told apart by rhythm alone |
| `moveTable(usual, list)`, `phaseOf(move, t)`, `total(move)` | Moves as wind-up, active, recovery |

A **kit** is a table from the string so far to what that press does:

```js
{ S: step('jab', 'JAB'), SS: step('cross', 'CROSS'), SSD: step('spinkick', 'SPIN', ['ONE, TWO, GOODNIGHT', 120]) }
```

A **strip** (from `timing.press`) and a **beat** are all the state there is, one per player.
