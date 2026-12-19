/** The railway itself: ballast, sleepers and rails, buffers, cuttings with their walls, tunnel mouths, and the overhead line. */
import { roof } from '../../land';
import { Mesher, rgb, type RGB, type Vec } from '../../mesh';
import { CARRIER, CONTACT, PIT, RAILWAY, along, beside, mouths, pits, portals, rail, type Pose, type Track } from './plan';

const WHITE = rgb('#ffffff'), STONE = rgb('#8d867c'), RUST = rgb('#5d4a3e'), SHINE = rgb('#c9ced2'), GREY = rgb('#8f979b'), EARTH = rgb('#7d7264'), CONCRETE = rgb('#a9a69e'), SHADE = rgb('#85817a'), DARK = rgb('#0e1013'), RED = rgb('#b3261e');
export const right = (p: Pose, o: number, up = 0, f = 0): Vec => [p.x - p.dz * o + p.dx * f, p.y + up, p.z + p.dx * o + p.dz * f];
/** Squares in which the railway is drawn, so that what is far off or behind one costs nothing. */
export const SQUARE = 250;
export interface Piece { x: number; z: number; beds: Mesher; rails: Mesher }
const key = (x: number, z: number): string => `${Math.floor(x / SQUARE)}_${Math.floor(z / SQUARE)}`;

/** The shape of the tracks by squares. The bed is all one sees from afar; rails with sides are for close by. */
export function* tracks(pieces: Map<string, Piece>): Generator<void> {
  const at = (x: number, z: number): Piece => { const k = key(x, z); let p = pieces.get(k); if (!p) { const x0 = (Math.floor(x / SQUARE) + 0.5) * SQUARE, z0 = (Math.floor(z / SQUARE) + 0.5) * SQUARE; pieces.set(k, p = { x: x0, z: z0, beds: new Mesher(x0, z0, true), rails: new Mesher(x0, z0) }); } return p; };
  for (let n = 0; n < RAILWAY.length; n++) {
    const t = RAILWAY[n], lift = (n % 5) * 0.006; // tracks that meet do not lie in the very same plane
    const cuts = [0]; for (let i = 1; i < t.s.length; i++) { const l = t.s[i] - t.s[i - 1], m = Math.max(1, Math.ceil(l / 60)); for (let k = 1; k <= m; k++) cuts.push(t.s[i - 1] + (l * k) / m); }
    // The direction at a corner is halfway between both sides, so that the rails have no gaps.
    const p = cuts.map((s, i): Pose => { const q = along(t, s), a = along(t, Math.max(0, (s + (cuts[i - 1] ?? s)) / 2)), b = along(t, (s + (cuts[i + 1] ?? s)) / 2), dx = a.dx + b.dx, dz = a.dz + b.dz, l = Math.hypot(dx, dz); return { ...q, dx: dx / l, dz: dz / l }; });
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], { beds, rails } = at((a.x + b.x) / 2, (a.z + b.z) / 2), v0 = cuts[i - 1] / 2.4, v1 = v0 + (cuts[i] - cuts[i - 1]) / 2.4, y = -0.17 - lift;
      beds.quad(right(a, -1.7, y), right(a, 1.7, y), right(b, 1.7, y), right(b, -1.7, y), WHITE, 255, [0, v0, 1, v1]);
      for (const o of [-1, 1]) { const [c, d] = o > 0 ? [a, b] : [b, a]; beds.quad(right(c, o * 1.7, y), right(c, o * 2.6, -0.62), right(d, o * 2.6, -0.62), right(d, o * 1.7, y), WHITE, 255, [0.01, o > 0 ? v0 : v1, 0.11, o > 0 ? v1 : v0]); }
      for (const o of [-0.7525, 0.7525]) {
        rails.quad(right(a, o - 0.036), right(a, o + 0.036), right(b, o + 0.036), right(b, o - 0.036), SHINE);
        rails.quad(right(a, o + 0.036, -0.17), right(b, o + 0.036, -0.17), right(b, o + 0.036), right(a, o + 0.036), RUST);
        rails.quad(right(b, o - 0.036, -0.17), right(a, o - 0.036, -0.17), right(a, o - 0.036), right(b, o - 0.036), RUST);
      }
    }
    if (n % 8 === 7) yield;
  }
}

/** Buffer stops where tracks end in the open. */
export function buffers(fine: (x: number, z: number) => Mesher): void {
  for (const t of RAILWAY) for (const end of [0, 1]) {
    const s = end ? t.length : 0, q = along(t, s), p = end ? { ...q, dx: -q.dx, dz: -q.dz } : q; // looking along the track away from the end
    if (q.x > 2300 || mouths.some((w) => Math.hypot(w.x - q.x, w.z - q.z) < 3) || RAILWAY.some((o) => o !== t && o.p.some((_, i) => i > 0 && near(o, i, q.x, q.z) < 1.2))) continue;
    const m = fine(q.x, q.z);
    for (const o of [-0.75, 0.75]) { const [x, y, z] = right(p, o, -0.1, 1.2); m.box(x, y, z, p.dx, p.dz, 0.14, 1.05, 0.2, GREY); const u = right(p, o, 0, 1.2), v = right(p, o, 0.85, 1.2), w = right(p, o, 0, -0.2); m.quad(w, u, v, v, GREY); m.quad(u, w, v, v, GREY); }
    const [x, y, z] = right(p, 0, 0.8, 1.3); m.box(x, y, z, p.dx, p.dz, 2.3, 0.42, 0.22, RED); for (const o of [-0.86, 0.86]) { const [a, b, c] = right(p, o, 0.9, 1.5); m.box(a, b, c, p.dx, p.dz, 0.34, 0.24, 0.3, DARK); }
  }
}
const near = (t: Track, i: number, x: number, z: number): number => { const a = t.p[i - 1], b = t.p[i], ux = b[0] - a[0], uz = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1))); return Math.hypot(a[0] + ux * u - x, a[1] + uz * u - z); };

const inPit = (x: number, z: number, but: number): boolean => pits.some((p, n) => n !== but && p.some((_, i) => i > 0 && Math.abs(p[i][0] - x) + Math.abs(p[i][1] - z) < 60 && ((a, b): boolean => { const ux = b[0] - a[0], uz = b[1] - a[1], u = ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz); return u > -0.02 && u < 1.02 && Math.hypot(a[0] + ux * u - x, a[1] + uz * u - z) < PIT - 0.06; })(p[i - 1], p[i])));
/** The cuttings: a floor of stones between walls that reach up to the land. `land` is the height of the ground that is drawn. */
export function* cuttings(m: Mesher, beds: Mesher, land: (x: number, z: number) => number): Generator<void> {
  for (let n = 0; n < pits.length; n++) {
    const p = pits[n];
    for (let i = 1; i < p.length; i++) {
      const q = (k: number, o: number): [number, number] => beside(p, k, o), f = (k: number, o: number): Vec => { const [x, z] = q(k, o); return [x, p[k][2] - 0.55, z]; };
      beds.quad(f(i - 1, -PIT - 0.3), f(i - 1, PIT + 0.3), f(i, PIT + 0.3), f(i, -PIT - 0.3), WHITE, 255, [0.01, 0, 0.11, 3]);
      for (const o of [-PIT, PIT]) {
        const [a, b] = o > 0 ? [i, i - 1] : [i - 1, i], A = q(a, o), B = q(b, o);
        if (inPit((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, n) || inPit(A[0], A[1], n) && inPit(B[0], B[1], n)) continue;
        const ya = Math.max(land(...A), land(...q(a, o * 1.15))) + 0.14, yb = Math.max(land(...B), land(...q(b, o * 1.15))) + 0.14, la = p[a][2] - 0.7, lb = p[b][2] - 0.7;
        if (ya < la + 0.7 && yb < lb + 0.7) { const ga = land(...A) - 0.1, gb = land(...B) - 0.1, w = (y0: number, y1: number, y2: number, y3: number, flip: boolean): void => { const u: Vec[] = [[A[0], y0, A[1]], [B[0], y1, B[1]], [B[0], y2, B[1]], [A[0], y3, A[1]]]; m.quad(...((flip ? [u[1], u[0], u[3], u[2]] : u) as [Vec, Vec, Vec, Vec]), EARTH); }; w(la, lb, Math.max(lb, gb + 0.13), Math.max(la, ga + 0.13), false); w(Math.min(la, ga), Math.min(lb, gb), lb + 0.15, la + 0.15, true); continue; } // hardly a step: only close the gap
        const A2 = q(a, o * 1.17), B2 = q(b, o * 1.17);
        m.quad([A[0], la, A[1]], [B[0], lb, B[1]], [B[0], yb, B[1]], [A[0], ya, A[1]], SHADE);
        m.quad([A[0], ya, A[1]], [B[0], yb, B[1]], [B2[0], yb, B2[1]], [A2[0], ya, A2[1]], CONCRETE);
        m.quad([B2[0], yb - 0.8, B2[1]], [A2[0], ya - 0.8, A2[1]], [A2[0], ya, A2[1]], [B2[0], yb, B2[1]], CONCRETE);
        // A railing along the edge.
        if (ya > la + 1.8 || yb > lb + 1.8) { const r = (P: readonly number[], y: number): Vec => [P[0], y, P[1]]; for (const h of [0.55, 1.05]) { m.quad(r(A2, ya + h), r(B2, yb + h), r(B2, yb + h + 0.05), r(A2, ya + h + 0.05), GREY); m.quad(r(B2, yb + h), r(A2, ya + h), r(A2, ya + h + 0.05), r(B2, yb + h + 0.05), GREY); } m.post(A2[0], ya - 0.1, A2[1], 0.03, 1.2, GREY, 4); }
      }
    }
    yield;
  }
}

/** Dark openings with a frame of concrete where tracks go under ground. Tracks beside each other share one. */
export function portalsOfTunnels(m: Mesher, dark: Mesher, land: (x: number, z: number) => number): void {
  for (const w of mouths) {
    if (w.x < 1465) continue; // under the station building: see station.ts
    const p: Pose = { x: w.x, y: w.y, z: w.z, dx: w.dx, dz: w.dz }, hill = Math.max(land(w.x + w.dx * 4, w.z + w.dz * 4), land(w.x, w.z)), under = ((r): boolean => !!r && r.d < 2.2 && r.y > w.y + 3)(rail(w.x + w.dx * 4, w.z + w.dz * 4)), top = Math.max(under ? 5.3 : 6.6, Math.min(9, hill - w.y + 0.5)), gap = Math.min(5.9, top - 0.6); // right beside the line it goes under there is no room for more
    const a = right(p, -2.9, -0.8, 0.15), b = right(p, 2.9, -0.8, 0.15), up = (v: Vec, y: number): Vec => [v[0], w.y + y, v[2]];
    dark.quad(b, a, up(a, gap), up(b, gap), DARK); dark.quad(a, b, up(b, gap), up(a, gap), DARK);
    for (const o of [-1, 1]) { const [x, y, z] = right(p, o * 3.25, -1.2, 0.6); if ((rail(x, z)?.d ?? 9) > 2) m.box(x, y, z, p.dx, p.dz, 0.7, top + 1.2, 1.6, CONCRETE); }
    const [x, , z] = right(p, 0, 0, 0.6); m.box(x, w.y + gap - 0.2, z, p.dx, p.dz, 7.2, top - gap + 0.2, 1.6, CONCRETE);
    // Where the land behind is lower than that, the tunnel goes on as a box that slopes down into it, as far as other tracks leave room.
    if (under || hill - w.y > top - 1) continue;
    let l = 16; const free = (f: number): boolean => [-3.4, 0, 3.4].every((o) => { const [a, , b] = right(p, o, 0, f), r = rail(a, b); return !r || r.d > 1.9 || r.y < w.y - 4 || Math.hypot(a - w.x, b - w.z) < 4; });
    while (l > 2 && ![...Array(Math.round(l / 2)).keys()].every((k) => free(3 + k * 2))) l -= 2;
    const at = (o: number, f: number, y: number): Vec => { const v = right(p, o, 0, f); return [v[0], y, v[2]]; }, end = land(...((v: Vec): [number, number] => [v[0], v[2]])(at(0, l, 0))) - 0.2, high = w.y + top - 0.1, low = Math.min(end, w.y) - 1;
    m.quad(at(-3.4, 1, high), at(3.4, 1, high), at(3.4, l, Math.min(high, end + 0.3)), at(-3.4, l, Math.min(high, end + 0.3)), EARTH); m.quad(at(3.4, 1, high), at(-3.4, 1, high), at(-3.4, l, Math.min(high, end + 0.3)), at(3.4, l, Math.min(high, end + 0.3)), EARTH);
    for (const o of [-3.4, 3.4]) { const c = [at(o, 1, low), at(o, l, low), at(o, l, Math.min(high, end + 0.3)), at(o, 1, high)] as const; m.quad(...c, SHADE); m.quad(c[1], c[0], c[3], c[2], SHADE); }
  }
}

/** Masts with cross-beams of lattice, arms and signals, and the wires as pairs of points. What is too thin to be seen from afar goes to `fine`. */
export function* overhead(m: Mesher, fine: (x: number, z: number) => Mesher, wires: number[], lights: Mesher, ground: (x: number, z: number) => number): Generator<void> {
  const MAST = rgb('#8b9291'), POT = rgb('#5a3b2c');
  for (let n = 0; n < portals.length; n++) {
    const { a, b, y } = portals[n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, low = y + CARRIER + 0.25, high = low + 0.62;
    for (const [x, z] of [a, b]) { const g = ground(x, z) - 0.4; m.box(x, g, z, dx, dz, 0.2, high + (l > 20 ? 0.9 : 0.35) - g, 0.26, MAST); }
    const at = (s: number, h: number, o: number): Vec => [a[0] + dx * s - dz * o, h, a[1] + dz * s + dx * o];
    for (const h of [low, high]) { const c = at(l / 2, h, 0); m.box(c[0], c[1], c[2], dx, dz, 0.22, 0.09, l, MAST); }
    const k = Math.max(2, Math.round(l / 1.6)), f = fine(a[0], a[1]);
    for (let i = 0; i < k; i++) { const s0 = (l * i) / k, s1 = (l * (i + 1)) / k, u = i % 2 ? [high, low] : [low, high]; f.quad(at(s0, u[0], 0), at(s1, u[1], 0), at(s1, u[1] + 0.08, 0), at(s0, u[0] + 0.08, 0), MAST); f.quad(at(s1, u[1], 0), at(s0, u[0], 0), at(s0, u[0] + 0.08, 0), at(s1, u[1] + 0.08, 0), MAST); }
    if (l > 14 && n % 3 === 0) for (const s of [l * 0.3, l * 0.7]) { const c = at(s, low - 0.95, 0.25), hue = (n + (s > l / 2 ? 1 : 0)) % 4 === 0 ? rgb('#2fd06a') : rgb('#ff3a24'); m.box(c[0], c[1], c[2], dx, dz, 0.12, 1, 0.5, DARK); for (const o of [0.33, 0.17]) { const q = at(s, low - 0.55, o); lights.box(q[0], q[1], q[2], dx, dz, 0.02, 0.2, 0.2, hue); } }
    if (n % 30 === 29) yield;
  }
  for (const t of RAILWAY) {
    const ends = [0, ...t.held, t.length].sort((p, q) => p - q), side = (s: number): number => (Math.round(s / 50) % 2 ? 0.2 : -0.2);
    // Under low bridges the wire comes down.
    const clear = (p: Pose): number => { const r = roof(p.x, p.z, p.y + 2); return r === undefined ? 99 : r - p.y - 0.3; };
    for (let i = 1; i < ends.length; i++) {
      const s0 = ends[i - 1], s1 = ends[i], d = s1 - s0; if (d < 2) continue;
      const k = Math.max(2, Math.round(d / 11)), cuts = [...new Set([...Array.from({ length: k + 1 }, (_, j) => s0 + (d * j) / k)])];
      for (let j = 1; j <= k; j++) {
        const p = along(t, cuts[j - 1]), q = along(t, cuts[j]), f = (s: number): number => side(s0) + ((side(s1) - side(s0)) * (s - s0)) / d, sag = (s: number): number => { const u = (s - s0) / d; return CARRIER - 4 * u * (1 - u) * Math.min(0.9, d * 0.016); };
        const ca = clear(p), cb = clear(q), A = right(p, f(cuts[j - 1]), Math.min(CONTACT, ca)), B = right(q, f(cuts[j]), Math.min(CONTACT, cb)), C = right(p, f(cuts[j - 1]), Math.min(sag(cuts[j - 1]), ca + 0.15)), D = right(q, f(cuts[j]), Math.min(sag(cuts[j]), cb + 0.15));
        wires.push(...A, ...B, ...C, ...D); if (j < k) wires.push(...B, ...D);
      }
    }
    for (const s of t.held) { const p = along(t, s), o = side(s), [x, y, z] = right(p, o * 4, CONTACT + 0.12), f = fine(x, z); f.box(x, y, z, p.dx, p.dz, 1.3, 0.05, 0.05, MAST); const [a, b, c] = right(p, o * 7.2, CONTACT + 0.1); f.box(a, b, c, p.dx, p.dz, 0.05, CARRIER - CONTACT + 0.3, 0.05, MAST); f.box(a, b + 0.25, c, p.dx, p.dz, 0.13, 0.4, 0.13, POT); }
    if (t.length > 400) yield;
  }
}

/** The bridge that takes the railway over Oslo gate, with walls of concrete below its ends. */
export function overStreet(m: Mesher, land: (x: number, z: number) => number): void {
  const ring: [number, number][] = [[2217, 1160], [2234, 1166], [2234.5, 1186], [2217.5, 1180]], y = 11.35, low = 10.5;
  m.quad([ring[0][0], y, ring[0][1]], [ring[3][0], y, ring[3][1]], [ring[2][0], y, ring[2][1]], [ring[1][0], y, ring[1][1]], STONE);
  m.quad([ring[0][0], low, ring[0][1]], [ring[1][0], low, ring[1][1]], [ring[2][0], low, ring[2][1]], [ring[3][0], low, ring[3][1]], rgb('#cfcdc6'));
  for (const [a, b] of [[ring[1], ring[0]], [ring[3], ring[2]]]) { wall2(m, a, b, low - 0.2, y + 1.3, GREY); wall2(m, b, a, low - 0.2, y + 1.3, GREY); }
  for (const [a, b] of [[ring[3], ring[0]], [ring[1], ring[2]]]) { const g = Math.min(land(...a), land(...b)) - 1.5; wall2(m, a, b, g, low + 0.4, SHADE); wall2(m, b, a, g, low + 0.4, SHADE); }
  // Wings that hold back the bank on both sides of the street.
  for (const [c, dx] of [[ring[0], -1], [ring[3], -1], [ring[1], 1], [ring[2], 1]] as const) { const e: [number, number] = [c[0] + dx * 8, c[1] + (c === ring[0] || c === ring[1] ? -2 : 2)], g = land(...c) - 1.5; for (const [p, q] of [[c, e], [e, c]] as const) wall2(m, p, q, g, y + 0.2, SHADE); }
}
const wall2 = (m: Mesher, a: readonly [number, number], b: readonly [number, number], y0: number, y1: number, c: RGB): void => m.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], c);
