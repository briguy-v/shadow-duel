// How much of the world the board shows, in the world's own units. Only drawing may read
// this: the fight must not depend on the size of anyone's screen.
export const view = {
  phone: false,
  w: 800,
  h: 1067,
  k: 1, // canvas pixels to a unit
  pad: 0, // units along the bottom kept clear of the floor: thumbs, and the combo bar
  foot: 0, // of those, the ones below the combo bar
};
