// The land under the metro's bridges (src/world/metro/bridges/): the map knows its heights every 50 m only, and lays the land at the rails
// there, so that the roads and paths under the bridges would cross the track on the level. For each bridge of the laid metro: the bare ground
// every 5 m round it, the roads and paths that pass under it with the height of the ground along them every 2 m, and the rails of the map
// there, written to src/world/metro/bridges/survey.ts. Heights: Kartverket, hoydedata.no dtm1 (CC BY 4.0), fetched once into
// data/raw/metro-bridges-dtm1.json; ways: OpenStreetMap (ODbL). Run from the root, after the map is built: node tools/metrobridges.mjs
// The same for the roads that cross the open track on bridges of their own (GRADES.roads in tools/metro.mjs, and Dronning Margretes vei),
// with dom1 along each road, the height of its surface on the bridge, and for the paths that pass under the track in short tunnels (UNDER).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { GRADES } from './metro.mjs';
import { sample as once, dense } from './heights1m.mjs';
/**
 * Kartverket's service is at times busy for a minute: then it is asked again. If it stays away, dtm1 heights come from the 5 m grids
 * fetched already, between their points, where one covers every point asked for.
 */
async function sample(kind, pts) {
  for (let t = 0; ; t++) {
    try { return await once(kind, pts); } catch (e) {
      const known = kind === 'dtm1' ? pts.map(([x, z]) => fetched(x, z)) : [];
      if (t === 3 && known.length && known.every((v) => v !== undefined)) { console.log(`  Kartverket away: ${pts.length} heights from the grids fetched already`); return known; }
      if (t === 5) throw e;
      console.log(`  Kartverket busy, asking again in 20 s (${e.message.slice(0, 40)})`); await new Promise((r) => setTimeout(r, 20000));
    }
  }
}
/** dtm1 at a point from a grid fetched already, if one covers it. */
function fetched(x, z) {
  for (const [key, v] of Object.entries(raw.sites)) {
    const [x0, z0, n] = key.replace(/^(over|under) /, '').split(',').map(Number), i = (x - x0) / 5, j = (z - z0) / 5;
    if (!v.grid || i < 0 || j < 0 || i >= n - 1 || j >= n - 1) continue;
    const a = Math.floor(i), b = Math.floor(j), u = i - a, w = j - b, g = (p, q) => v.grid[q * n + p];
    return (g(a, b) * (1 - u) + g(a + 1, b) * u) * (1 - w) + (g(a, b + 1) * (1 - u) + g(a + 1, b + 1) * u) * w;
  }
}
import { geometry, loadOsm } from './osm.mjs';
import { WIDTH, roadways } from './widths.mjs';

const RAW = 'data/raw/metro-bridges-dtm1.json', NET = 'public/map/network.json', OUT = 'src/world/metro/bridges/survey.ts';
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

const osm = await loadOsm(), geo = geometry(osm.index), ways = roadways({ index: osm.index, geo });
const line = (e) => e.p.flatMap((v, k) => (k % 2 ? [] : [[v, e.p[k + 1]]]));
const cross = (a, b, c, d) => { const ux = b[0] - a[0], uz = b[1] - a[1], vx = d[0] - c[0], vz = d[1] - c[1], den = ux * vz - uz * vx; if (Math.abs(den) < 1e-9) return false; const t = ((c[0] - a[0]) * vz - (c[1] - a[1]) * vx) / den, u = ((c[0] - a[0]) * uz - (c[1] - a[1]) * ux) / den; return t >= 0 && t <= 1 && u >= 0 && u <= 1; };

const sites = groups.map((g) => {
  const reach = Math.ceil((g.length / 2 + 30) / 10) * 10, x0 = Math.floor((g.x - reach) / 10) * 10, z0 = Math.floor((g.z - reach) / 10) * 10, n = (2 * reach) / 5 + 1;
  const tracks = g.edges.map((i) => line(net.edges[i]));
  // What passes under: roads and paths that cross a bridge's line. Tunnels deep under (Tåsentunnelen) are not the bridge's.
  const under = [];
  for (const w of osm.index.values()) {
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
  // Røabanen on Kartverket's ground (tools/roabanen.mjs) runs on a bank at Borgen and Holmen, with the footways under it.
  { name: 'The footway under Røabanen at Borgen', id: 318995446, at: [-1709, -1773] },
  { name: 'The footway under Røabanen at Holmen', id: 5209711, at: [-3452, -3108] },
];
const open = net.edges.flatMap((e) => (e.third && !e.tunnel ? [line(e)] : []));
const crosses = (p) => open.some((q) => q.slice(1).some((b, k) => p.slice(1).some((d, j) => cross(q[k], b, p[j], d))));
/** A way and the ways of the same kind it runs on into at either end, as far as `more` metres past its own ends. */
function carried(w, more) {
  const foot = /footway|path|cycleway|steps|track|pedestrian/, same = (q) => q.type === 'way' && q.id !== w.id && (q.tags?.highway === w.tags.highway || (foot.test(w.tags.highway) && foot.test(q.tags?.highway ?? '')));
  // The way that goes on from an end the straightest, if over its first 8 m it turns less than 60 degrees.
  const on = (node, a, b) => {
    let best = { cos: 0.5, l: [] };
    for (const q of osm.index.values()) if (same(q) && (q.nodes[0] === node || q.nodes.at(-1) === node)) {
      const l = q.nodes[0] === node ? geo.line(q) : geo.line(q).reverse(), c = l.find((p) => Math.hypot(p[0] - l[0][0], p[1] - l[0][1]) > 8) ?? l.at(-1);
      const ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - l[0][0], vz = c[1] - l[0][1];
      const cos = (ux * vx + uz * vz) / (Math.hypot(ux, uz) * Math.hypot(vx, vz) || 1); if (cos > best.cos) best = { cos, l };
    }
    return best.l;
  };
  const own = geo.line(w), before = on(w.nodes[0], own[1], own[0]).reverse(), after = on(w.nodes.at(-1), own.at(-2), own.at(-1));
  const all = [...before.slice(0, -1), ...own, ...after.slice(1)], d = dense(all, 2), first = d.findIndex((q) => Math.hypot(q[0] - own[0][0], q[1] - own[0][1]) < 0.01);
  const s0 = d[Math.max(0, first)][2], L = own.slice(1).reduce((t, q, i) => t + Math.hypot(q[0] - own[i][0], q[1] - own[i][1]), 0);
  return { line: d.filter((q) => q[2] >= s0 - more && q[2] <= s0 + L + more).map((q) => [q[0], q[1], q[2] - s0]), length: L };
}
const box = (pts, by) => { const xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]), x0 = Math.floor((Math.min(...xs) - by) / 10) * 10, z0 = Math.floor((Math.min(...zs) - by) / 10) * 10, n = Math.ceil((Math.max(Math.max(...xs) + by - x0, Math.max(...zs) + by - z0)) / 10) * 2 + 1; return { x0, z0, n }; };
const overs = OVER.map((o) => {
  let best;
  for (const w of osm.index.values()) {
    const t = w.tags;
    if (w.type !== 'way' || !t?.highway || t.bridge !== 'yes' || /footway|path|steps|corridor|platform|cycleway/.test(t.highway) !== /cycleway/.test(o.name)) continue;
    const p = geo.line(w); if (p.length < 2 || !crosses(p)) continue;
    const d = Math.min(...p.map(([x, z]) => Math.hypot(x - o.at[0], z - o.at[1]))); if (d < (best?.d ?? 30)) best = { d, w };
  }
  if (!best) throw new Error(`no bridge way at ${o.name}`);
  const { line: road, length } = carried(best.w, 30);
  // Footways beside it on bridges of their own: the deck reaches over them.
  const beside = [...osm.index.values()].filter((q) => q.type === 'way' && q.id !== best.w.id && q.tags?.bridge === 'yes' && /footway|cycleway|path/.test(q.tags.highway) && crosses(geo.line(q)) && geo.line(q).every(([x, z]) => road.some((r) => Math.hypot(r[0] - x, r[1] - z) < 14)));
  return { ...o, id: best.w.id, road, length, foot: /footway|path|cycleway/.test(best.w.tags.highway), w: ways.get(best.w.id)?.w ?? WIDTH[best.w.tags.highway.replace('_link', '')] ?? 7, beside: beside.map((q) => ({ id: q.id, line: geo.line(q) })), ...box(road, 25) };
});
const unders = UNDER.map((u) => {
  const w = osm.index.get(`way/${u.id}`), { line: got, length } = carried(w, 30);
  // Where the map's path goes on no further than 20 m past the tunnel, it is carried on straight as far, every 2 m.
  const on = (a, b, from, to, way) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, out = []; for (let d = from; d <= to; d += 2) out.push([b[0] + ((b[0] - a[0]) / l) * d, b[1] + ((b[1] - a[1]) / l) * d, b[2] + way * d]); return out; };
  const head = got[0][2] > -20 ? on(got[1], got[0], 2, 20 + got[0][2], -1).reverse() : [], tail = got.at(-1)[2] < length + 20 ? on(got.at(-2), got.at(-1), 2, length + 20 - got.at(-1)[2], 1) : [];
  const path = [...head, ...got, ...tail];
  return { ...u, name: u.name, w: ways.get(w.id)?.w ?? (parseFloat(w.tags.width) || WIDTH[w.tags.highway] || 3), path, ...box(path.filter((q) => Math.hypot(q[0] - u.at[0], q[1] - u.at[1]) < 40), 12) };
});

// Heights, fetched once.
const raw = existsSync(RAW) ? JSON.parse(readFileSync(RAW, 'utf8')) : { source: 'Kartverket hoydedata.no dtm1 (CC BY 4.0)', sites: {} };
for (const s of sites) {
  const key = `${s.x0},${s.z0},${s.n}`, have = raw.sites[key];
  const pts = [];
  for (let j = 0; j < s.n; j++) for (let i = 0; i < s.n; i++) pts.push([s.x0 + i * 5, s.z0 + j * 5]);
  const along = s.under.flatMap((u) => u.line.map(([x, z]) => [r2(x), r2(z)]));
  const known = new Map(Object.entries(have?.along ?? {}));
  const need = along.filter(([x, z]) => !known.has(`${x},${z}`));
  const grid = have?.grid ?? await sample('dtm1', pts);
  const got = need.length ? await sample('dtm1', need) : [];
  need.forEach(([x, z], k) => known.set(`${x},${z}`, got[k]));
  raw.sites[key] = { grid, along: Object.fromEntries(known) };
  console.log(`${s.name}: ${s.under.length} ways under, ${need.length + (have ? 0 : pts.length)} heights fetched`);
}
// The same for the roads over the track and the paths under it, with dom1 along the roads: their surface on the bridge.
const grid = (s) => { const pts = []; for (let j = 0; j < s.n; j++) for (let i = 0; i < s.n; i++) pts.push([s.x0 + i * 5, s.z0 + j * 5]); return pts; };
for (const s of [...overs, ...unders]) {
  const key = `${s.road ? 'over' : 'under'} ${s.x0},${s.z0},${s.n}`, have = raw.sites[key] ?? {}, line = (s.road ?? s.path).map(([x, z]) => [r2(x), r2(z)]);
  have.grid ??= await sample('dtm1', grid(s));
  for (const kind of s.road ? ['dtm1', 'dom1'] : ['dtm1']) {
    const known = new Map(Object.entries(have[kind] ?? {})), need = line.filter(([x, z]) => !known.has(`${x},${z}`)), got = need.length ? await sample(kind, need) : [];
    need.forEach(([x, z], k) => known.set(`${x},${z}`, got[k]));
    have[kind] = Object.fromEntries(known);
  }
  raw.sites[key] = have; writeFileSync(RAW, JSON.stringify(raw));
  console.log(`${s.name}: way ${s.id}, ${line.length} points along`);
}
writeFileSync(RAW, JSON.stringify(raw));

let body = '';
for (const s of sites) {
  const { grid, along } = raw.sites[`${s.x0},${s.z0},${s.n}`], x1 = s.x0 + (s.n - 1) * 5, z1 = s.z0 + (s.n - 1) * 5, rows = [], rails = [], deck = [];
  for (let j = 0; j < s.n; j++) rows.push(grid.slice(j * s.n, (j + 1) * s.n).map((v) => Math.round((v - 100) * 100)).join(' '));
  // Every metro rail point within 12 m of the place but those in tunnels, as x, z, height: those on the ground lie level with the land beside them; those of the bridge are its deck.
  net.edges.forEach((e) => { if (e.third && !e.tunnel) for (let k = 0; k < e.y.length; k++) { const x = e.p[2 * k], z = e.p[2 * k + 1]; if (x > s.x0 - 12 && x < x1 + 12 && z > s.z0 - 12 && z < z1 + 12) (e.bridge ? deck : rails).push(r2(x), r2(z), r2(e.y[k])); } });
  const ways = s.under.map((u) => `      { id: ${u.id}, name: '${u.name.replace(/'/g, "\\'")}', foot: ${u.foot}, w: ${u.w}, line: [${u.line.map(([x, z]) => `${r2(x)}, ${r2(z)}, ${r2(along[`${r2(x)},${r2(z)}`])}`).join(', ')}] },`).join('\n');
  body += `  {\n    at: [${r2(s.x)}, ${r2(s.z)}], x0: ${s.x0}, z0: ${s.z0}, nx: ${s.n},\n    ground: \`\n${rows.join('\n')}\`,\n    rails: [${rails.join(', ')}],\n    deck: [${deck.join(', ')}],\n    under: [\n${ways}\n    ],\n  },\n`;
}
/** The rails of each piece of open track there, as x, z and height, in order along it. */
const metro = (s) => net.edges.flatMap((e) => {
  if (!e.third || e.tunnel) return [];
  const rails = [];
  for (let k = 0; k < e.y.length; k++) { const x = e.p[2 * k], z = e.p[2 * k + 1]; if (x > s.x0 - 12 && x < s.x0 + (s.n - 1) * 5 + 12 && z > s.z0 - 12 && z < s.z0 + (s.n - 1) * 5 + 12) rails.push(r2(x), r2(z), r2(e.y[k])); }
  return rails.length > 6 ? [`[${rails.join(', ')}]`] : [];
}).join(', ');
const rows = (s) => { const g = raw.sites[`${s.road ? 'over' : 'under'} ${s.x0},${s.z0},${s.n}`].grid, out = []; for (let j = 0; j < s.n; j++) out.push(g.slice(j * s.n, (j + 1) * s.n).map((v) => Math.round((v - 100) * 100)).join(' ')); return out.join('\n'); };
let overBody = '', underBody = '';
for (const s of overs) {
  const h = raw.sites[`over ${s.x0},${s.z0},${s.n}`], at = ([x, z]) => `${r2(x)},${r2(z)}`;
  overBody += `  {\n    name: '${s.name}', id: ${s.id}, at: [${s.at.join(', ')}], top: ${s.top}, thick: ${s.thick}, foot: ${s.foot}, w: ${s.w}, length: ${r2(s.length)}, x0: ${s.x0}, z0: ${s.z0}, nx: ${s.n},\n    ground: \`\n${rows(s)}\`,\n    tracks: [${metro(s)}],\n` +
    `    road: [${s.road.map((q) => `${r2(q[0])}, ${r2(q[1])}, ${r2(q[2])}, ${r2(h.dtm1[at(q)])}, ${r2(h.dom1[at(q)])}`).join(', ')}],\n    beside: [${s.beside.map((b) => `[${b.line.map(([x, z]) => `${r2(x)}, ${r2(z)}`).join(', ')}]`).join(', ')}],\n  },\n`;
}
for (const s of unders) {
  const h = raw.sites[`under ${s.x0},${s.z0},${s.n}`], at = ([x, z]) => `${r2(x)},${r2(z)}`;
  underBody += `  {\n    name: '${s.name}', id: ${s.id}, at: [${s.at.join(', ')}], w: ${s.w}, x0: ${s.x0}, z0: ${s.z0}, nx: ${s.n},\n    ground: \`\n${rows(s)}\`,\n    tracks: [${metro(s)}],\n` +
    `    path: [${s.path.map((q) => `${r2(q[0])}, ${r2(q[1])}, ${r2(h.dtm1[at(q)])}`).join(', ')}],\n  },\n`;
}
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
 * tools/metro.mjs; 0 where it needs none), the ground every 5 m from (x0, z0) as above, the rails of each piece of open track there, and the road's line every 2 m as
 * x, z, metres along from the start of the bridge way, the bare ground (dtm1) and the surface with the bridge on it (dom1); \`beside\`, the
 * footways on bridges of their own beside it.
 */
export interface Over { name: string; id: number; at: readonly [number, number]; top: number; thick: number; foot: boolean; w: number; length: number; x0: number; z0: number; nx: number; ground: string; tracks: readonly (readonly number[])[]; road: readonly number[]; beside: readonly (readonly number[])[] }
export const OVERS: readonly Over[] = [
${overBody}];

/** The paths under the open track in short tunnels: as above, and the path's line every 2 m as x, z and the bare ground (dtm1). */
export interface Under { name: string; id: number; at: readonly [number, number]; w: number; x0: number; z0: number; nx: number; ground: string; tracks: readonly (readonly number[])[]; path: readonly number[] }
export const UNDERS: readonly Under[] = [
${underBody}];
`);
console.log(`wrote ${OUT}, ${sites.length} bridges, ${overs.length} roads over the track and ${unders.length} paths under it`);
