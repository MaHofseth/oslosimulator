/**
 * Car roads lie smooth along and level across (tools/roadbed.mjs, and src/world/street/bed.ts in the game). Kartverket's finer heights near
 * the lines catch kerbs, ditches and walls, and roads laid on them as they were went up and down and leaned. Measured on the land as the game
 * has it, every 2 m along each road cars drive on (but on bridges): how much the grade changes over 10 m either way, and how far one edge lies
 * above the other.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { deckHeight, streetHeight } from '../src/world/decks';
import { SITES, land } from '../src/world/land';
import { pave } from '../src/world/street/bed';
import { driven } from '../src/world/street/roads';
import { Terrain } from '../src/world/terrain';
// @ts-expect-error the tools are plain JavaScript
import { KEEP, profiles } from '../tools/roadbed.mjs';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));

/** Along the lines, where the finer land lies: x0, z0, x1, z1. */
const PLACES = {
  'Røabanen, Majorstuen to Hovseter': [-4450, -3300, -1300, -1600],
  'Jar': [-6150, -1150, -5600, -650],
  'Frøen': [-1250, -2000, -850, -1600],
  'Risløkka': [5050, -1750, 5500, -1350],
  'Linderud': [5900, -2700, 6350, -2250],
  'Ammerud': [7850, -4700, 8350, -4250],
  'Hoff': [-3100, -900, -2700, -500],
  'Ullern': [-4050, -900, -3600, -450],
  'Røa': [-5100, -3500, -4500, -2900],
  'Ekeberg': [1900, 1500, 3200, 3600],
  'Holmenkollbanen, Frøen to Frognerseteren': [-4500, -7100, -900, -1700],
  'Vinderen': [-1600, -2900, -1000, -2400],
  'Holmenkollen': [-4000, -5000, -3300, -4400],
  'Voksenlia': [-4400, -5700, -3800, -5100],
} as const;

type Sample = { x: number; z: number; bend: number; fall: number };

async function survey(): Promise<Sample[]> {
  const real = globalThis.fetch;
  globalThis.fetch = (async (url: string) => ({ ok: true, json: async () => JSON.parse(readFileSync(`public/${url}`, 'utf8')) })) as unknown as typeof fetch;
  const terrain = new Terrain(net, '');
  try { for (const k of net.chunks) await terrain.load(k); } finally { globalThis.fetch = real; }
  pave(net, (k) => terrain.cells.get(k)?.data?.roads); // the roads at their own heights, as the game lays them
  const size = net.chunkSize, out: Sample[] = [];
  const h = (x: number, z: number): number | undefined => { const d = terrain.drawn(x, z); return d === undefined ? undefined : land(x, z, d); };
  for (const k of net.chunks) {
    const [ci, cj] = k.split('_').map(Number);
    for (const r of terrain.cells.get(k)?.data?.roads ?? []) {
      if (!driven(r)) continue;
      const pts: number[][] = [];
      for (let i = 2; i < r.p.length; i += 2) { const l = Math.hypot(r.p[i] - r.p[i - 2], r.p[i + 1] - r.p[i - 1]), n = Math.max(1, Math.ceil(l / 2)); for (let t = i === 2 ? 0 : 1; t <= n; t++) pts.push([r.p[i - 2] + ((r.p[i] - r.p[i - 2]) * t) / n, r.p[i - 1] + ((r.p[i + 1] - r.p[i - 1]) * t) / n]); }
      const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      // On a bridge that goes its way, however far below it the ground lies (Grefsenveien over the railway at Storo): cars run on that (streetHeight).
      const on = (x: number, z: number, i: number): boolean => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; return streetHeight(x, z, b[0] - a[0], b[1] - a[1]) !== undefined; };
      const y = pts.map(([x, z]) => h(x, z)), deck = pts.map(([x, z], i) => y[i] !== undefined && (deckHeight(x, z, y[i]!) !== undefined || on(x, z, i))), half = Math.min(r.w / 2, 4);
      for (let i = 0; i < pts.length; i++) {
        const [x, z] = pts[i];
        if (Math.floor(x / size) !== ci || Math.floor(z / size) !== cj || deck[i] || y[i] === undefined) continue; // each piece once, in its own chunk
        let a = i, b = i; while (a > 0 && s[i] - s[a] < 10) a--; while (b < pts.length - 1 && s[b] - s[i] < 10) b++;
        const whole = s[i] - s[a] >= 9 && s[b] - s[i] >= 9 && !deck.slice(a, b + 1).some(Boolean) && y[a] !== undefined && y[b] !== undefined;
        const bend = whole ? Math.abs((y[b]! - y[i]!) / (s[b] - s[i]) - (y[i]! - y[a]!) / (s[i] - s[a])) : 0;
        const j = Math.min(pts.length - 1, i + 1), q = Math.max(0, i - 1), dx = pts[j][0] - pts[q][0], dz = pts[j][1] - pts[q][1], l = Math.hypot(dx, dz) || 1;
        const left = h(x + (dz / l) * half, z - (dx / l) * half), right = h(x - (dz / l) * half, z + (dx / l) * half);
        out.push({ x, z, bend, fall: left === undefined || right === undefined ? 0 : (left - right) / (2 * half) });
      }
    }
  }
  return out;
}
const share = (l: Sample[], f: (s: Sample) => boolean): number => l.filter(f).length / l.length;
const pct = (v: number): string => `${(v * 100).toFixed(1)} %`;

describe('car roads', async () => {
  const all = await survey();

  it('are smooth along and level across all over the map', () => {
    expect(all.length).toBeGreaterThan(250000);
    // The grade changes by more than 6 % within 10 m in few places (3.7 % before), and by more than 30 % in few (356 before, and as many now:
    // a tenth of them in the places with finer land of their own, the rest on ramps and between tracks and roads closer than the grid parts).
    expect(share(all, (s) => s.bend > 0.06), pct(share(all, (s) => s.bend > 0.06))).toBeLessThanOrEqual(BEND_ALL);
    expect(all.filter((s) => s.bend > 0.3).length).toBeLessThanOrEqual(SHARP_ALL);
    // One edge lies more than 6 % of the width above the other (26.1 % before) or more than 12 % (9.5 % before): on hillsides steeper than
    // the 10 m grid can lay level, and where two roads at different heights lie closer than it can part.
    expect(share(all, (s) => Math.abs(s.fall) > 0.06), pct(share(all, (s) => Math.abs(s.fall) > 0.06))).toBeLessThanOrEqual(FALL_ALL);
    expect(share(all, (s) => Math.abs(s.fall) > 0.12), pct(share(all, (s) => Math.abs(s.fall) > 0.12))).toBeLessThanOrEqual(STEEP_ALL);
  });

  for (const [name, [x0, z0, x1, z1]] of Object.entries(PLACES)) it(`are smooth and level by the lines at ${name}`, () => {
    const here = all.filter((s) => s.x >= x0 && s.x <= x1 && s.z >= z0 && s.z <= z1), [bend, fall] = LIMITS[name as keyof typeof PLACES];
    expect(here.length).toBeGreaterThan(300);
    expect(share(here, (s) => s.bend > 0.06), `grade changing by over 6 % in 10 m: ${pct(share(here, (s) => s.bend > 0.06))}`).toBeLessThanOrEqual(bend);
    expect(share(here, (s) => Math.abs(s.fall) > 0.06), `leaning by over 6 %: ${pct(share(here, (s) => Math.abs(s.fall) > 0.06))}`).toBeLessThanOrEqual(fall);
  });

  // A tunnel was once held covered by heaping land over it, and the streets there went up and down by metres (Vækerøveien at Røa, and between Volvat and Makrellbekken).
  it('neither dip nor bulge over the metro\'s tunnels, or beside them', () => {
    const S = 50, cells = new Map<string, number[]>(), key = (x: number, z: number, a = 0, b = 0): string => `${Math.floor(x / S) + a},${Math.floor(z / S) + b}`;
    for (const e of net.edges) if (e.third && e.tunnel) for (let k = 0; k < e.y.length; k++) { const c = key(e.p[2 * k], e.p[2 * k + 1]); if (!cells.has(c)) cells.set(c, []); cells.get(c)!.push(e.p[2 * k], e.p[2 * k + 1]); }
    const by = (x: number, z: number): boolean => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = cells.get(key(x, z, a, b)); if (l) for (let i = 0; i < l.length; i += 2) if (Math.hypot(l[i] - x, l[i + 1] - z) < 40) return true; } return false; };
    const near = all.filter((s) => by(s.x, s.z));
    expect(near.length).toBeGreaterThan(8000);
    const found: string[] = []; for (const s of near) if (s.bend > BY_TUNNEL) found.push(`${s.x.toFixed(0)}, ${s.z.toFixed(0)}: ${(s.bend * 100).toFixed(0)} %`);
    expect(found).toEqual([]);
  });
});

/** How much the grade of a street by a tunnel may change in 10 m. */
const BY_TUNNEL = 0.15;

/**
 * The most that may be: shares of the samples, and a count. Before the roads were laid at their own heights in the game (street/bed.ts), when
 * the 10 m grid alone was fitted to them: 4.5 % and 579, 26.1 % and 10.5 %. Most of what is left is where roads meet on a slope and the one
 * bends to meet the other, on ramps beside the road they leave (at Ammerud, Ekebergveien and Trondheimsveien), in the places with land of their
 * own, and where land made by hand (Majorstuen, Gaustad) keeps its own heights.
 */
const BEND_ALL = 0.008, SHARP_ALL = 120, FALL_ALL = 0.006, STEEP_ALL = 0.0025;
/**
 * By the lines: shares bending and leaning. Before the roads were laid smooth they were, in this order: Røabanen 8.3 % and 28.9 %, Jar 9.1
 * and 37.6, Frøen 6.8 and 27.0, Risløkka 1.9 and 0.8, Linderud 3.7 and 59.7, Ammerud 12.0 and 62.9, Hoff 0.7 and 7.0, Ullern 4.9 and 38.9.
 * With the grid fitted to them, and before they were laid at their own heights in the game: Røabanen 5.0 and 15.5, Jar 11.5 and 33.1, Frøen 6.6
 * and 22.0, Risløkka 1.9 and 0.8, Linderud 5.7 and 46.9, Ammerud 11.9 and 64.0, Hoff 0.7 and 7.0, Ullern 3.1 and 31.2, Røa 3.7 and 45.4,
 * Ekeberg 7.0 and 27.8, Holmenkollbanen 10.6 and 34.3, Vinderen 1.3 and 21.1, Holmenkollen 31.5 and 65.3, Voksenlia 29.8 and 79.7. What
 * bends at Jar, Frøen and Ammerud is mostly ramps, and roads meeting others on slopes steeper than 1 in 8; what leans at Voksenlia, where
 * a road comes down at 1 in 8 beside the one it meets (-4045, -5400).
 */
const LIMITS: Record<keyof typeof PLACES, [number, number]> = {
  'Røabanen, Majorstuen to Hovseter': [0.014, 0.005], 'Jar': [0.045, 0.006], 'Frøen': [0.05, 0.03], 'Risløkka': [0.014, 0.005], 'Linderud': [0.005, 0.002],
  'Ammerud': [0.065, 0.011], 'Hoff': [0.003, 0.002], 'Ullern': [0.003, 0.007], 'Røa': [0.003, 0.002], 'Ekeberg': [0.006, 0.004],
  'Holmenkollbanen, Frøen to Frognerseteren': [0.013, 0.006], 'Vinderen': [0.003, 0.002], 'Holmenkollen': [0.024, 0.012], 'Voksenlia': [0.009, 0.015],
};

describe('tools/roadbed.mjs', () => {
  const road = (pts: number[][], w = 7) => ({ id: 1, nodes: pts.map((_, i) => i + 1), marks: pts.map((p, i) => [i + 1, ...p]), pts, w });
  const far = () => ({ d: Infinity, y: 0 });

  it('smooths a road over bumpy land, keeping its real grade', () => {
    // 200 m climbing at 8 %, with a kerb or a car every 10 m half a metre high.
    const pts = Array.from({ length: 21 }, (_, i) => [i * 10, 0]), land = (x: number) => 50 + 0.08 * x + (Math.round(x) % 10 === 0 ? 0.5 : 0);
    const [p] = profiles([road(pts)], (x: number) => land(x), far);
    for (let i = 15; i < p.length - 15; i++) { // away from its ends, where there is land on one side only
      const g1 = (p[i].y - p[i - 5].y) / (p[i].s - p[i - 5].s), g2 = (p[i + 5].y - p[i].y) / (p[i + 5].s - p[i].s);
      expect(Math.abs(g2 - g1)).toBeLessThan(0.02);
      expect(Math.abs(g1 - 0.08)).toBeLessThan(0.01);
    }
  });

  it('runs straight on over the hole of an underpass, and under a bridge whose banks the survey has, but keeps a real hollow', () => {
    // 200 m climbing at 3 %; from 90 to 110 m the land is 4 m lower, or higher, with sides 8 m long. Then a real hollow, 5 % down and up.
    const pts = Array.from({ length: 26 }, (_, i) => [i * 8, 0]), side = (x: number) => Math.max(0, Math.min(1, Math.min(x - 82, 118 - x) / 8));
    for (const by of [-4, 4]) { const [p] = profiles([road(pts)], (x: number) => 50 + 0.03 * x + by * side(x), far, () => false, () => true); for (const q of p) expect(Math.abs(q.y - 50 - 0.03 * q.x)).toBeLessThan(0.05); }
    const [real] = profiles([road(pts)], (x: number) => 50 + 0.05 * Math.abs(x - 100), far, () => false, () => true);
    expect(Math.min(...real.map((q: { y: number }) => q.y))).toBeLessThan(50.5);
    const [bridge] = profiles([{ ...road(pts), bridge: true }], (x: number) => 50 - 4 * side(x), far, () => false, () => true);
    expect(Math.min(...bridge.map((q: { y: number }) => q.y))).toBeLessThan(47.5);
  });

  it('lets roads that meet meet at one height, and lies on the rails where it crosses them', () => {
    const a = road([[0, 0], [50, 0], [100, 0]]), b = { ...road([[50, 0], [50, 60]]), id: 2, nodes: [2, 9], marks: [[2, 50, 0], [9, 50, 60]] };
    const [pa, pb] = profiles([a, b], (x: number, z: number) => 20 + 0.1 * z + (x > 40 && x < 60 && z < 5 ? 1 : 0), far);
    type Q = { x: number; z: number; y: number };
    const at = (p: Q[], x: number, z: number): Q => p.reduce((q: Q, v: Q) => (Math.hypot(v.x - x, v.z - z) < Math.hypot(q.x - x, q.z - z) ? v : q));
    expect(Math.abs(at(pa, 50, 0).y - at(pb, 50, 0).y)).toBeLessThan(0.05);
    const [c] = profiles([road([[0, 0], [100, 0]])], () => 30, (x: number) => ({ d: Math.abs(x - 50), y: 31 }));
    expect(at(c, 50, 0).y).toBeCloseTo(31, 2);
  });

  it('leaves the land as it is where things made by hand stand on it', () => {
    const kept = ([a, b, c, d]: readonly number[]) => KEEP.some(([x0, z0, x1, z1]: number[]) => x0 <= a && z0 <= b && x1 >= c && z1 >= d);
    // The bridges at Gaustad, whose decks are made for it (BOX in src/world/areas/gaustad/plan.ts), and every place with finer land of its own.
    expect(kept([-660, -3082, -520, -2988])).toBe(true);
    for (const site of SITES) expect(kept(site.box), `a site at ${site.box.join(', ')}: add it to KEEP in tools/roadbed.mjs`).toBe(true);
  });
});
