import { beforeAll, describe, expect, it } from 'vitest';
import { draft, hidden, lots } from '../src/world/areas/majorstuen';
import { railY, squares, station } from '../src/world/areas/majorstuen/ground';
import { HOUSES, church, rear, vinkel } from '../src/world/areas/majorstuen/houses';
import { BRIDGE, CUT, END, HOLE, MAJORSTUEN, RINGS, SQUARES, TRACKS, at, exact, ground, inYard, kept, rails as railsOf, square, toStation, track, within, type Spot } from '../src/world/areas/majorstuen/plan';
import { BEAR, BEDS, BENCHES, BINS, BOLLARDS, COLUMN, LAMPS, Leaves, MAST, RACKS, ROUNDS, SHELTERS, TABLES, TREES, bear, beds, furniture, racks, trees } from '../src/world/areas/majorstuen/squares';
import { FRAME, Yard, houses, roofs, walls } from '../src/world/areas/majorstuen/station';
import { SCREENS } from '../src/world/areas/majorstuen/screens';
import { OWN } from '../src/world/areas/majorstuen/textures';
import { Works, type Plan } from '../src/world/areas/karljohan/kit';
import { corners } from '../src/world/areas/karljohansgate/houses';
import { nearest } from '../src/world/areas/karljohansgate/line';
import { NAMES, SIGN, type Name } from '../src/world/areas/sentrum/textures';
import type { Sheets } from '../src/world/areas/vestbanen/quay';
import { DECKS, deckHeight } from '../src/world/decks';
import { built } from '../src/world/land';
import { bare } from '../src/world/sidewalks/places';
import { STRIDE } from '../src/world/sidewalks/walks';
import { laid, net, platforms, terrain } from './sidewalks.town';
import * as THREE from 'three';

const CELLS = ['-2_-3', '-2_-2', '-1_-3', '-1_-2', '-2_-4', '-1_-4', '-3_-4', '-3_-3'];
const land = (x: number, z: number): number => terrain.drawn(x, z) ?? NaN, floor = (x: number, z: number): number => ground(x, z, land(x, z)) ?? land(x, z);
const lines = net.edges.filter((e) => !e.tunnel && !e.third).map((e) => e.y.map((_, i): [number, number] => [e.p[i * 2], e.p[i * 2 + 1]])).filter((t) => t.some(([x, z]) => Math.hypot(x + 690, z + 1180) < 400));
/** Distance to the middle of the nearest tram track. */
const rails = (x: number, z: number): number => Math.min(...lines.map((t) => Math.abs(nearest(t, x, z).d)));
for (const name of [...Object.keys(NAMES), ...Object.keys(OWN)]) SIGN[name as Name] = { cell: [0, 0, 1, 1], wide: 0.6 * name.length }; // there is no canvas to write them on here
const place = (id: string): Plan => corners(net.landmarks!.find((l) => l.id === id)!.p);
let roads: { w: number; p: [number, number][] }[] = [];
/** How far a place is from the nearest street, less than nothing if it is in it. */
const street = (x: number, z: number): number => Math.min(...roads.map((r) => Math.abs(nearest(r.p, x, z).d) - r.w / 2));
beforeAll(async () => {
  for (const k of CELLS) if (net.chunks.includes(k)) { await terrain.load(k); for (const r of terrain.cells.get(k)!.data?.roads ?? []) if (r.t === 'r') roads.push({ w: r.w, p: r.p.flatMap((_, i) => (i % 2 ? [] : [[r.p[i], r.p[i + 1]] as [number, number]])) }); }
  roads = roads.filter((r) => r.p.some(([x, z]) => Math.hypot(x + 690, z + 1200) < 300));
});

describe('Majorstuen', () => {
  it('has its advertising screens between the tracks, each facing a platform and clear of the trains', () => {
    // A train is 3.2 m wide: its side passes 1.6 m from the middle of its track. The screens are 3.3 m wide and 0.22 m deep.
    for (const [s, side] of SCREENS) {
      const own = track(side < 0 ? 0 : 1, s), other = track(side < 0 ? 1 : 0, s), front = side < 0 ? 0.06 - 0.22 : 0.24 + 0.22;
      expect(Math.abs(own - front), `${s}`).toBeGreaterThan(1.6 + 0.3); // room before the train it faces
      expect(Math.sign(own - front)).toBe(side); // and that train is the one in front of it
      expect(Math.abs(other) - 1.6, `${s}`).toBeGreaterThan(Math.max(0.24 + 0.22, 0.06 + 0.22)); // the train behind clears its back
      for (const f of [-1.65, 1.65]) expect(s + f > 41 && s + f < 161.5, `${s}`).toBe(true); // along the platforms
    }
    expect(SCREENS.filter(([, side]) => side < 0)).toHaveLength(4); expect(SCREENS.filter(([, side]) => side > 0)).toHaveLength(4);
  });
  it('has a model for every house the map leaves out, and nobody else draws them', () => {
    const own = new Set(net.landmarks!.filter((l) => l.id.startsWith('mj-')).map((l) => Number(l.id.slice(3))));
    for (const h of HOUSES) { expect(own.has(h.id), h.at).toBe(true); for (const [name] of h.names ?? []) expect(SIGN[name as Name], h.at).toBeDefined(); }
    expect(own.size).toBe(HOUSES.length + 10); // Vinkelgården, the back of Majorstuhuset, the church, and seven roofs and sheds at the station
    expect(net.landmarks!.filter((l) => !l.id.startsWith('mj-') && own.has(Number(l.id.split('-')[1]))).map((l) => l.id)).toEqual([]);
  });

  it('keeps its squares out of the streets and clear of the trams', () => {
    for (const q of SQUARES) { const n = q.back.length ? q.kerb.length - 1 : q.kerb.length; for (let i = 0; i < n; i++) { const a = q.kerb[i], b = q.kerb[(i + 1) % q.kerb.length]; for (let t = 0; t < 1; t += 0.1) { const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; expect(rails(x, z), `${q.name} ${x},${z}`).toBeGreaterThan(1.9); expect(street(x, z), `${q.name} ${x},${z}`).toBeGreaterThan(-0.3); } } }
    for (const p of platforms) for (const r of p.runs) for (const f of r) expect(square(f.x, f.z)).toBeUndefined();
  });

  it('draws the ground where one walks on it, everywhere', () => {
    const sheets: Sheets = {}; for (const _ of squares(sheets, land)); for (const _ of station(sheets, land));
    const cells = new Map<string, number[][]>(); let many = 0;
    for (const s of Object.values(sheets)) for (let i = 0; i < s.pos.length; i += 9) { // triangles that face up
      const p = s.pos.slice(i, i + 9); many++; if (s.nor[i / 1 + 1] < 0.3) continue;
      const x0 = Math.min(p[0], p[3], p[6]), x1 = Math.max(p[0], p[3], p[6]), z0 = Math.min(p[2], p[5], p[8]), z1 = Math.max(p[2], p[5], p[8]);
      for (let a = Math.floor(x0 / 4); a <= Math.floor(x1 / 4); a++) for (let b = Math.floor(z0 / 4); b <= Math.floor(z1 / 4); b++) { const k = `${a},${b}`; const l = cells.get(k); if (l) l.push(p); else cells.set(k, [p]); }
    }
    expect(many).toBeLessThan(45000);
    const top = (x: number, z: number): number => { let y = -Infinity; for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of cells.get(`${Math.floor(x / 4)},${Math.floor(z / 4)}`) ?? []) { const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz), u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; if (u > -1e-4 && v > -1e-4 && u + v < 1.0001) y = Math.max(y, u * ay + v * by + (1 - u - v) * cy); } return y; };
    const wrong: string[] = []; let seen = 0;
    const hole: Spot[] = []; for (let i = 0; i < HOLE.length; i += 2) hole.push([HOLE[i], HOLE[i + 1]]);
    for (let x = -880; x < -520; x += 1.31) for (let z = -1460; z < -1050; z += 1.27) {
      if (!within(hole, x, z) && !square(x, z)) continue;
      const g = floor(x, z); if ([[0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].some(([a, b]) => Math.abs(floor(x + a, z + b) - g) > 0.14)) continue; // at a wall or a kerb
      seen++; const [s, d] = toStation(x, z); if (inYard(x, z) && s > 101.5 && s < 104.7 && d > 14.5 && d < 17.3) continue; // the steps
      const y = top(x, z); if (Math.abs(y - g) > 0.04) wrong.push(`${x.toFixed(1)},${z.toFixed(1)} s ${s.toFixed(1)} d ${d.toFixed(1)}: ${y.toFixed(2)} for ${g.toFixed(2)}`);
    }
    expect(seen).toBeGreaterThan(7000); expect(wrong.length, wrong.slice(0, 25).join('\n')).toBeLessThan(seen / 400);
  });

  it('has the sidewalks round about meet it, and lays none on top of it', async () => {
    for (const k of ['-2_-3', '-1_-3']) for (const s of (await laid(k)).strips) for (let i = 0; i < s.p.length; i += STRIDE) { const x = s.p[i] + s.p[i + 2] * 0.4, z = s.p[i + 1] + s.p[i + 3] * 0.4; expect(RINGS.some((r) => within(r, x, z)) && !RINGS.some((r) => r.some(([a, b]) => Math.hypot(a - x, b - z) < 1))).toBe(false); }
    for (const [x, z] of [[-690, -1190], [-634, -1175], [-570, -1095]]) { expect(bare(x, z, land)).toBe(true); expect(built(x, z)).toBe(true); expect(exact(x, z)).toBe(true); }
    expect(kept(-690, -1150)).toBe(false);
  });

  it('puts nothing in a street, over a kerb or beside the rails', () => {
    /** Long things are measured as a row of discs. */
    const row = (name: string, x: number, z: number, turn: number, half: number, r: number): [string, number, number, number][] => Array.from({ length: 7 }, (_, i) => [name, x + Math.cos(turn) * (i / 3 - 1) * (half - r), z + Math.sin(turn) * (i / 3 - 1) * (half - r), r]);
    const list: [string, number, number, number][] = [...TREES.map((t) => ['tree', t.x, t.z, t.seat ? 1.2 : 0.25] as [string, number, number, number]), ...BENCHES.map(([x, z]) => ['bench', x, z, 1.1] as [string, number, number, number]), ...BEDS.flatMap(([x, z, l, w, t]) => row('bed', x, z, t, l, w + 0.1)), ...LAMPS.map(([x, z]) => ['lamp', x, z, 0.15] as [string, number, number, number]), ...BINS.map(([x, z]) => ['bin', x, z, 0.3] as [string, number, number, number]),
      ...BOLLARDS.map(([x, z]) => ['bollard', x, z, 0.18] as [string, number, number, number]), ...TABLES.map((t) => ['table', t.x, t.z, 1.4] as [string, number, number, number]), ...SHELTERS.flatMap(([x, z, t]) => row('shelter', x, z, t, 2.25, 0.8)), ['mast', ...MAST, 0.3], ['bear', ...BEAR, 1.3], ['column', ...COLUMN, 0.75], ...RACKS.flatMap(([x, z, t, n]) => [0, n - 1].map((i) => ['rack', x + Math.cos(t) * i * 0.85, z + Math.sin(t) * i * 0.85, 0.9] as [string, number, number, number]))];
    const free = (x: number, z: number, r: number): boolean => [0, 1, 2, 3, 4, 5, 6, 7].every((i) => ground(x + Math.cos(i * 0.785) * r, z + Math.sin(i * 0.785) * r, 0) !== undefined);
    const bad = list.filter(([, x, z, r]) => !free(x, z, r) || rails(x, z) < 2 + r || street(x, z) < 0.3).map(([n, x, z, r]) => `${n} ${x.toFixed(1)},${z.toFixed(1)} r ${r.toFixed(1)} rails ${rails(x, z).toFixed(1)} street ${street(x, z).toFixed(1)}`); expect(bad).toEqual([]);
    // Nothing stands in something else, or in a house.
    const plans = net.landmarks!.filter((l) => /^(mj|br)-/.test(l.id) && l.p.length > 5).map((l) => corners(l.p)), inHouse = (x: number, z: number): boolean => plans.some((p) => within(p.map(([u, v]) => [u, -v] as Spot), x, z));
    expect(list.filter(([, x, z]) => inHouse(x, z)).map(([n, x, z]) => `${n} ${x.toFixed(1)},${z.toFixed(1)}`)).toEqual([]);
    const near: string[] = []; list.forEach(([n, x, z, r], i) => list.slice(0, i).forEach(([m, a, b, q]) => { const d = Math.hypot(a - x, b - z), least = n === m && n !== 'tree' && n !== 'bench' && n !== 'table' ? 0 : [n, m].includes('bench') || [n, m].includes('rack') ? Math.max(Math.min(r, 0.3) + Math.min(q, 0.3), Math.max(r, q) * 0.6) : n === 'tree' && m === 'tree' ? 1 : r + q + 0.1; if (d < least) near.push(`${n} and ${m} at ${x.toFixed(1)},${z.toFixed(1)}`); })); expect(near).toEqual([]);
  });

  it('lets people walk round without crossing a tram track or climbing', () => {
    for (const r of ROUNDS) r.forEach(([x, z], i) => { const [a, b] = r[(i + 1) % r.length]; for (let t = 0; t < 1; t += 0.05) { const u = x + (a - x) * t, v = z + (b - z) * t; expect(rails(u, v), `${u},${v}`).toBeGreaterThan(2.8); expect(ground(u, v, 0), `${u.toFixed(1)},${v.toFixed(1)}`).toBeDefined(); } });
  });

  it('stops whoever runs into it, well clear of the trams', () => {
    const y = floor, b = new Works('plaster', true), all = (): boolean => true, leaves = new Leaves(); trees(b, leaves, TREES, y); beds(b, leaves, b, y, all); racks(b, y, all, true); furniture(b, y, all); bear(b, y);
    const p = b.collider().attributes.position; expect(p.count).toBeGreaterThan(1500); for (let i = 0; i < p.count; i++) if (rails(p.getX(i), p.getZ(i)) < 1.9) expect.fail(`${p.getX(i)},${p.getZ(i)}`);
    const s = new Yard(land); walls(s); roofs(s, true); houses(s); const g = s.collider().applyMatrix4(new THREE.Matrix4().makeRotationY(FRAME.turn).setPosition(FRAME.x, 0, FRAME.z)).attributes.position;
    for (let i = 0; i < g.count; i++) { expect(rails(g.getX(i), g.getZ(i))).toBeGreaterThan(6); const [q, d] = toStation(g.getX(i), g.getZ(i)); if (q > 0.5 && q < 160) for (const n of [0, 1] as const) if (Math.abs(d - track(n, q)) < 1.6) expect.fail(`in the way of the underground: ${q},${d}`); }
  });

  it('runs the underground under the bridge, on land that is not too steep', () => {
    for (const n of [0, 1] as const) { let last = railY(-8, n, land); for (let s = -6; s <= END; s += 2) { const y = railY(s, n, land); expect(Math.abs(y - last), `${n} at ${s}`).toBeLessThan(0.17); last = y; if (s > CUT + 12) expect(y - land(...at(s, track(n, s)))).toBeCloseTo(0.285, 2); } }
    expect(BRIDGE.y - 0.45 - railsOf(BRIDGE.s)).toBeGreaterThan(4.2); expect(TRACKS.length).toBe(2);
    const decks = DECKS.filter((d) => MAJORSTUEN.some((p) => p.name === d.plan.name)); expect(decks.length).toBe(3);
    for (const d of decks) { for (let s = 0; s < d.length; s += 1) { const q = d.at(s), over = q.y - floor(q.x, q.z); expect(over, `${d.plan.name} ${s}`).toBeGreaterThan(-0.12); } const a = d.at(0); expect(Math.abs(a.y - floor(a.x, a.z)), d.plan.name).toBeLessThan(0.2); }
    const r = decks[0].at(decks[0].length); expect(Math.abs(r.y - floor(r.x, r.z))).toBeLessThan(0.2);
    for (const d of decks.slice(1)) { const q = d.at(d.length); expect(Math.abs(deckHeight(q.x, q.z, q.y)! - BRIDGE.y)).toBeLessThan(0.1); expect(decks[0].find(q.x, q.z)).toBeDefined(); }
  });

  it('hides the station only from where it is out of sight', () => {
    const y = 51.5, seen = (s: number, d: number, h = y): number => { const [x, z] = at(s, d); return hidden(x, h, z); };
    expect(hidden(-673, y, -1180)).toBe(1); expect(hidden(-639, y, -1199)).toBe(2); // from the cab at the stop, and at the corner of Slemdalsveien
    expect([seen(0, 18), seen(100, 25), seen(60, -8), seen(-30, -20), seen(-60, -20, 70)]).toEqual([0, 0, 0, 0, 0]);
    // And never from the tunnel: whoever drives out of it has the whole station straight ahead.
    let looks = 0; for (const e of net.edges) if (e.tunnel && e.third) for (let k = 0; k < e.y.length; k++) if (Math.hypot(e.p[k * 2] + 660, e.p[k * 2 + 1] + 1200) < 160) for (const up of [1.2, 2.9, 4.6]) { looks++; expect(hidden(e.p[k * 2], e.y[k] + up, e.p[k * 2 + 1]), `${e.p[k * 2]} ${e.p[k * 2 + 1]}`).toBe(0); }
    expect(looks).toBeGreaterThan(400);
  });

  it('stands its houses on the ground with a front to a street, and makes them plain from afar', () => {
    const all = lots(net), plans = all.map((q) => q.outline);
    for (const lot of all) {
      const others = plans.filter((p) => p !== lot.outline), { b, at: a } = draft(lot, floor, others, true), far = draft(lot, floor, others, false).b, { h } = lot;
      expect(a.walls.some((w) => w.kind === 'front'), h.at).toBe(true); for (const w of a.walls) if (w.kind === 'front') expect(Math.max(w.y0, w.y1), h.at).toBeLessThan(a.base - 1.2);
      const count = (w: Works): number => (['brick', 'yellow', 'stone', 'glass', 'decal', 'top'] as const).reduce((n, l) => n + (w.has(l) ? w.geometry(l).index!.count / 3 : 0), 0);
      expect(count(far), h.at).toBeLessThan(2600); expect(count(b), h.at).toBeLessThan(14000);
    }
    for (const [id, f] of [['mj-108955994', rear], ['mj-115921014', church], ['mj-116315838', (b: Works, p: Plan, y: typeof floor) => vinkel(b, { quad: () => {} }, p, y, true)]] as const) { const b = new Works(), p = place(id); f(b, p, floor); const s = new THREE.Box3().setFromBufferAttribute(b.geometry('yellow').attributes.position as THREE.BufferAttribute), g = p.map(([u, v]) => floor(u, -v)); expect(s.min.y, id).toBeLessThan(Math.min(...g)); }
  });
});
