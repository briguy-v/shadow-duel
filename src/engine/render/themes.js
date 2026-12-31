// What a room is made of and what is behind it. Nothing here can be touched: the ground is the
// same shapes as ever, painted. A room names its theme; one that does not is plain grey stone.
//   sky     top and bottom            stone, lit, ledge   ground, its lip, and thin ledges
//   weave   the pattern in the stone  trim   what grows or lies along the top of it
//   far, near   [thing, how many to a thousand pixels, size, height above the floor]
export const PLAIN = {
  sky: ['#cfced6', '#cfced6'],
  stone: '#777580',
  lit: '#a9a7b3',
  ledge: '#7b7b88',
  far: [],
  near: [],
};
export const THEMES = {
  dojo: { sky: ['#e9d9c4', '#d8c3a6'], stone: '#6d5342', lit: '#c39a6b', ledge: '#8a5f3e', weave: 'plank', far: [['screen', 3.4, 1]], near: [['lantern', 3, 1]] }, // prettier-ignore
  forest: { sky: ['#d5e4cd', '#b4cdb0'], stone: '#5d5240', lit: '#79a35a', ledge: '#77593a', weave: 'earth', trim: 'grass', far: [['pine', 9, 1.2]], near: [['tree', 4, 1.1]] }, // prettier-ignore
  swamp: { sky: ['#cfd8bd', '#a9b795'], stone: '#4f5240', lit: '#8a9a55', ledge: '#6b6044', weave: 'earth', trim: 'moss', far: [['tree', 5, 1.1]], near: [['willow', 3, 1.2], ['reed', 14, 1]] }, // prettier-ignore
  canyon: { sky: ['#f3dcb8', '#eab98a'], stone: '#9a5b3f', lit: '#d99c68', ledge: '#8a5a3a', weave: 'strata', far: [['mesa', 3, 1.3]], near: [['cactus', 3, 1]] }, // prettier-ignore
  town: { sky: ['#f0dfc0', '#e5bd8e'], stone: '#7a5a43', lit: '#c4966a', ledge: '#8d6442', weave: 'plank', far: [['mesa', 2, 1]], near: [['shopfront', 4, 1], ['cactus', 1, 0.8]] }, // prettier-ignore
  train: { sky: ['#e8d3b6', '#d79f78'], stone: '#5f3f38', lit: '#c98a55', ledge: '#74503f', weave: 'plank', far: [['mesa', 2.4, 0.9]], near: [['telegraph', 3, 1]], runs: 190 }, // prettier-ignore
  harbor: { sky: ['#cfe3ea', '#a5c8d4'], stone: '#5d5a5e', lit: '#a9a08e', ledge: '#80603f', weave: 'plank', far: [['sailboat', 3, 1.1], ['wave', 1, 1]], near: [['crane', 1.4, 1]] }, // prettier-ignore
  temple: { sky: ['#e6dcc6', '#cdbf9f'], stone: '#7e7259', lit: '#c3b184', ledge: '#8b7a55', weave: 'block', far: [['pagoda', 2.2, 1.1]], near: [['column', 5, 1]] }, // prettier-ignore
  rooftops: { sky: ['#c3c8e0', '#e3c6bf'], stone: '#565469', lit: '#8d8aa8', ledge: '#6b5a66', weave: 'brick', windows: true, far: [['skyline', 6, 1.2], ['moon', 0.4, 1]], near: [['chimney', 4, 1]] }, // prettier-ignore
  city: { sky: ['#b9bfd9', '#d9c9d6'], stone: '#4b4d60', lit: '#8890b0', ledge: '#5f6175', weave: 'brick', windows: true, far: [['skyline', 8, 1.6]], near: [['billboard', 1.6, 1], ['lamp', 3, 1]] }, // prettier-ignore
  cavern: { sky: ['#b3adc0', '#9a93ad'], stone: '#4d4858', lit: '#7f7894', ledge: '#665f73', weave: 'rock', far: [['stalactite', 9, 1.2], ['crystal', 4, 1]], near: [['stalactite', 5, 0.8]] }, // prettier-ignore
  mine: { sky: ['#cbb9a0', '#a68f74'], stone: '#54453b', lit: '#8f7458', ledge: '#7d5c3c', weave: 'rock', far: [['prop', 5, 1.1]], near: [['lantern', 3, 0.9]] }, // prettier-ignore
  snow: { sky: ['#e8eff7', '#c9d8e8'], stone: '#6f7d92', lit: '#f7fbff', ledge: '#7c7068', weave: 'block', trim: 'snow', far: [['mountain', 3, 1.3]], near: [['pine', 5, 1]], falls: '#ffffff' }, // prettier-ignore
  space: { sky: ['#8f93b8', '#b9a9c9'], stone: '#454a63', lit: '#7fb6c4', ledge: '#5b6687', weave: 'panel', far: [['star', 60, 1], ['planet', 1, 1]], near: [['antenna', 2, 1]] }, // prettier-ignore
  clockwork: { sky: ['#e0d2b4', '#c6ad83'], stone: '#5c4b3a', lit: '#c49a4a', ledge: '#8a6a34', weave: 'panel', far: [['gear', 4, 1.4]], near: [['gear', 3, 0.8], ['pipe', 2, 1]] }, // prettier-ignore
  castle: { sky: ['#d3d7e4', '#b9bccf'], stone: '#686878', lit: '#a5a5b8', ledge: '#77604a', weave: 'block', windows: true, far: [['keep', 2.4, 1.2]], near: [['banner', 3, 1]] }, // prettier-ignore
  circus: { sky: ['#f4e3d0', '#efc9b4'], stone: '#6a4358', lit: '#e2a24e', ledge: '#a34a4a', weave: 'stripe', far: [['tent', 2.2, 1.3], ['ferris', 0.7, 1]], near: [['bunting', 2.6, 1]] }, // prettier-ignore
  desert: { sky: ['#f7e7c4', '#f0cd95'], stone: '#b08a55', lit: '#e6c98a', ledge: '#96713f', weave: 'strata', trim: 'sand', far: [['pyramid', 1.8, 1.2], ['dune', 3, 1]], near: [['palm', 2.4, 1]] }, // prettier-ignore
  gym: { sky: ['#dfe3e6', '#c5cbd2'], stone: '#5a5560', lit: '#b98d5c', ledge: '#8d3a40', weave: 'plank', far: [['screen', 3, 1.1]], near: [['heavybag', 3, 1], ['poster', 3, 1]] }, // prettier-ignore
  library: { sky: ['#ddcbb0', '#c1a686'], stone: '#543d31', lit: '#a97b4c', ledge: '#6f4e35', weave: 'books', far: [['bookcase', 5, 1.2]], near: [['candle', 3, 1]] }, // prettier-ignore
  volcano: { sky: ['#e3b7a3', '#c9806b'], stone: '#3f3539', lit: '#d9713f', ledge: '#5e4844', weave: 'lava', far: [['volcano', 1.3, 1.4]], near: [['rock', 5, 1]], falls: '#ff9a52', rises: true }, // prettier-ignore
  garden: { sky: ['#e3ecd6', '#c5dbbd'], stone: '#6a6a5c', lit: '#8fb866', ledge: '#8b6a4a', weave: 'block', trim: 'grass', far: [['tree', 4, 1]], near: [['topiary', 3, 1], ['bunting', 1, 0.8]], falls: '#f4b9c6' }, // prettier-ignore
  sky: { sky: ['#bfd9f0', '#e6eef6'], stone: '#8d9ab5', lit: '#ffffff', ledge: '#a4b1ca', weave: 'cloud', trim: 'cloud', far: [['cloud', 6, 1.5]], near: [['cloud', 3, 0.9]] }, // prettier-ignore
  storm: { sky: ['#98a0b4', '#b8b4bd'], stone: '#4c505f', lit: '#8791a8', ledge: '#6a5a50', weave: 'block', far: [['cloud', 7, 1.7], ['keep', 1, 1]], near: [['tree', 1.6, 0.9]], falls: '#dfe8f5', slant: true }, // prettier-ignore
};
// What there is to shoot at, by theme.
export const TARGETS = {
  harbor: 'float',
  train: 'bottle',
  town: 'bottle',
  canyon: 'bottle',
  mine: 'lamp',
  circus: 'balloon',
  sky: 'balloon',
  garden: 'apple',
  forest: 'apple',
  swamp: 'lamp',
  castle: 'shield',
  temple: 'gong',
  space: 'light',
  clockwork: 'gong',
};
