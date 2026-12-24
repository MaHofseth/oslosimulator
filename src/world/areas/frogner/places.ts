import { walls } from '../../jernbanetorget/kit';
import { figure, noise, type Builder, type Face, type Point } from '../../landmarks/builder';
import { PLAIN, type Works } from '../karljohan/kit';
import { corners, type Height } from '../karljohansgate/houses';
import { GLASS } from '../karljohansgate/textures';
import { away, type Piece } from './line';
import { DECAL, SIGN, type Name } from './textures';

type Rails = readonly Piece[];
const GRANITE = '#b9b6ae', BRONZE = '#7b8478';

const word = (b: Works, f: Face, name: Name, y: number, high: number, css: string, out: number): void => { const { cell, wide } = SIGN[name], half = (high * wide) / 2; b.panel('decal', f, f.len / 2 - half, f.len / 2 + half, y, y + high, out, css, 1, cell); };

/** What single houses have beyond the plain model, by number in OpenStreetMap. `p` is the footprint. */
export const SPECIAL: Record<number, (b: Works, p: number[], at: { base: number; top: number }, y: Height) => void> = {
  /** Sommerro, built for the electricity company (Bjercke and Eliassen, 1930s): a row of pale piers along the park, and the name over the door. */
  88639599: (b, p, { base, top }, y) => {
    const front = walls(corners(p)).filter((f) => f.dv > 0 && f.len > 9 && f.v < -355).sort((a, c) => a.u - c.u);
    for (const f of front) {
      const n = Math.round(f.len / 5.4), g = y(f.u + f.du * f.len / 2, -(f.v + f.dv * f.len / 2));
      for (let i = 0; i <= n; i++) { const x = 0.5 + (i * (f.len - 1)) / n; b.bar(f, x - 0.45, x + 0.45, g - 1, base - 0.1, 0, 0.5, '#d8ccb6'); }
      b.bar(f, 0, f.len, base - 0.35, base + 0.35, 0, 0.6, '#d8ccb6'); b.bar(f, 0, f.len, top - 0.1, top + 0.4, 0, 0.45, '#7a5244');
    }
    const f = front.reduce((a, c) => (c.len > a.len ? c : a)); word(b, f, 'SOMMERRO', base - 0.24, 0.5, '#8a6a34', 0.63);
  },
  /** Indekshuset (John Engh, 1964): concrete posts all the way up. */
  669285221: (b, p, { base, top }) => {
    for (const f of walls(corners(p))) if (f.len > 9) { const n = Math.round((f.len - 0.6) / 1.95), q = (f.len - 0.6) / n; for (let i = 0; i <= n; i++) { const x = 0.3 + i * q; b.bar(f, x - 0.11, x + 0.11, base, top, 0, 0.1, '#b7b4ab'); } }
    b.box('stone', [-494, -484, -485, -476], top, top + 3.2, '#8f8c84', 1, false);
  },
  /** Frognerveien 47: a pediment over a tall arched window towards the street. */
  88051947: (b, p, { base, top }) => {
    const f = walls(corners(p, 1.5)).filter((w) => w.len > 8).reduce((a, c) => { const s = (w: Face): number => w.du - w.dv; return s(c) > s(a) ? c : a; });
    const x = f.len / 2, w = Math.min(4.6, x - 0.2);
    b.bar(f, x - w, x + w, base - 1, top + 0.2, 0, 0.45, '#f4f3ee'); b.pediment('stone', f, x - w - 0.3, x + w + 0.3, top + 0.2, 1.9, 0.75, '#f4f3ee', '#ffffff');
    b.panel('glass', f, x - 1.2, x + 1.2, base - 0.2, top - 1, 0.47, '#ffffff', 1, GLASS.cross);
    for (const e of [-w + 0.5, -2, 2, w - 0.5]) b.bar(f, x + e - 0.3, x + e + 0.3, base - 1, top + 0.1, 0.45, 0.6, '#ffffff');
  },
};

/** Fountain, mast and statues of Solli plass. The trams run straight through the basin, so nothing stands near their rails. */
export const SOLLI = { basin: { x: -574, z: 425.3, r: 8.2 }, churchill: [-541, 437.8], key: [-513.5, 387.5] } as const;
/** Where the jets are: a ring of them, without those the trams would hit. */
export const jets = (tracks: Rails): [x: number, z: number][] => { const { x, z, r } = SOLLI.basin; return [...Array(56).keys()].flatMap((i) => { const a = (i / 56) * Math.PI * 2; return (i % 4 ? [r - 1.4] : [r - 1.4, r - 4.2]).map((q): [number, number] => [x + Math.cos(a) * q, z + Math.sin(a) * q]); }).filter(([a, c]) => away(tracks, a, c) > 2.1); };
export const mast = (tracks: Rails): [x: number, z: number] => { // the spot in the basin with most room
  const { x, z } = SOLLI.basin; let best: [number, number] = [x, z], most = 0;
  for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) { const a = x + i * 0.4, c = z + j * 0.4, d = away(tracks, a, c); if (d > most) { most = d; best = [a, c]; } }
  return best;
};

export function solli(b: Works, wet: Works, y: Height, tracks: Rails): void {
  const { x, z, r } = SOLLI.basin, g = y(x, z), n = 48;
  for (let i = 0; i < n; i++) { // granite edge, open where the rails go in and out
    const a = (i / n) * Math.PI * 2, c = ((i + 1) / n) * Math.PI * 2, m = (a + c) / 2, p = (q: number, t: number, h: number): Point => [x + Math.cos(t) * q, y(x + Math.cos(t) * q, z + Math.sin(t) * q) + h, -(z + Math.sin(t) * q)];
    const clear = away(tracks, x + Math.cos(m) * r, z + Math.sin(m) * r) > 2.2, h = clear ? 0.24 : 0.03;
    b.quad('stone', p(r + 0.35, a, h), p(r + 0.35, c, h), p(r - 0.25, c, h), p(r - 0.25, a, h), GRANITE, PLAIN);
    if (clear) { b.quad('stone', p(r + 0.35, c, -0.2), p(r + 0.35, a, -0.2), p(r + 0.35, a, h), p(r + 0.35, c, h), GRANITE, PLAIN, 0.85); b.quad('stone', p(r - 0.25, a, -0.2), p(r - 0.25, c, -0.2), p(r - 0.25, c, h), p(r - 0.25, a, h), GRANITE, PLAIN, 0.7); }
  }
  for (const [jx, jz] of jets(tracks)) {
    const h = 1.1 + noise(jx) * 0.5, w = 0.42; for (const [du, dv] of [[w, 0], [0, w]]) wet.quad('decal', [jx - du, g, -jz - dv], [jx + du, g, -jz + dv], [jx + du, g + h, -jz + dv], [jx - du, g + h, -jz - dv], '#ffffff', DECAL.jet);
    b.post(jx, -jz, g - 0.1, g + 0.12, 0.06, '#6f7376', 5);
  }
  const [mx, mz] = mast(tracks); b.lathe('stone', [mx, -mz], [[0.55, g - 0.2], [0.55, g + 0.35], [0.3, g + 0.4]], GRANITE, 10); b.post(mx, -mz, g + 0.4, g + 15.5, 0.11, '#7c8285', 6);
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; b.tube([{ p: [mx, g + 15, -mz], r: 0.05 }, { p: [mx + Math.cos(a) * 1.1, g + 15.2, -mz + Math.sin(a) * 1.1], r: 0.05 }], '#7c8285', 4); b.box('stone', [mx + Math.cos(a) * 1.1 - 0.28, -mz + Math.sin(a) * 1.1 - 0.28, mx + Math.cos(a) * 1.1 + 0.28, -mz + Math.sin(a) * 1.1 + 0.28], g + 15.05, g + 15.25, '#8a9093'); }
  // Churchill (Ivor Roberts-Jones, 1976), in a long coat and leaning on a stick.
  const [cx, cz] = SOLLI.churchill, k = y(cx, cz); b.lathe('stone', [cx, -cz], [[1, k - 0.3], [1, k + 0.35], [0.9, k + 0.4], [0, k + 0.4]], GRANITE, 4);
  coat(b, [cx, k + 0.4, -cz], 2.7);
  // Rodin's man with the key (1902), given by the town's friends of art and set up in the little park.
  const [sx, sz] = SOLLI.key, s = y(sx, sz); b.box('stone', [sx - 0.8, -sz - 0.8, sx + 0.8, -sz + 0.8], s - 0.3, s + 0.3, GRANITE); b.box('stone', [sx - 0.6, -sz - 0.6, sx + 0.6, -sz + 0.6], s + 0.3, s + 1.5, '#c6c2b8');
  figure(b, [sx, s + 1.5, -sz], 2.1, BRONZE, 0); b.block([sx - 0.8, -sz - 0.8, sx + 0.8, -sz + 0.8], s - 0.3, s + 3.4); b.block([cx - 0.7, -cz - 0.7, cx + 0.7, -cz + 0.7], k - 0.3, k + 3);
}

/** A heavy man in an overcoat, from far enough away. */
function coat(b: Builder, [u, y, v]: Point, h: number): void {
  const r = h / 2, q = (t: number): number => y + t * h;
  b.tube([{ p: [u, y, v], r: 0.3 * r }, { p: [u, q(0.35), v], r: 0.3 * r }, { p: [u + 0.04, q(0.6), v], r: 0.33 * r }, { p: [u + 0.06, q(0.8), v], r: 0.3 * r }, { p: [u + 0.08, q(0.86), v], r: 0.13 * r }], BRONZE, 8);
  b.egg([u + 0.1, q(0.93), v], [0.14 * r, 0.17 * r, 0.14 * r], BRONZE, 0, 8);
  for (const s of [-1, 1]) b.tube([{ p: [u, q(0.78), v + s * 0.28 * r], r: 0.11 * r }, { p: [u + 0.08, q(0.58), v + s * 0.4 * r], r: 0.1 * r }, { p: [u + 0.22 * r, q(0.44), v + s * 0.34 * r], r: 0.08 * r }], BRONZE, 6);
  b.post(u + 0.26 * r, v - 0.34 * r, y, q(0.46), 0.03, BRONZE, 4);
}
