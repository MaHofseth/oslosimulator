import * as THREE from 'three';
import type { Cell, Layer, Point } from '../../landmarks/builder';
import { Model } from '../stortorvet/kit';

type Pen = CanvasRenderingContext2D;
function canvas(w: number, h: number, draw: (c: Pen) => void, repeat = true): THREE.CanvasTexture {
  const el = document.createElement('canvas'); el.width = w; el.height = h; draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const grain = (n: number): number => { const s = Math.sin(n * 91.7) * 43758.5453; return s - Math.floor(s); };

/** How many metres of a wall one repeat of each picture covers. */
export const MESH = 12, SEAMS = 6;
/** Woven steel in slanting strips, with the frame that carries it showing through as shadows. Near-white, tinted by the colour of each face. */
export const mesh = (): THREE.Texture => canvas(512, 512, (c) => {
  c.fillStyle = '#dcdedf'; c.fillRect(0, 0, 512, 512);
  // What stands behind: posts and diagonals, blurred by the mesh.
  c.strokeStyle = 'rgba(70,78,86,.075)'; for (const w of [30, 16]) { c.lineWidth = w; for (let i = -1; i < 3; i++) { const x = i * 256; c.beginPath(); c.moveTo(x, 512); c.lineTo(x + 256, 0); c.moveTo(x + 256, 512); c.lineTo(x, 0); c.moveTo(x + 128, 0); c.lineTo(x + 128, 512); c.stroke(); } }
  // Strips that lean, each a little lighter or darker than the next, with a dark joint between them.
  for (let i = -8; i < 16; i++) {
    const x = i * 64, tone = grain(((i % 8) + 8) % 8 + 0.3); c.fillStyle = tone > 0.5 ? `rgba(255,255,255,${(tone - 0.5) * 0.34})` : `rgba(60,68,76,${(0.5 - tone) * 0.28})`;
    c.beginPath(); c.moveTo(x, 512); c.lineTo(x + 64, 512); c.lineTo(x + 64 + 512, 0); c.lineTo(x + 512, 0); c.fill();
    c.strokeStyle = 'rgba(52,58,64,.3)'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x, 512); c.lineTo(x + 512, 0); c.stroke();
  }
  for (let i = 0; i < 9000; i++) { c.fillStyle = grain(i) > 0.5 ? 'rgba(255,255,255,.10)' : 'rgba(40,44,50,.10)'; c.fillRect(grain(i + 0.3) * 512, grain(i + 0.6) * 512, 2, 1); }
});
/** Sheet metal in standing seams, upright. */
export const seams = (): THREE.Texture => canvas(512, 512, (c) => {
  c.fillStyle = '#d6d6d6'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 10; i++) {
    const x = i * 51.2; c.fillStyle = `rgba(${grain(i) > 0.5 ? '255,255,255' : '0,0,0'},${0.03 + grain(i + 0.4) * 0.07})`; c.fillRect(x, 0, 51.2, 512);
    c.fillStyle = 'rgba(0,0,0,.42)'; c.fillRect(x, 0, 4, 512); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x + 4, 0, 3, 512);
    for (let j = 0; j < 2; j++) { c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(x, ((grain(i * 3 + j) * 0.45 + j * 0.5) * 512) | 0, 51.2, 2.5); }
  }
});
/** Timber laid flat, rounded, one log on the next, 4.4 m square. Near-white, tinted by the colour of each face. */
export const logs = (): THREE.Texture => canvas(512, 512, (c) => {
  const N = 20, h = 512 / N;
  for (let i = 0; i < N; i++) {
    const y = i * h, v = 214 + grain(i) * 26, g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, `rgb(${v - 34},${v - 34},${v - 34})`); g.addColorStop(0.3, `rgb(${v + 10},${v + 10},${v + 10})`); g.addColorStop(0.75, `rgb(${v - 22},${v - 22},${v - 22})`); g.addColorStop(0.9, '#6a6462'); g.addColorStop(1, '#4c4644');
    c.fillStyle = g; c.fillRect(0, y, 512, h + 0.5);
    for (let k = 0; k < 26; k++) { c.fillStyle = grain(i * 31 + k) > 0.5 ? 'rgba(255,255,255,.10)' : 'rgba(40,28,24,.10)'; c.fillRect(grain(i * 17 + k) * 512, y + 2 + grain(i * 5 + k * 3) * (h - 8), 30 + grain(k * 3 + i) * 90, 1.3); }
    c.fillStyle = 'rgba(40,28,24,.4)'; c.fillRect(grain(i * 9.1) * 508, y, 2, h - 2);
  }
});

/** Lettering and pictures that shine after dark, in one sheet. */
const W = 1024, H = 1024, cell = (x: number, y: number, w: number, h: number): Cell => [(x + 1.5) / W, 1 - (y + h - 1.5) / H, (x + w - 1.5) / W, 1 - (y + 1.5) / H];
export const SIGN = { colosseum: cell(0, 0, 1024, 150), ullevaal: cell(0, 150, 1024, 110), screen: cell(0, 270, 760, 330), flag: cell(0, 620, 352, 256), poster: cell(380, 620, 180, 256), poster2: cell(570, 620, 180, 256), neuf: cell(0, 890, 512, 100) };
export const signs = (): THREE.Texture => canvas(W, H, (c) => {
  c.textBaseline = 'middle'; c.textAlign = 'center';
  c.fillStyle = '#fbfaf4'; c.font = '800 150px "Gill Sans", "Trebuchet MS", Arial, sans-serif'; c.strokeStyle = '#3b3f42'; c.lineWidth = 14; c.lineJoin = 'round'; // the letters have dark sides, which are what one sees of them against snow
  [...'COLOSSEUM'].forEach((l, i) => { c.strokeText(l, 62 + i * 112.5, 80, 98); c.fillText(l, 62 + i * 112.5, 80, 98); });
  c.font = '700 92px Arial, sans-serif'; c.fillText('ULLEVAAL STADION', 512, 208, 1000);
  // The screen over the doors shows a film that was never made: a red tram on its way up to the stars.
  const g = c.createLinearGradient(0, 270, 0, 600); g.addColorStop(0, '#0d1440'); g.addColorStop(0.6, '#3a2f7d'); g.addColorStop(1, '#d9694a'); c.fillStyle = g; c.fillRect(0, 270, 760, 330);
  c.fillStyle = '#fff6d8'; for (let i = 0; i < 90; i++) c.fillRect(grain(i) * 760, 270 + grain(i + 0.5) * 210, 1 + grain(i + 0.2) * 3, 1 + grain(i + 0.2) * 3);
  c.beginPath(); c.arc(610, 360, 52, 0, 7); c.fill(); c.fillStyle = '#1b1c3c'; c.beginPath(); c.moveTo(0, 600); for (let i = 0; i <= 20; i++) c.lineTo(i * 38, 560 - grain(i + 0.7) * 46); c.lineTo(760, 600); c.fill();
  c.save(); c.translate(430, 470); c.rotate(-0.32); c.fillStyle = '#c8202c'; c.beginPath(); c.roundRect(-130, -34, 260, 62, 16); c.fill(); c.fillStyle = '#ffe9a8'; for (let i = 0; i < 6; i++) c.fillRect(-114 + i * 39, -22, 30, 24); c.fillStyle = '#22253a'; for (const x of [-80, 70]) { c.beginPath(); c.arc(x, 32, 12, 0, 7); c.fill(); } c.restore();
  c.fillStyle = '#ffffff'; c.font = '800 66px Arial, sans-serif'; c.textAlign = 'left'; c.fillText('SISTE TRIKK', 26, 330); c.font = '600 32px Arial, sans-serif'; c.fillText('til stjernene', 30, 384);
  // The flag: sixteen by twenty-two parts.
  const s = 16; c.fillStyle = '#ba0c2f'; c.fillRect(0, 620, 22 * s, 16 * s); c.fillStyle = '#ffffff'; c.fillRect(6 * s, 620, 4 * s, 16 * s); c.fillRect(0, 620 + 6 * s, 22 * s, 4 * s); c.fillStyle = '#00205b'; c.fillRect(7 * s, 620, 2 * s, 16 * s); c.fillRect(0, 620 + 7 * s, 22 * s, 2 * s);
  for (const [x, a, b, t] of [[380, '#1d3f5c', '#e6b84a', 'FJORDEN'], [570, '#6b2333', '#f0e6d2', 'NATTBUSS']] as const) {
    c.fillStyle = a; c.fillRect(x, 620, 180, 256); c.fillStyle = b; c.beginPath(); c.arc(x + 90, 730, 46, 0, 7); c.fill(); c.fillStyle = a; c.fillRect(x + 30, 738, 120, 14); c.fillStyle = b; c.textAlign = 'center'; c.font = '700 28px Arial, sans-serif'; c.fillText(t, x + 90, 840, 165);
  }
  c.fillStyle = '#fbfbf8'; c.textAlign = 'center'; c.font = '700 92px "Helvetica Neue", Arial, sans-serif'; c.fillText('Chateau Neuf', 256, 942, 500);
}, false);

/**
 * One landmark. Builder's layers are used like this: `yellow` woven steel (`mesh`), or timber (`logs`) at the hotel, `brick` what shines by itself after dark, `stone` everything
 * else that is opaque, `glass` the window atlas, `decal` the sheet of `signs`, `top` and `tiles` what turns white in snow, `tiles` with seams.
 */
export class Landmark extends Model {
  constructor() { super(true); }
  /** A plane with the picture on it in metres, `per` of them to a repeat, from where its corner a is along the building. Seen from both sides. */
  sheet(layer: Layer, a: Point, b: Point, c: Point, d: Point, css: string, k = 1, per = MESH, u = 0, side = -1): void {
    const wide = Math.hypot(b[0] - a[0], b[2] - a[2]) / per, y0 = Math.min(a[1], b[1]) / per, high = (Math.max(Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]))) / per;
    this.pair(side, layer, a, b, c, d, css, [u / per, y0, u / per + wide, y0 + high], k);
  }
  /** A quad that belongs to one of two sides that are each other's mirror images, given as it is for the one where `side` is below 0: on the other its corners go round the other way, so that both have their fronts outwards. */
  pair(side: number, layer: Layer, a: Point, b: Point, c: Point, d: Point, css: string, uv: Cell, k = 1): void {
    if (side < 0) this.quad(layer, a, b, c, d, css, uv, k); else this.quad(layer, b, a, d, c, css, [uv[2], uv[1], uv[0], uv[3]], k);
  }
  /** The same on a roof with seams that run from the eaves up. */
  seam(a: Point, b: Point, c: Point, d: Point, css: string, k = 1): void {
    const w = Math.max(Math.hypot(b[0] - a[0], b[2] - a[2]), Math.hypot(c[0] - d[0], c[2] - d[2])) / SEAMS, h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]) / SEAMS;
    this.tiles.quad('top', a, b, c, d, css, [0, 0, w, h], k);
  }
  /** Solid to whoever walks into it: a quad for the collider only. */
  stop(a: Point, b: Point, c: Point, d: Point): void { for (const [u, y, v] of [a, b, c, a, c, d]) this.solid.push(u, y, -v); }
}
/** Marks every corner of a pane with the middle of the whole pane, so that it is lit or dark as one after dark (`panes` in lmwest.ts). */
export function whole(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.attributes.position, idx = g.index!, root = Array.from({ length: p.count }, (_, i) => i), top = (i: number): number => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  for (let i = 0; i < idx.count; i += 3) { const a = top(idx.getX(i)); for (const j of [1, 2]) root[top(idx.getX(i + j))] = a; }
  const sum = new Float32Array(p.count * 4), out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const r = top(i) * 4; sum[r] += p.getX(i); sum[r + 1] += p.getY(i); sum[r + 2] += p.getZ(i); sum[r + 3]++; }
  for (let i = 0; i < p.count; i++) { const r = top(i) * 4; for (const j of [0, 1, 2]) out[i * 3 + j] = sum[r + j] / sum[r + 3]; }
  return g.setAttribute('pane', new THREE.BufferAttribute(out, 3));
}
/** Lets the light run on over the edges of a curved roof: corners in one place get one way to face. */
export function soften(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.attributes.position, n = g.attributes.normal, sums = new Map<string, THREE.Vector3>(), v = new THREE.Vector3(), key = (i: number): string => `${Math.round(p.getX(i) * 50)},${Math.round(p.getY(i) * 50)},${Math.round(p.getZ(i) * 50)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), s = sums.get(k) ?? new THREE.Vector3(); sums.set(k, s.add(v.fromBufferAttribute(n, i))); }
  for (let i = 0; i < p.count; i++) { v.copy(sums.get(key(i))!).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
