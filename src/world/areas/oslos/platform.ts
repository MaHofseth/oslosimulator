/** The platforms of Oslo S with their roofs, signs and benches, and the open hall behind the buffers of tracks 13 to 19. */
import { lamps } from '../../../shade/lamps';
import type { Works } from '../../decks/model';
import { Mesher, rgb, type RGB, type Vec } from '../../mesh';
import { BOLLARDS, BRIDGES, HALL, STAGES, floor, type Section, type Spot2, type Stage } from './plan';
import { tube } from './bridges';
import { SIGN, lid, outward } from './look';

const PAVING = rgb('#b9ac93'), EDGE = rgb('#d8d4c9'), LINE = rgb('#e0b92f'), SIDE = rgb('#8f8a80'), UNDER = rgb('#c9c5bb'), ROOF = rgb('#7b5a4b'), PALE = rgb('#c9c9b4'), POST = rgb('#3c3a3a'), WOOD = rgb('#8a6645'), GREY = rgb('#8f979b'), DARK = rgb('#1a1d21'), WHITE: RGB = [255, 255, 255], GLASS = rgb('#5b6d7c'), LIT = rgb('#b39a72');
/** How far from its western end each platform is roofed: the roofs of the station, and further out one of its own. */
export const ROOFS: Record<string, readonly (readonly [number, number, boolean])[]> = Object.fromEntries(STAGES.map((s) => { const n = parseInt(s.name), out = n < 7 ? 235 : n < 11 ? 0 : 190; return [s.name, out && out + 70 < s.length ? [[4, 168, false], [out, out + 66, n === 5]] : [[4, Math.min(168, s.length - 6), false]]]; }));

export interface Cross { x: number; z: number; y: number; /** Along. */ dx: number; dz: number; /** Across, from left to right. */ nx: number; nz: number; w: number; l: Spot2; r: Spot2 }
/** A cross-section so many metres from the western end. */
export function cross(p: Stage, s: number): Cross {
  const q = p.sections; let i = 1; while (i < q.length - 1 && q[i].s < s) i++;
  const a = q[i - 1], b = q[i], t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s))), m = (u: Spot2, v: Spot2): Spot2 => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t], l = m(a.l, b.l), r = m(a.r, b.r), w = Math.hypot(r[0] - l[0], r[1] - l[1]) || 1, nx = (r[0] - l[0]) / w, nz = (r[1] - l[1]) / w;
  return { x: (l[0] + r[0]) / 2, z: (l[1] + r[1]) / 2, y: a.y + (b.y - a.y) * t, dx: nz, dz: -nx, nx, nz, w, l, r };
}
const place = (c: Cross, across: number, up: number, on = 0): Vec => [c.x + c.nx * across + c.dx * on, c.y + up, c.z + c.nz * across + c.dz * on];

export function paving(to: Works, p: Stage): void {
  const q = p.sections;
  for (let i = 1; i < q.length; i++) {
    const a = q[i - 1], b = q[i], at = (c: Section, side: 'l' | 'r', inward: number, up: number): Vec => { const o = side === 'l' ? c.r : c.l, e = c[side], w = Math.hypot(o[0] - e[0], o[1] - e[1]) || 1, k = Math.min(inward / w, 0.5); return [e[0] + (o[0] - e[0]) * k, c.y + up, e[1] + (o[1] - e[1]) * k]; };
    const strip = (from: number, till: number, c: RGB, up = 0): void => { to.stone.quad(at(a, 'l', from, up), at(a, 'l', till, up), at(b, 'l', till, up), at(b, 'l', from, up), c); to.stone.quad(at(a, 'r', till, up), at(a, 'r', from, up), at(b, 'r', from, up), at(b, 'r', till, up), c); };
    to.stone.quad(at(a, 'l', 0.9, 0), at(a, 'r', 0.9, 0), at(b, 'r', 0.9, 0), at(b, 'l', 0.9, 0), PAVING);
    strip(0, 0.45, EDGE); strip(0.45, 0.9, PAVING); strip(0.95, 1.15, LINE, 0.012);
    to.stone.quad(at(b, 'l', 0, -1.2), at(a, 'l', 0, -1.2), at(a, 'l', 0, 0), at(b, 'l', 0, 0), SIDE); to.stone.quad(at(a, 'r', 0, -1.2), at(b, 'r', 0, -1.2), at(b, 'r', 0, 0), at(a, 'r', 0, 0), SIDE);
  }
  for (const [c, flip] of [[q[0], false], [q[q.length - 1], true]] as const) { const [a, b] = flip ? [c.r, c.l] : [c.l, c.r]; to.stone.quad([a[0], c.y - 1.2, a[1]], [b[0], c.y - 1.2, b[1]], [b[0], c.y, b[1]], [a[0], c.y, a[1]], SIDE); }
}

/** The stairs down to the passages are shut: a low wall round a dark hole, and a railing on it. */
export function stairs(to: Works, p: Stage): void {
  for (const h of p.stairs) {
    const ring = outward(h.slice(0, h[0][0] === h[h.length - 1][0] && h[0][1] === h[h.length - 1][1] ? -1 : undefined)), y = floor(ring[0][0], ring[0][1]) ?? p.sections[0].y;
    lid(to.stone, ring, y + 0.03, DARK);
    ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; to.stone.box(x, y - 0.1, z, dx, dz, 0.16, 0.5, l + 0.16, SIDE); to.steel.box(x, y + 1.02, z, dx, dz, 0.06, 0.06, l, GREY); for (let s = 0; s < l; s += 1.6) to.steel.box(a[0] + dx * s, y + 0.4, a[1] + dz * s, dx, dz, 0.05, 0.64, 0.05, GREY); });
  }
}

/** A roof on one row of columns: a slab that gets thinner towards the edges, curved like a wing underneath. */
export function* roofs(to: Works, glow: Mesher, p: Stage): Generator<void> {
  for (const [from, till, pale] of ROOFS[p.name]) {
    for (const [s, e] of [[from, Math.max(0, from - 9)], [till, Math.min(p.length, till + 9)]]) { const a = cross(p, s), b = cross(p, e), v = (c: Cross, k: number, css: RGB): number => glow.vertex(...place(c, (c.w / 2) * k, 0.025), 0, 1, 0, css), i = v(a, -1, LIT); v(a, 1, LIT); v(b, 1, [0, 0, 0]); v(b, -1, [0, 0, 0]); if (e < s) glow.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); else glow.idx.push(i, i + 2, i + 1, i, i + 3, i + 2); }
    const n = Math.max(1, Math.round((till - from) / 14)), css = pale ? PALE : ROOF;
    for (let i = 0; i < n; i++) {
      const a = cross(p, from + ((till - from) * i) / n), b = cross(p, from + ((till - from) * (i + 1)) / n), half = (c: Cross): number => Math.max(1.4, c.w / 2 - 0.35), at = (c: Cross, k: number, up: number): Vec => place(c, half(c) * k, up);
      const low: [number, number][] = [[-1, 4.35], [-0.55, 3.95], [-0.16, 3.6], [0.16, 3.6], [0.55, 3.95], [1, 4.35]];
      for (let j = 1; j < low.length; j++) { const [k0, u0] = low[j - 1], [k1, u1] = low[j]; to.stone.quad(at(a, k1, u1), at(a, k0, u0), at(b, k0, u0), at(b, k1, u1), UNDER); }
      for (const [k0, u0, k1, u1] of [[-1, 4.62, 0, 4.95], [0, 4.95, 1, 4.62]]) to.stone.quad(at(a, k0, u0), at(a, k1, u1), at(b, k1, u1), at(b, k0, u0), css);
      to.stone.quad(at(b, -1, 4.35), at(a, -1, 4.35), at(a, -1, 4.62), at(b, -1, 4.62), css); to.stone.quad(at(a, 1, 4.35), at(b, 1, 4.35), at(b, 1, 4.62), at(a, 1, 4.62), css);
      for (const [c, f] of [[a, i === 0], [b, i === n - 1]] as const) if (f) for (const [k0, u0, k1, u1] of [[-1, 4.35, 0, 3.6], [0, 3.6, 1, 4.35]]) { to.stone.quad(at(c, k0, u0), at(c, k1, u1), at(c, k1, 4.8), at(c, k0, 4.8), css); to.stone.quad(at(c, k1, u1), at(c, k0, u0), at(c, k0, 4.8), at(c, k1, 4.8), css); }
      const m = cross(p, from + ((till - from) * (i + 0.5)) / n);
      // The light of the lamps at night, on the floor and on the underside.
      const on = (c: Cross, k: number, up: number): Vec => place(c, (c.w / 2) * k, up); for (const [k0, k1] of [[-1, 0], [0, 1]]) glow.quad(on(a, k0, 0.025), on(a, k1, 0.025), on(b, k1, 0.025), on(b, k0, 0.025), LIT);
      for (let j = 1; j < low.length; j++) { const [k0, u0] = low[j - 1], [k1, u1] = low[j]; glow.quad(at(a, k1, u1 - 0.03), at(a, k0, u0 - 0.03), at(b, k0, u0 - 0.03), at(b, k1, u1 - 0.03), LIT); }
      if (!p.stairs.some((h) => h.some(([x, z]) => Math.hypot(x - m.x, z - m.z) < 2))) { const [x, y, z] = place(m, 0, 0); to.stone.box(x, y, z, m.dx, m.dz, 0.55, 3.75, 0.8, POST); }
      for (const o of [-0.62, 0.62]) { const [x, y, z] = place(m, half(m) * o, 3.94); to.lamp.box(x, y, z, m.dx, m.dz, 0.16, 0.05, 3.2, rgb('#fff3d8')); }
    }
    yield;
  }
}

/** Signs with the numbers of the tracks, clocks, boards, benches, and lamp posts where there is no roof. `at` gives what to draw into at a place. */
export function fittings(at: (x: number, z: number) => Works, signs: Mesher, p: Stage): void {
  const numbers = p.name.split(';').map(Number), covered = (s: number): boolean => ROOFS[p.name].some(([a, b]) => s > a && s < b);
  const board = (to: Works, c: Cross, across: number, up: number, wide: number, high: number, cell: readonly [number, number, number, number], on = 0): void => { // seen from both ends
    for (const f of [-1, 1]) { const q = (u: number, v: number): Vec => { const [x, y, z] = place(c, across + u * f, up + v, on - f * 0.08); return [x, y, z]; }; signs.quad(q(-wide / 2, 0), q(wide / 2, 0), q(wide / 2, high), q(-wide / 2, high), WHITE, 255, cell); }
    const [x, y, z] = place(c, across, up - 0.04, on); to.steel.box(x, y, z, c.dx, c.dz, wide + 0.08, high + 0.08, 0.12, DARK);
  };
  for (let s = 22; s < p.length - 15; s += 48) {
    const c = cross(p, s), to = at(c.x, c.z), roof = covered(s), up = roof ? 2.75 : 2.9; if (c.w < 4) continue;
    if (numbers[0]) board(to, c, -c.w * 0.22, up, 0.62, 0.62, SIGN.number(numbers[0])); if (numbers[1]) board(to, c, c.w * 0.22, up, 0.62, 0.62, SIGN.number(numbers[1]));
    if (s % 96 === 22) { board(to, c, 0, up + 0.02, 1.7, 0.6, SIGN.name, 3); board(to, c, 0, up - 0.06, 0.8, 0.8, SIGN.clock, 9); } else board(to, c, 0, up - 0.1, 1.7, 0.85, SIGN.board, 5);
    if (!roof) for (const [a, on] of [[0, 0], [0, 3], [0, 5], [0, 9]]) { const [x, y, z] = place(c, a, 0, on); to.steel.post(x, y, z, 0.05, up + 0.7, GREY, 6); }
  }
  for (let s = 34; s < p.length - 20; s += 24) {
    const c = cross(p, s); if (c.w < 5 || p.stairs.some((h) => h.some(([x, z]) => Math.hypot(x - c.x, z - c.z) < 5))) continue;
    const to = at(c.x, c.z); for (const o of [-0.3, 0.3]) { const [x, y, z] = place(c, o * 1.5, 0); to.steel.box(x, y + 0.42, z, c.dx, c.dz, 0.5, 0.07, 2.2, WOOD); for (const f of [-0.8, 0.8]) to.steel.box(x + c.dx * f, y, z + c.dz * f, c.dx, c.dz, 0.4, 0.42, 0.06, DARK); }
    const [x, y, z] = place(c, 0, 0.45); to.steel.box(x, y, z, c.dx, c.dz, 0.06, 0.5, 2.2, WOOD);
    const [a, b, d] = place(c, 0, 0, 2.2); to.steel.box(a, b, d, c.dx, c.dz, 0.42, 0.95, 0.42, GREY);
  }
  for (let s = 12; s < p.length - 8; s += 27) if (!covered(s)) { const c = cross(p, s), to = at(c.x, c.z), [x, y, z] = place(c, 0, 0); to.steel.post(x, y, z, 0.07, 6, GREY, 7); to.steel.box(x, y + 6, z, c.dx, c.dz, Math.min(3, c.w * 0.5), 0.08, 0.16, GREY); for (const o of [-1, 1]) { const [a, b, d] = place(c, o * Math.min(1.4, c.w * 0.24), 5.94); to.lamp.box(a, b, d, c.dx, c.dz, 0.5, 0.06, 0.26, rgb('#fff3d8')); } lamps.add(x, y + 5.9, z, { power: 1.1, reach: 1.5 }); }
  if (p.length > 150) { const c = cross(p, 96), to = at(c.x, c.z), [x, y, z] = place(c, 0, 0); to.steel.box(x, y, z, c.dx, c.dz, 1.9, 2.5, 4.4, GLASS); to.steel.box(x, y + 2.5, z, c.dx, c.dz, 2.1, 0.12, 4.6, DARK); } // a waiting room of glass
}

/** The floor of the hall behind the buffers, and the ways from there to the platforms. */
export function concourse(to: Works, steel: Mesher, glow: Mesher): void {
  const ring = HALL.p;
  // Cut where the ramp begins, so that the floor bends there.
  const { from, dx, dz } = HALL.ramp, side = ([x, z]: Spot2): number => (x - from[0]) * dx + (z - from[1]) * dz, flat: Spot2[] = [], ramp: Spot2[] = [];
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], s = side(a), t = side(b); (s <= 0 ? flat : ramp).push(a); if (s * t < 0) { const u = s / (s - t), m: Spot2 = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; flat.push(m); ramp.push(m); } });
  const rise = (x: number, z: number): number => HALL.y + HALL.ramp.rise * Math.max(0, Math.min(1, side([x, z]) / HALL.ramp.length));
  lid(to.stone, flat, HALL.y, PAVING); lid(to.stone, ramp, rise, PAVING); lid(glow, flat, HALL.y + 0.03, LIT); lid(glow, ramp, (x, z) => rise(x, z) + 0.03, LIT);
  const q = outward(ring); q.forEach((a, i) => { const b = q[(i + 1) % q.length]; to.stone.quad([a[0], 2, a[1]], [b[0], 2, b[1]], [b[0], rise(...b), b[1]], [a[0], rise(...a), a[1]], SIDE); });
  for (const { from: f, to: t, half, y0, y1 } of BRIDGES) { const l = Math.hypot(t[0] - f[0], t[1] - f[1]), nx = -(t[1] - f[1]) / l, nz = (t[0] - f[0]) / l, at = (p: Spot2, o: number, y: number): Vec => [p[0] + nx * o, y, p[1] + nz * o]; to.stone.quad(at(f, -half, y0 + 0.01), at(f, half, y0 + 0.01), at(t, half, y1 + 0.01), at(t, -half, y1 + 0.01), PAVING); for (const o of [-1, 1]) { const [a, b, c, d] = o > 0 ? [f, t, y0, y1] : [t, f, y1, y0]; to.stone.quad(at(a, o * half, 2), at(b, o * half, 2), at(b, o * half, d), at(a, o * half, c), SIDE); } }
  for (const [x, z] of BOLLARDS) steel.post(x, rise(x, z) - 0.2, z, 0.1, 1.15, GREY, 8);
  for (const [i, j] of [[2, 3], [4, 5]]) { const [a, b] = [ring[i], ring[j]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 1.8), at = (k: number): Vec => [a[0] + ((b[0] - a[0]) * k) / n, rise(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n), a[1] + ((b[1] - a[1]) * k) / n]; for (let k = 0; k <= n; k++) { const [x, y, z] = at(k); steel.post(x, y, z, 0.035, 1.05, GREY, 5); if (k) for (const up of [0.5, 1.05]) { const p = at(k - 1), q = at(k); tube(steel, [p[0], p[1] + up, p[2]], [q[0], q[1] + up, q[2]], 0.03, GREY, 5); } } }
}
