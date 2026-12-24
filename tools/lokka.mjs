// Grünerløkka beside the tram streets: what the map has as plain boxes gets its height, roof, front, colours, shops, doors, gates and yards.
//   node tools/lokka.mjs          writes src/world/areas/lokka/quarter.ts, which the chunk worker lays over the map as it loads it (no map build)
// Out of three sources, and the rest by rule:
//   Eaves and rise of every roof: Kartverket's surface model of 1 m (dom1, hoydedata.no, CC BY 4.0), less the ground of the map.
//   Outlines, floors, shops, cafés, addresses, passages, benches, bins and racks: OpenStreetMap contributors (ODbL).
//   Colours of the houses in SEEN: as they are on photographs at Wikimedia Commons, looked at by address. Those of all others are a guess within the same range.
// Downloads what data/raw/lokka lacks: about 9 MB. The names over the shops are made up; what they sell is as OpenStreetMap has it.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { project, unproject } from './geo.mjs';

const RAW = 'data/raw/lokka', UA = { 'User-Agent': 'osm-data-script/1.0' }, OUT = 'src/world/areas/lokka/quarter.ts', SQUARE = 250, EDGE = 3, N = SQUARE + 2 * EDGE;
/** From Akerselva to Sofienbergparken and from Nybrua to Schleppegrells gate. */
const QUARTER = [1455, -20, 1455, -560, 1500, -700, 1490, -1100, 2150, -1120, 2205, -960, 2205, -640, 2260, -480, 2010, -200, 1850, 30, 1700, 110, 1560, 100];
mkdirSync(RAW, { recursive: true });

// ---------- raw data ----------
async function details() {
  if (existsSync(`${RAW}/near.json`)) return JSON.parse(readFileSync(`${RAW}/near.json`, 'utf8'));
  const [north, west] = unproject(1440, -1140), [south, east] = unproject(2290, 130), box = `(${[south, west, north, east].map((v) => v.toFixed(4))})`, found = new Map();
  const wants = [['node[shop]', 'way[shop]', 'node[amenity]', 'way[amenity]', 'node[craft]', 'node[office]'], ['node["addr:housenumber"]', 'node[entrance]'], ['way[tunnel=building_passage]'], ['way[leisure]', 'node[leisure]', 'node[playground]', 'way[landuse]']];
  for (const w of wants) for (let t = 0; ; t++) try {
    const r = await fetch(['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'][t % 2], { method: 'POST', headers: UA, body: new URLSearchParams({ data: `[out:json][timeout:60];(${w.map((q) => `${q}${box};`).join('')});out geom qt;` }), signal: AbortSignal.timeout(80_000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`); const j = await r.json(); if (j.remark) throw new Error(j.remark);
    for (const e of j.elements) found.set(e.type + e.id, e); break;
  } catch (e) { if (t > 9) throw e; await new Promise((r) => setTimeout(r, 5000 * (1 + t))); }
  writeFileSync(`${RAW}/near.json`, JSON.stringify([...found.values()])); return [...found.values()];
}
/** A picture of heights: uncompressed 32-bit floats, in strips or tiles. */
function heights(b) {
  const at = b.readUInt32LE(4), tag = {};
  for (let i = 0, n = b.readUInt16LE(at); i < n; i++) { const o = at + 2 + i * 12, kind = b.readUInt16LE(o + 2), count = b.readUInt32LE(o + 4), size = { 3: 2, 4: 4 }[kind]; if (!size) continue; const from = count * size <= 4 ? o + 8 : b.readUInt32LE(o + 8); tag[b.readUInt16LE(o)] = Array.from({ length: count }, (_, k) => (kind === 3 ? b.readUInt16LE(from + k * 2) : b.readUInt32LE(from + k * 4))); }
  const [w] = tag[256], [h] = tag[257], tiled = !!tag[322], tw = tiled ? tag[322][0] : w, th = tiled ? tag[323][0] : tag[278]?.[0] ?? h, across = Math.ceil(w / tw), out = new Float32Array(w * h);
  (tag[324] ?? tag[273]).forEach((from, q) => { const x0 = (q % across) * tw, y0 = Math.floor(q / across) * th; for (let y = 0; y < th && y0 + y < h; y++) for (let x = 0; x < tw && x0 + x < w; x++) out[(y0 + y) * w + x0 + x] = b.readFloatLE(from + (y * tw + x) * 4); });
  return out;
}
const pictures = new Map();
async function picture(i, j) {
  const name = `${RAW}/${i}_${j}-dom.tif`;
  if (!existsSync(name)) {
    const [north, west] = unproject(i * SQUARE - EDGE, j * SQUARE - EDGE), [south, east] = unproject((i + 1) * SQUARE + EDGE, (j + 1) * SQUARE + EDGE);
    const r = await fetch(`https://wcs.geonorge.no/skwms1/wcs.hoyde-dom-nhm-25832?service=WCS&version=1.0.0&request=GetCoverage&coverage=nhm_dom_topo_25832&crs=EPSG:4326&response_crs=EPSG:4326&bbox=${west},${south},${east},${north}&width=${N}&height=${N}&format=GeoTIFF&interpolation=bilinear`, { headers: UA });
    if (!r.ok) throw new Error(`heights ${i}_${j}: HTTP ${r.status}`); writeFileSync(name, Buffer.from(await r.arrayBuffer()));
  }
  pictures.set(`${i}_${j}`, heights(readFileSync(name)));
}
for (let i = 5; i <= 9; i++) for (let j = -5; j <= 0; j++) await picture(i, j);
const near = await details();
const top = (x, z) => { const i = Math.floor(x / SQUARE), j = Math.floor(z / SQUARE); return pictures.get(`${i}_${j}`)?.[Math.min(N - 1, Math.floor(z - j * SQUARE + EDGE)) * N + Math.min(N - 1, Math.floor(x - i * SQUARE + EDGE))]; };

// ---------- geometry ----------
const r1 = (v) => Math.round(v * 10) / 10;
/** Paint in the sun looks stronger in the game than on a photograph, so all of it is chalked a little. */
const chalk = (css, by = 0.27) => `#${[205, 198, 184].map((w, i) => Math.round(parseInt(css.slice(1 + i * 2, 3 + i * 2), 16) * (1 - by) + w * by).toString(16).padStart(2, '0')).join('')}`;
const inside = (x, z, p) => { let c = false; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
const area = (p) => { let a = 0; for (let i = 0, n = p.length; i < n; i += 2) a += p[i] * p[(i + 3) % n] - p[(i + 2) % n] * p[i + 1]; return a / 2; };
const seg = (x, z, ax, az, bx, bz) => { const l2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1e-9, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2)); return [Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z), t]; };
const edge = (x, z, p) => { let d = 1e9; for (let i = 0, n = p.length; i < n; i += 2) d = Math.min(d, seg(x, z, p[i], p[i + 1], p[(i + 2) % n], p[(i + 3) % n])[0]); return d; };
const quantile = (l, f) => { const s = [...l].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * f))]; };
/** A number from 0 to 1 for each question about a house, always the same. */
const luck = (id, k) => { let h = Math.imul((id % 2147483647) + 1, 0x9e3779b1) ^ Math.imul(k + 7, 0x85ebca6b); h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
const pick = (list, r) => list[Math.min(list.length - 1, Math.floor(r * list.length))];

const chunks = new Map(); for (let i = 2; i <= 4; i++) for (let j = -3; j <= 0; j++) chunks.set(`${i}_${j}`, JSON.parse(readFileSync(`public/map/chunks/${i}_${j}.json`, 'utf8')));
const landmarks = JSON.parse(readFileSync('public/map/network.json', 'utf8')).landmarks.map((l) => ({ p: l.p }));
const ground = (x, z) => { const { n, h } = chunks.get(`${Math.floor(x / 500)}_${Math.floor(z / 500)}`).terrain, fx = ((x - Math.floor(x / 500) * 500) / 500) * n, fz = ((z - Math.floor(z / 500) * 500) / 500) * n, i = Math.min(n - 1, Math.floor(fx)), j = Math.min(n - 1, Math.floor(fz)), u = fx - i, v = fz - j, k = j * (n + 1) + i; return ((h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + n + 1] * (1 - u) + h[k + n + 2] * u) * v) / 100; };

const osm = new Map(); for (const f of readdirSync('data/raw/tiles')) for (const e of JSON.parse(readFileSync(`data/raw/tiles/${f}`, 'utf8'))) osm.set(e.type + e.id, e);
const line = (w) => w.nodes.map((n) => osm.get(`node${n}`)).filter(Boolean).map((n) => project(n.lat, n.lon));
const tags = new Map(), streets = [];
for (const e of osm.values()) {
  if (!e.tags) continue;
  if (e.type === 'way' && e.tags.building) { const [a] = line(e); if (a) tags.set(a.map(r1).join(), e); }
  if (e.type === 'relation' && e.tags.building) for (const m of e.members ?? []) { const w = m.role === 'outer' && osm.get(`way${m.ref}`); if (w) { const [a] = line(w); if (a && !tags.has(a.map(r1).join())) tags.set(a.map(r1).join(), e); } }
  if (e.type === 'way' && /^(residential|living_street|tertiary|secondary|primary|unclassified|pedestrian)$/.test(e.tags.highway ?? '') && e.tags.tunnel !== 'yes') { const p = line(e); for (let i = 1; i < p.length; i++) if ([0, 1].some((k) => p[i - k][0] > 1300 && p[i - k][0] < 2420 && p[i - k][1] > -1280 && p[i - k][1] < 270)) streets.push([...p[i - 1], ...p[i]]); }
}
const all = [...[...chunks.values()].flatMap((c) => c.buildings), ...landmarks], cells = new Map();
for (const b of all) { const xs = b.p.filter((_, i) => !(i % 2)), zs = b.p.filter((_, i) => i % 2); for (let i = Math.floor(Math.min(...xs) / 25); i <= Math.floor(Math.max(...xs) / 25); i++) for (let j = Math.floor(Math.min(...zs) / 25); j <= Math.floor(Math.max(...zs) / 25); j++) { const k = `${i}_${j}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(b); } }
const built = (x, z, not) => (cells.get(`${Math.floor(x / 25)}_${Math.floor(z / 25)}`) ?? []).find((b) => b !== not && inside(x, z, b.p) && !(b.o ?? []).some((o) => inside(x, z, o)));
const road = (x, z) => { let d = 1e9; for (const s of streets) if (Math.max(s[0], s[2]) > x - 40 && Math.min(s[0], s[2]) < x + 40 && Math.max(s[1], s[3]) > z - 40 && Math.min(s[1], s[3]) < z + 40) d = Math.min(d, seg(x, z, s[0], s[1], s[2], s[3])[0]); return d; };

// ---------- the houses ----------
/** Colours as seen on photographs: wall, kind of front (src/world/houses/fronts.ts), and the ground floor where it has another colour. */
const SEEN = {
  // Bjerkelundgata, Falsens gate, Helgesens gate
  113485504: ['#b24c36', 9, '#8e3c2c'], 113485514: ['#a3875f', 9], 113485510: ['#cda35a', 9], 113485502: ['#bf5a3a', 9, '#77736b'], 113485495: ['#a7a6a5', 9], 113503296: ['#a33a2e', 9, '#95a1a6'],
  113113954: ['#d9b374', 9], 113113975: ['#b88f79', 9, '#4d2925'], 113485497: ['#9aa1a1', 9], 113485494: ['#9fb6bf', 9, '#45749a'], 113485516: ['#d3cfbd', 9, '#a8a596'],
  // Markveien
  113048022: ['#909c5e', 9], 113127050: ['#d8b85a', 9], 113048014: ['#cc7a3f', 9], 113048011: ['#e3cf98', 9], 113067773: ['#a89b80', 9], 113067745: ['#bb9159', 1, '#a08158'], 113113545: ['#9a8c79', 9], 113067792: ['#d6a748', 9],
  113113539: ['#c2ccd1', 9, '#62798f'], 113113962: ['#8c3a32', 10, '#70787b'], 113113965: ['#b5a489', 9, '#c0a27a'], 113113947: ['#b4ad9c', 9, '#8d8878'], 105724632: ['#c39a3c', 1, '#3c3a35'],
  // Nissens gate, Paulus' plass, Schleppegrells gate
  113503322: ['#b98e6d', 9], 113503329: ['#c9cbca', 9, '#8f9496'], 113503331: ['#d29c3d', 9], 113113533: ['#c5c1c4', 9, '#85807f'], 113113549: ['#b4472f', 9], 113502160: ['#cfc7b4', 1, '#8a857c'],
  // Seilduksgata
  113067767: ['#d5a35f', 9], 113067748: ['#cd7a3a', 9, '#5b6a80'], 113113554: ['#c25b4c', 9, '#cbb9aa'], 113113949: ['#d3cfc3', 9, '#8d8473'], 113113536: ['#a39b86', 9], 113113951: ['#c9c7ba', 9], 113113547: ['#b39a7c', 9], 113113959: ['#b9b09a', 9],
  113113960: ['#b3b2ad', 9, '#a33f33'], 113113546: ['#c2ad8d', 9], 113503325: ['#c98a45', 9, '#5a6f86'], 113485491: ['#c9c1ab', 9, '#9b9482'], 113503314: ['#d0a052', 9, '#4c7fb5'], 113503313: ['#a78c4e', 9, '#b7cfdc'], 113503312: ['#dcc79f', 1, '#6c6c6a'],
  // Steenstrups gate, Stolmakergata, Toftes gate
  113067674: ['#cfcec9', 9, '#a5a49e'], 113067726: ['#c7b495', 1], 113067776: ['#c3b18a', 9], 106060978: ['#dfe9f2', 9], 113485509: ['#c89a46', 9], 113485506: ['#dcb173', 9], 113485493: ['#4f6b4a', 9], 113504909: ['#c2604e', 9],
  113504945: ['#dfe4dc', 9, '#4d6e64'], 113504948: ['#c3a183', 9, '#ab8460'], 113504921: ['#c23f34', 9], 113504917: ['#d9a640', 9],
};
/** The range of those, as often as they turn up. */
const PLASTER = ['#d3ab5e', '#c9c1ab', '#b2553b', '#a48a63', '#a3a5a2', '#d9b56c', '#cfccc2', '#b5a489', '#c67a45', '#aebabd', '#dccfb0', '#c98f78', '#9d907c', '#e0cb98', '#c4b08c', '#d8d5cb', '#939d6b', '#bb6a4c', '#cfa95c', '#57705a', '#c0b8a4', '#b9bfc0', '#8f4034', '#dcbd8a'];
const BRICKS = ['#9c4f3c', '#8a4335', '#a5583f', '#b98c5c', '#7d4034'], FEET = ['#7c7d7b', '#8a857b', '#6d5b4c', '#647580', '#a19c8f'], YARD = ['#d8cfb8', '#cfc2a2', '#d6bb82', '#c9a890', '#d5d2c8', '#c2bba8', '#bfa27c'], NEW = ['#c9c5bb', '#a5a29b', '#a86650', '#d6d2c8', '#918e88'];
const RACK = { cafe: 0, deli: 1, modes: 2, books: 3, bistro: 4, blooms: 5, gifts: 6, fashion: 7, greens: 8, optic: 9, shoes: 10, dim: 11 };
/** What a shop has in its windows and what may stand over them (SIGNS_OF in src/world/houses/streetfront.ts). */
const TRADE = [
  [/^(cafe|coffee|ice_cream)$/, ['cafe'], [0, 1, 20, 0]], [/^(bakery|pastry|confectionery)$/, ['deli'], [16, 1]], [/^(restaurant|fast_food|food_court)$/, ['bistro', 'cafe'], [8, 10, 15, 30, 9]], [/^(bar|pub|biergarten|nightclub)$/, ['bistro'], [5, 14, 8]],
  [/^(hairdresser)$/, ['gifts', 'dim'], [2, 17, 27]], [/^(beauty|massage|cosmetics|tattoo|perfumery)$/, ['gifts'], [28]], [/^(clothes|boutique|fashion|fashion_accessories|bag)$/, ['modes', 'fashion'], [31, 7, 19]], [/^(second_hand|charity|antiques)$/, ['modes', 'gifts'], [19, 3]], [/^shoes$/, ['shoes'], [31]],
  [/^(books|stationery|comics|copyshop)$/, ['books'], [4]], [/^(music|musical_instrument|video|video_games)$/, ['books'], [12]], [/^(florist|garden_centre)$/, ['blooms'], [6, 18]], [/^(supermarket|convenience|greengrocer|deli|butcher|kiosk|seafood|alcohol|cheese|health_food|nutrition_supplements)$/, ['greens', 'deli'], [26, 9, 30]],
  [/^(interior_decoration|furniture|gift|houseware|lighting|craft|frame|kitchen)$/, ['gifts'], [29]], [/^(art|gallery|photo)$/, ['gifts', 'dim'], [21]], [/^(optician)$/, ['optic'], [13]], [/^(jewelry|watches)$/, ['optic'], [25]], [/^toys$/, ['gifts'], [23]], [/^(sewing|tailor|fabric)$/, ['modes'], [24, 7]], [/^(bicycle)$/, ['dim'], [11]], [/^(dentist|doctors|clinic|pharmacy|veterinary)$/, ['dim'], [22]],
];
const SHOPFRONT = ['#2b2f33', '#2f4a3e', '#3a2a24', '#5a2a2a', '#26405a', '#6a2436', '#37474a', '#1f1f21', '#8a3a2c', '#46606e'], CLOTH = ['#7d2433', '#2f5a44', '#e0d8c4', '#2b2d30', '#c9a13a', '#30506a'], DOOR = ['#6b4a34', '#3f5a48', '#7a3a2e', '#2e3a4a', '#4a4038', '#8a6a48', '#5a5f60'];

const houses = [];
for (const [key, c] of chunks) for (const b of c.buildings) {
  const n = b.p.length / 2, m = [0, 1].map((k) => b.p.filter((_, i) => i % 2 === k).reduce((a, v) => a + v, 0) / n); if (!inside(...m, QUARTER)) continue;
  const e = tags.get(`${b.p[0]},${b.p[1]}`); houses.push({ key, b, m, a: Math.abs(area(b.p)), id: e?.id ?? Math.round(b.p[0] * 131 + b.p[1] * 17), t: e?.tags ?? {} });
}
/** Eaves over the street and how far the roof rises over them, from the bands one, two, ... metres in from the walls. */
function measure(h) {
  const { p, o } = h.b, xs = p.filter((_, i) => !(i % 2)), zs = p.filter((_, i) => i % 2), bands = [[], []], every = [];
  for (let x = Math.floor(Math.min(...xs)) + 0.5; x < Math.max(...xs); x++) for (let z = Math.floor(Math.min(...zs)) + 0.5; z < Math.max(...zs); z++) if (inside(x, z, p) && !o.some((q) => inside(x, z, q))) { const d = edge(x, z, p), v = top(x, z); every.push(v); if (d > 0.6 && d < 2.6) bands[Math.floor(d - 0.6)].push(v); }
  let g = 0; for (let i = 0; i < p.length; i += 2) g += ground(p[i], p[i + 1]) / (p.length / 2); if (every.length < 6 || !bands[0].length) return;
  const b0 = quantile(bands[0], 0.5), slope = Math.max(0, Math.min(1.6, (bands[1].length ? quantile(bands[1], 0.5) : b0) - b0)); h.eaves = b0 - slope * 1.1 - g; h.rise = quantile(every, 0.88) - g - h.eaves; h.slope = slope; h.g = g;
}
/** Walls in the order buildings.ts draws them, with what they look at. Out of the wall from p to q is (dz, -dx). */
function wallsOf(h) {
  const p = [...h.b.p], n = p.length / 2; h.turned = area(p) < 0; if (h.turned) { const q = []; for (let i = n - 1; i >= 0; i--) q.push(p[i * 2], p[i * 2 + 1]); p.splice(0, p.length, ...q); }
  h.walls = Array.from({ length: n }, (_, i) => {
    const [ax, az, bx, bz] = [p[i * 2], p[i * 2 + 1], p[((i + 1) % n) * 2], p[((i + 1) % n) * 2 + 1]], l = Math.hypot(bx - ax, bz - az) || 1e-6, nx = (bz - az) / l, nz = -(bx - ax) / l, mx = (ax + bx) / 2, mz = (az + bz) / 2, clear = (t, d) => !built(ax + (bx - ax) * t + nx * d, az + (bz - az) * t + nz * d, h.b);
    const party = [0.2, 0.5, 0.8].filter((t) => !clear(t, 0.8)).length > 1, here = road(mx, mz), street = !party && l > 1.5 && here < 17 && road(mx + nx * 3, mz + nz * 3) < here - 1.4 && [2, 4, 6].every((d) => clear(0.5, d));
    return { i, ax, az, bx, bz, l, nx, nz, party, street, bays: [] };
  });
}
for (const h of houses) { measure(h); wallsOf(h); h.front = h.walls.some((w) => w.street && w.l > 3); }

let measured = 0, guessed = 0; const near25 = (h) => houses.filter((o) => o !== h && o.look && Math.hypot(o.m[0] - h.m[0], o.m[1] - h.m[1]) < 34).map((o) => o.paint);
for (const h of houses) {
  const { b, id, t } = h, seen = SEEN[id], look = (h.look = {}); if (h.eaves === undefined) continue;
  const floors = Number(t['building:levels']) || 0, shed = b.k === 2 || /garage|shed|carport|roof/.test(t.building ?? '') || h.a < 45;
  if (b.f) { h.keep = true; if (Math.abs(h.eaves - b.h) < 1.5) delete h.look; h.look = undefined; continue; } // Trondheimsveien, done by tveien.mjs
  const lone = h.a < 260 && !h.walls.some((w) => w.party); if (lone && h.eaves > b.h + 1.2) { h.eaves = b.h; h.rise = Math.min(h.rise, 2.4); } // the crown of a tree over a small house
  if (h.eaves > 2 && h.eaves < 40 && (h.rise < 9 || h.a > 400)) { look.h = r1(h.eaves); measured++; }
  const high = look.h ?? b.h; if (shed) { look.h = r1(Math.max(2.2, Math.min(high, 4.5))); continue; }
  const flat = h.slope < 0.18 && h.rise < 1.4, rise = Math.max(1.2, Math.min(5, h.rise)); if (flat) look.y = 13; else { look.y = h.slope > 1.15 && rise > 2.8 ? 53 : 33; look.r = r1(rise); }
  const modern = !seen && t.heritage !== 'yes' && ((floors >= 4 && high / floors < 2.82 && h.a > 260) || (h.a > 1100 && h.b.k !== 1)), public_ = /school|university|kindergarten|church|civic|sports|mosque/.test(t.building ?? ''), work = /industrial|warehouse|commercial|office/.test(t.building ?? '');
  if (seen) { look.c = seen[0]; look.f = seen[1]; if (seen[2]) look.gc = seen[2]; }
  else if (high < 5 && h.a < 220) { look.f = 5; look.c = pick(YARD, luck(id, 1)); }
  else if (modern) { look.f = luck(id, 2) < 0.6 ? 6 : 1; look.c = pick(NEW, luck(id, 1)); }
  else if (public_) { look.f = /church|mosque/.test(t.building) ? undefined : 7; look.c = pick(BRICKS, luck(id, 1)); }
  else if (work) { look.f = h.front && floors < 3 ? 3 : 3; look.c = pick(BRICKS, luck(id, 1)); }
  else if (!h.front) { look.f = 11; look.c = pick(YARD, luck(id, 1)); }
  else {
    const beside = near25(h), brick = luck(id, 2) < 0.13, list = brick ? BRICKS : PLASTER; look.f = brick ? 10 : 9;
    for (let k = 1; k < 12; k++) { look.c = pick(list, luck(id, k * 5)); if (!beside.includes(look.c)) break; } guessed++;
    if (luck(id, 3) < 0.42) look.gc = pick(FEET, luck(id, 4));
  }
  h.paint = look.c; if (look.c) look.c = chalk(look.c); if (look.gc) look.gc = chalk(look.gc, 0.15); look.g = 1;
  const yard = h.walls.filter((w) => !w.street).map((w) => w.i); if (h.front && (look.f === 9 || look.f === 10) && yard.length) look.w = yard;
}

// ---------- street level ----------
const BAY = 2.6, drawn = houses.filter((h) => h.look?.f && h.walls.some((w) => w.street)), fronts = drawn.flatMap((h) => h.walls.filter((w) => w.street && w.l > 2.1).map((w) => { w.h = h; w.n = Math.max(1, Math.round(w.l / BAY)); w.bays = Array(w.n).fill(undefined); return w; }));
/** The street wall nearest to a place, and which bay of it. */
const wallAt = (x, z, reach, least = 0) => { let best, d = reach; for (const w of fronts) { if (w.l < least || Math.abs(w.ax - x) > 90 || Math.abs(w.az - z) > 90) continue; const own = inside(x, z, w.h.b.p), [e, t] = seg(x, z, w.ax, w.az, w.bx, w.bz), q = own ? e * 0.5 : e; if (q < d) { d = q; best = { w, i: Math.min(w.n - 1, Math.floor(t * w.n)) }; } } return best; };
const place = (e) => (e.lat !== undefined ? project(e.lat, e.lon) : project((e.bounds.minlat + e.bounds.maxlat) / 2, (e.bounds.minlon + e.bounds.maxlon) / 2));
const passages = near.filter((e) => e.tags?.tunnel === 'building_passage' && e.geometry); let open = 0, shops = 0, doors = 0, gates = 0; const cafes = [];
for (const e of passages) for (const g of [e.geometry[0], e.geometry.at(-1)]) { const f = wallAt(...project(g.lat, g.lon), 3.5, 3); if (f) { f.w.bays[f.i] = { kind: 4 }; open++; } }
const trades = near.filter((e) => e.tags && (e.tags.shop || /^(cafe|restaurant|fast_food|bar|pub|dentist|doctors|clinic|pharmacy|veterinary|ice_cream)$/.test(e.tags.amenity ?? '')) && !(parseFloat(e.tags.level) > 0) && (e.lat !== undefined || e.bounds));
for (const e of trades) {
  const kind = e.tags.shop && e.tags.shop !== 'yes' ? e.tags.shop : e.tags.amenity ?? 'yes', [, wares, names] = TRADE.find(([q]) => q.test(kind)) ?? [0, ['dim'], [-1]], f = wallAt(...place(e), 16, 2.1); if (!f) continue;
  const { w } = f, free = (i) => i >= 0 && i < w.n && !w.bays[i]; let at = free(f.i) ? f.i : [1, -1, 2, -2, 3, -3].map((d) => f.i + d).find(free); if (at === undefined) continue;
  const shop = { kind: 1, id: e.id, css: pick(SHOPFRONT, luck(e.id, 1)), wares: RACK[pick(wares, luck(e.id, 2))], names, sign: pick(names, luck(e.id, 3)), cloth: luck(e.id, 4) < (/cafe|rest|bar|pub|bak|fast/.test(kind) ? 0.55 : 0.25) ? pick(CLOTH, luck(e.id, 5)) : undefined };
  const want = /supermarket|convenience|furniture/.test(kind) ? 5 : luck(e.id, 6) < 0.45 ? 3 : 2; w.bays[at] = shop; shops++;
  for (let lo = at, hi = at, k = 1; k < want; k++) { const up = k % 2 ? hi + 1 : lo - 1, other = k % 2 ? lo - 1 : hi + 1, next = free(up) ? up : free(other) ? other : undefined; if (next === undefined) break; w.bays[next] = shop; lo = Math.min(lo, next); hi = Math.max(hi, next); }
  if (/^(cafe|bar|pub|restaurant|fast_food|ice_cream)$/.test(kind)) { shop.cafe = e.tags.outdoor_seating === 'yes' || (e.tags.outdoor_seating !== 'no' && luck(e.id, 7) < 0.45); }
}
// A house number stands where its door is; most yards are reached through a gate in the front.
for (const e of near) if (e.tags?.['addr:housenumber'] && !e.tags.shop && !e.tags.amenity && e.lat !== undefined) {
  const f = wallAt(...place(e), 14, 3.4); if (!f) continue; const { w } = f, free = (i) => i >= 0 && i < w.n && !w.bays[i], at = [0, 1, -1, 2, -2].map((d) => f.i + d).find(free); if (at === undefined || w.bays.some((q, i) => q?.kind > 1 && Math.abs(i - at) < 3)) continue;
  w.bays[at] = { kind: w.n >= 5 && luck(e.id, 1) < 0.3 && !w.bays.some((q) => q?.kind > 2) ? 3 : 2, css: pick(DOOR, luck(w.h.id, 6)) };
}
for (const h of drawn) { const list = fronts.filter((w) => w.h === h); if (list.some((w) => w.bays.some((q) => q && q.kind > 1))) continue; const w = list.reduce((a, b) => (b.l > a.l ? b : a)), i = [0, 1, -1, 2, -2, 3, -3].map((d) => (w.n >> 1) + d).find((k) => k >= 0 && k < w.n && !w.bays[k]); if (i !== undefined && w.l > 3.4) w.bays[i] = { kind: 2, css: pick(DOOR, luck(h.id, 6)) }; }
/** The name over a shop: never one that hangs near by already, then rather another of its trade or an empty board (-1). */
const hung = [], signed = ([x, z], q) => { const sign = [q.sign, ...q.names].find((n) => n >= 0 && !hung.some((o) => o[2] === n && Math.hypot(o[0] - x, o[1] - z) < 120)) ?? -1; hung.push([x, z, sign]); return sign; };
for (const w of fronts) {
  const at = (t) => [r1(w.ax + (w.bx - w.ax) * t), r1(w.az + (w.bz - w.az) * t)];
  for (let i = 0; i < w.n; ) {
    const q = w.bays[i]; let j = i + 1; if (!q) { i = j; continue; } while (j < w.n && w.bays[j] === q) j++;
    const s = [q.kind, ...at(i / w.n), ...at(j / w.n), q.css ?? '#ffffff']; if (q.kind === 1) { s.push(q.wares, signed(at((i + j) / 2 / w.n), q)); if (q.cloth) s.push(q.cloth); if (q.cafe) cafes.push([...at((i + j) / 2 / w.n), r1(((j - i) / w.n) * w.l), Math.round(Math.atan2(w.nz, w.nx) * 100) / 100]); } else if (q.kind === 2) doors++; else gates++;
    (w.h.look.s ??= []).push(s); i = j;
  }
}

// ---------- yards ----------
const yards = new Map(), lawns = [], things = [], bins = [];
{
  const X0 = 1440, Z0 = -1130, W = 840, H = 1250, free = new Uint8Array(W * H), wall = new Float32Array(W * H).fill(99), taken = [...chunks.values()].flatMap((c) => c.areas), roads = [...chunks.values()].flatMap((c) => c.roads.filter((r) => r.t !== 'x'));
  for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) { const x = X0 + u + 0.5, z = Z0 + v + 0.5; if (inside(x, z, QUARTER) && !built(x, z)) free[v * W + u] = 1; }
  // Metres to the nearest house, in two passes over the grid.
  for (let k = 0; k < W * H; k++) if (!free[k]) wall[k] = 0;
  for (let v = 1; v < H - 1; v++) for (let u = 1; u < W - 1; u++) { const k = v * W + u; wall[k] = Math.min(wall[k], wall[k - 1] + 1, wall[k - W] + 1, wall[k - W - 1] + 1.4, wall[k - W + 1] + 1.4); }
  for (let v = H - 2; v > 0; v--) for (let u = W - 2; u > 0; u--) { const k = v * W + u; wall[k] = Math.min(wall[k], wall[k + 1] + 1, wall[k + W] + 1, wall[k + W + 1] + 1.4, wall[k + W - 1] + 1.4); }
  for (const r of roads) for (let i = 2; i < r.p.length; i += 2) { const [ax, az, bx, bz] = r.p.slice(i - 2, i + 2), by = r.w / 2 + (r.t === 'r' ? 1 : 0.5); for (let u = Math.max(0, Math.floor(Math.min(ax, bx) - by - X0)); u <= Math.min(W - 1, Math.max(ax, bx) + by - X0); u++) for (let v = Math.max(0, Math.floor(Math.min(az, bz) - by - Z0)); v <= Math.min(H - 1, Math.max(az, bz) + by - Z0); v++) if (seg(X0 + u + 0.5, Z0 + v + 0.5, ax, az, bx, bz)[0] < by) free[v * W + u] = 0; }
  for (const a of taken) { const xs = a.p.filter((_, i) => !(i % 2)), zs = a.p.filter((_, i) => i % 2); for (let u = Math.max(0, Math.floor(Math.min(...xs) - X0)); u <= Math.min(W - 1, Math.max(...xs) - X0); u++) for (let v = Math.max(0, Math.floor(Math.min(...zs) - Z0)); v <= Math.min(H - 1, Math.max(...zs) - Z0); v++) if (inside(X0 + u + 0.5, Z0 + v + 0.5, a.p)) free[v * W + u] = 0; }
  // A yard has houses on nearly all sides, and no street near by.
  const shut = (x, z) => { if (road(x, z) < 15) return false; let n = 0; for (let k = 0; k < 12; k++) for (let d = 3; d < 48; d += 3) if (built(x + Math.cos(k * 0.5236) * d, z + Math.sin(k * 0.5236) * d)) { n++; break; } return n >= 10; };
  const lawn = new Uint8Array(W * H); for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) { const k = v * W + u; if (free[k] && wall[k] >= 2.8 && shut(X0 + u + 0.5, Z0 + v + 0.5)) lawn[k] = 1; }
  const seen = new Uint8Array(W * H);
  for (let s = 0; s < W * H; s++) {
    if (!lawn[s] || seen[s]) continue; const patch = [s]; seen[s] = 1; for (let q = 0; q < patch.length; q++) for (const d of [1, -1, W, -W]) { const k = patch[q] + d; if (lawn[k] && !seen[k]) { seen[k] = 1; patch.push(k); } }
    if (patch.length < 30) continue;
    // Its outline as rows of cells, walked round the edge and then with fewer corners.
    const set = new Set(patch), start = patch.reduce((a, k) => (k < a ? k : a)); let u = start % W, v = Math.floor(start / W), dir = 0; const ring = [], has = (a, b) => set.has(b * W + a), u0 = u, v0 = v;
    do { ring.push([u, v]); const [l, r] = [[has(u, v - 1), has(u, v)], [has(u, v), has(u - 1, v)], [has(u - 1, v), has(u - 1, v - 1)], [has(u - 1, v - 1), has(u, v - 1)]][dir]; if (l) dir = (dir + 3) % 4; else if (!r) dir = (dir + 1) % 4; const [a, b] = [[1, 0], [0, 1], [-1, 0], [0, -1]][dir]; u += a; v += b; } while ((u !== u0 || v !== v0) && ring.length < 5000);
    const soft = ring.map((_, i) => [0, 1].map((c) => (ring.at(i - 1)[c] + 2 * ring[i][c] + ring[(i + 1) % ring.length][c]) / 4)), thin = (l, by) => { if (l.length < 3) return l; let far = by, at = 0; for (let i = 1; i < l.length - 1; i++) { const [d] = seg(l[i][0], l[i][1], l[0][0], l[0][1], l.at(-1)[0], l.at(-1)[1]); if (d > far) { far = d; at = i; } } return at ? [...thin(l.slice(0, at + 1), by).slice(0, -1), ...thin(l.slice(at), by)] : [l[0], l.at(-1)]; };
    const half = soft.length >> 1, p = [...thin(soft.slice(0, half + 1), 0.7).slice(0, -1), ...thin([...soft.slice(half), soft[0]], 0.7).slice(0, -1)].flatMap(([a, b]) => [r1(X0 + a), r1(Z0 + b)]); if (p.length < 8) continue;
    const id = Math.round(p[0] * 7 + p[1] * 13), key = `${Math.floor(p[0] / 500)}_${Math.floor(p[1] / 500)}`, green = luck(id, 1) < 0.72; if (green) { lawns.push(p); for (const k of new Set(p.flatMap((x, i) => (i % 2 ? [] : [`${Math.floor(x / 500)}_${Math.floor(p[i + 1] / 500)}`])))) { if (!yards.has(k)) yards.set(k, []); yards.get(k).push(p); } } void key;
    // A bench or a table by the edge of it, racks and bins along the walls, and something to play on in the larger ones.
    const rim = patch.filter((k) => [1, -1, W, -W].some((d) => !set.has(k + d))), spot = (k) => [X0 + (k % W) + 0.5, Z0 + Math.floor(k / W) + 0.5], turn = (k) => { let a = 0, b = 0; for (const [du, dv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const g = wall[k + du + dv * W]; a += du * g; b += dv * g; } return Math.round(Math.atan2(b, a) * 100) / 100; };
    const n = Math.min(4, 1 + Math.floor(patch.length / 160)); for (let i = 0; i < n; i++) { const k = pick(rim, luck(id, 10 + i)); things.push([luck(id, 20 + i) < 0.5 ? 'table' : 'bench', ...spot(k), turn(k)]); }
    const near = []; for (let k = s - 6 * W; k < s + 60 * W && k < W * H; k++) if (k > 0 && free[k] && wall[k] >= 1 && wall[k] < 1.5 && Math.abs((k % W) - (s % W)) < 45 && shut(...spot(k))) near.push(k);
    if (near.length) { const k = pick(near, luck(id, 30)); things.push(['rack', ...spot(k), turn(k), 3 + Math.floor(luck(id, 31) * 5)]); const q = pick(near, luck(id, 32)); if (Math.hypot(...spot(q).map((c, i) => c - spot(k)[i])) > 7) things.push(['bins', ...spot(q), turn(q)]); }
    if (patch.length > 170 && luck(id, 33) < 0.5) { const k = pick(patch.filter((q) => wall[q] > 5), luck(id, 34)); if (k) things.push(['sand', ...spot(k), turn(k)]); }
  }
}
// Benches, bins, racks and tables as OpenStreetMap has them, where no other model has its own (Olaf Ryes plass and Birkelunden, lokka/street.ts).
const own = readFileSync('src/world/areas/lokka/street.ts', 'utf8'), had = [...own.matchAll(/\[(1[67]\d\d(?:\.\d+)?), (-\d+(?:\.\d+)?), -?[\d.]+(?:Math\.PI)?\]/g)].map((m) => [+m[1], +m[2]]), park = (x, z) => Math.hypot(x - 1693.8, z + 488.4) < 48 || (x > 1755 && x < 1840 && z > -950 && z < -795);
for (const e of near) {
  const k = e.tags?.amenity === 'bench' ? 'bench' : e.tags?.amenity === 'waste_basket' ? 'bin' : e.tags?.amenity === 'bicycle_parking' ? 'rack' : e.tags?.leisure === 'picnic_table' ? 'table' : undefined; if (!k || (e.lat === undefined && !e.bounds)) continue;
  const [x, z] = place(e); if (!inside(x, z, QUARTER) || built(x, z) || (k !== 'bin' && k !== 'rack' && park(x, z)) || had.some((q) => Math.hypot(q[0] - x, q[1] - z) < 3)) continue;
  const deg = parseFloat(e.tags.direction), a = Number.isFinite(deg) ? ((deg - 90) * Math.PI) / 180 : luck(e.id, 1) * 6.28; things.push([k, r1(x), r1(z), Math.round(a * 100) / 100, ...(k === 'rack' ? [Math.max(2, Math.min(10, Math.round((Number(e.tags.capacity) || 8) * 0.6)))] : [])]);
}
// Bicycles leaning on the houses beside some of the doors.
for (const h of drawn) for (const s of h.look.s ?? []) if (s[0] === 2 && luck(h.id + s[1] * 10, 8) < 0.42) { const l = Math.hypot(s[3] - s[1], s[4] - s[2]), nx = (s[4] - s[2]) / l, nz = -(s[3] - s[1]) / l; things.push(['bike', r1(s[3] + ((s[3] - s[1]) / l) * 0.9 + nx * 0.45), r1(s[4] + ((s[4] - s[2]) / l) * 0.9 + nz * 0.45), Math.round(Math.atan2(nz, nx) * 100) / 100]); }

// Out of the way of cars and trams: what stands on a carriageway goes to the nearest side of it, unless a house is there.
{
  const lanes = [...chunks.values()].flatMap((c) => c.roads.filter((r) => r.t === 'r')); let moved = 0;
  for (let i = things.length - 1; i >= 0; i--) {
    const t = things[i], by = t[0] === 'rack' ? 1.15 : 0.7; let bad = false;
    for (let k = 0; k < 3; k++) {
      bad = false;
      for (const r of lanes) for (let q = 2; q < r.p.length; q += 2) {
        const [ax, az, bx, bz] = r.p.slice(q - 2, q + 2), [d, u] = seg(t[1], t[2], ax, az, bx, bz), want = r.w / 2 + by; if (d >= want - 0.02) continue;
        const x = ax + (bx - ax) * u, z = az + (bz - az) * u, l = Math.hypot(bx - ax, bz - az) || 1, side = Math.sign((t[1] - x) * (bz - az) - (t[2] - z) * (bx - ax)) || 1, nx = ((bz - az) / l) * side, nz = (-(bx - ax) / l) * side;
        t[1] = r1(x + nx * (want + 0.05)); t[2] = r1(z + nz * (want + 0.05)); if (t[0] === 'rack') t[3] = Math.round(Math.atan2(nz, nx) * 100) / 100; bad = true; moved++;
      }
      if (!bad) break;
    }
    const c = chunks.get(`${Math.floor(t[1] / 500)}_${Math.floor(t[2] / 500)}`), hedge = (c?.hedges ?? []).some(({ p }) => p.some((_, q) => q > 1 && q % 2 === 0 && seg(t[1], t[2], p[q - 2], p[q - 1], p[q], p[q + 1])[0] < 0.7)), tree = (c?.trees ?? []).some((v, q, l) => q % 2 === 0 && Math.hypot(v - t[1], l[q + 1] - t[2]) < 0.8);
    if (bad || hedge || tree || built(t[1], t[2])) things.splice(i, 1);
  }
  // A row of bicycles is only as long as there is room for.
  const free = (x, z) => !built(x, z) && !lanes.some((r) => { for (let q = 2; q < r.p.length; q += 2) if (Math.abs(r.p[q] - x) < 90 && Math.abs(r.p[q + 1] - z) < 90 && seg(x, z, ...r.p.slice(q - 2, q + 2))[0] < r.w / 2) return true; return false; });
  const fits = ([kind, x, z, look, n = 1]) => { for (let k = 0; k < n; k++) for (const a of [-0.8, 0, 0.8]) { const s = (k - (n - 1) / 2) * 0.72 + 0.12; if (!free(x - Math.sin(look) * s + Math.cos(look) * a, z + Math.cos(look) * s + Math.sin(look) * a)) return false; } void kind; return true; };
  for (let i = things.length - 1; i >= 0; i--) { const t = things[i]; if (t[0] === 'bike' || t[0] === 'bin') continue; while (t[0] === 'rack' && t[4] > 1 && !fits(t)) t[4]--; if (!fits(t)) things.splice(i, 1); }
  for (let i = cafes.length - 1; i >= 0; i--) { const [x, z, , look] = cafes[i]; if (!free(x + Math.cos(look) * 1.6, z + Math.sin(look) * 1.6)) cafes.splice(i, 1); }
  console.log(`${moved} moves off the streets, ${things.length} things left`);
}

// ---------- rounds for people to stroll ----------
const strolls = [];
{
  const carriage = [...chunks.values()].flatMap((c) => c.roads.filter((r) => r.t === 'r')), on = (x, z, by) => carriage.some((r) => { for (let i = 2; i < r.p.length; i += 2) if (Math.min(r.p[i - 2], r.p[i]) < x + 14 && Math.max(r.p[i - 2], r.p[i]) > x - 14 && Math.min(r.p[i - 1], r.p[i + 1]) < z + 14 && Math.max(r.p[i - 1], r.p[i + 1]) > z - 14 && seg(x, z, ...r.p.slice(i - 2, i + 2))[0] < r.w / 2 + by) return true; return false; });
  const wide = (x, z) => { let w = 7, d = 3; for (const r of carriage) for (let i = 2; i < r.p.length; i += 2) { const [e] = seg(x, z, ...r.p.slice(i - 2, i + 2)); if (e < d) { d = e; w = r.w; } } return w; };
  for (const e of osm.values()) {
    if (e.type !== 'way' || !/^(Markveien|Toftes gate|Seilduksgata|Grüners gate|Nordre gate|Korsgata|Helgesens gate|Sofienberggata|Steenstrups gate)$/.test(e.tags?.name ?? '') || !e.tags.highway) continue;
    const p = line(e); for (const side of [1, -1]) {
      let run = []; const end = () => { const l = run.length; if (l > 4) strolls.push([...run.map((q) => [q[0] + q[2] * 0.35, q[1] + q[3] * 0.35]), ...run.reverse().map((q) => [q[0] - q[2] * 0.35, q[1] - q[3] * 0.35])].flat().map(r1)); run = []; };
      for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], l = Math.hypot(bx - ax, bz - az), nx = ((bz - az) / l) * side, nz = (-(bx - ax) / l) * side, n = Math.max(1, Math.round(l / 8));
        for (let k = 0; k < n; k++) { const x0 = ax + ((bx - ax) * k) / n, z0 = az + ((bz - az) * k) / n, d = wide(x0, z0) / 2 + 1.35, x = x0 + nx * d, z = z0 + nz * d; if (x > 1505 && x < 1995 && z > -1090 && z < 60 && !on(x, z, 0.8) && !built(x + nx * 0.7, z + nz * 0.7) && !built(x, z)) run.push([x, z, nx, nz]); else end(); } }
      end();
    }
  }
}

// ---------- out ----------
const spotIn = (p) => { let best = [p[0], p[1]], far = 0; const xs = p.filter((_, i) => !(i % 2)), zs = p.filter((_, i) => i % 2), step = Math.max(0.5, (Math.max(...xs) - Math.min(...xs)) / 24); for (let x = Math.min(...xs) + step / 2; x < Math.max(...xs); x += step) for (let z = Math.min(...zs) + step / 2; z < Math.max(...zs); z += step) if (inside(x, z, p)) { const d = edge(x, z, p); if (d > far) { far = d; best = [r1(x), r1(z)]; } } return best; };
const rows = houses.filter((h) => h.look && Object.keys(h.look).length).map((h) => JSON.stringify([h.key, ...spotIn(h.b.p), h.look])), clean = (l) => l.map((q) => JSON.stringify(q.map((v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v))));
writeFileSync(OUT, `/** Written by tools/lokka.mjs, see there for where it comes from (Kartverket, CC BY 4.0; OpenStreetMap contributors, ODbL). One house to a line: its chunk, a spot inside it, and what buildings in src/map.ts say. */
export const HOUSES_OF = \`
${rows.join('\n')}\`;
/** Lawns in the yards, by chunk. */
export const LAWNS_OF = \`
${[...yards].map((q) => JSON.stringify(q)).join('\n')}\`;
`);
writeFileSync('src/world/areas/lokka/things.ts', `/** Written by tools/lokka.mjs: what stands in the streets, parks and yards: kind, place, the way it faces (0 east, a quarter turn south) and how many. */
export const THINGS_OF = \`
${clean(things).join('\n')}\`;
/** Cafés with tables outside: the middle of the front, how wide it is, and the way it faces. */
export const CAFES_OF = \`
${clean(cafes).join('\n')}\`;
/** Rounds for people to stroll on the pavements, corner by corner. */
export const STROLLS_OF = \`
${strolls.map((l) => JSON.stringify(l)).join('\n')}\`;
`);
console.log(`${houses.length} houses, ${measured} measured, ${houses.filter((h) => SEEN[h.id]).length} colours seen, ${guessed} guessed; ${shops} shops of ${trades.length}, ${doors} doors, ${gates} gates (${open} open passages); ${lawns.length} lawns; ${things.length} things, ${cafes.length} cafés outside, ${strolls.length} rounds`);
