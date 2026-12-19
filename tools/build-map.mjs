// Bakes data/raw into public/map/network.json and public/map/chunks/*.json (formats: src/map.ts).
import { mkdir, readFile, readdir, rename, unlink, writeFile } from 'node:fs/promises';
import { area, geometry, inside, loadOsm } from './osm.mjs';
import { ahead, buildChains, buildGraph, smoothHeights, smoothPlan } from './track.mjs';
import { DEPOT_WAYS, addLimits, buildDepots, buildSignals, buildStops, depotSites } from './railway.mjs';
import { buildWorld, heightGrid, heightOf } from './world.mjs';

const t0 = Date.now();
const log = (...a) => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(5)} s `, ...a);
const save = async (file, data) => { // readers never see half a file
  const text = JSON.stringify(data);
  await writeFile(`${file}.tmp`, text);
  await rename(`${file}.tmp`, file);
  return text.length;
};

const osm = await loadOsm(), geo = geometry(osm.index), heights = heightGrid(JSON.parse(await readFile('data/raw/heights.json', 'utf8')));
log(`${osm.tiles.length} tiles, ${osm.index.size} elements`);

// The Briskeby line, line 11's own, is being rebuilt until 2027. Its missing middle is laid already here, or the track would end in the street.
for (const w of osm.index.values()) if (w.tags?.railway === 'construction' && w.tags.construction === 'tram' && w.tags.name === 'Briskebylinjen') w.tags = { ...w.tags, railway: 'tram' };

// Where the OSM route relations (March 2026) no longer match the service. A fresh fetch keeps these.
const CORRECTIONS = [
  // Lines 17 and 18 end at Gaustadalléen (per the user, December 2026); the relations say Rikshospitalet but stop at Universitetet Blindern.
  { routes: [3259479, 1071153], to: 'Gaustadalléen', ways: [988746157, 988746155], stops: [1334088009, 739929954] },
  { routes: [2921904, 2921903], from: 'Gaustadalléen', ways: [988746154, 988746156], stops: [1334087987, 450943347] },
  // Line 13 ends at Øraker (per the user, December 2026); the relations turn in the loop at Lilleaker, which is now tagged disused.
  { routes: [3449391], to: 'Øraker', ways: [988450215, 237581816, 1577653346], stops: [1256054289] },
  { routes: [3201249], from: 'Øraker', drop: [988450216, 136441883], ways: [67829520, 988450214], stops: [262560129] },
  // Jomfrubråten is served towards the city only (per the user, December 2026); the relations leave it out.
  { routes: [3449391, 1071169], stops: [1242392676], after: 'Sportsplassen' },
];
osm.routes = osm.routes.map((route) => CORRECTIONS.filter((c) => c.routes.includes(route.id)).reduce((r, fix) => {
  const { from = r.tags.from, to = r.tags.to, ways = [], drop = [], after } = fix;
  const members = r.members.filter((m) => !(m.type === 'way' && m.role === '' && drop.includes(m.ref)));
  const extra = [...ways.map((ref) => ({ type: 'way', ref, role: '' })), ...fix.stops.map((ref) => ({ type: 'node', ref, role: 'stop' }))];
  let at = fix.to ? members.length : 0; // a new terminus goes on the end it belongs to
  if (after) {
    at = members.findIndex((m) => m.role.startsWith('stop') && osm.index.get(`node/${m.ref}`)?.tags?.name === after) + 1;
    if (!at) throw new Error(`Route ${r.id} has no stop ${after}`);
    if (members[at]?.role.startsWith('platform')) at++;
  }
  return { ...r, tags: { ...r.tags, from, to, name: `${r.tags.ref} ${from} → ${to}` }, members: [...members.slice(0, at), ...extra, ...members.slice(at)] };
}, route));
// Line 15 runs in place of 11 while the Briskeby line is rebuilt (Ruter's timetable from 5 January 2026; SL18s may not use
// the Briskeby line, D02421 part 8). OSM has no relation for it: it is line 12 with the stretch between two stops taken from 13.
const splice = (base, via, id, [a, b]) => {
  const part = (route) => {
    const ways = route.members.filter((m) => m.type === 'way' && m.role === ''), rest = route.members.filter((m) => !ways.includes(m));
    const way = (stop) => ways.findIndex((w) => osm.index.get(`way/${w.ref}`)?.nodes.includes(stop)), at = (stop) => rest.findIndex((m) => m.ref === stop && m.role.startsWith('stop'));
    if ([way(a), way(b), at(a), at(b)].includes(-1)) throw new Error(`Route ${route.id} does not call at ${a} and ${b}`);
    return { ways, rest, way, at };
  };
  const p = part(base), q = part(via);
  return { ...base, id, tags: { ...base.tags, ref: '15', name: `15 ${base.tags.from} → ${base.tags.to}` }, members: [
    ...p.rest.slice(0, p.at(a)), ...q.rest.slice(q.at(a), q.at(b)), ...p.rest.slice(p.at(b)),
    ...p.ways.slice(0, p.way(a)), ...q.ways.slice(q.way(a), q.way(b)), ...p.ways.slice(p.way(b)),
  ] };
};
{
  const route = (id) => osm.routes.find((r) => r.id === id);
  osm.routes = [...osm.routes.filter((r) => r.tags.ref !== '11'), splice(route(3221098), route(3201249), 15.1, [338425780, 1100442073]), splice(route(3221099), route(3449391), 15.2, [4703406041, 1180687348])];
}
// Modelled by hand in src/world. `h` is a rough overall height; the models use their own sources.
const LANDMARKS = [{ id: 'radhuset', way: 24900009, h: 66 }, { id: 'stortinget', way: 29132806, h: 22 }, { id: 'nationaltheatret', way: 4368869, h: 15 },
  // Around Jernbanetorget (src/world/jernbanetorget.ts).
  { id: 'trafikanten', way: 266134986, h: 30 }, { id: 'ostbanehallen', way: 131419741, h: 18 }, { id: 'ostbanestasjon', way: 352083938, h: 18 }, { id: 'byporten', way: 266134984, h: 25 }, { id: 'oslo-s', way: 4390875, h: 15 },
  // src/world/areas/karljohan.ts
  { id: 'slottet', relation: 12267199, h: 24 }, { id: 'domus-media', way: 5004366, h: 18 }, { id: 'domus-academica', relation: 13943077, h: 16 }, { id: 'domus-bibliotheca', way: 5004360, h: 16 }, { id: 'nasjonalgalleriet', way: 31106819, h: 20 }, { id: 'historisk-museum', way: 31106820, h: 24 },
  // src/world/areas/vestbanen.ts
  { id: 'nasjonalmuseet', relation: 13920125, h: 20 }, { id: 'nobels-fredssenter', way: 24900008, h: 16 }, { id: 'aker-brygge', way: 92647224, h: 24 }, { id: 'nasjonalbiblioteket', way: 25409857, h: 22 }, { id: 'majorstuhuset', way: 24032662, h: 20 },
  // src/world/areas/bjorvika.ts
  { id: 'operahuset', way: 810259696, h: 32 }, { id: 'munch', way: 545260792, h: 58 }, { id: 'deichman', way: 621094378, h: 28 }, { id: 'oslo-atrium', way: 108228376, h: 31 }, { id: 'barcode-klp', way: 135175595, h: 67 }, { id: 'barcode-deg8', way: 131315901, h: 46 }, { id: 'barcode-deloitte', way: 273891730, h: 64 }, { id: 'barcode-deg16', way: 135175594, h: 71 }, { id: 'barcode-mad', way: 273891731, h: 51 }, { id: 'barcode-dnb-a', way: 141942216, h: 64 }, { id: 'barcode-dnb-b', way: 141942217, h: 56 }, { id: 'barcode-dnb-c', way: 135175593, h: 56 }, { id: 'plaza', way: 1509499373, h: 117 },
  // src/world/areas/stortorvet.ts
  { id: 'domkirken', way: 33204291, h: 55 }, { id: 'basarene-1', way: 112087237, h: 10 }, { id: 'basarene-2', way: 112087239, h: 10 }, { id: 'basarene-3', way: 112087252, h: 10 }, { id: 'basarene-4', way: 112087259, h: 8 }, { id: 'glasmagasinet', way: 669529743, h: 24 }, { id: 'borsen', way: 4394538, h: 16 }, { id: 'paulus-kirke', way: 113067814, h: 55 }, { id: 'gamlebyen-kirke', way: 557799193, h: 30 }, { id: 'ekebergrestauranten', way: 115901265, h: 12 },
  // src/world/areas/bigdipper.ts: two houses in one outline, the record shop Big Dipper in the one to the south
  { id: 'mollergata-3', way: 107166460, h: 25 },
];
// The houses and kiosks along Karl Johans gate (src/world/areas/karljohansgate/houses.ts knows them by these numbers), as high as they
// would have been in the world: how built-up a place is goes by that.
const STREET = {
  way: [111845745, 111845772, 111845764, 111845741, 111851434, 111853222, 669513105, 669513094, 112089126, 112089117, 112089120, 112089133, 112089115, 112087250, 112087254, 112087245, 112087247, 619758008, 112089427, 112089421,
    112507914, 669476330, 112509661, 112509646, 112509649, 669476310, 112500582, 112500575, 112500566, 112495453, 112495391, 112495428, 112495411, 111830206, 111830208, 980237644, 1040907151],
  relation: [13931030, 13943073, 9313000, 9312397, 7008092, 9312995, 9313003, 8593888, 9313004, 9312413, 9312402, 7008088],
};
const PART = 1041933866; // the higher part of Arkaden, drawn inside the outline of the whole
for (const [type, list] of Object.entries(STREET)) for (const n of list) {
  const e = osm.index.get(`${type}/${n}`);
  LANDMARKS.push({ id: `kj-${n}`, [type]: n, h: Math.round(heightOf(e, area(geo.polygons(e)[0].outer)) * 10) / 10 });
}

// ---------- railway ----------
const sites = depotSites(osm.index, geo);
const halls = sites.flatMap((d) => d.buildings.filter((b) => b.hall).map((b) => b.outer));
const graph = buildGraph(osm, geo, (way) => sites.find((d) => d.owns(way))?.id, heights.covered);
const { edges, paths, nodeIds } = graph;
const plan = smoothPlan(edges, nodeIds.length);
const nodeY = smoothHeights(edges, nodeIds.length, heights.at, heights.track, (x, z) => halls.some((h) => inside([x, z], h)));
for (const [i, e] of edges.entries()) { // normal direction: what the lines do, else what OSM says
  const dirs = new Set(paths.flatMap((p) => p.filter((l) => l.edge === i).map((l) => l.dir)));
  const tags = new Set(e.segs.map(({ way, d }) => ({ forward: d, backward: -d })[way.tags['railway:preferred_direction']] ?? 0));
  const said = dirs.size ? dirs : tags;
  e.way = said.size === 1 ? [...said][0] : 0;
}
const chains = buildChains(edges);
const { stops, lines, notes } = buildStops(osm, geo, graph);
addLimits(edges, chains, osm.index, geo);
const signals = buildSignals(edges, chains, stops, osm.index, geo);
const { depots, notes: depotNotes } = buildDepots(edges, sites);
log(`track solved, ${edges.length} edges, moved at most ${plan.moved.toFixed(2)} m from OSM`);

// ---------- world ----------
const landmarks = LANDMARKS.map((l) => ({ ...l, shape: geo.polygons(osm.index.get(l.relation ? `relation/${l.relation}` : `way/${l.way}`))[0] }));
// Big Dipper's floor as a fine net of points, in the frame of src/world/areas/bigdipper/place.ts.
const shopFloor = Array.from({ length: 11 * 20 }, (_, i) => { const u = i % 11, v = Math.floor(i / 11); return [969.2 + 0.6273 * u - 0.7788 * v, 538.6 - 0.7788 * u - 0.6273 * v]; });
const world = buildWorld({ osm, geo, edges, heights, skip: new Set([...DEPOT_WAYS, PART, ...LANDMARKS.map((l) => l.relation ?? l.way)]), yards: sites.flatMap((d) => (d.ring ? [d.ring] : [])), cellars: [{ y: 12.6, ring: shopFloor }] });
const round = (v) => Math.round(v * 10) / 10, ring = (r) => r.slice(0, -1).flatMap(([x, z]) => [round(x), round(z)]);

const link = ({ edge, dir }) => ({ edge, dir });
const network = {
  edges: edges.map((e) => ({
    a: e.a, b: e.b, length: e.length, p: e.xz.flat(), y: e.y, limits: e.limits, way: e.way, lines: e.lines,
    depot: e.depot, tunnel: e.tunnel || undefined, bridge: e.bridge || undefined, next: { a: e.next.a.map(link), b: e.next.b.map(link) },
  })),
  nodes: plan.nodes.map(([x, z], i) => ({ x, y: nodeY[i], z })),
  stops, lines, depots, signals,
  landmarks: landmarks.map(({ id, h, shape }) => ({ id, p: ring(shape.outer), o: shape.holes.map(ring), h, y: round(world.groundUnder(shape.outer)) })),
  chunks: [...world.chunks.keys()], chunkSize: world.chunkSize,
};
await mkdir('public/map/chunks', { recursive: true });
let bytes = 0, largest = 0;
for (const [key, chunk] of world.chunks) { const n = await save(`public/map/chunks/${key}.json`, chunk); bytes += n; largest = Math.max(largest, n); }
const size = await save('public/map/network.json', network);
for (const f of await readdir('public/map/chunks')) if (!world.chunks.has(f.replace('.json', ''))) await unlink(`public/map/chunks/${f}`); // left over from an earlier build
log(`network.json ${(size / 1e6).toFixed(2)} MB, ${network.chunks.length} chunks, ${(bytes / 1e6).toFixed(1)} MB, largest ${(largest / 1e3).toFixed(0)} kB`);

// ---------- report ----------
const km = edges.reduce((a, e) => a + e.length, 0) / 1000, facing = edges.flatMap((e) => ['a', 'b'].map((n) => e.next[n].length > 1)).filter(Boolean).length;
console.log(`${km.toFixed(1)} km of track, ${edges.length} edges, ${nodeIds.length} nodes, ${facing} facing points, ${chains.length} through tracks, ${signals.length} signals, ${stops.length} stop sites (${stops.filter((s) => !s.lines.length).length} unserved)`);
for (const l of lines) for (const d of l.dirs) {
  const bad = d.path.slice(1).filter((p, i) => !ahead(edges, d.path[i]).some((n) => n.edge === p.edge && n.dir === p.dir)).length;
  console.log(`  ${l.id} ${d.from} > ${d.to}: ${(d.length / 1000).toFixed(1)} km, ${d.stops.length} stops, ${d.path.length} edges, ${bad} impossible moves`);
}
for (const n of [...notes, ...depotNotes, ...world.notes]) console.log(' ', n);
log('done');
