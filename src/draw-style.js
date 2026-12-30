import { c } from './canvas.js';
import { viewport } from './draw-shapes.js';
import { game, p, world } from './state.js';
import { heatLetter } from './style.js';
import { view } from './view.js';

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
export function drawStyle() {
  const s = world.style,
    field = viewport();
  if (!s) return;
  c.save();
  if (game.banner && !game.replaying) {
    // The room just cleared, over the start of the next one.
    const { grade, points, note, t } = game.banner,
      x = field.x + field.width / 2,
      y = field.y + 150 + (view.phone ? 40 : 0);
    c.globalAlpha = Math.min(1, t * 2.5);
    c.textAlign = 'center';
    c.lineJoin = 'round';
    c.strokeStyle = 'rgba(230,228,233,.92)';
    const words = (text, font, ink, dy) => {
      c.font = font;
      c.lineWidth = 7;
      c.strokeText(text, x, y + dy);
      c.fillStyle = ink;
      c.fillText(text, x, y + dy);
    };
    words(grade, '900 84px ui-monospace,monospace', INKS[grade], 0);
    words(`${points.toLocaleString('en')} STYLE`, '800 15px ui-monospace,monospace', '#36333d', 28);
    if (note) words(note, '800 17px ui-monospace,monospace', '#1f6f5c', 54);
    c.globalAlpha = 1;
  }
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
  if (s.goal && !p.dead) drawGoal(s, field);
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
    text(letter, right, field.y + 78);
    c.fillStyle = 'rgba(28,25,34,.25)';
    c.fillRect(right - 74, field.y + 88, 74, 4);
    c.fillStyle = INKS[letter];
    const step = s.heat >= 100 ? 1 : (s.heat % 20) / 20;
    c.fillRect(right - 74, field.y + 88, 74 * step, 4);
    c.font = '800 12px ui-monospace,monospace';
    s.popups.forEach((q, i) => {
      c.globalAlpha = Math.min(1, q.t * 2.5);
      c.fillStyle = '#36333d';
      text(`${q.text} +${q.worth}`, right + (q.t > 1.7 ? (q.t - 1.7) * 160 : 0), field.y + 112 + i * 17);
    });
  }
  c.restore();
}
