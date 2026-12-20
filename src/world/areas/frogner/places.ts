import { lamps } from '../../../shade/lamps';
import { walls } from '../../jernbanetorget/kit';
import { figure, noise, type Builder, type Face, type Point } from '../../landmarks/builder';
import { PLAIN, type Works } from '../karljohan/kit';
import { corners, type Height } from '../karljohansgate/houses';
import { GLASS } from '../karljohansgate/textures';
import { away, park, type Piece } from './line';
import { DECAL, SIGN, type Name } from './textures';

type Rails = readonly Piece[];
const GRANITE = '#b9b6ae', BRONZE = '#7b8478', IRON = '#2a2d2f';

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

/** The park behind the main gate: beds along the lawn, the bridge with its lamps and dark statues, and the beds of roses beyond it. `u` and `v` are along the axis. */
export const BRIDGE = { v0: 203, v1: 303, left: -9.6, right: 5.6 };
export function axis(b: Works, things: Works, y: Height): void {
  const spot = (u: number, v: number): [number, number] => { const [x, z] = park(u, v); return [x, -z]; };
  const at = (u: number, v: number, h: number): Point => { const [x, z] = park(u, v); return [x, y(x, z) + h, -z]; };
  // Roses along the lawn. OpenStreetMap has the right-hand bed; the left one is taken to mirror it.
  const bed = (u0: number, u1: number, v0: number, v1: number): void => { for (let v = v0, step = 4; v < v1 - 0.1; v += step) { const e = Math.min(v1, v + step); b.quad('decal', at(u0, v, 0.14), at(u1, v, 0.14), at(u1, e, 0.14), at(u0, e, 0.14), '#ffffff', [DECAL.roses[0], DECAL.roses[1], DECAL.roses[2], DECAL.roses[3]]); } };
  bed(13.2, 15.6, 47, 169); bed(-19.6, -17.2, 47, 169);
  for (const [u0, u1] of [[-30, -15], [10, 26]]) for (const [v0, v1] of [[334, 346], [350, 362], [365, 377], [381, 394]]) for (let v = v0 + 0.5; v < v1 - 1; v += 3) bed(u0 + 1, u1 - 1, v, v + 1.7);
  // Parapets of granite, following the roadway, with the arches' walls down to the water.
  const { v0, v1, left, right } = BRIDGE, posts = 10, step = (v1 - v0) / posts;
  for (const [side, u] of [[-1, left], [1, right]] as const) {
    const a = u - side * 0.45, c = u + side * 0.45;
    for (let i = 0; i < 20; i++) {
      const p = v0 + (i * (v1 - v0)) / 20, q = v0 + ((i + 1) * (v1 - v0)) / 20, h = 1.05, P = (w: number, v: number, t: number): Point => at(w, v, t), road = (w: number, v: number, t: number): Point => { const s = at(a, v, t), [x, z] = park(w, v); return [x, s[1], -z]; };
      const [near, far] = side > 0 ? [p, q] : [q, p];
      b.quad('stone', P(a, near, -0.3), P(a, far, -0.3), P(a, far, h), P(a, near, h), GRANITE, [0, 0, 1.3, 0.3], 0.92); // towards the roadway
      b.quad('stone', road(c, far, -5), road(c, near, -5), road(c, near, h), road(c, far, h), GRANITE, [0, 0, 1.3, 1.5], 0.85);
      b.quad('top', road(a, near, h), road(a, far, h), road(c, far, h), road(c, near, h), '#c4c1b9', PLAIN);
    }
    for (let i = 0; i <= posts; i++) {
      const v = v0 + i * step, [x, w] = spot(u, v), g = at(a, v, 0)[1]; // a lamp on every post, and three statues between two of them
      lamp(things, x, w, g); if (i === posts) break;
      for (const k of [0.25, 0.5, 0.75]) { const [sx, sw] = spot(u, v + k * step); b.box('stone', [sx - 0.5, sw - 0.5, sx + 0.5, sw + 0.5], g - 1, at(a, v + k * step, 0)[1] + 1.35, GRANITE, 0.96); shapeOf(things, sx, at(a, v + k * step, 0)[1] + 1.35, sw, i * 3 + k * 4 + side * 40); }
    }
    for (let i = 0; i < 5; i++) { const p = v0 + i * 20, e = [spot(a, p), spot(c, p), spot(c, p + 20), spot(a, p + 20)]; b.prism(side > 0 ? e : [...e].reverse(), at(u, p + 10, 0)[1] - 3, at(u, p + 10, 0)[1] + 1.4); }
  }
}

/** Square granite pillar with a tall iron lantern. */
function lamp(b: Works, x: number, w: number, g: number): void {
  lamps.add(x, g + 3.1, -w, { power: 0.7 });
  b.box('stone', [x - 0.6, w - 0.6, x + 0.6, w + 0.6], g - 1, g + 2.1, GRANITE); b.box('stone', [x - 0.72, w - 0.72, x + 0.72, w + 0.72], g + 2.1, g + 2.3, '#c4c1b9');
  for (const [du, dv] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) b.panel('decal', { u: x - du * 0.42 + dv * 0.42, v: w - dv * 0.42 - du * 0.42, du, dv, len: 0.84 }, 0, 0.84, g + 2.3, g + 3.9, 0, '#ffffff', 1, DECAL.lamp);
  b.box('stone', [x - 0.5, w - 0.5, x + 0.5, w + 0.5], g + 3.9, g + 4.05, IRON); b.lathe('stone', [x, w], [[0.5, g + 4.05], [0.02, g + 4.5]], IRON, 4);
}
/** A statue as it looks from the gate: a dark upright shape, alone or with another beside it. */
function shapeOf(b: Works, x: number, y: number, w: number, n: number): void {
  const two = noise(n) > 0.6, tall = 1.75 + noise(n + 0.3) * 0.35;
  for (const s of two ? [-0.28, 0.28] : [0]) {
    const h = tall * (two && s > 0 ? 0.86 : 1), lean = (noise(n + 0.7) - 0.5) * 0.3 - s * 0.4; b.tube([{ p: [x + s, y, w], r: 0.2 }, { p: [x + s + lean * 0.4, y + h * 0.5, w], r: 0.19 }, { p: [x + s + lean, y + h * 0.82, w], r: 0.23, r2: 0.16 }, { p: [x + s + lean, y + h * 0.88, w], r: 0.08 }], '#3f4a44', 6);
    b.egg([x + s + lean, y + h * 0.95, w], [0.12, 0.15, 0.12], '#3f4a44', 0, 6);
  }
  const a = noise(n + 0.1) * 1.2; b.tube([{ p: [x, y + tall * 0.78, w], r: 0.07 }, { p: [x + 0.45, y + tall * (0.6 + a * 0.4), w + 0.1], r: 0.05 }], '#3f4a44', 4);
}
