import type { ChunkData } from '../../../map';
import { rgb, type Mesher, type RGB, type Vec } from '../../mesh';
import { flat, lid, sides, spots, type Spot } from '../gronland/kit';
import { near } from '../gronland/street';
import { bench, lathe } from '../youngstorget/kit';
import { Lines, inPoly, out, type Ground } from './kit';
import { BASINS, FESTPLASS, FOUNTAIN, PARK, STAGE, STATUES, STEPS, type Statue } from './plan';

const GRANITE = rgb('#8f8b84'), GRANITE2 = rgb('#a19d95'), IRON = rgb('#2f3336'), COPPER = rgb('#5f8f7a'), BRONZE = rgb('#4f4434'), ZINC = rgb('#8a8170');
const STONE = rgb('#b0aba1'), WHITE = rgb('#e9e7e1'), ROCK = rgb('#6d6a63'), BOARDS = rgb('#6b5641'), DARK = rgb('#3a3d40');

/** A square rod from A to B, `r` to each side, for rails and the like. */
export function beam(to: Mesher, A: Vec, B: Vec, r: number, c: RGB): void {
  const dx = B[0] - A[0], dz = B[2] - A[2], l = Math.hypot(dx, dz) || 1, sx = (-dz / l) * r, sz = (dx / l) * r, m: Vec = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2];
  const p = (q: Vec, a: number, b: number): Vec => [q[0] + sx * a, q[1] + r * b, q[2] + sz * a];
  for (const [a0, b0, a1, b1] of [[1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1]] as const) out(to, p(A, a0, b0), p(B, a0, b0), p(B, a1, b1), p(A, a1, b1), m, c);
}

/**
 * Flights of granite steps: each step a block as deep as the flight is long over the number of steps, its top as high as the ground
 * rises to it, with a railing of iron along both sides. Tells how many steps there are.
 */
export function stairs(to: Mesher, g: Ground, flights = STEPS): number {
  let n = 0;
  for (const { a, b, n: k, wide } of flights) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, ya = g(...a), yb = g(...b);
    for (let i = 0; i < k; i++) {
      const t = (i + 0.5) / k, x = a[0] + ux * len * t, z = a[1] + uz * len * t, top = ya + ((yb - ya) * (yb > ya ? i + 1 : i)) / k, low = Math.min(g(x, z), top) - 0.35;
      to.box(x, low, z, ux, uz, wide, top - low, len / k + 0.02, i % 2 ? GRANITE : GRANITE2); n++;
    }
    for (const side of [-1, 1]) {
      const o = (wide / 2 + 0.05) * side, p = (t: number, h: number): Vec => [a[0] + ux * len * t - uz * o, ya + (yb - ya) * t + h, a[1] + uz * len * t + ux * o];
      for (const t of [0, 0.5, 1]) { const [x, y, z] = p(t, 0); to.post(x, y - 0.1, z, 0.03, 1.05, IRON, 4); }
      beam(to, p(-0.02, 0.9), p(1.02, 0.9), 0.025, IRON);
    }
  }
  return n;
}

/** A plinth of granite, square, `w` a side, standing `h` over the highest ground under it. Tells where its top is. */
function plinth(to: Mesher, x: number, z: number, g: Ground, w: number, h: number, dx: number, dz: number, c = GRANITE): number {
  const y = Math.max(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => g(x + (a * w) / 2, z + (b * w) / 2))) + h;
  to.box(x, y - h - 0.4, z, dx, dz, w, h + 0.4, w, c); return y;
}
/** A person in bronze or stone, `h` tall, standing on y and looking along (dx, dz). */
export function person(to: Mesher, x: number, y: number, z: number, dx: number, dz: number, h: number, c: RGB, coat = false): void {
  const k = h / 1.8, rx = -dz, rz = dx;
  for (const s of [-1, 1]) to.box(x + rx * 0.11 * k * s, y, z + rz * 0.11 * k * s, dx, dz, 0.15 * k, 0.85 * k, 0.18 * k, c); // the legs
  to.box(x, y + (coat ? 0.45 : 0.8) * k, z, dx, dz, 0.46 * k, (coat ? 1.05 : 0.68) * k, 0.26 * k, c); // the body, or a long coat
  for (const s of [-1, 1]) to.box(x + rx * 0.29 * k * s, y + 0.86 * k, z + rz * 0.29 * k * s, dx, dz, 0.11 * k, 0.6 * k, 0.13 * k, c); // the arms
  lathe(to, x, z, [[0.06 * k, y + 1.48 * k], [0.11 * k, y + 1.56 * k], [0.12 * k, y + 1.68 * k], [0.08 * k, y + 1.78 * k], [0, y + 1.8 * k]], c, 6); // the head
}
/** A lion lying down, `k` times as big as life, its head towards (dx, dz). */
function lion(to: Mesher, x: number, y: number, z: number, dx: number, dz: number, k: number, c: RGB): void {
  to.box(x, y, z, dx, dz, 0.62 * k, 0.55 * k, 1.5 * k, c); // the body
  to.box(x + dx * 0.95 * k, y + 0.2 * k, z + dz * 0.95 * k, dx, dz, 0.42 * k, 0.5 * k, 0.45 * k, c); // the head, up
  to.box(x + dx * 1.2 * k, y + 0.25 * k, z + dz * 1.2 * k, dx, dz, 0.22 * k, 0.2 * k, 0.2 * k, c); // the muzzle
  for (const s of [-1, 1]) to.box(x + dx * 0.95 * k - dz * 0.2 * k * s, y, z + dz * 0.95 * k + dx * 0.2 * k * s, dx, dz, 0.13 * k, 0.12 * k, 0.5 * k, c); // the paws out in front
  to.box(x - dx * 0.95 * k, y, z - dz * 0.95 * k, dx, dz, 0.08 * k, 0.08 * k, 0.6 * k, c); // the tail
}

/** The statues of the park. `water` is how high the swan pond is, for the swan's rock. Tells how many there are. */
export function statues(to: Mesher, g: Ground, water: number): number {
  for (const { kind, at: [x, z], face } of STATUES) {
    const dx = Math.cos(face), dz = Math.sin(face);
    const make: Record<Statue, () => void> = {
      // Løvinne med unger (H. Stuetzer), painted zinc: the lioness lying on her rock, and two cubs by her.
      lioness: () => { const y = plinth(to, x, z, g, 2.2, 0.9, dx, dz, ROCK); lion(to, x, y, z, dx, dz, 1, ZINC); for (const s of [-1, 1]) lion(to, x + dx * 0.4 - dz * 0.7 * s, y, z + dz * 0.4 + dx * 0.7 * s, dx, dz, 0.4, ZINC); },
      // Peter Chr. Asbjørnsen (Brynjulf Bergslien), in bronze in his long coat on a high plinth.
      asbjornsen: () => { const y = plinth(to, x, z, g, 1.4, 2.2, dx, dz); to.box(x, y, z, dx, dz, 1.6, 0.15, 1.6, GRANITE2); person(to, x, y + 0.15, z, dx, dz, 2.2, BRONZE, true); },
      // Musikanter (Arne Vinje Gunnerud), painted bronze: three who play, on a low stone.
      musicians: () => { const y = plinth(to, x, z, g, 3.2, 0.35, dx, dz); for (const s of [-1, 0, 1]) { const px = x - dz * s * 0.95, pz = z + dx * s * 0.95; person(to, px, y, pz, dx, dz, 1.75, BRONZE); to.box(px + dx * 0.25, y + 1.05, pz + dz * 0.25, dx, dz, 0.5, 0.14, 0.14, rgb('#7d6a3e')); } },
      // Kvinne (Ørnulf Bast), granite: a broad seated woman in one stone.
      woman: () => { const y = plinth(to, x, z, g, 1.6, 0.5, dx, dz); lathe(to, x, z, [[0.75, y], [0.78, y + 0.5], [0.6, y + 0.9], [0.42, y + 1.35], [0.3, y + 1.55], [0.22, y + 1.7], [0.24, y + 1.9], [0, y + 2.05]], STONE, 8); },
      // Svane (Arne Durban): a white swan on a rock in the pond.
      swan: () => {
        const y = water + 0.35; lathe(to, x, z, [[1.1, g(x, z) - 0.4], [1.05, water], [0.7, y], [0, y + 0.05]], ROCK, 7);
        to.box(x, y, z, dx, dz, 0.45, 0.38, 0.85, WHITE); to.post(x + dx * 0.32, y + 0.3, z + dz * 0.32, 0.05, 0.55, WHITE, 5); to.box(x + dx * 0.4, y + 0.82, z + dz * 0.4, dx, dz, 0.09, 0.09, 0.2, WHITE);
      },
    };
    make[kind]();
  }
  return STATUES.length;
}

/** The fountain in the basin on the hill: a stem of copper and petals that open from it, over water at `y`. */
export function fountain(to: Mesher, y: number): void {
  const [x, z] = FOUNTAIN;
  lathe(to, x, z, [[1.4, y - 0.3], [1.4, y + 0.25], [0.9, y + 0.35], [0, y + 0.36]], GRANITE, 10);
  lathe(to, x, z, [[0.16, y + 0.3], [0.12, y + 1.4], [0.3, y + 1.6], [0, y + 1.62]], COPPER, 8);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, b = a + 0.32, c = a - 0.32, p = (t: number, r: number, h: number): Vec => [x + Math.cos(t) * r, y + h, z + Math.sin(t) * r];
    for (const [A, B] of [[a, b], [c, a]] as const) { to.quad(p(A, 0.15, 1.4), p(B, 1.1, 2.1), p(A, 1.5, 2.5), p(A, 1.5, 2.5), COPPER); to.quad(p(A, 0.15, 1.4), p(A, 1.5, 2.5), p(B, 1.1, 2.1), p(B, 1.1, 2.1), COPPER); }
  }
}

/** The stage at Festplassen: a deck of boards, a wall at the back, and a roof on posts, open towards the place before it. */
export function stage(to: Mesher, g: Ground): { deck: number; roof: number } {
  const p = STAGE, ground = Math.max(...p.map((q) => g(...q))), deck = ground + 0.9, top = deck + 4.6, foot = Math.min(...p.map((q) => g(...q))) - 0.3;
  for (const s of sides(p)) {
    const mx = (s.a[0] + s.b[0]) / 2, mz = (s.a[1] + s.b[1]) / 2, front = s.nx * (FESTPLASS[0] - mx) + s.nz * (FESTPLASS[1] - mz) > 0;
    flat(to, s, 0, s.long, foot, deck, DARK);
    if (!front) flat(to, s, 0, s.long, deck, top, BOARDS); else for (const t of [0.15, s.long - 0.15]) { const [x, , z] = [s.a[0] + ((s.b[0] - s.a[0]) * t) / s.long, 0, s.a[1] + ((s.b[1] - s.a[1]) * t) / s.long]; to.post(x, deck, z, 0.12, top - deck, IRON, 6); }
    flat(to, s, 0, s.long, top, top + 0.35, WHITE, 0.3);
  }
  lid(to, p, deck, BOARDS); lid(to, p, top + 0.35, rgb('#5c5f61')); lid(to, p, top, rgb('#c9c7c2'), true);
  return { deck, roof: top + 0.35 };
}

/**
 * Benches of wood on iron along the park's paths, every so many metres, on one side and the other, their backs to the grass. None where
 * the ground slopes, near the steps, the water, the statues, a tree or a house, or in the way of another path.
 */
export function* benches(to: Mesher, roads: ChunkData['roads'], trees: readonly Spot[], houses: readonly number[][], g: Ground, every = 40): Generator<void, Spot[]> {
  // Only what lies in or by the park is asked about.
  const [x0, z0, x1, z1] = [Math.min(...PARK.map((p) => p[0])) - 12, Math.min(...PARK.map((p) => p[1])) - 12, Math.max(...PARK.map((p) => p[0])) + 12, Math.max(...PARK.map((p) => p[1])) + 12];
  const by = (l: readonly Spot[]): boolean => l.some(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1), put: Spot[] = [];
  const all = roads.map((r) => ({ l: spots(r.p), w: r.w, t: r.t })).filter((r) => by(r.l)); yield;
  const paths = all.filter((r) => r.t === 'f' && r.l.some(([x, z]) => inPoly(x, z, PARK))); yield;
  const green = trees.filter((t) => by([t])), built = houses.map((h) => spots(h)).filter(by), rings = new Lines(); for (const h of built) rings.add([...h, h[0]], 0); yield;
  const ways = new Lines(); for (const r of all) ways.add(r.l, r.w); yield;
  const clear = (x: number, z: number): boolean => inPoly(x, z, PARK) && ways.edge(x, z, 12) > 0.55 && !green.some(([a, b]) => Math.hypot(a - x, b - z) < 1.3)
    && rings.edge(x, z, 3) > 2 && !built.some((h) => Math.abs(h[0][0] - x) < 150 && Math.abs(h[0][1] - z) < 150 && inPoly(x, z, h)) && !BASINS.some((b) => inPoly(x, z, b.edge) || near([...b.edge, b.edge[0]], x, z).d < 1.5)
    && !STEPS.some((s) => near([s.a, s.b], x, z).d < 3) && !STATUES.some((s) => Math.hypot(s.at[0] - x, s.at[1] - z) < 3.5) && !inPoly(x, z, STAGE) && near([...STAGE, STAGE[0]], x, z).d > 2
    && !put.some(([a, b]) => Math.hypot(a - x, b - z) < 14);
  for (const r of paths) {
    const l = r.l; let run = every / 2, side = 1;
    for (let i = 1; i < l.length; i++) {
      const [ax, az] = l[i - 1], [bx, bz] = l[i], len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
      for (; run < len; run += every) {
        const o = (r.w / 2 + 0.85) * side, x = ax + ux * run - uz * o, z = az + uz * run + ux * o, dx = ux * side, dz = uz * side; side = -side;
        if (len < 3 || [-0.9, 0.9].some((f) => Math.abs(g(x + dx * f, z + dz * f) - g(x, z)) > 0.3) || !clear(x, z)) continue;
        const y = Math.min(g(x + dx * 0.9, z + dz * 0.9), g(x - dx * 0.9, z - dz * 0.9)); bench(to, x, z, y, dx, dz, true); put.push([x, z]);
      }
      run -= len;
    }
    yield;
  }
  return put;
}
