import type { ChunkData } from '../../../map';
import type { Boards } from '../../metro/furniture';
import { inside } from '../../index2d';
import { rgb, type Mesher, type RGB, type Vec } from '../../mesh';
import { dice, flat, on, sides, spots, type Side, type Spot } from './kit';
import { ENTRANCE, OWN, RIVER, ROOM, WALKS } from './plan';

type Ground = (x: number, z: number) => number;
/** Metres from a point to a line of points, and how far along it. */
export function near(l: readonly Spot[], x: number, z: number): { d: number; s: number } {
  let best = { d: Infinity, s: 0 }, run = 0;
  for (let i = 1; i < l.length; i++) {
    const [ax, az] = l[i - 1], [bx, bz] = l[i], len = Math.hypot(bx - ax, bz - az) || 1e-6, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / len ** 2)), d = Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z);
    if (d < best.d) best = { d, s: run + t * len }; run += len;
  }
  return best;
}

/** The sides of the map's houses that have shops towards the pavements of Grønland or the square: the shops of Grønland are the greengrocers'. */
export function shopfronts(buildings: ChunkData['buildings'], square?: readonly number[]): { side: Side; foot: number }[] {
  const out: { side: Side; foot: number }[] = [];
  for (const b of buildings) {
    if (b.k === 2 || b.h < 7 || OWN.some(([x, z]) => inside(x, z, b.p))) continue;
    for (const s of sides(spots(b.p))) {
      if (s.long < 4) continue;
      const [x, , z] = on(s, s.long / 2, 0, 2.5), [wx, , wz] = on(s, s.long / 2, 0);
      // Not where the pavement runs under the house, as it does along the station house.
      if (WALKS.slice(0, 2).some((l) => near(l, x, z).d < 4 && near(l, wx, wz).d > 1.5) || (square && inside(x, z, square as number[]))) out.push({ side: s, foot: 0 });
    }
  }
  return out;
}

const CLOTH: readonly RGB[] = ['#a8322d', '#2f6b45', '#c9822a', '#30577f', '#7a2f4f', '#d0b04a'].map((c) => rgb(c));
const FRUIT: readonly RGB[] = ['#e0802a', '#c8352b', '#8fb43c', '#e8c83a', '#5b8a2e', '#9c2a44', '#f0a640'].map((c) => rgb(c));
const CRATE = rgb('#9a7a52'), TABLE = rgb('#6e5a44');
/**
 * Awnings over the shop windows, most of them with a stand of fruit and vegetables in crates beneath, as along Grønland and Grønlandsleiret.
 * They reach 1.5 m out over the pavement; the stands 1.2 m.
 */
export function stalls(to: Mesher, fronts: readonly { side: Side }[], g: Ground): number {
  let n = 0; const [ax, az] = ENTRANCE.corner, [bx, bz] = ENTRANCE.along, l = Math.hypot(bx - ax, bz - az), door = [ax + ((bx - ax) * ENTRANCE.at) / l, az + ((bz - az) * ENTRANCE.at) / l];
  for (const { side: s } of fronts) {
    const bays = Math.max(1, Math.floor((s.long - 1) / 5));
    for (let k = 0; k < bays; k++) {
      const t0 = 0.5 + ((s.long - 1) * k) / bays + 0.3, t1 = 0.5 + ((s.long - 1) * (k + 1)) / bays - 0.3, r = dice(s.a[0] + k, s.a[1]);
      const [mx, , mz] = on(s, (t0 + t1) / 2, 0, 1);
      if (r > 0.8 || t1 - t0 < 2 || Math.hypot(mx - door[0], mz - door[1]) < 5) continue; // the way down to the T-bane is kept free
      const y = g(mx, mz), c = CLOTH[Math.floor(r * 97) % CLOTH.length], hi = y + 3.3, lo = y + 2.75;
      // The awning: cloth sloping out from the wall, both of its faces, and a short hanging edge.
      const p = (t: number, h: number, o: number): Vec => on(s, t, h, o);
      to.quad(p(t0, hi, 0.05), p(t0, lo, 1.5), p(t1, lo, 1.5), p(t1, hi, 0.05), c); to.quad(p(t1, hi, 0.05), p(t1, lo, 1.5), p(t0, lo, 1.5), p(t0, hi, 0.05), c);
      flat(to, s, t0, t1, lo - 0.28, lo, c, 1.5); flat(to, { ...s, a: s.b, b: s.a, nx: -s.nx, nz: -s.nz }, s.long - t1, s.long - t0, lo - 0.28, lo, c, -1.5);
      n++;
      const [ox, , oz] = on(s, (t0 + t1) / 2, 0, 1.3);
      if (r > 0.55 || WALKS.some((l, i) => near(l, ox, oz).d < ROOM[i] + 0.5)) continue; // no stand where the pavement is too narrow for it and those who walk by
      // A table of crates under it, one crate of something on each.
      const len = t1 - t0 - 0.6, crates = Math.max(2, Math.floor(len / 0.6));
      to.box(...p(t0 + 0.3 + len / 2, y, 0.75), (s.b[0] - s.a[0]) / s.long, (s.b[1] - s.a[1]) / s.long, 0.9, 0.75, len, TABLE);
      for (let i = 0; i < crates; i++) for (const o of [0.5, 1.0]) {
        const t = t0 + 0.3 + ((i + 0.5) * len) / crates, [x, , z] = on(s, t, 0, o), w = len / crates - 0.06, f = FRUIT[Math.floor(dice(i * 3 + o * 7, s.i + k) * FRUIT.length)];
        to.box(x, y + 0.75, z, (s.b[0] - s.a[0]) / s.long, (s.b[1] - s.a[1]) / s.long, 0.44, 0.08, w, CRATE); to.box(x, y + 0.83, z, (s.b[0] - s.a[0]) / s.long, (s.b[1] - s.a[1]) / s.long, 0.4, 0.07 + (o === 1 ? 0.12 : 0), w - 0.04, f);
      }
      n++;
    }
  }
  return n;
}

const STEEL = rgb('#5c6166'), GLASS = rgb('#a9bcc4'), DOOR = rgb('#1d2024');
/** The way into the T-bane from the square: a dark opening in the front of the station house, a roof of glass over it, its name and the round T above, and a T on a post. */
export function entrance(to: Mesher, boards: Boards, g: Ground): void {
  const [ax, az] = ENTRANCE.corner, [bx, bz] = ENTRANCE.along, long = Math.hypot(bx - ax, bz - az), s: Side = { a: [ax, az], b: [bx, bz], long, nx: -(bz - az) / long, nz: (bx - ax) / long, i: 0 };
  // The front of the house faces the square, to the east: its normal must point there.
  if (s.nx < 0) Object.assign(s, { nx: -s.nx, nz: -s.nz, a: s.b, b: s.a });
  const mid = s.a[0] === ax ? ENTRANCE.at : long - ENTRANCE.at, half = ENTRANCE.wide / 2, [x, , z] = on(s, mid, 0, 1), y = g(x, z), dx = (s.b[0] - s.a[0]) / long, dz = (s.b[1] - s.a[1]) / long;
  flat(to, s, mid - half, mid + half, y - 0.2, y + 3, DOOR, 0.04);
  for (const t of [mid - half - 0.1, mid + half + 0.1]) { const [px, , pz] = on(s, t, 0, 1.9); to.post(px, y, pz, 0.06, 3.3, STEEL, 6); }
  to.box(...on(s, mid, y + 3.3, 1), dx, dz, 2.1, 0.12, ENTRANCE.wide + 0.6, GLASS); to.box(...on(s, mid, y + 3.25, 1.9), dx, dz, 0.12, 0.1, ENTRANCE.wide + 0.6, STEEL);
  boards.add('Grønland', ...on(s, mid, y + 4.1, 0.06), -dx, -dz, 3.6, 0.68); boards.add('T', ...on(s, mid + half + 1.4, y + 4.4, 0.08), -dx, -dz, 1.3, 1.3);
  const [px, , pz] = on(s, mid - half - 2.2, 0, 3.2), py = g(px, pz); to.post(px, py, pz, 0.05, 3.3, STEEL, 6); boards.add('T', px, py + 3.7, pz, dz, -dx, 0.85, 0.85);
}

const RAIL = rgb('#2f3a35');
/** A railing of dark iron along the river where it runs through Vaterlandsparken, kept off the streets that cross it. */
export function railing(to: Mesher, water: readonly number[] | undefined, roads: ChunkData['roads'], g: Ground): number {
  if (!water) return 0;
  // Only the streets near the river are asked about.
  const close = roads.filter((r) => r.t === 'r' && spots(r.p).some(([x, z]) => x > RIVER.x[0] - 80 && x < RIVER.x[1] + 80 && z > RIVER.z[0] - 80 && z < RIVER.z[1] + 80)).map((r) => ({ l: spots(r.p), w: r.w }));
  let n = 0; const l = spots(water), crossing = (x: number, z: number): boolean => close.some((r) => near(r.l, x, z).d < r.w / 2 + 3);
  for (let i = 0; i < l.length; i++) {
    const [ax, az] = l[i], [bx, bz] = l[(i + 1) % l.length], len = Math.hypot(bx - ax, bz - az);
    if (ax < RIVER.x[0] || ax > RIVER.x[1] || az < RIVER.z[0] || az > RIVER.z[1] || len < 0.5) continue;
    for (let k = 0; k < len; k += 2) {
      const e = Math.min(len, k + 2), x0 = ax + ((bx - ax) * k) / len, z0 = az + ((bz - az) * k) / len, x1 = ax + ((bx - ax) * e) / len, z1 = az + ((bz - az) * e) / len;
      if (crossing(x0, z0) || crossing(x1, z1)) continue;
      const y0 = g(x0, z0), y1 = g(x1, z1), nx = -(z1 - z0) / (e - k || 1), nz = (x1 - x0) / (e - k || 1), w = 0.025;
      to.post(x0, y0, z0, 0.03, 1.05, RAIL, 4);
      for (const h of [1.0, 0.45]) { to.quad([x0 + nx * w, y0 + h, z0 + nz * w], [x1 + nx * w, y1 + h, z1 + nz * w], [x1 + nx * w, y1 + h + 0.06, z1 + nz * w], [x0 + nx * w, y0 + h + 0.06, z0 + nz * w], RAIL); to.quad([x1 - nx * w, y1 + h, z1 - nz * w], [x0 - nx * w, y0 + h, z0 - nz * w], [x0 - nx * w, y0 + h + 0.06, z0 - nz * w], [x1 - nx * w, y1 + h + 0.06, z1 - nz * w], RAIL); }
      n++;
    }
  }
  return n;
}

/** The rounds people walk: each pavement there and back, so many metres to each side of its middle. */
export const rounds = (): [number, number][][] => WALKS.map((l, i) => {
  const off = (o: number): [number, number][] => l.map(([x, z], k) => { const [px, pz] = l[Math.max(0, k - 1)], [qx, qz] = l[Math.min(l.length - 1, k + 1)], d = Math.hypot(qx - px, qz - pz); return [x - ((qz - pz) / d) * o, z + ((qx - px) / d) * o]; });
  return [...off(ROOM[i]), ...off(-ROOM[i]).reverse()];
});
