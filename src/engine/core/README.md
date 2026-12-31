# core

**Responsibility:** the things every game needs before it is about anything: time, chance, input that can be played back, remembering, and settings that can be overridden. The only engine the others may import.

| Export | What it does |
| --- | --- |
| `createLoop({ step, tick, draw, before?, pace?, maxFrame?, maxTicks? })` → `{ start, stop }` | Calls `tick(step)` in equal steps however fast the screen is, then `draw(delta)` once a frame. `pace()` is 1 for normal time, 0 for paused, 0.3 for slow motion |
| `createDice(seed)` → `{ next, seed, chance, pick }` | Chance that comes out the same for the same seed |
| `createTape()` → `{ begin(head), note(tick, command, detail, lag?), end(), run }` | Records commands with the tick they came on |
| `playTape(events, next, tick, perform)` → new `next` | Performs everything due by this tick |
| `createRegistry(what, { defaults, needs })` → `{ define, extend, get, has, ids, all, entries }` | A list by name that can be added to and changed from outside |
| `overlay(base, changes)` | A copy with changes laid over it, as deep as plain objects go |
| `createStore(storage?, prefix?)` → `{ read, write, drop }` | JSON in browser storage; never throws |
| `clamp lerp distance TAU` | |

**Replays** work when three things hold: the game moves only in `tick`, all chance that matters comes from one `createDice`, and all input goes through one function that also calls `tape.note`. Then seed + tape *is* the run, and the same is what two machines would have to exchange to play together.
