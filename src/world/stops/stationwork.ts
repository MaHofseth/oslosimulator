/** What the metro's stations in the open are built of (station.ts says where): roofs in three styles, the ramps and steps up, the fence along the back, and the boards with the name. */
import * as A from './atlas';
import { along, bench, Finish, pane, place, type Builder, type Site } from './build';
import { blue, vee } from '../areas/steast/canopy';
import { arched, backs, bricked, lathed, tilted, walls, wing } from '../areas/stwest/platform';
import { past, RISER, TREAD, uphill } from './station';
import { METRO, type Frame, type Platform, type Section } from './layout';

type V = [number, number, number];
const STEEL = '#4a5156', GREY = '#9aa0a3', LIGHT = '#c9cdce', CONCRETE = '#a09c94', PALE = '#b7b3aa', ASPHALT = '#77756f', FASCIA = '#3d4347', SOFFIT = '#b9b3a4', BRICK = '#8a5a44';
/** The timber of Holmenkollbanen's sheds: walls, trim and tiles. */
const TIMBER = '#6b3327', TRIM = '#e4dfd2', TILES = '#4b4744';
const FENCE = 1.1;

/** A roof over a part of the platform, open towards the track. */
export function canopy(at: Site): void {
  const { i } = at, slab = i.style === 'slab', timber = i.style === 'timber';
  if (i.style === 'own') return;
  if (i.style === 'wing') return wing(at);
  if (i.style === 'brick') return bricked(at);
  if (i.style === 'tilt') return tilted(at);
  if (i.style === 'arch') return arched(at);
  if (i.style === 'lath') { lathed(at); if (Math.floor(i.q / i.along) % 3 === 1) hung(at); return; }
  if (timber) shed(at); else if (i.style === 'vee') vee(at); else if (i.style === 'blue') blue(at); else roofed(at, slab);
  // The name on its front, twice under a long one.
  const front = i.r - i.across / 2, u = timber ? 2.42 : slab ? 2.83 : i.style === 'vee' ? 2.86 : i.style === 'blue' ? 2.75 : 2.5;
  for (const f of i.along > 16 ? [-i.along / 4, i.along / 4] : [0]) {
    const w = Math.min(2.1, i.along - 0.4);
    if (!slab) at.s.box(i, front + 0.08, u, f, 0.05, 0.36, w + 0.1, '#1b3f9e');
    at.side(front + (slab ? -0.02 : 0.045), u, f, w, 0.33, A.plate(at.atlas, at.p.site.name), -1);
  }
}

/** The name in white on blue under a long roof, on two thin rods. */
function hung({ p, i, s, side, atlas }: Site): void {
  const r = i.r - i.across / 2 + 0.75, u = 2.66;
  s.box(i, r, u, 0, 0.06, 0.42, 2.5, '#1b3f9e', 1); for (const f of [-0.9, 0.9]) s.box(i, r, 2.96, f, 0.025, 0.2, 0.025, GREY);
  for (const way of [-1, 1] as const) side(r + 0.035 * way, u, 0, 2.44, 0.384, A.plate(atlas, p.site.name), way);
}

/** A flat roof: thick, on a wall of brick and glass (`slab`), or thin and of steel, with glass behind. */
function roofed(at: Site, slab: boolean): void {
  const { i, s } = at, L = i.along, wall = i.wall!, out = i.r + i.across / 2, inn = i.r - i.across / 2, bays = Math.max(1, Math.round(L / (slab ? 4 : 3))), step = (L - 0.6) / bays, H = slab ? 2.66 : 2.62, thick = slab ? 0.34 : 0.14;
  s.box(i, i.r, H + thick / 2, 0, i.across, thick, L + 0.3, slab ? FASCIA : LIGHT, 1);
  s.flat(i, [inn + 0.1, H - 0.004, -L / 2], [out - 0.05, H - 0.004, -L / 2], [out - 0.05, H - 0.004, L / 2], [inn + 0.1, H - 0.004, L / 2], [0, -1, 0], SOFFIT, { kind: Finish.boards }, [[0, 0], [i.across, 0], [i.across, L], [0, L]]);
  const post = Math.max(inn + 0.45, wall - (slab ? 1.6 : 0.12));
  for (let k = 0; k <= bays; k++) {
    const f = -L / 2 + 0.3 + k * step;
    if (slab) s.box(i, post, H / 2, f, 0.14, H, 0.14, STEEL); else { s.box(i, post, H / 2, f, 0.09, H, 0.09, GREY); s.beam(i, [out - 0.1, H], [inn + 0.2, H], f, 0.07, [0.16, 0.07], GREY); }
  }
  // The back: brick to the knee and glass over it, or glass all the way.
  if (i.style !== 'open') back();
  // Lights under it.
  for (let f = -L / 2 + 1.5; f < L / 2; f += 5) s.box(i, i.r, H - 0.03, f, 0.12, 0.05, 1.2, '#fff6dc');

  function back(): void {
    const low = slab ? 0.95 : 0.12, frame = slab ? STEEL : GREY;
    if (slab) s.box(i, wall, low / 2, 0, 0.14, low, L - 0.5, BRICK, 1);
    for (let k = 0; k <= bays; k++) {
      const a = -L / 2 + 0.3 + k * step, b = a + step;
      s.box(i, wall, (low + H) / 2, a, 0.05, H - low, 0.05, frame);
      if (k === bays) continue;
      pane(at, wall, a + 0.05, wall, b - 0.05, low + 0.04, H - 0.12, !slab);
      if (k % 2 === 0 && step > 2.2) bench(s, i, wall - 0.42, (a + b) / 2, Math.min(2.4, step - 0.5));
    }
  }
}

/** A shed of boards with a tiled roof that falls to both sides. */
function shed(at: Site): void {
  const { i, s } = at, L = i.along, wall = i.wall!, inn = i.r - i.across / 2, out = i.r + i.across / 2, mid = (inn + out) / 2, eaves = 2.3, ridge = eaves + 0.26 * (out - inn), half = L / 2;
  const boards = (r0: number, f0: number, r1: number, f1: number, h: number): void => {
    const l = Math.hypot(r1 - r0, f1 - f0), n: V = [Math.abs(f1 - f0) / l, 0, Math.abs(r1 - r0) / l];
    for (const k of [-0.03, 0.03]) { const v = (r: number, u: number, f: number): V => [r + n[0] * k, u, f + n[2] * k]; s.flat(i, v(r0, 0.05, f0), v(r1, 0.05, f1), v(r1, h, f1), v(r0, h, f0), [n[0] * Math.sign(k), 0, n[2] * Math.sign(k)], TIMBER, { kind: Finish.boards }, [[0, 0], [0, l], [h, l], [h, 0]]); }
  };
  const deep = Math.min(1.5, wall - inn - 0.5), post = inn + 0.35;
  boards(wall, -half + 0.15, wall, half - 0.15, eaves + 0.1);
  for (const f of [-half + 0.15, half - 0.15]) if (deep > 0.3) boards(wall, f, wall - deep, f, eaves + 0.05);
  for (let k = 0, n = Math.max(1, Math.round(L / 3)); k <= n; k++) s.box(i, post, eaves / 2, -half + 0.15 + ((L - 0.3) * k) / n, 0.12, eaves, 0.12, TIMBER);
  s.box(i, post, eaves + 0.02, 0, 0.12, 0.16, L - 0.2, TIMBER);
  // The roof, its underside and its gables.
  const F = half + 0.25;
  for (const [r, k] of [[inn, -1], [out, 1]] as const) {
    s.flat(i, [r, eaves, -F], [r, eaves, F], [mid, ridge, F], [mid, ridge, -F], [k * (ridge - eaves), Math.abs(mid - r), 0], TILES, { kind: Finish.tiles, top: 1 }, [[0, 0], [2 * F, 0], [2 * F, 2], [0, 2]]);
    s.flat(i, [r, eaves - 0.05, -F], [r, eaves - 0.05, F], [mid, ridge - 0.05, F], [mid, ridge - 0.05, -F], [-k * (ridge - eaves), -Math.abs(mid - r), 0], '#8b7a63');
    s.box(i, r, eaves - 0.03, 0, 0.04, 0.14, 2 * F, TRIM);
  }
  for (const k of [-1, 1]) s.flat(i, [inn, eaves, k * (F - 0.1)], [out, eaves, k * (F - 0.1)], [mid, ridge, k * (F - 0.1)], [mid, ridge, k * (F - 0.1)], [0, 0, k], TIMBER);
  bench(s, i, wall - 0.35, 0, Math.min(L - 1, 3.4), '#8a6a4b', true);
}

/** White on blue, on two posts along the back of the platform, for those on the train. */
export function nameBoard({ p, i, s, side, atlas }: Site): void {
  for (const f of [-1.1, 1.1]) s.box(i, i.r, 1.3, f, 0.05, 2.6, 0.05, GREY);
  if (uphill(p.site.name)) {
    s.box(i, i.r, 2.35, 0, 0.06, 0.56, 2.42, '#1f2224', 1);
    for (const way of [-1, 1] as const) side(i.r + 0.035 * way, 2.35, 0, 2.4, 0.54, A.uphill(atlas, p.site.name, Math.round(i.y - METRO.rise), p.calls[0]?.to), way);
    return;
  }
  s.box(i, i.r, 2.35, 0, 0.06, 0.42, 2.5, '#1b3f9e', 1);
  for (const way of [-1, 1] as const) side(i.r + 0.035 * way, 2.35, 0, 2.44, 0.384, A.plate(atlas, p.site.name), way);
}

/** The round T on a post. */
export function roundel({ i, s, front, atlas }: Site): void {
  s.post(i, i.r, 0, 2.75, 0.04, GREY, 0, 6); s.box(i, i.r, 3.05, 0, 0.62, 0.62, 0.07, '#e9ebea', 1);
  for (const way of [-1, 1] as const) front(i.r, 3.05, 0.045 * way, 0.6, 0.6, A.roundel(atlas), way, true);
}

/** Two rails on posts through places given as [frame, out, up]. */
function handrail(s: Builder, pts: readonly [Frame, number, number][]): void {
  pts.forEach(([f, r, u], k) => {
    s.box(f, r, u + FENCE / 2 - 0.1, 0, 0.05, FENCE + 0.2, 0.05, GREY);
    if (!k) return;
    const [g, q, v] = pts[k - 1];
    for (const h of [0.55, FENCE]) {
      const a = place(g, q, v + h, 0), b = place(f, r, u + h, 0), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, n: V = [(b[2] - a[2]) / l, 0, -(b[0] - a[0]) / l];
      const at = (o: V, d: number, up: number): V => [o[0] + n[0] * 0.022 * d, o[1] + up, o[2] + n[2] * 0.022 * d];
      for (const d of [1, -1]) s.quad(at(a, d, 0), at(b, d, 0), at(b, d, 0.045), at(a, d, 0.045), [n[0] * d, 0, n[2] * d], GREY);
      s.quad(at(a, 1, 0.045), at(b, 1, 0.045), at(b, -1, 0.045), at(a, -1, 0.045), [0, 1, 0], GREY, { top: 0.6 });
    }
  });
}

/** The ways up on to a platform: ramps past its ends, steps along its back. */
export function ascents(p: Platform, s: Builder): void {
  const all = p.runs.flat();
  for (const w of p.ways!) {
    if (w.end) {
      const end = w.end, stairs = w.long / w.fall < 3, n = stairs ? Math.ceil(w.fall / RISER) : Math.ceil(w.long / 2.6), o = past(p, end, 0), top = o.h, foot = top - w.fall - 0.6, t: V = [o.tx * end, 0, o.tz * end];
      for (let k = 0; k < n; k++) {
        const a = past(p, end, (w.long * k) / n), b = past(p, end, (w.long * (k + 1)) / n), ub = top - (w.fall * (k + 1)) / n, ua = stairs ? ub : top - (w.fall * k) / n;
        s.quad(place(a, w.r0, ua, 0), place(a, w.r1, ua, 0), place(b, w.r1, ub, 0), place(b, w.r0, ub, 0), [0, 1, 0], stairs ? PALE : ASPHALT, { kind: stairs ? Finish.cast : Finish.asphalt, top: 0.8 });
        for (const [r, d] of [[w.r0, -1], [w.r1, 1]] as const) s.quad(place(a, r, foot, 0), place(b, r, foot, 0), place(b, r, ub, 0), place(a, r, ua, 0), [a.nx * d, 0, a.nz * d], CONCRETE);
        if (stairs) s.quad(place(a, w.r0, ua, 0), place(a, w.r1, ua, 0), place(a, w.r1, ua + w.fall / n, 0), place(a, w.r0, ua + w.fall / n, 0), t, CONCRETE);
      }
      const posts = Math.max(1, Math.ceil(w.long / 2.4)), seen = Math.max(0.4, 1 - 0.3 / w.fall); // no rail where it is under the land
      for (const r of [w.r0 + 0.05, w.r1 - 0.05]) handrail(s, Array.from({ length: posts + 1 }, (_, k): [Frame, number, number] => { const f = (k / posts) * seen; return [past(p, end, w.long * f), r, top - w.fall * f]; }));
      continue;
    }
    if (!w.fall) continue;
    const c = all.reduce((m, o) => (Math.abs(o.q - w.q) < Math.abs(m.q - w.q) ? o : m)), q = w.q - c.q, h = w.wide / 2, n = Math.ceil(w.fall / RISER), rise = w.fall / n;
    for (let k = 0; k < n; k++) {
      const r0 = c.w + k * TREAD, r1 = r0 + TREAD, u = c.h - rise * (k + 1);
      s.flat(c, [r0, u, q - h], [r1, u, q - h], [r1, u, q + h], [r0, u, q + h], [0, 1, 0], PALE, { kind: Finish.cast, top: 0.8 });
      s.flat(c, [r0, u, q - h], [r0, u + rise, q - h], [r0, u + rise, q + h], [r0, u, q + h], [1, 0, 0], CONCRETE);
      for (const d of [-1, 1]) s.flat(c, [r0, c.h - w.fall - 0.5, q + h * d], [r1, c.h - w.fall - 0.5, q + h * d], [r1, u, q + h * d], [r0, u, q + h * d], [0, 0, d], CONCRETE);
    }
    for (const d of [-1, 1]) { const f: Frame = { ...c, x: c.x + c.tx * (q + h * d), z: c.z + c.tz * (q + h * d) }, seen = w.fall - 0.35; handrail(s, [[f, c.w, c.h], [f, c.w + (w.long * seen) / w.fall, c.h - seen]]); }
  }
}

/** Posts and rails along the back of a platform and across its ends, open where the ways come in and where a roof has its wall. */
export function backFence(p: Platform, s: Builder): void {
  if (p.deep) return; // the walls of the hall are there
  const ways = p.ways!, other = backs(p);
  if (other) walls(p, s, other);
  // Across the ends, beside the ramp or all of the way.
  for (const end of [-1, 1] as const) {
    if (p.onward?.[end < 0 ? 0 : 1]) continue;
    const run = end < 0 ? p.runs[0] : p.runs[p.runs.length - 1], a: Section = end < 0 ? run[0] : run[run.length - 1], f = past(p, end, -0.08), w = ways.find((o) => o.end === end);
    for (const [r0, r1] of w ? [[a.e + 0.55, w.r0 - 0.02], [w.r1 + 0.02, a.w - 0.05]] : [[a.e + 0.55, a.w - 0.05]]) {
      if (r1 - r0 < 0.35) continue;
      for (const u of [0.55, FENCE]) s.box(f, (r0 + r1) / 2, a.h + u, 0, r1 - r0, 0.045, 0.045, STEEL, 0.6);
      for (const r of [r0, r1]) s.box(f, r, a.h + FENCE / 2, 0, 0.05, FENCE, 0.05, STEEL);
    }
  }
  if (p.island) return;
  const open = (q: number): boolean => (other !== undefined && other(q) !== 'fence') || ways.some((w) => !w.end && Math.abs(q - w.q) < w.wide / 2 + 0.05) || p.items.some((o) => o.kind === 'shelter' && o.style !== 'wing' && Math.abs(q - o.q) < o.along / 2 - 0.4);
  for (const run of p.runs) for (let k = 1; k < run.length; k++) {
    // Each piece in up to three, so that the openings are where they should be.
    const a = run[k - 1], b = run[k], clear = [1 / 6, 1 / 2, 5 / 6].map((t) => !open(a.q + (b.q - a.q) * t)), { f, l } = along(a, b, 0.06);
    for (let c = 0; c < 3; c++) {
      if (!clear[c]) continue;
      let d = c; while (d < 2 && clear[d + 1]) d++;
      const f0 = -l / 2 + (l * c) / 3, f1 = -l / 2 + (l * (d + 1)) / 3;
      for (const u of [0.38, 0.74, FENCE]) s.box(f, 0, u, (f0 + f1) / 2, 0.04, 0.04, f1 - f0, STEEL, 0.6);
      if (c || k % 2) s.box(f, 0, FENCE / 2, f0, 0.06, FENCE, 0.06, STEEL);
      c = d;
    }
  }
}
