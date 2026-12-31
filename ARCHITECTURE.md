# Timestrike architecture

A sword-and-everything-else fighting game: seven characters, 310 rooms, an endless mode and a room editor. Plain JavaScript modules draw to one canvas. No dependencies, no build step, no server.

Three ideas hold it up:

1. **The same seed and the same key presses always replay the same fight.** Saved runs, racing your own shadow and, later, playing together all rest on that.
2. **Moves, combos, characters and rooms are data.** The rules and the drawing read the same tables, so what you see is what hits.
3. **Engines know nothing about the game.** They can be lifted out and used in another one, and `examples/alley` does.

## Map

```text
index.html → src/main.js            the frame loop, in fixed steps of 1/120 s
                 │
   ┌─────────────┴──────────────────────────────────────────────┐
   │ src/game            Timestrike itself                       │
   │   core/   clock, input, state, saved runs, settings         │
   │   fight/  weapons, moves, combos, hits, the great ones      │
   │   foes/   everyone else, and what they think                │
   │   room/   movement, ground, machines, goals                 │
   │   draw/   everything on the board                           │
   │   ui/     everything round it                               │
   └───┬──────────────┬───────────────┬───────────────┬──────────┘
       ↓              ↓               ↓               ↓
 src/characters   src/levels      src/editor      src/engine
 a folder of      rooms, and      the room        core · physics · maps
 data for each    their format    editor          characters · ai
 fighter                                          scoring · render
```

Arrows are imports. `characters` and `levels` hold data and never import from `game`. `engine` imports nothing from outside itself, and an engine only ever imports `core`.

## One tick

`main.js` runs as many ticks as the time that has passed calls for, then draws once.

1. **Input** (`core/input.js`, `ui/touch.js`). Keys and touches become commands, stamped with the tick they came on. `core/replays.js` writes them down, or plays them back.
2. **The player** (`room/movement.js`, `fight/heroes.js`). A command starts a move from the tables, carries a combo on, or uses a skill.
3. **Everybody else** (`foes/minds.js` decides, `foes/ninjas.js` moves them and lands their blows).
4. **Hits** (`fight/sword.js`, `duel.js`, `karate.js`). Parries, posture, wounds, knockouts, locked blades.
5. **The room** (`room/objects.js`, `contraptions.js`, `quest.js`). Machines move, keys and the star are taken, the portal opens.
6. **Scoring** (`fight/style.js`, `core/run.js`).

Drawing then reads the result (`draw/draw-world.js`, `ui/hud.js`) and changes nothing.

## State

Everything that a fight depends on is on two objects in `game/core/state.js`: `p`, whoever is being played, and `world`, the room and all that is in it. `game` holds what is round it: lives, the clock, menus. Modules keep nothing to themselves between ticks. That is what makes a run repeatable, and a second player possible.

## How a blow happens

| Step                                                                                                                                                            | Where                                                                |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| A key, or several at once, becomes a letter: `S D A`, `C` for S + D, `T` for all three, `u l w x k` with an arrow, and `s d a e` for a key pressed after a wait | `fight/heroes.js` `chord()`, `kitKey()`                              |
| Is it the next step, and inside the box?                                                                                                                        | `fight/rhythm.js`, on `engine/characters`                            |
| What that step is                                                                                                                                               | `characters/<name>/kit.js`; the boxer's `hands.js`                   |
| How long it takes, how far it reaches, how hard it hits                                                                                                         | `fight/moves.js`; `HAND_MOVES` in `hands.js`                         |
| How fast this character does it                                                                                                                                 | `TEMPO` and `pace` in `fight/sword.js`; `BRISK` in `fight/karate.js` |
| Whom it hits                                                                                                                                                    | `foes/ninjas.js`, asking `sword.js` or `karate.js`                   |
| What it does to them                                                                                                                                            | `fight/duel.js`; `wearDown()` in `karate.js` for a boxer's hands     |

Attacks can be turned with the arrows unless `canTurn()` says no: while holding somebody, and for the first moment of a ninja's answer.

`timing.press()` in `engine/characters` answers every key with a strip: when the first box opens and shuts, and the second one if some string goes on after a wait. `draw/draw-rhythm.js` draws that and nothing else, so the bar cannot disagree with the rules. A key inside a box cuts the last blow short, which is why the box never opens before that blow has passed.

### The great ones

Combos of six keys or more end in a major. A character's `majors` say how long each rests, what it is worth and which plain blow stands in for it meanwhile. `fight/majors.js` says what each does, and `draw/draw-majors.js` what it looks like. One runs at a time, as `world.major`, and it ticks along with the player, so it replays like everything else.

To add one: give it an entry in `MAJORS` (`lasts`, and any of `begin`, `tick`, `end`), a scene in `draw-majors.js`, an entry under `majors` in the character's `index.js`, and a combo of six keys or more in his kit that names it. `npm test` checks that the last two agree.

## Where things are

| Folder       | Files                                                     | Responsible for                                   |
| ------------ | --------------------------------------------------------- | ------------------------------------------------- |
| `game/core`  | `session`, `input`, `state`, `actors`                     | Starting rooms, the tick, commands, making people |
|              | `replays`, `rng`, `run`, `settings`, `world-record`       | Saved runs, all chance, the campaign clock, lives |
|              | `config`, `view`, `screen`, `canvas`                      | Numbers to tune, what the board shows             |
| `game/fight` | `heroes`, `guns`, `psion`, `druid`, `thrall`, `mounts`    | What each skill does                              |
|              | `sword`, `moves`, `rhythm`, `lines`, `duel`               | Blades, and the clock combos run on               |
|              | `karate`, `clinch`                                        | Hands                                             |
|              | `majors`, `splash`, `style`                               | The great ones, shockwaves, points                |
| `game/foes`  | `minds`, `ninjas`, `profiles`, `senses`, `nav`            | Ordinary enemies                                  |
|              | `rival`, `boss`, `cyclops`, `dragon`, `abbot`, `beasts`   | The nemesis, bosses, animals                      |
| `game/room`  | `movement`, `momentum`, `collision`, `rope`, `portals`    | Getting about                                     |
|              | `objects`, `contraptions`, `missions`, `quest`, `endless` | What is in a room, and what it asks for           |
| `game/draw`  | `draw-*`, `effects`, `ragdoll`, `theme`                   | The board                                         |
| `game/ui`    | `hud`, `touch`, `combo-list`                              | Buttons, phone controls, the list of combos       |

Each engine, `src/characters` and `src/editor` have a README of their own.

## Rules that must hold

- All chance in a fight comes from `rand()` in `core/rng.js`. `Math.random()` is for drawing only.
- Only `COMMANDS` in `core/input.js` may change a fight from outside. A new button is a new command.
- Drawing never changes `p` or `world` in a way the rules can see.
- Characters and rooms are data. Behaviour goes in `game`.
- Engines import nothing from the game.
- Ids and storage keys never change. The names people see can: the Ninja is still `shadow`, the Shaman `druid`, and saves are under `shadow-duel`.

## Extending it

| To add       | Do this                                                                                                 |
| ------------ | ------------------------------------------------------------------------------------------------------- |
| A character  | A folder in `src/characters` and one line in its `index.js`. See [its README](src/characters/README.md) |
| A combo      | A line in his kit                                                                                       |
| A blow       | An entry in `fight/moves.js`                                                                            |
| A room       | The editor, then SHARE; or a text map in `src/levels`                                                   |
| Another game | Start from [the engines](src/engine/README.md) and `examples/alley`                                     |

## Build and test

`npm start` serves the game on port 8000; opening `index.html` straight from the disk does not work, because browsers will not load modules that way. `npm test` checks every room, character, combo table and engine, and that the engines stay independent. Pushing to `main` runs the tests and deploys to GitHub Pages.

## Known limits

- The tests check the data and the engines. How a fight feels has to be played.
- A change to the rules can make old saved runs play out differently. The game notices, and shows the shadow of what really happened.
- There is one `p`. Playing together needs a list of them; see [TODO.md](TODO.md).
- `draw/draw-figure.js` draws everybody, and `fight/heroes.js` holds six skills. Both are due to be split.
- The room editor needs a larger screen than a phone.
