# Characters

**Responsibility:** who everybody is. Each has a folder of plain data; no file here contains behaviour.

```
characters/
  index.js        the roster, in the order they are offered
  controls.js     lines of the controls list that several share
  elf/
    index.js      who he is
    kit.js        his strings
    rooms.js      his campaign, thirty rooms, each with who carries the keys and where the star is
```

## Adding one

1. Make a folder with an `index.js`:

```js
import { MOVE } from "../controls.js";
import kit from "./kit.js";
import rooms from "./rooms.js";

export default {
  id: "monk",
  name: "MONK",
  ink: "#c98b2e",
  about: "One staff, a long whip of a chain, and no hurry.",
  keys: "S WHIP · D DRAG THEM IN · A SPIN · E GUARD",
  skills: ["chain", "cover"],
  look: "sickle",
  controls: [...MOVE, ["S", "WHIP"], ["D", "DRAG THEM IN"], ["A", "SPIN"]],
  kit,
  rooms,
};
```

2. Name it in `index.js`. That is all: he is on the PLAY AS screen, with his own campaign, timers in his colour, his combos in the bar and the list.

## Fields

| Field                         |                                                                                                                                                                                                                               |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`, `name`, `about`, `keys` | `id` is written into saved runs: never change it                                                                                                                                                                              |
| `ink`                         | His colour, for timers, rings and anything else that has to be told apart                                                                                                                                                     |
| `skills`                      | What he can do; see below                                                                                                                                                                                                     |
| `look`                        | The id of whoever he is drawn as, until he has clothes of his own in `game/draw/draw-figure.js`                                                                                                                               |
| `guard`                       | `'KeyA'`, or `'KeyE'` (usual) for those with something of their own on A                                                                                                                                                      |
| `keeps`                       | His weapon never leaves his hand                                                                                                                                                                                              |
| `pace`                        | `{ run, quick, dash }`: top speed, how soon he is at it, the double tap. 1 is a walk                                                                                                                                          |
| `hop`                         | `{ jump, float, reach, drop, again }`: height, how slowly he falls, speed in the air, how far he can fall, how many more jumps he has up there                                                                                |
| `hover`                       | `{ lasts, sink, lift }`: what holding jump does, if anything                                                                                                                                                                  |
| `reach`                       | Length of his weapon against a sword                                                                                                                                                                                          |
| `words`                       | What the buttons say on a phone                                                                                                                                                                                               |
| `controls`                    | The list under the board: `[key, what it does]`                                                                                                                                                                               |
| `kit`                         | His strings (see `engine/characters`). Steps name a move in `game/fight/moves.js` or an ability in `game/fight/heroes.js`                                                                                                     |
| `majors`                      | What his combos of six keys or more end in: `{ id: { rest, worth, instead, pose } }`. `rest` is in seconds, `instead` is the plain blow until then, `pose` the move he stands in. What each does is in `game/fight/majors.js` |
| `rooms`                       | Any number of rooms, or none                                                                                                                                                                                                  |

Anything left out comes from the defaults in `index.js`.

## Writing a kit

The key is the string so far, a letter to a press: `S D A` as they are, `C` for S and D together, `T` for all three, `u l` for S with ↑ or ↓, `w x` for D with ↑ or ↓. A small `s d a e` is the same key pressed after a wait, in the second box.

```js
SD: step('boot', 'BOOT'),
SDS: step('swallow', 'SWALLOW', ['BOOT, THEN BLADE', 130]),       // straight on
SDs: step('mountain', 'MOUNTAIN', ['LET HIM GET UP FIRST', 190]),  // or wait, and then
```

## Skills

What a skill does is in `game/fight/heroes.js` and the files it uses. The first group each take the A and D keys, so give a character one of them.

| Skill   | A                                          | D                | Also                                                                                    |
| ------- | ------------------------------------------ | ---------------- | --------------------------------------------------------------------------------------- |
| `blade` | Guard; cuts back out of a block or a parry | Throws the sword | A rope on W; his guard is no use against what flies                                     |
| `guns`  | Reload                                     | Shoots           | Q picks up and changes guns, W lasso, climbs walls                                      |
| `chain` | Spins it round him                         | Drags them in    | Swings from gold; trips over a string gone wrong                                        |
| `mind`  | Push, pull, lift                           | Throws the blade | W teleports                                                                             |
| `bow`   | Sneaks                                     | Shoots           | S is a knife that kills whoever has not seen him                                        |
| `charm` | Takes over a creature                      | Throws the staff | Rides animals, stays up in the air                                                      |
| `fists` | Slips, or grabs                            | Kicks            | Quickest hands, hurt through a guard, knock people out for good; borrows a sword with ↓ |
| `cover` |                                            |                  | Tall grass hides him                                                                    |

## Changing one from outside

```js
import { roster } from "./characters/index.js";
roster.extend("elf", { pace: { run: 1.4 }, skills: ["bow", "cover", "mind"] });
```
