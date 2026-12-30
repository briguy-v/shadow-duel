// Choices kept in this browser. The ones about the controls change which commands are sent, never
// what a command does; how many lives a run had is saved with it.
const KEY = 'shadowduel_controls';
export const settings = { stickJumps: true, difficulty: 'medium', allRooms: false };
// How many lives a room starts with.
export const LIVES = { easy: 3, medium: 2, hard: 1 };
export const livesNow = () => LIVES[settings.difficulty] || 2;
try {
  Object.assign(settings, JSON.parse(localStorage.getItem(KEY)) || {});
} catch {
  /* storage blocked */
}
export const toggleStickJump = () => keep({ stickJumps: !settings.stickJumps });
export const chooseDifficulty = (difficulty) => LIVES[difficulty] && keep({ difficulty });
export const toggleAllRooms = () => keep({ allRooms: !settings.allRooms });
function keep(changes) {
  Object.assign(settings, changes);
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* storage blocked: it lasts until the page closes */
  }
}
