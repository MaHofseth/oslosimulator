// The real height along every car road of the map, from Kartverket's model of 1 m (hoydedata.no, CC BY 4.0), so that no street dips or bulges
// where the map's coarser land does. Fetched once and kept in data/raw/road-heights.json, by OSM way: [length, centimetres at even steps].
//   ROAD_LINES=lines.json node tools/build-map.mjs --out somewhere     writes the lines of the roads
//   node tools/roadheights.mjs lines.json [seconds]                    fetches what is missing, in as many turns as one likes
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { save } from './files.mjs';
import { sample } from './heights1m.mjs';
const FILE = 'data/raw/road-heights.json', EVERY = 8, CELL = 20;
/**
 * Where the laser saw no road, for its bridge was away while the metro's cutting under it was open: the road lies straight between the heights
 * on either side of it. x, z and metres above the sea at both ends.
 */
const STRAIGHT = [
  [[-1156.5, -1669.5, 56.3], [-1174.2, -1625.5, 55.1]], // Thaulows vei over Røabanen, by the mouth of the tunnel at Volvat
];
function straight(x, z) {
  for (const [a, b] of STRAIGHT) {
    const ux = b[0] - a[0], uz = b[1] - a[1], t = ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz);
    if (t >= 0 && t <= 1 && Math.hypot(a[0] + ux * t - x, a[1] + uz * t - z) < 4) return a[2] + (b[2] - a[2]) * t;
  }
}
const lengthOf = (p) => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; };
/** Points at even steps along a line, both ends too. */
function even(p, n) {
  const out = [], step = lengthOf(p) / n; let i = 1, s = 0;
  for (let k = 0; k <= n; k++) {
    for (;;) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (s + l >= k * step - 1e-6 || i === p.length - 1) { const t = l ? Math.min(1, (k * step - s) / l) : 0; out.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]); break; } s += l; i++; }
  }
  return out;
}
const read = () => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : { source: 'Kartverket, hoydedata.no, dtm1 (CC BY 4.0)', roads: {} });
/** The height at a place on a road, by the lines of the roads as the build has them; undefined where it is not known. A road whose length is no longer the one measured counts as unknown, and is in `unknown` with those never measured. */
export function roadHeights() {
  const { roads } = read(); if (!Object.keys(roads).length) return undefined;
  const cells = new Map(), fits = new Set(), unknown = new Set();
  const add = (id, pts) => {
    const h = roads[id]; if (!h || Math.abs(h[0] - lengthOf(pts)) > 1) { unknown.add(id); return; }
    fits.add(id);
    const n = h[1].length - 1, q = even(pts, n);
    for (let i = 1; i <= n; i++) { if (h[1][i] === null || h[1][i - 1] === null) continue; const [a, b] = [q[i - 1], q[i]], s = [a, b, h[1][i - 1] / 100, h[1][i] / 100];
      for (let x = Math.floor((Math.min(a[0], b[0]) - 2) / CELL); x <= Math.floor((Math.max(a[0], b[0]) + 2) / CELL); x++) for (let z = Math.floor((Math.min(a[1], b[1]) - 2) / CELL); z <= Math.floor((Math.max(a[1], b[1]) + 2) / CELL); z++) { const k = `${x},${z}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(s); } }
  };
  const at = (x, z) => {
    const s = straight(x, z); if (s !== undefined) return s;
    let d = 2, y; for (const [a, b, ha, hb] of cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) { const ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1))), e = Math.hypot(a[0] + ux * t - x, a[1] + uz * t - z); if (e < d) { d = e; y = ha + (hb - ha) * t; } }
    return y;
  };
  return { add, at, has: (id) => fits.has(id), unknown };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const lines = JSON.parse(readFileSync(process.argv[2], 'utf8')), known = read(), t0 = Date.now(), most = (+process.argv[3] || 600) * 1000;
  const need = lines.filter(({ id, p }) => { const h = known.roads[id]; return !h || Math.abs(h[0] - lengthOf(p)) > 1; }), jobs = need.map(({ id, p }) => { const l = lengthOf(p); return { id, l, pts: even(p, Math.max(1, Math.ceil(l / EVERY))) }; });
  console.log(`${lines.length} roads, ${need.length} to fetch, ${jobs.reduce((t, j) => t + j.pts.length, 0)} places`);
  if (process.argv[3] !== '0') for (let i = 0; i < jobs.length && Date.now() - t0 < most;) {
    const part = []; let n = 0; while (i < jobs.length && n < 4000) { part.push(jobs[i]); n += jobs[i++].pts.length; }
    const h = await sample('dtm1', part.flatMap((j) => j.pts)); let k = 0;
    for (const j of part) known.roads[j.id] = [Math.round(j.l * 10) / 10, j.pts.map(() => { const v = h[k++]; return typeof v === 'number' ? Math.round(v * 100) : null; })];
    save(FILE, known); console.log(`${i} of ${jobs.length} roads, ${Math.round((Date.now() - t0) / 1000)} s`);
  }
}
