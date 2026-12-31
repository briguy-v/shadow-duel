import { c } from '../core/canvas.js';
import { TAU, clamp } from '../core/math.js';
import { game, p, world } from '../core/state.js';
import { view } from '../core/view.js';
import { drawHeldChain } from './draw-chain.js';
import { drawFigure } from './draw-figure.js';
import { drawMount } from './draw-mounts.js';
import { line } from './draw-shapes.js';

// What the great ones look like (game/fight/majors.js). Each has a part behind everybody and a part in
// front, both drawn from world.major and nothing else.
const ease = (k) => 1 - (1 - clamp(k, 0, 1)) ** 3,
  fade = (t, from, over) => clamp((t - from) / over, 0, 1);
// The whole screen, whatever the camera is doing.
function wash(style, alpha = 1) {
  c.save();
  c.globalAlpha *= alpha;
  c.fillStyle = style;
  c.fillRect(game.cameraX - 20, game.cameraY - 20, view.w + 40, view.h + 40);
  c.restore();
}
function disc(x, y, r, fill) {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, TAU);
  c.fill();
}
function hoop(x, y, rx, ry, wide, ink, turn = 0, from = 0, to = TAU) {
  c.strokeStyle = ink;
  c.lineWidth = wide;
  c.beginPath();
  c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), turn, from, to);
  c.stroke();
}
function glow(x, y, r, ink, clearInk) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, ink);
  g.addColorStop(1, clearInk);
  disc(x, y, r, g);
}
// Himself, somewhere else.
function ghost(x, y, face, alpha, more = {}) {
  c.save();
  c.globalAlpha *= alpha;
  drawFigure({ ...p, x, y, face, vx: 0, ghost: true, inv: 0, hand: null, rope: null, flipT: 0, ...more });
  c.restore();
}
// A crescent of steel, point down, r from horn to horn.
function crescent(x, y, r, turn, alpha = 1) {
  c.save();
  c.globalAlpha *= alpha;
  c.translate(x, y);
  c.rotate(turn);
  const g = c.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, '#5b5670');
  g.addColorStop(0.6, '#d9d4ea');
  g.addColorStop(1, '#ffffff');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-r, -r * 0.35);
  c.quadraticCurveTo(-r * 0.75, r * 0.95, 0, r * 0.95);
  c.quadraticCurveTo(r * 0.75, r * 0.95, r, -r * 0.35);
  c.quadraticCurveTo(r * 0.45, r * 0.38, 0, r * 0.38);
  c.quadraticCurveTo(-r * 0.45, r * 0.38, -r, -r * 0.35);
  c.fill();
  c.strokeStyle = '#2b2832';
  c.lineWidth = 1.6;
  c.stroke();
  c.restore();
}

const SCENES = {
  cuts: {
    back: (q) => wash('#10142c', 0.62 * fade(q.t, 0, 0.12) * (1 - fade(q.t, 1.4, 0.25))),
    front(q) {
      for (const g of q.ghosts) ghost(g.x, g.y, g.face, clamp(0.75 - (q.t - g.t) * 0.7, 0, 1));
      for (const { from, to, t } of q.lines) {
        const k = clamp(1 - (q.t - t) / 0.9, 0, 1);
        line(from.x, from.y - 6, to.x, to.y - 6, 5 * k, 'rgba(122,164,255,.45)');
        line(from.x, from.y - 6, to.x, to.y - 6, 1.6 * k, '#ffffff');
      }
      if (q.t < 1.4) return;
      // All of them open at once.
      const k = (q.t - 1.4) / 0.35;
      c.globalAlpha = 1 - k;
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4,
          x = q.home.x + Math.cos(a * 1.7) * 210,
          y = q.home.y - 10 + Math.sin(a * 2.3) * 90,
          long = 70 + (i % 5) * 26;
        line(x - Math.cos(a) * long * ease(k), y - Math.sin(a) * long * ease(k), x + Math.cos(a) * long * ease(k), y + Math.sin(a) * long * ease(k), 2.4 * (1 - k), i % 3 ? '#ffffff' : '#7aa4ff'); // prettier-ignore
      }
      c.globalAlpha = 1;
    },
  },
  shadows: {
    back: (q) => wash('#161a33', 0.4 * (1 - fade(q.t, 0.7, 0.4))),
    front(q) {
      for (const r of q.runners) {
        if (r.wait > 0) continue;
        const k = 1 - fade(q.t, 0.75, 0.4),
          run = { vx: r.way * 230, onGround: true, pose: 'run', footT: q.t * 9 + r.x * 0.01, move: null };
        for (let i = 3; i > 0; i--) ghost(r.x - r.way * i * 17, r.y, r.way, 0.13 * k * (4 - i), run);
        ghost(r.x, r.y, r.way, 0.85 * k, run);
        line(r.x - r.way * 74, r.y - 4, r.x + r.way * 22, r.y - 8, 2.2 * k, 'rgba(150,184,255,.85)');
      }
    },
  },

  highnoon: {
    back(q) {
      const k = fade(q.t, 0, 0.3) * (1 - fade(q.t, 1.5, 0.25)),
        x = q.x,
        y = q.y - 240;
      wash('#d8722f', 0.55 * k);
      c.save();
      c.globalAlpha = k;
      glow(x, y, 360, 'rgba(255,236,170,.95)', 'rgba(255,190,90,0)');
      disc(x, y, 92, '#fff3c9');
      // A clock with nothing left on it but twelve.
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        line(
          x + Math.sin(a) * 78,
          y - Math.cos(a) * 78,
          x + Math.sin(a) * 88,
          y - Math.cos(a) * 88,
          i ? 3 : 6,
          '#8a3f14',
        );
      }
      line(x, y, x, y - 70, 5, '#8a3f14');
      const m = -(1 - ease(q.t / 0.5)) * 1.1;
      line(x, y, x + Math.sin(m) * 50, y - Math.cos(m) * 50, 7, '#8a3f14');
      c.restore();
    },
    front(q) {
      const lock = ease(q.t / 0.45);
      for (const n of new Set(q.marks)) {
        if (!n.alive) continue;
        const r = 46 - 28 * lock,
          y = n.y - 6;
        hoop(n.x, y, r, r, 2.4, '#b3202c');
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TAU + (1 - lock) * 2;
          line(n.x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, n.x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 1.4, 2.4, '#b3202c'); // prettier-ignore
        }
      }
      for (const { x, y, to, t } of q.shots) {
        const k = clamp(1 - (q.t - t) / 0.3, 0, 1);
        if (!k) continue;
        line(x, y, to.x, to.y, 9 * k, `rgba(255,206,110,${0.6 * k})`);
        line(x, y, to.x, to.y, 2.6 * k, '#ffffff');
        glow(x, y, 30 * k, 'rgba(255,240,190,.95)', 'rgba(255,170,60,0)');
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + t * 9,
            out = 26 * (1 - k) + 6;
          line(to.x + Math.cos(a) * out * 0.5, to.y + Math.sin(a) * out * 0.5, to.x + Math.cos(a) * out, to.y + Math.sin(a) * out, 3 * k, '#ffb347'); // prettier-ignore
        }
      }
    },
  },
  stampede: {
    back: (q) => wash('#c79a63', 0.34 * fade(q.t, 0, 0.3) * (1 - fade(q.t, 1.7, 0.4))),
    front(q) {
      for (const row of [0, 1, 2])
        for (const h of q.herd) {
          if (h.row !== row) continue;
          c.save();
          c.translate(0, (row - 1) * 5);
          c.globalAlpha = 0.72 + row * 0.14;
          drawMount(h);
          c.globalAlpha = 0.5;
          for (let i = 0; i < 4; i++) {
            const at = (q.t * 3 + i * 0.27 + h.pace) % 1;
            disc(h.x - q.face * (18 + at * 74), h.y + 10 - at * 18, 4 + at * 15, `rgba(214,184,140,${0.6 * (1 - at)})`);
          }
          c.restore();
        }
    },
  },

  harvest: {
    back: (q) => wash('#211b38', 0.42 * fade(q.t, 0, 0.25) * (1 - fade(q.t, 1.4, 0.3))),
    front(q) {
      const { x, y, r, a } = q;
      for (let i = 0; i < 5; i++)
        hoop(x, y, r * (1 - i * 0.05), r * 0.3 * (1 - i * 0.05), 4 - i * 0.6, `rgba(170,150,255,${0.38 - i * 0.07})`);
      // Three scythes on three chains, and where they have just been.
      for (let j = 0; j < 3; j++) {
        const turn = a + (j / 3) * TAU,
          tip = (b) => ({ x: x + Math.cos(b) * r, y: y + Math.sin(b) * r * 0.3 });
        for (let i = 7; i > 0; i--) crescent(tip(turn - i * 0.11).x, tip(turn - i * 0.11).y, 24, turn, 0.07 * (8 - i));
        const end = tip(turn);
        drawHeldChain(Array.from({ length: 6 }, (_, i) => ({ x: x + (end.x - x) * (i / 5), y: y - 6 + (end.y - y + 6) * (i / 5) + Math.sin((i / 5) * Math.PI) * 9 }))); // prettier-ignore
        crescent(end.x, end.y, 27, turn);
      }
    },
  },
  blackmoon: {
    back(q) {
      const k = fade(q.t, 0, 0.3) * (1 - fade(q.t, 1.6, 0.3)),
        x = q.pivot.x,
        y = q.pivot.y + 120;
      wash('#0f0d1c', 0.6 * k);
      c.save();
      c.globalAlpha = k;
      glow(x, y, 210, 'rgba(180,160,255,.5)', 'rgba(120,100,220,0)');
      disc(x, y, 96, '#e9e3ff');
      disc(x + q.face * 30 * (1 - ease(q.t / 0.8)), y, 91, '#17142a');
      c.restore();
    },
    front(q) {
      if (!q.head) return;
      const k = fade(q.t, 0.02, 0.2) * (1 - fade(q.t, 1.65, 0.22));
      c.save();
      c.globalAlpha = k;
      q.trail.forEach((h, i) => i && crescent(h.x, h.y, 74, -h.a, 0.2 * (1 - i / 16)));
      drawHeldChain(Array.from({ length: 13 }, (_, i) => ({ x: q.pivot.x + (q.head.x - q.pivot.x) * (i / 12), y: q.pivot.y + (q.head.y - q.pivot.y) * (i / 12) }))); // prettier-ignore
      crescent(q.head.x, q.head.y, 78, -q.head.a);
      c.restore();
    },
  },

  singularity: {
    back: (q) => wash('#12061a', 0.62 * fade(q.t, 0, 0.3) * (1 - fade(q.t, 1.55, 0.3))),
    front(q) {
      const { x, y } = q.at,
        k = q.k || 0,
        r = 44 * k;
      if (k > 0) {
        glow(x, y, r * 4.6, 'rgba(255,70,96,.5)', 'rgba(90,10,60,0)');
        // Everything on its way in.
        for (let i = 0; i < 34; i++) {
          const at = (q.t * 1.3 + i * 0.137) % 1,
            far = (1 - at) * 250 * k + r,
            a = i * 2.4 + at * 5;
          line(x + Math.cos(a) * far, y + Math.sin(a) * far * 0.75, x + Math.cos(a + 0.16) * (far - 16), y + Math.sin(a + 0.16) * (far - 16) * 0.75, 2.2 * at, i % 3 ? '#ff8a9a' : '#ffffff'); // prettier-ignore
        }
        for (let i = 0; i < 4; i++) hoop(x, y, r * (2.5 - i * 0.28), r * (0.62 - i * 0.07), 5 - i, ['#ff3d55', '#ff8a5c', '#ffd9b0', '#ffffff'][i], 0.35 + Math.sin(q.t * 3) * 0.05); // prettier-ignore
        disc(x, y, r, '#050208');
        hoop(x, y, r + 1.5, r + 1.5, 2.4, '#fff2ea');
        hoop(x, y, r * 2.5, r * 0.62, 5, '#ff5a6e', 0.35 + Math.sin(q.t * 3) * 0.05, 0, Math.PI);
      }
      if (q.t < 1.55) return;
      const out = ease((q.t - 1.55) / 0.35);
      c.globalAlpha = 1 - out;
      glow(x, y, 260 * out + 20, 'rgba(255,255,255,.95)', 'rgba(255,80,110,0)');
      hoop(x, y, 280 * out, 210 * out, 14 * (1 - out) + 1, '#ff8a9a');
      c.globalAlpha = 1;
    },
  },
  starfall: {
    back(q) {
      const k = fade(q.t, 0, 0.3) * (1 - fade(q.t, 1.75, 0.25));
      wash('#170a22', 0.58 * k);
      c.save();
      c.globalAlpha = k;
      for (let i = 0; i < 60; i++) {
        const x = game.cameraX + ((i * 137.5) % view.w),
          y = game.cameraY + ((i * 71.3) % (view.h * 0.7));
        disc(x, y, 0.8 + (i % 3) * 0.6 * (0.6 + 0.4 * Math.sin(q.t * 9 + i)), i % 4 ? '#ffffff' : '#ff9aa8');
      }
      c.restore();
    },
    front(q) {
      for (const s of q.stones) {
        const left = s.at - q.t;
        if (left > 0.34) {
          // Where it will be.
          if (left < 0.75) hoop(s.x, s.y - 2, 26, 6, 2, `rgba(255,90,110,${0.75 - left})`);
          continue;
        }
        if (s.down) {
          const age = q.t - s.at;
          if (age < 0.7)
            hoop(s.x, s.y - 1, 22 + age * 40, 5, 4 * (1 - age / 0.7), `rgba(255,170,120,${1 - age / 0.7})`);
          continue;
        }
        const x = s.x + left * 330,
          y = s.y - left * 1500;
        for (let i = 9; i > 0; i--)
          disc(x + i * 5.5, y - i * 25, s.size * (1.25 - i * 0.1), `rgba(255,${60 + i * 16},90,${0.5 - i * 0.045})`);
        glow(x, y, s.size * 3.4, 'rgba(255,214,190,.9)', 'rgba(255,70,90,0)');
        disc(x, y, s.size, '#fff4ec');
      }
    },
  },

  forest: {
    back: (q) => wash('#173322', 0.42 * fade(q.t, 0, 0.3) * (1 - fade(q.t, 1.8, 0.3))),
    front(q) {
      if (q.t < 0.5) {
        const y = q.y - 30 - ease(q.t / 0.5) * 620;
        line(q.x, y + 90, q.x, y, 5, 'rgba(160,235,170,.6)');
        line(q.x, y + 26, q.x, y, 2.4, '#24351f');
      }
      for (const a of q.arrows) {
        const left = a.at - q.t;
        if (left > 0.3) continue;
        const dx = Math.sin(a.lean),
          dy = Math.cos(a.lean),
          far = Math.max(0, left) * 1700,
          x = a.x - dx * far,
          y = a.y - dy * far,
          gone = a.down ? 1 - fade(q.t, 1.75, 0.3) : 1;
        if (!a.down) line(x - dx * 90, y - dy * 90, x, y, 4, 'rgba(150,230,160,.38)');
        c.globalAlpha = gone;
        line(x - dx * 27, y - dy * 27, x, y, 2.2, '#2b2a24');
        line(x - dx * 30 - dy * 3.6, y - dy * 30 + dx * 3.6, x - dx * 23, y - dy * 23, 1.8, '#6fce7a');
        line(x - dx * 30 + dy * 3.6, y - dy * 30 - dx * 3.6, x - dx * 23, y - dy * 23, 1.8, '#6fce7a');
        c.globalAlpha = 1;
      }
      for (let i = 0; i < 30; i++) {
        const x = game.cameraX + ((i * 91 + q.t * 130) % view.w),
          y = game.cameraY + ((i * 57 + q.t * (170 + (i % 5) * 40)) % view.h);
        c.save();
        c.globalAlpha = 0.75 * fade(q.t, 0.2, 0.3) * (1 - fade(q.t, 1.7, 0.4));
        c.translate(x, y);
        c.rotate(q.t * 4 + i);
        c.fillStyle = i % 3 ? '#7fbf6a' : '#d8c25a';
        c.beginPath();
        c.ellipse(0, 0, 5.5, 2.2, 0, 0, TAU);
        c.fill();
        c.restore();
      }
    },
  },
  whitestag: {
    back: (q) => wash('#12291f', 0.55 * fade(q.t, 0, 0.2) * (1 - fade(q.t, 1.1, 0.4))),
    front(q) {
      // Things come up where it has trodden.
      for (const f of q.trail) {
        const k = ease((q.t - f.t) / 0.3) * (1 - fade(q.t, 1.2, 0.3)),
          h = (10 + f.kind * 4) * k;
        line(f.x, f.y, f.x + Math.sin(f.x) * 3, f.y - h, 1.6, '#8fd8a8');
        disc(f.x + Math.sin(f.x) * 3, f.y - h, 3.4 * k, ['#ffffff', '#ffe9a8', '#ffd1dd', '#cfeaff'][f.kind]);
      }
      c.save();
      c.globalAlpha = 1 - fade(q.t, 1.15, 0.35);
      glow(q.sx, q.sy - 10, 150, 'rgba(214,255,230,.75)', 'rgba(150,240,190,0)');
      for (let i = 4; i >= 0; i--) {
        c.save();
        c.globalAlpha *= i ? 0.16 : 1;
        c.translate(q.sx - q.face * i * 26, q.sy);
        c.scale(2.3, 2.3);
        drawMount({
          kind: 'stag',
          coat: 'ghost',
          x: 0,
          y: 0,
          vx: q.face * 260,
          vy: 0,
          face: q.face,
          onGround: true,
          step: q.step,
        });
        c.restore();
      }
      c.restore();
    },
  },

  eightlimbs: {
    back(q) {
      wash('#3b2408', 0.5 * fade(q.t, 0, 0.1) * (1 - fade(q.t, 1, 0.25)));
      // Speed lines, all of them pointing at him.
      c.save();
      c.globalAlpha = 0.5 * (1 - fade(q.t, 1, 0.25));
      for (let i = 0; i < 40; i++) {
        const a = i * 2.4 + Math.floor(q.t * 24) * 0.7,
          near = 170 + (i % 5) * 26;
        line(p.x + Math.cos(a) * near, p.y + Math.sin(a) * near, p.x + Math.cos(a) * 560, p.y + Math.sin(a) * 560, 2 + (i % 3) * 2, '#ffe3a0'); // prettier-ignore
      }
      c.restore();
    },
    front(q) {
      // Eight arms, for as long as it takes.
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + q.t * 7,
          out = 30 + 9 * Math.sin(q.t * 40 + i * 2);
        line(p.x, p.y - 5, p.x + Math.cos(a) * out, p.y - 5 + Math.sin(a) * out, 3, 'rgba(0,0,0,.34)');
        disc(p.x + Math.cos(a) * out, p.y - 5 + Math.sin(a) * out, 4.6, 'rgba(242,181,29,.6)');
      }
      for (const b of q.blows) {
        const k = clamp((q.t - b.t) / 0.24, 0, 1);
        if (k >= 1) continue;
        c.save();
        c.globalAlpha = 1 - k;
        c.translate(b.x, b.y);
        c.rotate(b.a);
        for (let i = 0; i < 4; i++) {
          c.rotate(TAU / 4);
          c.fillStyle = i % 2 ? '#ffffff' : '#ffd23c';
          c.beginPath();
          c.moveTo(0, -5 * (1 - k));
          c.lineTo(20 + 34 * ease(k), 0);
          c.lineTo(0, 5 * (1 - k));
          c.fill();
        }
        c.restore();
      }
    },
  },
  quake: {
    back: (q) => q.landed && wash('#4a3520', 0.38 * (1 - fade(q.t, q.landed + 0.3, 0.6))),
    front(q) {
      if (!q.landed) {
        for (let i = 1; i < 5; i++) ghost(p.x, p.y - i * p.vy * 0.018, p.face, 0.16);
        return;
      }
      // Slabs of the floor stood on end, tallest in the middle.
      for (const r of q.rocks) {
        const age = q.t - r.t,
          k = ease(age / 0.12) * (1 - fade(age, 0.45, 0.35)),
          h = Math.max(8, r.h) * k;
        if (k <= 0) continue;
        c.fillStyle = '#6b5a48';
        c.beginPath();
        c.moveTo(r.x - 13, r.y + 3);
        c.lineTo(r.x + r.way * 4 - 5, r.y - h * 0.8);
        c.lineTo(r.x + r.way * 13, r.y - h);
        c.lineTo(r.x + 13, r.y + 3);
        c.fill();
        line(r.x + r.way * 4 - 5, r.y - h * 0.8, r.x + r.way * 13, r.y - h, 2.4, '#f2b51d');
        line(r.x, r.y, r.x + r.way * 6, r.y - h * 0.6, 1.2, 'rgba(0,0,0,.35)');
      }
      const k = clamp((q.t - q.landed) / 0.5, 0, 1);
      hoop(q.x, q.y + 9, 340 * ease(k), 26 * ease(k), 9 * (1 - k) + 0.5, `rgba(255,214,110,${1 - k})`);
    },
  },
  whirlwind: {
    back: (q) => wash('#2c3644', 0.4 * fade(q.t, 0, 0.2) * (1 - fade(q.t, 1.1, 0.25))),
    front(q) {
      const k = fade(q.t, 0, 0.2) * (1 - fade(q.t, 1.15, 0.2));
      c.save();
      c.globalAlpha = k;
      // A funnel, wider at the top, leaning the way he goes.
      for (let i = 0; i < 13; i++) {
        const u = i / 12,
          x = p.x + (p.vx || 0) * 0.05 * u + Math.sin(q.a * 0.5 + i * 0.7) * 7 * u,
          y = p.y + 14 - u * 150,
          r = 20 + u * 86,
          a = q.a * (1.4 - u * 0.5) + i;
        hoop(x, y, r, r * 0.24, 3.4, `rgba(236,242,250,${0.62 - u * 0.3})`, 0, a, a + 3.6);
        hoop(x, y, r * 0.86, r * 0.2, 2, `rgba(242,181,29,${0.6 - u * 0.4})`, 0, a + 2, a + 3.4);
      }
      for (let i = 0; i < 14; i++) {
        const a = q.a * 1.1 + i * 1.7,
          u = ((q.t * 0.9 + i * 0.071) % 1) * 1.1;
        disc(
          p.x + Math.cos(a) * (22 + u * 82),
          p.y + 12 - u * 140 + Math.sin(a) * 8,
          2.6,
          i % 2 ? '#8a7f70' : '#d9cdb9',
        );
      }
      c.restore();
    },
  },

  hypnosis: {
    back(q) {
      const k = fade(q.t, 0, 0.3) * (1 - fade(q.t, 1.15, 0.35)),
        x = p.x,
        y = p.y - 12;
      wash('#062b28', 0.5 * k);
      // Two spirals, going opposite ways.
      c.save();
      c.globalAlpha = 0.6 * k;
      for (const way of [1, -1]) {
        c.strokeStyle = way > 0 ? '#25bfa9' : '#b8f5e6';
        for (let arm = 0; arm < 3; arm++) {
          c.lineWidth = way > 0 ? 9 : 3;
          c.beginPath();
          for (let i = 0; i <= 70; i++) {
            const far = i * 6.4 * ease(q.t / 0.5),
              a = way * (i * 0.13 - q.t * 4) + (arm / 3) * TAU;
            c.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far * 0.8);
          }
          c.stroke();
        }
      }
      c.restore();
    },
    front(q) {
      for (const { o, t } of q.eyes) {
        const k = clamp((q.t - t) / 0.5, 0, 1),
          y = o.y - 40;
        for (let i = 0; i < 3; i++)
          hoop(o.x, o.y - 8, 40 * (1 - k) + i * 5, (40 * (1 - k) + i * 5) * 0.8, 2, `rgba(37,191,169,${1 - k})`);
        // An eye opens over whoever has listened.
        c.save();
        c.globalAlpha = k * (1 - fade(q.t, 1.25, 0.25));
        c.fillStyle = '#eafff8';
        c.beginPath();
        c.ellipse(o.x, y, 12, 7 * k, 0, 0, TAU);
        c.fill();
        hoop(o.x, y, 12, 7 * k, 1.8, '#0b5f55');
        disc(o.x, y, 4.4 * k, '#25bfa9');
        disc(o.x, y, 1.9 * k, '#062b28');
        c.restore();
      }
    },
  },
  worldtree: {
    back(q) {
      const k = ease((q.t - 0.1) / 0.7),
        gone = 1 - fade(q.t, 2.2, 0.4),
        x = q.tx,
        y = q.ty;
      wash('#123024', 0.35 * fade(q.t, 0, 0.3) * gone);
      c.save();
      c.globalAlpha = gone;
      c.lineCap = 'round';
      // Trunk, boughs, and a crown that fills the sky.
      const bough = (x0, y0, a, long, wide, deep) => {
        const x1 = x0 + Math.cos(a) * long * k,
          y1 = y0 + Math.sin(a) * long * k;
        line(x0, y0, x1, y1, wide, deep % 2 ? '#6b4a2d' : '#5c3f27');
        if (deep > 3) return;
        const sway = Math.sin(q.t * 2 + deep) * 0.05;
        for (const lean of [-0.52, 0.12, 0.6]) bough(x1, y1, a + lean + sway, long * 0.66, wide * 0.56, deep + 1);
      };
      c.fillStyle = '#5c3f27';
      c.beginPath();
      c.moveTo(x - 30, y + 2);
      c.quadraticCurveTo(x - 15, y - 14 * k, x - 14, y - 96 * k);
      c.lineTo(x + 14, y - 96 * k);
      c.quadraticCurveTo(x + 15, y - 14 * k, x + 30, y + 2);
      c.fill();
      line(x - 7, y - 6 * k, x - 6, y - 90 * k, 5, '#7d5a38');
      const leaf = ease((q.t - 0.45) / 0.6);
      c.save();
      c.globalAlpha *= 0.92;
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4,
          far = Math.sqrt(i / 26) * 150;
        disc(
          x + Math.cos(a) * far * 1.25,
          y - 236 + Math.sin(a) * far * 0.62,
          44 * leaf,
          ['#2f7a4a', '#3f9a5c', '#57b56f'][i % 3],
        );
      }
      c.restore();
      bough(x, y - 92 * k, -Math.PI / 2, 74, 24, 0);
      c.restore();
    },
    front(q) {
      const gone = 1 - fade(q.t, 2, 0.4);
      c.save();
      c.globalAlpha = gone;
      c.lineCap = 'round';
      // Roots, in and out of the floor like something swimming.
      for (const way of [-1, 1]) {
        c.strokeStyle = '#6b4a2d';
        c.lineWidth = 9;
        c.beginPath();
        c.moveTo(q.tx, q.ty);
        for (let far = 0; far <= (q.far || 0); far += 9) c.lineTo(q.tx + way * far, q.ty + 2 - Math.max(0, Math.sin(far * 0.055 - q.t * 3)) * 17); // prettier-ignore
        c.stroke();
        for (let far = 34; far < (q.far || 0); far += 44) {
          const h = 34 * ease((q.far - far) / 70);
          line(q.tx + way * far, q.ty + 3, q.tx + way * (far + 12), q.ty - h, 5, '#5c3f27');
          disc(q.tx + way * (far + 12), q.ty - h, 4, '#57b56f');
        }
      }
      for (let i = 0; i < 22; i++) {
        const at = (q.t * 0.55 + i * 0.045) % 1;
        c.globalAlpha = gone * (1 - at) * fade(q.t, 0.6, 0.3);
        disc(q.tx + Math.sin(i * 2.4 + q.t * 2) * 190, q.ty - 230 + at * 230, 3, i % 3 ? '#8fe39a' : '#ffe9a8');
      }
      c.restore();
    },
  },
};
export function drawMajor(front) {
  const q = world.major;
  if (!q || !SCENES[q.id]) return;
  c.save();
  c.lineCap = 'round';
  SCENES[q.id][front ? 'front' : 'back']?.(q);
  c.restore();
}
