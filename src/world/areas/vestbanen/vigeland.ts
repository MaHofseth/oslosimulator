import { lamps } from '../../../shade/lamps';
import type { Face } from '../../landmarks/builder';
import { grow, PLAIN, walls, type Plan } from '../../jernbanetorget/kit';
import { between, corners, facing, Model, type Placed } from './model';
import { DECAL, PANE } from './textures';

/*
 * The main gate of Vigelandsparken (Gustav Vigeland, 1926-42) on Kirkeveien. u = 0 is the middle of the main gate and v runs
 * along the axis of the park, which the paths in OSM give (S). The places of the pillars and the bend of the fence were read off
 * an aerial photograph (A), and heights off a photograph taken square on (P).
 */
const AXIS = { x: -1142, z: -700.4, turn: facing(0.556, -0.831) };
const ground = (u: number) => 37.42 + u * 0.0165, DEEP = 35.5;
const GRANITE = '#e2ded3', DARK = '#c6c1b6', IRON = '#1b1f20', COPPER = '#7fa596';
/** Where the fence bends forward to the two gatehouses. (A) */
const NORTH: Plan = [[22.6, 0], [27, 0.3], [32.2, -1.4], [35.5, -3.1], [39.6, -6.9], [43.4, -12.2], [46, -19.4], [45.6, -26.6]], SOUTH: Plan = [[-22.6, 0], [-27, 1.9], [-31.6, 0.4], [-35.7, -2.2], [-39.6, -5.6], [-42.2, -9.8], [-45, -14.9]];
const LODGES: Plan[] = [[[47.5, -33.6], [48.3, -27.7], [42.4, -27], [41.6, -32.8]], [[-44.2, -21.7], [-43.5, -15.9], [-49.5, -15.2], [-50.2, -21.1]]]; // (S)

export function gate(): Placed {
  const b = new Model(), iron = (u0: number, u1: number, y0: number, y1: number, cell: typeof DECAL.leaf, v = 0) => b.sign(between([u0, v], [u1, v]), 0, u1 - u0, ground((u0 + u1) / 2) + y0, ground((u0 + u1) / 2) + y1, cell, 0);

  // Main gate: two leaves, a grid over them and five lanterns on top.
  iron(-2.05, 2.05, 0.05, 5.5, DECAL.leaf); iron(-2.05, 2.05, 5.6, 7, DECAL.crown);
  for (const y of [5.5, 7]) b.box('stone', [-2.05, -0.08, 2.05, 0.08], ground(0) + y, ground(0) + y + 0.12, IRON);
  for (let i = -2; i <= 2; i++) { iron(i * 0.84 - 0.36, i * 0.84 + 0.36, 7.1, 9.25, DECAL.scroll); lantern(b, i * 0.84, 0, ground(0) + 9.2, 0.36, 1); }
  lamps.add(AXIS.x, ground(0) + 9.6, AXIS.z, { reach: 1.5 });
  for (const s of [-1, 1]) {
    const g = (u: number) => ground(s * u), w = (u: number) => s * u;
    pillar(b, w(2.78), g(2.78), 0.72, 6.7); pillar(b, w(5.5), g(5.5), 0.62, 4.4); pillar(b, w(8.8), g(8.8), 0.6, 4.3); pillar(b, w(15.2), g(15.2), 0.6, 4.3); pillar(b, w(18.3), g(18.3), 0.6, 4.3); pillar(b, w(22.6), g(22.6), 0.55, 3.9);
    // Granite wing with a pierced ornament, stepping down from the tall pillar to the low one.
    const [u0, u1] = s < 0 ? [-4.9, -3.5] : [3.5, 4.9], front = between([u0, -0.35], [u1, -0.35]), back = between([u1, 0.35], [u0, 0.35]), G = g(4.2), low = G + 3.9, high = G + 5.4;
    for (const f of [front, back]) {
      const rising = (f === front) === s < 0;
      b.shape('stone', f, [[0, DEEP], [1.4, DEEP], [1.4, rising ? high : low], [0, rising ? low : high]], 0, GRANITE);
      b.sign(f, 0.25, 1.15, G + 1.1, G + 3.1, DECAL.stone, 0.02);
      b.rake('stone', f, [0, rising ? low : high], [1.4, rising ? high : low], 0.16, -0.36, 0.06, DARK);
    }
    // Gates with three lanterns, on both sides of a stretch of fence with a single lantern.
    for (const [a, c] of [[6.1, 8.2], [15.8, 17.7]]) {
      const l = Math.min(w(a), w(c)), r = Math.max(w(a), w(c)), m = (l + r) / 2;
      iron(l, r, 0.05, 6.3, DECAL.side); for (let i = -1; i <= 1; i++) lantern(b, m + i * 0.95, 0, ground(m) + 6.2, 0.36, 1);
      b.box('stone', [m - 1.3, -0.06, m + 1.3, 0.06], ground(m) + 6.14, ground(m) + 6.24, IRON);
    }
    railing(b, [w(9.4), 0], [w(14.6), 0], true);
    railing(b, [w(18.9), 0], [w(22.05), 0], false);
  }

  // The fence curves forward to the gatehouses, with pillars where it bends.
  for (const line of [NORTH, SOUTH]) for (let i = 1; i < line.length; i++) {
    railing(b, line[i - 1], line[i], i % 2 === 0);
    if (i < line.length - 1) pillar(b, line[i][0], ground(line[i][0]), 0.4, 3.3, line[i][1]);
  }
  for (const p of LODGES) lodge(b, p);
  b.prism(corners([-23, -0.6, -2.1, 0.6]), DEEP, 42); b.prism(corners([2.1, -0.6, 23, 0.6]), DEEP, 42);
  return { kit: b, ...AXIS };
}

/** Pillar of granite blocks with every second course drawn in, stepped at the top. */
function pillar(b: Model, u: number, g: number, r: number, h: number, v = 0): void {
  const n = Math.round((h - 0.7) / 0.62), course = (h - 0.7) / n, box = (q: number, y0: number, y1: number, css: string, k = 1) => b.box('stone', [u - q, v - q * 0.92, u + q, v + q * 0.92], y0, y1, css, k, false);
  box(r + 0.08, DEEP, g + 0.22, DARK);
  for (let i = 0; i < n; i++) { const y = g + 0.22 + i * course; box(r - 0.035, y, y + 0.05, DARK, 0.7); box(r, y + 0.05, y + course, GRANITE, 0.94 + 0.06 * ((i * 3) % 4) / 3); }
  box(r - 0.14, g + 0.22 + n * course, g + h - 0.22, GRANITE); box(r - 0.28, g + h - 0.22, g + h, GRANITE);
}

/** Square lantern that widens upwards: opal glass in an iron frame. */
function lantern(b: Model, u: number, v: number, y: number, r: number, h: number): void {
  const low = corners([u - r * 0.72, v - r * 0.72, u + r * 0.72, v + r * 0.72]), high = corners([u - r, v - r, u + r, v + r]), y1 = y + h * 0.82;
  low.forEach((p, i) => { const j = (i + 1) % 4, q = low[j]; b.quad('yellow', [p[0], y, p[1]], [q[0], y, q[1]], [high[j][0], y1, high[j][1]], [high[i][0], y1, high[i][1]], '#ffffff', [0.1, 0.1, 0.3, 0.2]); b.rod([p[0], y, p[1]], [high[i][0], y1, high[i][1]], 0.035, IRON); });
  b.box('stone', [u - r * 0.76, v - r * 0.76, u + r * 0.76, v + r * 0.76], y - 0.06, y, IRON);
  b.box('stone', [u - r * 1.12, v - r * 1.12, u + r * 1.12, v + r * 1.12], y1, y + h * 0.94, IRON);
}

/** Iron fence on a low granite wall, if wanted with a lantern in the middle. */
function railing(b: Model, p: Plan[number], q: Plan[number], lamp: boolean): void {
  const left = p[0] < q[0], f: Face = left ? between(p, q) : between(q, p), g = ground((p[0] + q[0]) / 2), n = Math.max(1, Math.round(f.len / 2.5));
  b.slab('stone', f, 0, f.len, DEEP, g + 0.55, -0.25, 0.25, GRANITE); b.slab('stone', { ...f, u: f.u + f.du * f.len, v: f.v + f.dv * f.len, du: -f.du, dv: -f.dv }, 0, f.len, DEEP, g + 0.55, -0.25, 0.25, GRANITE, 1, false);
  for (let i = 0; i < n; i++) b.sign(f, (i * f.len) / n, ((i + 1) * f.len) / n, g + 0.55, g + 3.05, DECAL.fence, 0);
  if (!lamp) return;
  const [u, , v] = b.at(f, f.len / 2, 0);
  b.sign(f, f.len / 2 - 0.36, f.len / 2 + 0.36, g + 2.6, g + 4.3, DECAL.scroll, 0.02); lantern(b, u, v, g + 4.25, 0.33, 0.9);
}

/** Gatehouse: a granite cube under a copper pyramid with a vane. It encloses the shed the map has there, so openings are shallower than the gap between them. */
function lodge(b: Model, p: Plan): void {
  const wide = grow(p, 0.25), [u, v] = [0, 1].map((k) => p.reduce((s, q) => s + q[k] / 4, 0)), g = ground(u), top = g + 4.2, at = (r: number): Plan => grow(p, r);
  for (const [i, f] of walls(wide).entries()) {
    const x = f.len / 2;
    b.wall('stone', f, 0, f.len, DEEP, top, GRANITE, i % 2 ? [{ x, w: 1.1, y0: g + 0.1, y1: g + 2.5, depth: 0.18, fill: PANE.bronze }] : [-1.3, 1.3].map((d) => ({ x: x + d, w: 0.9, y0: g + 1.3, y1: g + 2.6, depth: 0.18, fill: PANE.small })));
    for (let y = g + 0.6; y < top; y += 0.6) b.panel('stone', f, 0, f.len, y, y + 0.025, 0.012, '#8d897f', 1, PLAIN);
  }
  b.belt(wide, DEEP, g + 0.35, 0.1, DARK); b.belt(wide, top - 0.3, top, 0.35, GRANITE);
  b.slope(at(0.65), top, at(-1), top + 1.2, COPPER); b.slope(at(-1), top + 1.2, at(-2.5), top + 3, COPPER);
  b.tube([{ p: [u, top + 2.8, v], r: 0.05 }, { p: [u, top + 4.4, v], r: 0.03 }], IRON, 4); b.sign(between([u, v], [u + 0.6, v]), 0, 0.8, top + 3.7, top + 4.2, DECAL.rail, 0);
  b.prism(wide, DEEP, top + 1);
}

/** The Monolith 580 m up the axis, with the stairs it stands on and the bowl of the fountain in front. It is outside the map's terrain. */
export function monolith(): Placed {
  const b = new Model(), V = 581, G = 41;
  b.lathe('stone', [0, V], [[60, G - 8], [46, G]], '#8c9468', 24); b.cap(Array.from({ length: 24 }, (_, i): [number, number] => [Math.cos((i * Math.PI) / 12) * 46, V + Math.sin((i * Math.PI) / 12) * 46]), G, '#b9b5aa');
  const steps: [number, number][] = []; for (let i = 0; i < 8; i++) steps.push([19 - i * 1.5, G + i * 0.5], [19 - i * 1.5, G + (i + 1) * 0.5]);
  b.lathe('stone', [0, V], [...steps, [2.6, G + 4]], '#b8b4aa', 20);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) { const a = ((i + r * 0.5) / 12) * Math.PI * 2, q = 17 - r * 4.2, y = G + 0.5 + r * 1.4; b.egg([Math.cos(a) * q, y + 1.1, V + Math.sin(a) * q], [0.75, 1.15, 0.75], '#a9a59b', a, 6); }
  // The column: 14 m of bodies, so never a smooth outline.
  b.lathe('stone', [0, V], [[2.2, G + 4], [2.2, G + 5.6], [1.6, G + 5.6]], '#aeaaa0', 10);
  b.tube(Array.from({ length: 22 }, (_, i) => { const t = i / 21, r = (1.48 - t * 0.5) * (i === 21 ? 0.55 : 1); return { p: [Math.sin(i * 2.4) * 0.12, G + 5.6 + t * 14.1, V + Math.cos(i * 2.4) * 0.12] as const, r: r * (i % 2 ? 1.06 : 0.92), r2: r * (i % 2 ? 0.94 : 1.07) }; }), '#b5b1a7', 9, 0.4);
  // Fountain: six men under a bronze bowl. (A)
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; b.tube([{ p: [Math.cos(a) * 1.6, 31.5, 431 + Math.sin(a) * 1.6], r: 0.45 }, { p: [Math.cos(a) * 2, 35.6, 431 + Math.sin(a) * 2], r: 0.4 }], '#3d4a44', 5); }
  b.lathe('stone', [0, 431], [[1, 35.4], [4, 36], [4.6, 37], [4.2, 37]], '#3d4a44', 14);
  return { kit: b, ...AXIS };
}
