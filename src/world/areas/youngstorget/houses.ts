import { Mesher, rgb, type RGB, type Vec } from '../../mesh';
import { footing } from '../gronland/buildings';
import { PANES, bar, flat, lid, on, panes, sides, type Side, type Spot } from '../gronland/kit';
import { BASAR, MOLLER, SLAB, at } from './plan';

type Ground = (x: number, z: number) => number;
/** Walls, panes that light up at night, and the name of the house on a texture of its own. */
export interface Sets { wall: Mesher; glass: Mesher; sign: Mesher }

const STONE = rgb('#cdc8bc'), STONE2 = rgb('#bfbaae'), MULLION = rgb('#dcd8ce'), PLINTH = rgb('#6f6c66'), ROOF = rgb('#6c6c69'), CANOPY = rgb('#34383b'), STEEL = rgb('#4a4f53');
/** The side of an outline that looks most towards (dx, dz), of those longer than 10 m. */
export const facing = (p: readonly Spot[], dx: number, dz: number): Side => sides(p).filter((s) => s.long > 10).reduce((a, s) => (s.nx * dx + s.nz * dz > a.nx * dx + a.nz * dz ? s : a));
/** The high slab of Folkets Hus: the side towards the square, and as deep into the outline as SLAB says. */
export function slabOf(p: readonly Spot[]): Spot[] {
  const s = facing(p, -0.6, 0.8), back = (q: Spot): Spot => [q[0] - s.nx * SLAB.deep, q[1] - s.nz * SLAB.deep];
  return [s.a, s.b, back(s.b), back(s.a)];
}

/** Shop windows between stone piers, `high` metres of them, the doors in some. */
function shops(to: Sets, s: Side, foot: number, y: number, high: number, c: RGB): void {
  flat(to.wall, s, 0, s.long, foot, y + 0.25, PLINTH);
  const n = Math.max(1, Math.round(s.long / 6.2)), w = s.long / n;
  for (let k = 0; k < n; k++) {
    const t0 = k * w, t1 = t0 + w;
    flat(to.wall, s, t0, t0 + 0.45, y + 0.25, y + high, c, 0.02); flat(to.wall, s, t1 - 0.45, t1, y + 0.25, y + high, c, 0.02);
    panes(to, s, t0 + 0.45, t1 - 0.45, y + 0.25, y + high - 0.4, 1.5);
    flat(to.wall, s, t0 + 0.45, t1 - 0.45, y + high - 0.4, y + high, CANOPY, 0.02);
  }
}

/**
 * Folkets Hus (Knut Knutsen, 1958-62): the home of LO, a slab of twelve floors in pale stone along Youngs gate, the long side to the square,
 * windows in a close grid of mullions, over a house of four floors with shops and a canopy, and the name over the door. From photographs.
 */
export function* folketsHus(to: Sets, p: readonly Spot[], h: number, g: Ground): Generator<void> {
  const { foot, base } = footing(p, g), top = base + h, first = base + 4.8, storey = 3.2, low = first + (SLAB.low - 1) * 3.4, slab = slabOf(p), front = facing(p, -0.6, 0.8);
  // The lower house, on every side but the one the slab stands on.
  for (const s of sides(p)) {
    if (Math.hypot(s.a[0] - front.a[0], s.a[1] - front.a[1]) < 0.1) continue;
    shops(to, s, foot, base, 4.8, STONE2);
    for (let y = first; y < low - 1; y += 3.4) { flat(to.wall, s, 0, s.long, y, y + 1.2, STONE2); if (s.long > 3) panes(to, s, 0.4, s.long - 0.4, y + 1.2, y + 3.4, 1.4); else flat(to.wall, s, 0, s.long, y + 1.2, y + 3.4, STONE2); }
    flat(to.wall, s, 0, s.long, low - 0.4, low + 0.5, STONE);
    yield;
  }
  lid(to.wall, p, low + 0.5, ROOF); yield;
  // The slab: shops at the foot, then the grid.
  const floors = Math.floor((top - 0.9 - first) / storey), eaves = first + floors * storey;
  for (const s of sides(slab)) {
    const long = s.long > 20, sq = Math.hypot(s.a[0] - front.a[0], s.a[1] - front.a[1]) < 0.1;
    if (sq) {
      shops(to, s, foot, base, 4.8, STONE);
      // The canopy over the pavement, with the name on its edge in the middle.
      const c0 = 1.5, c1 = s.long - 1.5;
      to.wall.quad(on(s, c1, base + 4.2, 0), on(s, c0, base + 4.2, 0), on(s, c0, base + 4.2, 2.4), on(s, c1, base + 4.2, 2.4), CANOPY);
      to.wall.quad(on(s, c0, base + 3.9, 0), on(s, c1, base + 3.9, 0), on(s, c1, base + 3.9, 2.4), on(s, c0, base + 3.9, 2.4), CANOPY);
      flat(to.wall, s, c0, c1, base + 3.9, base + 4.2, CANOPY, 2.4);
      const m = s.long / 2; to.sign.quad(on(s, m - 3.6, base + 3.92, 2.43), on(s, m + 3.6, base + 3.92, 2.43), on(s, m + 3.6, base + 4.82, 2.43), on(s, m - 3.6, base + 4.82, 2.43), [255, 255, 255], 255, [0, 0, 1, 1]);
      flat(to.wall, s, m - 3.7, m + 3.7, base + 4.2, base + 4.9, CANOPY, 2.38);
    } else flat(to.wall, s, 0, s.long, foot, first, STONE2);
    for (let f = 0; f < floors; f++) {
      const y = first + f * storey;
      flat(to.wall, s, 0, s.long, y, y + 1.05, f % 2 ? STONE : STONE2);
      if (s.long > 3) panes(to, s, 0.6, s.long - 0.6, y + 1.05, y + storey, long ? 1.6 : 1.3, 0.03); else flat(to.wall, s, 0, s.long, y + 1.05, y + storey, STONE);
      if (s.long > 3) for (const t of [0, s.long - 0.6]) flat(to.wall, s, t, t + 0.6, y + 1.05, y + storey, STONE);
    }
    flat(to.wall, s, 0, s.long, eaves, top + 0.6, STONE);
    if (long) { const n = Math.round((s.long - 1.2) / 1.6); for (let k = 0; k <= n; k++) { const t = 0.6 + ((s.long - 1.2) * k) / n - 0.11; bar(to.wall, s, t, t + 0.22, first, eaves, 0.22, MULLION); } }
    yield;
  }
  lid(to.wall, slab, top + 0.6, ROOF);
  // A plant room on the roof, set back.
  const c = slab.reduce((a, q) => [a[0] + q[0] / 4, a[1] + q[1] / 4], [0, 0]), small = slab.map(([x, z]): Spot => [c[0] + (x - c[0]) * 0.45, c[1] + (z - c[1]) * 0.55]);
  for (const s of sides(small)) flat(to.wall, s, 0, s.long, top + 0.6, top + 3.4, STONE2);
  lid(to.wall, small, top + 3.4, ROOF);
}

const GRANITE = rgb('#8d6a5f'), GRANITE2 = rgb('#7f5f55');
/** The congress hall of Folkets Hus towards Hammersborggata (Bengt Espen Knudsen, 1985): red granite in bands, the windows in pairs. */
export function* kongress(to: Sets, p: readonly Spot[], h: number, g: Ground): Generator<void> {
  const { foot, base } = footing(p, g), top = base + h, first = base + 4.5, storey = 3.3, floors = Math.floor((top - 1 - first) / storey);
  for (const s of sides(p)) {
    if (s.long < 2) { flat(to.wall, s, 0, s.long, foot, top + 0.5, GRANITE); continue; }
    flat(to.wall, s, 0, s.long, foot, base + 0.3, PLINTH); panes(to, s, 0.5, s.long - 0.5, base + 0.3, first - 0.6, 2.2);
    for (const t of [0, s.long - 0.5]) flat(to.wall, s, t, t + 0.5, base + 0.3, first - 0.6, GRANITE);
    flat(to.wall, s, 0, s.long, first - 0.6, first, STEEL);
    const n = Math.max(1, Math.floor(s.long / 3.6));
    for (let f = 0; f < floors; f++) {
      const y = first + f * storey; flat(to.wall, s, 0, s.long, y, y + storey, f % 2 ? GRANITE : GRANITE2);
      for (let k = 0; k < n; k++) { const t = ((k + 0.5) * s.long) / n; flat(to.glass, s, t - 1.25, t - 0.05, y + 0.9, y + 2.7, PANES[(k + f) % 3 ? 0 : 2], 0.03); flat(to.glass, s, t + 0.05, t + 1.25, y + 0.9, y + 2.7, PANES[(k + f) % 3 ? 1 : 3], 0.03); }
    }
    flat(to.wall, s, 0, s.long, first + floors * storey, top + 0.5, GRANITE);
    yield;
  }
  lid(to.wall, p, top + 0.5, ROOF);
}

const BRICK = rgb('#94503d'), BRICK2 = rgb('#874735'), SAND = rgb('#cdbb98'), RECESS = rgb('#2f2b28'), TERRACE = rgb('#8c8983'), WOOD = rgb('#5b3d2a');
/** One bay of Basarene as a side of its own: from t0 to t1 along Møllergata, looking out over the square. */
const bayFace = (t0: number, t1: number, d: number): Side => {
  const a = at(MOLLER, t1, d), b = at(MOLLER, t0, d), long = t1 - t0;
  return { a, b, long, i: Math.round(t0), nx: -(b[1] - a[1]) / long, nz: (b[0] - a[0]) / long };
};
/** The same side seen from behind. */
const turn = (s: Side): Side => ({ ...s, a: s.b, b: s.a, nx: -s.nx, nz: -s.nz });
/** An end of Basarene, across Møllergata's line at t, looking back along it at the first end and on at the last. */
const across = (t: number, first: boolean): Side => {
  const s = bayFace(t, t + 1, BASAR.front), a = at(MOLLER, t, BASAR.front), b = at(MOLLER, t, BASAR.back), long = BASAR.back - BASAR.front, nx = -(b[1] - a[1]) / long, nz = (b[0] - a[0]) / long;
  return first ? { a, b, long, i: s.i, nx, nz } : turn({ a, b, long, i: s.i, nx, nz });
};
/** Height of the roof of Basarene over one bay: Møllergata's pavement, and the parapet over it. */
export const basarTop = (g: Ground, t: number): number => g(...at(MOLLER, t, BASAR.back)) + BASAR.up;

/**
 * Basarene: a round arch to each hall, between piers of red brick with a pale cornice, a shop window and door of dark wood in each arch,
 * and a parapet along Møllergata above. The walls go down as far as the ground does under them.
 */
export function* basarene(to: Sets, g: Ground): Generator<void> {
  const { t0, t1, back, front, bays } = BASAR, w = (t1 - t0) / bays, corner = (t: number, d: number): Spot => at(MOLLER, t, d);
  const outline = [corner(t0, back), corner(t1, back), corner(t1, front), corner(t0, front)], foot = Math.min(...outline.map((q) => g(...q))) - 1;
  for (let i = 0; i < bays; i++) {
    const a = t0 + i * w, b = a + w, s = bayFace(a, b, front), y = basarTop(g, (a + b) / 2), ground = Math.min(g(...s.a), g(...s.b));
    flat(to.wall, s, 0, s.long, foot, y, i % 2 ? BRICK : BRICK2);
    for (const t of [0, s.long - 0.4]) bar(to.wall, s, t, t + 0.4, foot, y - 0.45, 0.28, BRICK);
    bar(to.wall, s, -0.02, s.long + 0.02, y - 0.6, y - 0.3, 0.32, SAND);
    // The arch: an opening as tall as the ground leaves room for, its round head, and the shop inside.
    const half = (s.long - 0.8) / 2 - 0.15, crown = y - 0.95, r = Math.min(half, Math.max(0.5, crown - ground - 2.1)), spring = crown - r, m = s.long / 2, sill = ground + 0.05;
    flat(to.wall, s, m - half, m + half, ground - 0.3, spring, RECESS, 0.02);
    const arc = (k: number, rr: number): [number, number] => [m - Math.cos((Math.PI * k) / 6) * rr * (half / r), spring + Math.sin((Math.PI * k) / 6) * rr];
    for (let k = 0; k < 6; k++) { const [x0, y0] = arc(k, r), [x1, y1] = arc(k + 1, r); to.wall.quad(on(s, m, spring, 0.02), on(s, x1, y1, 0.02), on(s, x0, y0, 0.02), on(s, m, spring, 0.02), RECESS); }
    for (let k = 0; k < 6; k++) { const [x0, y0] = arc(k, r), [x1, y1] = arc(k + 1, r), [x2, y2] = arc(k + 1, r + 0.28), [x3, y3] = arc(k, r + 0.28); to.wall.quad(on(s, x0, y0, 0.04), on(s, x1, y1, 0.04), on(s, x2, y2, 0.04), on(s, x3, y3, 0.04), SAND); }
    const door = i % 3 === 1;
    flat(to.wall, s, m - half + 0.15, m + half - 0.15, sill, spring - 0.15, WOOD, 0.06);
    panes(to, s, m - half + 0.3, door ? m - 0.15 : m + half - 0.3, sill + 0.55, spring - 0.3, 0.9, 0.08);
    if (door) flat(to.glass, s, m + 0.05, m + half - 0.3, sill + 0.02, spring - 0.3, PANES[2], 0.08);
    yield;
  }
  // The parapet along the top, the back over Møllergata and the roof, and the ends.
  for (let i = 0; i < bays; i++) {
    const a = t0 + i * w, b = a + w, y = basarTop(g, (a + b) / 2), f = bayFace(a, b, front), k = bayFace(a, b, back);
    const outer: Vec[] = [on(f, 0, y, 0), on(f, f.long, y, 0)];
    to.wall.quad(outer[0], outer[1], on(f, f.long, y + 0.9, 0), on(f, 0, y + 0.9, 0), BRICK2);
    to.wall.quad(on(f, 0, y + 0.9, 0.1), on(f, f.long, y + 0.9, 0.1), on(f, f.long, y + 0.9, -0.45), on(f, 0, y + 0.9, -0.45), SAND);
    flat(to.wall, turn(f), 0, f.long, y, y + 0.9, BRICK2, 0.35);
    // The back, seen from Møllergata, and a railing on it.
    const kb = turn(k);
    flat(to.wall, kb, 0, kb.long, foot, y + 0.15, BRICK2); flat(to.wall, kb, 0, kb.long, y + 0.15, y + 0.3, SAND, 0.05);
    for (let t = 0.2; t < kb.long; t += 1.3) bar(to.wall, kb, t, t + 0.06, y + 0.3, y + 1.3, 0.06, STEEL);
    bar(to.wall, kb, 0, kb.long, y + 1.25, y + 1.33, 0.08, STEEL);
    lid(to.wall, [at(MOLLER, a, back), at(MOLLER, b, back), at(MOLLER, b, front), at(MOLLER, a, front)], y, TERRACE);
  }
  for (const t of [t0, t1]) {
    const s = across(t, t === t0), y = basarTop(g, t) + 0.9;
    flat(to.wall, s, 0, s.long, foot, y, BRICK); flat(to.wall, s, 0, s.long, y - 0.05, y + 0.05, SAND, 0.1);
  }
}
/** What Basarene take up on the ground. */
export const basarOutline = (): Spot[] => [at(MOLLER, BASAR.t0, BASAR.back), at(MOLLER, BASAR.t1, BASAR.back), at(MOLLER, BASAR.t1, BASAR.front), at(MOLLER, BASAR.t0, BASAR.front)];
