// The land under the metro's bridges (src/world/metro/bridges/): the map knows its heights every 50 m only, and lays the land at the rails
// there, so that the roads and paths under the bridges would cross the track on the level. For each bridge of the laid metro: the bare ground
// every 5 m round it, the roads and paths that pass under it with the height of the ground along them every 2 m, and the rails of the map
// there, written to src/world/metro/bridges/survey.ts. Heights: Kartverket, hoydedata.no dtm1 (CC BY 4.0), fetched once into
// data/raw/metro-bridges-dtm1.json; ways: OpenStreetMap (ODbL). Run from the root, after the map is built: node tools/metrobridges.mjs
// The same for the roads that cross the open track on bridges of their own (GRADES.roads in tools/metro.mjs, and Dronning Margretes vei),
// with dom1 along each road, the height of its surface on the bridge, and for the paths that pass under the track in short tunnels (UNDER).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { GRADES, LEVELS, levelGround, lifted } from './metro.mjs';
import { dense, keepAlong, keepGrid, measure, sample as once } from './heights1m.mjs';
/**
 * Kartverket's service is at times busy for a minute: then it is asked again. If it stays away, dtm1 heights come from the 5 m grids
 * fetched already, between their points, where one covers every point asked for: marked as estimates, and asked for again by the next run.
 */
async function sample(kind, pts) {
  for (let t = 0; ; t++) {
    try { return await once(kind, pts); } catch (e) {
      const known = kind === 'dtm1' ? pts.map(([x, z]) => fetched(x, z)) : [];
      if (t === 3 && known.length && known.every((v) => v !== undefined)) { console.log(`  Kartverket away: ${pts.length} heights from the grids fetched already`); return Object.assign(known, { estimate: true }); }
      if (t === 5) throw e;
      console.log(`  Kartverket busy, asking again in 20 s (${e.message.slice(0, 40)})`); await new Promise((r) => setTimeout(r, 20000));
    }
  }
}
/** Asks for heights of one kind, all of them numbers. */
const ask = (kind) => (pts) => measure(kind, pts, sample);
/** dtm1 at a point from a grid fetched already, if one covers it. */
function fetched(x, z) {
  for (const [key, v] of Object.entries(raw.sites)) {
    const [x0, z0, n, nz = n] = key.replace(/^(over|under) /, '').split(',').map(Number), i = (x - x0) / 5, j = (z - z0) / 5;
    if (!v.grid || i < 0 || j < 0 || i >= n - 1 || j >= nz - 1) continue;
    const a = Math.floor(i), b = Math.floor(j), u = i - a, w = j - b, g = (p, q) => v.grid[q * n + p];
    return (g(a, b) * (1 - u) + g(a + 1, b) * u) * (1 - w) + (g(a, b + 1) * (1 - u) + g(a + 1, b + 1) * u) * w;
  }
}
import { geometry, loadOsm } from './osm.mjs';
import { WIDTH, roadways } from './widths.mjs';

const RAW = 'data/raw/metro-bridges-dtm1.json', NET = `${process.env.MAP_DIR || 'public/map'}/network.json`, OUT = 'src/world/metro/bridges/survey.ts';
const net = JSON.parse(readFileSync(NET, 'utf8')), r2 = (v) => Math.round(v * 100) / 100;

// The bridges: the metro's own bridge edges, those of two tracks side by side together. The scenery's (Forskningsparken) are its own.
const groups = [];
net.edges.forEach((e, i) => {
  if (!e.third || !e.bridge || e.own) return;
  const m = Math.floor(e.y.length / 2), x = e.p[m * 2], z = e.p[m * 2 + 1];
  let g = groups.find((q) => Math.hypot(q.x - x, q.z - z) < 40);
  if (!g) groups.push(g = { x, z, edges: [], length: 0 });
  g.edges.push(i); g.length = Math.max(g.length, e.length);
});
// L14: a bridge of a few metres within 25 m of a longer one is one place with it, round the middle of both: by Sandstuveien the land of
// Lambertseterbanen's 10 m bridge over the footway would otherwise lie over the ways under the south end of the long one.
for (const g of [...groups]) {
  if (g.length >= 12) continue;
  const at = (q) => q.edges.flatMap((i) => net.edges[i].y.map((_, k) => [net.edges[i].p[2 * k], net.edges[i].p[2 * k + 1]]));
  const mine = at(g), o = groups.find((q) => q !== g && q.length >= 12 && at(q).some(([x, z]) => mine.some(([a, b]) => Math.hypot(x - a, z - b) < 25)));
  if (!o) continue;
  groups.splice(groups.indexOf(g), 1); o.edges.push(...g.edges);
  o.x = (o.x + g.x) / 2; o.z = (o.z + g.z) / 2; o.length = 2 * Math.max(...at(o).map(([x, z]) => Math.hypot(x - o.x, z - o.z)));
}

const osm = await loadOsm(), geo = geometry(osm.index), ways = roadways({ index: osm.index, geo });
const WAYS = [...osm.index.values()].filter((q) => q.type === 'way' && q.tags); // the rest of the index is nodes, over a million of them with the whole city
// Each way's line is worked out once: every bridge below looks at them all.
{ const make = geo.line, had = new Map(); geo.line = (w) => { let l = had.get(w); if (!l) had.set(w, l = Object.freeze(make(w))); return l; }; }
const line = (e) => e.p.flatMap((v, k) => (k % 2 ? [] : [[v, e.p[k + 1]]]));
const cross = (a, b, c, d) => { const ux = b[0] - a[0], uz = b[1] - a[1], vx = d[0] - c[0], vz = d[1] - c[1], den = ux * vz - uz * vx; if (Math.abs(den) < 1e-9) return false; const t = ((c[0] - a[0]) * vz - (c[1] - a[1]) * vx) / den, u = ((c[0] - a[0]) * uz - (c[1] - a[1]) * ux) / den; return t >= 0 && t <= 1 && u >= 0 && u <= 1; };

const sites = groups.map((g) => {
  const reach = Math.ceil((g.length / 2 + 30) / 10) * 10, x0 = Math.floor((g.x - reach) / 10) * 10, z0 = Math.floor((g.z - reach) / 10) * 10, n = (2 * reach) / 5 + 1;
  const tracks = g.edges.map((i) => line(net.edges[i]));
  // What passes under: roads and paths that cross a bridge's line. Tunnels deep under (Tåsentunnelen) are not the bridge's.
  const under = [];
  for (const w of WAYS) {
    const t = w.tags;
    if (w.type !== 'way' || !t?.highway || /^(construction|proposed|platform|corridor)$/.test(t.highway) || t.area === 'yes' || Number(t.layer ?? 0) < -1) continue;
    const p = geo.line(w);
    if (p.length < 2 || !p.some(([x, z]) => Math.abs(x - g.x) < reach + 60 && Math.abs(z - g.z) < reach + 60)) continue;
    if (!tracks.some((q) => q.slice(1).some((b, k) => p.slice(1).some((d, j) => cross(q[k], b, p[j], d))))) continue;
    // As far as the place reaches, and a little on.
    const inBox = ([x, z]) => x > x0 - 5 && x < x0 + 2 * reach + 5 && z > z0 - 5 && z < z0 + 2 * reach + 5;
    const first = p.findIndex(inBox), last = p.length - 1 - [...p].reverse().findIndex(inBox);
    const kept = p.slice(Math.max(0, first - 1), Math.min(p.length, last + 2));
    const foot = /footway|path|cycleway|steps|pedestrian|track|bridleway/.test(t.highway);
    under.push({ id: w.id, name: t.name ?? t.highway, foot, w: ways.get(w.id)?.w ?? (parseFloat(t.width) || WIDTH[t.highway.replace('_link', '')] || 3), line: dense(kept, 2) });
  }
  return { name: g.x.toFixed(0) + ',' + g.z.toFixed(0), x: g.x, z: g.z, x0, z0, n, edges: g.edges, under };
});

// The roads over the open track: the bridge way nearest each place that crosses it, carried on along the ways it goes on into.
const OVER = [...GRADES.roads, { name: 'Dronning Margretes vei over the track at Hasle', at: [4008, -792], top: 0, thick: 0.9 }];
/**
 * Paths under the open track in short tunnels, by OpenStreetMap's way, and where they cross it. Not the footway under Sognsvannsbanen by Kaj
 * Munks vei (406739155): it comes out on the cycleway along the track on the east, which lies higher than the map's rails there.
 */
const UNDER = [
  { name: 'The footway under Røabanen at Grini', id: 71779480, at: [-5088, -3547] },
  { name: 'The footway under Sognsvannsbanen at Nordberg', id: 335907268, at: [1356, -3751] },
  { name: 'The footway under Sognsvannsbanen at Kringsjå', id: 23105986, at: [380, -5103] },
  { name: 'The footway under Sognsvannsbanen at Holstein', id: 160417839, at: [627, -4727] },
  { name: 'The footway under Sognsvannsbanen below Holstein', id: 160416188, at: [822, -4578] },
  { name: 'Ammerudtunnelen, the track under Grorudbanen', id: 26332760, at: [8232, -4668] },
  // EAST: the footway under Østensjøbanen at Godlia.
  { name: 'The footway under Østensjøbanen at Godlia', id: 1212118786, at: [6041, 1310] },
  // Røabanen on Kartverket's ground (tools/roabanen.mjs) runs on a bank at Borgen and Holmen, with the footways under it.
  { name: 'The footway under Røabanen at Borgen', id: 318995446, at: [-1709, -1773] },
  { name: 'The footway under Røabanen at Holmen', id: 5209711, at: [-3452, -3108] },
  // West: the paths under Kolsåsbanen and Røabanen past Røa in short tunnels (OSM tunnel=yes; tools/kolsas.mjs).
  { name: 'The cycleway under Kolsåsbanen at Hauger', id: 1043601189, at: [-12390, 733] },
  { name: 'The footway under Kolsåsbanen at Gjettum', id: 343052749, at: [-11109, 1142] },
  { name: 'The footway under Kolsåsbanen at Haslum', id: 220638213, at: [-9501, 265] },
  { name: 'The cycleway under Kolsåsbanen at Gjønnes', id: 1040317833, at: [-8585, 232] },
  { name: 'The footway under Kolsåsbanen at Haslum', id: 1040317840, at: [-9246, 395] },
  { name: 'The cycleway under Kolsåsbanen at Ringstabekk', id: 895186641, at: [-6591, -253] },
  { name: 'The footway under Kolsåsbanen at Bjørnsletta', id: 156645992, at: [-5300, -843], then: 'passing' },
  { name: 'The footway under Kolsåsbanen at Jar', id: 339220706, at: [-5716, -903] },
  { name: 'The footway under Kolsåsbanen at Bjørnsletta', id: 1042039005, at: [-5134, -955], then: 'tunnel' },
  { name: 'The footway under Kolsåsbanen at Ullernåsen', id: 1042039029, at: [-4037, -1439] },
  { name: 'The footway under Kolsåsbanen at Montebello', id: 881429668, at: [-3483, -1775] },
  { name: 'The cycleway under Røabanen at Lijordet', id: 180446415, at: [-6206, -2599] },
  // End of west.
  // L14: under Holmenkollbanen, on Kartverket's ground (tools/lines14.mjs).
  { name: 'The cycleway under Holmenkollbanen at Gaustad', id: 200053546, at: [-997, -3046] },
  { name: 'The footway under Holmenkollbanen at Holmenkollen', id: 218301445, at: [-3671, -4672] },
];
const open = net.edges.flatMap((e) => (e.third && !e.tunnel ? [line(e)] : []));
const boxed = (p) => { let b = [Infinity, Infinity, -Infinity, -Infinity]; for (const [x, z] of p) b = [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)]; return b; }, apart = (a, b) => a[2] < b[0] || b[2] < a[0] || a[3] < b[1] || b[3] < a[1];
const bounds = open.map(boxed);
const crosses = (p) => { const own = boxed(p); return open.some((q, i) => !apart(bounds[i], own) && q.slice(1).some((b, k) => p.slice(1).some((d, j) => cross(q[k], b, p[j], d)))); };
/** The ways by the nodes at their ends, and the nodes by their places (as geo.pos has them), so that not every way in town is looked through for each bridge. */
const ENDS = new Map(); for (const q of WAYS) if (q.tags.highway) for (const n of new Set([q.nodes[0], q.nodes.at(-1)])) { if (!ENDS.has(n)) ENDS.set(n, []); ENDS.get(n).push(q); }
let nodes; const NODES = () => { if (!nodes) { nodes = new Map(); for (const q of WAYS) for (const n of q.nodes) { const p = geo.pos(n); if (p && !nodes.has(p.join())) nodes.set(p.join(), n); } } return nodes; };
/** A way and the ways of the same kind it runs on into at either end, as far as `more` metres past its own ends. */
function carried(w, more, far = false) {
  const foot = /footway|path|cycleway|steps|track|pedestrian/, same = (q) => q.type === 'way' && q.id !== w.id && (q.tags?.highway === w.tags.highway || (foot.test(w.tags.highway) && foot.test(q.tags?.highway ?? '')));
  // The way that goes on from an end the straightest, if over its first 8 m it turns less than 60 degrees.
  const on = (node, a, b) => {
    let best = { cos: 0.5, l: [] };
    for (const q of ENDS.get(node) ?? []) if (same(q)) {
      const l = q.nodes[0] === node ? geo.line(q) : geo.line(q).toReversed(), c = l.find((p) => Math.hypot(p[0] - l[0][0], p[1] - l[0][1]) > 8) ?? l.at(-1);
      const ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - l[0][0], vz = c[1] - l[0][1];
      const cos = (ux * vx + uz * vz) / (Math.hypot(ux, uz) * Math.hypot(vx, vz) || 1); if (cos > best.cos) best = { cos, l };
    }
    return best.l;
  };
  const own = geo.line(w);
  let before = on(w.nodes[0], own[1], own[0]).toReversed(), after = on(w.nodes.at(-1), own.at(-2), own.at(-1));
  // L14 (`far`): on along the ways after those as far as `more`, and straight on past the last where the map's road stops short or turns
  // away, as at Holmenkollen, where Lillevannsveien's bridge way ends over the far track.
  if (far) {
    const length = (l) => l.slice(1).reduce((t, q, i) => t + Math.hypot(q[0] - l[i][0], q[1] - l[i][1]), 0);
    const node = (l) => NODES().get(l.at(-1).join());
    const grow = (l, a) => {
      let out = l.length > 1 ? l : [a.at(-1)];
      for (let i = 0; i < 4 && out.length > 1 && length(out) < more; i++) { const n = node(out), next = n === undefined ? [] : on(n, out.at(-2), out.at(-1)); if (next.length < 2) break; out = [...out, ...next.slice(1)]; }
      const [p, q] = out.length > 1 ? [out.at(-2), out.at(-1)] : [a.at(-2), a.at(-1)], l2 = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, left = more - (out.length > 1 ? length(out) : 0);
      if (left > 2) out = [...out, [q[0] + ((q[0] - p[0]) / l2) * left, q[1] + ((q[1] - p[1]) / l2) * left]];
      return out;
    };
    before = grow(before.toReversed(), [own[1], own[0]]).toReversed(); after = grow(after, [own.at(-2), own.at(-1)]);
  }
  const all = [...before.slice(0, -1), ...own, ...after.slice(1)], d = dense(all, 2), first = d.findIndex((q) => Math.hypot(q[0] - own[0][0], q[1] - own[0][1]) < 0.01);
  const s0 = d[Math.max(0, first)][2], L = own.slice(1).reduce((t, q, i) => t + Math.hypot(q[0] - own[i][0], q[1] - own[i][1]), 0);
  return { line: d.filter((q) => q[2] >= s0 - more && q[2] <= s0 + L + more).map((q) => [q[0], q[1], q[2] - s0]), length: L };
}
const box = (pts, by) => { const xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]), x0 = Math.floor((Math.min(...xs) - by) / 10) * 10, z0 = Math.floor((Math.min(...zs) - by) / 10) * 10, n = Math.ceil((Math.max(Math.max(...xs) + by - x0, Math.max(...zs) + by - z0)) / 10) * 2 + 1; return { x0, z0, n }; };
/** The same box so many metres longer to the west (`west` in GRADES.roads), where tracks side by side need the finer land past the road's own. */
const wider = (b, west) => (west ? { x0: b.x0 - west, z0: b.z0, n: b.n + west / 5, nz: b.n, west } : b);
const overs = OVER.map((o) => {
  let best;
  for (const w of WAYS) {
    const t = w.tags;
    if (w.type !== 'way' || !t?.highway || t.bridge !== 'yes' || /footway|path|steps|corridor|platform|cycleway/.test(t.highway) !== /cycleway/.test(o.name)) continue;
    if (o.way && w.id !== o.way) continue; // two ways meet over the track there
    const p = geo.line(w); if (p.length < 2 || !crosses(p)) continue;
    // To the way itself, not its nodes: of the two cycleways beside Utmarkveien, 10 m apart, the one with a node nearer was taken for both.
    const d = Math.min(...p.slice(1).map((b, k) => { const a = p[k], ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((o.at[0] - a[0]) * ux + (o.at[1] - a[1]) * uz) / (ux * ux + uz * uz || 1))); return Math.hypot(a[0] + ux * t - o.at[0], a[1] + uz * t - o.at[1]); })); if (d < (best?.d ?? 30)) best = { d, w };
  }
  if (!best) throw new Error(`no bridge way at ${o.name}`);
  const { line: road, length } = carried(best.w, 30, o.far);
  // Footways beside it on bridges of their own: the deck reaches over them.
  const beside = WAYS.filter((q) => q.type === 'way' && q.id !== best.w.id && q.tags?.bridge === 'yes' && /footway|cycleway|path/.test(q.tags.highway) && crosses(geo.line(q)) && geo.line(q).every(([x, z]) => road.some((r) => Math.hypot(r[0] - x, r[1] - z) < 14)));
  return { ...o, id: best.w.id, road, length, foot: /footway|path|cycleway/.test(best.w.tags.highway), w: ways.get(best.w.id)?.w ?? WIDTH[best.w.tags.highway.replace('_link', '')] ?? 7, beside: beside.map((q) => ({ id: q.id, line: geo.line(q) })), ...wider(box(road, 25), o.west ?? 0) };
});
/** The car roads on the ground, for the paths out of the tunnels to keep off: their lines and widths, by 100 m squares. */
const carAt = new Map();
for (const w of WAYS) {
  const t = w.tags; if (w.type !== 'way' || !t?.highway || /footway|path|cycleway|steps|pedestrian|track|corridor|platform|construction|proposed/.test(t.highway) || (t.bridge && t.bridge !== 'no') || (t.tunnel && t.tunnel !== 'no')) continue;
  const l = geo.line(w), r = (ways.get(w.id)?.w ?? (parseFloat(t.width) || WIDTH[t.highway.replace('_link', '')] || 6)) / 2;
  for (let i = 1; i < l.length; i++) for (let a = Math.floor((Math.min(l[i][0], l[i - 1][0]) - 20) / 100); a <= Math.floor((Math.max(l[i][0], l[i - 1][0]) + 20) / 100); a++) for (let b = Math.floor((Math.min(l[i][1], l[i - 1][1]) - 20) / 100); b <= Math.floor((Math.max(l[i][1], l[i - 1][1]) + 20) / 100); b++) { const k = `${a},${b}`; if (!carAt.has(k)) carAt.set(k, []); carAt.get(k).push([l[i - 1], l[i], r]); }
}
/** Metres from a place to the edge of the nearest car road, less than 0 on it. */
const kerb = ([x, z]) => { let d = 20; for (const [a, b, r] of carAt.get(`${Math.floor(x / 100)},${Math.floor(z / 100)}`) ?? []) { const ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1))); d = Math.min(d, Math.hypot(a[0] + ux * t - x, a[1] + uz * t - z) - r); } return d; };
/**
 * A path under the track and `more` metres on along the ways it really goes on by, however sharply they turn: most turn right outside the
 * tunnel and climb along the road there. Carried straight on, as these were, their cuttings ran across the road, which then dipped into them
 * (Sørkedalsveien at Borgen, 3 m). Of several ways the one that keeps furthest off the roads; and it ends before it comes onto one.
 */
const feetAt = new Map(), midAt = new Map(), tubeAt = new Map(); // the ways on foot by the nodes at their ends, by those they pass, from where they go on both ways, and those in tunnels
for (const q of WAYS) if (q.type === 'way' && /footway|path|cycleway/.test(q.tags?.highway ?? '') && q.tags.tunnel === 'yes') for (const n of [q.nodes[0], q.nodes.at(-1)]) { if (!tubeAt.has(n)) tubeAt.set(n, []); tubeAt.get(n).push(q); }
for (const q of WAYS) if (q.type === 'way' && /footway|path|cycleway|steps|track|pedestrian/.test(q.tags?.highway ?? '') && !/^(yes|building_passage)$/.test(q.tags.tunnel ?? '')) q.nodes.forEach((n, i) => {
  const at = i && i < q.nodes.length - 1 ? midAt : feetAt; if (!at.has(n)) at.set(n, []);
  if (at === feetAt) at.get(n).push(q); else for (const nodes of [q.nodes.slice(0, i + 1).reverse(), q.nodes.slice(i)]) at.get(n).push({ ...q, nodes });
});
function outside(w, more, half, then) { // `then`: where no way goes on from an end, along one that passes it, or through the next tunnel
  const own = geo.line(w), len = (l) => l.slice(1).reduce((t, q, i) => t + Math.hypot(q[0] - l[i][0], q[1] - l[i][1]), 0);
  const on = (node, line) => {
    const found = [], go = (n, used, l) => {
      const free = (m) => (m.get(n) ?? []).filter((q) => q.id !== w.id && !used.includes(q.id)), ends = free(feetAt), next = len(l) > more || used.length > 6 ? [] : ends.length || !then ? ends : free(then === 'tunnel' ? tubeAt : midAt);
      if (!next.length) found.push(l);
      for (const q of next) { const f = q.nodes[0] === n, g = geo.line(q); go(f ? q.nodes.at(-1) : q.nodes[0], [...used, q.id], [...l, ...(f ? g : [...g].reverse()).slice(1)]); }
    };
    go(node, [], [line.at(-1)]);
    // As far as it stays off the roads, with its walls: the longest, and of those as long the one furthest from them.
    const kept = found.map((l) => { const d = l.length > 1 ? dense(l, 1) : [], out = []; let room = 20; for (const q of d) { const k = kerb(q); const deep = then === 'tunnel' && tubed(q, w); if (q[2] > more || (q[2] > 1 && k < half + 0.3 && !deep)) break; if (!deep) room = Math.min(room, k); out.push(q); } return { l: out, room, far: out.at(-1)?.[2] ?? 0 }; });
    return kept.sort((a, b) => Math.round((b.far - a.far) / 4) || b.room - a.room)[0]?.l ?? [];
  };
  const before = on(w.nodes[0], [...own].reverse()), after = on(w.nodes.at(-1), own);
  // Rounded where it turns, so that its walls do not fold.
  let all = dense([...before.slice(1).reverse().map((q) => [q[0], q[1]]), ...own, ...after.slice(1).map((q) => [q[0], q[1]])], 1).map(([x, z]) => [x, z]);
  for (let round = 0; round < 2; round++) { const was = all; all = was.map((q, i) => { const r = Math.min(3, i, was.length - 1 - i), l = was.slice(i - r, i + r + 1); return [0, 1].map((c) => l.reduce((t, p) => t + p[c], 0) / l.length); }); }
  const d = dense(all, 2), s0 = before.at(-1)?.[2] ?? 0; return { line: d.map((q) => [q[0], q[1], q[2] - s0]), length: len(own) };
}
/** Metres from the middle of a track to the wall of a path's cutting beside it, so that no train hangs over it. */
const BESIDE = 2;
/** Outside its tunnel (0 to `length` along) a path that the map has closer to a track than `least` is moved off it, less and less towards the tunnel (below Holstein, by half a metre). */
function clear(path, length, least) {
  const [[x0, z0]] = path, near = open.filter((l) => l.some(([x, z]) => Math.hypot(x - x0, z - z0) < 150));
  return path.map(([x, z, s]) => {
    let d = Infinity, ax = 0, az = 0;
    for (const l of near) for (let i = 1; i < l.length; i++) {
      const [a, b] = [l[i - 1], l[i]], ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1))), dx = x - a[0] - ux * t, dz = z - a[1] - uz * t, r = Math.hypot(dx, dz);
      if (r < d) { d = r; ax = dx / (r || 1); az = dz / (r || 1); }
    }
    const out = Math.max(0, Math.min(1, (Math.max(-s, s - length) - 3) / 8)), by = Math.max(0, least - d) * out;
    return [x + ax * by, z + az * by, s];
  });
}
/** Whether a place on a path lies in a tunnel next to `w` too. */
const tubed = ([x, z], w) => [w.nodes[0], w.nodes.at(-1)].flatMap((n) => [n, ...(feetAt.get(n) ?? []).flatMap((q) => [q.nodes[0], q.nodes.at(-1)])]).flatMap((n) => tubeAt.get(n) ?? []).some((q) => q.id !== w.id && dense(geo.line(q), 1).some((p) => Math.hypot(p[0] - x, p[1] - z) < 1));
const unders = UNDER.map((u) => {
  const w = osm.index.get(`way/${u.id}`), wide = ways.get(w.id)?.w ?? (parseFloat(w.tags.width) || WIDTH[w.tags.highway] || 3), { line: got, length } = outside(w, 30, wide / 2 + 0.6, u.then);
  // Where the map's path goes on no further than 20 m past the tunnel, it is carried on straight as far, every 2 m.
  const on = (a, b, from, to, way) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, out = []; for (let d = from; d <= to; d += 2) out.push([b[0] + ((b[0] - a[0]) / l) * d, b[1] + ((b[1] - a[1]) / l) * d, b[2] + way * d]); return out; };
  const free = (l) => { const k = l.findIndex((q) => kerb(q) < wide / 2 + 0.9); return k < 0 ? l : l.slice(0, k); }; // but not onto a road
  const head = got[0][2] > -20 ? free(on(got[1], got[0], 2, 20 + got[0][2], -1)).reverse() : [], tail = got.at(-1)[2] < length + 20 ? free(on(got.at(-2), got.at(-1), 2, length + 20 - got.at(-1)[2], 1)) : [];
  const path = clear([...head, ...got, ...tail], length, wide / 2 + 0.6 + BESIDE);
  return { ...u, name: u.name, w: wide, path, bore: [path.findIndex((q) => q[2] >= 0), Math.max(path.findLastIndex((q) => q[2] <= length), u.then === 'tunnel' ? path.findLastIndex((q) => tubed(q, w)) : 0)], ...box(path.filter((q) => Math.hypot(q[0] - u.at[0], q[1] - u.at[1]) < 40), 12) };
});

// Heights, fetched once.
const raw = existsSync(RAW) ? JSON.parse(readFileSync(RAW, 'utf8')) : { source: 'Kartverket hoydedata.no dtm1 (CC BY 4.0)', sites: {} };
for (const s of sites) {
  const key = `${s.x0},${s.z0},${s.n}`, have = raw.sites[key] ?? {};
  const pts = [];
  for (let j = 0; j < s.n; j++) for (let i = 0; i < s.n; i++) pts.push([s.x0 + i * 5, s.z0 + j * 5]);
  const along = s.under.flatMap((u) => u.line.map(([x, z]) => [r2(x), r2(z)]));
  const asked = await keepGrid(have, pts, ask('dtm1')) + await keepAlong(have, 'along', along, ask('dtm1'));
  raw.sites[key] = have;
  console.log(`${s.name}: ${s.under.length} ways under, ${asked} heights fetched`);
}
// The same for the roads over the track and the paths under it, with dom1 along the roads: their surface on the bridge.
const deep = (s) => s.nz ?? s.n, keyOf = (s) => `${s.road ? 'over' : 'under'} ${s.x0},${s.z0},${s.n}${s.nz ? `,${s.nz}` : ''}`;
const grid = (s) => { const pts = []; for (let j = 0; j < deep(s); j++) for (let i = 0; i < s.n; i++) pts.push([s.x0 + i * 5, s.z0 + j * 5]); return pts; };
for (const s of [...overs, ...unders]) {
  const key = keyOf(s), have = raw.sites[key] ?? {}, line = (s.road ?? s.path).map(([x, z]) => [r2(x), r2(z)]);
  await keepGrid(have, grid(s), ask('dtm1'));
  for (const kind of s.road ? ['dtm1', 'dom1'] : ['dtm1']) await keepAlong(have, kind, line, ask(kind));
  raw.sites[key] = have; writeFileSync(RAW, JSON.stringify(raw));
  console.log(`${s.name}: way ${s.id}, ${line.length} points along`);
}
writeFileSync(RAW, JSON.stringify(raw));

// In each place of LEVELS (tools/metro.mjs): the bare ground every 5 m over its box, and along every track of the metro there out in the
// open, every metre, as far as its heights reach.
raw.levels ??= {};
if (raw.froen) { raw.levels['Majorstuen to Frøen'] = raw.froen; delete raw.froen; }
for (const place of LEVELS) {
  const [x0, z0, x1, z1] = place.box, nx = (x1 - x0) / 5 + 1, nz = (z1 - z0) / 5 + 1, have = raw.levels[place.name] ?? {}, pts = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) pts.push([x0 + i * 5, z0 + j * 5]);
  if (have.grid?.length !== pts.length || have.x0 !== x0 || have.z0 !== z0 || have.nx !== nx) Object.assign(have, { x0, z0, nx, grid: undefined });
  await keepGrid(have, pts, async (p) => { const h = await ask('dtm1')(p); return Object.assign(h.map(r2), { estimate: h.estimate }); });
  const [a0, b0, a1, b1] = place.rails, far = place.reach + 15, near = ([x, z]) => x > a0 - far && x < a1 + far && z > b0 - far && z < b1 + far;
  have.ways ??= {};
  for (const w of WAYS) {
    if (w.type !== 'way' || w.tags?.railway !== 'subway' || w.tags.tunnel === 'yes' || (have.ways[w.id] && !have.ways[w.id].estimate)) continue;
    const line = geo.line(w); if (line.length < 2 || !line.some(near)) continue;
    const kept = dense(line, 1).filter(near).map(([x, z]) => [r2(x), r2(z)]), h = await ask('dtm1')(kept);
    have.ways[w.id] = { bridge: w.tags.bridge === 'yes', line: kept.map(([x, z], k) => [x, z, r2(h[k])]), ...(h.estimate && { estimate: true }) };
    console.log(`${place.name}: way ${w.id}, ${kept.length} points along`);
  }
  raw.levels[place.name] = have; writeFileSync(RAW, JSON.stringify(raw));
}
const guessed = Object.entries({ ...raw.sites, ...raw.levels }).filter(([, p]) => p.estimates || Object.values(p.ways ?? {}).some((w) => w.estimate)).map(([k]) => k);
if (guessed.length) console.log(`Estimates at ${guessed.join('; ')}: run this again when Kartverket answers`);

let body = '';
for (const s of sites) {
  const { grid, along } = raw.sites[`${s.x0},${s.z0},${s.n}`], x1 = s.x0 + (s.n - 1) * 5, z1 = s.z0 + (s.n - 1) * 5, rows = [], rails = [], deck = [];
  for (let j = 0; j < s.n; j++) rows.push(grid.slice(j * s.n, (j + 1) * s.n).map((v) => Math.round((v - 100) * 100)).join(' '));
  // Every metro rail point within 12 m of the place but those in tunnels, as x, z, height: those on the ground lie level with the land beside them; those of the bridge are its deck.
  net.edges.forEach((e) => { if (e.third && !e.tunnel) for (let k = 0; k < e.y.length; k++) { const x = e.p[2 * k], z = e.p[2 * k + 1]; if (x > s.x0 - 12 && x < x1 + 12 && z > s.z0 - 12 && z < z1 + 12) (e.bridge ? deck : rails).push(r2(x), r2(z), r2(e.y[k])); } });
  const ways = s.under.map((u) => `      { id: ${u.id}, name: '${u.name.replace(/'/g, "\\'")}', foot: ${u.foot}, w: ${u.w}, line: [${u.line.map(([x, z]) => `${r2(x)}, ${r2(z)}, ${r2(along[`${r2(x)},${r2(z)}`])}`).join(', ')}] },`).join('\n');
  body += `  {\n    at: [${r2(s.x)}, ${r2(s.z)}], x0: ${s.x0}, z0: ${s.z0}, nx: ${s.n},\n    ground: \`\n${rows.join('\n')}\`,\n    rails: [${rails.join(', ')}],\n    deck: [${deck.join(', ')}],\n    under: [\n${ways}\n    ],\n  },\n`;
}
/** The rails of each piece of open track there, as x, z and height, in order along it: beside the road itself, or `on` past that in land made longer (wider), which moves neither the cutting nor its middle. */
const metro = (s, on = false) => net.edges.flatMap((e) => {
  if (!e.third || e.tunnel) return [];
  const rails = [];
  const from = s.x0 + (s.west ?? 0) - 12;
  for (let k = 0; k < e.y.length; k++) { const x = e.p[2 * k], z = e.p[2 * k + 1]; if (x > (on ? s.x0 - 12 : from) && x < (on ? from + 3 : s.x0 + (s.n - 1) * 5 + 12) && z > s.z0 - 12 && z < s.z0 + (deep(s) - 1) * 5 + 12) rails.push(r2(x), r2(z), r2(e.y[k])); }
  return rails.length > 6 ? [`[${rails.join(', ')}]`] : [];
}).join(', ');
/** The trams' there too, as at Øraker, but where they lie in a cutting of their own (`cut`) or on a bank (`bank`). */
const trams = (s) => {
  const l = net.edges.flatMap((e) => {
    if (e.third || e.tunnel || e.bridge) return [];
    const rails = [];
    for (let k = 0; k < e.y.length; k++) { const x = e.p[2 * k], z = e.p[2 * k + 1]; if (x > s.x0 - 12 && x < s.x0 + (s.n - 1) * 5 + 12 && z > s.z0 - 12 && z < s.z0 + (deep(s) - 1) * 5 + 12 && ![e.cut, e.bank].some((l) => l?.some((a, i) => i % 2 === 0 && k >= a && k <= l[i + 1]))) rails.push(r2(x), r2(z), r2(e.y[k])); }
    return rails.length > 6 ? [`[${rails.join(', ')}]`] : [];
  });
  return l.length ? `    trams: [${l.join(', ')}],\n` : '';
};
/** The outlines of the platforms a road crosses over, where its cutting is to go out behind them (`platforms` in GRADES.roads). */
const platforms = (s) => {
  if (!GRADES.roads.find((r) => r.name === s.name)?.platforms) return '';
  const l = WAYS.filter((w) => w.type === 'way' && w.tags?.railway === 'platform').map((w) => geo.line(w)).filter((q) => q.length > 2 && q.some(([x, z]) => x > s.x0 && x < s.x0 + (s.n - 1) * 5 && z > s.z0 && z < s.z0 + (deep(s) - 1) * 5));
  return l.length ? `    platforms: [${l.map((q) => `[${q.flatMap(([x, z]) => [r2(x), r2(z)]).join(', ')}]`).join(', ')}],\n` : '';
};
const rows = (s) => { const g = raw.sites[keyOf(s)].grid, out = []; for (let j = 0; j < deep(s); j++) out.push(g.slice(j * s.n, (j + 1) * s.n).map((v) => Math.round((v - 100) * 100)).join(' ')); return out.join('\n'); };
let overBody = '', underBody = '';
for (const s of overs) {
  const h = raw.sites[keyOf(s)], at = ([x, z]) => `${r2(x)},${r2(z)}`;
  overBody += `  {\n    name: '${s.name}', id: ${s.id}, at: [${s.at.join(', ')}], top: ${s.top}, thick: ${s.thick}, foot: ${s.foot}, w: ${s.w}, length: ${r2(s.length)}, x0: ${s.x0}, z0: ${s.z0}, nx: ${s.n},\n    ground: \`\n${rows(s)}\`,\n    tracks: [${metro(s)}],\n${s.west ? `    further: [${metro(s, true)}],\n` : ''}${trams(s)}${platforms(s)}` +
    `    road: [${s.road.map((q) => `${r2(q[0])}, ${r2(q[1])}, ${r2(q[2])}, ${r2(h.dtm1[at(q)])}, ${r2(h.dom1[at(q)])}`).join(', ')}],\n    beside: [${s.beside.map((b) => `[${b.line.map(([x, z]) => `${r2(x)}, ${r2(z)}`).join(', ')}]`).join(', ')}],\n  },\n`;
}
for (const s of unders) {
  const h = raw.sites[keyOf(s)], at = ([x, z]) => `${r2(x)},${r2(z)}`;
  underBody += `  {\n    name: '${s.name}', id: ${s.id}, at: [${s.at.join(', ')}], w: ${s.w}, x0: ${s.x0}, z0: ${s.z0}, nx: ${s.n},\n    ground: \`\n${rows(s)}\`,\n    tracks: [${metro(s)}],\n${trams(s)}` +
    `    path: [${s.path.map((q) => `${r2(q[0])}, ${r2(q[1])}, ${r2(h.dtm1[at(q)])}`).join(', ')}],\n    bore: [${s.bore.join(', ')}],\n  },\n`;
}
// In each place of LEVELS: the land lifted as the rails are, the rails of each piece of track there as above, with whether it is a bridge,
// and the platforms' outlines.
const levels = LEVELS.map((place) => {
  const F = raw.levels[place.name], [x0, z0, x1, z1] = place.box, nx = F.nx, nz = F.grid.length / nx, rows = [];
  const even = levelGround(F);
  for (let j = 0; j < nz; j++) rows.push(even.slice(j * nx, (j + 1) * nx).map((v, i) => Math.round((v + lifted(place, x0 + i * 5, z0 + j * 5) - 100) * 100)).join(' '));
  const inBox = (x, z, by) => x > x0 - by && x < x1 + by && z > z0 - by && z < z1 + by;
  const tracks = net.edges.flatMap((e) => {
    if (!e.third || e.tunnel) return [];
    const k = e.y.map((_, m) => m).filter((m) => inBox(e.p[2 * m], e.p[2 * m + 1], 12)); if (k.length < 2) return [];
    return [`{ bridge: ${!!e.bridge}, rails: [${e.y.flatMap((y, m) => (m >= k[0] && m <= k.at(-1) ? [r2(e.p[2 * m]), r2(e.p[2 * m + 1]), r2(y)] : [])).join(', ')}] }`];
  });
  const platforms = WAYS.filter((w) => w.type === 'way' && w.tags?.railway === 'platform').map((w) => geo.line(w)).filter((l) => l.length > 2 && l.every(([x, z]) => inBox(x, z, 0)));
  return `  {\n    name: '${place.name}', x0: ${x0}, z0: ${z0}, nx: ${nx},\n    ground: \`\n${rows.join('\n')}\`,\n    tracks: [\n${tracks.map((t) => `      ${t},`).join('\n')}\n    ],\n    platforms: [${platforms.map((l) => `[${l.flatMap(([x, z]) => [r2(x), r2(z)]).join(', ')}]`).join(', ')}],\n  },\n`;
}).join('');
writeFileSync(OUT, `/**
 * Made by tools/metrobridges.mjs: do not edit. For each bridge of the metro: its middle, the bare ground every 5 m from (x0, z0), in centimetres
 * above 100 m, a row for each line of z with nx heights, from Kartverket's dtm1 (CC BY 4.0); the rails of the map there on the ground and on the
 * bridge, three numbers each (x, z and height); and the roads and paths under it (OpenStreetMap, ODbL): their width, and x, z and the height of
 * the ground every 2 m along them.
 */
export interface Way { id: number; name: string; foot: boolean; w: number; line: readonly number[] }
export interface Survey { at: readonly [number, number]; x0: number; z0: number; nx: number; ground: string; rails: readonly number[]; deck: readonly number[]; under: readonly Way[] }
export const SURVEYS: readonly Survey[] = [
${body}];

/**
 * The roads over the open track on bridges of their own: the bridge way \`id\` and the height \`top\` the deck has over the track (GRADES in
 * tools/metro.mjs; 0 where it needs none), the ground every 5 m from (x0, z0) as above, the rails of each piece of open track there (\`further\`:
 * in land made longer to the west, past what lies by the road itself) and of the trams', and the road's line every 2 m as
 * x, z, metres along from the start of the bridge way, the bare ground (dtm1) and the surface with the bridge on it (dom1); \`beside\`, the
 * footways on bridges of their own beside it.
 */
export interface Over { name: string; id: number; at: readonly [number, number]; top: number; thick: number; foot: boolean; w: number; length: number; x0: number; z0: number; nx: number; ground: string; tracks: readonly (readonly number[])[]; further?: readonly (readonly number[])[]; trams?: readonly (readonly number[])[]; platforms?: readonly (readonly number[])[]; road: readonly number[]; beside: readonly (readonly number[])[] }
export const OVERS: readonly Over[] = [
${overBody}];

/** The paths under the open track in short tunnels: as above, and the path's line every 2 m as x, z and the bare ground (dtm1), with the first and the last of those points in the tunnel, where the ground is what lies on top of it (\`bore\`). */
export interface Under { name: string; id: number; at: readonly [number, number]; w: number; x0: number; z0: number; nx: number; ground: string; tracks: readonly (readonly number[])[]; trams?: readonly (readonly number[])[]; path: readonly number[]; bore: readonly [number, number] }
export const UNDERS: readonly Under[] = [
${underBody}];

/**
 * Where the metro's tracks run side by side at different heights (LEVELS in tools/metro.mjs): the bare ground every 5 m from (x0, z0) as
 * above, lifted as the rails are; each piece of the metro's track there out of the tunnels, whether a bridge, and its rails as x, z and
 * height; and the platforms' outlines.
 */
export interface Level { name: string; x0: number; z0: number; nx: number; ground: string; tracks: readonly { bridge: boolean; rails: readonly number[] }[]; platforms: readonly (readonly number[])[] }
export const LEVELS: readonly Level[] = [
${levels}];
`);
console.log(`wrote ${OUT}, ${sites.length} bridges, ${overs.length} roads over the track and ${unders.length} paths under it`);
