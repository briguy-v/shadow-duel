# Timestrike

Seven fighters, 310 rooms, and enemies who guard, feint, flank, panic and learn. Plain HTML, CSS and JavaScript modules; no dependencies, no build step. How it is built: [Architecture](ARCHITECTURE.md).

(It was called Shadow / Duel until version two. The repository, the address and the names things are saved under have not changed.)

## The story

None of this is written anywhere in the game, on purpose. It is here so that whoever adds to it knows what it is about.

Time has been broken into, and somebody has been moving the furniture. Things are where they were never made: trains in the desert, a pagoda in the snow, a clock with somebody living in it. Seven agents, each picked out of the century they were best at, are sent through to put it right. They do not talk about it.

- **The rooms** are moments that went wrong. That is why no two belong to the same place, and why nobody in them is surprised.
- **The keys** are pieces of the lock on that moment, and the guards were told to hold on to them. They were not told why.
- **The star** is the thing that should not have been there. Take it out and the moment closes up behind you.
- **The portal, and the little machine beside it,** is how an agent gets home. It will not start while the moment is still broken.
- **The nemesis**, who looks like you and wears a violet scarf, is you, from a version where you said yes to them. Every time you kill him there is one version fewer.
- **The other six**, when they turn up against you, are from versions like that too.
- **The clock** on a run is real. A moment only stays open so long.

If you write a tip, a room name or a line for somebody to say, let it hint, never explain.

**Play:** https://briguy-v.github.io/shadow-duel/

## Controls

The same four keys for everybody. **S** is what he does up close, **D** is what he does from a distance, **A** is what nobody else can do, and **W** is a rope, for those who carry one.

| Key                        |                                                                           |
| -------------------------- | ------------------------------------------------------------------------- |
| **← →**                    | Move. Twice quickly: dash. In the middle of an attack they turn him round |
| **↑** or **Space**         | Jump. Against a wall, jump off it                                         |
| **↓**                      | Slide while running, drop through a ledge                                 |
| **S**, **D**, **A**, **W** | See the table                                                             |
| **S + D**, **A + S + D**   | Keys of their own, on their own or inside a combo                         |
| **E**                      | Guard, for whoever has something else on **A**                            |
| **Q**, **F**               | Whatever came out of a crate                                              |
| **T**, **P**               | Start the room again, pause                                               |

|                  | S, up close                                        | D, from here                                                              | A, only his                                                                                                                                   | W                 | Also                                                                                  |
| ---------------- | -------------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------- |
| **Ninja**        | The sword, in rhythm                               | Throws it                                                                 | Guard, against blades only: arrows and bullets he has to cut out of the air. He cuts straight back out of it, and it starts combos of its own | Rope              | **A + D** boot, **S + D** charge                                                      |
| **Cowboy**       | The butt of the gun; **↓** boot                    | Shoots where the arrows point; hold to fan. Empty: boot, butt or bullwhip | Reloads                                                                                                                                       | Lasso             | **Q** picks up a gun or changes guns. Climbs walls. Slower on his feet                |
| **Chain scythe** | Whip; **↑** throw; **↓** circle; hold to wind up   | Drags them in; **↑** zip to them; **↓** gather                            | Hold: it goes round him, five cuts a second to everybody on the circle, guard or no guard, and he runs faster. Arrows lean it                 | Swings from gold  | Hold jump for the propeller. A combo gone wrong tangles him, briefly                  |
| **Star psychic** | Red blade                                          | Throws it; it returns                                                     | Push; **↓** pull; hold to lift, again to hurl                                                                                                 | Teleport, any way | Hold jump to hover. Any arrow twice: blink                                            |
| **Elf**          | A knife. On somebody who has not seen him, the end | Bow; the longer the draw the further it goes, and the truer               | Hold: unseen, but not by bats                                                                                                                 |                   | Hold jump to glide                                                                    |
| **Shaman**       | Staff; hold for a swing all the way round          | Throws it; **↑** updraft; **↓** roots                                     | Tap: one creature is his. Hold: he is it. Beside an animal: ride                                                                              |                   | Jump again and again to stay up, never higher. Slower on his feet                     |
| **Boxer**        | Hands                                              | Feet                                                                      | Hold: slips every blow while his wind lasts. Up close: takes hold                                                                             |                   | **↑** twice: a flip, higher. Three hits a life. **↓** over a dropped sword borrows it |

What is done with the hands is quicker than what is thrown or shot, except for the elf, who lives by the bow (`TEMPO` in `src/game/fight/sword.js`).

## Combos

A line runs along the bar under the board for as long as the combo lasts. Every key leaves its mark on it, and the next one has to land inside the box. The keys that would do are written in the box, unless **NEXT KEYS** under the bar is off. The line starts again only with a new combo. Early, or on the wrong key, and the combo is over. Some combos go on after a wait: that is a second box, further along. The bar is one length and an inch of it is always the same stretch of time; only the line and the boxes move. Above it are the keys so far and the name of what they are turning into.

Everybody has the same bar and the same boxes. Two sliders under it change how wide they are and how quick the whole thing is, and under those is every combo your fighter has, lighting up as you go. A blow goes with the press, not the release; hold **S** and a big one follows the small one.

A finished combo is named under the style bar. Whoever loses his weapon has no combos until he picks it up again, only a few punches and kicks. The boxer is the exception.

The longer it is, the harder the last blow and the further they fly. A kill with it is worth most of all.

### The great ones

Combos of six keys or more end in something out of the ordinary, for whoever is within a few strides. Its name goes up over the board, it is worth a lot of style, and nothing touches him while it lasts. Then it has to rest: the stars at the right of the bar fill up as they come back, and until then the last key is an ordinary blow (NOT YET).

|              | Combo                                             | What happens                                                                          | Rests |
| ------------ | ------------------------------------------------- | ------------------------------------------------------------------------------------- | ----- |
| Ninja        | **S D S D S D**                                   | A thousand cuts: behind each of them in turn, and then they notice                    | 16 s  |
|              | **S S D S D D**                                   | Four shadows: two of him run left, two right                                          | 14 s  |
| Cowboy       | **S D S D S D**                                   | Twelve o'clock: everybody stops, and he has not missed yet                            | 16 s  |
|              | **D S D S D S**                                   | Stampede: he whistles                                                                 | 14 s  |
| Chain scythe | **S S S D S S**                                   | The harvest: all the chain there is goes out, and comes back with everybody in it     | 14 s  |
|              | **D D S D S S**                                   | Black moon: a blade as big as he is, over and back                                    | 16 s  |
| Star psychic | **S D S D S A**                                   | Singularity: everything falls into one place, and out again                           | 16 s  |
|              | **A S S D S D**                                   | Starfall                                                                              | 14 s  |
| Elf          | **D D D D S S**                                   | Every arrow in the forest                                                             | 16 s  |
|              | **S S D S D S**                                   | The white stag                                                                        | 14 s  |
| Boxer        | **S S D D S S**, **D S D S D S D S**              | Eight limbs: everybody within reach at once                                           | 16 s  |
|              | **S S S D S S**, **S S D D D S**, **S D S D S S** | Earthquake: up, and down on one fist                                                  | 14 s  |
|              | **S S D D D D**, **D S D S S ↓D**                 | Whirlwind: steer it with the arrows                                                   | 14 s  |
| Shaman       | **S D S D S A**                                   | One in three: a third of the people, dogs and bats around him are his for six seconds | 20 s  |
|              | **D D D S S S**                                   | World tree: it throws them up, and gives him back a heart                             | 16 s  |

### The ninja's rhythm

With **S** alone, pressing it in the first box (short) or in the second (long) picks the combo. The star psychic knows them too.

| Combo     | Rhythm              | Finisher                                        |
| --------- | ------------------- | ----------------------------------------------- |
| Swallow   | short, short, long  | Backflip launcher                               |
| Heron     | short, long, short  | Pirouette into a long thrust, through any guard |
| Tiger     | long, short, short  | Triple spinning cyclone                         |
| Mountain  | long, long, short   | High front flip into a smash                    |
| Hornet    | short, short, short | Flurry of stabs                                 |
| Crane     | short, long, long   | Rising cut                                      |
| Wolf      | long, short, long   | Low, long lunge                                 |
| Avalanche | long, long, long    | Slow, crushing drop                             |

### Out of a crate

|                              |                                                                                                  |
| ---------------------------- | ------------------------------------------------------------------------------------------------ |
| **Two pistols**, **shotgun** | The cowboy's. The shotgun is for close up, and fired at the floor it is a jump                   |
| **Assault rifle**            | The cowboy's. Hold **D**: three at a time, straight and far                                      |
| **Rocket launcher**          | The cowboy's. One at a time; it turns after whoever is nearest, and goes off wherever it gets to |
| **Longbow**                  | The elf's. Heavier to draw, steadier, harder, and it goes through people. Fourteen arrows        |

Anybody else gets a shield out of the same crate.

### Swordplay

- Emptying the yellow posture bar breaks a guard and opens a finisher. A red blade cannot be blocked. A blow that glints is real; a fake never does.
- Good fencers guard one line at a time: **↑ + S** goes high, **S** through the middle, **↓ + S** at the shins.
- Hold **S** and let go for a heavy cut, which breaks a guard. **↓** while holding fakes it.
- Cut at the same moment as somebody else and the blades meet. That is a parry too.
- **↓ + S** in the air plunges and bounces. **S** while turning back strikes both sides. **S** while sliding is a low sweep.

### The boxer

He hits faster than anybody, and hurts them through a guard. A few clean ones knock people out cold for good; the better the fighter, the more it takes. If somebody is at his back and nobody is in front, he turns round by himself. Holding a combo together takes him off the ground and back without breaking it.

Up close **A** takes hold: **S** punch, **D** knee, **← →** walk him about, **A** throw. Anyone who loses his sword fights with the same hands, more slowly.

## Things to ride

A horse (cowboy rooms mostly), a stag, a small dragon, and any dog the shaman has charmed (`src/game/fight/thrall.js`). Walk into the
horse to get on. She never stops: **←** **→** turn her, **↑** is an enormous jump, **↑** against a wall sends her back off it, **↓** gets off. The dragon
flies and breathes fire (**S**) and leaves after a while. Being hit costs the ride, not a heart. The code is `src/game/fight/mounts.js` and `src/game/fight/druid.js`.

## Rooms

Rooms 1-20 have a file each, and `src/levels/book-2.js` to `book-5.js` hold twenty each. After them come the campaigns, thirty rooms each, in `src/characters/<name>/rooms.js`, in the order `src/characters/index.js` lists them. All use the same text format. A room with a `who` is always played as that fighter. Rooms with `ropes: true` cannot be crossed without a rope, so there everyone carries one.

A room can name a `theme` (`src/game/draw/theme.js`: forest, harbor, train, circus and twenty more), which paints its stone, its sky and what is behind it, and list `decor`:
`[kind, column, row, width, height]` for sails, roofs, trunks, lava and so on. None of that can be touched; the ground is always the map, `forms` and `tracks`. A `mark` track is a target that moves.

Three tracks are for the shaman: `seal-paw`, `seal-hand` and `seal-wing` are a plate and the top of the gate it opens (`size` tiles tall),
worked only by a beast, a person or a bat he controls; `bramble` is a bank of thorns only animals get through.
A room that cannot be crossed without a rope says `ropes: true`, and then everybody is given one; otherwise only the ninja, the cowboy and the chain scythe have their own.

## Endless

The ENDLESS button starts a corridor that never stops, going right and up, with the dark closing in from behind and speeding up. The ground is made as you go (`src/game/room/endless.js`): chunks of gaps, crumbling bridges, ledges, saws and shafts, guarded by whoever suits how deep you are. Distance and style each keep a best.

**Dark mode** (the DARK button) is the same way seen by a failing light. The circle he can see shrinks by the second and every piece of gold widens it. Gold and enemies' eyes glimmer beyond it.

## Slow time and the gate gun

The hourglass box (used with **Q**) runs everyone but the ninja at 30% speed for five seconds. It is in rooms 7, 11 and 18.

The gate gun (**F**, aimed with the arrows) opens two linked gates on flat stone (`src/game/room/portals.js`). Everything keeps its speed going through, so a long fall becomes a long jump. An arrow that passes through belongs to whoever is on the other side, enemies walk or can be kicked in, and a cut made at one gate lands on anyone standing at the other. It is in rooms 8, 12 and 15. Both turn up in Endless.

## On a phone or tablet

A touch screen gets a full-screen board, a floating stick (put your left thumb down anywhere on the left) and buttons on
the right, each with its key's letter. Up on the stick jumps, like **↑**, and so does **JUMP**; the pause menu has a switch to make up on the stick only aim. (On a keyboard **↑** always jumps.) **DASH** is the double tap.
A thumb laid across **A** and **S**, or **A** and **D**, presses both. Power, dual, push and tool buttons appear when there
is something for them to do. Upright, the controls sit under the board; sideways, in its top corners. The combo bar is always along the bottom of the
screen. **⟳** lays the game on its side where the app around it will not turn with the phone. **FULL SCREEN** in the pause menu hides the browser's bars on Android; on an iPhone, Share then Add to Home Screen does the same.
The game pauses when you switch away. The code is `src/game/ui/touch.js`, `src/game/core/screen.js` and `src/game/core/view.js`; the level editor
is for larger screens only.

## What a room asks for

Three or so of the people in it carry its keys: every boss, every nemesis and everybody else's hero, then a few of the ordinary ones. Somewhere there is a star. Both, plus whatever else the room asks for, open the portal. Enough style is worth all the keys. `src/game/room/quest.js` holds the rules.

## Progress

Each fighter has a campaign of thirty rooms: an hour, deaths included, with its own saved place and its own best time. The first hundred rooms belong to nobody in particular and come in five books of twenty, forty minutes each; they are hidden until **LEVELS → EVERY ROOM IN THE GAME** is switched on. The strip above the board counts the time down and races you against your best finished run and the world record. `BOOKS` and `RUN_LIMIT` are in `src/game/core/run.js`.

**Lives** (`src/game/core/settings.js`): three, two or one a room, for easy, medium and hard. They are the hearts over his head. A blow that would kill him takes one, knocks him back and leaves him untouchable for a moment, and the fight goes on (`loseHeart()` in `src/game/core/session.js`); he only dies with the last.

There is no server, so the world record lives in `src/game/core/world-record.js`. While that is empty the game shows a par time instead, and says so.

**Style** (`src/game/fight/style.js`) rewards parries, throws, combos, dodges and clever kills, and most of all a kill with the last blow of a named combo. Enough of it (`style.goal`) is worth all the keys, except against a boss. Repeats are worth less, a hot streak is worth more, and clearing a room without killing earns a bonus. Each room is graded D to S.

**The rival** (`src/game/foes/rival.js`) is you: whoever is being played, with a violet scarf. He is in every room marked ★ (`rival: true` in a campaign room, every fourth of the first hundred). Beating him opens the portal (with the keys and the star) and adds 45 seconds. He is back in the next room marked ★ with more moves, and remembers the attack you used most.

## Saved runs

Every attempt is saved (the RUNS button, or **R** after dying). A run is its random seed plus the keys pressed and when, so watching one is the game running again, and it takes about 40 KB a minute. Any run can also be raced as a grey shadow.

That only works while nothing outside `COMMANDS` in `src/game/core/input.js` changes a fight and all chance comes from `src/game/core/rng.js`. If the rules change later, old runs may play out differently; the game notices and shows the shadow of what really happened.

## Enemies

| Tier | Who                     | Behaviour                                                           |
| ---- | ----------------------- | ------------------------------------------------------------------- |
| 0    | Novice                  | Wide, committed swings. Panics when a friend falls. Runs into mines |
| 1    | Ninja, archer           | Guards in beats, keeps its distance, warns others                   |
| 2    | Assassin, jetpack ninja | Works round behind you, waits for openings, fakes                   |
| 3    | Samurai, knight         | Learns an opening you use three times in four, and how you defend   |

Every book of twenty ends in a boss. You can take three hits in those rooms, five against the Abbot.

| Room | Boss             | What works                                                                                                                                           |
| ---- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| 20   | The Cyclops      | Strike while he recovers. Below half health his fists send waves along the floor: jump them                                                          |
| 40   | The Twins        | Beat one and he kneels. Beat the other within twelve seconds or his brother is back                                                                  |
| 60   | The Abbot        | Bare hands only. Go for whichever of head and body he is not covering, beat him to the punch, take hold of him, or hit him while he is out of breath |
| 80   | The Paper Dragon | Hook a gold plate with **W**, climb the rope, cut the plate. With all of them gone it falls: go for the head                                         |
| 100  | Your nemesis     | One sword, then two, then three of him. Only one is real                                                                                             |

Rooms 21 to 99 mix one-screen rooms with larger ones that scroll. Arrows at the edge of the screen point to
what you still need. Things to use there:

- **Slopes and bowls**: slide down (**↓** while running) to gather speed; jumping off a rising slope goes higher.
- **Gold rings**: **W** hooks them. A ring on a wire carries you along it.
- **Brass handles**: hook one and lean away to open a gate.
- **Boulders**: push, hit or haul them. They flatten enemies and break cracked walls.
- **Seesaws, wheels and turning stones**: land hard on one end of a seesaw to throw whoever is on the other.

- **Rising wind**: lifts the elf while he glides. (`tracks: [['draft', c, r, c2, r2]]`.)
- **Tall grass**: hides the elf and the ninja until they strike. (`tracks: [['cover', c, r, c2, r2]]`.)
- **Hanging ropes**: anyone. Jump at one and hold **↑**. (`tracks: [['rope', c, r, c, r2]]`.)

Ice refuses the hook.

From room 24 on, some guards are specialists:

| Who              | What it does                                                                                                                                                                                                                                                                   | What works                                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| Spearman         | Strikes at nearly twice a katana's reach                                                                                                                                                                                                                                       | Get inside the point, or slide under the thrust and jump the sweep                                                                 |
| Star thrower     | Two quick stars, then springs away                                                                                                                                                                                                                                             | Guard or cut as they arrive to send them back                                                                                      |
| Tower shield     | Nothing gets through the front. The bash only knocks you back, to set up the stab                                                                                                                                                                                              | Behind, above, a throw, a side kick, or while its blade is out                                                                     |
| Chain and scythe | Throws it straight out, brings it over the top, or whirls it round his feet                                                                                                                                                                                                    | Duck the throw, parry the overhead, jump the whirl. Go in while it comes home                                                      |
| Gunslinger       | Six shots along a thin red line, sometimes three at once, then a two second reload                                                                                                                                                                                             | Duck or slide under the line, or parry the bullet back. Go in on the click                                                         |
| Star psychic     | Spins, pushes you away, pulls you in, throws a blade that returns, and blinks to a new side as he attacks                                                                                                                                                                      | Smoke shows where he will be, a raised hand what he will do. Guard to brace, parry the blade back, parry the dive from either side |
| The other six    | A ninja, a cowboy, a chain scythe, a star psychic, an elf, a boxer or a shaman, with a name over his head. The elf shoots along a thin green line and is hard to see between arrows. The boxer's light punches only rock you, but the fourth in a row, or the big one, ends it | What works on you                                                                                                                  |
| Berserker        | Two blades, three cuts in a row, no guard. Faster once hurt                                                                                                                                                                                                                    | Move or parry, then strike after the third                                                                                         |
| The Unbroken     | Slow, and steel only rings on it. Once it has seen you it keeps coming                                                                                                                                                                                                         | A dozen good cuts crack the plate, and then it falls to one. Or walk away. It never carries a key                                  |

Only one enemy attacks at a time in rooms 1–6, two after that.

Samurai, knights, psychics and the rival change their minds every few seconds (`MOODS` in `src/game/foes/minds.js`): they press, wait or
keep moving. One on one, a light cut from any of them can be a graze that costs balance, and the rival has to land three.

## The room editor

EDIT opens it over the game. Pick something from a drawer and put it in the room: ground, curves, people, machines, scenery, or a whole castle at a time. Rooms can be any size up to 260 by 130 tiles. Everything can be selected, moved, changed and undone; any of the game's own rooms can be opened as a copy; PLAY IT tries it, and SHARE gives the whole room as text. The code is `src/editor`.

## Working on it

```sh
npm start   # http://localhost:8000
npm test
```

| To change                                 | Look in                                                                            |
| ----------------------------------------- | ---------------------------------------------------------------------------------- |
| Who somebody is, his combos, his rooms    | `src/characters/<name>`; [how to add one](src/characters/README.md)                |
| How long a blow takes, how far it reaches | `src/game/fight/moves.js`, and `hands.js` for the boxer                            |
| The great ones                            | `src/game/fight/majors.js` and `src/game/draw/draw-majors.js`                      |
| How enemies think                         | `src/game/foes/minds.js`; their numbers are in `profiles.js`                       |
| A room                                    | The editor, or the text maps in `src/levels`; the key is at the top of `format.js` |
| Speeds, windows, gravity                  | `src/game/core/config.js`                                                          |

[ARCHITECTURE.md](ARCHITECTURE.md) explains how it fits together, [src/engine](src/engine/README.md) the engines it stands on, and [TODO.md](TODO.md) what comes next. Pushing to `main` puts it on GitHub Pages.
