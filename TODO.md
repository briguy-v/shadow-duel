# Later

Things that have been decided on, but not yet.

## Together

- **Networking.** A run is already a seed plus the commands and the ticks they came on (`engine/core` tape), and the game plays out the same from that every time. Two machines that swap commands each tick and wait for each other's are in the same fight. What it needs:
  - A second player. `p` in `game/core/state.js` is one person; it has to become a list, with every command saying whose it is.
  - Both machines on the same tick, and a short delay on input to hide the distance.
  - Somewhere to meet: a room code and a small relay, or a direct connection.
  - A check every second or so that both games agree, and a way back when they do not.
- **Two at one keyboard, or two pads**, which needs only the first of those.
- **Team combos.** Strings that two people make between them: one launches, the other finishes. `nextStep()` takes the string so far, so a string that belongs to the team instead of a person can use the same kits, with who pressed what in the token.
- **Daily room.** Everybody gets the same room and seed for a day, and one table of times. Wait for networking: it is only interesting against other people.

## Growing

- **Learning new moves as the game goes on.** A character starts with a few strings and picks up the rest from rooms, bosses, or whoever he took them from. Kits are plain tables, so a locked string is one the kit does not have yet. To decide: what teaches one, and what the list under the board shows for the ones he does not know.

## Tidying

- `ARCHITECTURE.md` still describes the code as it was before the engines.
- `game/draw/draw-figure.js` draws everybody. Each character's clothes and weapon could move into his own folder.
- `game/fight/heroes.js` holds six skills. Each could be a file.

## Not planned

No sound, no shop, no introduction.
