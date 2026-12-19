import { area, dry, FINGER, FINGERS, harbour, type Spot } from './plan';

/** Who lies where, worked out from the edges of the piers so that nobody lies in them. No browser is needed, so the tests can look too. */
export type Big = 'nesodden' | 'island' | 'trader' | 'fullRigger' | 'white' | 'red' | 'green' | 'shrimp' | 'blue' | 'veteran' | 'alta';
export type Small = 'yacht' | 'cruiser' | 'snekke' | 'skiff';
/** Length over all and beam, with bowsprit and fenders. */
export const SIZE: Record<Big | Small, readonly [number, number]> = { nesodden: [49.8, 12.6], island: [35, 8.5], trader: [40, 8.7], fullRigger: [62.5, 10.2], white: [22, 6.3], red: [22, 6.3], green: [22, 6.3], shrimp: [13.5, 4.9], blue: [13.5, 4.9], veteran: [25, 5.8], alta: [43, 8.8], yacht: [10.6, 3.6], cruiser: [10, 3.5], snekke: [7.2, 2.7], skiff: [6.1, 2.4] };
/** The middle of a boat, the way its bow points, and on which side the quay is, seen from the boat (1 starboard). */
export interface Berth<K = Big> { kind: K; x: number; z: number; dx: number; dz: number; quay: 1 | -1; /** Scale and number of the colour, for the small ones. */ k?: number; dye?: number }

/** Alongside an edge from a to b, whose water is on its right, `at` metres along to the middle. `back` turns the bow towards a. */
function along<K extends Big | Small>(kind: K, a: Spot, b: Spot, at: number, back = false, gap = 0.35): Berth<K> {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, off = SIZE[kind][1] / 2 + gap, s = back ? -1 : 1;
  return { kind, x: a[0] + ux * at - uz * off, z: a[1] + uz * at + ux * off, dx: ux * s, dz: uz * s, quay: back ? 1 : -1 };
}
/** Where the Nesodden ferry lies, and the way it takes out of the bay. It is the same at both ends and goes back the way it came. */
export const FERRY: Berth = { kind: 'nesodden', x: 84.6, z: 907, dx: -0.38, dz: 0.925, quay: 1 };
export const WAY: readonly Spot[] = [[84.6, 907], [46.8, 999], [34, 1060], [34, 1180], [44, 1340], [56, 1500], [40, 1750], [10, 2100]];
export const BERTHS: Berth[] = [
  FERRY,
  along('island', [143.4, 854.8], [118.4, 916.2], 36, false), along('island', [135.9, 923.3], [160.9, 861.9], 24, true), // Rådhusbrygge 4
  along('white', [212.3, 841.6], [158.8, 973.2], 70, true), along('trader', [176.1, 980.3], [229.6, 848.6], 40, true), along('blue', [176.1, 980.3], [229.6, 848.6], 90), // 3
  along('red', [290, 873.1], [238.8, 1007.1], 78, true), along('green', [253.8, 1012.6], [304.8, 879.1], 30, true), along('shrimp', [253.8, 1012.6], [304.8, 879.1], 72), // 2
  along('fullRigger', [356.8, 946], [357.8, 1027.4], 33, false, 0.8), along('alta', [357.9, 1035], [358.9, 1110], 32, true, 0.8), // below the fortress
  along('veteran', [-89.2, 1150.1], [-103.1, 1080.8], 36), // Tingvalla pier
];

/** Corners and edge points of a boat seen from above, sharp at the bow. */
export function outline(b: Berth<Big | Small>, more = 0): Spot[] {
  const [len, beam] = SIZE[b.kind], k = b.k ?? 1, l = (len / 2) * k + more, w = (beam / 2) * k + more;
  return ([[-l, w * 0.35], [-l * 0.7, w * 0.85], [-l * 0.35, w], [l * 0.5, w], [l, w * 0.7], [l, -w * 0.7], [l * 0.5, -w], [-l * 0.35, -w], [-l * 0.7, -w * 0.85], [-l, -w * 0.35]] as const).map(([a, o]) => [b.x - b.dx * a - b.dz * o, b.z - b.dz * a + b.dx * o]);
}
/** Do two convex shapes touch? */
export function touch(p: Spot[], q: Spot[]): boolean {
  for (const [a, b] of [[p, q], [q, p]]) {
    const way = Math.sign(area(a));
    if (a.some((u, i) => { const v = a[(i + 1) % a.length], nx = (v[1] - u[1]) * way, nz = -(v[0] - u[0]) * way, c = nx * u[0] + nz * u[1]; return b.every(([x, z]) => nx * x + nz * z >= c); })) return false;
  }
  return true;
}
export const afloat = (b: Berth<Big | Small>): boolean => { const p = outline(b); return p.every(([x, z], i) => { const [u, v] = p[(i + 1) % p.length]; return [0, 0.25, 0.5, 0.75].every((t) => !dry(x + (u - x) * t, z + (v - z) * t) && harbour(x, z, -3) < -1); }); };

const pick = (n: number): number => { const s = Math.sin(n * 78.233 + 3.1) * 43758.5453; return s - Math.floor(s); };
/** The marina: on both sides of every finger where there is room, and a few along the pontoons by the steps of Stranden. */
export function* berthing(): Generator<void, Berth<Small>[]> {
  const out: Berth<Small>[] = [], taken = BERTHS.map((b) => outline(b, 0.4)), kinds: Small[] = ['yacht', 'yacht', 'yacht', 'cruiser', 'cruiser', 'snekke', 'skiff'];
  const put = (b: Berth<Small>): boolean => { if (!afloat(b)) return false; const o = outline(b, 0.12); if (taken.some((q) => touch(o, q))) return false; taken.push(o); out.push(b); return true; };
  for (const [i, [ax, az, bx, bz]] of FINGERS.entries()) {
    if (i % 12 === 11) yield;
    const l = Math.hypot(bx - ax, bz - az), dx = (ax - bx) / l, dz = (az - bz) / l;
    for (const side of [1, -1] as const) {
      const n = i * 2 + (side > 0 ? 1 : 0); if (pick(n + 0.5) > 0.9) continue; // an empty place here and there
      for (let tries = 0; tries < 5; tries++) {
        const kind = kinds[Math.floor(pick(n * 3.7 + tries * 1.3) * (l < 6 ? 4 : 5.2)) + (l < 6 ? 3 : 0)], [len, beam] = SIZE[kind], k = Math.min(1.12, Math.max(0.78, (l * 1.16) / len)) * (0.94 + 0.1 * pick(n * 1.9)), half = (len / 2) * k, off = FINGER + (beam / 2) * k + 0.12;
        if (put({ kind, x: bx + dx * (l - half - 0.7) - dz * off * side, z: bz + dz * (l - half - 0.7) + dx * off * side, dx, dz, quay: side, k, dye: Math.floor(pick(n * 5.1 + tries) * 8) })) break;
      }
    }
  }
  yield;
  // Visitors at the pontoons.
  ([['-39.9,1035', '-56,1017.1'], ['-60.4,1046.4', '-73.9,1031.4'], ['-118.5,1156', '-98.8,1257.2'], ['-84.3,1251.7', '-102.7,1155.8'], ['-218,1219.2', '-230.1,1160.1']] as const).forEach(([p, q], i) => {
    const a = p.split(',').map(Number) as Spot, b = q.split(',').map(Number) as Spot, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (const [u, v] of [[a, b], [b, a]]) for (let at = 6, n = 0; at < l - 4; n++) { const kind = kinds[Math.floor(pick(i * 31 + n * 2.3 + u[0]) * kinds.length)], len = SIZE[kind][0]; const done = put({ ...along(kind, u, v, at, pick(n + i) > 0.5, 0.2), dye: Math.floor(pick(n * 1.7 + i) * 8), k: 1 }); at += done && pick(n * 9.1 + i) > 0.3 ? len + 1.6 : 7; }
  });
  return out;
}
export function marina(): Berth<Small>[] { const g = berthing(); let r = g.next(); while (!r.done) r = g.next(); return r.value; }
