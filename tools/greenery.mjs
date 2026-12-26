// What grows and stands beside the metro's open lines: trees and bushes as Kartverket's laser saw them, and OpenStreetMap's hedges, fences,
// walls, streams and fields, which the other tiles (tools/fetch.mjs) leave out. The map had one bare lawn there, under which a third of the land
// is wood and gardens.
//   Trees: the surface (dom1) less the bare ground (dtm1), 1 m apart; each top is a tree. Its kind is a guess from how steeply its crown falls off.
//   Heights: Kartverket, hoydedata.no (CC BY 4.0). The rest: OpenStreetMap contributors (ODbL).
// Fetch from the root, one of PARTS: node tools/greenery.mjs west [folder to keep the height pictures in, about 100 MB; without one they are let go of]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { TILE, project, tileOf, unproject } from './geo.mjs';
import { AREAS } from './places.mjs';
import { save } from './files.mjs';

/** Oslo inside Ring 2, where the town is on the map from side to side. */
export const TOWN = AREAS[0].p, inside = (x, z, p) => { let hit = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) hit = !hit; return hit; };
/**
 * The metro lines of each part (with `tram`, the tramways instead), and how far it goes; or with `all` every place in a ring, or single `ways` of OSM's.
 * Parts may overlap.
 * A new part is a new row, a fetch and a map build.
 */
const PARTS = {
  west: { lines: ['1', '2', '3'], within: ([x, z]) => x < -880 && z < 1800 },
  east: { lines: ['1', '2', '3', '4', '5'], within: ([x]) => x > 2500 },
  north: { lines: ['4', '5'], within: ([x]) => x > -1500 && x <= 2500 }, // Sognsvannsbanen and the Ring
  tram: { tram: true, within: ([x, z]) => !inside(x, z, TOWN) },
  town: { all: TOWN },
  turning: { ways: [218301427] }, // the track beyond Frognerseteren, which is in no line's relation (TURNING in metro.mjs)
  parks: { all: AREAS.find((a) => a.name.startsWith('Frognerparken')).p }, // Frognerparken and Vestre gravlund
  bogstad: { all: [[-4620, -3420], [-4640, -4300], [-4760, -4900], [-4900, -5250], [-5000, -5700], [-5250, -6000], [-5450, -6350], [-5750, -6600], [-6050, -6550], [-5950, -6100], [-5880, -5600], [-5900, -5150], [-5850, -4850], [-5500, -4750], [-4980, -4750], [-4900, -4300], [-4760, -3700], [-4740, -3420]] }, // along Sørkedalsveien from Røa, the golf course and Bogstad gård
  liabakken: { all: [[-4920, -5880], [-4460, -5880], [-4460, -4860], [-4920, -4860]] }, // the slope of Olaf Bulls vei
};
const HEDGES = 'data/raw/hedges.json';
const file = (part) => `data/raw/greenery-${part}.json`;
/** What the laser saw and is no tree though it stands by itself: x, z and how far round. The stair up to the garden front of Bogstad gård, and the roofs of its two pavilions. */
const THINGS = [[-5695.4, -5875.2, 6], [-5820, -5913.1, 5], [-5709.9, -5783.8, 5]];
/** Metres to each side of the tracks: as far as the map has houses beside the metro (REACH in world.mjs). */
const REACH = 150;
/** Scrub lower than a man is a bush only so near the rails, metres, where one sees it: beside the metro, and beside a tramway outside the town. */
const BANK = { metro: 35, tram: 18 }, SCRUB = 1;
/** The squares of 25 m in which the trees are known, 20 x 20 to a chunk, and the pictures of heights that are asked for. */
export const CELL = 25, SQUARE = 250;
export const UA = { 'User-Agent': 'osm-data-script/1.0' };

export const segment = (x, z, a, b) => { const ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1))); return Math.hypot(a[0] + ux * t - x, a[1] + uz * t - z); };
/** Points by squares of 50 m, to ask how far the nearest is, up to `reach`. */
function nearby(points) {
  const cells = new Map(), at = (v) => Math.floor(v / 50);
  for (const p of points) { const k = `${at(p[0])}_${at(p[1])}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(p); }
  return (x, z, reach) => { let d = Infinity; const r = Math.ceil(reach / 50); for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const p of cells.get(`${at(x) + i}_${at(z) + j}`) ?? []) d = Math.min(d, Math.hypot(p[0] - x, p[1] - z)); return d; };
}
const every10 = (p) => p.slice(1).flatMap((b, i) => { const a = p[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10)); return Array.from({ length: n + 1 }, (_, k) => [0, 1].map((c) => a[c] + ((b[c] - a[c]) * k) / n)); });
/** The open track of a part's lines, every 10 m. */
function course({ lines, within, tram, all: ring, ways }, osm, geo) {
  if (ways) return ways.flatMap((id) => every10(geo.line(osm.index.get(`way/${id}`))));
  if (ring) { const out = []; const [x0, x1, z0, z1] = [0, 1].flatMap((c) => [Math.floor(Math.min(...ring.map((q) => q[c])) / 50) * 50, Math.max(...ring.map((q) => q[c]))]); for (let x = x0; x < x1; x += 50) for (let z = z0; z < z1; z += 50) if (inside(x, z, ring)) out.push([x, z]); return out; }
  if (tram) return [...osm.index.values()].filter((w) => w.type === 'way' && w.tags?.railway === 'tram' && w.tags.tunnel !== 'yes' && w.tags.service !== 'yard').flatMap((w) => every10(geo.line(w))).filter(within);
  const all = JSON.parse(readFileSync('data/raw/metro/lines.json', 'utf8')), index = new Map(all.map((e) => [`${e.type}/${e.id}`, e])), out = [];
  for (const id of new Set(all.filter((e) => e.type === 'relation' && lines.includes(e.tags.ref)).flatMap((r) => r.members.filter((m) => m.type === 'way' && !m.role).map((m) => m.ref)))) {
    const w = index.get(`way/${id}`); if (!w || w.tags?.tunnel === 'yes') continue;
    out.push(...every10(w.nodes.map((n) => index.get(`node/${n}`)).filter(Boolean).map((n) => project(n.lat, n.lon))));
  }
  return out.filter(within);
}

/** A picture of heights: uncompressed 32-bit floats, in strips or tiles. */
export function pixels(b) {
  const at = b.readUInt32LE(4), tag = {};
  for (let i = 0, n = b.readUInt16LE(at); i < n; i++) {
    const o = at + 2 + i * 12, kind = b.readUInt16LE(o + 2), count = b.readUInt32LE(o + 4), size = { 3: 2, 4: 4 }[kind]; if (!size) continue;
    const from = count * size <= 4 ? o + 8 : b.readUInt32LE(o + 8); tag[b.readUInt16LE(o)] = Array.from({ length: count }, (_, k) => (kind === 3 ? b.readUInt16LE(from + k * 2) : b.readUInt32LE(from + k * 4)));
  }
  const [w] = tag[256], [h] = tag[257], tiled = !!tag[322], tw = tiled ? tag[322][0] : w, th = tiled ? tag[323][0] : tag[278]?.[0] ?? h, across = Math.ceil(w / tw), out = new Float32Array(w * h);
  (tag[324] ?? tag[273]).forEach((from, q) => { const x0 = (q % across) * tw, y0 = Math.floor(q / across) * th; for (let y = 0; y < th && y0 + y < h; y++) for (let x = 0; x < tw && x0 + x < w; x++) out[(y0 + y) * w + x0 + x] = b.readFloatLE(from + (y * tw + x) * 4); });
  return out;
}

export const EDGE = 3, N = SQUARE + 2 * EDGE, COARSE = 100;
export async function picture(kind, i, j, keep) {
  const name = keep && `${keep}/${i}_${j}-${kind}.tif`; if (name && existsSync(name)) return pixels(readFileSync(name));
  const m = kind === 'dom' ? EDGE : 0, px = kind === 'dom' ? N : COARSE, [north, west] = unproject(i * SQUARE - m, j * SQUARE - m), [south, east] = unproject((i + 1) * SQUARE + m, (j + 1) * SQUARE + m);
  const url = `https://wcs.geonorge.no/skwms1/wcs.hoyde-${kind}-nhm-25832?service=WCS&version=1.0.0&request=GetCoverage&coverage=nhm_${kind}_topo_25832&crs=EPSG:4326&response_crs=EPSG:4326&bbox=${west},${south},${east},${north}&width=${px}&height=${px}&format=GeoTIFF&interpolation=bilinear`;
  for (let t = 0; ; t++) try {
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(60_000) }), b = Buffer.from(await r.arrayBuffer()); if (!r.ok || b.length < px * px * 4) throw new Error(`HTTP ${r.status}, ${b.length} bytes`);
    if (name) save(name, b);
    return pixels(b);
  } catch (e) { if (t === 4) throw e; await new Promise((r) => setTimeout(r, 3000)); }
}

const WANT = ['way[barrier~"^(fence|hedge|wall|retaining_wall)$"]', 'way[waterway~"^(stream|river|ditch)$"]', 'way[landuse~"^(farmland|meadow|orchard)$"]', 'relation[landuse~"^(farmland|meadow)$"]', 'way[amenity=parking]'];
async function osmLines(points) {
  const keys = new Set(); for (const [x, z] of points) for (const a of [-200, 0, 200]) for (const b of [-200, 0, 200]) keys.add(tileOf(x + a, z + b));
  const list = [...keys].sort(), found = new Map(), servers = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
  for (let i = 0; i < list.length; i += 9) {
    const query = `[out:json][timeout:60];(${list.slice(i, i + 9).flatMap((k) => { const [a, o] = k.split('_').map(Number), box = [a * TILE.lat, o * TILE.lon, (a + 1) * TILE.lat, (o + 1) * TILE.lon].map((v) => v.toFixed(4)).join(','); return WANT.map((w) => `${w}(${box});`); }).join('')});out geom qt;`;
    for (let t = 0; ; t++) try {
      const r = await fetch(servers[t % 2], { method: 'POST', headers: UA, body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(80_000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json(); if (j.remark) throw new Error(j.remark);
      for (const e of j.elements) found.set(`${e.type}/${e.id}`, e);
      break;
    } catch (e) { if (t === 7) throw e; console.log(`${e.message}, once more`); await new Promise((r) => setTimeout(r, 6000)); }
  }
  const round = (v) => Math.round(v * 10) / 10, flat = (g) => g.filter(Boolean).flatMap((q) => project(q.lat, q.lon).map(round));
  return [...found.values()].map((e) => ({ id: e.id, type: e.type, tags: e.tags, ...(e.type === 'way' ? { p: flat(e.geometry) } : { rings: e.members.filter((m) => m.geometry).map((m) => ({ role: m.role, p: flat(m.geometry) })) }) }));
}

// Not awaited: city.mjs, which it reads with, reads this file itself, and the two would wait for each other.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) (async () => {
  const name = process.argv[2], part = PARTS[name], keep = process.argv[3]; if (!part) throw new Error(`Which part? ${Object.keys(PARTS).join(', ')}`);
  if (keep) mkdirSync(keep, { recursive: true });
  const { loadOsm, geometry } = await import('./osm.mjs'), { roadways, WIDTH } = await import('./widths.mjs');
  const { withTiles } = await import('./city.mjs'), osm = withTiles(await loadOsm()), geo = geometry(osm.index), ways = roadways({ index: osm.index, geo }), points = course(part, osm, geo), track = nearby(points);
  const squares = new Set(), cover = new Set();
  for (const [x, z] of points) for (let a = -REACH; a <= REACH; a += CELL) for (let b = -REACH; b <= REACH; b += CELL) if (Math.hypot(a, b) <= REACH) squares.add(`${Math.floor((x + a) / SQUARE)}_${Math.floor((z + b) / SQUARE)}`);
  // What stands on the ground but does not grow: houses, streets with their cars, tracks with their trains and masts, bridges, car parks.
  const lines = await osmLines(points), things = new Map(), put = (p, by, closed, mask) => {
    const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]);
    for (let i = Math.floor((Math.min(...xs) - by - EDGE) / SQUARE); i <= Math.floor((Math.max(...xs) + by + EDGE) / SQUARE); i++) for (let j = Math.floor((Math.min(...zs) - by - EDGE) / SQUARE); j <= Math.floor((Math.max(...zs) + by + EDGE) / SQUARE); j++) { const k = `${i}_${j}`; if (!squares.has(k)) continue; if (!things.has(k)) things.set(k, []); things.get(k).push({ p, by, closed, mask }); }
  };
  for (const e of osm.index.values()) {
    const t = e.tags; if (!t || e.type === 'node') continue;
    if (t.building && t.building !== 'no') for (const { outer } of geo.polygons(e)) put(outer.slice(0, -1), 1.6, true, 1);
    else if (t.highway && e.type === 'way' && t.tunnel !== 'yes') { const p = geo.line(e), w = ways.get(e.id)?.w ?? (parseFloat(t.width) || WIDTH[t.highway.replace('_link', '')] || 2), foot = /footway|path|cycleway|steps|pedestrian/.test(t.highway); if (p.length > 1) put(p, w / 2 + (foot ? 0.2 : 0.8), false, t.bridge ? 1 : 2); }
    else if (t.railway && e.type === 'way' && t.tunnel !== 'yes') { const p = geo.line(e); if (p.length > 1) put(p, /^(platform|station)$/.test(t.railway) ? 2.5 : 3.6, false, 1); }
  }
  for (const l of lines) if (l.tags.amenity === 'parking' && l.p) put(l.p.flatMap((v, i) => (i % 2 ? [] : [[v, l.p[i + 1]]])), 0, true, 4);
  const trees = [], queue = [...squares], bank = part.all ? 0 : part.tram ? BANK.tram : BANK.metro; let covered = 0, all = 0;
  // How high a hedge is: what the laser saw every 2 m along it.
  const spots = new Map(); for (const l of lines) if (l.tags.barrier === 'hedge' && l.p) { l.seen = []; for (let i = 2; i < l.p.length; i += 2) { const [ax, az, bx, bz] = l.p.slice(i - 2, i + 2), n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2)); for (let q = 0; q < n; q++) { const x = ax + ((bx - ax) * (q + 0.5)) / n, z = az + ((bz - az) * (q + 0.5)) / n, k = `${Math.floor(x / SQUARE)}_${Math.floor(z / SQUARE)}`; if (!spots.has(k)) spots.set(k, []); spots.get(k).push([x, z, l]); } } }
  await Promise.all([0, 1, 2].map(async () => { while (queue.length) {
    const key = queue.shift(), [i, j] = key.split('_').map(Number), x0 = i * SQUARE - EDGE + 0.5, z0 = j * SQUARE - EDGE + 0.5;
    const [top, low] = await Promise.all([picture('dom', i, j, keep), picture('dtm', i, j, keep)]), mask = new Uint8Array(N * N), high = new Float32Array(N * N), soft = new Float32Array(N * N);
    const ground = (x, z) => { const s = SQUARE / COARSE, u = Math.max(0, Math.min(COARSE - 1.001, (x - i * SQUARE) / s - 0.5)), v = Math.max(0, Math.min(COARSE - 1.001, (z - j * SQUARE) / s - 0.5)), a = Math.floor(u), b = Math.floor(v), k = b * COARSE + a; return (low[k] * (1 - u + a) + low[k + 1] * (u - a)) * (1 - v + b) + (low[k + COARSE] * (1 - u + a) + low[k + COARSE + 1] * (u - a)) * (v - b); };
    for (const { p, by, closed, mask: m } of things.get(key) ?? []) {
      const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]), clip = (v) => Math.max(0, Math.min(N - 1, v));
      for (let b = clip(Math.floor(Math.min(...zs) - by - z0)); b <= clip(Math.ceil(Math.max(...zs) + by - z0)); b++) for (let a = clip(Math.floor(Math.min(...xs) - by - x0)); a <= clip(Math.ceil(Math.max(...xs) + by - x0)); a++) {
        const k = b * N + a; if (mask[k] & m) continue;
        const x = x0 + a, z = z0 + b; let on = closed && inside(x, z, p); for (let q = closed ? 0 : 1; q < p.length && !on && by; q++) on = segment(x, z, p[(q + p.length - 1) % p.length], p[q]) < by;
        if (on) mask[k] |= m;
      }
    }
    for (let k = 0; k < N * N; k++) high[k] = mask[k] & 1 ? 0 : Math.max(0, top[k] - ground(x0 + (k % N), z0 + Math.floor(k / N)));
    for (const [x, z, l] of spots.get(key) ?? []) { const a = Math.floor(x - x0 + 0.5), b = Math.floor(z - z0 + 0.5); let best = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) best = Math.max(best, high[(b + v) * N + a + u]); l.seen.push(best); }
    for (let b = 1; b < N - 1; b++) for (let a = 1; a < N - 1; a++) { let sum = high[b * N + a]; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) sum += high[(b + v) * N + a + u]; soft[b * N + a] = sum / 10; }
    for (let b = EDGE; b < N - EDGE; b++) for (let a = EDGE; a < N - EDGE; a++) {
      const k = b * N + a, h = soft[k], x = x0 + a, z = z0 + b; if ((a + b) % 9 === 0) { all++; if (h > 2.5) covered++; }
      if (h < (mask[k] & 4 ? 3 : 1.5) && !(h >= SCRUB && !(mask[k] & 4) && track(x, z, bank) < bank) || h > 42 || mask[k] & 3) continue;
      const r = Math.max(1.5, Math.min(3.6, 0.9 + h * 0.13)), R = Math.min(EDGE, Math.ceil(r)); let first = true;
      for (let v = -R; v <= R && first; v++) for (let u = -R; u <= R; u++) { if (!(u || v) || u * u + v * v > r * r) continue; const q = soft[k + v * N + u]; if (q > h || (q === h && (v < 0 || (v === 0 && u < 0)))) { first = false; break; } }
      if (!first || track(x, z, REACH) > REACH) continue;
      let ring = 0, n = 0; for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) { const d = Math.hypot(u, v); if (d >= 1.5 && d <= 2.6) { ring += high[k + v * N + u]; n++; } }
      const tall = Math.max(h, high[k]), drop = tall - ring / n, steep = z < -4200 && x < 1500 ? 2.6 : x > 2700 ? 3.3 : 3.8; // up by Holmenkollen and Sognsvann the wood is mostly spruce, out east mixed; in the valley half as many
      trees.push([Math.round(x * 10) / 10, Math.round(z * 10) / 10, Math.round(tall * 10) / 10, tall > 6 && drop > steep && drop < tall * 0.62 ? 1 : 0]);
    }
  } }));
  for (const [x, z] of points) for (let a = -REACH; a <= REACH; a += CELL) for (let b = -REACH; b <= REACH; b += CELL) { const i = Math.floor((x + a) / CELL), j = Math.floor((z + b) / CELL), far = Math.max(...[0, 1].flatMap((u) => [0, 1].map((v) => Math.hypot((i + u) * CELL - x, (j + v) * CELL - z)))); if (far <= REACH + 4) cover.add(`${i}_${j}`); }
  trees.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  // Trees hang over many a hedge, so the lower half counts. Less than half a metre is no hedge any more, or was never seen.
  for (const l of lines) if (l.seen) { const s = l.seen.sort((a, b) => a - b), h = s[Math.floor(s.length * 0.4)]; delete l.seen; if (h > 0.5 && h < 4) l.h = Math.round(h * 10) / 10; }
  const kept = lines.filter((l) => !l.tags.amenity && (l.p ? [l.p] : l.rings.map((r) => r.p)).some((p) => p.some((v, i) => i % 2 === 0 && track(v, p[i + 1], 300) < 300)));
  writeFileSync(file(name), JSON.stringify({ source: 'Kartverket hoydedata.no dom1 and dtm1 (CC BY 4.0), OpenStreetMap (ODbL), December 2026', trees, cover: [...cover], lines: kept }));
  console.log(`${squares.size} squares, ${(100 * covered / all).toFixed(0)} % under trees; ${trees.length} trees and bushes, ${trees.filter((t) => t[3]).length} of them conifers; ${kept.length} lines and fields`);
})();

// ---------- into the map ----------
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
/** Metres that a hedge or a fence keeps from a track, and pieces shorter than this are left out. */
const CLEAR = 3.4, SHORT = 3;
/** Lower or higher than this between the houses in town it is hardly a tree, but a parasol or a mast, metres. */
const LOW = 4.5, HIGH = 20;
/** In the parks in town great trees hang over the hedges, and what the laser saw is often those: none there is taken to be higher, metres. A guess. */
const CLIPPED = 1.4;
const KINDS = { hedge: {}, wall: { k: 1 }, retaining_wall: { k: 1 } };
/** Fences: wire mesh on posts unless OpenStreetMap says boards, rails or pickets. */
const fence = (t) => (/wood|slatted|board|roundpole|split_rail/.test(t.fence_type ?? t.material ?? '') ? { k: 3 } : /picket/.test(t.fence_type ?? '') ? { k: 2 } : { k: 4 });

/**
 * Where the models in src/world/areas/ have trees of their own, and none are added: metres to each side of a line. Torggata's beds, the squares and the
 * station at Majorstuen, Frederiks gate behind Historisk museum, the villas in Briskeby, and Akershus, which has walls and fences of its own, too.
 */
const AKERSHUS = [240, 580, 1140, 580, 1660];
export const PLANTED = [AKERSHUS, [7, 1220, 378, 1476, 103], [55, -690, -1188, -575, -1100], [22, -714, -1228, -776, -1370], [6, 385, 217, 426, 147], [7, -300, -570, -343, -520, -416, -437, -465, -378, -505, -333, -557, -272]];
const WALLED = [AKERSHUS];
const beside = ([by, ...l], x, z) => l.some((_, i) => i > 1 && i % 2 === 0 && segment(x, z, l.slice(i - 2, i), l.slice(i, i + 2)) < by);

/** Lines with fewer corners, nowhere more than `by` metres off. */
export function thin(p, by) {
  const n = p.length / 2; if (n < 3) return p;
  const keep = new Uint8Array(n), todo = [[0, n - 1]]; keep[0] = keep[n - 1] = 1;
  while (todo.length) { const [a, b] = todo.pop(); let far = by, at = -1; for (let i = a + 1; i < b; i++) { const d = segment(p[i * 2], p[i * 2 + 1], [p[a * 2], p[a * 2 + 1]], [p[b * 2], p[b * 2 + 1]]); if (d > far) { far = d; at = i; } } if (at > 0) { keep[at] = 1; todo.push([a, at], [at, b]); } }
  return p.filter((_, i) => keep[i >> 1]);
}

/**
 * Puts it all into the chunks: `canopy`, `hedges`, `streams` and the fields among `areas` (formats in src/map.ts). `edges` are the tracks. Without the
 * raw data the map is as it was. Trees the map has by other means are left alone, and those here that stand by one are left out.
 */
export function greenery(chunks, size, edges) {
  const notes = [], n = size / CELL, rails = nearby(edges.filter((e) => !e.tunnel).flatMap((e) => e.xz)), by = new Map(), lines = new Map(), of = (x, z) => `${Math.floor(x / size)}_${Math.floor(z / size)}`;
  const own = (k) => { if (!by.has(k)) by.set(k, { mask: new Uint8Array(n * n), trees: [] }); return by.get(k); };
  // Where parts overlap they have the same trees and lines, as they are read from the same pictures: each is planted once.
  for (const name of Object.keys(PARTS)) {
    if (!existsSync(file(name))) { notes.push(`no ${file(name)}: node tools/greenery.mjs ${name}`); continue; }
    const part = JSON.parse(readFileSync(file(name), 'utf8'));
    for (const c of part.cover) { const [i, j] = c.split('_').map(Number), k = `${Math.floor(i / n)}_${Math.floor(j / n)}`; if (chunks.has(k)) own(k).mask[(j - Math.floor(j / n) * n) * n + i - Math.floor(i / n) * n] = 1; }
    for (const t of part.trees) if (!THINGS.some(([x, z, r]) => Math.hypot(x - t[0], z - t[1]) < r)) by.get(of(t[0], t[1]))?.trees.push(t);
    for (const l of part.lines) lines.set(`${l.type}/${l.id}`, l);
  }
  // The hedges of the gardens (tools/hedges.mjs), where neither OpenStreetMap nor another list has something along there already.
  if (existsSync(HEDGES)) {
    const known = new Map(), at = (v) => Math.floor(v / 50), learn = (p) => { for (let i = 2; i < p.length; i += 2) { const a = [p[i - 2], p[i - 1]], b = [p[i], p[i + 1]]; for (let u = at(Math.min(a[0], b[0]) - 3); u <= at(Math.max(a[0], b[0]) + 3); u++) for (let v = at(Math.min(a[1], b[1]) - 3); v <= at(Math.max(a[1], b[1]) + 3); v++) { const k = `${u}_${v}`; if (!known.has(k)) known.set(k, []); known.get(k).push([a, b]); } } };
    for (const l of lines.values()) if (l.p && l.tags.barrier) learn(l.p);
    for (const c of chunks.values()) for (const h of c.hedges ?? []) learn(h.p);
    JSON.parse(readFileSync(HEDGES, 'utf8')).hedges.forEach(({ p, h }, n) => {
      const free = apart(p, (x, z) => !(known.get(`${at(x)}_${at(z)}`) ?? []).some(([a, b]) => segment(x, z, a, b) < 2.2) && !PLANTED.some((l) => beside(l, x, z)));
      free.forEach((q, i) => { if (long(q) >= 5) lines.set(`hedge/${n}/${i}`, { type: 'way', p: q, tags: { barrier: 'hedge', height: h } }); });
    });
  } else notes.push(`no ${HEDGES}: node tools/hedges.mjs`);
  // What the laser saw along a hedge or a wall is that, and no row of bushes on top of it.
  const rows = new Map(); for (const l of lines.values()) if (l.p && /hedge|wall/.test(l.tags.barrier ?? '')) for (let i = 2; i < l.p.length; i += 2) { const a = [l.p[i - 2], l.p[i - 1]], b = [l.p[i], l.p[i + 1]]; for (let u = Math.floor((Math.min(a[0], b[0]) - 2) / 50); u <= Math.floor((Math.max(a[0], b[0]) + 2) / 50); u++) for (let v = Math.floor((Math.min(a[1], b[1]) - 2) / 50); v <= Math.floor((Math.max(a[1], b[1]) + 2) / 50); v++) { const q = `${u}_${v}`; if (!rows.has(q)) rows.set(q, []); rows.get(q).push([a, b]); } }
  const inRow = (x, z) => (rows.get(`${Math.floor(x / 50)}_${Math.floor(z / 50)}`) ?? []).some(([a, b]) => segment(x, z, a, b) < 1.4);
  let planted = 0;
  for (const [k, { mask, trees: list }] of by) {
    const [i, j] = k.split('_').map(Number), c = chunks.get(k), there = nearby([...pairs(c.trees), ...triples(c.garden ?? [])]);
    let bits = ''; for (let q = 0; q < n * n; q += 6) { let v = 0; for (let b = 0; b < 6; b++) v |= (mask[q + b] ?? 0) << b; bits += LETTERS[v]; }
    // On a square or a quay what stands tall is a stall, a parasol or a boat, unless the map has a tree there; and in town so are the low and the very high things outside its lawns.
    const [paved, green, wet] = [['p'], ['g', 'f', 'm', 'a'], ['w']].map((t) => c.areas.filter((a) => t.includes(a.t)).map((a) => ({ p: pairs(a.p), o: a.o.map(pairs) }))), on = (l, x, z) => l.some((a) => inside(x, z, a.p) && !a.o.some((h) => inside(x, z, h)));
    wet.push(...c.sea.map((p) => ({ p: pairs(p), o: [] })));
    const thing = (x, z, h) => on(paved, x, z) || on(wet, x, z) || ((h < LOW || h > HIGH) && inside(x, z, TOWN) && !on(green, x, z));
    let last = -1; const step = size / 256, put = [];
    for (const [x, z, h, spruce] of list) {
      const u = Math.floor((x - i * size) / step), v = Math.floor((z - j * size) / step); if (!mask[Math.floor((z - j * size) / CELL) * n + Math.floor((x - i * size) / CELL)] || there(x, z, 4) < 4 || PLANTED.some((l) => beside(l, x, z)) || thing(x, z, h) || (h < 3.4 && inRow(x, z))) continue;
      put.push((v << 16) | (u << 8) | ((spruce ? 1 : 0) << 7) | Math.max(1, Math.min(84, Math.round(h * 2))));
    }
    put.sort((a, b) => a - b);
    let text = ''; for (const v of put) if (v >> 8 !== last) { last = v >> 8; planted++; text += LETTERS[(v >> 18) & 63] + LETTERS[(v >> 12) & 63] + LETTERS[(v >> 6) & 63] + LETTERS[v & 63]; } // no two in one place
    c.canopy = bits + text;
  }
  const put = (p, what) => { for (const k of new Set(p.flatMap((v, i) => (i % 2 ? [] : [of(v, p[i + 1])])))) { const c = chunks.get(k); if (c) what(c); } }, count = [0, 0, 0];
  for (const { p, rings, tags: t, type, h: seen } of lines.values()) { // `h` is a hedge as the laser saw it; one that it missed is thin and low: a guess
    if (t.barrier && p) {
      const kind = t.barrier === 'fence' ? fence(t) : KINDS[t.barrier], h = Math.min(2.6, parseFloat(t.height) || (t.barrier === 'hedge' ? Math.max(0.7, Math.min(seen ?? 1.1, inside(p[0], p[1], TOWN) ? CLIPPED : 9)) : t.barrier === 'fence' ? (kind.k === 4 ? 1.6 : 1.2) : 0.9));
      for (const run of apart(p, (x, z) => rails(x, z, 8) > CLEAR && !WALLED.some((l) => beside(l, x, z)))) { const q = thin(run, 0.3); if (long(q) < SHORT) continue; count[0]++; put(q, (c) => (c.hedges ??= []).push({ p: q, h, ...kind })); }
    } else if (t.waterway && p && !t.tunnel && t.tunnel !== 'culvert' && t.name !== 'Akerselva') { // whose water is an area, or modelled
      const w = Math.min(14, parseFloat(t.width) || { river: 7, stream: 1.8, ditch: 0.9 }[t.waterway]), q = thin(p, 0.4); count[1]++; put(q, (c) => (c.streams ??= []).push({ w, p: q }));
    } else if (t.landuse) for (const ring of type === 'way' ? [p] : rings.filter((r) => r.role === 'outer' && r.p.length > 8 && r.p[0] === r.p.at(-2) && r.p[1] === r.p.at(-1)).map((r) => r.p)) {
      const q = thin(ring, 0.6), kind = t.landuse === 'farmland' ? 'a' : 'm', box = [0, 1].map((c) => { const v = q.filter((_, i) => i % 2 === c); return [Math.min(...v), Math.max(...v)]; }); count[2]++;
      for (let i = Math.floor(box[0][0] / size); i <= Math.floor(box[0][1] / size); i++) for (let j = Math.floor(box[1][0] / size); j <= Math.floor(box[1][1] / size); j++) chunks.get(`${i}_${j}`)?.areas.unshift({ t: kind, p: q, o: [] }); // under the rest, as they are large
    }
  }
  notes.push(`${planted} trees and bushes as measured, ${count[0]} hedges, fences and walls, ${count[1]} streams, ${count[2]} fields and meadows`);
  return notes;
}
const pairs = (l) => l.flatMap((v, i) => (i % 2 ? [] : [[v, l[i + 1]]])), triples = (l) => l.flatMap((v, i) => (i % 3 ? [] : [[v, l[i + 1]]]));
const long = (p) => { let s = 0; for (let i = 2; i < p.length; i += 2) s += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return s; };
/** The stretches of a line that are clear. */
function apart(p, clear) {
  const out = []; let run;
  for (let i = 2; i < p.length; i += 2) { const l = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]), n = Math.max(1, Math.ceil(l / 2)); for (let k = i > 2 ? 1 : 0; k <= n; k++) { const x = Math.round((p[i - 2] + ((p[i] - p[i - 2]) * k) / n) * 10) / 10, z = Math.round((p[i - 1] + ((p[i + 1] - p[i - 1]) * k) / n) * 10) / 10; if (!clear(x, z)) { run = undefined; continue; } if (run) run.push(x, z); else out.push(run = [x, z]); } }
  return out.filter((r) => r.length > 2);
}
