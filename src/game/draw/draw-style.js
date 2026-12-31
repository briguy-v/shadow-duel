import { c } from '../core/canvas.js';
import { game, p, world } from '../core/state.js';
import { view } from '../core/view.js';
import { SHOWN, heatLetter } from '../fight/style.js';
import { viewport } from './draw-shapes.js';

// The style meter in the top corner, and the grade as a room ends.
const INKS = { '★': '#b07d10', D: '#6c6776', C: '#4b6f86', B: '#3f7a80', A: '#b07d10', S: '#b3303c' };

// How far along the other way out is.
function drawGoal(s, field) {
  const w = 132,
    x = field.x + field.width - 34 - w,
    y = field.y + (view.phone ? 58 : 26),
    k = Math.min(1, s.points / s.goal);
  c.fillStyle = 'rgba(28,25,34,.62)';
  c.beginPath();
  c.roundRect(x - 8, y - 8, w + 16, 27, 7);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.18)';
  c.fillRect(x, y + 10, w, 4);
  c.fillStyle = s.won ? '#8fe0b8' : '#f4c93d';
  c.fillRect(x, y + 10, w * k, 4);
  c.font = '800 11px ui-monospace,monospace';
  c.textAlign = 'left';
  c.fillText(s.won ? '★ WON ON STYLE' : `★ STYLE ${s.points}/${s.goal}`, x, y + 5);
}
// The room just cleared, over the start of the next one: four cards, one after the other, and the
// numbers run up as they land.
const CARDS = [
  ['MUNS', 'muns', '#ffd76a'],
  ['STYLE', 'style', '#c9a2ff'],
  ['SPEED', 'speed', '#6fc3c4'],
  ['BODY COUNT', 'bodies', '#ff8795'],
];
function drawBanner({ grade, score, note, t }, field) {
  const x = field.x + field.width / 2,
    words = (text, size, ink, y) => {
      c.font = `900 ${size}px ui-monospace,monospace`;
      c.textAlign = 'center';
      c.lineJoin = 'round';
      c.lineWidth = 7;
      c.strokeStyle = 'rgba(230,228,233,.92)';
      c.strokeText(text, x, y);
      c.fillStyle = ink;
      c.fillText(text, x, y);
    };
  c.save();
  c.globalAlpha = Math.min(1, t * 2.5);
  let y = field.y + (view.phone ? 74 : 60);
  if (score) {
    const age = SHOWN - t,
      wide = Math.min(560, field.width - 24),
      w = wide / 4;
    CARDS.forEach(([name, key, ink], i) => {
      const k = Math.min(1, Math.max(0, (age - i * 0.16) / 0.18));
      if (!k) return;
      const left = x - wide / 2 + i * w + 4,
        run = Math.min(1, Math.max(0, (age - i * 0.16) / 0.6)),
        flash = Math.max(0, 1 - (age - i * 0.16) / 0.35),
        pop = 1 + 0.25 * (1 - k);
      c.save();
      c.translate(left + (w - 8) / 2, y);
      c.scale(pop, pop);
      c.fillStyle = 'rgba(28,25,34,.92)';
      c.beginPath();
      c.roundRect(-(w - 8) / 2, -27, w - 8, 54, 8);
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = 2;
      c.stroke();
      if (flash) {
        c.globalAlpha *= flash * 0.8;
        c.fillStyle = '#ffffff';
        c.fill();
        c.globalAlpha /= flash * 0.8;
      }
      c.textAlign = 'center';
      c.font = '800 11px ui-monospace,monospace';
      c.fillStyle = '#d6d1df';
      c.fillText(name, 0, -11);
      c.font = `900 ${Math.min(24, w / 5)}px ui-monospace,monospace`;
      c.fillStyle = ink;
      c.fillText(Math.round(score[key] * run).toLocaleString('en'), 0, 14);
      c.restore();
    });
    y += 66;
  }
  words(grade, score ? 44 : 60, INKS[grade], y + 14);
  if (note) words(note, 16, '#1f6f5c', y + 40);
  c.restore();
}
// Up out of nothing, quickly, and letters drifting apart as it stays: thin rules either side. A quick
// one goes on up and is gone.
function drawNotice({ text, t, ink = '#8ff0d6', lasts = 2.4 }, field) {
  const quick = lasts < 2,
    age = lasts - t,
    k = 1 - (1 - Math.min(1, age / 0.28)) ** 3,
    size = Math.min(27, field.width / 22, (field.width * 1.15) / text.length),
    wide = size * (0.34 + age * 0.05),
    x = field.x + field.width / 2,
    y = field.y + (view.phone ? 104 : 88) + 16 * (1 - k) - (quick ? 26 * Math.max(0, age - 0.45) ** 1.5 : 0);
  c.save();
  c.globalAlpha = k * Math.min(1, t * (quick ? 2.6 : 1.8));
  c.font = `500 ${size}px Georgia,'Times New Roman',serif`;
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  const letters = [...text],
    widths = letters.map((q) => c.measureText(q).width + wide),
    total = widths.reduce((a, b) => a + b, -wide);
  let at = x - total / 2;
  c.fillStyle = '#fbfaff';
  c.strokeStyle = 'rgba(24,32,40,.8)';
  c.lineWidth = 3.4;
  c.lineJoin = 'round';
  letters.forEach((q, i) => {
    c.strokeText(q, at, y);
    c.fillText(q, at, y);
    at += widths[i];
  });
  const rule = Math.max(0, Math.min(26 + 70 * k, field.width / 2 - total / 2 - 34));
  c.strokeStyle = ink;
  c.lineWidth = 1.2;
  for (const side of [-1, 1]) {
    c.beginPath();
    c.moveTo(x + side * (total / 2 + 18), y);
    c.lineTo(x + side * (total / 2 + 18 + rule), y);
    c.stroke();
  }
  c.restore();
}
// The combo he has just done, under the style bar.
function drawFeat({ text, t }, field) {
  const age = 1.5 - t,
    k = 1 - (1 - Math.min(1, age / 0.16)) ** 3,
    size = Math.min(19, (field.width * 0.9) / text.length);
  c.save();
  c.globalAlpha = Math.min(1, t * 3) * k;
  c.font = `900 ${size}px ui-monospace,monospace`;
  c.textAlign = 'right';
  c.lineJoin = 'round';
  c.lineWidth = 4.5;
  c.strokeStyle = '#1c1922';
  const x = field.x + field.width - 26 + 18 * (1 - k),
    y = field.y + (view.phone ? 98 : 66);
  c.strokeText(text, x, y);
  c.fillStyle = '#ffd76a';
  c.fillText(text, x, y);
  c.restore();
}
const LOW = 26; // the letter and the points start under that
export function drawStyle() {
  const s = world.style,
    field = viewport();
  if (!s) return;
  c.save();
  if (game.banner && !game.replaying) drawBanner(game.banner, field);
  if (game.notice) drawNotice(game.notice, field);
  if (game.feat && !game.banner) drawFeat(game.feat, field);
  if (p.dead && p.deadT < 0.4 && !game.replaying && !view.phone) {
    c.textAlign = 'center';
    c.lineJoin = 'round';
    c.font = '800 14px ui-monospace,monospace';
    c.lineWidth = 5;
    c.strokeStyle = 'rgba(230,228,233,.92)';
    c.strokeText('ANY KEY · AGAIN     R · WATCH THAT RUN', field.x + field.width / 2, field.y + 210);
    c.fillStyle = '#36333d';
    c.fillText('ANY KEY · AGAIN     R · WATCH THAT RUN', field.x + field.width / 2, field.y + 210);
  }
  if (s.goal && !p.dead && !(game.banner?.score && !game.replaying)) drawGoal(s, field);
  const show = Math.min(1, s.heat / 6);
  if (show > 0 || s.popups.length) {
    const right = field.x + field.width - 34,
      letter = heatLetter(s.heat);
    c.textAlign = 'right';
    c.lineJoin = 'round';
    c.strokeStyle = 'rgba(230,228,233,.9)';
    const text = (words, x, y) => {
      c.lineWidth = 4;
      c.strokeText(words, x, y);
      c.fillText(words, x, y);
    };
    c.globalAlpha = show;
    c.fillStyle = INKS[letter];
    c.font = '900 44px ui-monospace,monospace';
    text(letter, right, field.y + LOW + 78);
    c.fillStyle = 'rgba(28,25,34,.25)';
    c.fillRect(right - 74, field.y + LOW + 88, 74, 4);
    c.fillStyle = INKS[letter];
    const step = s.heat >= 100 ? 1 : (s.heat % 20) / 20;
    c.fillRect(right - 74, field.y + LOW + 88, 74 * step, 4);
    c.font = '800 12px ui-monospace,monospace';
    s.popups
      .filter((q) => q.text !== game.feat?.text)
      .forEach((q, i) => {
        c.globalAlpha = Math.min(1, q.t * 2.5);
        c.fillStyle = '#36333d';
        text(`${q.text} +${q.worth}`, right + (q.t > 1.7 ? (q.t - 1.7) * 160 : 0), field.y + LOW + 112 + i * 17);
      });
  }
  c.restore();
}
