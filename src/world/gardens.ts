import { Mesher, rgb, type Part, type RGB, type Vec } from './mesh';

/** What stands round a place, asked of the map as it is now: streets may get another width, and the hedges then move. */
export interface Round { height(x: number, z: number): number; /** Street or sidewalk. */ street(x: number, z: number): boolean; house(x: number, z: number): boolean; rails(x: number, z: number): number; platform(x: number, z: number): number }

const GREEN = ['#4d6a35', '#56733c', '#45602f', '#5f7a41', '#4a6638'], PLAIN = 3, ROOF = 4, STEP = 2.5, HALF = 0.45, MOVE = 4;
const hash = (a: number, b: number): number => { const v = Math.sin(a * 41.7 + b * 93.1) * 43758.5453; return v - Math.floor(v); };

/** The places along a hedge, moved away from the tracks until they are clear of street, sidewalk and platform. There is an opening where that takes too far, as at a side street. */
export function placed(p: readonly number[], at: Round): ([number, number] | undefined)[] {
  const out: ([number, number] | undefined)[] = [];
  for (let i = 2; i < p.length; i += 2) {
    const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], l = Math.hypot(dx, dz), n = Math.max(1, Math.round(l / STEP)); if (l < 0.1) continue;
    const s = at.rails(p[i] - (dz / l) * 2, p[i + 1] + (dx / l) * 2) > at.rails(p[i] + (dz / l) * 2, p[i + 1] - (dx / l) * 2) ? 1 : -1, ox = (-dz / l) * s, oz = (dx / l) * s;
    for (let k = i > 2 ? 1 : 0; k <= n; k++) {
      const x = p[i - 2] + (dx * k) / n, z = p[i - 1] + (dz * k) / n; let spot: [number, number] | undefined;
      for (let o = 0; o <= MOVE && !spot; o += 0.5) {
        const u = x + ox * o, v = z + oz * o;
        if (![0, -HALF - 0.15].some((b) => at.street(u + ox * b, v + oz * b)) && !at.house(u, v) && at.rails(u, v) > 2.4 && at.platform(u, v) > 0.9) spot = [u, v];
      }
      out.push(spot);
    }
  }
  return out;
}

/** What a fence looks like by default: a wall, pickets with gaps between them, boards. */
const EDGE = { 1: '#96918a', 2: '#e9e7e1', 3: '#6b4a39' } as const;
/** The hedges of one chunk: as walls of leaves, a little uneven, which nobody gets through. Walls and fences (`k`) are straight. Only what lies within the chunk, as its neighbour draws the rest. */
export function hedges(list: readonly { p: number[]; h: number; k?: 1 | 2 | 3; c?: string }[], x0: number, z0: number, size: number, at: Round): Part | undefined {
  const out = new Mesher(x0, z0, true), own = (x: number, z: number): boolean => x >= x0 && z >= z0 && x < x0 + size && z < z0 + size;
  for (const { p, h, k, c: css } of list) {
    const spots = placed(p, at);
    // A bush or two left over between openings would look like a block somebody forgot there.
    if (!k) for (let i = 0, from = 0; i <= spots.length; i++) if (!spots[i]) { if (i - from < Math.min(4, spots.length)) spots.fill(undefined, from, i); from = i + 1; }
    const tone = css ?? (k ? EDGE[k] : GREEN[Math.floor(hash(p[0], p[1]) * GREEN.length)]), thick = k ? (k === 1 ? 0.17 : 0.035) : HALF, rough = k ? 0 : 1, sides = k ? PLAIN : ROOF; // leaves hold the snow on their sides too, as trees do
    const cut = (i: number): { l: Vec; r: Vec; tl: Vec; tr: Vec } | undefined => {
      const a = spots[i]; if (!a) return undefined;
      const b = spots[i + 1] ?? a, c = spots[i - 1] ?? a, ux = b[0] - c[0], uz = b[1] - c[1], l = Math.hypot(ux, uz) || 1, nx = -uz / l, nz = ux / l, w = thick + hash(a[0], a[1]) * 0.18 * rough, y = at.height(a[0], a[1]), t = y + h + (hash(a[1], a[0]) - 0.5) * 0.22 * rough;
      const off = (o: number, up: number): Vec => [a[0] + nx * o, up, a[1] + nz * o];
      return { l: off(-w, y - 0.5), r: off(w, y - 0.5), tl: off(k ? -w : -w * 0.72, t), tr: off(k ? w : w * 0.72, t) };
    };
    for (let i = 1; i < spots.length; i++) {
      const a = cut(i - 1), b = cut(i), m = spots[i]; if (!m || !own(m[0], m[1]) || !b) continue;
      const c = rgb(tone, k ? 1 : 1.12 + hash(m[0] * 3, m[1]) * 0.3), top = rgb(tone, k === 1 ? 1.1 : k ? 1 : 1.4);
      if (!a) continue;
      if (k === 2) { pickets(out, a, b, h, c); continue; }
      out.quad(a.l, b.l, b.tl, a.tl, c, sides); out.quad(b.r, a.r, a.tr, b.tr, c, sides); out.quad(a.tl, b.tl, b.tr, a.tr, top, ROOF);
      if (!spots[i - 2]) out.quad(a.r, a.l, a.tl, a.tr, c, sides);
      if (!spots[i + 1]) out.quad(b.l, b.r, b.tr, b.tl, c, sides);
    }
  }
  return out.part();
}

type Cut = { l: Vec; r: Vec; tl: Vec; tr: Vec };
/** Two rails with upright boards before them, seen from both sides. */
function pickets(out: Mesher, a: Cut, b: Cut, h: number, c: RGB): void {
  const at = (t: number, right: boolean, up: number): Vec => { const p = right ? a.r : a.l, q = right ? b.r : b.l; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + 0.5 + up, p[2] + (q[2] - p[2]) * t]; };
  const strip = (t0: number, t1: number, y0: number, y1: number): void => { for (const s of [true, false]) { const [p, q] = s ? [t1, t0] : [t0, t1]; out.quad(at(p, s, y0), at(q, s, y0), at(q, s, y1), at(p, s, y1), c, PLAIN); } };
  strip(0, 1, h * 0.22, h * 0.3); strip(0, 1, h * 0.74, h * 0.82);
  const n = Math.max(2, Math.round(Math.hypot(b.l[0] - a.l[0], b.l[2] - a.l[2]) / 0.28)); for (let i = 0; i < n; i++) strip((i + 0.2) / n, (i + 0.62) / n, 0, h);
}
