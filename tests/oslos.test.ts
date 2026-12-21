/** Oslo S: a railway that is level and whole, trains that keep to it and apart, and nothing of it in the way of the tram or the streets. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { CUTOUT, OSLOS, HALL, RAILWAY, STAGES, along, fences, floor, level, portals, rail, yard } from '../src/world/areas/oslos/plan';
import { cross } from '../src/world/areas/oslos/platform';
import { MASSES } from '../src/world/areas/oslos/station';
import { CAR, GAP, HALF, HIGH, PARKED, RUNS, long, stance } from '../src/world/areas/oslos/trains';
import { CityGround } from '../src/car/ground';
import { Car, IDLE } from '../src/car/physics';
import { DECKS, Deck, KERB, deckHeight, out } from '../src/world/decks';
import { faceted } from '../src/world/terrain';

const read = (name: string): unknown => JSON.parse(readFileSync(new URL(`../public/map/${name}.json`, import.meta.url), 'utf8'));
const net = read('network') as NetworkData, size = net.chunkSize, cells = new Map<string, { c: ChunkData; h: Float32Array }>();
const cell = (x: number, z: number) => { const i = Math.floor(x / size), j = Math.floor(z / size), k = `${i}_${j}`; let q = cells.get(k); if (!q) { const c = read(`chunks/${k}`) as ChunkData, h = Float32Array.from(c.terrain.h, (v) => v / 100); level(h, c.terrain.n, i * size, j * size, size); cells.set(k, q = { c, h }); } return q; };
const drawn = (x: number, z: number): number => { const { c, h } = cell(x, z); return faceted(h, c.terrain.n, size, x - Math.floor(x / size) * size, z - Math.floor(z / size) * size); };
const inside = (p: readonly (readonly [number, number])[], x: number, z: number): boolean => { let hit = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) hit = !hit; return hit; };
const decks = OSLOS.map((p) => new Deck(p));
/** The tram's tracks near here. */
const tram = net.edges.flatMap((e) => e.y.flatMap((y, i) => { const x = e.p[i * 2], z = e.p[i * 2 + 1]; return x > 1250 && x < 2500 && z > 660 && z < 1910 ? [{ x, y, z, bridge: e.bridge, tunnel: e.tunnel }] : []; }));

describe('the railway at Oslo S', () => {
  it('is whole and nearly level', () => {
    expect(RAILWAY.length).toBeGreaterThan(60);
    for (const t of RAILWAY) for (let i = 1; i < t.p.length; i++) {
      const a = t.p[i - 1], b = t.p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l > 1) expect(Math.abs(b[2] - a[2]) / l, `slope at ${a}`).toBeLessThan(0.046);
    }
  });
  it('lies on the ground, except in its cuttings and at the mouths of its tunnels', () => {
    let n = 0; const cut = CUTOUT.map((c) => c.reduce<[number, number][]>((l, v, i) => { if (i % 2) l[l.length - 1][1] = v; else l.push([v, 0]); return l; }, []));
    for (const t of RAILWAY) for (let s = 1; s < t.length - 1; s += 2) { const p = along(t, s); for (const o of [-0.8, 0.8]) { const x = p.x - p.dz * o, z = p.z + p.dx * o; if (cut.some((c) => Math.abs(c[0][0] - x) < 20 && inside(c, x, z))) continue; n++; expect(drawn(x, z) - p.y, `ground over the rails at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(0.02); } }
    expect(n).toBeGreaterThan(10000);
  });
  it('has masts beside its tracks and not on them', () => {
    for (const { a, b, y } of portals) for (const [x, z] of [a, b]) { const r = rail(x, z); if (r && Math.abs(r.y - y) < 3) expect(r.d, `mast at ${x}, ${z}`).toBeGreaterThan(HALF + 0.12); }
  });
  it('keeps clear of the tram', () => {
    for (const p of tram) { const r = rail(p.x, p.z); if (r && r.d < 4.2) expect(p.y - r.y, `tram at ${p.x}, ${p.z}`).toBeGreaterThan(5.3); }
  });
});

describe('the platforms', () => {
  it('stand beside the tracks, with room for trains', () => {
    for (const p of STAGES) for (let s = 2; s < p.length - 2; s += 5) { const c = cross(p, s); for (const [x, z] of [c.l, c.r]) { const r = rail(x, z); if (r && Math.abs(r.y + 0.76 - c.y) < 1) expect(r.d, `${p.name} at ${s}`).toBeGreaterThan(HALF + 0.1); } }
  });
  it('can be walked on from the hall, without a step higher than a foot can climb', () => {
    let y = HALL.y;
    for (const p of STAGES.filter((q) => parseInt(q.name) > 12)) { const c = cross(p, 0), end = cross(p, 30); for (let k = 0; k <= 60; k++) { const u = k / 60, w = k < 20 ? cross(p, 0) : cross(p, ((k - 20) / 40) * 30), x = k < 20 ? c.x - c.dx * (1 - u * 3) * 4 : w.x, z = k < 20 ? c.z - c.dz * (1 - u * 3) * 4 : w.z, h = floor(x, z); expect(h, `${p.name} ${k}`).toBeDefined(); expect(Math.abs(h! - y)).toBeLessThan(0.6); y = h!; } expect(end.w).toBeGreaterThan(2); y = HALL.y; }
  });
});

describe('the trains', () => {
  const all = [...PARKED.map((t) => ({ ...t, run: false })), ...RUNS.map((r) => ({ ...r, at: 0, run: true }))];
  it('fit on their tracks', () => { for (const t of PARKED) { expect(t.at, `${t.track}`).toBeGreaterThanOrEqual(0); expect(t.at + long(t), `${t.track} ${t.kind}`).toBeLessThanOrEqual(RAILWAY[t.track].length); } });
  it('never touch each other', () => {
    const spots = (t: (typeof all)[number]) => { const track = RAILWAY[t.track], out: { x: number; z: number; y: number }[] = []; for (let s = t.run ? 0 : t.at; s <= (t.run ? track.length : t.at + long(t)); s += 2) out.push(along(track, s)); return out; };
    const sets = all.map(spots);
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { if (all[i].run && all[j].run) continue; let d = Infinity; for (const a of sets[i]) for (const b of sets[j]) if (Math.abs(a.y - b.y) < HIGH) d = Math.min(d, Math.hypot(a.x - b.x, a.z - b.z)); expect(d, `${JSON.stringify(all[i])} and ${JSON.stringify(all[j])}`).toBeGreaterThan(HALF * 2 + 0.25); }
  });
  it('do not cut into platforms or houses', () => {
    for (const t of all) { const track = RAILWAY[t.track], last = t.run ? Math.floor((track.length - CAR) / 5) : t.cars - 1;
      for (let i = 0; i <= last; i++) { const p = stance(track, t.run ? i * 5 : t.at, t.run ? 0 : i); for (let f = -CAR / 2; f <= CAR / 2; f += 2) for (const r of [-HALF, HALF]) { const x = p.x + p.dx * f - p.dz * r, z = p.z + p.dz * f + p.dx * r; expect(STAGES.some((q) => Math.abs(q.sections[0].y - p.y - 0.76) < 1.2 && floor(x, z) !== undefined && inside([...q.sections.map((c) => c.l), ...q.sections.map((c) => c.r).reverse()], x, z)), `${t.kind} on ${t.track} in a platform at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(false); if (!t.run) expect(MASSES.some((m) => m.y0 < p.y + 4 && m.y1 > p.y && inside(m.ring, x, z)), `${t.kind} on ${t.track} in a house at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(false); } }
    }
    expect(GAP).toBeGreaterThan(0.3);
  });
});

describe('what goes over the railway', () => {
  it('leaves room for trains and their wire', () => {
    for (const d of decks) for (const q of d.stations) if (d.open(q.s)) for (let o = -q.l; o <= q.r; o += 2) { const x = q.x - q.dz * o, z = q.z + q.dx * o, r = rail(x, z); if (r && r.d < 1.6) expect(q.y - d.thick - r.y, `${d.plan.name} at ${x.toFixed(0)}, ${z.toFixed(0)}`).toBeGreaterThan(d.plan.name === 'Geitabru' ? 4.6 : 5.6); }
  });
  it('stands on columns beside the tracks', () => {
    for (const d of decks) for (const p of d.plan.piers ?? []) { const q = d.at(p.s), r0 = typeof p.size === 'number' ? p.size : Math.max(...p.size) / 2; for (const o of p.at) { const r = rail(q.x - q.dz * o, q.z + q.dx * o); if (r) expect(r.d - r0, `${d.plan.name} at ${p.s}`).toBeGreaterThan(HALF + 0.2); } }
  });
  it('is known to whoever drives or walks', () => {
    for (const d of decks) { const l = d.length / 2, q = d.at(l); expect(DECKS.some((k) => k.plan === d.plan || k.plan.name === d.plan.name), d.plan.name).toBe(true); expect(deckHeight(q.x, q.z, q.y)).toBeCloseTo(q.y, 0); }
  });
  it('reaches from Nylandsbrua up into the roundabout, with no gap to fall through', () => {
    // The carriageways between them as the map has them: out of the roundabout and on down Nylandsbrua, and up from Nylandsbrua into it.
    for (const way of [[1657, 705, 1656, 713, 1655, 721, 1653, 737, 1651, 759], [1661, 750, 1664, 741, 1665, 736, 1667, 732, 1669, 727, 1672, 724, 1674, 720, 1680, 713]]) {
      let y = deckHeight(way[0], way[1], 10)!; expect(y).toBeGreaterThan(8.5);
      for (let i = 2; i < way.length; i += 2) {
        const n = Math.ceil(Math.hypot(way[i] - way[i - 2], way[i + 1] - way[i - 1]) / 0.5);
        for (let k = 1; k <= n; k++) { const x = way[i - 2] + ((way[i] - way[i - 2]) * k) / n, z = way[i - 1] + ((way[i + 1] - way[i - 1]) * k) / n, h = deckHeight(x, z, y); expect(h, `road at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeDefined(); expect(Math.abs(h! - y), `step at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(0.35); expect(drawn(x, z), `ground at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(h! - 1.5); y = h!; }
      }
    }
    // Nor beside the slip road from Vaterland, which joins it there without a railing.
    const slip = decks.find((d) => d.plan.name === 'Slip road on Nylandsbrua')!;
    for (const q of slip.stations) if (q.z > 710) { const [x, , z] = out(q, -q.l - 0.3); expect(decks.some((d) => d !== slip && !!d.find(x, z) && Math.abs(d.find(x, z)!.y - q.y) < 0.3), `beside the slip road at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true); }
  });
  it('can be driven all over by the van, round the roundabout and over every join, without falling through or sinking in', () => {
    const ground = new CityGround(net, [], drawn), mine = DECKS.filter((d) => /^(Nylandsbrua|Nylandsveien|Roundabout on Nylandsbrua|Slip road on Nylandsbrua)/.test(d.plan.name));
    for (const d of DECKS) { const low = Math.min(...d.stations.map((q) => q.y)) - 14; d.walls(ground.walls, net, () => low); }
    /** What is drawn at a place: the ground, the roads, the kerbs on their edge beams, and the island. */
    const drawnAt = (x: number, z: number): number[] => [drawn(x, z), ...DECKS.flatMap((d) => {
      const f = d.find(x, z, d.beam), i = d.island(x, z), q = f && d.at(f.s);
      return [...(i ? [i.top] : []), ...(f && q ? [Math.abs(f.side) <= (f.side < 0 ? q.l : q.r) ? f.y : f.y + KERB] : [])];
    })];
    const wrong: string[] = []; let driven = 0;
    for (const d of mine) for (const back of [false, true]) for (let off = -9; off <= 9; off += 3) {
      if (d.stations.every((q) => off < -q.l - 2 || off > q.r + 2)) continue;
      // Along its line, `off` to the right, coming out to it from the middle over the first 12 m.
      const l = back ? [...d.stations].reverse() : d.stations, path = l.map((q, i) => { const o = (back ? -off : off) * Math.min(1, (i * 3) / 12), [x, , z] = out(q, o); return [x, z]; });
      const car = new Car(ground), [x0, z0] = path[0], [x1, z1] = path[2]; car.place(x0, deckHeight(x0, z0, l[0].y) ?? l[0].y, z0, Math.atan2(-(x1 - x0), -(z1 - z0)));
      let j = 0, top = car.y;
      for (let t = 0, end = path.length * 12; t < end && j < path.length - 3; t++) {
        let bd = Infinity; for (let k = j; k < Math.min(path.length, j + 10); k++) { const e = Math.hypot(path[k][0] - car.x, path[k][1] - car.z); if (e < bd) { bd = e; j = k; } }
        const g = path[Math.min(path.length - 1, j + 2)]; let e = Math.atan2(-(g[0] - car.x), -(g[1] - car.z)) - car.yaw; e -= Math.round(e / (2 * Math.PI)) * 2 * Math.PI;
        const was = car.airborne; car.step(0.05, { ...IDLE, gas: car.speed < 7 ? 1 : 0, turn: Math.max(-1, Math.min(1, -e * 3)) }); driven += car.speed * 0.05;
        if (car.airborne && !was) top = car.y; else if (!car.airborne && was && top - car.y > 0.8) wrong.push(`fell ${(top - car.y).toFixed(1)} m to ${car.x.toFixed(1)}, ${car.z.toFixed(1)} on ${d.plan.name} ${off}`);
        const err = Math.min(...drawnAt(car.x, car.z).map((h) => Math.abs(h - car.y)));
        if (!car.airborne && err > 0.2) wrong.push(`${err.toFixed(2)} m off what is drawn at ${car.x.toFixed(1)}, ${car.z.toFixed(1)} on ${d.plan.name} ${off}`);
      }
    }
    expect(wrong.slice(0, 12)).toEqual([]);
    expect(driven, 'metres driven, but for where a railing stops it').toBeGreaterThan(5000);
  });
  it('does not reach the rails of the tram, but for Geitabru which they lie on', () => {
    for (const p of tram) for (const d of decks) { const f = d.find(p.x, p.z, 1.6); if (!f) continue; if (d.plan.name === 'Geitabru') expect(Math.abs(f.y - p.y), `at ${p.x}, ${p.z}`).toBeLessThan(0.25); else expect(Math.abs(f.y - p.y), `${d.plan.name} at ${p.x}, ${p.z}`).toBeGreaterThan(4.5); }
  });
});

describe('the houses and fences', () => {
  it('stay off the tracks of the tram', () => {
    for (const p of tram) { for (const m of MASSES) expect(inside(m.ring, p.x, p.z), `house at ${p.x}, ${p.z}`).toBe(false); for (const f of fences) for (let i = 1; i < f.length; i++) { const [a, b] = [f[i - 1], f[i]], ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p.x - a[0]) * ux + (p.z - a[1]) * uz) / (ux * ux + uz * uz || 1))); expect(Math.hypot(a[0] + ux * t - p.x, a[1] + uz * t - p.z), `fence at ${p.x}, ${p.z}`).toBeGreaterThan(1.7); } }
  });
  it('leave Nylandsbrua free', () => {
    for (const d of decks) if (!d.plan.foot) for (const q of d.stations) for (const o of [-q.l, 0, q.r]) { const x = q.x - q.dz * o, z = q.z + q.dx * o; for (const m of MASSES) if (inside(m.ring, x, z)) expect(m.y1 < q.y - 1 || m.y0 > q.y + 5, `${d.plan.name} in a house at ${x.toFixed(0)}, ${z.toFixed(0)}`).toBe(true); }
  });
  it('have nothing made up among the tracks', () => { for (const t of RAILWAY) { const p = along(t, t.length / 2); expect(yard(p.x, p.z)).toBe(true); } });
});
