// Drawing a map with code: a canvas of letters, with smooth ground, moving things and set dressing kept
// beside it. Every method returns the brush, so they can be chained. room() gives what readRoom() takes.
//   new Brush(80, 60).rect(10, 40, 12, 3).led(26, 44, 6).form('hill', 40, 58, 14, 3, 58).room('A HILL', 120, { kind: 'keys' })
// Columns and rows are counted from the top left; `floor` is the row people stand in.
const STANDS = '#=ics12/\\()%';
export class Brush {
  constructor(cols, rows) {
    this.cols = cols;
    this.rows = rows;
    this.t = Array.from({ length: rows }, () => Array(cols).fill('.'));
    this.forms = [];
    this.tracks = [];
    this.decor = [];
    this.frame();
    this.floor = rows - 3;
  }
  set(c, r, ch) {
    c |= 0;
    r |= 0;
    if (c >= 0 && r >= 0 && c < this.cols && r < this.rows) this.t[r][c] = ch;
    return this;
  }
  get(c, r) {
    return c >= 0 && r >= 0 && c < this.cols && r < this.rows ? this.t[r][c] : '#';
  }
  rect(c, r, w, h, ch = '#') {
    for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) this.set(x, y, ch);
    return this;
  }
  led(c, r, w, ch = '=') {
    for (let x = c; x < c + w; x++) if (this.get(x, r) === '.') this.set(x, r, ch);
    return this;
  }
  form(...f) {
    this.forms.push(f.map((v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)));
    return this;
  }
  track(...f) {
    this.tracks.push(f);
    return this;
  }
  frame() {
    this.rect(0, 0, this.cols, 1);
    this.rect(0, this.rows - 2, this.cols, 2);
    this.rect(0, 0, 1, this.rows);
    this.rect(this.cols - 1, 0, 1, this.rows);
    return this;
  }
  room(name, time, mission, extra = {}) {
    return {
      name,
      time,
      mission,
      ...extra,
      ...(this.decor.length && { decor: this.decor }),
      ...(this.tracks.length && { tracks: this.tracks }),
      ...(this.forms.length && { forms: this.forms }),
      map: this.t.map((r) => r.join('')),
    };
  }
  // Mirror left to right, forms and tracks too.
  flip() {
    const W = this.cols;
    this.t = this.t.map((r) => r.reverse().map((ch) => ({ '/': '\\', '\\': '/', '(': ')', ')': '(' })[ch] || ch));
    this.forms = this.forms.map(([k, ...n]) => {
      if (k === 'ramp' || k === 'rail') {
        const [a, b, c, d, ...z] = n;
        return [k, W - c, d, W - a, b, ...z];
      }
      if (k === 'beam') {
        const [a, b, c, d, ...z] = n;
        return [k, W - c, d, W - a, b, ...z];
      }
      if (k === 'disc') {
        const [a, b, r, t] = n;
        return [k, W - a, b, r, ...(t ? [-t] : [])];
      }
      if (k === 'pipe') {
        const [c, r, w, h, s, b] = n;
        return [k, W - c - w, r, w, h, -s, b];
      }
      const [c, r, w, ...z] = n;
      return [k, W - c - w, r, w, ...z];
    });
    this.tracks = this.tracks.map(([k, a, b, c, d, ...z]) => [k, W - 1 - a, b, W - 1 - c, d, ...z]);
    return this;
  }
  // Takes off sky nobody uses, down to `keep` rows above the highest thing.
  crop(keep = 11) {
    const ROW = {
      ramp: [1, 3, 4],
      hill: [1, 4],
      wave: [1, 5],
      bowl: [1, 4],
      pipe: [1, 5],
      arch: [1, 4],
      disc: [1],
      beam: [1, 3],
      rail: [1, 3],
    };
    let top = 1e9;
    for (let r = 1; r < this.rows - 2 && top === 1e9; r++) if (this.t[r].slice(1, -1).some((ch) => ch !== '.')) top = r;
    for (const [k, ...n] of this.forms)
      top = Math.min(
        top,
        k === 'hill' || k === 'wave' || k === 'pipe'
          ? n[1] - n[3]
          : k === 'arch'
            ? n[4]
            : k === 'disc'
              ? n[1] - n[2]
              : k === 'bowl'
                ? n[1]
                : Math.min(n[1], n[3]),
      );
    for (const [k, c, r, c2, r2] of this.tracks)
      top = Math.min(top, k === 'wheel' ? r - Math.abs(c2 - c) : Math.min(r, r2));
    for (const d of this.decor) top = Math.min(top, d[2]);
    const cut = Math.min(Math.floor(top) - keep, this.rows - 53);
    if (cut <= 0) return this;
    this.t.splice(1, cut);
    this.rows -= cut;
    this.floor -= cut;
    for (const d of this.decor) d[2] = Math.round((d[2] - cut) * 100) / 100;
    for (const f of this.forms) for (const i of ROW[f[0]]) f[i + 1] -= cut;
    for (const q of this.tracks) {
      q[2] -= cut;
      q[4] -= cut;
    }
    return this;
  }
  holds(c, r) {
    return (
      STANDS.includes(this.get(c, r + 1)) ||
      this.forms.some(([k, a, b, x, d, sag]) => {
        if (k !== 'rail' || c + 0.5 < a || c + 0.5 > x) return false;
        const u = (c + 0.5 - a) / (x - a);
        return Math.floor(b + (d - b) * u + sag * 4 * u * (1 - u) + 0.01) === r + 1;
      })
    );
  }
  deco(kind, c, r, w = 1, h = 1, more) {
    this.decor.push([
      kind,
      ...[c, r, w, h].map((v) => Math.round(v * 100) / 100),
      ...(more !== undefined ? [more] : []),
    ]);
    return this;
  }
  grass(c, r, w, h = 2) {
    return this.track('cover', c, r - h + 1, c + w - 1, r);
  }
  wind(c, r1, r2, w = 5) {
    return this.track('draft', c, r1, c + w - 1, r2);
  }
  rope(c, r1, r2) {
    this.rect(c - 1, r1 - 1, 3, 1);
    return this.track('rope', c, r1, c, r2);
  }
}
