// Choices about the controls, kept in this browser. They change which commands are sent,
// never what a command does, so saved runs do not depend on them.
const KEY = 'shadowduel_controls';
export const settings = { stickJumps: true };
try {
  Object.assign(settings, JSON.parse(localStorage.getItem(KEY)) || {});
} catch {
  /* storage blocked */
}
export function toggleStickJump() {
  settings.stickJumps = !settings.stickJumps;
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* storage blocked: it lasts until the page closes */
  }
}
