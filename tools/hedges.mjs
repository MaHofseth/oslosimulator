// The hedges round the gardens, which OpenStreetMap hardly has in town: where something as high as a hedge and no wider stands along the line between
// two properties, or between one and the street.
//   Lines: Matrikkelen - Eiendomskart Teig, Kartverket (CC BY 4.0). Only the lines themselves: no numbers, no owners.
//   Heights: the surface (dom1) less the bare ground (dtm1), Kartverket, hoydedata.no (CC BY 4.0).
// It cannot tell a hedge from a wall or a thick fence of the same height: that they are all hedges is a guess.
// Fetch from the root: node tools/hedges.mjs [folder to keep the pictures of heights in]
// It writes data/raw/hedges.json, which greenery() in greenery.mjs puts into the map with the hedges OpenStreetMap has.
import { mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { project, unproject } from './geo.mjs';
import { EDGE, SQUARE, TOWN, UA, inside, picture, segment, thin } from './greenery.mjs';

export const FILE = 'data/raw/hedges.json';
/** How far beside the line it may stand, how high it is, how much lower it must be a step to each side of it, and how far off that is looked for, metres. */
const OFF = 2, LOW = 0.7, HIGH = 3, FALL = 0.55, SIDE = [1.5, 2.5];
/**
 * Openings up to `GAP` metres are where the laser missed a bit, up to `CROWN` where a tree hangs over it; what is shorter than `SHORT` may be a car.
 * From one metre to the next a hedge stays within `BEND` to the side and `STEP` in height, which bushes and the edges of trees do not. With this three to four
 * times as much is found along the lines between properties as along others beside them.
 */
const GAP = 3, CROWN = 10, SHORT = 6, BEND = 0.5, STEP = 0.8;

/** Between degrees and UTM zone 32, by the usual series; good to a millimetre here. */
const A = 6378137, F = 1 / 298.257222101, E0 = 500000, K0 = 0.9996, L0 = (9 * Math.PI) / 180, N1 = F / (2 - F), R0 = (A / (1 + N1)) * (1 + N1 ** 2 / 4 + N1 ** 4 / 64);
const AL = [N1 / 2 - (2 * N1 ** 2) / 3 + (5 * N1 ** 3) / 16, (13 * N1 ** 2) / 48 - (3 * N1 ** 3) / 5, (61 * N1 ** 3) / 240], BE = [N1 / 2 - (2 * N1 ** 2) / 3 + (37 * N1 ** 3) / 96, N1 ** 2 / 48 + N1 ** 3 / 15, (17 * N1 ** 3) / 480], DE = [2 * N1 - (2 * N1 ** 2) / 3 - 2 * N1 ** 3, (7 * N1 ** 2) / 3 - (8 * N1 ** 3) / 5, (56 * N1 ** 3) / 15];
export function toUtm(lat, lon) {
  const p = (lat * Math.PI) / 180, l = (lon * Math.PI) / 180 - L0, c = (2 * Math.sqrt(N1)) / (1 + N1), t = Math.sinh(Math.atanh(Math.sin(p)) - c * Math.atanh(c * Math.sin(p))), x = Math.atan2(t, Math.cos(l)), y = Math.atanh(Math.sin(l) / Math.hypot(1, t));
  return [E0 + K0 * R0 * (y + AL.reduce((s, a, j) => s + a * Math.cos(2 * (j + 1) * x) * Math.sinh(2 * (j + 1) * y), 0)), K0 * R0 * (x + AL.reduce((s, a, j) => s + a * Math.sin(2 * (j + 1) * x) * Math.cosh(2 * (j + 1) * y), 0))];
}
export function fromUtm(e, n) {
  const a = n / (K0 * R0), b = (e - E0) / (K0 * R0), x = a - BE.reduce((s, q, j) => s + q * Math.sin(2 * (j + 1) * a) * Math.cosh(2 * (j + 1) * b), 0), y = b - BE.reduce((s, q, j) => s + q * Math.cos(2 * (j + 1) * a) * Math.sinh(2 * (j + 1) * b), 0);
  const c = Math.asin(Math.sin(x) / Math.cosh(y)), lat = c + DE.reduce((s, d, j) => s + d * Math.sin(2 * (j + 1) * c), 0);
  return [(lat * 180) / Math.PI, ((L0 + Math.atan2(Math.sinh(y), Math.cos(x))) * 180) / Math.PI];
}

/**
 * The hedges along one line. `high(x, z)` is what stands there over the ground, metres, or undefined where it is a house or a street and nothing can be said.
 * Returns pieces `{ p, h }`.
 */
export function along(line, high) {
  const spots = [];
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], l = Math.hypot(bx - ax, bz - az); if (l < 0.3) continue;
    const ux = (bx - ax) / l, uz = (bz - az) / l;
    for (let s = 0.5; s < l; s++) {
      const x = ax + ux * s, z = az + uz * s, at = (o) => high(x - uz * o, z + ux * o), side = (o, way) => Math.min(...SIDE.map((d) => at(o + way * d) ?? 0)); let best, tall = 0;
      for (let o = -OFF; o <= OFF; o += 0.5) {
        const h = at(o); if (h === undefined) continue; tall = Math.max(tall, h);
        if (h < LOW || h > HIGH || side(o, 1) >= h * FALL || side(o, -1) >= h * FALL) continue; // no ridge
        if (!best || h > best.h + 0.05 || (h > best.h - 0.05 && Math.abs(o) < Math.abs(best.o))) best = { h, o };
      }
      const what = best ? 1 : tall > HIGH ? 2 : 0; // a hedge, a tree, nothing
      spots.push({ x, z, nx: -uz, nz: ux, o: best?.o ?? 0, h: best?.h ?? 0, what });
    }
  }
  const out = [], middle = (l) => l.sort((a, b) => a - b)[l.length >> 1];
  for (let i = 0; i < spots.length; i++) {
    if (spots[i].what !== 1) continue;
    let end = i; // the last place that certainly is hedge
    for (let k = i + 1, miss = 0; k < spots.length && k - end <= CROWN; k++) {
      const s = spots[k], last = spots[end];
      if (s.what === 1 && Math.abs(s.o - last.o) <= BEND && Math.abs(s.h - last.h) <= STEP) { end = k; miss = 0; } else if (s.what !== 2 && ++miss > GAP) break;
    }
    const run = spots.slice(i, end + 1), sure = run.filter((s) => s.what === 1);
    if (run.length >= SHORT && sure.length >= run.length * 0.6) {
      const p = [], step = Math.max(1, Math.round(run.length / Math.max(1, Math.round(run.length / 4))));
      for (let k = 0; ; k += step) {
        const q = Math.min(k, run.length - 1), near = run.slice(Math.max(0, q - 4), q + 5).filter((s) => s.what === 1), o = near.length ? middle(near.map((s) => s.o)) : 0, s = run[q];
        p.push(Math.round((s.x + s.nx * o) * 10) / 10, Math.round((s.z + s.nz * o) * 10) / 10); if (q === run.length - 1) break;
      }
      out.push({ p: thin(p, 0.35), h: Math.round(middle(sure.map((s) => s.h)) * 10) / 10 }); i = end;
    }
  }
  return out;
}

/** The lines between properties in a square of the local frame, each a list of places. */
async function borders(x0, z0, size, seen) {
  const [e, n] = [[x0, z0], [x0 + size, z0], [x0, z0 + size], [x0 + size, z0 + size]].map((p) => toUtm(...unproject(...p))).reduce(([a, b], [u, v]) => [[Math.min(a[0], u), Math.max(a[1], u)], [Math.min(b[0], v), Math.max(b[1], v)]], [[Infinity, -Infinity], [Infinity, -Infinity]]);
  const crs = 'urn:ogc:def:crs:EPSG::25832', url = `https://wfs.geonorge.no/skwms1/wfs.matrikkelen-eiendomskart-teig?service=WFS&version=2.0.0&request=GetFeature&typeNames=app:Eiendomsgrense&srsName=${crs}&bbox=${e[0]},${n[0]},${e[1]},${n[1]},${crs}`;
  for (let t = 0; ; t++) try {
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(60_000) }), text = await r.text(); if (!r.ok || !/<\/wfs:FeatureCollection>\s*$/.test(text)) throw new Error(`HTTP ${r.status}, ${text.length} characters`);
    const out = [];
    for (const m of text.matchAll(/gml:id="eiendomsgrense\.(\d+)"[\s\S]*?<\/app:Eiendomsgrense>/g)) { if (seen.has(m[1])) continue; seen.add(m[1]); for (const l of m[0].matchAll(/<gml:posList[^>]*>([^<]+)</g)) { const v = l[1].trim().split(/\s+/).map(Number); out.push(v.flatMap((q, i) => (i % 2 ? [] : [project(...fromUtm(q, v[i + 1]))]))); } }
    return out;
  } catch (err) { if (t === 5) throw err; console.log(`${err.message}, once more`); await new Promise((r) => setTimeout(r, 4000)); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const keep = process.argv[2]; if (keep) mkdirSync(keep, { recursive: true });
  const { loadOsm, geometry } = await import('./osm.mjs'), { roadways, WIDTH } = await import('./widths.mjs');
  const osm = await loadOsm(), geo = geometry(osm.index), ways = roadways({ index: osm.index, geo });
  const xs = TOWN.map((p) => p[0]), zs = TOWN.map((p) => p[1]), big = 500, seen = new Set(), lines = [], boxes = [], squares = new Set();
  for (let x = Math.floor(Math.min(...xs) / big) * big; x < Math.max(...xs); x += big) for (let z = Math.floor(Math.min(...zs) / big) * big; z < Math.max(...zs); z += big) if ([0, 0.25, 0.5, 0.75, 1].some((a) => [0, 0.25, 0.5, 0.75, 1].some((b) => inside(x + a * big, z + b * big, TOWN)))) boxes.push([x, z]);
  await Promise.all([0, 1, 2].map(async () => { while (boxes.length) lines.push(...(await borders(...boxes.shift(), big, seen)).filter((l) => l.some(([x, z]) => inside(x, z, TOWN)))); }));
  for (const l of lines) for (let i = 1; i < l.length; i++) { const n = Math.max(1, Math.ceil(Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]) / 5)); for (let k = 0; k <= n; k++) for (const a of [-5, 5]) for (const b of [-5, 5]) squares.add([0, 1].map((c) => Math.floor((l[i - 1][c] + ((l[i][c] - l[i - 1][c]) * k) / n + (c ? b : a)) / SQUARE)).join('_')); }
  console.log(`${lines.length} lines, ${squares.size} squares of heights`);

  const N = SQUARE + 2 * EDGE, COARSE = 100, tops = new Map(), queue = [...squares];
  await Promise.all([0, 1, 2, 3].map(async () => { while (queue.length) {
    const key = queue.shift(), [i, j] = key.split('_').map(Number), [top, low] = await Promise.all([picture('dom', i, j, keep), picture('dtm', i, j, keep)]), high = new Float32Array(SQUARE * SQUARE);
    for (let b = 0; b < SQUARE; b++) for (let a = 0; a < SQUARE; a++) {
      const s = SQUARE / COARSE, u = Math.max(0, Math.min(COARSE - 1.001, (a + 0.5) / s - 0.5)), v = Math.max(0, Math.min(COARSE - 1.001, (b + 0.5) / s - 0.5)), c = Math.floor(u), d = Math.floor(v), k = d * COARSE + c;
      high[b * SQUARE + a] = top[(b + EDGE) * N + a + EDGE] - ((low[k] * (1 - u + c) + low[k + 1] * (u - c)) * (1 - v + d) + (low[k + COARSE] * (1 - u + c) + low[k + COARSE + 1] * (u - c)) * (v - d));
    }
    tops.set(key, high);
  } }));
  // Houses, streets with their cars, car parks and pitches: nothing there is a hedge. Two metres to a square of the raster would be too coarse beside a house, so one.
  const masks = new Map([...squares].map((k) => [k, new Uint8Array(SQUARE * SQUARE)])), mask = (p, by, closed) => {
    const box = [0, 1].map((c) => p.reduce(([a, b], q) => [Math.min(a, q[c]), Math.max(b, q[c])], [Infinity, -Infinity]));
    for (let z = Math.floor(box[1][0] - by); z <= box[1][1] + by; z++) for (let x = Math.floor(box[0][0] - by); x <= box[0][1] + by; x++) {
      const m = masks.get(`${Math.floor(x / SQUARE)}_${Math.floor(z / SQUARE)}`), k = (((z % SQUARE) + SQUARE) % SQUARE) * SQUARE + (((x % SQUARE) + SQUARE) % SQUARE); if (!m || m[k]) continue;
      let on = closed && inside(x + 0.5, z + 0.5, p); for (let q = closed ? 0 : 1; q < p.length && !on && by; q++) on = segment(x + 0.5, z + 0.5, p[(q + p.length - 1) % p.length], p[q]) < by;
      if (on) m[k] = 1;
    }
  };
  for (const e of osm.index.values()) {
    const t = e.tags; if (!t || e.type === 'node') continue;
    if (t.building && t.building !== 'no') for (const { outer } of geo.polygons(e)) mask(outer.slice(0, -1), 0.8, true);
    else if (t.highway && e.type === 'way' && t.tunnel !== 'yes') { const p = geo.line(e); if (p.length > 1 && t.area !== 'yes') mask(p, (ways.get(e.id)?.w ?? (parseFloat(t.width) || WIDTH[t.highway.replace('_link', '')] || 2)) / 2 + 0.3, false); }
    else if (/^(parking|bicycle_parking)$/.test(t.amenity ?? '') || /^(pitch|playground)$/.test(t.leisure ?? '')) for (const { outer } of geo.polygons(e)) mask(outer.slice(0, -1), 0, true);
  }
  const high = (x, z) => { const k = `${Math.floor(x / SQUARE)}_${Math.floor(z / SQUARE)}`, q = Math.floor(z - Math.floor(z / SQUARE) * SQUARE) * SQUARE + Math.floor(x - Math.floor(x / SQUARE) * SQUARE); return masks.get(k)?.[q] ? undefined : tops.get(k)?.[q]; };
  // Two properties often have a line each, nearly the same: one hedge is enough.
  const found = lines.flatMap((l) => along(l, high)).sort((a, b) => b.p.length - a.p.length), cells = new Map(), kept = [];
  for (const g of found) {
    const spots = []; for (let i = 2; i < g.p.length; i += 2) { const n = Math.max(1, Math.ceil(Math.hypot(g.p[i] - g.p[i - 2], g.p[i + 1] - g.p[i - 1]) / 2)); for (let k = 0; k <= n; k++) spots.push([0, 1].map((c) => g.p[i - 2 + c] + ((g.p[i + c] - g.p[i - 2 + c]) * k) / n)); }
    const cell = (v) => Math.floor(v / 2), near = ([x, z]) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if ((cells.get(`${cell(x) + a}_${cell(z) + b}`) ?? []).some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.6)) return true; return false; };
    if (spots.filter(near).length > spots.length * 0.4) continue;
    kept.push(g); for (const s of spots) { const k = `${cell(s[0])}_${cell(s[1])}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(s); }
  }
  kept.sort((a, b) => a.p[0] - b.p[0] || a.p[1] - b.p[1]);
  writeFileSync(FILE, JSON.stringify({ source: 'Kartverket: Matrikkelen - Eiendomskart Teig, dom1 and dtm1 (CC BY 4.0), December 2026', hedges: kept }));
  const long = (p) => { let m = 0; for (let i = 2; i < p.length; i += 2) m += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return m; };
  console.log(`${kept.length} hedges, ${(kept.reduce((m, g) => m + long(g.p), 0) / 1000).toFixed(1)} km`);
  // How well it does: along the hedges OpenStreetMap does have in town, how much of them it sees.
  let all = 0, saw = 0; for (const f of ['town']) if (existsSync(`data/raw/greenery-${f}.json`)) for (const l of JSON.parse(readFileSync(`data/raw/greenery-${f}.json`, 'utf8')).lines) if (l.tags.barrier === 'hedge' && l.p) { all += long(l.p); saw += along(l.p.flatMap((v, i) => (i % 2 ? [] : [[v, l.p[i + 1]]])), high).reduce((m, g) => m + long(g.p), 0); }
  console.log(`it sees ${saw.toFixed(0)} of the ${all.toFixed(0)} m that OpenStreetMap has in town`);
}
