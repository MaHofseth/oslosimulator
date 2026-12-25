// The road from Vækerø through Røa to Bogstad (Vækerøveien, and Sørkedalsveien from the crossing at Røa on), and the land round Bogstadvannet.
// The map's grid of 50 m knows neither: here is Kartverket's model of the bare ground (dtm1) every 10 m along the road and all round the lake, and every
// 5 m along the middle of the road itself, which is laid at that height. Lakes get level water with a bed under it, and a shore where the map has it.
// Fetch from the root, which also writes src/world/areas/bogstad/plan.ts: node tools/bogstad.mjs
// Sources: Kartverket, hoydedata.no (CC BY 4.0); OpenStreetMap contributors (ODbL).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { project, unproject } from './geo.mjs';
import { inside } from './osm.mjs';

const RAW = 'data/raw/bogstad-dtm1.json', EXTRA = 'data/raw/city/tiles/bogstad.json', PLAN = 'src/world/areas/bogstad/plan.ts';
const STEP = 10, SQ = 500, PER = SQ / STEP;
/** The land round the lake and the golf course that is all Kartverket's: x0, z0, x1, z1. To the south and the east it goes over into the map's in SOFT metres. */
const BOX = [-7510, -7010, -5000, -4000], SOFT = 60;
/** Beside the road it is Kartverket's as far as NEAR metres from the middle, and the map's from FAR on. */
const NEAR = 45, FAR = 100;
/** Metres: how close to the middle of the road its own heights count, and how far apart they are measured. */
const ON = 4, ALONG = 5;
/** Waters that get a level surface, by OpenStreetMap way. The small ponds are painted, as everywhere. */
export const LAKES = { 4351126: 'Bogstadvannet', 71433657: 'Jegersborgdammen', 168152336: 'the pond by the south end of the golf course', 147491913: 'the pond by the east side of the golf course' };
/** Metres: the land by the water stands at least so much over it, the bed goes down to at most so much under it, and the shore is shaped so far to each side. */
const OVER = 0.25, DEEP = 3, SHORE = 16;

const named = (t) => t?.highway && ((t.name === 'Vækerøveien' && /^(primary|secondary)$/.test(t.highway)) || (t.name === 'Sørkedalsveien' && /^(secondary|tertiary)$/.test(t.highway)));
/** The pieces of the road, from where it leaves the bridge over the railway at Vækerø. Sørkedalsveien's old end at Røa, which is another street, is not among them. */
export function roads(index, line) {
  const out = new Map();
  for (const e of index.values()) if (e.type === 'way' && named(e.tags)) { const p = line(e); if (p.length > 1 && p.every(([x, z]) => z < 199 && x < -4050 && !(e.id === 150071638))) out.set(e.id, { id: e.id, p, bridge: !!e.tags.bridge && e.tags.bridge !== 'no' }); }
  return out;
}

const seg = (x, z, a, b) => { const ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1))); return { d: Math.hypot(a[0] + ux * t - x, a[1] + uz * t - z), t }; };
const every = (p, by) => { const out = [p[0]]; for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / by)); for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); } return out; };

let data;
const load = () => (data ??= existsSync(RAW) ? tidy(JSON.parse(readFileSync(RAW, 'utf8'))) : null);
/** Where a piece of the road ends on a bridge the survey has the ground under it, metres too low: that end goes on as the road before it does. */
function tidy(d) {
  for (const l of Object.values(d.road)) for (const [a, b, c] of [[0, 1, 2], [l.length - 1, l.length - 2, l.length - 3]]) {
    if (l.length < 3 || Math.abs(l[a][2] - l[b][2]) < 100) continue;
    const far = (i, j) => Math.hypot(l[i][0] - l[j][0], l[i][1] - l[j][1]); l[a][2] = Math.round(l[b][2] + ((l[b][2] - l[c][2]) * far(a, b)) / (far(b, c) || 1));
  }
  return d;
}
/** The pieces of the road, by OpenStreetMap way: they are drawn as streets along the lines are, with a bed of their own, kerbs, marks and traffic (tools/world.mjs). */
export const ROADS = new Set(Object.keys(load()?.road ?? {}).map(Number));

/** Heights with this land in them, only for the town away from the lines: near those, where the land is finer already, it stays as it is. `road(x, z)` is the height of the road there, if any. */
export function bogland(heights) {
  const d = load(); if (!d) return heights;
  const node = (i, j) => { const a = Math.floor(i / PER), b = Math.floor(j / PER), v = d.land[`${a}_${b}`]?.[(j - b * PER) * PER + i - a * PER]; return v == null ? undefined : v / 100; };
  const lines = Object.values(d.road), C = 50, cells = new Map();
  for (const l of lines) for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i]; for (let u = Math.floor((Math.min(a[0], b[0]) - FAR) / C); u <= Math.floor((Math.max(a[0], b[0]) + FAR) / C); u++) for (let v = Math.floor((Math.min(a[1], b[1]) - FAR) / C); v <= Math.floor((Math.max(a[1], b[1]) + FAR) / C); v++) { const k = `${u}_${v}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push([a, b]); } }
  const nearest = (x, z) => { let best; for (const [a, b] of cells.get(`${Math.floor(x / C)}_${Math.floor(z / C)}`) ?? []) { const q = seg(x, z, a, b); if (!best || q.d < best.d) best = { d: q.d, h: (a[2] + (b[2] - a[2]) * q.t) / 100 }; } return best; };
  const lakes = d.lakes.map((l) => ({ ...l, box: [0, 1].flatMap((c) => [Math.min(...l.p.map((q) => q[c])) - SHORE - STEP, Math.max(...l.p.map((q) => q[c])) + SHORE + STEP]) }));
  const memo = new Map();
  /** The land at a point of the 10 m grid, shaped where it is by a lake or under it. */
  const shaped = (i, j) => {
    const k = `${i}_${j}`; if (memo.has(k)) return memo.get(k);
    const x = i * STEP, z = j * STEP; let h = node(i, j);
    if (h !== undefined) for (const l of lakes) {
      if (x < l.box[0] || x > l.box[1] || z < l.box[2] || z > l.box[3]) continue;
      let r = Infinity, at; l.p.forEach((a, n) => { const b = l.p[(n + 1) % l.p.length], q = seg(x, z, a, b); if (q.d < r) { r = q.d; at = [a[0] + (b[0] - a[0]) * q.t, a[1] + (b[1] - a[1]) * q.t]; } });
      if (!inside([x, z], l.p)) { if (r < SHORE) h = Math.max(h, l.y + Math.max(OVER, r * 0.05)); continue; }
      // The bed falls as steeply as the bank beside it rises, so that the straight line between two points of the grid meets the water where the shore is.
      const ux = (at[0] - x) / (r || 1), uz = (at[1] - z) / (r || 1), bank = node(Math.round((at[0] + ux * STEP) / STEP), Math.round((at[1] + uz * STEP) / STEP)) ?? l.y, steep = Math.max(0.08, Math.min(0.5, (bank - l.y) / STEP));
      h = l.y - Math.max(0.15, Math.min(DEEP, r * steep));
    }
    memo.set(k, h); return h;
  };
  const at = (x, z) => { const i = Math.floor(x / STEP), j = Math.floor(z / STEP), u = x / STEP - i, v = z / STEP - j; let sum = 0; for (const [a, b, w] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) if (w > 1e-9) { const h = shaped(i + a, j + b); if (h === undefined) return undefined; sum += h * w; } return sum; };
  const ease = (v) => Math.max(0, Math.min(1, v));
  return { ...heights,
    at(x, z) {
      const old = heights.at(x, z), q = nearest(x, z), w = Math.max(ease(Math.min((BOX[2] + SOFT - x) / SOFT, (BOX[3] + SOFT - z) / SOFT)), q ? ease((FAR - q.d) / (FAR - NEAR)) : 0) * (1 - Math.min(1, heights.near?.(x, z)?.w ?? 0)); if (!(w > 0)) return old;
      const h = at(x, z); return h === undefined ? old : old + (h - old) * w;
    },
    road(x, z) { const q = nearest(x, z); return q && q.d < ON ? q.h : undefined; },
  };
}

/** The map along the lines with the road, the streets that meet it and their crossings: what lines are painted from (tools/marks.mjs). `all` is the map with the city's tiles. */
export function painted(osm, all) {
  const index = new Map(osm.index), nodes = new Set([...ROADS].flatMap((id) => all.index.get(`way/${id}`)?.nodes ?? []));
  for (const [key, e] of all.index) if (e.type === 'way' && e.tags?.highway && e.nodes.some((n) => nodes.has(n))) { index.set(key, e); for (const n of e.nodes) { const k = `node/${n}`, v = all.index.get(k); if (v) index.set(k, v); } }
  return { ...osm, index };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { loadOsm, geometry } = await import('./osm.mjs'), { withTiles } = await import('./city.mjs'), { sample } = await import('./heights1m.mjs'), { pixels, UA } = await import('./greenery.mjs');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  if (!existsSync(EXTRA)) { // what tools/city.mjs does not ask for: bunkers, reeds, rows of trees, fields and jetties
    const box = [...unproject(BOX[0], BOX[3]), ...unproject(-4500, BOX[1])].map((v) => v.toFixed(4)).join(','), want = ['way[golf]', 'way[natural~"^(sand|beach|wetland|tree_row)$"]', 'way[landuse~"^(farmyard|farmland|orchard)$"]', 'way[man_made=pier]', 'way[leisure~"^(golf_course|swimming_area|slipway)$"]', 'way[historic]', 'relation[historic][building]'];
    const servers = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'], query = `[out:json][timeout:60][bbox:${box}];(${want.map((w) => `${w};`).join('')});out body;>;out skel qt;`;
    for (let n = 0; ; n++) try { const r = await fetch(servers[n % 2], { method: 'POST', headers: UA, body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(70_000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); const j = await r.json(); if (j.remark) throw new Error(j.remark); writeFileSync(EXTRA, JSON.stringify(j.elements)); console.log(`${j.elements.length} elements more of the golf course and the farm`); break; } catch (e) { if (n === 7) throw e; console.log(e.message); await wait(5000); }
  }
  const osm = withTiles(await loadOsm()), geo = geometry(osm.index), way = roads(osm.index, geo.line), old = load(), out = { source: 'Kartverket hoydedata.no dtm1 (CC BY 4.0), OpenStreetMap (ODbL), December 2026', land: old?.land ?? {}, road: {}, lakes: [] };
  // ---------- the land, by squares of 500 m; a point of the grid is the middle of a pixel ----------
  const want = new Set(), add = (x, z) => want.add(`${Math.floor(x / SQ)}_${Math.floor(z / SQ)}`);
  for (let x = BOX[0]; x <= BOX[2] + SOFT + STEP; x += 50) for (let z = BOX[1]; z <= BOX[3] + SOFT + STEP; z += 50) add(x, z);
  for (const { p } of way.values()) for (const [x, z] of every(p, 40)) for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) add(x + a * (FAR + STEP), z + b * (FAR + STEP));
  const todo = [...want].filter((k) => !out.land[k]); let bytes = 0; console.log(`${todo.length} squares of ${want.size} to fetch`);
  await Promise.all([0, 1, 2].map(async () => { while (todo.length) {
    const k = todo.shift(), [i, j] = k.split('_').map(Number), [north, west] = unproject(i * SQ - STEP / 2, j * SQ - STEP / 2), [south, east] = unproject((i + 1) * SQ - STEP / 2, (j + 1) * SQ - STEP / 2);
    const url = `https://wcs.geonorge.no/skwms1/wcs.hoyde-dtm-nhm-25832?service=WCS&version=1.0.0&request=GetCoverage&coverage=nhm_dtm_topo_25832&crs=EPSG:4326&response_crs=EPSG:4326&bbox=${west},${south},${east},${north}&width=${PER}&height=${PER}&format=GeoTIFF&interpolation=bilinear`;
    for (let n = 0; ; n++) try { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(60_000) }), b = Buffer.from(await r.arrayBuffer()); if (!r.ok || b.length < PER * PER * 4) throw new Error(`HTTP ${r.status}, ${b.length} bytes`); bytes += b.length; out.land[k] = Array.from(pixels(b), (v) => (Number.isFinite(v) && v > -20 && v < 900 ? Math.round(v * 100) : null)); break; } catch (e) { if (n === 5) throw e; await wait(3000); }
  } }));
  // ---------- the middle of the road ----------
  const lines = [...way.values()].map((r) => ({ ...r, q: every(r.p, ALONG) })), h = await sample('dtm1', lines.flatMap((r) => r.q)); let n = 0;
  for (const r of lines) { const v = r.q.map(() => h[n++]); if (r.bridge) { const a = v[0], b = v.at(-1); v.forEach((_, i) => { v[i] = a + ((b - a) * i) / (v.length - 1); }); } out.road[r.id] = r.q.map(([x, z], i) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10, Math.round(v[i] * 100)]); }
  // ---------- the lakes: as high as most of the laser's picture of them ----------
  for (const [id, name] of Object.entries(LAKES)) {
    const e = osm.index.get(`way/${id}`); if (!e) { console.log(`${name} is not in the tiles`); continue; }
    const p = geo.line(e).slice(0, -1), v = []; for (let x = Math.ceil(Math.min(...p.map((q) => q[0])) / STEP); x * STEP < Math.max(...p.map((q) => q[0])); x++) for (let z = Math.ceil(Math.min(...p.map((q) => q[1])) / STEP); z * STEP < Math.max(...p.map((q) => q[1])); z++) if (inside([x * STEP, z * STEP], p)) { const a = Math.floor(x / PER), b = Math.floor(z / PER), y = out.land[`${a}_${b}`]?.[(z - b * PER) * PER + x - a * PER]; if (y != null) v.push(y); }
    v.sort((a, b) => a - b); const y = v[Math.floor(v.length / 2)] / 100; out.lakes.push({ id: +id, name, y, p: p.map((q) => q.map((c) => Math.round(c * 10) / 10)) }); console.log(`${name}: ${y} m, ${v[Math.floor(v.length * 0.1)] / 100} to ${v[Math.floor(v.length * 0.9)] / 100}, ${v.length} points`);
  }
  writeFileSync(RAW, JSON.stringify(out)); mkdirSync(PLAN.slice(0, PLAN.lastIndexOf('/')), { recursive: true });
  writeFileSync(PLAN, `/**
 * Written by tools/bogstad.mjs: the lakes with a level surface round Bogstad, the height of their water in metres and their shores (x, z), from
 * OpenStreetMap (ODbL) and Kartverket's dtm1 (CC BY 4.0). No graphics.
 */
export interface Lake { name: string; y: number; p: readonly number[] }
export const LAKES: readonly Lake[] = [
${out.lakes.map((l) => `  { name: '${l.name}', y: ${l.y}, p: [${l.p.flat().join(', ')}] },`).join('\n')}
];
`);
  console.log(`${way.size} pieces of road, ${lines.reduce((a, r) => a + r.q.length, 0)} heights along them; ${(bytes / 1e6).toFixed(1)} MB of pictures`);
}
