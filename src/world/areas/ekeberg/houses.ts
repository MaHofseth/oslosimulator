import { faces, type Point, type Rect } from '../../landmarks/builder';
import { PLAIN, type Hole } from '../karljohan/kit';
import type { House } from '../karljohansgate/houses';
import { GLASS } from '../karljohansgate/textures';
import type { Site } from './kit';
import { SIGN } from './textures';

const RED = '#93503f', BLACK = '#3d4043';
/**
 * The houses along Oslo gate between Bispegata and the bridge over the railway, by their number in OpenStreetMap, drawn with the kit
 * of Karl Johans gate. Looks of Oslo gate 15, 16, 17 and 21 and the roofs are from photographs; the others on the east side are guessed.
 */
export const STREET: readonly House[] = [
  { id: 111548124, floors: 2, css: '#8f8c86', trim: '#aaa69d', front: '#85827c', band: '#85827c', show: ['slab', 'cafe', 'slab'], pane: 'cross', storey: 3.9, shop: 4.4, slate: BLACK, rise: 2.8 }, // Oslo gate 15
  { id: 111548130, floors: 3, css: '#d3a250', trim: '#e3cc98', front: '#dccfab', band: '#c9b88e', show: ['cafe', 'slab', 'books', 'slab'], pane: 'cross', storey: 3.5, shop: 4.2, slate: RED, rise: 2.6 }, // Oslo gate 17
  { id: 111548135, floors: 4, css: '#bd9c6b', trim: '#d6bf94', front: '#b3996f', band: '#a08659', show: ['slab'], pane: 'dark', storey: 3.35, shop: 4, slate: RED, rise: 2.8 }, // Oslo gate 21 and its neighbour
  { id: 111548115, floors: 4, css: '#d5cba9', trim: '#e6dfc6', front: '#c3b892', shop: 1.2, home: true, pane: 'cross', storey: 3.4, slate: RED, dormer: 4, rise: 3.2 },
  { id: 111548126, floors: 4, css: '#dcc885', trim: '#ece0b4', front: '#c8b474', shop: 1.2, home: true, pane: 'cross', storey: 3.35, slate: BLACK, rise: 2.6 },
  { id: 111548131, floors: 4, css: '#d2b673', trim: '#e6d7a6', front: '#b9a068', shop: 1.2, home: true, pane: 'cross', storey: 3.35, slate: RED, dormer: 3, rise: 2.8 },
  { id: 111548119, floors: 3, css: '#e2d9bd', trim: '#f0ebdb', front: '#efe9da', shop: 1.5, home: true, pane: 'cross', storey: 3.4, slate: BLACK, rise: 2.6 }, // Oslo gate 16
  { id: 111548138, floors: 2, css: '#cfc4ac', trim: '#e2dac6', front: '#bdb198', band: '#a99d84', show: ['slab', 'cafe'], pane: 'cross', storey: 3.5, shop: 4.2, slate: BLACK, rise: 2.6 },
  { id: 111548122, floors: 3, css: '#cbb28a', trim: '#e0cfaa', front: '#b89f78', band: '#8c7759', show: ['slab', 'bags', 'slab'], pane: 'cross', storey: 3.4, shop: 4.1, slate: BLACK, rise: 2.8 },
  { id: 111548125, floors: 4, css: '#b7b3a4', trim: '#d1cdbe', front: '#a39f90', band: '#7f7b6f', show: ['books', 'slab', 'cafe', 'slab'], pane: 'cross', storey: 3.3, shop: 4.1, slate: RED, rise: 2.8 },
  { id: 111548118, floors: 4, css: '#ddca8d', trim: '#e9ddb4', front: '#c7b67e', shop: 1.4, home: true, pane: 'cross', storey: 3.3, slate: RED, rise: 2.6 },
];

/** A block of flats standing alone between the railway and the hospital, whose neighbours are gone: blank end walls and a saddle roof. `long` is the axis of its ridge. */
export function alone(b: Site, [u0, v0, u1, v1]: Rect, g: number, o: { floors: number; css: string; gable: string; tile: string; long: 'u' | 'v' }): void {
  const base = g + 1.1, eaves = base + o.floors * 3.35 + 0.3, half = (o.long === 'u' ? v1 - v0 : u1 - u0) / 2, ridge = eaves + half * 0.72;
  faces([u0, v0, u1, v1]).forEach((f, i) => {
    const end = (i % 2 === 1) === (o.long === 'u');
    b.panel('stone', f, 0, f.len, g - 1, base, 0.04, '#a5a097');
    if (end) { b.panel('yellow', f, 0, f.len, base, eaves, 0, o.gable); b.shape('yellow', f, [[0, eaves], [f.len, eaves], [f.len / 2, ridge]], 0, o.gable); b.panel('glass', f, f.len / 2 - 0.4, f.len / 2 + 0.4, eaves + 1.1, eaves + 2.2, 0.03, '#ffffff', 0.95, GLASS.cross); return; }
    const n = Math.round(f.len / 2.5), bay = f.len / n, holes: Hole[] = []; for (let k = 0; k < o.floors; k++) for (let j = 0; j < n; j++) { const y = base + k * 3.35, door = k === 0 && j === n >> 1 && i === 0; holes.push({ x: (j + 0.5) * bay, w: door ? 1.3 : 1.1, y0: door ? base : y + 0.9, y1: y + 2.85, depth: 0.18, fill: door ? GLASS.oak : GLASS.cross }); }
    b.wall('yellow', f, 0, f.len, base, eaves, o.css, holes); for (const h of holes) if (h.y0 > base) b.trim(f, h, 0.13, '#efeadc', h.y0 > base + 3 && h.y0 < base + 6 ? 0.2 : 0);
    b.bar(f, 0, f.len, base + 3.2, base + 3.4, 0, 0.1, '#e6e0d0'); b.bar(f, 0, f.len, eaves - 0.35, eaves, 0, 0.28, '#e6e0d0');
  });
  b.ridged([u0, v0, u1, v1], eaves, ridge, o.long, o.tile, 0.4, '#8f8d88');
  for (const k of [0.25, 0.72]) { const [u, v] = o.long === 'u' ? [u0 + (u1 - u0) * k, (v0 + v1) / 2] : [(u0 + u1) / 2, v0 + (v1 - v0) * k]; b.chimney(u, v, ridge - 1, ridge + 1.3, 0.45, '#9a6a58'); }
  b.block([u0, v0, u1, v1], g - 2, eaves + 1);
}

const OCHRE = '#c79a45', BROWN = '#5e4030', TILE = '#7c4a3c';
/**
 * Karlsborg, the ochre wooden house in the Swiss style above the line before Ekebergparken: boarded walls on rubble, dark
 * window frames, balconies and a carved gable over the middle. Its front looks west; `y` is the ground in this frame.
 */
export function karlsborg(b: Site, y: (u: number, v: number) => number): void {
  const base = y(10, 13) - 0.6, first = base + 3.3, eaves = first + 3.4;
  const box = ([u0, v0, u1, v1]: Rect, top: number, keep: (i: number) => boolean): void => faces([u0, v0, u1, v1]).forEach((f, i) => {
    if (!keep(i)) return;
    const q = b.at(f, f.len / 2, 0, 0.5), low = Math.min(y(q[0], q[2]), base) - 1.4, n = Math.max(1, Math.round(f.len / 2.4)), bay = f.len / n, holes: Hole[] = [];
    for (let k = 0; k < (top > first + 3 ? 2 : 1); k++) for (let j = 0; j < n; j++) holes.push({ x: (j + 0.5) * bay, w: 1.05, y0: base + k * 3.3 + 0.85, y1: base + k * 3.3 + 2.6, depth: 0.12, fill: GLASS.cross });
    b.panel('brick', f, 0, f.len, low, base, 0.08, '#a9a195'); if (base - low > 3) b.bays(f, 1, f.len - 1, base - 1.5, base - 0.6, 3.4, GLASS.dark, 0.1);
    b.wall('yellow', f, 0, f.len, base, top, OCHRE, holes); for (const h of holes) b.trim(f, h, 0.14, BROWN, 0.12);
    b.bar(f, 0, f.len, base - 0.05, base + 0.16, 0, 0.1, BROWN); if (top > first) b.bar(f, 0, f.len, first - 0.16, first + 0.12, 0, 0.08, BROWN); for (const x of [0.1, f.len - 0.1]) b.bar(f, x - 0.1, x + 0.1, base, top, 0, 0.07, BROWN);
  });
  const main: Rect = [0.1, 3, 21.1, 14], bay: Rect = [5.9, 0.1, 16, 5], back: Rect = [0.1, 13.5, 6.3, 18.1];
  box(main, eaves, () => true); box(bay, eaves, (i) => i !== 2); box(back, eaves - 2.6, (i) => i !== 0);
  b.ridged(main, eaves, eaves + 4.6, 'u', TILE, 0.9, BROWN); b.quad('top', [-0.4, eaves - 3, 18.6], [-0.4, eaves - 1.8, 13.4], [6.8, eaves - 1.8, 13.4], [6.8, eaves - 3, 18.6], '#6e5048', PLAIN);
  for (const u of [0.1, 21.1]) { const f = faces(main)[u > 1 ? 1 : 3]; b.shape('yellow', f, [[0, eaves], [11, eaves], [5.5, eaves + 4.5]], 0, OCHRE); b.panel('glass', f, 5, 6, eaves + 1, eaves + 2.4, 0.03, '#ffffff', 1, GLASS.cross); }
  // The middle gable with its carved boards, the name, and a balcony on brackets.
  const f = faces(bay)[0], m = f.len / 2, peak = eaves + 5.1; b.shape('yellow', f, [[0, eaves], [f.len, eaves], [m, peak - 0.1]], 0, OCHRE);
  b.ridged([bay[0], bay[1], bay[2], 8.5], eaves, peak, 'v', TILE, 0.9, BROWN); b.panel('glass', f, m - 0.8, m + 0.8, eaves + 0.6, eaves + 2.4, 0.03, '#ffffff', 1, GLASS.cross);
  for (const s of [-1, 1]) { b.rake('stone', f, s < 0 ? [m - 2, peak - 2.1] : [m, peak - 0.4], s < 0 ? [m, peak - 0.4] : [m + 2, peak - 2.1], 0.16, 0.75, 0.9, BROWN); for (let i = 0; i < 5; i++) b.bar(f, m + s * (0.35 + i * 0.36) - 0.07, m + s * (0.35 + i * 0.36) + 0.07, peak - 1.9, peak - 0.75 - i * 0.28, 0.78, 0.86, BROWN); } b.bar(f, m - 2, m + 2, peak - 2.1, peak - 1.95, 0.75, 0.9, BROWN); b.bar(f, m - 0.07, m + 0.07, peak - 2.1, peak - 0.1, 0.75, 0.9, BROWN);
  b.bar(f, 0.4, f.len - 0.4, first - 0.25, first, 0, 1.5, BROWN); b.strip(f, 0.4, f.len - 0.4, first, first + 1, 1.45, SIGN.picket, 2.2); for (const x of [0.6, 3.4, 6.7, f.len - 0.6]) { b.rod(b.at(f, x, base, 1.4), b.at(f, x, eaves - 0.2, 1.4), 0.08, BROWN); } b.bar(f, 0.3, f.len - 0.3, eaves - 0.35, eaves - 0.15, 0.05, 1.5, BROWN);
  b.panel('decal', f, m - 2.2, m + 2.2, eaves - 0.12, eaves + 0.5, 0.06, '#ffffff', 1, SIGN.karlsborg);
  for (const u of [4.2, 17.4]) b.chimney(u, 8.5, eaves + 3, eaves + 5.8, 0.42, '#8d5e4c');
  b.block([0, 0, 21.2, 14], base - 4, eaves + 2);
}

/** Kongsveien 23 in Ekebergparken: a white wooden house of two floors with a dark hipped roof. */
export function white(b: Site, y: (u: number, v: number) => number): void {
  const main: Rect = [0.1, 1.4, 16.3, 13.7], front: Rect = [5.4, 0.1, 11.2, 2], base = y(8, 11) - 0.4, eaves = base + 6.6, CSS = '#eeece4';
  for (const [r, keep] of [[main, 4], [front, 1]] as const) faces(r).forEach((f, i) => {
    if (i > keep && keep === 1) return;
    const q = b.at(f, f.len / 2, 0, 0.5), n = Math.max(1, Math.round(f.len / 2.5)), bay = f.len / n, holes: Hole[] = [];
    if (f.len > 3) for (let k = 0; k < 2; k++) for (let j = 0; j < n; j++) holes.push({ x: (j + 0.5) * bay, w: 1.1, y0: base + k * 3.2 + 0.9, y1: base + k * 3.2 + 2.6, depth: 0.12, fill: GLASS.white });
    b.panel('brick', f, 0, f.len, Math.min(y(q[0], q[2]), base) - 1.4, base, 0.06, '#a39d93'); b.wall('yellow', f, 0, f.len, base, eaves, CSS, holes); for (const h of holes) b.trim(f, h, 0.13, '#ffffff', 0.12); b.bar(f, 0, f.len, eaves - 0.3, eaves, 0, 0.18, '#ffffff');
  });
  b.hipped(main, eaves, eaves + 4.4, BLACK, 0.6); const f = faces(front)[0]; b.shape('yellow', f, [[0, eaves], [f.len, eaves], [f.len / 2, eaves + 2.2]], 0, CSS); b.ridged([front[0], front[1], front[2], 6], eaves, eaves + 2.2, 'v', BLACK, 0.4, '#ffffff');
  for (const u of [5, 11.4]) b.chimney(u, 7.6, eaves + 3, eaves + 5.5, 0.4, '#8d5e4c');
  b.block([0, 0, 16.4, 13.8], base - 3, eaves + 1);
}

/** "Indre rom VI" by Per Inge Bjørlo in Ekebergparken: a low swelling shape of polished steel that one can walk into. Its form is simplified. */
export function steel(b: Site, g: number): void {
  const n = 12, rows = 5, p = (i: number, j: number): Point => { const a = (j / n) * Math.PI * 2, t = (i / rows) * Math.PI * 0.5, k = 1 + 0.1 * Math.sin(a * 3 + i); return [2.3 + Math.cos(a) * Math.cos(t) * 2.3 * k, g - 0.4 + Math.sin(t) * 3.3, 3.7 + Math.sin(a) * Math.cos(t) * 3.6 * k]; };
  for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) b.quad('stone', p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j), '#c6cccf', PLAIN, 0.85 + 0.3 * ((i + j) % 2) * 0.6);
  b.panel('stone', { u: 1.6, v: -0.02, du: 1, dv: 0, len: 1.4 }, 0, 1.2, g, g + 1.9, 0.08, '#1f2224', 1, PLAIN); b.block([0, 0, 4.5, 7.4], g - 1, g + 2.6);
}

/** The red kiosk by the stop at Holtet: boards, a hipped tiled roof and a small turret with a clock. Its front looks at the track. */
export function kiosk(b: Site, g: number): void {
  const r: Rect = [0.1, 0.1, 6.7, 5.1], eaves = g + 3, red = '#9c3b2e', trim = '#e8dcc0';
  for (const [i, f] of faces(r).entries()) {
    const holes: Hole[] = i === 0 || i === 2 ? [{ x: 1.7, w: 1.9, y0: g + 1.05, y1: g + 2.3, depth: 0.12, fill: GLASS.cafe }, { x: 4, w: 0.95, y0: g + 0.15, y1: g + 2.3, depth: 0.12, fill: GLASS.door }, { x: 5.6, w: 0.95, y0: g + 1.05, y1: g + 2.3, depth: 0.12, fill: GLASS.cross }] : [1.4, 3.6].map((x) => ({ x, w: 1, y0: g + 1.05, y1: g + 2.3, depth: 0.12, fill: GLASS.cross }));
    b.panel('stone', f, 0, f.len, g - 0.6, g + 0.15, 0.05, '#9d988e'); b.wall('yellow', f, 0, f.len, g + 0.15, eaves, red, holes); for (const h of holes) b.trim(f, h, 0.1, trim); for (const x of [0.07, f.len - 0.07]) b.bar(f, x - 0.07, x + 0.07, g + 0.15, eaves, 0, 0.05, trim);
  }
  b.hipped(r, eaves, eaves + 2.1, '#a5513c', 0.7); const t: Rect = [2.75, 1.95, 4.05, 3.25]; for (const f of faces(t)) { b.panel('yellow', f, 0, 1.3, eaves + 0.9, eaves + 2.9, 0, red); b.panel('decal', f, 0.2, 1.1, eaves + 1.95, eaves + 2.8, 0.03, '#ffffff', 1, SIGN.clock); } b.hipped(t, eaves + 2.9, eaves + 3.7, '#a5513c', 0.2);
  b.panel('decal', faces(r)[0], 0.5, 2.9, g + 2.35, g + 2.9, 0.09, '#ffffff', 1, SIGN.kiosk);
  b.block(r, g - 1, eaves + 1);
}
