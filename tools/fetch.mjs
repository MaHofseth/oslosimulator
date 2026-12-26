// Downloads raw map data into data/raw. Usage: node tools/fetch.mjs routes|osm|areas|elevation|metro [metro] [--dry]
// Finished pieces are kept, so an interrupted run carries on where it stopped.
// `metro` fetches the T-bane route relations of METRO_LINES; `osm metro` and `elevation metro` then fetch tiles and heights along those
// lines only (nothing for the trams), keeping what is on disk. `--dry` counts what would be fetched and fetches nothing.
import { access, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { save } from './files.mjs';
import { TILE, project, tileOf, unproject } from './geo.mjs';
import { along } from './places.mjs';
import { JAR } from './railway.mjs';

const UA = { 'User-Agent': 'osm-data-script/1.0' };
const OVERPASS = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter'];
const ROUTES = [1071153, 1071169, 2921481, 2921903, 2921904, 3201249, 3218722, 3218723, 3221098, 3221099, 3259479, 3449391];
const REACH = 150; // metres either side of the track
/** The metro lines laid so far (docs/metro-plan.md): their route relations are the source of `osm metro` and `elevation metro`. */
const METRO_LINES = ['1', '2', '3', '4', '5'];
const source = process.argv[3] === 'metro' ? 'metro' : 'tram', dry = process.argv.includes('--dry');

const exists = (f) => access(f).then(() => true, () => false);
async function pool(items, size, work) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => { while (queue.length) await work(queue.shift()); }));
}

async function routes() {
  await mkdir('data/raw/routes', { recursive: true });
  await pool(ROUTES, 2, async (id) => {
    const file = `data/raw/routes/${id}.json`;
    if (await exists(file)) return;
    const r = await fetch(`https://api.openstreetmap.org/api/0.6/relation/${id}/full.json`, { headers: UA, signal: AbortSignal.timeout(25_000) });
    if (!r.ok) throw new Error(`Route ${id}: HTTP ${r.status}`);
    const text = await r.text(); JSON.parse(text); // a page that says the server is busy is no route
    save(file, text);
  });
}

const BRANCH = 800; // unserved tracks are included this far from a route

/** Points at most `gap` metres apart on every tram route and on the tram tracks near them, in local metres. */
async function trackNodes(gap = 50) {
  if (source === 'metro') return metroNodes(gap);
  const index = new Map(), served = new Set(), out = new Map(), grid = new Set();
  const load = async (dir) => {
    for (const f of await readdir(dir).catch(() => [])) {
      if (!f.endsWith('.json')) continue;
      const data = JSON.parse(await readFile(`${dir}/${f}`, 'utf8'));
      for (const e of data.elements ?? data) { index.set(`${e.type}/${e.id}`, { ...index.get(`${e.type}/${e.id}`), ...e }); if (data.elements && e.type === 'way') served.add(e.id); }
    }
  };
  await load('data/raw/routes');
  await load('data/raw/tiles');
  const near = (p) => { for (let a = -BRANCH / 100; a <= BRANCH / 100; a++) for (let b = -BRANCH / 100; b <= BRANCH / 100; b++) if (a * a + b * b <= (BRANCH / 100) ** 2 && grid.has(`${Math.round(p[0] / 100) + a},${Math.round(p[1] / 100) + b}`)) return true; return false; };
  // The track on to Jar is no tram's, nor near enough to a route as OSM has them: it is kept whole all the same.
  const ways = [...index.values()].filter((w) => w.type === 'way' && (w.tags?.railway === 'tram' || JAR.ways.includes(w.id) || (served.has(w.id) && w.tags?.railway === 'disused')));
  for (const w of ways.sort((a, b) => served.has(b.id) - served.has(a.id))) {
    const p = w.nodes.map((id) => project(index.get(`node/${id}`).lat, index.get(`node/${id}`).lon));
    if (served.has(w.id)) p.forEach((q) => grid.add(`${Math.round(q[0] / 100)},${Math.round(q[1] / 100)}`));
    p.forEach((q, i) => {
      if (!served.has(w.id) && !JAR.ways.includes(w.id) && !near(q)) return;
      out.set(`${w.nodes[i]}`, q);
      if (i) { // long straights have few nodes; fill in so nothing is skipped
        const n = Math.ceil(Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) / gap);
        for (let k = 1; k < n; k++) out.set(`${w.id}/${i}/${k}`, [p[i - 1][0] + ((q[0] - p[i - 1][0]) * k) / n, p[i - 1][1] + ((q[1] - p[i - 1][1]) * k) / n]);
      }
    });
  }
  return [...out.values()];
}

/** Points at most `gap` metres apart on the track of the metro lines' route relations (data/raw/metro), in local metres. */
async function metroNodes(gap) {
  const elements = JSON.parse(await readFile('data/raw/metro/lines.json', 'utf8')), index = new Map(elements.map((e) => [`${e.type}/${e.id}`, e])), out = new Map();
  const ways = new Set(elements.filter((e) => e.type === 'relation').flatMap((r) => r.members.filter((m) => m.type === 'way' && m.role === '').map((m) => m.ref)));
  for (const id of ways) {
    const w = index.get(`way/${id}`);
    if (!w) continue;
    const p = w.nodes.map((n) => project(index.get(`node/${n}`).lat, index.get(`node/${n}`).lon));
    p.forEach((q, i) => {
      out.set(`${w.nodes[i]}`, q);
      if (i) { const n = Math.ceil(Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) / gap); for (let k = 1; k < n; k++) out.set(`${id}/${i}/${k}`, [p[i - 1][0] + ((q[0] - p[i - 1][0]) * k) / n, p[i - 1][1] + ((q[1] - p[i - 1][1]) * k) / n]); }
    });
  }
  return [...out.values()];
}

/** The T-bane route relations of METRO_LINES, with their ways and nodes, through Overpass. */
async function metro() {
  await mkdir('data/raw/metro', { recursive: true });
  const query = `[out:json][timeout:60];relation[route=subway][ref~"^(${METRO_LINES.join('|')})$"](59.85,10.5,60.02,11.0);out body;>;out body qt;`;
  for (const url of OVERPASS) {
    try {
      const r = await fetch(url, { method: 'POST', headers: UA, body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(65_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const json = await r.json();
      if (json.remark) throw new Error(json.remark);
      await writeFile('data/raw/metro/lines.json', JSON.stringify(json.elements));
      for (const e of json.elements) if (e.type === 'relation') console.log(e.id, e.tags.name);
      return;
    } catch (e) { console.error(new URL(url).host, e.message); }
  }
  throw new Error('No map server answered: try again later');
}

const WANT = [
  'way[building]', 'relation[building]', 'way[highway]', 'way[railway]', 'way[natural~"^(water|coastline|wood|scrub)$"]', 'relation[natural=water]',
  'way[leisure~"^(park|garden|pitch|playground)$"]', 'relation[leisure=park]', 'way[landuse~"^(grass|forest|cemetery|flowerbed|village_green|railway|meadow)$"]',
  'way[industrial=depot]', 'way[man_made~"^(pier|bridge)$"]', 'way[place=square]', 'way[public_transport]', 'relation[public_transport=platform]',
  'node[natural=tree]', 'node[highway~"^(traffic_signals|street_lamp)$"]', 'node[railway]',
];
/** Big forests and parks are relations that reach far beyond one tile, so they are fetched in one go. */
async function areas() {
  const query = '[out:json][timeout:25][bbox:59.85,10.62,59.97,10.82];(relation[landuse=forest];relation[natural=wood];relation[leisure=park];);out body;>;out skel qt;';
  for (const url of OVERPASS) {
    try {
      const r = await fetch(url, { method: 'POST', headers: UA, body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(35_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const json = await r.json();
      if (json.remark) throw new Error(json.remark);
      await writeFile('data/raw/areas.json', JSON.stringify(json.elements));
      return;
    } catch (e) { console.error(new URL(url).host, e.message); }
  }
  throw new Error('No map server answered: try again later');
}

async function osm() {
  await mkdir('data/raw/tiles', { recursive: true });
  const keys = new Set();
  for (const [x, z] of await trackNodes()) for (const dx of [-REACH, 0, REACH]) for (const dz of [-REACH, 0, REACH]) keys.add(tileOf(x + dx, z + dz));
  if (source === 'tram') for (const { x, z, reach } of along(50)) for (const dx of [-reach, 0, reach]) for (const dz of [-reach, 0, reach]) keys.add(tileOf(x + dx, z + dz));
  let done = 0, failed = 0;
  if (dry) { const have = await readdir('data/raw/tiles'); console.log(`${[...keys].filter((k) => !have.includes(`${k}.json`)).length} of ${keys.size} tiles to fetch:`, [...keys].filter((k) => !have.includes(`${k}.json`)).sort().join(' ')); return; }
  await pool(keys, 3, async (key) => {
    const file = `data/raw/tiles/${key}.json`;
    if (await exists(file)) { done++; return; }
    const [j, i] = key.split('_').map(Number);
    const bbox = [j * TILE.lat, i * TILE.lon, (j + 1) * TILE.lat, (i + 1) * TILE.lon].map((v) => v.toFixed(4)).join(',');
    const query = `[out:json][timeout:30][bbox:${bbox}];(${WANT.map((w) => `${w};`).join('')});out body;>;out skel qt;`;
    for (const url of OVERPASS) {
      try {
        const r = await fetch(url, { method: 'POST', headers: UA, body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(35_000) });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const json = await r.json();
        if (json.remark) throw new Error(json.remark);
        await writeFile(`${file}.tmp`, JSON.stringify(json.elements));
        await rename(`${file}.tmp`, file);
        done++;
        return;
      } catch (e) { console.error(key, new URL(url).host, e.message); }
    }
    failed++;
  });
  console.log(`${done} of ${keys.size} tiles${failed ? `, ${failed} failed: run again to retry` : ''}`);
  if (failed) process.exitCode = 1; // so that the next step does not go on without them
}

// Ground heights from Kartverket: a 50 m grid around the tracks and the PLACES (null elsewhere) and points about 12 m apart on the tracks.
async function elevation() {
  const STEP = 50, PAD = 300, pts = await trackNodes(), file = 'data/raw/heights.json';
  const old = (await exists(file)) ? JSON.parse(await readFile(file, 'utf8')) : { nx: 0, nz: 0, grid: [] }, known = new Map([...(old.track ?? []), ...(old.metro ?? [])].map(([x, z, h]) => [`${x},${z}`, h]));
  for (let j = 0; j < old.nz; j++) for (let i = 0; i < old.nx; i++) if (old.grid[j * old.nx + i] !== null) known.set(`${old.x0 + i * STEP},${old.z0 + j * STEP}`, old.grid[j * old.nx + i]);
  // What an interrupted run had fetched already, by place.
  const PART = `data/raw/heights-${source}.part`, part = (await exists(PART)) ? JSON.parse(await readFile(PART, 'utf8')) : {};
  for (const [k, h] of Object.entries(part)) known.set(k, h);
  const near = new Set();
  const places = source === 'tram' ? along(25) : [], { landmarks = [] } = (await exists('public/map/network.json')) ? JSON.parse(await readFile('public/map/network.json', 'utf8')) : {};
  // Houses of their own stand on the ground they were made for, so nothing new is asked for close to them. With no heights from before there is no such ground, and all is asked for.
  const set = (x, z) => landmarks.some(({ p }) => p.some((_, i) => {
    if (i % 2) return false;
    const j = (i + 2) % p.length, ux = p[j] - p[i], uz = p[j + 1] - p[i + 1], t = Math.max(0, Math.min(1, ((x - p[i]) * ux + (z - p[i + 1]) * uz) / (ux * ux + uz * uz || 1)));
    return Math.hypot(p[i] + ux * t - x, p[i + 1] + uz * t - z) < 120;
  }));
  // The scenery at Storo lies on the ground as it was when it was made, round its railway too (src/world/areas/storo/rails.ts).
  const storo = await readFile('src/world/areas/storo/rails.ts', 'utf8'), railway = source === 'metro' ? ['main', 'second', 'siding'].map((k) => JSON.parse(storo.match(new RegExp(`${k}: (\\[\\[.*?\\]\\])`))[1])) : [];
  const made = (x, z) => railway.some((l) => l.some(([p, q]) => Math.hypot(p - x, q - z) < 150));
  const left = new Set(), put = (x, z) => { const k = `${x},${z}`; if (!near.has(k) && !left.has(k)) (known.has(k) || !old.nx || (!set(x, z) && !made(x, z)) ? near : left).add(k); };
  // Round the metro too: its lines pass under the city, past those houses.
  for (const [x, z] of pts) for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) if (a * a + b * b <= 40) { const p = (Math.round(x / STEP) + a) * STEP, q = (Math.round(z / STEP) + b) * STEP; if (source === 'tram') near.add(`${p},${q}`); else put(p, q); }
  for (const { x, z, reach } of places) { const r = Math.ceil((reach + 80) / STEP); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.hypot(a, b) * STEP <= reach + 80) put((Math.round(x / STEP) + a) * STEP, (Math.round(z / STEP) + b) * STEP); }
  const taken = new Set(), rails = [];
  for (const [x, z] of await trackNodes(12)) { // thin out: one point per 5 m cell
    const c = `${Math.floor(x / 5)},${Math.floor(z / 5)}`;
    if (!taken.has(c)) { taken.add(c); rails.push(`${+x.toFixed(1)},${+z.toFixed(1)}`); }
  }
  const missing = [...near, ...rails].filter((k) => !known.has(k)), batches = [];
  for (let i = 0; i < missing.length; i += 50) batches.push(missing.slice(i, i + 50));
  console.log(`${missing.length} heights in ${batches.length} requests${left.size ? `, and ${left.size} left out by houses and scenery that stand on the ground as it was` : ''}`);
  if (dry) return;
  let done = 0, failed = 0;
  await pool(batches, 3, async (batch) => {
    const q = batch.map((k) => unproject(...k.split(',').map(Number)).reverse().map((v) => +v.toFixed(6)));
    const url = `https://ws.geonorge.no/hoydedata/v1/punkt?koordsys=4258&punkter=${encodeURIComponent(JSON.stringify(q))}`;
    for (let attempt = 0; attempt < 3; attempt++) try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(15_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const { punkter } = await r.json();
      if (punkter?.length !== batch.length) throw new Error('not the places asked for');
      punkter.forEach((p, k) => { part[batch[k]] = p.z; known.set(batch[k], p.z); });
      if (++done % 20 === 0) save(PART, part);
      return;
    } catch (e) { console.error('heights', e.message); }
    failed++;
  });
  // The grid keeps what it had: its old corners count as points too.
  const corners = old.nx ? [[old.x0 + PAD, old.z0 + PAD], [old.x0 + (old.nx - 1) * STEP - PAD, old.z0 + (old.nz - 1) * STEP - PAD]] : [];
  const xs = [...pts.map((p) => p[0]), ...places.map((p) => p.x), ...corners.map((p) => p[0])], zs = [...pts.map((p) => p[1]), ...places.map((p) => p.z), ...corners.map((p) => p[1])];
  const i0 = Math.floor((Math.min(...xs) - PAD) / STEP), j0 = Math.floor((Math.min(...zs) - PAD) / STEP);
  const nx = Math.ceil((Math.max(...xs) + PAD) / STEP) - i0 + 1, nz = Math.ceil((Math.max(...zs) + PAD) / STEP) - j0 + 1;
  const grid = Array.from({ length: nx * nz }, (_, k) => known.get(`${(i0 + (k % nx)) * STEP},${(j0 + Math.floor(k / nx)) * STEP}`) ?? null);
  // Points on the track, the trams' in `track` and the metro's in `metro`: those asked for now, and the rest as they were. Kept apart, as
  // the trams' rail heights are solved from theirs alone.
  const keep = (list) => list.filter((k) => known.get(k) != null).map((k) => [...k.split(',').map(Number), known.get(k)]), had = (list) => (list ?? []).map(([x, z]) => `${x},${z}`);
  const track = keep(source === 'tram' ? rails : had(old.track)), metroTrack = keep([...new Set([...had(old.metro), ...(source === 'metro' ? rails : [])])]);
  await writeFile(`${file}.tmp`, JSON.stringify({ x0: i0 * STEP, z0: j0 * STEP, step: STEP, nx, nz, grid, track, metro: metroTrack }));
  await rename(`${file}.tmp`, file);
  await rm(PART, { force: true });
  console.log(`${grid.filter((v) => v !== null).length} grid heights, ${track.length} on the track${failed ? `, ${failed} requests failed: run again` : ''}`);
  if (failed) process.exitCode = 1;
}

const t = Date.now();
await { routes, osm, areas, elevation, metro }[process.argv[2]]();
console.log(process.argv[2], `${((Date.now() - t) / 1000).toFixed(1)} s`);
