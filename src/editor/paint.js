import { TAU } from '../engine/core/index.js';
import { createFigure, createPen, createScenery } from '../engine/render/index.js';
import { OFFSET, SIZE } from '../levels/format.js';

// Draws a compiled room as it will look, on any canvas at any size, with nobody playing it. People and
// things come as little pictures (sprites.js).
const GOLD = '#c9973f',
  INKS = { slick: '#98adb8', gate: '#cba747' };
export function createPainter(ctx) {
  const pen = createPen(ctx),
    view = { w: 800, h: 600, pad: 0, phone: false },
    scene = { place: null, x: 0, y: 0, time: 0, plain: false },
    scenery = createScenery({ ctx, view, scene });
  const fillPoly = (poly, fill) => {
    pen.tracePoly(poly);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  const ring = (x, y, r, ink, wide = 2.4) => {
    ctx.strokeStyle = ink;
    ctx.lineWidth = wide;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
  };
  function ground(level) {
    const look = scenery.theme(),
      stone = scenery.stoneFill();
    for (const s of level.solids) {
      if (s.look) continue;
      if (s.bramble) fillPoly(s.poly, '#3f5a35');
      else fillPoly(s.poly, s.gateStage || s.pullGate !== undefined || s.seal ? INKS.gate : s.material === 'slick' ? INKS.slick : stone); // prettier-ignore
      if (s.cracked) {
        const [a, , d] = s.poly;
        pen.line(a.x + 4, a.y + 3, (a.x + d.x) / 2, (a.y + d.y) / 2, 1.4, 'rgba(0,0,0,.45)');
        pen.line((a.x + d.x) / 2, (a.y + d.y) / 2, d.x - 4, d.y - 6, 1.4, 'rgba(0,0,0,.45)');
      }
    }
    for (const look of level.looks) {
      if (look.outline) {
        fillPoly(look.outline, stone);
        if (look.lit) {
          ctx.beginPath();
          look.lit.forEach((v, i) => ctx[i ? 'lineTo' : 'moveTo'](v.x, v.y));
          ctx.strokeStyle = scenery.theme().lit;
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      } else if (look.disc) {
        const { x, y, R } = look.disc;
        ctx.beginPath();
        ctx.arc(x, y, R, 0, TAU);
        ctx.fillStyle = stone;
        ctx.fill();
        ring(x, y, R - 1, scenery.theme().lit, 2.4);
        if (look.turn) pen.line(x, y, x + R * 0.8, y, 3, scenery.theme().lit);
      } else if (look.rail) {
        ctx.beginPath();
        look.rail.forEach((v, i) => ctx[i ? 'lineTo' : 'moveTo'](v.x, v.y + 2));
        ctx.strokeStyle = scenery.theme().ledge;
        ctx.lineWidth = 6;
        ctx.stroke();
      }
    }
    ctx.fillStyle = look.lit;
    for (const e of level.edges) ctx.fillRect(e.x, e.y, e.w, 3);
    for (const { poly, rail } of level.oneways) if (!rail) fillPoly(poly, look.ledge);
    for (const { poly } of level.crumbles) {
      ctx.save();
      fillPoly(poly, '#a5988c');
      for (let x = poly[0].x + 8; x < poly[1].x; x += 12) pen.line(x, poly[0].y, x - 4, poly[0].y + 6, 1, '#6f655c');
      ctx.restore();
    }
    for (const { poly } of level.springs) {
      fillPoly(poly, '#5b9d98');
      for (let x = poly[0].x + 6; x < poly[1].x - 3; x += 9) pen.line(x, poly[0].y, x + 4, poly[0].y - 6, 2, '#5b9d98');
    }
  }
  function machines(level) {
    for (const q of level.wheels) {
      ring(q.x, q.y, q.R, 'rgba(60,54,70,.45)', 3);
      for (let i = 0; i < 6; i++) pen.line(q.x, q.y, q.x + Math.cos((i / 6) * TAU) * q.R, q.y + Math.sin((i / 6) * TAU) * q.R, 1.6, 'rgba(60,54,70,.45)'); // prettier-ignore
    }
    for (const { poly, tilt } of level.movers) {
      fillPoly(poly, tilt ? '#8a6a45' : '#6f7f93');
      if (tilt) fillPoly([{ x: tilt.x, y: tilt.y }, { x: tilt.x + 12, y: tilt.y + 20 }, { x: tilt.x - 12, y: tilt.y + 20 }], '#5f4a35'); // prettier-ignore
    }
    for (const q of level.hangers) {
      ctx.setLineDash([4, 2]);
      pen.line(q.x, q.y, q.x, q.y + q.hangs, 3, '#8b7a55');
      ctx.setLineDash([]);
    }
    for (const q of level.rings) {
      ring(q.x, q.y, 9, GOLD, 4);
      if (q.gate !== undefined) ring(q.x, q.y, 14, 'rgba(201,151,63,.5)', 2);
    }
    for (const q of level.boulders) {
      ctx.fillStyle = '#6b6672';
      ctx.beginPath();
      ctx.arc(q.x, q.y, q.r, 0, TAU);
      ctx.fill();
      ring(q.x, q.y, q.r - 1, '#4b4753', 2);
    }
    for (const q of level.covers) {
      ctx.strokeStyle = '#4f8a4a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let x = q.x + 3; x < q.x + q.w; x += 6) {
        ctx.moveTo(x, q.y + q.h);
        ctx.quadraticCurveTo(x, q.y + 8, x + Math.sin(x) * 5, q.y + 4);
      }
      ctx.stroke();
    }
    for (const q of level.drafts) {
      ctx.fillStyle = 'rgba(150,200,226,.2)';
      ctx.fillRect(q.x, q.y, q.w, q.h);
      for (let y = q.y + 24; y < q.y + q.h; y += 46)
        pen.line(q.x + q.w / 2, y, q.x + q.w / 2, y - 16, 2, 'rgba(90,150,186,.7)');
    }
    for (const q of level.seals) {
      ctx.fillStyle = INKS.gate;
      ctx.fillRect(q.x - 14, q.y + 4, 28, 6);
      ctx.fillStyle = '#5b4417';
      ctx.font = '700 9px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(q.kind.slice(5).toUpperCase(), q.x, q.y);
    }
  }
  const figure = createFigure(ctx, pen);
  return {
    pen,
    // Whoever is playing, waiting to begin.
    standing: (x, y) => figure({ x, y, vx: 0, vy: 0, face: 1, onGround: true }, 0),
    label(x, y, name) {
      ctx.font = '800 9px ui-monospace, monospace';
      ctx.textAlign = 'center';
      const w = ctx.measureText(name).width + 10;
      ctx.fillStyle = '#2a2731';
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - 7, w, 14, 4);
      ctx.fill();
      ctx.fillStyle = '#f2eff6';
      ctx.fillText(name, x, y + 3.2);
    },
    // eye: { x, y } in the room's own units; k: pixels to a unit; w, h: the canvas, in pixels.
    room(level, eye, k, w, h) {
      Object.assign(view, { w: w / k, h: h / k });
      Object.assign(scene, { place: level, x: eye.x, y: eye.y });
      ctx.setTransform(k, 0, 0, k, -eye.x * k, -eye.y * k);
      ctx.lineCap = ctx.lineJoin = 'round';
      scenery.drawBackdrop();
      scenery.drawProps();
      ground(level);
      scenery.drawTrim();
      machines(level);
      scenery.drawProps(true);
    },
    // A bit of a room by itself, to fit in a box of w by h: for the drawers.
    bit(level, box, w, h) {
      const k = Math.min(w / (box.w * SIZE), h / (box.h * SIZE)) * 0.86;
      Object.assign(view, { w: 1e5, h: 1e5 });
      Object.assign(scene, { place: { ...level, decor: level.decor }, x: 0, y: 0, plain: false });
      ctx.save();
      ctx.setTransform(
        k,
        0,
        0,
        k,
        w / 2 - (OFFSET + (box.c + box.w / 2) * SIZE) * k,
        h / 2 - (box.r + box.h / 2) * SIZE * k,
      );
      ctx.beginPath();
      ctx.rect(OFFSET + SIZE, SIZE, level.playfield.width - SIZE * 2, level.playfield.height - SIZE * 2 - 27);
      ctx.clip();
      scenery.drawProps();
      ground(level);
      machines(level);
      scenery.drawProps(true);
      ctx.restore();
    },
  };
}
