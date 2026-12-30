import { c } from './canvas.js';
import { TAU } from './math.js';
import { game, world } from './state.js';
import { view } from './view.js';

// What a room is made of and what is behind it. Nothing here can be touched: the ground is the
// same shapes as ever, painted. A room names its theme; one that does not is plain grey stone.
//   sky     top and bottom            stone, lit, ledge   ground, its lip, and thin ledges
//   weave   the pattern in the stone  trim   what grows or lies along the top of it
//   far, near   [thing, how many to a thousand pixels, size, height above the floor]
const plain = { sky: ['#cfced6', '#cfced6'], stone: '#777580', lit: '#a9a7b3', ledge: '#7b7b88', far: [], near: [] };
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
export const theme = () => (!world?.endless && THEMES[world?.theme]) || plain;

// ---------------------------------------------------------------- the pattern in the stone
const weaves = new Map();
export function stoneFill() {
  const t = theme();
  if (!t.weave) return t.stone;
  if (weaves.has(world.theme)) return weaves.get(world.theme);
  const o = document.createElement('canvas');
  o.width = o.height = 80;
  const g = o.getContext('2d'),
    ink = (a) => `rgba(20,14,20,${a})`,
    pale = (a) => `rgba(255,246,228,${a})`,
    bar = (x, y, w, h, fill) => ((g.fillStyle = fill), g.fillRect(x, y, w, h));
  bar(0, 0, 80, 80, t.stone);
  const kinds = {
    plank() {
      for (let y = 0; y < 80; y += 16) {
        bar(0, y, 80, 1.5, ink(0.28));
        bar(((y / 16) * 33) % 80, y, 1.5, 16, ink(0.26));
        bar(0, y + 6, 80, 1, pale(0.05));
        bar((y * 3 + 8) % 80, y + 4, 2, 2, ink(0.3));
      }
    },
    brick() {
      for (let y = 0; y < 80; y += 10) {
        bar(0, y, 80, 1.2, ink(0.22));
        for (let x = (y / 10) % 2 ? 10 : 0; x < 80; x += 20) bar(x, y, 1.2, 10, ink(0.22));
      }
      for (const [x, y] of [[21, 11], [51, 41], [1, 61], [31, 71]]) bar(x, y, 18, 8, pale(0.06)); // prettier-ignore
    },
    block() {
      for (let y = 0; y < 80; y += 20) {
        bar(0, y, 80, 1.6, ink(0.2));
        bar(0, y + 1.6, 80, 1, pale(0.09));
        for (let x = (y / 20) % 2 ? 20 : 0; x < 80; x += 40) bar(x, y, 1.6, 20, ink(0.2));
      }
    },
    panel() {
      bar(0, 0, 80, 1.5, ink(0.35));
      bar(0, 0, 1.5, 80, ink(0.35));
      bar(40, 0, 1, 80, ink(0.16));
      bar(0, 40, 80, 1, ink(0.16));
      for (const x of [5, 73]) for (const y of [5, 73]) bar(x, y, 2.4, 2.4, pale(0.3));
    },
    strata() {
      for (const [y, h, a] of [[6, 5, 0.14], [22, 9, 0.1], [40, 3, 0.2], [52, 12, 0.08], [71, 4, 0.16]]) bar(0, y, 80, h, ink(a)); // prettier-ignore
      bar(0, 33, 80, 3, pale(0.1));
    },
    stripe() {
      for (let x = 0; x < 80; x += 40) bar(x, 0, 20, 80, pale(0.09));
    },
    books() {
      let x = 0;
      const spines = ['#7c3b3b', '#3f5b57', '#8a6a34', '#4b4668', '#6b4a35', '#2f4a63'];
      for (let y = 0; y < 80; y += 26.67)
        for (x = 0; x < 80;) {
          const w = 5 + ((x * 7 + y * 3) % 6);
          bar(x, y + 5 + ((x * 5) % 4), w - 1, 20, spines[Math.floor(x * 3 + y) % 6]);
          x += w;
        }
      for (let y = 0; y < 80; y += 26.67) bar(0, y, 80, 3.5, '#3c2b22');
    },
    earth() {
      for (let i = 0; i < 26; i++)
        bar((i * 37) % 78, (i * 53) % 78, 2 + (i % 4), 1.6 + (i % 3), i % 3 ? ink(0.14) : pale(0.09));
    },
    rock() {
      g.strokeStyle = ink(0.2);
      g.lineWidth = 1.4;
      for (const p of [
        [
          [0, 14],
          [18, 22],
          [30, 10],
          [80, 14],
        ],
        [
          [18, 22],
          [24, 46],
          [0, 54],
        ],
        [
          [24, 46],
          [58, 40],
          [80, 54],
        ],
        [
          [58, 40],
          [50, 80],
        ],
        [
          [24, 46],
          [20, 80],
        ],
      ]) {
        // prettier-ignore
        g.beginPath();
        for (const [x, y] of p) g.lineTo(x, y);
        g.stroke();
      }
    },
    lava() {
      kinds.rock();
      g.strokeStyle = 'rgba(255,120,50,.38)';
      g.lineWidth = 1.6;
      g.beginPath();
      for (const [x, y] of [[0, 54], [24, 46], [58, 40], [80, 54]]) g.lineTo(x, y); // prettier-ignore
      g.stroke();
    },
    cloud() {
      for (let i = 0; i < 9; i++) {
        g.fillStyle = pale(0.12);
        g.beginPath();
        g.arc((i * 31) % 80, (i * 47) % 80, 10 + (i % 3) * 3, 0, TAU);
        g.fill();
      }
    },
  };
  kinds[t.weave]();
  const made = c.createPattern(o, 'repeat');
  weaves.set(world.theme, made);
  return made;
}

// ---------------------------------------------------------------- what stands behind
// Each is drawn once, onto a layer, in one colour or near it: (g, x, floor, size, dice, ink).
const poly = (g, ...pts) => {
  g.beginPath();
  for (const [x, y] of pts) g.lineTo(x, y);
  g.closePath();
  g.fill();
};
const round = (g, x, y, r, ry = r) => {
  g.beginPath();
  g.ellipse(x, y, r, ry, 0, 0, TAU);
  g.fill();
};
const rod = (g, x1, y1, x2, y2, w) => {
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
};
const THINGS = {
  mountain: (g, x, f, s, r) => {
    const h = (260 + r() * 260) * s,
      w = h * 0.9;
    poly(g, [x - w, f], [x - w * 0.2, f - h * 0.8], [x, f - h], [x + w * 0.3, f - h * 0.66], [x + w, f]);
    g.save();
    g.globalAlpha *= 0.9;
    g.fillStyle = 'rgba(255,255,255,.55)';
    poly(
      g,
      [x - w * 0.2, f - h * 0.8],
      [x, f - h],
      [x + w * 0.22, f - h * 0.76],
      [x + w * 0.05, f - h * 0.7],
      [x - w * 0.08, f - h * 0.76],
    );
    g.restore();
  },
  mesa: (g, x, f, s, r) => {
    const h = (150 + r() * 230) * s,
      w = (90 + r() * 130) * s;
    poly(
      g,
      [x - w * 1.3, f],
      [x - w, f - h * 0.55],
      [x - w * 0.86, f - h],
      [x + w * 0.8, f - h],
      [x + w, f - h * 0.5],
      [x + w * 1.4, f],
    );
  },
  dune: (g, x, f, s, r) => round(g, x, f + 30, (240 + r() * 200) * s, (70 + r() * 60) * s),
  pyramid: (g, x, f, s, r) => {
    const h = (160 + r() * 220) * s;
    poly(g, [x - h * 0.95, f], [x, f - h], [x + h * 0.95, f]);
    g.fillStyle = 'rgba(60,30,10,.14)';
    poly(g, [x, f - h], [x + h * 0.95, f], [x + h * 0.2, f]);
  },
  volcano: (g, x, f, s, r) => {
    const h = (320 + r() * 140) * s;
    poly(g, [x - h, f], [x - h * 0.16, f - h], [x + h * 0.14, f - h * 0.97], [x + h, f]);
    g.fillStyle = 'rgba(255,120,50,.5)';
    poly(
      g,
      [x - h * 0.14, f - h * 0.98],
      [x + h * 0.12, f - h * 0.95],
      [x + h * 0.16, f - h * 0.6],
      [x + h * 0.04, f - h * 0.78],
      [x - h * 0.03, f - h * 0.42],
      [x - h * 0.06, f - h * 0.8],
    );
    for (let i = 0; i < 5; i++) {
      g.fillStyle = 'rgba(70,50,56,.16)';
      round(g, x + i * 24, f - h - 26 - i * 30, 30 + i * 11);
    }
  },
  pine: (g, x, f, s, r) => {
    const h = (150 + r() * 210) * s;
    for (let i = 0; i < 4; i++) {
      const y = f - h * (0.16 + i * 0.2),
        w = h * (0.25 - i * 0.05);
      poly(g, [x - w, y], [x, y - h * 0.34], [x + w, y]);
    }
    g.fillRect(x - 4 * s, f - h * 0.2, 8 * s, h * 0.2);
  },
  tree: (g, x, f, s, r) => {
    const h = (190 + r() * 180) * s;
    g.fillRect(x - 8 * s, f - h * 0.7, 16 * s, h * 0.7);
    for (let i = 0; i < 7; i++)
      round(g, x + (r() - 0.5) * h * 0.6, f - h * (0.62 + r() * 0.34), h * (0.14 + r() * 0.08));
  },
  willow: (g, x, f, s, r) => {
    THINGS.tree(g, x, f, s, r);
    for (let i = -6; i <= 6; i++) rod(g, x + i * 12 * s, f - 170 * s, x + i * 15 * s, f - (40 + r() * 60) * s, 3);
  },
  reed: (g, x, f, s, r) => {
    const h = 40 + r() * 60;
    rod(g, x, f, x + (r() - 0.5) * 16, f - h, 2);
    round(g, x + (r() - 0.5) * 10, f - h, 3, 9);
  },
  palm: (g, x, f, s, r) => {
    const h = (150 + r() * 90) * s,
      lean = (r() - 0.5) * 60;
    g.lineWidth = 9 * s;
    g.beginPath();
    g.moveTo(x, f);
    g.quadraticCurveTo(x, f - h * 0.6, x + lean, f - h);
    g.stroke();
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * (0.02 + i * 0.16);
      g.lineWidth = 7 * s;
      g.beginPath();
      g.moveTo(x + lean, f - h);
      g.quadraticCurveTo(
        x + lean + Math.cos(a) * 40,
        f - h + Math.sin(a) * 44,
        x + lean + Math.cos(a) * 82,
        f - h + Math.sin(a) * 26 + 20,
      );
      g.stroke();
    }
  },
  cactus: (g, x, f, s, r) => {
    const h = (70 + r() * 60) * s;
    g.lineCap = 'round';
    rod(g, x, f, x, f - h, 15 * s);
    for (const side of [-1, 1]) {
      rod(g, x, f - h * (0.4 + r() * 0.2), x + side * 22 * s, f - h * 0.5, 9 * s);
      rod(g, x + side * 22 * s, f - h * 0.5, x + side * 22 * s, f - h * 0.85, 9 * s);
    }
  },
  topiary: (g, x, f, s) => {
    rod(g, x, f, x, f - 90 * s, 7);
    round(g, x, f - 60 * s, 34 * s);
    round(g, x, f - 112 * s, 24 * s);
    round(g, x, f - 148 * s, 14 * s);
  },
  rock: (g, x, f, s, r) =>
    poly(
      g,
      [x - 50 * s, f],
      [x - 34 * s, f - 60 * s * (0.5 + r())],
      [x + 8, f - 90 * s * (0.5 + r())],
      [x + 46 * s, f - 30],
      [x + 60 * s, f],
    ),
  shopfront: (g, x, f, s, r) => {
    const w = (130 + r() * 60) * s,
      h = (130 + r() * 80) * s;
    g.fillRect(x - w / 2, f - h, w, h);
    poly(
      g,
      [x - w * 0.3, f - h],
      [x - w * 0.3, f - h - 34],
      [x, f - h - 48],
      [x + w * 0.3, f - h - 34],
      [x + w * 0.3, f - h],
    );
    poly(
      g,
      [x - w * 0.62, f - h * 0.46],
      [x + w * 0.62, f - h * 0.46],
      [x + w * 0.54, f - h * 0.58],
      [x - w * 0.54, f - h * 0.58],
    );
    g.fillStyle = 'rgba(255,240,200,.45)';
    g.fillRect(x - w * 0.36, f - h * 0.88, w * 0.2, h * 0.2);
    g.fillRect(x + w * 0.16, f - h * 0.88, w * 0.2, h * 0.2);
    g.fillRect(x - 14, f - h * 0.4, 28, h * 0.4);
  },
  telegraph: (g, x, f, s) => {
    rod(g, x, f, x, f - 260 * s, 7);
    rod(g, x - 34, f - 236 * s, x + 34, f - 236 * s, 5);
    g.lineWidth = 1.4;
    for (const o of [-30, 30]) {
      g.beginPath();
      g.moveTo(x + o, f - 240 * s);
      g.quadraticCurveTo(x + o + 170, f - 190 * s, x + o + 340, f - 240 * s);
      g.stroke();
    }
  },
  sailboat: (g, x, f, s, r) => {
    const k = (0.7 + r() * 0.8) * s,
      y = f - 30 - r() * 60;
    poly(g, [x - 70 * k, y - 16 * k], [x + 80 * k, y - 16 * k], [x + 54 * k, y + 12 * k], [x - 52 * k, y + 12 * k]);
    rod(g, x, y - 10, x, y - 170 * k, 4);
    poly(g, [x + 5, y - 165 * k], [x + 66 * k, y - 34 * k], [x + 5, y - 28 * k]);
    poly(g, [x - 5, y - 140 * k], [x - 50 * k, y - 34 * k], [x - 5, y - 28 * k]);
  },
  wave: (g, x, f) => {
    for (let k = 0; k < 3; k++) for (let i = -8; i < 9; i++) round(g, x + i * 130 + k * 44, f + 8 - k * 15, 78, 15);
  },
  crane: (g, x, f, s) => {
    rod(g, x, f, x, f - 330 * s, 12);
    rod(g, x - 60, f - 320 * s, x + 210 * s, f - 350 * s, 9);
    rod(g, x, f - 380 * s, x + 190 * s, f - 348 * s, 3);
    rod(g, x, f - 380 * s, x - 56, f - 320 * s, 3);
    rod(g, x + 180 * s, f - 348 * s, x + 180 * s, f - 200 * s, 2);
    g.fillRect(x + 160 * s, f - 200 * s, 40, 34);
  },
  column: (g, x, f, s) => {
    g.fillRect(x - 16 * s, f - 300 * s, 32 * s, 300 * s);
    g.fillRect(x - 26 * s, f - 312 * s, 52 * s, 14);
    g.fillRect(x - 24 * s, f - 14, 48 * s, 14);
    g.fillStyle = 'rgba(40,30,10,.12)';
    for (const o of [-8, 0, 8]) g.fillRect(x + o * s, f - 296 * s, 2.4, 280 * s);
  },
  pagoda: (g, x, f, s, r) => {
    const n = 3 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const w = (120 - i * 16) * s,
        y = f - i * 74 * s;
      g.fillRect(x - w * 0.6, y - 74 * s, w * 1.2, 74 * s);
      g.beginPath();
      g.moveTo(x - w * 1.12, y - 62 * s);
      g.quadraticCurveTo(x - w * 0.6, y - 72 * s, x - w * 0.5, y - 94 * s);
      g.lineTo(x + w * 0.5, y - 94 * s);
      g.quadraticCurveTo(x + w * 0.6, y - 72 * s, x + w * 1.12, y - 62 * s);
      g.fill();
    }
    rod(g, x, f - n * 74 * s, x, f - n * 74 * s - 60, 4);
  },
  skyline: (g, x, f, s, r) => {
    const w = (50 + r() * 70) * s,
      h = (160 + r() * 300) * s;
    g.fillRect(x - w / 2, f - h, w, h);
    if (r() < 0.4) rod(g, x, f - h, x, f - h - 40, 3);
    g.fillStyle = 'rgba(255,232,170,.5)';
    for (let y = f - h + 14; y < f - 20; y += 22)
      for (let q = x - w / 2 + 8; q < x + w / 2 - 10; q += 16) if (r() < 0.42) g.fillRect(q, y, 7, 10);
  },
  moon: (g, x, f, s) => {
    g.fillStyle = 'rgba(255,248,226,.85)';
    round(g, x, f - 520, 58 * s);
    g.fillStyle = 'rgba(210,200,180,.4)';
    round(g, x + 18, f - 530, 12);
    round(g, x - 16, f - 504, 8);
  },
  chimney: (g, x, f, s, r) => {
    const h = (70 + r() * 90) * s;
    g.fillRect(x - 14, f - h, 28, h);
    g.fillRect(x - 18, f - h - 8, 36, 10);
    g.save();
    g.globalAlpha *= 0.4;
    for (let i = 0; i < 4; i++) round(g, x + i * 9, f - h - 26 - i * 24, 11 + i * 6);
    g.restore();
  },
  billboard: (g, x, f, s, r) => {
    rod(g, x - 50, f, x - 50, f - 240 * s, 6);
    rod(g, x + 50, f, x + 50, f - 240 * s, 6);
    g.fillRect(x - 84, f - 330 * s, 168, 92);
    g.fillStyle = 'rgba(255,240,214,.5)';
    g.fillRect(x - 76, f - 322 * s, 152, 76);
    g.fillStyle = 'rgba(60,40,60,.5)';
    g.font = '900 24px ui-monospace,monospace';
    g.textAlign = 'center';
    g.fillText(['NOODLES', 'HOTEL', 'SWORDS', 'ICE', 'NO EXIT'][Math.floor(r() * 5)], x, f - 276 * s);
  },
  lamp: (g, x, f) => {
    rod(g, x, f, x, f - 150, 5);
    rod(g, x, f - 150, x + 24, f - 154, 4);
    g.fillStyle = 'rgba(255,236,180,.7)';
    round(g, x + 26, f - 146, 8);
    g.fillStyle = 'rgba(255,236,180,.16)';
    poly(g, [x + 18, f - 144], [x + 34, f - 144], [x + 70, f], [x - 20, f]);
  },
  stalactite: (g, x, f, s, r, ink, top) => {
    const h = (60 + r() * 190) * s,
      w = (14 + r() * 26) * s;
    poly(g, [x - w, top], [x + w, top], [x + 2, top + h]);
    if (r() < 0.5) poly(g, [x + 30 - w, f], [x + 30 + w, f], [x + 30, f - h * 0.7]);
  },
  crystal: (g, x, f, s, r) => {
    g.save();
    g.fillStyle = r() < 0.5 ? 'rgba(130,200,214,.5)' : 'rgba(196,150,220,.5)';
    for (let i = -2; i <= 2; i++) {
      const h = (90 - Math.abs(i) * 22) * s * (0.7 + r() * 0.6),
        q = x + i * 17;
      poly(g, [q - 9, f], [q + i * 8 - 7, f - h], [q + i * 9, f - h - 13], [q + i * 8 + 8, f - h], [q + 10, f]);
    }
    g.restore();
  },
  prop: (g, x, f, s, r, ink, top) => {
    g.fillRect(x - 66, top, 14, f - top);
    g.fillRect(x + 52, top, 14, f - top);
    for (let y = f - 170; y > top; y -= 230) {
      g.fillRect(x - 78, y, 156, 15);
      rod(g, x - 59, y + 44, x - 24, y + 8, 8);
      rod(g, x + 59, y + 44, x + 24, y + 8, 8);
    }
  },
  star: (g, x, f, s, r, ink, top) => {
    g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`;
    const y = top + r() * (f - top),
      q = 1 + r() * 2.4;
    g.fillRect(x, y, q, q);
  },
  planet: (g, x, f, s, r) => {
    const R = (70 + r() * 70) * s,
      y = f - 380 - r() * 100;
    round(g, x, y, R);
    g.fillStyle = 'rgba(255,240,230,.16)';
    round(g, x - R * 0.22, y - R * 0.24, R * 0.7);
    g.strokeStyle = 'rgba(255,240,230,.42)';
    g.lineWidth = 6;
    g.beginPath();
    g.ellipse(x, y, R * 1.7, R * 0.36, -0.3, 0.1, Math.PI - 0.1);
    g.stroke();
  },
  antenna: (g, x, f, s) => {
    rod(g, x, f, x, f - 170 * s, 5);
    g.beginPath();
    g.arc(x + 22, f - 186 * s, 40, 0.5, 3.4);
    g.fill();
    rod(g, x + 22, f - 186 * s, x + 44, f - 214 * s, 3);
  },
  gear: (g, x, f, s, r) => {
    const R = (56 + r() * 74) * s,
      y = f - 90 - r() * 420;
    g.beginPath();
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * TAU,
        q = i % 4 < 2 ? R : R * 0.86;
      g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    g.arc(x, y, R * 0.42, TAU, 0, true);
    g.fill();
    for (let i = 0; i < 5; i++)
      rod(g, x, y, x + Math.cos((i / 5) * TAU) * R * 0.6, y + Math.sin((i / 5) * TAU) * R * 0.6, 8);
  },
  pipe: (g, x, f, s, r, ink, top) => {
    rod(g, x, f, x, f - 200, 20);
    rod(g, x, f - 200, x + 120, f - 200, 20);
    rod(g, x + 120, f - 200, x + 120, top, 20);
    for (const y of [60, 140]) g.fillRect(x - 14, f - y, 28, 8);
  },
  keep: (g, x, f, s, r) => {
    const h = (240 + r() * 160) * s;
    for (const [o, w, k] of [
      [-100, 44, 0.8],
      [0, 80, 0.62],
      [100, 44, 1],
    ]) {
      // prettier-ignore
      g.fillRect(x + (o - w / 2) * s, f - h * k, w * s, h * k);
      for (let i = 0; i < 4; i++) g.fillRect(x + (o - w / 2 + (i * w) / 3.6) * s, f - h * k - 14, w * 0.16 * s, 15);
    }
    poly(g, [x + 74 * s, f - h], [x + 100 * s, f - h - 80 * s], [x + 126 * s, f - h]);
  },
  banner: (g, x, f, s, r, ink, top) => {
    const y = top + 40 + r() * 160;
    g.save();
    g.fillStyle = ['rgba(150,50,60,.5)', 'rgba(60,80,140,.5)'][Math.floor(r() * 2)];
    poly(g, [x - 24, y], [x + 24, y], [x + 24, y + 140], [x, y + 116], [x - 24, y + 140]);
    g.restore();
    g.fillRect(x - 32, y - 6, 64, 6);
  },
  tent: (g, x, f, s, r) => {
    const w = (130 + r() * 80) * s,
      h = w * 1.25;
    poly(g, [x - w, f], [x - w, f - h * 0.42], [x, f - h], [x + w, f - h * 0.42], [x + w, f]);
    g.fillStyle = 'rgba(255,244,230,.4)';
    for (const o of [-0.66, 0, 0.66])
      poly(
        g,
        [x + w * (o - 0.13), f],
        [x + w * (o - 0.13), f - h * 0.46],
        [x, f - h],
        [x + w * (o + 0.13), f - h * 0.46],
        [x + w * (o + 0.13), f],
      );
    rod(g, x, f - h, x, f - h - 30, 3);
    poly(g, [x, f - h - 30], [x + 26, f - h - 22], [x, f - h - 14]);
  },
  ferris: (g, x, f) => {
    g.lineWidth = 5;
    g.beginPath();
    g.arc(x, f - 210, 160, 0, TAU);
    g.stroke();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      rod(g, x, f - 210, x + Math.cos(a) * 160, f - 210 + Math.sin(a) * 160, 2);
      g.fillRect(x + Math.cos(a) * 160 - 12, f - 210 + Math.sin(a) * 160, 24, 18);
    }
    rod(g, x, f - 210, x - 80, f, 8);
    rod(g, x, f - 210, x + 80, f, 8);
  },
  bunting: (g, x, f, s, r, ink, top) => {
    const y = top + 60 + r() * 120;
    g.save();
    for (let i = 0; i < 14; i++) {
      const q = x + i * 26,
        z = y + Math.sin((i / 13) * Math.PI) * 44;
      g.fillStyle = ['rgba(200,70,70,.6)', 'rgba(240,190,90,.65)', 'rgba(80,140,150,.6)'][i % 3];
      poly(g, [q, z], [q + 20, z], [q + 10, z + 24]);
    }
    g.restore();
  },
  cloud: (g, x, f, s, r, ink, top) => {
    const y = top + 40 + r() * (f - top - 160);
    g.fillStyle = 'rgba(255,255,255,.6)';
    for (let i = 0; i < 6; i++)
      round(g, x + (i - 2.5) * 34 * s, y + Math.abs(i - 2.5) * 7 * s, (36 - Math.abs(i - 2.5) * 6) * s);
  },
  screen: (g, x, f, s) => {
    const w = 190 * s,
      h = 230 * s;
    g.fillStyle = 'rgba(255,250,238,.5)';
    g.fillRect(x - w / 2, f - h, w, h);
    for (let i = 0; i <= 4; i++) g.strokeRect(x - w / 2 + (i * w) / 4 - 0.5, f - h, 1, h);
    g.lineWidth = 3;
    for (const k of [0, 0.33, 0.66, 1]) rod(g, x - w / 2, f - h * k, x + w / 2, f - h * k, 3);
  },
  lantern: (g, x, f, s, r, ink, top) => {
    const y = top + 60 + r() * 220;
    rod(g, x, top, x, y, 1.6);
    g.fillStyle = 'rgba(214,92,60,.65)';
    round(g, x, y + 20, 17 * s, 22 * s);
    g.fillStyle = 'rgba(255,220,150,.5)';
    round(g, x, y + 20, 9 * s, 14 * s);
  },
  heavybag: (g, x, f, s, r, ink, top) => {
    const y = f - 210 - r() * 60;
    rod(g, x, top, x, y, 2);
    g.beginPath();
    g.roundRect(x - 19, y, 38, 104, 12);
    g.fill();
  },
  poster: (g, x, f, s, r) => {
    const y = f - 260 - r() * 100;
    g.fillStyle = 'rgba(255,246,226,.6)';
    g.fillRect(x - 34, y, 68, 92);
    g.fillStyle = 'rgba(150,40,50,.6)';
    g.font = '900 13px ui-monospace,monospace';
    g.textAlign = 'center';
    g.fillText('TONIGHT', x, y + 20);
    round(g, x - 11, y + 50, 9);
    round(g, x + 11, y + 50, 9);
    g.fillRect(x - 24, y + 74, 48, 5);
  },
  bookcase: (g, x, f, s, r) => {
    const w = 150 * s,
      h = 360 * s;
    g.fillRect(x - w / 2, f - h, w, h);
    for (let y = f - h + 10; y < f - 30; y += 46)
      for (let q = x - w / 2 + 8; q < x + w / 2 - 12; q += 9 + r() * 5) {
        g.fillStyle = ['rgba(150,70,60,.5)', 'rgba(80,110,100,.5)', 'rgba(170,130,70,.5)', 'rgba(90,80,120,.5)'][
          Math.floor(r() * 4)
        ];
        const k = 26 + r() * 10;
        g.fillRect(q, y + 40 - k, 8, k);
      }
  },
  candle: (g, x, f, s, r, ink, top) => {
    const y = top + 100 + r() * 140;
    rod(g, x, top, x, y, 2);
    rod(g, x - 40, y, x + 40, y, 4);
    for (const o of [-38, 0, 38]) {
      g.fillStyle = 'rgba(255,248,230,.8)';
      g.fillRect(x + o - 3, y - 18, 6, 18);
      g.fillStyle = 'rgba(255,190,80,.9)';
      round(g, x + o, y - 23, 3, 6);
    }
  },
};
const mix = (a, b, k) => {
  const at = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * k)).join()})`;
};
// Two layers, painted once for a room and slid past at different speeds.
const DEPTH = [0.35, 0.7];
let painted = { room: null, layers: [] };
function paintLayers() {
  const t = theme(),
    f = world.playfield;
  painted = { room: world, layers: [] };
  let seed = 7;
  for (const ch of world.name || '') seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const dice = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  [t.far, t.near].forEach((list, n) => {
    if (!list.length) return painted.layers.push(null);
    const o = document.createElement('canvas'),
      sharp = view.phone ? 0.6 : 0.8,
      w = Math.min(2600, view.w + (f.width - view.w) * DEPTH[n] + 300 + (t.runs ? 900 : 0)),
      h = Math.min(1500, view.h + Math.max(0, f.height - view.h) * DEPTH[n] + 120);
    o.width = Math.max(1, w * sharp);
    o.height = Math.max(1, h * sharp);
    const g = o.getContext('2d');
    g.scale(sharp, sharp);
    const ink = mix(t.sky[1], t.stone, n ? 0.34 : 0.17);
    for (const [kind, many, size] of list) {
      const count = Math.max(1, Math.round((many * w) / 1000));
      for (let i = 0; i < count; i++) {
        g.fillStyle = g.strokeStyle = ink;
        g.globalAlpha = 1;
        THINGS[kind](g, ((i + 0.2 + dice() * 0.6) / count) * w, h - 60, size, dice, ink, 0);
      }
    }
    g.fillStyle = ink;
    if (!['space', 'sky'].includes(world.theme)) g.fillRect(0, h - 62, w, 70);
    painted.layers.push({ o, w, h });
  });
}
export function drawBackdrop() {
  const t = theme(),
    f = world.playfield;
  if (t === plain || world.endless) {
    c.fillStyle = plain.sky[0];
    c.fillRect(f.x, f.y, f.width, f.height - 10);
    return;
  }
  const light = c.createLinearGradient(0, f.y, 0, f.y + f.height);
  light.addColorStop(0, t.sky[0]);
  light.addColorStop(1, t.sky[1]);
  c.save();
  c.beginPath();
  c.rect(f.x, f.y, f.width, f.height - 10);
  c.clip();
  c.fillStyle = light;
  c.fillRect(f.x, f.y, f.width, f.height);
  if (painted.room !== world) paintLayers();
  painted.layers.forEach((layer, n) => {
    if (!layer) return;
    const k = 1 - DEPTH[n],
      drift = t.runs ? ((game.worldTime * t.runs * DEPTH[n]) % 900) : 0, // prettier-ignore
      x = f.x + (game.cameraX - f.x) * k - 100 - drift,
      foot = f.y + f.height + Math.min(0, game.cameraY + view.h - view.pad - f.y - f.height) * k;
    c.drawImage(layer.o, x, foot - layer.h, layer.w, layer.h);
  });
  c.restore();
}
// Snow, embers, petals, rain: cheap, and always going the same way.
export function drawWeather() {
  const t = theme();
  if (!t.falls || world.endless) return;
  c.fillStyle = c.strokeStyle = t.falls;
  c.lineWidth = 1.2;
  c.globalAlpha = t.slant ? 0.5 : 0.8;
  const speed = t.slant ? 620 : t.rises ? -46 : 38;
  for (let i = 0; i < 46; i++) {
    const w = view.w + 60,
      h = view.h + 60,
      x = ((((i * 197.3 + Math.sin(game.worldTime * 0.7 + i) * 16 - game.cameraX + (t.slant ? game.worldTime * -160 : 0)) % w) + w) % w) + game.cameraX - 30, // prettier-ignore
      y =
        ((((i * 113.7 + game.worldTime * speed * (0.7 + (i % 5) * 0.14) - game.cameraY) % h) + h) % h) +
        game.cameraY -
        30;
    if (t.slant) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - 5, y + 20);
      c.stroke();
    } else c.fillRect(x, y, 1.6 + (i % 3) * 0.8, 1.6 + (i % 3) * 0.8);
  }
  c.globalAlpha = 1;
}
// Lit windows in anything big enough to have rooms in it.
export function drawWindows(s) {
  const b = s.bounds,
    w = b.maxX - b.minX,
    h = b.maxY - b.minY;
  if (!theme().windows || w < 90 || h < 90 || s.poly.length !== 4 || w > 700) return;
  const cols = Math.floor((w - 24) / 46);
  for (let y = b.minY + 26; y < Math.min(b.maxY - 34, b.minY + 700); y += 54)
    for (let i = 0; i < cols; i++) {
      const x = b.minX + (w - cols * 46) / 2 + i * 46 + 14,
        on = Math.imul(Math.round(x) ^ Math.round(y * 3), 2654435761) >>> 28 > 6;
      c.fillStyle = on ? 'rgba(255,222,150,.62)' : 'rgba(20,18,34,.3)';
      c.fillRect(x, y, 18, 25);
      c.fillStyle = 'rgba(24,18,28,.45)';
      c.fillRect(x + 8, y, 2, 25);
      c.fillRect(x, y + 11, 18, 2);
    }
}
// What grows, settles or drips along the top edge of the ground.
export function drawTrim() {
  const t = theme();
  if (!t.trim || world.endless) return;
  const left = game.cameraX - 40,
    right = game.cameraX + view.w + 40;
  for (const e of world.edges) {
    if (e.x > right || e.x + e.w < left) continue;
    const from = Math.max(e.x, left),
      to = Math.min(e.x + e.w, right);
    if (t.trim === 'snow' || t.trim === 'sand' || t.trim === 'cloud') {
      c.fillStyle = t.lit;
      const r = t.trim === 'cloud' ? 9 : 5;
      for (let x = Math.ceil(from / 14) * 14; x < to - 4; x += 14) {
        c.beginPath();
        c.ellipse(x + 2, e.y + 3, 10, r - ((x / 14) % 3 ? 0 : 2), 0, 0, TAU);
        c.fill();
      }
      continue;
    }
    c.strokeStyle = t.trim === 'moss' ? '#7f8f4a' : '#6b9a4c';
    c.lineWidth = 1.8;
    c.beginPath();
    for (let x = Math.ceil(from / 7) * 7; x < to; x += 7) {
      const q = Math.sin(x * 12.9) * 3;
      if (t.trim === 'moss') {
        c.moveTo(x, e.y + 2);
        c.lineTo(x + q * 0.4, e.y + 8 + Math.abs(q) * 3);
      } else {
        c.moveTo(x, e.y + 2);
        c.lineTo(x + q + Math.sin(game.worldTime * 1.6 + x * 0.05) * 1.4, e.y - 4 - Math.abs(q));
      }
    }
    c.stroke();
  }
}

// ---------------------------------------------------------------- props
// Set pieces that make a shape into something: [kind, x, y, w, h], in pixels, measured from the top left.
const PROPS = {
  // A crown of leaves.
  leaves(x, y, w, h) {
    const sway = Math.sin(game.worldTime * 1.1 + x) * 2;
    for (const [ink, grow, dy] of [
      ['#3f6b41', 1, 4],
      ['#578a50', 0.86, -2],
      ['#76a85f', 0.52, -h * 0.16],
    ]) {
      // prettier-ignore
      c.fillStyle = ink;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        c.beginPath();
        c.arc(
          x + w / 2 + Math.cos(a) * w * 0.33 * grow + sway * (1 - i * 0.1),
          y + h / 2 + Math.sin(a) * h * 0.3 * grow + dy,
          Math.min(w, h) * 0.24 * grow + 5,
          0,
          TAU,
        );
        c.fill();
      }
      c.beginPath();
      c.ellipse(x + w / 2 + sway, y + h / 2 + dy, w * 0.36 * grow, h * 0.34 * grow, 0, 0, TAU);
      c.fill();
    }
  },
  bark(x, y, w, h) {
    c.fillStyle = '#5f4630';
    c.fillRect(x, y, w, h);
    c.strokeStyle = 'rgba(20,12,6,.35)';
    c.lineWidth = 1.6;
    for (let i = 1; i < w / 8; i++) {
      c.beginPath();
      c.moveTo(x + i * 8, y);
      for (let q = y; q < y + h; q += 22) c.lineTo(x + i * 8 + Math.sin(q * 0.07 + i) * 2.6, q);
      c.stroke();
    }
  },
  sail(x, y, w, h) {
    const puff = 14 + Math.sin(game.worldTime * 1.3 + x) * 5;
    c.fillStyle = 'rgba(247,240,224,.9)';
    c.strokeStyle = 'rgba(110,86,58,.7)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + w, y);
    c.quadraticCurveTo(x + w + puff, y + h / 2, x + w, y + h);
    c.lineTo(x, y + h);
    c.quadraticCurveTo(x + puff, y + h / 2, x, y);
    c.fill();
    c.stroke();
    for (let i = 1; i < 4; i++) {
      c.globalAlpha = 0.35;
      c.beginPath();
      c.moveTo(x + (w * i) / 4, y);
      c.quadraticCurveTo(x + (w * i) / 4 + puff, y + h / 2, x + (w * i) / 4, y + h);
      c.stroke();
      c.globalAlpha = 1;
    }
  },
  pole(x, y, w, h) {
    c.fillStyle = '#6a4a2f';
    c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(255,236,200,.16)';
    c.fillRect(x + 1.5, y, w * 0.25, h);
  },
  hull(x, y, w, h) {
    c.fillStyle = '#5a3a27';
    c.beginPath();
    c.moveTo(x - 34, y - 26);
    c.lineTo(x + 14, y);
    c.lineTo(x + w - 14, y);
    c.lineTo(x + w + 60, y - 34);
    c.quadraticCurveTo(x + w + 24, y + h * 0.7, x + w - 40, y + h);
    c.lineTo(x + 44, y + h);
    c.quadraticCurveTo(x - 10, y + h * 0.6, x - 34, y - 26);
    c.fill();
    c.strokeStyle = 'rgba(20,10,4,.4)';
    c.lineWidth = 2;
    for (let i = 1; i < 5; i++) {
      c.beginPath();
      c.moveTo(x - 8 + i * 9, y + (h * i) / 5);
      c.lineTo(x + w + 24 - i * 11, y + (h * i) / 5);
      c.stroke();
    }
    for (let q = x + 60; q < x + w - 60; q += 74) {
      c.fillStyle = '#2b1a12';
      c.beginPath();
      c.arc(q, y + h * 0.34, 9, 0, TAU);
      c.fill();
      c.strokeStyle = '#c49a4a';
      c.stroke();
    }
  },
  sea(x, y, w, h) {
    c.fillStyle = 'rgba(70,128,150,.55)';
    c.beginPath();
    c.moveTo(x, y + h);
    for (let q = 0; q <= w; q += 12)
      c.lineTo(x + q, y + Math.sin(q * 0.04 + game.worldTime * 2) * 5 + Math.sin(q * 0.013 - game.worldTime) * 4);
    c.lineTo(x + w, y + h);
    c.fill();
  },
  lava(x, y, w, h) {
    c.fillStyle = 'rgba(238,98,40,.85)';
    c.beginPath();
    c.moveTo(x, y + h);
    for (let q = 0; q <= w; q += 14) c.lineTo(x + q, y + Math.sin(q * 0.05 + game.worldTime * 1.4) * 4);
    c.lineTo(x + w, y + h);
    c.fill();
    c.fillStyle = 'rgba(255,208,90,.8)';
    for (let q = 10; q < w; q += 46) c.fillRect(x + q + Math.sin(game.worldTime + q) * 8, y + 6 + (q % 3) * 5, 16, 3);
  },
  roof(x, y, w, h) {
    // A pitched roof over a flat box: tiles, and eaves a little wider than the walls.
    c.fillStyle = '#8e4a3e';
    c.beginPath();
    c.moveTo(x - 10, y + h + 3);
    c.lineTo(x + w / 2, y - 3);
    c.lineTo(x + w + 10, y + h + 3);
    c.fill();
    c.strokeStyle = 'rgba(40,10,10,.32)';
    c.lineWidth = 1.5;
    for (let i = 1; i < h / 9; i++) {
      const k = (i * 9) / h;
      c.beginPath();
      c.moveTo(x + w / 2 - (w / 2 + 10) * k, y + h * k);
      c.lineTo(x + w / 2 + (w / 2 + 10) * k, y + h * k);
      c.stroke();
    }
  },
  wall(x, y, w, h) {
    // The far wall of a room you are inside of.
    c.fillStyle = 'rgba(60,40,34,.24)';
    c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(30,20,16,.12)';
    for (let q = y + 14; q < y + h; q += 18) c.fillRect(x, q, w, 1.4);
  },
  window(x, y, w, h) {
    c.fillStyle = 'rgba(255,226,160,.8)';
    c.fillRect(x, y, w, h);
    c.strokeStyle = '#4a3226';
    c.lineWidth = 3;
    c.strokeRect(x, y, w, h);
    c.beginPath();
    c.moveTo(x + w / 2, y);
    c.lineTo(x + w / 2, y + h);
    c.moveTo(x, y + h / 2);
    c.lineTo(x + w, y + h / 2);
    c.lineWidth = 1.8;
    c.stroke();
  },
  wheel(x, y, w) {
    const turn = theme().runs ? game.worldTime * 9 : 0;
    c.save();
    c.translate(x + w / 2, y + w / 2);
    c.rotate(turn);
    c.strokeStyle = '#2c2430';
    c.lineWidth = 5;
    c.beginPath();
    c.arc(0, 0, w / 2 - 3, 0, TAU);
    c.stroke();
    c.lineWidth = 2.4;
    for (let i = 0; i < 6; i++) {
      c.rotate(TAU / 6);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(w / 2 - 4, 0);
      c.stroke();
    }
    c.restore();
  },
  smoke(x, y) {
    for (let i = 0; i < 6; i++) {
      const k = (game.worldTime * 0.5 + i / 6) % 1;
      c.fillStyle = `rgba(240,236,238,${0.5 * (1 - k)})`;
      c.beginPath();
      c.arc(x - k * 120, y - k * 60, 7 + k * 26, 0, TAU);
      c.fill();
    }
  },
  sign(x, y, w, h, text = '') {
    c.fillStyle = '#6b4a30';
    c.fillRect(x, y, w, h);
    c.strokeStyle = '#3a2618';
    c.lineWidth = 2;
    c.strokeRect(x, y, w, h);
    c.fillStyle = '#f3dfb4';
    c.font = `900 ${Math.min(h * 0.62, (w / Math.max(3, text.length)) * 1.45)}px ui-monospace,monospace`;
    c.textAlign = 'center';
    c.fillText(text, x + w / 2, y + h * 0.7);
  },
  flag(x, y, w, h, ink = '#b8323f') {
    c.fillStyle = '#4a3a34';
    c.fillRect(x, y, 3, h * 2.4);
    c.fillStyle = ink;
    c.beginPath();
    c.moveTo(x + 3, y);
    for (let i = 0; i <= 8; i++) c.lineTo(x + 3 + (w * i) / 8, y + Math.sin(game.worldTime * 6 - i * 0.8) * 3);
    for (let i = 8; i >= 0; i--) c.lineTo(x + 3 + (w * i) / 8, y + h + Math.sin(game.worldTime * 6 - i * 0.8) * 3);
    c.fill();
  },
  dial(x, y, w) {
    const r = w / 2,
      t = game.worldTime;
    c.save();
    c.translate(x + r, y + r);
    c.fillStyle = '#f2e6c8';
    c.strokeStyle = '#7a5a2a';
    c.lineWidth = 6;
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.fill();
    c.stroke();
    c.fillStyle = '#4a3820';
    for (let i = 0; i < 12; i++) {
      c.save();
      c.rotate((i / 12) * TAU);
      c.fillRect(-2, -r + 7, 4, i % 3 ? 7 : 13);
      c.restore();
    }
    for (const [turn, long, wide] of [
      [t * 0.06, 0.5, 6],
      [t * 0.7, 0.78, 3.6],
    ]) {
      // prettier-ignore
      c.save();
      c.rotate(turn);
      c.fillRect(-wide / 2, -r * long, wide, r * long + 6);
      c.restore();
    }
    c.restore();
  },
  cog(x, y, w) {
    const r = w / 2;
    c.save();
    c.translate(x + r, y + r);
    c.rotate(game.worldTime * 0.5 * (Math.round(x / 20) % 2 ? 1 : -1));
    c.fillStyle = 'rgba(150,112,52,.75)';
    c.beginPath();
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU,
        q = i % 4 < 2 ? r : r * 0.84;
      c.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    }
    c.arc(0, 0, r * 0.36, TAU, 0, true);
    c.fill();
    c.restore();
  },
  mushroom(x, y, w, h) {
    c.fillStyle = '#eadfca';
    c.beginPath();
    c.moveTo(x + w * 0.42, y + h * 0.3);
    c.lineTo(x + w * 0.58, y + h * 0.3);
    c.lineTo(x + w * 0.62, y + h);
    c.lineTo(x + w * 0.38, y + h);
    c.fill();
    c.fillStyle = '#c14b4b';
    c.beginPath();
    c.moveTo(x, y + 30);
    c.quadraticCurveTo(x + w * 0.1, y - 4, x + w / 2, y - 4);
    c.quadraticCurveTo(x + w * 0.9, y - 4, x + w, y + 30);
    c.quadraticCurveTo(x + w / 2, y + 48, x, y + 30);
    c.fill();
    c.fillStyle = '#fbeee0';
    for (const [k, d, r] of [
      [0.25, 15, 6],
      [0.48, 8, 8],
      [0.72, 17, 6],
    ]) {
      // prettier-ignore
      c.beginPath();
      c.ellipse(x + w * k, y + d, r, r * 0.6, 0, 0, TAU);
      c.fill();
    }
  },
  skull(x, y, w, h) {
    c.fillStyle = '#ece3cf';
    c.beginPath();
    c.ellipse(x + w * 0.45, y + h * 0.4, w * 0.45, h * 0.4, 0, 0, TAU);
    c.fill();
    c.fillRect(x + w * 0.35, y + h * 0.6, w * 0.6, h * 0.32);
    c.fillStyle = 'rgba(60,45,45,.75)';
    c.beginPath();
    c.ellipse(x + w * 0.62, y + h * 0.42, w * 0.11, h * 0.13, 0, 0, TAU);
    c.moveTo(x + w * 0.9, y + h * 0.55);
    c.ellipse(x + w * 0.85, y + h * 0.56, w * 0.04, h * 0.06, 0, 0, TAU);
    c.fill();
    for (let i = 0; i < 5; i++) c.fillRect(x + w * (0.48 + i * 0.1), y + h * 0.78, 2, h * 0.14);
  },
  ropes(x, y, w, h) {
    ['#c2504c', '#f3ece2', '#4f6fae'].forEach((ink, i) => {
      c.fillStyle = ink;
      c.fillRect(x, y + h * 0.42 * i, w, 4);
    });
  },
  rib(x, y, w, h) {
    c.strokeStyle = '#e9e1cf';
    c.lineCap = 'round';
    c.lineWidth = 11;
    c.beginPath();
    c.moveTo(x, y + h);
    c.quadraticCurveTo(x - w * 0.2, y + h * 0.2, x + w * 0.5, y);
    c.quadraticCurveTo(x + w * 1.2, y + h * 0.2, x + w, y + h);
    c.stroke();
  },
  tentroof(x, y, w, h) {
    for (let i = 0; i < 10; i++) {
      c.fillStyle = i % 2 ? '#f4e6d2' : '#c2474e';
      c.beginPath();
      c.moveTo(x + w / 2, y);
      c.lineTo(x + (w * i) / 10, y + h);
      c.lineTo(x + (w * (i + 1)) / 10, y + h);
      c.fill();
    }
  },
  awning(x, y, w, h) {
    for (let i = 0; i < w / 12; i++) {
      c.fillStyle = i % 2 ? '#f4e6d2' : '#b8484f';
      c.beginPath();
      c.moveTo(x + i * 12, y);
      c.lineTo(x + i * 12 + 12, y);
      c.lineTo(x + i * 12 + 12, y + h);
      c.arc(x + i * 12 + 6, y + h, 6, 0, Math.PI);
      c.fill();
    }
  },
  barrel(x, y, w, h) {
    c.fillStyle = '#7a5233';
    c.beginPath();
    c.roundRect(x, y, w, h, 7);
    c.fill();
    c.fillStyle = '#3f3a42';
    c.fillRect(x, y + h * 0.18, w, 3);
    c.fillRect(x, y + h * 0.72, w, 3);
  },
  web(x, y, w, h) {
    c.strokeStyle = 'rgba(255,255,255,.55)';
    c.lineWidth = 1;
    for (let i = 0; i <= 5; i++) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (w * i) / 5, y + h * (1 - i / 5));
      c.stroke();
    }
    for (let k = 1; k < 5; k++) {
      c.beginPath();
      for (let i = 0; i <= 5; i++) c.lineTo(x + ((w * i) / 5) * (k / 4.6), y + h * (1 - i / 5) * (k / 4.6));
      c.stroke();
    }
  },
  statue(x, y, w, h) {
    // Somebody important, once.
    c.fillStyle = 'rgba(150,146,132,.75)';
    c.fillRect(x, y + h * 0.88, w, h * 0.12);
    c.beginPath();
    c.arc(x + w / 2, y + h * 0.1, w * 0.17, 0, TAU);
    c.moveTo(x + w * 0.2, y + h * 0.88);
    c.quadraticCurveTo(x + w * 0.12, y + h * 0.3, x + w * 0.36, y + h * 0.2);
    c.lineTo(x + w * 0.64, y + h * 0.2);
    c.quadraticCurveTo(x + w * 0.88, y + h * 0.3, x + w * 0.8, y + h * 0.88);
    c.fill();
    c.fillRect(x + w * 0.86, y + h * 0.02, w * 0.05, h * 0.86);
  },
  sails(x, y, w) {
    c.save();
    c.translate(x + w / 2, y + w / 2);
    c.rotate(game.worldTime * 0.4);
    for (let i = 0; i < 4; i++) {
      c.rotate(TAU / 4);
      c.fillStyle = '#5f4630';
      c.fillRect(-2.5, 0, 5, w / 2);
      c.fillStyle = 'rgba(247,240,224,.8)';
      c.fillRect(3, w * 0.12, w * 0.12, w * 0.36);
    }
    c.restore();
  },
  porthole(x, y, w) {
    c.fillStyle = '#26304a';
    c.strokeStyle = '#8fa3bd';
    c.lineWidth = 5;
    c.beginPath();
    c.arc(x + w / 2, y + w / 2, w / 2, 0, TAU);
    c.fill();
    c.stroke();
    c.fillStyle = '#ffffff';
    for (let i = 0; i < 6; i++)
      c.fillRect(x + w * (0.25 + ((i * 0.37) % 0.5)), y + w * (0.22 + ((i * 0.53) % 0.55)), 2, 2);
  },
  jet(x, y, w, h) {
    const k = 0.75 + 0.25 * Math.sin(game.worldTime * 31);
    c.fillStyle = 'rgba(120,214,236,.6)';
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + w, y);
    c.lineTo(x + w / 2, y + h * k);
    c.fill();
  },
};
const FRONT = new Set(['sea', 'lava', 'web']);
export function drawProps(front = false) {
  for (const [kind, x, y, w, h, more] of world.decor || []) {
    if (FRONT.has(kind) !== front) continue;
    if (x > game.cameraX + view.w + 160 || x + w < game.cameraX - 160) continue;
    c.save();
    PROPS[kind]?.(x, y, w, h, more);
    c.restore();
  }
}
export const propKinds = Object.keys(PROPS);
// A mark to shoot at, as whatever would be there. (x, y) is its middle.
export function drawMark(t) {
  const look = { harbor: 'float', train: 'bottle', town: 'bottle', canyon: 'bottle', mine: 'lamp', circus: 'balloon', sky: 'balloon', garden: 'apple', forest: 'apple', swamp: 'lamp', castle: 'shield', temple: 'gong', space: 'light', clockwork: 'gong' }[world.theme] || 'target', // prettier-ignore
    k = 1 + 0.06 * Math.sin(game.worldTime * 3 + t.x);
  c.save();
  c.translate(t.x, t.y);
  if (t.hang) {
    c.strokeStyle = '#5f4a35';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(0, -10);
    c.lineTo(0, -t.hang);
    c.stroke();
  }
  if (t.hit) c.globalAlpha = 0.28;
  c.lineWidth = 2;
  const disc = (r, ink, edge) => {
    c.fillStyle = ink;
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.fill();
    if (edge) {
      c.strokeStyle = edge;
      c.stroke();
    }
  };
  if (look === 'bottle') {
    c.fillStyle = '#4f8f6a';
    c.beginPath();
    c.roundRect(-6, -6, 12, 20, 3);
    c.fill();
    c.fillRect(-2.6, -15, 5.2, 10);
    c.fillStyle = '#f3ead2';
    c.fillRect(-6, 0, 12, 7);
  } else if (look === 'balloon') {
    c.fillStyle = ['#d6455a', '#e6a93a', '#3f95a5'][Math.round(t.x) % 3];
    c.beginPath();
    c.ellipse(0, -2, 12 * k, 15 * k, 0, 0, TAU);
    c.fill();
    c.strokeStyle = '#6b6472';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(0, 13);
    c.quadraticCurveTo(5, 24, 0, 34);
    c.stroke();
  } else if (look === 'lamp' || look === 'light') {
    disc(16 * k, look === 'light' ? 'rgba(110,220,236,.3)' : 'rgba(255,206,110,.32)');
    disc(8.5, look === 'light' ? '#7fe6f2' : '#ffd36b', '#6a4a20');
  } else if (look === 'apple') {
    disc(10, '#c93a3f', '#7c1f28');
    c.fillStyle = '#4d8a45';
    c.beginPath();
    c.ellipse(5, -11, 5, 2.6, -0.6, 0, TAU);
    c.fill();
  } else if (look === 'gong') {
    disc(14, '#c99a3e', '#7a5a20');
    disc(6, '#e8c46e');
  } else if (look === 'shield') {
    c.fillStyle = '#a63a46';
    c.strokeStyle = '#e4d8bd';
    c.beginPath();
    c.moveTo(-12, -12);
    c.lineTo(12, -12);
    c.quadraticCurveTo(12, 8, 0, 16);
    c.quadraticCurveTo(-12, 8, -12, -12);
    c.fill();
    c.stroke();
  } else if (look === 'float') {
    disc(12, '#f4efe4', '#b8484f');
    c.fillStyle = '#b8484f';
    c.fillRect(-12, -3, 24, 6);
  } else {
    disc(13, '#eee6dd', '#a05b56');
    disc(7.5, '#b54748');
    disc(3, '#eee6dd');
  }
  c.restore();
}
