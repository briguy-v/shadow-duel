# Timestrike

Seven fighters, 310 rooms, and enemies who guard, feint, flank, panic and learn. Plain HTML, CSS and JavaScript modules; no dependencies, no build step.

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

## Fighting

| Input | Move |
| --- | --- |
| **S** | Cut, and start the timeline |
| **Hold S**, release | Heavy cut: breaks guards. Tap **↓** while holding to fake it |
| **D** | Throw the sword |
| **↑ + S**, **S**, **↓ + S** face to face | High, middle and low cuts. Good fencers guard one line at a time (`src/game/fight/lines.js`) |
| **A + D** | Boot: through any guard |
| **A** | Guard. Raised within 0.15 s of the blow it is a perfect parry; **S** then ripostes |
| **↑ + S** | Quick thrust straight up. With S held first, a backflip launcher |
| **↓ + S in the air** | Plunge that bounces off its target |
| **S** in the air | Somersault cut, all the way round |
| **S** while reversing direction | Pirouette, striking both sides |
| **← or → + S** pressed together | Straight lunge |
| **↑ and ← or → + S** | Diagonal lunge, for enemies above you |
| **S** while dashing or sliding | Through-cut; low sweep |

### Every room

Three or so of the people in a room carry its keys, bosses always among them, and somewhere there is a star. Both, plus whatever else the room asks for, open the portal. If the nemesis turns up he has to die first (he has two thirds of the health he used to). `src/game/room/quest.js` holds the rules; who carries the keys and where the star is come from `src/levels/quests.js`, which a program wrote after getting to each of them. Rooms made in the editor keep the rules they are given.

At the end of a room its muns, style, speed and body count flash up (`drawBanner()` in `src/game/draw/draw-style.js`) and are added to the strip above the board.

### The combo box

One box for every fighter and every step (`TUNING.comboBox`, half its width in milliseconds; the slider under the board). A press inside it carries the string on; early, or on the wrong key, and the string is over. What makes a long string hard is where the box is: `drift()` in `src/game/fight/rhythm.js` moves it further off the beat with every step after the second. The last blow of a named string sends people further the longer it is (`blowOf()`). In `src/game/fight/kits.js` and `STRINGS`, `A` is A inside a string, `C` is S and D together, and `T` is all three.

### The run

Each fighter has a campaign of thirty rooms: an hour, deaths included, with its own saved place and its own best time. The first hundred rooms belong to nobody in particular and come in five books of twenty, forty minutes each; they are hidden until **LEVELS → EVERY ROOM IN THE GAME** is switched on. The strip above the board counts the time down and races you against your best finished run and the world record. `BOOKS` and `RUN_LIMIT` are in `src/game/core/run.js`.

**Lives** (`src/game/core/settings.js`): three, two or one a room, for easy, medium and hard. They are the hearts over his head. A blow that would kill him takes one, knocks him back and leaves him untouchable for a moment, and the fight goes on (`loseHeart()` in `src/game/core/session.js`); he only dies with the last.

There is no server, so the world record lives in `src/game/core/world-record.js`. While that is empty the game shows a par time instead, and says so.

**Style** (`src/game/fight/style.js`) rewards parries, throws, combos, dodges and clever kills, and most of all a kill with the last blow of a named combo. Enough of it (`style.goal`) is worth all the keys, except against a boss. Repeats are worth less, a hot streak is worth more, and clearing a room without killing earns a bonus. Each room is graded D to S.

**The rival** (`src/game/foes/rival.js`) is you: whoever is being played, with a violet scarf. He is in every room marked ★ (`rival: true` in a campaign room, every fourth of the first hundred). Beating him opens the portal (with the keys and the star) and adds 45 seconds. He is back in the next room marked ★ with more moves, and remembers the attack you used most.

### Saved runs

Every attempt is saved (the RUNS button, or **R** after dying). A run is its random seed plus the keys pressed and when, so watching one is the game running again, and it takes about 40 KB a minute. Any run can also be raced as a grey shadow.

That only works while nothing outside `COMMANDS` in `src/game/core/input.js` changes a fight and all chance comes from `src/game/core/rng.js`. If the rules change later, old runs may play out differently; the game notices and shows the shadow of what really happened.

### Rooms

Rooms 1-20 have a file each, and `src/levels/book-2.js` to `book-5.js` hold twenty each. After them come the campaigns, thirty rooms each, in `src/characters/<name>/rooms.js`, in the order `src/characters/index.js` lists them. All use the same text format. A room with a `who` is always played as that fighter. Rooms with `ropes: true` cannot be crossed without a rope, so there everyone carries one.

A room can name a `theme` (`src/game/draw/theme.js`: forest, harbor, train, circus and twenty more), which paints its stone, its sky and what is behind it, and list `decor`:
`[kind, column, row, width, height]` for sails, roofs, trunks, lava and so on. None of that can be touched; the ground is always the map, `forms` and `tracks`. A `mark` track is a target that moves.

Three tracks are for the shaman: `seal-paw`, `seal-hand` and `seal-wing` are a plate and the top of the gate it opens (`size` tiles tall),
worked only by a beast, a person or a bat he controls; `bramble` is a bank of thorns only animals get through.
A room that cannot be crossed without a rope says `ropes: true`, and then everybody is given one; otherwise only the ninja, the cowboy and the chain scythe have their own.

### Endless

The ENDLESS button starts a corridor that never stops, going right and up, with the dark closing in from behind and speeding up. The ground is made as you go (`src/game/room/endless.js`): chunks of gaps, crumbling bridges, ledges, saws and shafts, guarded by whoever suits how deep you are. Distance and style each keep a best.

**Dark mode** (the DARK button) is the same way seen by a failing light. The circle he can see shrinks by the second and every piece of gold widens it. Gold and enemies' eyes glimmer beyond it.

### Slow time and the gate gun

The hourglass box (used with **Q**) runs everyone but the ninja at 30% speed for five seconds. It is in rooms 7, 11 and 18.

The gate gun (**F**, aimed with the arrows) opens two linked gates on flat stone (`src/game/room/portals.js`). Everything keeps its speed going through, so a long fall becomes a long jump. An arrow that passes through belongs to whoever is on the other side, enemies walk or can be kicked in, and a cut made at one gate lands on anyone standing at the other. It is in rooms 8, 12 and 15. Both turn up in Endless.

### On a phone or tablet

A touch screen gets a full-screen board, a floating stick (put your left thumb down anywhere on the left) and buttons on
the right, each with its key's letter. Up on the stick jumps, like **↑**, and so does **JUMP**; the pause menu has a switch to make up on the stick only aim. (On a keyboard **↑** always jumps.) **DASH** is the double tap.
A thumb laid across **A** and **S**, or **A** and **D**, presses both. Power, dual, push and tool buttons appear when there
is something for them to do. Upright, the controls sit under the board; sideways, in its top corners. The combo bar is always along the bottom of the
screen. **⟳** lays the game on its side where the app around it will not turn with the phone. **FULL SCREEN** in the pause menu hides the browser's bars on Android; on an iPhone, Share then Add to Home Screen does the same.
The game pauses when you switch away. The code is `src/game/ui/touch.js`, `src/game/core/screen.js` and `src/game/core/view.js`; the level editor
is for larger screens only.

### Playing as someone else

The button with your fighter's name (or the pause menu) offers seven, each with thirty rooms of his own. The other six are in them
as enemies (`w u q l E f z` in a room map), harder to put down than anyone else of their kind. Who they are is in `src/characters`, a folder each, and its README says how to add one; what a skill lets anyone do is in `src/game/fight/heroes.js`. A chain is an entry in `src/game/fight/moves.js` like any cut, so it works on every
enemy, crate, button and boss; bullets and arrows fly on their own (`world.playerArrows`). Saved runs remember who was playing.
Each has his own best times.

| | S, up close | D, from here | A, only his | W | E | Also |
| --- | --- | --- | --- | --- | --- | --- |
| Ninja | The rhythm combos | Throw the sword | Guard and parry; after a perfect parry he cuts back by himself, and **S**, **D** or **A** in time carries it on | Rope | Dual | |
| Cowboy | The butt of the gun; **↓** boot | Shoot where the arrows point; hold to fan. Empty: a boot, the butt or a bullwhip, slowly | Reload | Lasso | Guard | **Q** picks up a gun at his feet, or changes guns; **F** uses what came out of a crate. Two pistols, shotguns and tommy guns in some rooms, and off cowboys he beats (`src/game/fight/guns.js`). Climbs walls. Does not run as fast as the rest |
| Chain scythe | Whip, up, circle; **↑** throw; **↓** circle; hold to wind up | Drag them in, harder on the run; **↑** zip to them; **↓** gather | Spin it round himself, and run faster with it; the arrows lean it | Swing from gold | Guard | Hold jump for the propeller. A missed string tangles him for a moment. A second scythe doubles everything |
| Star psychic | Spinning cuts | Throw; it returns | Push; **↓** pull; hold to lift, again to hurl | Teleport, whichever way you hold | Guard | Hold jump to hover. Double tap any arrow to blink |
| Elf | The knife. On somebody who has not seen him it is the end, and he stays hidden unless somebody near was facing it | Shoot where the arrows point; the longer the draw the further it goes | Hold: nobody sees him but bats and himself, jumping too, but not gliding | free | Guard | Hold jump to glide, and **D** shoots left or right |
| Shaman | Staff; hold for a swing all the way round | Throw the staff; **↑** updraft; **↓** roots | Tap: one creature is his, and goes for whoever is nearest. Hold: play as it. Tap beside an animal: ride | free | Guard | Jump again and again to stay up, never higher. Does not run as fast as the rest. In the code he is still `druid` |
| Boxer | Hands | Feet | Held by itself: slips every blow, while his balance lasts. Up close, takes hold | free | | Three hits a life. The best strings end in a splash (`src/game/fight/splash.js`). Walks over a dropped sword to borrow it |

Strings are made of the same keys and mean the same things. The page lists every one of them under the board (`src/game/ui/combo-list.js`).

The strings for the cowboy, the chain, the elf and the psychic are in each one's `kit.js`. The
strip under the board (`src/game/draw/draw-rhythm.js`) is the same for everybody: what was pressed and when, the window for the next key, and what it would do.

### Things to ride

A horse (`3` in a map, cowboy rooms mostly), a stag (`4`), a small dragon (`5`) and any dog the shaman has charmed (`src/game/fight/thrall.js`). Walk into the
horse to get on. She never stops: **←** **→** turn her, **↑** is an enormous jump, **↑** against a wall sends her back off it, **↓** gets off. The dragon
flies and breathes fire (**S**) and leaves after a while. Being hit costs the ride, not a heart. The code is `src/game/fight/mounts.js` and `src/game/fight/druid.js`.

### Bare hands

With no sword left, Muay Thai and judo take over, and the boxer has nothing else. Nothing here kills; it drops, stuns, shoves or disarms (enough clean hits from the boxer do knock a fighter out for good), and any clean hit or throw knocks loose the key its target carries. Moves are in `src/characters/boxer/hands.js`, and what they do in `src/game/fight/karate.js`, poses in `src/game/draw/draw-hands.js`.

| Input | Move |
| --- | --- |
| **S** ×5 | Jab, cross, hook, uppercut, leaping hook. An arrow held on the third makes it an elbow |
| **D**, **D**, **D** | Kick (a knee up close, a push kick from afar), spinning back kick, axe kick |
| **S D S S D** | Jab, low kick, cross, hook, head kick |
| **S D S S S** | Jab, low kick, cross, shovel hook, haymaker |
| **S S D D S S** | Jab, cross, body hook, knee, elbow, spinning elbow |
| **S S D S** | Jab, cross, body hook, overhand |
| **S S S S D** | Ends in a head kick |
| **D S S D** | Kick, cross, hook, head kick |
| **D S D S S** | Kick, cross, knee, elbow, uppercut |
| **S S S D**, **S D D D**, **D S D D** | Ends in a scorpion kick |
| **D D S**, **S D D S** | Ends in a superman punch: stuns, and knocks the weapon loose |
| Hold **S**, let go | Charged uppercut. Fully loaded, it knocks the weapon loose |
| **↓ + S** | Body jab; again, body hook, through a guard |
| **↑ + S**, **↑ + D** | Rising uppercut, flip kick. Both kill bats |
| **↑ + S** already in the air | Punch straight up |
| **↓ + D** in the air | Heel straight down; springs back up off whoever it hits |
| **S ↓D**, **D ↑D** | Two-hit strings: jab and sweep, kick and flip kick |
| **S S ↑S**, **S ↓S ↑S**, **S ↓S S**, **S D ↓D** | Three-hit strings |
| **S ↓S D S** | Jab, body hook, knee, spinning elbow |
| **S D S D S** | Jab, low kick, cross, back kick, superman punch |
| **D S D S S D** | Kick, cross, knee, elbow, uppercut, head kick |
| **D S D S S S D S** | Kick, cross, knee, elbow, uppercut, hook, low kick, overhand |
| **S** just after a block | Overhand counter |
| **S** dashing, or in the air from far off | Superman punch |
| **S** and **D** in the air | A string of their own (paths starting with `a` in `STRINGS`): jab, cross, hook, diving elbow, tornado kick |
| **A** up close, or **A** down and then **S** | Take hold (`src/game/fight/clinch.js`). Then **S** punch, **D** knee, **←** **→** walk them, **A** throw; hold a direction to choose the side |
| **A** just as a blow arrives | Catch them with a full grip, whatever they were holding |
| **A** held | Blocks fists, kicks and a shield bash. No use against anything with an edge, or a bullet |
| **A + D** | Sweep, often a foot sweep, outer reap or scissor sweep |
| **↓ + D** | Plain low sweep |

A strike on its own runs at three quarters of the speed of one inside a string (`ALONE`).

The seven takedowns are `HOLDS` in `src/game/fight/karate.js` (where they send the enemy) and `HOLD_ART` in `src/game/draw/draw-hands.js`
(what he does): shoulder throw, stomach throw, back throw, outer reap, foot sweep, scissor sweep and flying
guillotine. The same one never comes twice running.

Thrown and swept fighters drop their weapon and get up again. Take it before they do. The strings are one table,
`STRINGS` in `src/characters/boxer/hands.js`. The boxer's campaign is bare hands only: there, dropped blades break.

### Combos

Swings and beats count from the moment S is released. After a cut, release S again as the line crosses a lit beat. The window is ±65 ms (adjustable under Tuning). Each gap is short (210 ms) or long (460 ms):

| Combo | Rhythm | Finisher |
| --- | --- | --- |
| Swallow | short, short, long | Backflip launcher |
| Heron | short, long, short | Pirouette into a long thrust, through any guard |
| Tiger | long, short, short | Triple spinning cyclone |
| Mountain | long, long, short | High front flip into a smash |
| Hornet | short, short, short | Flurry of stabs |
| Crane | short, long, long | Rising cut |
| Wolf | long, short, long | Low, long lunge |
| Avalanche | long, long, long | Slow, crushing drop |

Press off the beat and the combo drops, with 200 ms added to the cooldown; the next press starts a new one. Two swords waive the penalty, and while running forward they swipe twice as fast (hold S to keep swiping). The second blade has its own part: it crosses the first on plain cuts, opposes it in spins and flips, follows it in lunges, and turns to cover your back when someone is behind you (`offStroke` in `src/game/fight/moves.js`). Rhythms are defined in `src/game/fight/rhythm.js`.

Emptying the yellow posture bar breaks a fighter's guard and opens a finisher. A red blade cannot be blocked. A blow that glints is real; a fake never glints. 
Cut at the same moment as an enemy and the blades meet: a parry, with **S** ready to riposte. The window is 0.16 s from letting go of S, 0.1 s against a red blade. A heavy cut that meets a trained blade can lock with it: tap S to win.

## Enemies

| Tier | Who | Behaviour |
| --- | --- | --- |
| 0 | Novice | Wide, committed swings. Panics when a friend falls. Runs into mines |
| 1 | Ninja, archer | Guards in beats, keeps its distance, warns others |
| 2 | Assassin, jetpack ninja | Works round behind you, waits for openings, fakes |
| 3 | Samurai, knight | Learns an opening you use three times in four, and how you defend |

Every book of twenty ends in a boss. You can take three hits in those rooms, five against the Abbot.

| Room | Boss | What works |
| --- | --- | --- |
| 20 | The Cyclops | Strike while he recovers. Below half health his fists send waves along the floor: jump them |
| 40 | The Twins | Beat one and he kneels. Beat the other within twelve seconds or his brother is back |
| 60 | The Abbot | Bare hands only. Go for whichever of head and body he is not covering, beat him to the punch, take hold of him, or hit him while he is out of breath |
| 80 | The Paper Dragon | Hook a gold plate with **W**, climb the rope, cut the plate. With all of them gone it falls: go for the head |
| 100 | Your nemesis | One sword, then two, then three of him. Only one is real |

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

| Who | What it does | What works |
| --- | --- | --- |
| Spearman | Strikes at nearly twice a katana's reach | Get inside the point, or slide under the thrust and jump the sweep |
| Star thrower | Two quick stars, then springs away | Guard or cut as they arrive to send them back |
| Tower shield | Nothing gets through the front. The bash only knocks you back, to set up the stab | Behind, above, a throw, a side kick, or while its blade is out |
| Chain and scythe | Throws it straight out, brings it over the top, or whirls it round his feet | Duck the throw, parry the overhead, jump the whirl. Go in while it comes home |
| Gunslinger | Six shots along a thin red line, sometimes three at once, then a two second reload | Duck or slide under the line, or parry the bullet back. Go in on the click |
| Star psychic | Spins, pushes you away, pulls you in, throws a blade that returns, and blinks to a new side as he attacks | Smoke shows where he will be, a raised hand what he will do. Guard to brace, parry the blade back, parry the dive from either side |
| The other six | A ninja, a cowboy, a chain scythe, a star psychic, an elf, a boxer or a shaman, with a name over his head. The elf shoots along a thin green line and is hard to see between arrows. The boxer's light punches only rock you, but the fourth in a row, or the big one, ends it | What works on you |
| Berserker | Two blades, three cuts in a row, no guard. Faster once hurt | Move or parry, then strike after the third |
| The Unbroken | Slow, and steel only rings on it. Once it has seen you it keeps coming | A dozen good cuts crack the plate, and then it falls to one. Or walk away. It never carries a key |

Only one enemy attacks at a time in rooms 1–6, two after that.

Samurai, knights, psychics and the rival change their minds every few seconds (`MOODS` in `src/game/foes/minds.js`): they press, wait or
keep moving. One on one, a light cut from any of them can be a graze that costs balance, and the rival has to land three.

## The room editor

EDIT opens it over the game. Pick something from a drawer and put it in the room: ground, curves, people, machines, scenery, or a whole castle at a time. Rooms can be any size up to 260 by 130 tiles. Everything can be selected, moved, changed and undone; any of the game's own rooms can be opened as a copy; PLAY IT tries it, and SHARE gives the whole room as text. The code is `src/editor`.

## How it is put together

```
src/
  engine/       seven engines that know nothing about this game: core, physics, maps, characters, ai, scoring, render
  characters/   who can be played: a folder of data each
  levels/       rooms for anyone, and what each letter on a map means
  editor/       the room editor
  game/         Timestrike itself, on top of all that
    core/       the clock, input, saved runs, state      fight/   weapons, moves, strings
    foes/       everyone else, and what they think       room/    ground, machines, goals
    draw/       everything on the board                  ui/      everything round it
  main.js       starts it
examples/alley/ another small game out of the same engines
```

Each engine has a README with what it is responsible for and everything it offers; start at [src/engine](src/engine/README.md). To use one elsewhere, copy its folder and `core`. Timestrike hands its own numbers and rules to them in thin files (`game/room/collision.js`, `game/foes/nav.js`, `game/fight/style.js`, `game/draw/theme.js`), and that is where to override anything.

Plans are in [TODO.md](TODO.md).

## Tuning

- `src/game/fight/moves.js`: every move's timing, arc and force. Drawing and collision both read it.
- `src/game/foes/profiles.js`: each fighter's numbers.
- `src/game/foes/minds.js`: decisions. `src/game/fight/duel.js`: posture, clashes, locks. `src/game/foes/ninjas.js`: movement and landing blows.
- Rooms are text maps in `src/levels/`; the symbol key is at the top of `src/levels/format.js`.

## Run locally

```sh
npm start   # http://localhost:8000
npm test
```
