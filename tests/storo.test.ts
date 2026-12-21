/** Storo: the tunnel of Ring 3, Storo bru, the railway and the station, with room for everybody and no jump from level to level. */
import { driven } from '../src/world/street/roads';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CityGround } from '../src/car/ground';
import { Loose } from '../src/car/loose';
import { Car, IDLE } from '../src/car/physics';
import { WALK, Walker } from '../src/car/walker';
import { Walls } from '../src/car/walls';
import type { ChunkData, NetworkData } from '../src/map';
import { CUTS, MAIN, METRO, RING3, SIDING } from '../src/world/areas/storo/cuts';
import { SITE, clear } from '../src/world/areas/storo/land';
import { BRIDGE, DRAWN, HALL, PLATFORM, STORO, TOP } from '../src/world/areas/storo/plan';
import { RAILS } from '../src/world/areas/storo/rails';
import { DECKS, deckHeight, grounded, out, streetHeight } from '../src/world/decks';
import { bottom, land, roof, support } from '../src/world/land';
import { bilinear } from '../src/world/terrain';
import { Drivers, type Street } from '../src/world/traffic/drivers';

const read = (name: string): unknown => JSON.parse(readFileSync(new URL(`../public/map/${name}.json`, import.meta.url), 'utf8'));
const net = read('network') as NetworkData, size = net.chunkSize, chunks = new Map<string, ChunkData>(), BOX = SITE.box;
const chunk = (x: number, z: number): ChunkData => { const k = `${Math.floor(x / size)}_${Math.floor(z / size)}`; let c = chunks.get(k); if (!c) chunks.set(k, c = read(`chunks/${k}`) as ChunkData); return c; };
const maps = new Map<ChunkData, Float32Array>();
const map = (x: number, z: number): number => { const c = chunk(x, z); let h = maps.get(c); if (!h) maps.set(c, h = Float32Array.from(c.terrain.h, (v) => v / 100)); return bilinear(h, c.terrain.n, size, x - Math.floor(x / size) * size, z - Math.floor(z / size) * size); };
const height = (x: number, z: number): number => land(x, z, map(x, z)), surface = (x: number, z: number): number => SITE.surface(x, z, map(x, z));
const inside = (x: number, z: number, by = 5): boolean => x > BOX[0] + by && x < BOX[2] - by && z > BOX[1] + by && z < BOX[3] - by;
const decks = DECKS.filter((d) => STORO.includes(d.plan)), bridge = decks.find((d) => d.plan === BRIDGE)!, walls = new Walls();
for (const d of decks) d.walls(walls, 'deck', () => Math.min(...d.stations.map((q) => q.y)) - 14);
for (const c of CUTS) c.walls(walls, 'cut', (x, z) => surface(x, z));
/** Places along every tram track here. */
const spots = net.edges.flatMap((e, edge) => e.y.flatMap((y, i) => {
  const x = e.p[i * 2], z = e.p[i * 2 + 1], a = Math.max(0, i - 1) * 2, b = Math.min(e.y.length - 1, i + 1) * 2, dx = e.p[b] - e.p[a], dz = e.p[b + 1] - e.p[a + 1], l = Math.hypot(dx, dz);
  return inside(x, z) && !e.third ? [{ edge, i, x, y, z, dx: dx / l, dz: dz / l, e }] : []; // the metro here is the scenery's (RAILS)
}));

describe('the tram at Storo', () => {
  it('has its rails on the road, also on the bridge, and nothing in its way', () => {
    expect(spots.length).toBeGreaterThan(250);
    for (const p of spots) {
      expect(walls.touch(p.x, p.z, 1.65, p.y + 0.6, p.y + 3.8), `wall at ${p.x}, ${p.z}`).toBeUndefined();
      for (const o of [-1.4, 0, 1.4]) {
        const x = p.x - p.dz * o, z = p.z + p.dx * o, under = deckHeight(x, z, p.y) ?? height(x, z);
        expect(under - p.y, `road at ${x}, ${z}`).toBeLessThan(0.13); expect(under - p.y, `road at ${x}, ${z}`).toBeGreaterThan(-0.35);
        const top = roof(x, z, p.y + 1); if (top !== undefined) expect(top - p.y, `roof at ${x}, ${z}`).toBeGreaterThan(5.4);
      }
    }
  });
  it('has rails without steps, no steeper than elsewhere', () => {
    for (const p of spots) if (p.i) expect(Math.abs(p.y - p.e.y[p.i - 1]) / (p.e.length / (p.e.y.length - 1))).toBeLessThan(0.0705);
    for (const { e } of spots) for (const [node, y] of [[e.a, e.y[0]], [e.b, e.y[e.y.length - 1]]]) expect(Math.abs(net.nodes[node].y - y)).toBeLessThan(0.011);
  });
});

describe('what runs under it', () => {
  it('has room in the tunnels', () => {
    for (const c of CUTS) for (const [a, b] of c.plan.covered) for (let s = a; s <= b; s += 2) for (const o of [-1, 0, 1]) {
      const q = c.deck.at(s), [x, , z] = out(q, o * c.plan.inner); expect(surface(x, z) - q.y, `${c.plan.name} ${s}`).toBeGreaterThan(c.plan.clear + 0.08);
    }
    const [[a, b]] = RING3.plan.covered; expect(b - a).toBeGreaterThan(125); expect(b - a).toBeLessThan(145);
  });
  it('lets Ring 3 pass under the trams, and the trains under the bridge', () => {
    let over = 0;
    for (const p of spots) { const low = bottom(p.x, p.z), f = RING3.deck.find(p.x, p.z); if (f && low !== undefined) { over++; expect(p.y - low).toBeGreaterThan(5.4); } }
    expect(over).toBeGreaterThan(20);
    for (const p of Object.values(RAILS)) for (let i = 1; i < p.length; i++) for (let k = 0; k < 4; k++) {
      const at = (n: 0 | 1 | 2): number => p[i - 1][n] + ((p[i][n] - p[i - 1][n]) * k) / 4, [x, z, y] = [at(0), at(1), at(2)], top = roof(x, z, y + 0.5);
      if (top !== undefined) expect(top - y, `over the rails at ${x}, ${z}`).toBeGreaterThan(x < 2812 || z > -2990 ? 3.95 : 4.4);
      const under = bottom(x, z) ?? height(x, z); expect(under - y, `ground at ${x}, ${z}`).toBeLessThan(-0.02); expect(under - y, `ground at ${x}, ${z}`).toBeGreaterThan(-1.2);
    }
  });
  it('has tracks no steeper than a railway', () => { for (const p of Object.values(RAILS)) for (let i = 1; i < p.length; i++) expect(Math.abs(p[i][2] - p[i - 1][2]) / Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])).toBeLessThan(0.04); });
});

describe('the ground there', () => {
  it('is whole, faces up, and meets the map at its edges', () => {
    let area = 0;
    for (const z0 of [-3500, -3000]) SITE.fine(2500, z0, 500, map, (p) => {
      for (let i = 2; i < p.length; i++) { const [a, b, c] = [p[0], p[i - 1], p[i]], up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]); expect(up).toBeGreaterThan(-1e-6); area += up / 2; }
    });
    const all = (BOX[2] - BOX[0]) * (BOX[3] - BOX[1]); expect(Math.abs(area - all)).toBeLessThan(all * 2e-4);
    for (let x = BOX[0]; x <= BOX[2]; x += 7) for (const z of [BOX[1], BOX[3]]) expect(height(x, z)).toBeCloseTo(map(x, z), 3);
    for (let z = BOX[1]; z <= BOX[3]; z += 7) for (const x of [BOX[0], BOX[2]]) expect(height(x, z)).toBeCloseTo(map(x, z), 3);
  });
  it('meets the bridge at both ends, and leaves nothing sticking up through it', () => {
    for (const [s, way] of [[0, -1], [bridge.length, 1]]) for (const o of [-12, -6, 0, 6, 12]) { const q = bridge.at(s), [x, , z] = out(q, o), h = height(x + q.dx * way * 1.2, z + q.dz * way * 1.2); expect(Math.abs(h - q.y), `at ${s}, ${o}`).toBeLessThan(0.5); }
    for (const d of decks) if (DRAWN.includes(d.plan)) for (const q of d.stations) if (q.s > 2 && q.s < d.length - 2) for (const o of [-q.l, 0, q.r]) { const [x, , z] = out(q, o); expect(q.y - height(x, z), `${d.plan.name} at ${q.s}, ${o}`).toBeGreaterThan(0.02); }
  });
  it('carries every street that starts or ends at Ring 3 without a step', () => {
    for (const r of chunk(2850, -2900).roads.concat(chunk(2850, -3200).roads)) if (r.t === 'r') for (let i = 3; i < r.p.length; i += 2) {
      const [ax, az, bx, bz] = r.p.slice(i - 3, i + 1), l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 2); let was: number | undefined;
      for (let k = 0; k <= n; k++) { const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n; if (!inside(x, z, 0)) { was = undefined; continue; } const y = streetHeight(x, z, (bx - ax) / l, (bz - az) / l) ?? height(x, z); if (was !== undefined) expect(Math.abs(y - was), `street at ${x}, ${z}`).toBeLessThan(0.75); was = y; }
    }
  });
  it('has no trees on the railway', () => { for (const p of Object.values(RAILS)) for (const [x, z] of p) if (z > -2950 && z < -2510) expect(clear(x, z), `${x}, ${z}`).toBe(true); });
});

describe('whoever moves about there', () => {
  const g = new CityGround(net, [], height);
  it('walks from the tram down to the trains and out again', () => {
    const way: [number, number][] = [[2828, -2962.6], [2826.2, -2960.4], [2825, -2958.6], [2818.9, -2957.1], [2817, -2955.1], [2819, -2946.8], [2820, -2932], [2832, -2884]], back: [number, number][] = [[2820, -2932], [2815.6, -2943.6], [2813, -2954.2], [2813.4, -2957.2], [2809, -2976], [2804.2, -2996.4], [2803.6, -2998.4], [2806, -2999], [2811.8, -3000.4], [2811.2, -3004], [2810, -3009]];
    const go = (l: [number, number][], y: number): number => { for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25); for (let k = 1; k <= n; k++) { const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n, h = g.height(x, z, y)!; expect(Math.abs(h - y), `step at ${x.toFixed(1)}, ${z.toFixed(1)} from ${y.toFixed(2)} to ${h.toFixed(2)}`).toBeLessThan(0.35); y = h; } } return y; };
    const start = g.height(...way[0], 119.2)!; expect(start).toBeGreaterThan(118.6);
    const low = go(way, start); expect(low).toBeCloseTo(TOP, 1); expect(go(back, g.height(...back[0], TOP)!)).toBeGreaterThan(118.6);
    expect(support(2811, HALL + 0.1, -2966, height(2811, -2966))).toBeCloseTo(HALL, 1); expect(roof(2811, -2966, HALL + 0.5)! - HALL).toBeGreaterThan(2.1);
    expect(PLATFORM.line[0][2]).toBe(TOP);
  });
  // With the walls of the bridges and cuttings, as car/around.ts puts them up.
  const all = new CityGround(net, [], height); for (const d of DECKS) d.walls(all.walls, 'deck', () => Math.min(...d.stations.map((q) => q.y)) - 14); for (const c of CUTS) c.walls(all.walls, 'cut', (x, z) => surface(x, z));
  /** The van along a line at so many m/s; the hardest bump and the highest jump. */
  const drive = (l: readonly (readonly [number, number])[], y: number, v: number): { bump: number; air: number; end: number; y: number } => {
    const car = new Car(all), [a, b] = l; let bump = 0, air = 0, i = 1; car.onBump = (k) => { bump = Math.max(bump, k); }; car.place(a[0], y, a[1], Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])));
    for (let t = 0; t < 120 && i < l.length; t += 1 / 60) {
      while (i < l.length && Math.hypot(l[i][0] - car.x, l[i][1] - car.z) < 6) i++;
      const to = l[Math.min(i, l.length - 1)], want = Math.atan2(-(to[0] - car.x), -(to[1] - car.z)), off = Math.atan2(Math.sin(want - car.yaw), Math.cos(want - car.yaw));
      car.step(1 / 60, { gas: car.speed < v ? 0.8 : 0, turn: Math.max(-1, Math.min(1, -off * 3)), handbrake: false, boost: false }); if (car.airborne) air = Math.max(air, car.y - (all.height(car.x, car.z, car.y) ?? car.y));
    }
    const to = l[l.length - 1]; return { bump, air, end: Math.hypot(to[0] - car.x, to[1] - car.z), y: car.y };
  };
  it('drives the van through both tubes, down the ramps and over the bridge without a bump', () => {
    const tube = (o: number): [number, number][] => RING3.deck.stations.filter((q) => q.s > 10 && q.s < RING3.deck.length - 10).map((q): [number, number] => { const [x, , z] = out(q, o); return [x, z]; });
    const ramp = (id: number[][]): [number, number][] => id as [number, number][], over = bridge.stations.map((q): [number, number] => { const [x, , z] = out(q, 9); return [x, z]; });
    const ways: [string, [number, number][], number, number][] = [
      ['southwards', tube(4.6), 121, 18], ['northwards', tube(-4.6).reverse(), 112, 18], ['over the bridge', over, 118, 9], ['back over it', bridge.stations.map((q): [number, number] => { const [x, , z] = out(q, -9); return [x, z]; }).reverse(), 118.5, 9],
      ['down to Sinsen', ramp([[2866.9, -2968.2], [2868.9, -2958.5], [2869.6, -2951.8], [2869.4, -2942.5], [2869.2, -2931.6], [2871.2, -2919.6], [2874.7, -2906.1], [2882.9, -2875], [2891.3, -2843.5], [2898, -2820]]), 118.3, 10],
      ['up from Sinsen', ramp([[2924.6, -2820.5], [2918.1, -2848.6], [2909.1, -2881.4], [2902, -2913], [2898.3, -2930.1], [2895.2, -2937.7], [2891.2, -2944.8], [2884.8, -2951], [2878.7, -2959.8], [2875.5, -2970.5], [2873.5, -2981.1]]), 112.5, 8],
      ['up from Nydalen', ramp([[2811.4, -3239.8], [2817.3, -3206.3], [2823, -3167.1], [2827.9, -3129.5], [2835.8, -3078], [2839.9, -3057.6], [2843.5, -3049.1], [2853.5, -3031.6], [2859.3, -3011.3], [2861.9, -2998.5]]), 121, 9],
      ['down to Nydalen', ramp([[2868.3, -3008.2], [2865.6, -3022.1], [2865.8, -3041.9], [2866, -3059.1], [2861.2, -3094.6], [2855.1, -3134.2], [2845.4, -3201.8], [2839.3, -3235.6]]), 118.5, 9],
    ];
    for (const [name, l, y, v] of ways) { const r = drive(l, y, v); expect(r.end, `${name} does not arrive`).toBeLessThan(7); expect(r.bump, `${name} bumps`).toBeLessThan(0.5); expect(r.air, `${name} jumps`).toBeLessThan(0.35); }
  });
  it('lets somebody on foot get from the stop to the platform and to Storogården, but not fall off', () => {
    const go = (l: [number, number][], y: number): Walker => {
      const w = new Walker(all); w.place(l[0][0], y, l[0][1], 0);
      for (let t = 0, i = 1; t < 160 && i < l.length; t += 1 / 60) { if (Math.hypot(l[i][0] - w.x, l[i][1] - w.z) < 0.35) { i++; continue; } w.yaw = Math.atan2(-(l[i][0] - w.x), -(l[i][1] - w.z)); w.step(1 / 60, { ahead: 1, side: 0, run: false }); }
      return w;
    };
    const down = go([[2832, -2964], [2827, -2961.6], [2826.1, -2958.9], [2818.9, -2957.1], [2817, -2955.1], [2819, -2946.8], [2820, -2932]], 119); expect(Math.hypot(down.x - 2820, down.z + 2932)).toBeLessThan(0.5); expect(down.y).toBeCloseTo(TOP, 1);
    const up = go([[2815.6, -2943.6], [2813, -2954.2], [2813.2, -2957.2], [2809, -2976], [2804.2, -2996.4], [2803.8, -2998.4], [2806, -2999], [2811.8, -3000.4], [2811.2, -3004], [2810, -3010]], TOP); expect(Math.hypot(up.x - 2810, up.z + 3010)).toBeLessThan(0.5); expect(up.y).toBeGreaterThan(118.6);
    for (const [from, to] of [[[2838, -2967], [2841, -2955]], [[2830, -2999], [2828, -3010]], [[2853, -2935], [2880, -2925]]] as [number, number][][]) { const y = all.height(...from, 119.2)!, w = go([from, to], y); expect(w.y, `from ${from}`).toBeGreaterThan(y - 2); }
    expect(WALK.r).toBeLessThan(0.5);
  });
  it('carries a derailed tram over the bridge and through both tubes, and neither lets it fall nor lifts it to the other level', () => {
    const ring = RING3.deck, ways = [
      { name: 'over the bridge', at: (k: number) => { const q = bridge.at(k), [x, , z] = out(q, 2); return { x, z }; }, from: 40, to: bridge.length - 2, y: 119 },
      { name: 'southwards', at: (k: number) => { const q = ring.at(k), [x, , z] = out(q, 4.6); return { x, z }; }, from: 80, to: 320, y: ring.at(80).y }, { name: 'northwards', at: (k: number) => { const q = ring.at(ring.length - k), [x, , z] = out(q, -4.6); return { x, z }; }, from: 80, to: 320, y: ring.at(ring.length - 80).y },
    ];
    for (const { name, at, from, to, y } of ways) {
      let last = y; const l = new Loose(all, (back) => { const a = at(from - back), b = at(from - back + 1), d = Math.hypot(b.x - a.x, b.z - a.z) || 1; last = all.height(a.x, a.z, last) ?? last; return { ...a, y: last, dx: (b.x - a.x) / d, dz: (b.z - a.z) / d }; }, 5);
      let k = from, p = l.pose(0), before = p.y;
      for (let t = 0; t < 90 && k < to; t += 1 / 60) {
        while (k < to && Math.hypot(at(k).x - p.x, at(k).z - p.z) < 9) k++;
        const g = at(k), want = Math.atan2(-(g.x - p.x), -(g.z - p.z)), yaw = Math.atan2(-p.dx, -p.dz), off = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
        l.step(1 / 60, { ...IDLE, gas: l.v < 8 ? 0.8 : 0, turn: Math.max(-1, Math.min(1, -off * 3)) }); p = l.pose(0);
        expect(Math.abs(p.y - before), `${name} at ${k.toFixed(0)} m`).toBeLessThan(0.3); before = p.y;
      }
      expect(k, `${name} gets stuck`).toBeGreaterThanOrEqual(to);
    }
  });
  it('goes over and under at the right height', () => {
    for (let s = 5; s < RING3.deck.length - 5; s += 5) for (const o of [-5, 5]) { const q = RING3.deck.at(s), [x, , z] = out(q, o); expect(g.height(x, z, q.y + 0.1), `Ring 3 at ${s}`).toBeCloseTo(q.y, 1); }
    const q = RING3.deck.at(285); expect(g.height(q.x, q.z, 118.6)! - q.y).toBeGreaterThan(5.9);
    for (const d of [bridge, ...decks.filter((e) => e.plan.foot && DRAWN.includes(e.plan))]) for (let s = 1; s < d.length - 1; s += 2) { const p = d.at(s); expect(Math.abs(g.height(p.x, p.z, p.y + 0.3)! - p.y), `${d.plan.name} at ${s}`).toBeLessThan(0.35); }
    for (const c of [METRO, SIDING, MAIN]) { const p = c.deck.at(30); expect(g.height(p.x, p.z, p.y + 0.1), c.plan.name).toBeCloseTo(p.y, 1); }
  });
  it('keeps the rain out under the bridge, in the tunnels and below the long roof', () => {
    for (const [x, z, y] of [[2818, -2975, 111], [2811, -2966, HALL], [2827, -2900, TOP], [2868, -2995, 112]]) expect(roof(x, z, y + 1.5), `${x}, ${z}`).toBeGreaterThan(y + 2);
    for (const [x, z] of [[2880, -2890], [2830, -3200]]) { const y = bottom(x, z) ?? height(x, z); expect(roof(x, z, y + 1.5)).toBeUndefined(); }
  });
  it('drives on Ring 3 below and over the bridge above, and never from one to the other', () => {
    const streets = (x: number, z: number): Street[] => [...chunk(x, z).roads.filter(driven), ...(chunk(x, z).low ?? []).map((r) => ({ ...r, low: 1 as const }))];
    let seed = 1; const random = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const d = new Drivers({ streets, height: (x, z, y) => { const h = height(x, z); return y === undefined ? h : support(x, y, z, h); }, bridge: (x, z, dx, dz, low) => (low ? bottom(x, z) : streetHeight(x, z, dx, dz)), blocked: () => false, tracks: [] }, random);
    const tram = { body: [{ x: 0, y: 0, z: 0 }], ahead: [], dx: 1, dz: 0, v: 0 }, last = new Map<unknown, number>(); let high = 0, low = 0;
    for (let i = 0; i < 5000; i++) {
      d.step(0.05, { x: 2850, z: -2985 }, tram);
      for (const m of d.movers) {
        if (!inside(m.x, m.z)) { last.delete(m); continue; }
        const was = last.get(m); if (was !== undefined) expect(Math.abs(m.y - was), `jump of a ${m.kind} at ${m.x}, ${m.z} from ${was} to ${m.y}`).toBeLessThan(0.6);
        last.set(m, m.y);
        const r = RING3.deck.find(m.x, m.z); if (r && RING3.covers(r.s)) { if (m.y < r.y + 1) { low++; expect(m.kind === 'bike' || m.kind === 'scooter').toBe(false); } else high++; }
      }
    }
    expect(low).toBeGreaterThan(50); expect(high).toBeGreaterThan(50);
  });
  it('finds no street painted on the ground under the bridge', () => { expect(grounded([2800.5, -2962.4, 2806.7, -2964.2, 2847.6, -2973.9]).flat().length).toBeLessThan(10); });
});
