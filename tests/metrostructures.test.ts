/**
 * The metro's bridges, and its short tunnels where houses stand over the track (src/world/metro/structures.ts and lids.ts; the decks, piers,
 * parapets, tubes and portals are tracks.ts's; the land under the bridges is metro/bridges/land.ts's). Each bridge of the map on the laid
 * lines has a deck, and room under it for the roads and paths that pass under, in walls clear of the trains; no house of the map stands over open track, or over a tunnel's tube where it is not under the ground, but
 * those set on a lid, which leave the track a way through under them.
 */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Walls } from '../src/car/walls';
import type { ChunkData, NetworkData } from '../src/map';
import { owned } from '../src/world/areas/own';
import { drawCut } from '../src/world/cuts/model';
import { Works, drawDeck } from '../src/world/decks/model';
import { DECKS, deckHeight } from '../src/world/decks';
import { inside } from '../src/world/index2d';
import { SITES, below, digging, land as landAt } from '../src/world/land';
import { Bank } from '../src/world/metro/bank';
import { Mesher } from '../src/world/mesh';
import { OVER_PLACES, UNDER_PLACES } from '../src/world/metro/bridges/crossings';
import { DECK, PLACES, ROOM } from '../src/world/metro/bridges/land';
import { LEVEL_PLACES } from '../src/world/metro/bridges/levels';
import { SURVEYS } from '../src/world/metro/bridges/survey';
import { LIDS } from '../src/world/metro/lids';
import { MetroStructures, abutments, drawAbutment, drawLid, lidFloor } from '../src/world/metro/structures';
import { onBridge as overMouth } from '../src/world/structures/mouth/plan';
import { Terrain } from '../src/world/terrain';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));

/**
 * Every bridge of the laid metro, as the map has them (bridge=yes in OpenStreetMap): the middle, and what passes under. The scenery draws
 * its own at Forskningsparken (areas/forskningsparken), and Røabanen's cutting the bridges over it (metro/cutting.ts).
 */
const BRIDGES = [
  // Holmenkollbanen and Røabanen by Majorstuen
  { name: 'Holmenkollbanen over the footway at Frøen', at: [-1055, -1810] },
  { name: 'Røabanen over Sognsvannsbanen and the Ring by Majorstuen', at: [-1032, -1643] },
  // Røabanen past Hovseter to Ekraveien
  { name: 'Røabanen over the footway past Hovseter', at: [-4332, -3072] },
  { name: 'Røabanen over Sørkedalsveien', at: [-4386, -3068] },
  { name: 'Røabanen over Ostadalsveien', at: [-4468, -3079] },
  { name: 'Røabanen over Grinidammen and Harald Løvenskiolds vei', at: [-5238, -3637] },
  // WEST: Røabanen on to Østerås, and Kolsåsbanen from Smestad to Kolsås (OSM's bridges of the line)
  { name: 'Røabanen over Vollsveien at Eiksmarka', at: [-5550, -3394] },
  { name: 'Røabanen over Rideveien and Bråtastien at Lijordet', at: [-6140, -2685] },
  { name: 'Kolsåsbanen over Hagan terrasse by Smestad', at: [-2991, -2358] }, // CLEAN2: OSM's edges 750 and 850
  { name: 'Kolsåsbanen over the cycleway past Hagan terrasse', at: [-3039, -2332] },
  { name: 'Kolsåsbanen over Husebybakken at Montebello', at: [-3308, -1965] },
  { name: 'Kolsåsbanen over Silurveien at Ullernåsen', at: [-3843, -1623] },
  { name: 'Kolsåsbanen over Vækerøveien at Bjørnsletta', at: [-4964, -953] },
  { name: 'Kolsåsbanen over Gjønneshagen', at: [-8480, 272] },
  { name: 'Kolsåsbanen over Gjønnesjordet', at: [-8563, 240] },
  { name: 'Kolsåsbanen over Kirkeveien at Haslum', at: [-9319, 389] },
  { name: 'Kolsåsbanen over the service road at Haslum', at: [-9561, 255] },
  { name: 'Kolsåsbanen over Avløsveien', at: [-9980, 547] },
  { name: 'Kolsåsbanen over Toppåsveien at Hauger', at: [-11917, 1020] },
  // End of WEST.
  // The Ring
  { name: 'The Ring over Hans Nielsen Hauges gate', at: [2971, -2286] },
  // Sognsvannsbanen
  { name: 'Sognsvannsbanen over John Colletts allé', at: [849, -3639] },
  { name: 'Sognsvannsbanen over Nordbergveien', at: [1288, -3685] },
  { name: 'Sognsvannsbanen over Kaj Munks vei', at: [1377, -3840] },
  { name: 'Sognsvannsbanen over Havnabakken', at: [1274, -4189] },
  { name: 'Sognsvannsbanen over Nilserudkleiva', at: [1045, -4436] },
  { name: 'Sognsvannsbanen over Carl Kjelsens vei', at: [500, -4799] },
  // Grorudbanen
  { name: 'Grorudbanen over Risløkkalléen', at: [5261, -1535] },
  { name: 'Grorudbanen over Lunden', at: [5789, -2001] },
  { name: 'Grorudbanen over Veitvetveien', at: [6626, -2875] },
  { name: 'Grorudbanen over Kakkelovnskroken', at: [7286, -3652] },
  { name: 'Grorudbanen over Rødtvetveien', at: [7747, -3968] },
  { name: 'Grorudbanen over the cycleway at Grorud', at: [8447, -4781] },
  { name: 'Grorudbanen over Haavard Martinsens vei at Rommen', at: [10429, -4821] },
  // L14: Holmenkollbanen from Frøen to Frognerseteren, and Lambertseterbanen from Brynseng to Bergkrystallen (OSM's bridges of the lines).
  { name: 'Holmenkollbanen over Viggo Hansteens vei at Vinderen', at: [-977, -3115] },
  { name: 'Holmenkollbanen over the ski path below Heftyebakken', at: [-2216, -4883] },
  { name: 'Holmenkollbanen over Frognerseterveien at Gråkammen', at: [-2484, -4776] },
  { name: 'Holmenkollbanen over Holmenkollveien at Skådalen', at: [-3159, -4353] },
  { name: 'Holmenkollbanen over the path at Holmenkollen', at: [-3813, -5330] },
  { name: 'Holmenkollbanen over Lillevannsveien at Voksenkollen', at: [-4151, -5438] },
  { name: 'Holmenkollbanen over the footway at Skogen', at: [-4506, -6369] },
  { name: 'Holmenkollbanen over the track at Voksenlia', at: [-4046, -7037] },
  { name: 'Holmenkollbanen over Øvreseterveien by Frognerseteren', at: [-3131, -6784] },
  { name: 'Lambertseterbanen over the path at Ryen', at: [4131, 3060] },
  { name: 'Lambertseterbanen over the footway at Brattlikollen', at: [4070, 3519] },
  { name: 'Lambertseterbanen over Sandstuveien at Brattlikollen', at: [4057, 3577] },
  { name: 'Lambertseterbanen over the cycleway at Karlsrud', at: [4172, 3844] },
  { name: 'Lambertseterbanen over Raschs vei at Karlsrud', at: [4352, 4323] },
  { name: 'Lambertseterbanen over the cycleway at Lambertseter', at: [4490, 4708] },
  // End of L14.
  // EAST: lines 2 and 3 east of Tøyen, and Lambertseterbanen out of Brynseng (OSM's bridges of the lines).
  { name: 'Lambertseterbanen over Hovedbanen south of Brynseng', at: [4938, 1177] },
  { name: 'Østensjøbanen and Furusetbanen over Låveveien at Hellerud', at: [5766, 927] },
  { name: 'Lambertseterbanen and Østensjøbanen over Bekkeveien at Høyenhall', at: [5084, 1318] },
  { name: 'Lambertseterbanen and Østensjøbanen over Østensjøveien at Høyenhall', at: [5113, 1290] },
  { name: 'Østensjøbanen over Godliaveien at Godlia', at: [6042, 1317] },
  { name: 'Østensjøbanen over Godliasvingen', at: [6065, 1503] },
  { name: 'Østensjøbanen over Haakon Tveters vei at Skøyenåsen', at: [6092, 2000] },
  { name: 'Østensjøbanen over the footway at Skøyenåsen', at: [6084, 2098] },
  { name: 'Østensjøbanen over Haakon Tveters vei at Oppsal', at: [6155, 2668] },
  { name: 'Østensjøbanen over General Ruges vei', at: [6369, 3960] },
  { name: 'Østensjøbanen over the paths at Skullerud', at: [6352, 5374] },
  { name: 'Østensjøbanen over the track south of Skullerud', at: [6279, 6330] },
  { name: 'Østensjøbanen over Vinterveien by Mortensrud', at: [6001, 6876] },
  { name: 'Furusetbanen over the footway at Haugerud', at: [7304, -731] },
  { name: 'Furusetbanen over Tvetenveien at Trosterud', at: [7545, -930] },
  { name: 'Furusetbanen over the cycleway at Furuset', at: [8845, -1819] },
  // End of EAST.
] as const;

/** Every sample of the metro's track: where, which way, how high its rails, and on what. */
const samples = net.edges.flatMap((e, edge) => (!e.third ? [] : e.y.map((y, k) => {
  const n = e.y.length - 1, a = Math.max(0, k - 1), b = Math.min(n, k + 1), dx = e.p[b * 2] - e.p[a * 2], dz = e.p[b * 2 + 1] - e.p[a * 2 + 1], l = Math.hypot(dx, dz) || 1;
  return { edge, k, x: e.p[k * 2], z: e.p[k * 2 + 1], y, dx: dx / l, dz: dz / l, tunnel: !!e.tunnel };
})));

/** The samples in squares of 6 m, and those in the squares about a place: every one within 6 m of it to each side, and some further off. */
const SQUARE = 6, squares = new Map<string, typeof samples>(), about = new Map<string, typeof samples>();
for (const s of samples) { const k = `${Math.floor(s.x / SQUARE)},${Math.floor(s.z / SQUARE)}`, l = squares.get(k); if (l) l.push(s); else squares.set(k, [s]); }
const beside = (x: number, z: number): typeof samples => {
  const i = Math.floor(x / SQUARE), j = Math.floor(z / SQUARE), k = `${i},${j}`; let l = about.get(k);
  if (!l) about.set(k, l = [-1, 0, 1].flatMap((a) => [-1, 0, 1].flatMap((b) => squares.get(`${i + a},${j + b}`) ?? [])));
  return l;
};

async function land(keys: Iterable<string>): Promise<Terrain> {
  const real = globalThis.fetch;
  globalThis.fetch = (async (url: string) => ({ ok: true, json: async () => JSON.parse(readFileSync(`public/${url}`, 'utf8')) })) as unknown as typeof fetch;
  const terrain = new Terrain(net, '');
  try { for (const k of keys) if (net.chunks.includes(k)) await terrain.load(k); } finally { globalThis.fetch = real; }
  return terrain;
}
const chunkOf = (x: number, z: number): string => `${Math.floor(x / net.chunkSize)}_${Math.floor(z / net.chunkSize)}`;
/** Corners of the triangles drawn, as x, y, z. */
const corners = (to: Works): number[][] => (['stone', 'steel', 'paint'] as const).flatMap((k) => {
  const p = to[k].pos, out: number[][] = [];
  for (let i = 0; i < p.length; i += 3) out.push([p[i] + to.x0, p[i + 1], p[i + 2] + to.z0]);
  return out;
});

describe("the metro's bridges", () => {
  const bridges = net.edges.flatMap((e, i) => (e.third && e.bridge && !e.own ? [i] : []));
  const middle = (i: number): [number, number] => { const e = net.edges[i], m = Math.floor(e.y.length / 2); return [e.p[m * 2], e.p[m * 2 + 1]]; };

  it('are all listed, and each has a deck', () => {
    expect(bridges.length).toBeGreaterThanOrEqual(36);
    const unlisted = bridges.filter((i) => !BRIDGES.some((b) => Math.hypot(middle(i)[0] - b.at[0], middle(i)[1] - b.at[1]) < 40)).map((i) => `${i} at ${middle(i).map(Math.round)}`);
    expect(unlisted).toEqual([]);
    for (const b of BRIDGES) expect(bridges.some((i) => Math.hypot(middle(i)[0] - b.at[0], middle(i)[1] - b.at[1]) < 40), b.name).toBe(true);
    // tracks.ts draws the deck, its parapets and piers, wherever no road deck or other model takes the track.
    for (const i of bridges) { const e = net.edges[i]; expect(deckHeight(e.p[0], e.p[1], e.y[0]) === undefined && !overMouth(e.p[0], e.p[1]), `edge ${i}`).toBe(true); }
  });

  it('have room under them for the roads and paths that pass under, in walls clear of the trains', async () => {
    // Every bridge with a road or path under it has it in a cutting of its own through the bank, but at Frøen, where the footway runs beside the
    // other line's track, and past Hovseter, in Røabanen's cutting.
    const own = BRIDGES.filter((b) => !/Frøen|Sognsvannsbanen and the Ring|past Hovseter/.test(b.name));
    for (const b of own) expect(PLACES.some((p) => Math.hypot(p.survey.at[0] - b.at[0], p.survey.at[1] - b.at[1]) < 40 && p.cuts.length > 0), b.name).toBe(true);
    const terrain = await land(new Set(PLACES.flatMap((p) => { const [x0, z0, x1, z1] = p.site.box; return [chunkOf(x0, z0), chunkOf(x1, z0), chunkOf(x0, z1), chunkOf(x1, z1)]; })));
    const ground = (x: number, z: number): number => landAt(x, z, terrain.drawn(x, z) ?? 0);
    const low: string[] = [], off: string[] = [], near: string[] = [];
    let ways = 0, walls = 0;
    for (const p of PLACES) {
      const [x0, z0, x1, z1] = p.site.box, inBox = (x: number, z: number): boolean => x > x0 + 1 && x < x1 - 1 && z > z0 + 1 && z < z1 - 1;
      // The deck of this bridge, but where it meets the bank, which may come up to it there.
      // Measured from where each was surveyed: the list above is rounded, by up to 25 m, and took some of a bridge's own deck for another's.
      const mine = (d: { x: number; z: number }): boolean => SURVEYS.every((o) => Math.hypot(o.at[0] - d.x, o.at[1] - d.z) >= Math.hypot(p.survey.at[0] - d.x, p.survey.at[1] - d.z) - 1);
      const span = p.deck.filter((d) => mine(d) && !p.rails.some((r) => Math.hypot(r.x - d.x, r.z - d.z) < 3));
      const middle = span.filter((d) => !p.rails.some((r) => Math.hypot(r.x - d.x, r.z - d.z) < 6));
      // Room for a lorry under the deck over a road, for somebody walking over a path; the earth under the rest of the deck a little below it.
      for (const { way, cut } of p.ways) {
        ways++;
        for (const q of cut.deck.stations) for (const d of span) if (Math.hypot(d.x - q.x, d.z - q.z) < 2.5) {
          const room = d.y - DECK - ground(q.x, q.z);
          if (room < (way.foot ? ROOM.foot : ROOM.road) - 0.05) low.push(`${way.name} at ${q.x.toFixed(0)},${q.z.toFixed(0)}: ${room.toFixed(2)} m`);
        }
      }
      for (const d of p.deck) if (mine(d) && inBox(d.x, d.z) && ground(d.x, d.z) > d.y + (span.includes(d) ? -0.1 : 0.05)) low.push(`earth over the rails at ${d.x.toFixed(0)},${d.z.toFixed(0)}`);
      for (const d of middle) if (inBox(d.x, d.z) && ground(d.x, d.z) > d.y - DECK - 0.1) low.push(`earth over the underside at ${d.x.toFixed(0)},${d.z.toFixed(0)}`);
      // The rails on the ground lie on the land.
      // Near the deck the bank may fall away under them, behind the abutment; it never covers them.
      for (const r of p.rails) if (inBox(r.x, r.z) && (span.some((d) => Math.hypot(d.x - r.x, d.z - r.z) < 6) ? ground(r.x, r.z) > r.y + 0.05 : Math.abs(ground(r.x, r.z) - r.y) > 0.35)) off.push(`${r.x.toFixed(1)},${r.z.toFixed(1)}: ${(ground(r.x, r.z) - r.y).toFixed(2)}`);
      // The walls beside the ways, out of the trains' way.
      const to = new Works(Math.round(p.survey.at[0]), Math.round(p.survey.at[1])), inner = new Mesher(0, 0);
      for (const c of p.cuts) drawCut(to, inner, c);
      const all = corners(to); if (all.length) walls++;
      for (const [x, y, z] of all) for (const s of beside(x, z)) {
        if (Math.abs(s.x - x) > 3 || Math.abs(s.z - z) > 3) continue;
        const along = (x - s.x) * s.dx + (z - s.z) * s.dz, across = Math.abs((x - s.x) * -s.dz + (z - s.z) * s.dx);
        if (Math.abs(along) < 1.1 && across < 2.1 && y > s.y + 0.1 && y < s.y + 4.2) near.push(`${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)} by edge ${s.edge}`);
      }
    }
    expect(ways).toBeGreaterThanOrEqual(45);
    expect(walls).toBeGreaterThanOrEqual(17);
    expect(low).toEqual([]);
    expect(off).toEqual([]);
    expect([...new Set(near)]).toEqual([]);
  });

  it('have an abutment at each end, where the bank falls away under the deck, clear of the trains', async () => {
    const list = abutments(net);
    for (const i of bridges) {
      const e = net.edges[i], open = (['a', 'b'] as const).filter((end) => !e.next[end].some((l) => net.edges[l.edge].bridge));
      expect(list.filter((b) => b.edges.includes(i)), `edge ${i}`).toHaveLength(open.length);
    }
    const terrain = await land(new Set(list.flatMap((b) => [-30, 30].flatMap((o) => [chunkOf(b.x + o, b.z), chunkOf(b.x, b.z + o)]))));
    const ground = (x: number, z: number): number => landAt(x, z, terrain.drawn(x, z) ?? 0);
    let drawn = 0;
    const near: string[] = [];
    for (const b of list) {
      const to = new Works(Math.round(b.x), Math.round(b.z));
      if (drawAbutment(to, b, ground)) drawn++;
      for (const [x, y, z] of corners(to)) for (const s of beside(x, z)) {
        if (Math.abs(s.x - x) > 6 || Math.abs(s.z - z) > 6) continue;
        const along = (x - s.x) * s.dx + (z - s.z) * s.dz, across = Math.abs((x - s.x) * -s.dz + (z - s.z) * s.dx);
        if (Math.abs(along) < 0.6 && across < 2.1 && y > s.y + 0.1 && y < s.y + 4.2) near.push(`${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)} by edge ${s.edge}`);
      }
    }
    // 16 of the 41 ends: at the others the bank goes on under the deck to the walls of what passes under.
    expect(drawn).toBeGreaterThanOrEqual(16);
    expect(near).toEqual([]);
    // Behind one the bed goes on just under the ballast where the land has fallen away, as it has at Bryn with the street laid into it, and only there.
    const bryn = list.find((b) => Math.hypot(b.x - 5078, b.z - 1312.5) < 4)!, alongIt = (x: number, z: number) => (x - bryn.x) * bryn.dx + (z - bryn.z) * bryn.dz;
    const fill = (hole: number) => {
      const to = new Works(0, 0); drawAbutment(to, bryn, (x, z) => { const a = alongIt(x, z); return bryn.y + bryn.climb * a - (a > 0.1 ? 6 : a > -2.5 ? hole : 0.15); });
      return corners(to).filter(([x, y, z]) => { const a = alongIt(x, z); return Math.abs((x - bryn.x) * -bryn.dz + (z - bryn.z) * bryn.dx) < 1.5 && a > -4.5 && a < -0.5 && Math.abs(y - (bryn.y + bryn.climb * a - 0.3)) < 0.02; }).map(([x, , z]) => Math.round(alongIt(x, z)));
    };
    expect([...new Set(fill(1.5))].sort()).toEqual([-1, -2, -3]); expect(fill(0.15)).toEqual([]);
  });
});

describe('houses over the metro', () => {
  const keys = new Set(samples.map((s) => chunkOf(s.x, s.z)).filter((k) => net.chunks.includes(k)));
  const houses = [...keys].flatMap((k) => (JSON.parse(readFileSync(`public/map/chunks/${k}.json`, 'utf8')) as ChunkData).buildings.map((b, j) => ({ ...b, id: `${k}/${j}` })));

  it('stand over open track, or a tunnel out of the ground, only on a lid', async () => {
    const terrain = await land(keys), over: string[] = [];
    for (const h of houses) {
      const xs = h.p.filter((_, i) => i % 2 === 0), zs = h.p.filter((_, i) => i % 2 === 1), box = [Math.min(...xs) - 4, Math.min(...zs) - 4, Math.max(...xs) + 4, Math.max(...zs) + 4];
      for (const s of samples) {
        if (s.x < box[0] || s.x > box[2] || s.z < box[1] || s.z > box[3]) continue;
        const e = net.edges[s.edge];
        if (e.own) continue; // the scenery's
        const g = terrain.drawn(s.x, s.z) ?? Infinity, reach = s.tunnel ? 2.6 : 1.4;
        if (s.tunnel && g - s.y >= 7.2) continue; // under the ground
        if (![-reach, 0, reach].some((o) => inside(s.x - s.dz * o, s.z + s.dx * o, h.p))) continue;
        if (!owned(h.p)) over.push(`${h.id} over edge ${s.edge} at ${s.x.toFixed(0)},${s.z.toFixed(0)}`);
        break;
      }
    }
    expect(over).toEqual([]);
    // Each house on a lid is one of the map's, which the chunks leave out for it.
    for (const lid of LIDS) expect(houses.filter((h) => inside(lid.spot[0], lid.spot[1], h.p)), lid.name).toHaveLength(1);
  });

  it('on a lid leave the trains a way through under them, and stand on the lid', async () => {
    const terrain = await land(new Set(LIDS.flatMap((l) => [chunkOf(l.p[0], l.p[1]), chunkOf(l.spot[0], l.spot[1])])));
    const ground = (x: number, z: number): number => terrain.drawn(x, z) ?? 0;
    for (const lid of LIDS) {
      const to = new Works(Math.round(lid.spot[0]), Math.round(lid.spot[1])), floor = drawLid(to, net, lid, ground), pts = corners(to);
      const mine = samples.filter((s) => [-3, 0, 3].some((o) => inside(s.x - s.dz * o, s.z + s.dx * o, lid.p as number[])));
      expect(mine.length, lid.name).toBeGreaterThan(3);
      expect(floor).toBe(lidFloor(net, lid));
      // The floor clears the lid of the tube (LID in tracks.ts) everywhere under the house.
      for (const s of mine) expect(floor - s.y, `${lid.name} at ${s.x.toFixed(0)},${s.z.toFixed(0)}`).toBeGreaterThan(6.9);
      // Nothing it draws stands in the way of a train: 1.75 m to either side of the middle of a track, up to 4.2 m over the rails.
      const blocked = pts.filter(([x, y, z]) => samples.some((s) => {
        if (Math.abs(s.x - x) > 4 || Math.abs(s.z - z) > 4) return false;
        const along = (x - s.x) * s.dx + (z - s.z) * s.dz, across = Math.abs((x - s.x) * -s.dz + (z - s.z) * s.dx);
        return Math.abs(along) < 1.1 && across < 1.75 && y > s.y + 0.1 && y < s.y + 4.2;
      }));
      expect(blocked, lid.name).toEqual([]);
    }
  });
});

/** The roads over the open track on bridges of their own, by the middle of the crossing. */
const ROADS_OVER = [
  { name: 'Slemdalsveien at Frøen', at: [-1036, -1954] },
  { name: 'Risløkkveien', at: [4600, -1136] },
  { name: 'Brobekkveien', at: [5565, -1680] },
  { name: 'The cycleway at Vollebekk', at: [5962, -2315] },
  { name: 'Linderudveien', at: [6238, -2541] },
  { name: 'Aasta Hansteens vei', at: [10642, -4811] },
  { name: 'Dronning Margretes vei over the track at Hasle', at: [4008, -792] },
  // WEST: over Kolsåsbanen and Røabanen past Røa (GRADES.roads in tools/metro.mjs).
  { name: 'Høgåsveien over the track at Hauger', at: [-12152, 842] },
  { name: 'Levretoppen over the track at Gjettum', at: [-11548, 1386] },
  { name: 'Vallerveien over the track at Gjettum', at: [-10759, 1036] },
  { name: 'The cycleway and footway over the track at Avløs', at: [-10156, 682] },
  { name: 'The cycleway and footway over the track at Haslum', at: [-8750, 235] },
  { name: 'Bærumsveien over the track at Gjønnes', at: [-8170, 443] },
  { name: 'Bekkestua bru over the track at Bekkestua', at: [-7716, 139] },
  { name: 'The cycleway and footway over the track at Bekkestua', at: [-7772, 162] },
  { name: 'The cycleway and footway over the track at Gjønnes', at: [-8330, 340] },
  { name: 'The cycleway and footway over the track at Ringstabekk', at: [-6807, -171] },
  { name: 'Ringstabekkveien over the track at Ringstabekk', at: [-7048, -190] },
  { name: 'The cycleway and footway over the track at Jar', at: [-6180, -767] },
  { name: 'Bærumsveien over the track at Bjørnsletta', at: [-5512, -857] },
  { name: 'The cycleway and footway over the track at Åsjordet', at: [-4567, -1151] },
  { name: 'The cycleway and footway over the track at Montebello', at: [-3399, -1869] },
  { name: 'Snaret over the track at Eiksmarka', at: [-5866, -3178] },
  // End of WEST.
  // L14: over Holmenkollbanen and Lambertseterbanen (GRADES.roads in tools/metro.mjs).
  { name: 'Heftyebakken over Holmenkollbanen', at: [-2258, -4849] },
  { name: 'Lillevannsveien over Holmenkollbanen at Holmenkollen', at: [-3570, -4616] },
  { name: 'Tomm Murstadbakken over Holmenkollbanen', at: [-3579, -6885] },
  { name: 'The cycleway over Lambertseterbanen at Høyenhall', at: [5066, 1833] },
  { name: 'Traktorveien over Lambertseterbanen', at: [4918, 2063] },
  { name: 'The cycleway over Lambertseterbanen north of Manglerud', at: [4716, 2311] },
  { name: 'The cycleway beside Plogveien at Manglerud, north', at: [4702, 2325] },
  { name: 'Plogveien over Lambertseterbanen at Manglerud', at: [4698, 2329] },
  { name: 'The cycleway beside Plogveien at Manglerud, south', at: [4693, 2334] },
  { name: 'Sognsveien over the track at Ullevål stadion', at: [268, -3192] },
  { name: 'The cycleway over Lambertseterbanen east of Ryen', at: [4344, 2529] },
  { name: 'The cycleway beside Europaveien at Ryen', at: [4296, 2544] },
  { name: 'Europaveien over Lambertseterbanen at Ryen, east', at: [4289, 2546] },
  { name: 'Europaveien over Lambertseterbanen at Ryen, west', at: [4279, 2549] },
  { name: 'The cycleway beside Enebakkveien at Ryen', at: [4228, 2565] },
  { name: 'Enebakkveien over Lambertseterbanen at Ryen', at: [4222, 2567] },
  { name: 'The service road over Lambertseterbanen at Ryen', at: [4164, 2598] },
  { name: 'The cycleway over Lambertseterbanen north of Lambertseter', at: [4580, 4946] },
  { name: 'The cycleway beside Lambertseterveien, north', at: [4603, 5010] },
  { name: 'Lambertseterveien over Lambertseterbanen', at: [4605, 5015] },
  { name: 'The cycleway beside Lambertseterveien, south', at: [4607, 5022] },
  { name: 'The cycleway over Lambertseterbanen south of Lambertseter', at: [4616, 5047] },
  { name: 'The cycleway Hellinga over Lambertseterbanen', at: [4697, 5369] },
  // End of L14.
  // EAST: over lines 2 and 3 east of Tøyen (GRADES.roads in tools/metro.mjs).
  { name: 'The cycleway over the track at Ensjø', at: [3289, 495] },
  { name: 'The cycleway over the tracks at Brynseng, west', at: [4752, 1038] },
  { name: 'The cycleway over the tracks at Brynseng, east', at: [4763, 1040] },
  { name: 'Stordamveien over the track at Hellerud', at: [6146, 813] },
  { name: 'The cycleway beside Stordamveien, south', at: [6151, 808] },
  { name: 'The cycleway beside Stordamveien, north', at: [6142, 819] },
  { name: 'Haugerudhagan over the track at Haugerud', at: [6820, 31] },
  { name: 'The cycleway beside Haugerudhagan, west', at: [6816, 36] },
  { name: 'The cycleway beside Haugerudhagan, east', at: [6824, 28] },
  { name: 'The cycleway over the track at Trosterud', at: [7107, -456] },
  { name: 'The cycleway over the track north of Trosterud', at: [7101, -445] },
  { name: 'Utmarkveien over the track at Oppsal', at: [6535, 3829] },
  { name: 'The cycleway beside Utmarkveien, west', at: [6529, 3831] },
  { name: 'The cycleway beside Utmarkveien, east', at: [6540, 3827] },
  { name: 'The cycleway over the track east of Utmarkveien', at: [6558, 3820] },
  { name: 'The cycleway over the track west of Ulsrud', at: [6639, 3788] },
  { name: 'Ulsrudveien over the track at Ulsrud', at: [6785, 3210] },
  { name: 'The cycleway beside Ulsrudveien, south', at: [6787, 3214] },
  { name: 'The cycleway beside Ulsrudveien, north', at: [6782, 3205] },
  { name: 'Skullerudveien over the track at Skullerud', at: [6305, 5580] },
  { name: 'The cycleway beside Skullerudveien, north', at: [6306, 5573] },
  { name: 'The cycleway beside Skullerudveien, south', at: [6303, 5586] },
  // End of EAST.
] as const;
/** The paths under the open track in short tunnels. */
const PATHS_UNDER = [
  { name: 'The footway under Røabanen at Grini', at: [-5088, -3547] },
  { name: 'The footway under Sognsvannsbanen at Nordberg', at: [1356, -3751] },
  { name: 'The footway under Sognsvannsbanen at Kringsjå', at: [380, -5103] },
  { name: 'The footway under Sognsvannsbanen at Holstein', at: [627, -4727] },
  { name: 'The footway under Sognsvannsbanen below Holstein', at: [822, -4578] },
  { name: 'Ammerudtunnelen, the track under Grorudbanen', at: [8232, -4668] },
  // Røabanen on Kartverket's ground runs on a bank at Borgen and Holmen (tools/roabanen.mjs).
  { name: 'The footway under Røabanen at Borgen', at: [-1709, -1773] },
  { name: 'The footway under Røabanen at Holmen', at: [-3452, -3108] },
  // WEST: under Kolsåsbanen and Røabanen past Røa (tools/metrobridges.mjs).
  { name: 'The cycleway under Kolsåsbanen at Hauger', at: [-12390, 733] },
  { name: 'The footway under Kolsåsbanen at Gjettum', at: [-11109, 1142] },
  { name: 'The footway under Kolsåsbanen at Haslum', at: [-9501, 265] },
  { name: 'The cycleway under Kolsåsbanen at Gjønnes', at: [-8585, 232] },
  { name: 'The footway under Kolsåsbanen at Haslum', at: [-9246, 395] },
  { name: 'The cycleway under Kolsåsbanen at Ringstabekk', at: [-6591, -253] },
  { name: 'The footway under Kolsåsbanen at Bjørnsletta', at: [-5300, -843] },
  { name: 'The footway under Kolsåsbanen at Jar', at: [-5716, -903] },
  { name: 'The footway under Kolsåsbanen at Bjørnsletta', at: [-5134, -955] },
  { name: 'The footway under Kolsåsbanen at Ullernåsen', at: [-4037, -1439] },
  { name: 'The footway under Kolsåsbanen at Montebello', at: [-3483, -1775] },
  { name: 'The cycleway under Røabanen at Lijordet', at: [-6206, -2599] },
  // End of WEST.
  // L14: under Holmenkollbanen (tools/metrobridges.mjs).
  { name: 'The cycleway under Holmenkollbanen at Gaustad', at: [-997, -3046] },
  { name: 'The footway under Holmenkollbanen at Holmenkollen', at: [-3671, -4672] },
  // End of L14.
  // EAST: under Østensjøbanen (tools/metrobridges.mjs).
  { name: 'The footway under Østensjøbanen at Godlia', at: [6041, 1310] },
  // End of EAST.
] as const;
const keysOf = (box: readonly number[]): string[] => [chunkOf(box[0], box[1]), chunkOf(box[2], box[1]), chunkOf(box[0], box[3]), chunkOf(box[2], box[3])];

describe('roads over the open track', () => {
  it('each have a deck with parapets over the track, high enough over the rails for a train', () => {
    expect(OVER_PLACES.map((p) => p.road.over.name).sort()).toEqual(ROADS_OVER.map((r) => r.name).sort());
    for (const p of OVER_PLACES) {
      const d = p.deck, name = p.road.over.name;
      expect(DECKS.some((q) => q.plan === p.road.deck), name).toBe(true);
      expect(d.plan.rails?.every((r) => r !== 'none'), name).toBe(true);
      // Every sample of open track under the span: its rails 4.5 m or more under the underside, wherever the deck reaches over it.
      let under = 0;
      for (const s of samples) {
        if (s.tunnel) continue;
        const f = d.find(s.x, s.z, d.beam); if (!f) continue;
        expect(d.open(f.s), `${name}: track at ${s.x.toFixed(0)},${s.z.toFixed(0)} under the deck where it lies on the land`).toBe(true);
        expect(f.y - d.thick - s.y, `${name} over edge ${s.edge} at ${s.x.toFixed(0)},${s.z.toFixed(0)}`).toBeGreaterThanOrEqual(4.5);
        under++;
      }
      expect(under, name).toBeGreaterThan(3);
    }
  });

  it('meet the land at their ends without a step, and the track lies on the floor of its cutting under them, between walls clear of the trains', async () => {
    const terrain = await land(new Set(OVER_PLACES.flatMap((p) => keysOf(p.site.box))));
    const ground = (x: number, z: number): number => landAt(x, z, terrain.drawn(x, z) ?? 0);
    const steps: string[] = [], off: string[] = [], near: string[] = [], onto = new Set<string>();
    for (const p of OVER_PLACES) {
      const d = p.deck, name = p.road.over.name;
      for (const s of [0, d.length]) for (const o of [-0.6, 0, 0.6]) {
        const q = d.at(s), x = q.x - q.dz * o * q.l + q.dx * (s ? 0.5 : -0.5), z = q.z + q.dx * o * q.r + q.dz * (s ? 0.5 : -0.5), end = `${name} at ${s ? 'its end' : 'its start'}`;
        // Against the land; but a way that branches off on another's deck, with the land far under both, meets that deck there, as high as it.
        let g = ground(x, z);
        if (Math.abs(g - q.y) > 0.2) { const other = OVER_PLACES.map((r) => (r === p ? undefined : r.deck.find(x, z))).find((f) => f); if (other) { onto.add(end); g = other.y; } }
        if (Math.abs(g - q.y) > 0.2) steps.push(`${end}: ${(g - q.y).toFixed(2)} m`);
      }
      if (!p.cut) continue;
      const box = p.site.box, inBox = (x: number, z: number): boolean => x > box[0] + 12 && x < box[2] - 12 && z > box[1] + 12 && z < box[3] - 12;
      for (const s of samples) if (!s.tunnel && inBox(s.x, s.z) && p.cut.deck.find(s.x, s.z) && Math.abs(ground(s.x, s.z) - s.y) > 0.25) off.push(`${name}: rails at ${s.x.toFixed(0)},${s.z.toFixed(0)} ${(ground(s.x, s.z) - s.y).toFixed(2)} m off the floor`);
      const to = new Works(Math.round(p.road.over.at[0]), Math.round(p.road.over.at[1]));
      drawCut(to, new Mesher(0, 0), p.cut); drawDeck(to, d, ground);
      for (const [x, y, z] of corners(to)) for (const s of beside(x, z)) {
        if (Math.abs(s.x - x) > 3 || Math.abs(s.z - z) > 3) continue;
        const along = (x - s.x) * s.dx + (z - s.z) * s.dz, across = Math.abs((x - s.x) * -s.dz + (z - s.z) * s.dx);
        if (Math.abs(along) < 1.1 && across < 2.1 && y > s.y + 0.1 && y < s.y + 4.2) near.push(`${name}: ${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)} by edge ${s.edge}`);
      }
    }
    expect([...onto].sort()).toEqual(['The cycleway over the tracks at Brynseng, east at its start']);
    expect(steps).toEqual([]);
    expect(off).toEqual([]);
    expect([...new Set(near)]).toEqual([]);
  });
});

// Two crossings in a row over the island platform: the land of the first once lay under the footbridge's deck without its cutting, 5 m over both tracks.
describe('the tracks at Bekkestua', () => {
  it('leave no land over the rails at Bekkestua, where the bridge and the footbridge stand close together over an island platform', async () => {
    const at = OVER_PLACES.filter((p) => p.road.over.at[0] < -7600 && p.road.over.at[0] > -7850); expect(at.length).toBe(2);
    const box = at.map((p) => p.site.box).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] as const);
    const terrain = await land(new Set(keysOf(box))), high: string[] = [], seen = new Set<number>(); let looked = 0;
    net.edges.forEach((e, i) => {
      if (!e.metro && !e.third || e.tunnel || e.bridge) return;
      for (let k = 1; k < e.y.length; k++) for (let t = 0; t < 1; t += 0.25) {
        const ux = e.p[2 * k] - e.p[2 * k - 2], uz = e.p[2 * k + 1] - e.p[2 * k - 1], l = Math.hypot(ux, uz) || 1, y = e.y[k - 1] + (e.y[k] - e.y[k - 1]) * t;
        for (const side of [-0.72, 0, 0.72]) {
          const x = e.p[2 * k - 2] + ux * t - (uz / l) * side, z = e.p[2 * k - 1] + uz * t + (ux / l) * side; if (x < box[0] || x > box[2] || z < box[1] || z > box[3]) continue;
          looked++; seen.add(i); const up = landAt(x, z, terrain.drawn(x, z) ?? 0) - y; if (up > 0.055) high.push(`edge ${i} at ${x.toFixed(0)},${z.toFixed(0)}: ${up.toFixed(2)} m over it`); // the top of a rail
        }
      }
    });
    expect(seen.size).toBeGreaterThanOrEqual(2); expect(looked).toBeGreaterThan(1500);
    expect([...new Set(high)]).toEqual([]);
  });
  it('nor over those of the trams\' own tracks there and at Jar, all the way to the buffers', async () => {
    const own = net.edges.flatMap((e, i) => (e.metro && !e.third && !e.tunnel && Math.max(...e.p.filter((_, k) => k % 2 === 0)) < -6150 ? [i] : [])); expect(own.length).toBeGreaterThanOrEqual(7);
    const keys = new Set(own.flatMap((i) => { const { p } = net.edges[i], xs = p.filter((_, k) => k % 2 === 0), zs = p.filter((_, k) => k % 2 === 1); return keysOf([Math.min(...xs) - 10, Math.min(...zs) - 10, Math.max(...xs) + 10, Math.max(...zs) + 10]); }));
    const terrain = await land(keys), high: string[] = [], low: string[] = [];
    const bank = new Bank(net); digging((x, z) => bank.floor(x, z)); // as world.ts has it: the trams' track at Bekkestua lies on one
    for (const i of own) {
      const e = net.edges[i];
      for (let k = 1; k < e.y.length; k++) for (let t = 0; t < 1; t += 0.25) {
        const ux = e.p[2 * k] - e.p[2 * k - 2], uz = e.p[2 * k + 1] - e.p[2 * k - 1], l = Math.hypot(ux, uz) || 1, y = e.y[k - 1] + (e.y[k] - e.y[k - 1]) * t;
        for (const side of [-0.72, 0, 0.72]) {
          const x = e.p[2 * k - 2] + ux * t - (uz / l) * side, z = e.p[2 * k - 1] + uz * t + (ux / l) * side, up = landAt(x, z, terrain.drawn(x, z) ?? 0) - y;
          if (up > 0.055) high.push(`edge ${i} at ${x.toFixed(0)},${z.toFixed(0)}: ${up.toFixed(2)} m over it`);
          if (up < -0.35) low.push(`edge ${i} at ${x.toFixed(0)},${z.toFixed(0)}: ${(-up).toFixed(2)} m under it`);
        }
      }
    }
    digging(() => undefined);
    expect([...new Set(high)]).toEqual([]); expect([...new Set(low)]).toEqual([]);
  });
});

describe('paths under the open track', () => {
  it('each pass under it in a tunnel with room to walk, under the bed of the track', async () => {
    expect(UNDER_PLACES.map((p) => p.under.name).sort()).toEqual(PATHS_UNDER.map((r) => r.name).sort());
    const terrain = await land(new Set(UNDER_PLACES.flatMap((p) => keysOf(p.site.box))));
    const ground = (x: number, z: number): number => landAt(x, z, terrain.drawn(x, z) ?? 0);
    for (const p of UNDER_PLACES) {
      const { cut } = p, name = p.under.name;
      expect(cut.plan.clear, name).toBeGreaterThanOrEqual(2.5);
      expect(cut.plan.covered).toHaveLength(1);
      // Every rail over the path's line lies over its tunnel, with its bed over the roof.
      let over = 0;
      for (const s of samples) {
        if (s.tunnel) continue;
        const f = cut.deck.find(s.x, s.z, 1.5); if (!f) continue;
        over++;
        expect(cut.covers(f.s), `${name}: track at ${s.x.toFixed(0)},${s.z.toFixed(0)} over the open cutting`).toBe(true);
        expect(s.y - (f.y + cut.plan.clear), `${name}: rails at ${s.x.toFixed(0)},${s.z.toFixed(0)} over the roof`).toBeGreaterThan(0.5);
      }
      expect(over, name).toBeGreaterThan(3);
      // One walks through on its floor, which is never steeper than a ramp, and the land lies over its roof all along it.
      const l = cut.deck.stations;
      for (let i = 1; i < l.length; i++) expect(Math.abs(l[i].y - l[i - 1].y) / (l[i].s - l[i - 1].s), `${name} at ${l[i].s.toFixed(0)} m`).toBeLessThan(0.1);
      for (const q of l) if (cut.covers(q.s)) {
        expect(below(q.x, q.z, q.y + 0.2), `${name}: the floor at ${q.s.toFixed(0)} m`).toBeCloseTo(q.y, 1);
        expect(ground(q.x, q.z) - q.y, `${name}: land over the roof at ${q.s.toFixed(0)} m`).toBeGreaterThan(cut.plan.clear + 0.1);
      }
    }
  });
});

describe('tracks side by side at different heights', () => {
  it('lie on Kartverket\'s ground at Frøen and by Hasle, over each other where they cross, between walls clear of the trains', async () => {
    expect(LEVEL_PLACES.map((p) => p.level.name)).toEqual(['Majorstuen to Frøen', 'Hasle to Økern', 'Stovner', 'Helsfyr to Brynseng', 'Hellerud']);
    // Where the tracks cross, with room for a train under the deck; and the rails some metres apart in height, as Kartverket has them.
    // The rails of the highest or the lowest track within 6 m of a place: the edges are numbered afresh whenever a line is added to the map.
    const at = (high: boolean, x: number, z: number): number => {
      const l = samples.filter((s) => Math.hypot(s.x - x, s.z - z) < 6), edges = [...new Set(l.map((s) => s.edge))];
      const y = edges.map((e) => l.filter((s) => s.edge === e).reduce((m, s) => (Math.hypot(s.x - x, s.z - z) < Math.hypot(m.x - x, m.z - z) ? s : m)).y);
      expect(y.length, `track at ${x},${z}`).toBeGreaterThan(0);
      return high ? Math.max(...y) : Math.min(...y);
    };
    // Holmenkollbanen's bridges over Sognsvannsbanen by Frøen, and Røabanen's over Sognsvannsbanen and the Ring by Majorstuen.
    for (const [x, z] of [[-1053, -1806], [-1057, -1816], [-1030, -1643], [-1037, -1646]] as const) expect(at(true, x, z) - at(false, x, z), `over at ${x},${z}`).toBeGreaterThan(5.55);
    expect(at(true, -1040, -1770) - at(false, -1052, -1770)).toBeGreaterThan(3); // Holmenkollbanen on its bank over Sognsvannsbanen by Frøen
    expect(at(true, 4024, -811) - at(false, 4026, -822)).toBeGreaterThan(2.5); // Lørenbanen out of its tunnel under Grorudbanen by Hasle
    expect(Math.abs(at(false, 4123, -953) - 82)).toBeLessThan(0.5); // and the rails at the portal at Økern as low as they really are, under the road
    let walls = 0, floors = 0;
    const off: string[] = [], near: string[] = [], over: string[] = [];
    for (const p of LEVEL_PLACES) {
      const b = p.site.box, terrain = await land(new Set([b[0], b[2]].flatMap((x) => [b[1], b[3]].map((z) => chunkOf(x, z))))), ground = (x: number, z: number): number => landAt(x, z, terrain.drawn(x, z) ?? 0);
      // The rails on the floor of their cutting.
      for (const s of samples) {
        if (s.tunnel || net.edges[s.edge].bridge || !p.cuts.some((c) => c.deck.find(s.x, s.z))) continue;
        floors++; if (Math.abs(ground(s.x, s.z) - s.y) > 0.25) off.push(`${p.level.name}: rails at ${s.x.toFixed(0)},${s.z.toFixed(0)} ${(ground(s.x, s.z) - s.y).toFixed(2)} m off the floor`);
      }
      // No wall where a train goes.
      const to = new Works(Math.round((b[0] + b[2]) / 2), Math.round((b[1] + b[3]) / 2));
      for (const c of p.cuts) drawCut(to, new Mesher(0, 0), c);
      walls += to.stone.pos.length / 9;
      for (const [x, y, z] of corners(to)) for (const s of beside(x, z)) {
        if (s.tunnel || Math.abs(s.x - x) > 3 || Math.abs(s.z - z) > 3) continue; // a train in a tunnel is in its tube
        const along = (x - s.x) * s.dx + (z - s.z) * s.dz, across = Math.abs((x - s.x) * -s.dz + (z - s.z) * s.dx);
        // Between tracks at about one height their floors meet in a strip, as low as a cable trough beside the track.
        if (!(Math.abs(along) < 1.1 && across < 2.1 && y > s.y + 0.45 && y < s.y + 4.2)) continue;
        // Where two tracks run too close for a wall that clears both (4.4 m) at heights further apart, as just past the switch west of
        // Majorstuen, whose heights its scenery keeps, the low step between their floors cannot be so far from both: there only.
        const tight = samples.some((o) => o.edge !== s.edge && !o.tunnel && !net.edges[o.edge].bridge && Math.hypot(o.x - s.x, o.z - s.z) < 4.5 && Math.hypot(o.x - s.x, o.z - s.z) > 0.5 && Math.abs(o.y - s.y) > 0.45);
        if (tight && x > -1012 && x < -995 && z > -1608 && z < -1590) continue;
        near.push(`${p.level.name}: ${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)} by edge ${s.edge}`);
      }
      // Nor land drawn over any rails on the ground in it, by it or by any other place whose box reaches in (ground.ts draws each whole).
      for (const s of samples) {
        if (s.tunnel || net.edges[s.edge].bridge || s.x < b[0] + 15 || s.x > b[2] - 15 || s.z < b[1] + 15 || s.z > b[3] - 15) continue;
        for (const o of SITES) if (o.has(s.x, s.z)) { const y = o.floor(s.x, s.z)?.y ?? o.surface(s.x, s.z, terrain.drawn(s.x, s.z) ?? 0); if (y > s.y + 0.3) over.push(`${p.level.name}: land ${(y - s.y).toFixed(2)} m over the rails of edge ${s.edge} at ${s.x.toFixed(0)},${s.z.toFixed(0)}`); }
      }
    }
    expect(over).toEqual([]);
    expect(floors).toBeGreaterThan(400);
    expect(walls).toBeGreaterThan(500);
    expect(off).toEqual([]);
    expect([...new Set(near)]).toEqual([]);
  });
});

describe('the track under the roads', () => {
  it('dips under them no steeper than 7 %', () => {
    const steep: string[] = [];
    net.edges.forEach((e, i) => {
      if (!e.third || e.own) return;
      const h = e.length / (e.y.length - 1), w = Math.max(1, Math.round(10 / h));
      for (let k = w; k < e.y.length; k++) {
        const x = e.p[2 * k], z = e.p[2 * k + 1];
        if (!ROADS_OVER.some((r) => r.name !== 'Dronning Margretes vei over the track at Hasle' && Math.hypot(r.at[0] - x, r.at[1] - z) < 300)) continue; // no dip under that one
        const g = Math.abs(e.y[k] - e.y[k - w]) / (w * h); if (g > 0.0705) steep.push(`edge ${i} at ${x.toFixed(0)},${z.toFixed(0)}: ${(g * 100).toFixed(1)} %`);
      }
    });
    expect(steep).toEqual([]);
  });
});

describe('what the van and the walker bump into', () => {
  it('the abutments and the houses on lids, once drawn', async () => {
    const real = globalThis.fetch;
    globalThis.fetch = (async (url: string) => ({ ok: true, json: async () => JSON.parse(readFileSync(`public/${url.replace(/^\//, '')}`, 'utf8')) })) as unknown as typeof fetch;
    try {
      const m = new MetroStructures(net), lid = LIDS.find((l) => /Offices over the west portal at Røa/.test(l.name))!;
      expect(m.solids.length).toBeGreaterThan(LIDS.length);
      // Far off until made, so that nothing takes them in empty.
      for (const o of m.solids) expect((o as THREE.Mesh).geometry.boundingSphere!.center.x).toBeGreaterThan(1e6);
      const at = new THREE.Vector3(lid.spot[0], 0, lid.spot[1]), floor = lidFloor(net, lid), mx = (lid.p[0] + lid.p[2]) / 2, mz = (lid.p[1] + lid.p[3]) / 2;
      // The house's own walls: somebody at the middle of one of them, at its floor, meets it, once it has been drawn.
      let walls = new Walls();
      for (let i = 0; i < 300 && !walls.touch(mx, mz, 0.4, floor + 0.5, floor + 2); i++) {
        m.update(at); await new Promise((r) => setTimeout(r, 10));
        walls = new Walls();
        for (const o of m.solids) { const g = (o as THREE.Mesh).geometry, p = g.getAttribute('position'); if (p) walls.addShape(o, p.array, g.index?.array, o.matrixWorld.elements); }
      }
      expect(walls.touch(mx, mz, 0.4, floor + 0.5, floor + 2), lid.name).toBeDefined();
      // and nowhere does it stand in the train's way: along the track under it, at the train's height, there is nothing.
      const mine = samples.filter((s) => inside(s.x, s.z, lid.p as number[]));
      expect(mine.length).toBeGreaterThan(3);
      for (const s of mine) expect(walls.touch(s.x, s.z, 1.2, s.y + 0.3, s.y + 3.8), `${s.x.toFixed(0)},${s.z.toFixed(0)}`).toBeUndefined();
    } finally { globalThis.fetch = real; }
  });
});
