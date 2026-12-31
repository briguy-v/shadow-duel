// A kit is every string somebody knows, as one table. The key is the string so far, one letter to
// a press; what is behind it is what that press does:
//   { S: step('jab', 'JAB'), SS: step('cross', 'CROSS'), SSD: step('kick', 'KICK', ['ONE, TWO, KICK', 120]) }
// `does` names a move or anything else the game can do, `label` is the word to show for it, and
// `call`, on the last step of a string, its name and what it is worth.
export const step = (does, label, call) => ({ does, label, call });

// What a press would do now: go on with the string, or start another. Null if it is no use.
export function nextStep(kit, path, token) {
  const on = path + token;
  return kit?.[on] ? { path: on, ...kit[on] } : kit?.[token] ? { path: token, ...kit[token] } : null;
}
export const goesOn = (kit, path, token) => !!path && !!kit?.[path + token];
// The letters that go on from here.
export const waysOn = (kit, path) =>
  Object.keys(kit || {})
    .filter((q) => q.length === path.length + 1 && q.startsWith(path))
    .map((q) => q.at(-1));
export const namedStrings = (kit) => Object.keys(kit || {}).filter((path) => kit[path].call);
// Steps nobody can get to, because the one before is missing. Empty for a sound kit.
export const strayed = (kit) => Object.keys(kit).filter((path) => path.length > 1 && !kit[path.slice(0, -1)]);

// Everything wrong with a kit, in words. `can(does)` says whether the game knows how to do it.
export function checkKit(kit, can = () => true) {
  return [
    ...strayed(kit).map((path) => `${path} cannot be reached: there is no ${path.slice(0, -1)}`),
    ...Object.entries(kit)
      .filter(([, { does }]) => !can(does))
      .map(([path, { does }]) => `${path}: nobody knows how to do "${does}"`),
  ];
}
