import type { Cut } from './cut';

type P = [x: number, z: number, y: number];
/** The rails of a track on the land: its points, each with the height of the rails. */
export type Rails = readonly { readonly x: number; readonly z: number; readonly y: number }[];
type Box = readonly [x0: number, z0: number, x1: number, z1: number];
const STEP = 5, EDGE = 10, REACH = STEP * Math.SQRT2;
/** To each side of the middle of a track: its rails, and just past the ends of its sleepers; and how far the land lies under the rails at least. */
const BESIDE = [-1.6, -0.72, 0.72, 1.6], UNDER = 0.02;
/** Metres of a cutting by its ends that the land past them must keep clear of too. */
const SEAM = 2.5;
/** So high the land stands a metre past the end of a cutting where the track goes on into a tunnel there. */
const HILL = 2.5;
/** How finely the land is known and drawn there, in metres. */
export const FINE_STEP = STEP;

/**
 * A place with land finer than the map's 10 m grid, and cuttings in it: heights every 5 m from a survey, and the ground as triangles that end
 * exactly at the walls of the cuttings, with the floors between them. No graphics: the worker that makes the ground uses it too.
 */
export class Site {
  readonly box: Box;
  /** What lies between the walls, for painting: ballast, asphalt or a path, as outlines of x, z pairs. */
  readonly beds: readonly { color: 'ballast' | 'road' | 'foot'; p: number[] }[];
  private readonly grid: Float32Array; private readonly nx: number; private readonly nz: number;
  /** Every open cutting as a row of shapes without dents, each between two cross-sections. */
  private readonly quads: readonly { ring: [number, number][]; box: number[]; y: (x: number, z: number) => number }[];

  /** `survey` has one row per line of z, `nx` heights in each, in centimetres above 100 m. It starts at (x0, z0), multiples of 10. */
  constructor(x0: number, z0: number, nx: number, survey: string, readonly cuts: readonly Cut[], /** More to be painted on the ground: ballast for tracks beside each other, or asphalt round them. */ yards: Site['beds'] = []) {
    this.grid = Float32Array.from(survey.trim().split(/\s+/), (v) => 100 + Number(v) / 100); this.nx = nx; this.nz = this.grid.length / nx;
    this.box = [x0, z0, x0 + (nx - 1) * STEP, z0 + (this.nz - 1) * STEP];
    // At an open end the land goes on from the floor. What was surveyed just inside, the bank before it was dug away say, would bend the triangles that reach out of it.
    for (const cut of cuts) { const { plan, deck, parts } = cut; if (plan.meets) for (let k = 0; k < this.grid.length; k++) {
      const f = deck.find(x0 + (k % nx) * STEP, z0 + Math.floor(k / nx) * STEP); if (!f) continue;
      if ((parts[0].open && f.s < REACH) || (parts[parts.length - 1].open && f.s > deck.length - REACH)) this.grid[k] = f.y + cut.lean(f.s, f.side);
    } }
    const open = cuts.flatMap((cut) => cut.parts.filter((p) => p.open).map(({ stations }) => ({ cut, l: stations })));
    this.beds = [...yards, ...open.filter(({ cut }) => cut.plan.kind !== 'plain').map(({ cut, l }) => ({
      color: ({ tram: 'ballast', rail: 'ballast', road: 'road', path: 'foot', plain: 'foot' } as const)[cut.plan.kind],
      p: [...l.map((q) => [q.x + q.dz * q.l, q.z - q.dx * q.l]), ...[...l].reverse().map((q) => [q.x - q.dz * q.r, q.z + q.dx * q.r])].flat(),
    }))];
    this.quads = open.flatMap(({ cut, l }) => l.slice(1).map((b, i) => {
      const a = l[i], at = (q: typeof a, o: number): [number, number] => [q.x - q.dz * o, q.z + q.dx * o], ring = [at(a, -a.l), at(a, a.r), at(b, b.r), at(b, -b.l)];
      const ux = b.x - a.x, uz = b.z - a.z, d = ux * ux + uz * uz, xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
      return { ring, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], y: (x: number, z: number): number => { const t = Math.max(0, Math.min(1, ((x - a.x) * ux + (z - a.z) * uz) / d)); return a.y + (b.y - a.y) * t + (cut.plan.lean ? cut.lean(a.s + (b.s - a.s) * t, ((z - a.z) * ux - (x - a.x) * uz) / Math.sqrt(d)) : 0); } };
    }));
  }

  /**
   * Digs the land away where its triangles lie over the rails of `tracks`: a slope that the 5 m grid lays right across them, beside a wall
   * or past the end of a cutting. Between a cutting's walls its floor is what counts.
   */
  protected uncover(tracks: readonly Rails[]): void {
    // Behind a tunnel's mouth the land is to stand over the track.
    const mouths = new Map<Cut, [boolean, boolean]>(), hill = (cut: Cut, s: number, way: number): boolean => { const q = cut.deck.at(s), y = this.surface(q.x + q.dx * way, q.z + q.dz * way, q.y); return y > q.y + HILL; };
    const mouth = (cut: Cut, s: number): boolean => { let m = mouths.get(cut); if (!m) mouths.set(cut, m = [hill(cut, 0, -1), hill(cut, cut.deck.length, 1)]); return m[s < cut.deck.length / 2 ? 0 : 1]; };
    const { grid, nx, nz, box } = this, spots: { k: readonly number[]; w: readonly number[]; y: number }[] = [];
    for (const t of tracks) t.forEach((p, n) => {
      const a = t[Math.max(0, n - 1)], b = t[Math.min(t.length - 1, n + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      for (const o of BESIDE) {
        const x = p.x - ((b.z - a.z) / l) * o, z = p.z + ((b.x - a.x) / l) * o, fx = (x - box[0]) / STEP, fz = (z - box[1]) / STEP, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * nx + i;
        if (i < 0 || j < 0 || i > nx - 2 || j > nz - 2) continue;
        const f = this.floor(x, z); if (f && ((f.s > SEAM && f.s < f.cut.deck.length - SEAM) || mouth(f.cut, f.s))) continue;
        spots.push(u + v < 1 ? { k: [k, k + 1, k + nx], w: [1 - u - v, u, v], y: p.y - UNDER } : { k: [k + nx + 1, k + nx, k + 1], w: [u + v - 1, 1 - u, 1 - v], y: p.y - UNDER });
      }
    });
    for (let round = 0, moved = true; moved && round < 60; round++) {
      moved = false;
      for (const { k, w, y } of spots) {
        const over = grid[k[0]] * w[0] + grid[k[1]] * w[1] + grid[k[2]] * w[2] - y; if (over < 0.005) continue;
        const f = over / (w[0] ** 2 + w[1] ** 2 + w[2] ** 2); moved = true; k.forEach((c, n) => { grid[c] -= f * w[n]; });
      }
    }
  }

  has(x: number, z: number): boolean { const b = this.box; return x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3]; }

  /** The land as if nothing were dug into it. `coarse` is the map's height there, which it meets at the edges. */
  surface(x: number, z: number, coarse: number): number {
    const { box, grid, nx, nz } = this, fx = Math.max(0, Math.min(nx - 1.001, (x - box[0]) / STEP)), fz = Math.max(0, Math.min(nz - 1.001, (z - box[1]) / STEP)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * nx + i;
    const h = (grid[k] * (1 - u) + grid[k + 1] * u) * (1 - v) + (grid[k + nx] * (1 - u) + grid[k + nx + 1] * u) * v, w = Math.max(0, Math.min(EDGE, x - box[0], box[2] - x, z - box[1], box[3] - z)) / EDGE;
    return coarse + (h - coarse) * w;
  }
  /** The cutting a place is in, and its floor. `covered` asks for the tunnels, else for what is open to the sky. */
  floor(x: number, z: number, covered = false): { cut: Cut; y: number; s: number; side: number } | undefined {
    if (!this.has(x, z)) return undefined;
    for (const cut of this.cuts) {
      const f = cut.deck.find(x, z);
      if (f && cut.covers(f.s) === covered && (!covered || Math.abs(f.side) <= cut.plan.inner)) return { cut, y: f.y + cut.lean(f.s, f.side), s: f.s, side: f.side };
    }
    return undefined;
  }

  /**
   * Calls `put` with every shape (turned to face up) of a square of ground, its corner points in world metres; `floor` says it lies in a cutting.
   * `under(x, z, y)` is the height to draw a corner at where another place has the land.
   */
  fine(x0: number, z0: number, span: number, coarse: (x: number, z: number) => number, put: (p: P[], floor: boolean) => void, under = (_x: number, _z: number, y: number): number => y): void {
    const { box } = this, from = [Math.max(x0, box[0]), Math.max(z0, box[1])], to = [Math.min(x0 + span, box[2]), Math.min(z0 + span, box[3])];
    for (let z = from[1]; z < to[1]; z += STEP) for (let x = from[0]; x < to[0]; x += STEP) {
      const at = (a: number, b: number): P => [a, b, under(a, b, this.surface(a, b, coarse(a, b)))], A = at(x, z), B = at(x + STEP, z), C = at(x, z + STEP), D = at(x + STEP, z + STEP);
      const near = this.quads.filter(({ box }) => box[0] < x + STEP && box[2] > x && box[1] < z + STEP && box[3] > z);
      for (const t of [[A, C, B], [B, C, D]]) {
        let rest: P[][] = [t];
        for (const q of near) {
          const next: P[][] = [];
          for (let p of rest) {
            // What is outside any of its four sides stays; what is left lies inside it.
            for (let i = 0; i < 4 && p.length; i++) { const [inside, out] = split(p, q.ring[i], q.ring[(i + 1) % 4]); if (out.length > 2 && big(out)) next.push(out); p = inside.length > 2 && big(inside) ? inside : []; }
            if (p.length) put(p.map(([a, b]): P => [a, b, q.y(a, b)]), true);
          }
          rest = next;
        }
        for (const p of rest) put(p, false);
      }
    }
  }
}

/** Cuts a shape along the line from a to b: what lies to its left, and to its right. */
function split(p: P[], a: readonly number[], b: readonly number[]): [P[], P[]] {
  const left: P[] = [], right: P[] = [], side = (q: P): number => (q[1] - a[1]) * (b[0] - a[0]) - (q[0] - a[0]) * (b[1] - a[1]);
  p.forEach((q, i) => {
    const r = p[(i + 1) % p.length], s = side(q), t = side(r);
    if (s <= 1e-7) left.push(q); if (s >= -1e-7) right.push(q);
    if ((s < -1e-7 && t > 1e-7) || (s > 1e-7 && t < -1e-7)) { const u = s / (s - t), m: P = [q[0] + (r[0] - q[0]) * u, q[1] + (r[1] - q[1]) * u, q[2] + (r[2] - q[2]) * u]; left.push(m); right.push(m); }
  });
  return [left, right];
}
const big = (p: P[]): boolean => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; } return Math.abs(a) > 0.002; };
