import { PLAIN, face } from '../../jernbanetorget/kit';
import { Model } from '../stortorvet/kit';
import { FAR, GATES, SINK, spots, type Spot } from './cutting';

const CAST = '#a19f98', COPING = '#b9b6ae', SLAT = '#d9d4c6', BLACK = '#1d1f21', ASPHALT = '#6d6d6c', GRASS = '#6f7f4b';
type Line = { p: [number, number]; y0: number; y1: number }[];

/** The walls and the ramp behind one platform at Eiksmarka: k is 0 for the trains to Østerås, with walls as in a photograph, and 1 for those to the city, whose walls are taken to be alike. */
export function cutting(k: number): Model {
  const m = new Model(), l = spots(k), [g0, g1] = GATES[k], low = l.filter((s) => s.q <= g0), up = l.filter((s) => s.q >= g0), past = l.filter((s) => s.q >= g1);
  const line = (of: Spot[], d: (s: Spot) => number, y0: (s: Spot) => number, y1: (s: Spot) => number): Line => of.map((s) => ({ p: s.at(d(s)), y0: y0(s), y1: y1(s) }));
  // Where the land beside the second one is a bank and no wall, the wall across goes on out to where the bank is as high.
  // The high wall along the platform, across to the back of the ramp, and on along that; the lower one before the ramp.
  if (low.length > 1) { const high = line(low, (s) => s.back + 0.03, (s) => s.floor - 1.5, (s) => s.land + 0.12); wall(high, 0.3); slats(high, (i) => low[i].floor, 1.9); fence(high); }
  const corner = up[0], across: Line = [corner.back + 0.03, k ? 11.2 : corner.outer + 0.25].map((d) => ({ p: corner.at(d), y0: corner.floor - 1.5, y1: corner.land + 0.12 }));
  wall(across, 0.3); fence(across);
  const outer = line(up, (s) => s.outer, (s) => s.floor - 1.5, (s) => Math.max(s.land, s.ramp) + 0.12); wall(outer, 0.3); fence(outer);
  const front = line(past, (s) => s.back + 0.03, (s) => s.floor - 1.5, (s) => s.ramp + 1.1); wall(front, 0.24); slats(front, (i) => past[i].floor, 1.75);
  // The ramp, the land above, and a lamp's breadth of grass before the map's own.
  strip(up.filter((s) => s.q <= g1), (s) => s.back - 0.05, (s) => s.outer, (s) => s.ramp, (s) => s.ramp, ASPHALT); strip(past, (s) => s.back + 0.1, (s) => s.outer, (s) => s.ramp, (s) => s.ramp, ASPHALT);
  strip(low, (s) => s.back + 0.2, () => FAR - 1.6, (s) => s.land, (s) => s.land + (s.far - s.land) * 0.7, ASPHALT); strip(low, () => FAR - 1.6, () => FAR + 1.5, (s) => s.land + (s.far - s.land) * 0.7, (s) => s.far - SINK, GRASS);
  strip(up, (s) => s.outer + 0.2, () => FAR - 1.6, (s) => s.land, (s) => s.land + (s.far - s.land) * 0.7, ASPHALT); strip(up, () => FAR - 1.6, () => FAR + 1.5, (s) => s.land + (s.far - s.land) * 0.7, (s) => s.far - SINK, GRASS);
  return m;

  /** Both sides and the coping of a wall along a line, `thick` out from it, and what one walks into. */
  function wall(w: Line, thick: number): void {
    for (let i = 1; i < w.length; i++) {
      const a = w[i - 1], b = w[i], f = face(b.p, a.p), t = -thick, p = (x: number, y: number, o: number): ReturnType<Model['at']> => m.at(f, x, y, o);
      for (const o of [0, t]) m.quad('stone', p(0, b.y0, o), p(f.len, a.y0, o), p(f.len, a.y1, o), p(0, b.y1, o), CAST, [0, b.y0 / 4, f.len / 4, b.y1 / 4], o ? 0.9 : 1);
      const e = Math.sign(thick) * 0.03; m.quad('top', p(0, b.y1 + 0.05, e), p(f.len, a.y1 + 0.05, e), p(f.len, a.y1 + 0.05, t - e), p(0, b.y1 + 0.05, t - e), COPING, PLAIN);
      for (const o of [e, t - e]) m.quad('stone', p(0, b.y1 - 0.06, o), p(f.len, a.y1 - 0.06, o), p(f.len, a.y1 + 0.05, o), p(0, b.y1 + 0.05, o), COPING, PLAIN, 0.95);
      const c = [p(0, 0, 0), p(f.len, 0, 0), p(f.len, 0, t), p(0, 0, t)].map(([u, , v]): [number, number] => [u, v]); m.prism(c, Math.min(a.y0, b.y0), Math.max(a.y1, b.y1));
    }
    for (const [s, q] of [[w[0], w[1]], [w[w.length - 1], w[w.length - 2]]]) { const f = face(s.p, q.p), o = s === w[0] ? thick : -thick; m.quad('stone', m.at(f, 0, s.y0, 0), m.at(f, 0, s.y0, o), m.at(f, 0, s.y1, o), m.at(f, 0, s.y1, 0), CAST, PLAIN, 0.92); }
  }
  /** Upright slats of pale wood on the platform's side, in groups, no two beside each other alike. */
  function slats(w: Line, floor: (i: number) => number, tall: number): void {
    let n = 0;
    for (let i = 1; i < w.length; i++) {
      const a = w[i - 1], b = w[i], f = face(b.p, a.p);
      for (let x = 0.3; x < f.len - 0.2; x += 0.46, n++) {
        if (n % 9 > 6) continue;
        const t = x / f.len, base = floor(i) + (floor(i - 1) - floor(i)) * t, y0 = base + 0.32 + ((n * 5) % 3) * 0.1, y1 = Math.min(base + tall - ((n * 7) % 4) * 0.13, b.y1 + (a.y1 - b.y1) * t - 0.2); if (y1 - y0 < 0.4) continue;
        m.quad('stone', m.at(f, x, y0, 0.05), m.at(f, x + 0.13, y0, 0.05), m.at(f, x + 0.13, y1, 0.05), m.at(f, x, y1, 0.05), SLAT, PLAIN);
        for (const s of [x, x + 0.13]) m.quad('stone', m.at(f, s, y0, 0), m.at(f, s, y0, 0.05), m.at(f, s, y1, 0.05), m.at(f, s, y1, 0), SLAT, PLAIN, 0.75);
      }
    }
  }
  /** The black fence on top of the high walls. */
  function fence(w: Line): void {
    for (let i = 1; i < w.length; i++) {
      const a = w[i - 1], b = w[i], f = face(b.p, a.p), n = Math.max(2, Math.round(f.len / 0.3)), y = (x: number): number => b.y1 + ((a.y1 - b.y1) * x) / f.len;
      for (let j = 0; j < n; j++) { const x0 = ((j + 0.12) * f.len) / n, x1 = ((j + 0.88) * f.len) / n; m.quad('stone', m.at(f, x0, y(x0) + 0.08, -0.15), m.at(f, x1, y(x1) + 0.08, -0.15), m.at(f, x1, y(x1) + 1.05, -0.15), m.at(f, x0, y(x0) + 1.05, -0.15), BLACK, PLAIN); }
      for (const h of [0.2, 1]) m.tube([{ p: m.at(f, 0, b.y1 + h, -0.18), r: 0.025 }, { p: m.at(f, f.len, a.y1 + h, -0.18), r: 0.025 }], BLACK, 4);
    }
  }
  function strip(of: Spot[], d0: (s: Spot) => number, d1: (s: Spot) => number, y0: (s: Spot) => number, y1: (s: Spot) => number, css: string): void {
    const at = (s: Spot, d: number, y: number): [number, number, number] => { const [u, v] = s.at(d); return [u, y, v]; };
    for (let i = 1; i < of.length; i++) { const a = of[i - 1], b = of[i]; m.quad('top', at(b, d0(b), y0(b)), at(a, d0(a), y0(a)), at(a, d1(a), y1(a)), at(b, d1(b), y1(b)), css, PLAIN, 0.97 + (i % 3) * 0.02); }
  }
}
