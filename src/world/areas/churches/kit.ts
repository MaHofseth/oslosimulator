import * as THREE from 'three';
import { noise, type Cell, type Face, type Layer, type Point, type Spot } from '../../landmarks/builder';
import { Model } from '../stortorvet/kit';

const TILE = 4.4, HIGH = Math.sqrt(3) / 2;

/** The kit of Paulus kirke, and what these two need besides: pointed windows and walls that lean. The layer `yellow` is rough granite here, and `tiles` slate. */
export class Church extends Model {
  /** The outline of a pointed arch over `w`, from its left foot over the point to the right; both sides are struck from the other's foot. `by` is how far outside it. */
  private pointed(x: number, w: number, spring: number, by: number, n = 6): Spot[] {
    const r = w / 2, R = w + by, last = Math.acos(r / R), left = Array.from({ length: n + 1 }, (_, i): Spot => { const a = (last * i) / n; return [x + r - Math.cos(a) * R, spring + Math.sin(a) * R]; });
    return [...left, ...left.slice(0, -1).reverse().map(([p, y]): Spot => [2 * x - p, y])];
  }
  /** A moulding round a pointed arch, down to `y0` on both sides. */
  hood(layer: Layer, f: Face, x: number, w: number, y0: number, top: number, rim: number, out: number, css: string, k = 1): void {
    const spring = top - w * HIGH, a = this.pointed(x, w, spring, 0), b = this.pointed(x, w, spring, rim), uv = (q: Spot): Spot => [q[0] / TILE, q[1] / TILE];
    for (let i = 0; i + 1 < a.length; i++) {
      const lo = uv(a[i]), hi = uv(b[i + 1]), at = (q: Spot, o: number): Point => this.at(f, q[0], q[1], o);
      this.quad(layer, at(a[i], out), at(a[i + 1], out), at(b[i + 1], out), at(b[i], out), css, [lo[0], lo[1], hi[0], hi[1]], k);
      this.quad(layer, at(b[i], out), at(b[i + 1], out), at(b[i + 1], 0), at(b[i], 0), css, [lo[0], lo[1], lo[0] + 0.1, lo[1] + 0.05], k * 1.05);
      this.quad(layer, at(a[i], 0), at(a[i + 1], 0), at(a[i + 1], out), at(a[i], out), css, [lo[0], lo[1], lo[0] + 0.1, lo[1] + 0.05], k * 0.6);
    }
    for (const s of [-1, 1]) { const m = x + s * (w / 2 + rim / 2); this.slab(layer, f, m - rim / 2, m + rim / 2, y0, spring, 0, out, css, k, false); }
  }
  /** What fills a pointed arch: glass, a door or louvres. */
  lancet(f: Face, x: number, w: number, y0: number, top: number, c: Cell, out = 0.03, k = 0.95): void {
    const p = this.pointed(x, w, top - w * HIGH, 0), uv = (a: number, y: number): Spot => [c[0] + ((a - x) / w + 0.5) * (c[2] - c[0]), c[1] + ((y - y0) / (top - y0)) * (c[3] - c[1])];
    for (let i = 0; i + 1 < p.length; i++) { const [a, b] = [p[i], p[i + 1]], lo = uv(a[0], y0), hi = uv(b[0], (a[1] + b[1]) / 2); this.quad('glass', this.at(f, a[0], y0, out), this.at(f, b[0], y0, out), this.at(f, b[0], b[1], out), this.at(f, a[0], a[1], out), '#ffffff', [lo[0], lo[1], hi[0], hi[1]], k); }
  }
  /** Wooden shutters in a pointed arch, of boards. */
  shutter(f: Face, x: number, w: number, y0: number, top: number, css: string): void {
    this.shape('stone', f, [[x - w / 2, y0], [x + w / 2, y0], ...this.pointed(x, w, top - w * HIGH, 0).reverse()], 0.03, css);
    for (let i = 1; i < 6; i++) { const y = y0 + ((top - w * HIGH - y0) * i) / 6; this.slab('stone', f, x - w / 2, x + w / 2, y, y + 0.05, 0, 0.06, css, 0.6, false); }
  }
  /** A pointed window with a moulding of brick and a sloping sill. */
  window(f: Face, x: number, w: number, y0: number, top: number, c: Cell, css: string, sill: string, rim = 0.22, out = 0.12): void {
    this.lancet(f, x, w, y0, top, c); this.hood('brick', f, x, w, y0, top, rim, out, css, 0.92); this.slab('stone', f, x - w / 2 - rim, x + w / 2 + rim, y0 - 0.2, y0, 0, out + 0.06, sill);
  }
  /** A wall or roof of four corners that need not stand upright, textured in metres; the last two may be one. */
  facet(layer: Layer, a: Point, b: Point, c: Point, d: Point, css: string, k = 1): void {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]); this.quad(layer, a, b, c, d, css, [0, 0, l / TILE, h / TILE], k);
  }
  /** A buttress in two steps under sloping caps of stone: `y1` and `y2` are where the steps end. */
  buttress(layer: Layer, f: Face, x: number, wide: number, foot: number, y1: number, y2: number, d1: number, d2: number, css: string, cap: string): void {
    const w = wide / 2; this.slab(layer, f, x - w, x + w, foot, y1, 0, d1, css, 1, false); this.slab(layer, f, x - w, x + w, y1, y2, 0, d2, css, 1, false);
    for (const [y, from, to, up] of [[y1, d2, d1, 0.55], [y2, 0, d2, 0.6]]) {
      const e = 0.05, p = (s: number, h: number, o: number): Point => this.at(f, x + s * (w + e), h, o);
      this.quad('top', p(-1, y, to + e), p(1, y, to + e), p(1, y + up, from), p(-1, y + up, from), cap, [0, 0, 0.3, 0.2]);
      this.quad('stone', p(-1, y - 0.1, to + e), p(1, y - 0.1, to + e), p(1, y, to + e), p(-1, y, to + e), cap, [0, 0, 0.3, 0.05]);
      for (const s of [-1, 1]) { const a = p(s, y, to + e), b = p(s, y, from), c = p(s, y + up, from); if (s < 0) this.quad('stone', b, a, c, c, cap, [0, 0, 0.1, 0.1], 0.9); else this.quad('stone', a, b, c, c, cap, [0, 0, 0.1, 0.1], 0.9); }
    }
  }
}

function drawn(draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const el = document.createElement('canvas'); el.width = el.height = 1024; draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
/** Granite in uneven courses, 4.4 m square, in near-white to be tinted: Vålerenga kirke. */
export const granite = (): THREE.Texture => drawn((c) => {
  c.fillStyle = '#8f8a80'; c.fillRect(0, 0, 1024, 1024);
  const HIGHS = [70, 52, 84, 60, 76, 50, 88, 64, 72, 56, 82, 66, 74, 58, 72]; let y = 0; // together 1024
  HIGHS.forEach((h, row) => {
    const n = 6 + Math.floor(noise(row * 3.1) * 3), cuts = Array.from({ length: n }, (_, i) => (i + 0.2 + noise(row * 13 + i) * 0.6) / n);
    cuts.forEach((a, i) => {
      const b = i + 1 < n ? cuts[i + 1] : cuts[0] + 1, tone = noise(row * 7.7 + i * 3.9), v = 176 + tone * 66, warm = noise(row * 5.3 + i * 1.7) * 22;
      for (const wrap of [0, -1024]) { const x = a * 1024 + wrap, w = (b - a) * 1024; c.fillStyle = `rgb(${v + 4},${v - 2 - warm * 0.25},${v - 8 - warm * 0.8})`; c.fillRect(x + 2, y + 2, w - 4, h - 4); c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(x + 3, y + 3, w - 6, 3); c.fillStyle = 'rgba(30,26,20,.2)'; c.fillRect(x + 3, y + h - 7, w - 6, 4); }
    });
    y += h;
  });
  for (let i = 0; i < 9000; i++) { c.fillStyle = noise(i + 0.4) > 0.5 ? 'rgba(255,255,255,.10)' : 'rgba(35,32,28,.13)'; c.fillRect(noise(i) * 1024, noise(i + 0.6) * 1024, 4, 3); }
});
/** Natural slate laid as scales, 2 m square, in near-white to be tinted. */
export const slate = (): THREE.Texture => drawn((c) => {
  c.fillStyle = '#77797a'; c.fillRect(0, 0, 1024, 1024); const N = 8, W = 1024 / N, H = 1024 / 12;
  for (let row = -1; row < 13; row++) for (let i = -1; i <= N; i++) { // the lower end of each scale lies over the next row: painted from the top down, as seen on the roof
    const x = (i + (row & 1 ? 0.5 : 0)) * W, y = row * H, v = 168 + noise(((i + N) % N) * 9.1 + ((row + 12) % 12) * 4.7) * 74, g = noise(((i + N) % N) * 3.3 + ((row + 12) % 12) * 8.1) * 14;
    c.fillStyle = `rgb(${v - g * 0.5},${v + 2},${v - g})`; c.strokeStyle = 'rgba(28,30,32,.6)'; c.lineWidth = 5;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + W, y); c.lineTo(x + W, y + H * 0.75); c.lineTo(x + W / 2, y + H * 1.35); c.lineTo(x, y + H * 0.75); c.closePath(); c.fill(); c.stroke();
  }
});
