import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { CityGround } from '../src/car/ground';
import { Footing, Walker } from '../src/car/walker';
import { around, EKEBERG, off } from '../src/world/stops/ekeberg';
import { CLEAR, layout, surface, Tracks } from '../src/world/stops/layout';
import { DESIGNS } from '../src/world/stops/special';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const platforms = layout(net), tracks = new Tracks(net.edges);
const label = (i: number) => `${net.stops[i].name} #${i}`;

/** Stops that trams really serve in one direction only. */
const ONE_WAY = new Set(['Frydenlund', 'Welhavens gate', 'Jomfrubråten']);

describe('stops', () => {
  it('builds a platform, a marker and the name for every stop site', () => {
    expect(platforms).toHaveLength(net.stops.length);
    const without = (ok: (p: (typeof platforms)[number]) => boolean) => platforms.filter((p) => !ok(p)).map((p) => label(p.site.id));
    expect(without((p) => p.runs.length > 0), 'no platform').toEqual([]);
    expect(without((p) => p.runs.flat().at(-1)!.q - p.runs[0][0].q > 15), 'too short').toEqual([]);
    // At Disen's turning loop the tracks merge right where the tram stops.
    expect(without((p) => p.items.some((i) => i.kind === 'marker' && Math.abs(i.q - p.marker) < 0.01)).filter((n) => !/^Disen/.test(n)), 'marker not at s').toEqual([]);
    expect(without((p) => p.items.some((i) => i.kind === 'marker' && p.marker - i.q < 6)), 'no marker').toEqual([]);
    // Two ways along one track share a platform (Sognsvann), and what stands on it: the name is on the one that is built.
    const built = (p: (typeof platforms)[number]) => (p.twin ? platforms.find((q) => q !== p && !q.twin && q.site.edge === p.site.edge && q.site.name === p.site.name)! : p);
    expect(without((p) => built(p).items.some((i) => i.kind === 'shelter' || i.kind === 'column')), 'no name').toEqual([]);
    expect(without((p) => built(p).slots.length >= 6), 'no room for passengers').toEqual([]);
  });

  it('serves every stop of every line in both directions', () => {
    const oneWay = new Set<string>();
    for (const l of net.lines) {
      const [a, b] = l.dirs.map((d) => new Set(d.stops.map((i) => net.stops[i].name)));
      for (const n of [...a, ...b]) if (!a.has(n) || !b.has(n)) oneWay.add(n);
    }
    for (const n of oneWay) if (net.stops.filter((s) => s.name === n).length >= 2) oneWay.delete(n);
    expect([...oneWay].filter((n) => !ONE_WAY.has(n))).toEqual([]);
  });

  it('keeps platforms, shelters, signs and passengers clear of every track', () => {
    const bad = new Set<string>();
    for (const p of platforms) {
      const check = (x: number, z: number, y: number, what: string, gap: number) => {
        const near = tracks.near(x, z, y), d = near.distance(x, z), g = near.gap(x, z);
        if (d < 1.4) bad.add(`${label(p.site.id)}: ${what} ${d.toFixed(2)} m from a track`);
        if (g < gap) bad.add(`${label(p.site.id)}: ${what} ${g.toFixed(2)} m from a tram`);
      };
      for (const run of p.runs) for (let i = 1; i < run.length; i++) for (let f = 0; f <= 1; f += 0.25) for (const side of [0, 0.5, 1]) {
        const a = run[i - 1], b = run[i], ra = a.e + (a.w - a.e) * side, rb = b.e + (b.w - b.e) * side;
        check((a.x + a.nx * ra) * (1 - f) + (b.x + b.nx * rb) * f, (a.z + a.nz * ra) * (1 - f) + (b.z + b.nz * rb) * f, a.y, 'slab', 0.08);
      }
      for (const o of p.items) for (let i = -1; i <= 1; i += 0.25) for (let j = -1; j <= 1; j += 0.25) {
        const r = o.r + (i * o.across) / 2, f = (j * o.along) / 2;
        check(o.x + o.nx * r + o.tx * f, o.z + o.nz * r + o.tz * f, o.y, o.kind, 0.1);
      }
      for (const s of p.slots) check(s.x, s.z, s.y, 'passenger', 0.2);
    }
    expect([...bad]).toEqual([]);
    expect(CLEAR).toBeGreaterThan(1.4);
  });

  it('lets a whole tram run along every platform without touching it', () => {
    // Places the rigid sections of the SL18 the way src/vehicle.ts does, at many positions along the stop's own edge.
    const sections = [[0, 7.23, 5.27], [15.085, 19.081, 17.083], [26.936, 34.166, 28.896]], pivots = [[7.595, 14.72], [19.446, 26.571]], bad = new Set<string>();
    const nose = [[0, 0.1], [0.1, 0.58], [0.25, 0.8], [0.5, 0.94], [0.75, 1.03], [1, 1.1], [1.33, 1.2], [1.75, 1.25], [2.25, 1.31]];
    const blunt: string[] = [];
    for (const p of platforms) {
      const e = net.edges[p.site.edge], n = e.y.length, dir = p.site.dir;
      const at = (d: number): [number, number] | undefined => { const k = (d / e.length) * (n - 1), i = Math.min(n - 2, Math.floor(k)), f = k - i; return d < 0 || d > e.length ? undefined : [e.p[i * 2] + (e.p[i * 2 + 2] - e.p[i * 2]) * f, e.p[i * 2 + 1] + (e.p[i * 2 + 3] - e.p[i * 2 + 1]) * f]; };
      const edge = p.runs.map((r) => r.map((s) => [s.x + s.nx * s.e, s.z + s.nz * s.e]));
      // A place that counts lies within 1 m of a piece of the edge, so pieces whose box is 2 m away from it are passed over.
      const boxes = edge.map((r) => r.map((q, i) => (i ? [Math.min(q[0], r[i - 1][0]) - 2, Math.max(q[0], r[i - 1][0]) + 2, Math.min(q[1], r[i - 1][1]) - 2, Math.max(q[1], r[i - 1][1]) + 2] : [])));
      const hit = (x: number, z: number, part: string) => { for (let k = 0; k < edge.length; k++) for (let i = 1, r = edge[k]; i < r.length; i++) {
        const box = boxes[k][i]; if (x < box[0] || x > box[1] || z < box[2] || z > box[3]) continue;
        // Outside means beyond the edge line, on the platform side.
        const [ax, az] = r[i - 1], bx = r[i][0] - ax, bz = r[i][1] - az, l = Math.hypot(bx, bz), t = ((x - ax) * bx + (z - az) * bz) / l, over = (((z - az) * bx - (x - ax) * bz) / l) * p.site.side;
        if (t >= 0 && t <= l && over > -0.02 && over < 1) bad.add(`${label(p.site.id)}: ${part} ${over.toFixed(2)} m over the edge`);
      } };
      const [a, b] = dir === 1 ? [p.site.from, p.site.to + 35] : [p.site.from - 35, p.site.to];
      // With buffers behind it the whole tram is in front of them: tracks 3 and 4 at Bekkestua, whose floor goes on behind the buffers.
      const behind = e.metro && !e.third && net.nodes[dir === 1 ? e.a : e.b].buffers ? 34.166 : 0; if (behind) blunt.push(p.site.name);
      for (let front = Math.max(dir === 1 ? behind : 0, a); front <= Math.min(e.length - (dir === 1 ? 0 : behind), b); front += 0.5) {
        const bodies = sections.map(([a, b, c]) => {
          const u = at(front - dir * (c - 0.92)), v = at(front - dir * (c + 0.92));
          if (!u || !v) return undefined;
          const l = Math.hypot(u[0] - v[0], u[1] - v[1]), dx = (u[0] - v[0]) / l, dz = (u[1] - v[1]) / l, x = (u[0] + v[0]) / 2, z = (u[1] + v[1]) / 2;
          const on = (d: number, side: number): [number, number] => [x + dx * (c - d) - dz * side, z + dz * (c - d) + dx * side];
          const round = (d: number) => Math.min(d, b === 34.166 ? b - d : 99); // both cabs taper
          for (let d = a; d <= b; d += 0.25) hit(...on(d, (nose.find(([z]) => a !== 15.085 && round(d) <= z)?.[1] ?? 1.325) * p.site.side), 'body');
          return on;
        });
        pivots.forEach(([a, b], i) => {
          const u = bodies[i]?.(a, 0), v = bodies[i + 1]?.(b, 0);
          if (!u || !v) return;
          const l = Math.hypot(u[0] - v[0], u[1] - v[1]), dx = (u[0] - v[0]) / l, dz = (u[1] - v[1]) / l;
          for (let d = 0; d <= l; d += 0.5) hit(v[0] + dx * d - dz * 1.4 * p.site.side, v[1] + dz * d + dx * 1.4 * p.site.side, 'open door');
        });
      }
    }
    expect(blunt).toEqual(['Bekkestua', 'Bekkestua']);
    expect([...bad]).toEqual([]);
  });

  it('gives the pair of platforms at a stop the same look', () => {
    const looks = new Map<string, string>();
    for (const p of platforms) if (!EKEBERG[`${p.site.name} in`]) { expect(looks.get(p.site.name) ?? p.look).toBe(p.look); looks.set(p.site.name, p.look); }
  });

  describe('on the Ekeberg line', () => {
    const own = platforms.filter((p) => EKEBERG[`${p.site.name} in`]), way = (p: (typeof own)[number]) => (p.calls.some((c) => c.to !== 'Ljabru') ? 'in' : 'out');
    const homes = own.flatMap((p) => p.items.filter((i) => i.plan && i.kind === 'shelter').map((i) => ({ p, i, plan: i.plan!, name: `${p.site.name} ${way(p)}` })));
    const local = (i: (typeof homes)[number]['i'], x: number, z: number): [number, number] => [(x - i.x) * i.nx + (z - i.z) * i.nz, (x - i.x) * i.tx + (z - i.z) * i.tz];

    it('has the houses, the glass and the empty platforms where they really are', () => {
      const red = 'red house', glass = 'glass', none = 'nothing', real: Record<string, string[]> = {
        Ekebergparken: ['masonry', glass], Jomfrubråten: [red], Sportsplassen: [red, red], Holtet: [glass, `${glass} and an old house`], Sørli: ['long red house', none], Kastellet: [red, none], Bråten: ['long red house', none], Sæter: [red, none], Ljabru: [red, `${none} and an old house`],
      };
      const seen: Record<string, string[]> = {};
      for (const p of own) {
        const s = p.items.filter((i) => i.kind === 'shelter'), also = p.items.some((i) => i.kind === 'house') ? ' and an old house' : '';
        expect(s.length, label(p.site.id)).toBeLessThan(2);
        (seen[p.site.name] ??= [])[way(p) === 'in' ? 0 : 1] = (!s[0] ? none : s[0].plan ? (s[0].house!.shut ? `long ${red}` : red) : p.look === 'shed' ? 'masonry' : p.look === 'steel' ? glass : p.look) + also;
      }
      expect(seen).toEqual(real);
      for (const row of Object.values(EKEBERG)) expect(row.known).toMatch(/photo|map|air/);
    });

    it('lets people wait inside and get in and out without going through a wall', () => {
      expect(homes).toHaveLength(8);
      for (const { p, i, plan, name } of homes) {
        expect(p.slots.filter((s) => s.sheltered).length, name).toBeGreaterThan(2);
        const solid = plan.walls.slice(0, -1), start = p.runs[0][1], ramp = local(i, start.x + start.nx * 2.6 - start.tx, start.z + start.nz * 2.6 - start.tz);
        for (const s of p.slots) {
          const at = local(i, s.x, s.z);
          expect(Math.min(...plan.walls.map((w) => off(w, ...at))), `${name}: somebody in a wall`).toBeGreaterThan(0.25);
          for (const [from, to] of [[ramp, at], [at, [1.9, at[1] + 4]], [at, [1.9, at[1] - 4]]] as [[number, number], [number, number]][]) {
            const w = [...from] as [number, number]; let near = 9, steps = 0;
            for (; steps < 900 && Math.hypot(to[0] - w[0], to[1] - w[1]) > 0.06; steps++) {
              const [a, b] = around(plan, w, to) ?? to, l = Math.hypot(a - w[0], b - w[1]), k = Math.min(1, 0.06 / l);
              w[0] += (a - w[0]) * k; w[1] += (b - w[1]) * k; near = Math.min(near, ...solid.map((s) => off(s, ...w)));
            }
            expect(steps, `${name}: somebody gets stuck`).toBeLessThan(900);
            expect(near, `${name}: through a wall from ${from.map((v) => v.toFixed(1))} to ${to.map((v) => v.toFixed(1))}`).toBeGreaterThan(0.12);
          }
        }
      }
    });

    it('lets the player in by the opening but not through the walls', () => {
      const ground = new CityGround(net, platforms, () => undefined);
      for (const { i, plan, name } of homes) {
        const walker = new Walker(new Footing(ground, platforms)), mid = (plan.open[0] + plan.open[1]) / 2, at = (r: number, q: number) => ({ x: i.x + i.nx * r + i.tx * q, z: i.z + i.nz * r + i.tz * q });
        const walk = (r0: number, q0: number, r1: number, q1: number): [number, number] => {
          const a = at(r0, q0), b = at(r1, q1); walker.place(a.x, i.y, a.z, Math.atan2(a.x - b.x, a.z - b.z));
          for (let t = 0; t < 5; t += 0.05) if (Math.hypot(walker.x - b.x, walker.z - b.z) > 0.1) walker.step(0.05, { ahead: 1, side: 0, run: false });
          return local(i, walker.x, walker.z);
        };
        const inside = (plan.face + plan.wall) / 2 - 0.1;
        expect(walk(plan.face - 0.8, mid, inside, mid)[0], `${name}: in`).toBeGreaterThan(inside - 0.15);
        expect(Math.abs(walker.y - i.y), `${name}: floor`).toBeLessThan(0.02);
        expect(walk(inside, mid, plan.wall + 2, mid)[0], `${name}: out at the back`).toBeLessThan(plan.wall - 0.2);
        expect(walk(inside, mid, inside, -plan.half - 2)[1], `${name}: out at the rear`).toBeGreaterThan(-plan.half + 0.2);
        expect(walk(inside, mid, inside, plan.half + 2)[1], `${name}: out at the front`).toBeLessThan(plan.open[1] + 0.1);
      }
    });

    it('stands on the platform, with room to pass in front', () => {
      for (const { p, i, plan, name } of homes) for (let q = -plan.half; q <= Math.min(plan.half, p.length - 2 - i.q); q += 0.5) {
        const s = surface(p, i.q + q);
        expect(plan.face - s.e, `${name}: room in front`).toBeGreaterThan(1.1);
        expect(s.w, `${name}: gap before the house`).toBeGreaterThan(plan.face - 0.05);
      }
    });
  });

  it('gives stops with their own design one shelter per platform and matching portals', () => {
    for (const name of Object.keys(DESIGNS)) {
      const own = platforms.filter((p) => p.site.name === name), count = (kind: string) => own.map((p) => p.items.filter((i) => i.kind === kind).length);
      expect(own.length).toBeGreaterThan(1);
      expect(new Set(count('shelter'))).toEqual(new Set([1]));
      expect(new Set(count('portal')).size).toBe(1);
      expect(count('portal')[0]).toBeGreaterThan(3);
    }
  });

  it('shows where the trams from each platform go', () => {
    for (const l of net.lines) for (const d of l.dirs) d.stops.slice(0, -1).forEach((id) => expect(platforms[id].calls).toContainEqual({ line: l.id, to: d.to }));
  });
});
