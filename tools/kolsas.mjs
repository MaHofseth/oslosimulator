// Kolsåsbanen (line 3) from the junction with Røabanen at Smestad out to Kolsås, and Røabanen (line 2) from Hovseter by Røa out to Østerås, on
// Kartverket's ground. The map knows the land there only every 50 m. Kartverket's model of the bare ground (dtm1) has the floor of the
// cuttings and the tops of the banks along the tracks, and the land beside; it is asked once, every metre along each track (with dom1, the
// surface with the bridges on it, for the roads over the track) and every 10 m beside them, into data/raw/kolsas-dtm1.json.
// Heights: Kartverket, hoydedata.no (CC BY 4.0). Fetch from the root: node tools/kolsas.mjs
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { jarRails } from './jar.mjs';
import { ground } from './kept.mjs';

const RAW = 'data/raw/kolsas-dtm1.json';
/** Metres to each side of the tracks where the land is asked for, every 10 m. */
const REACH = 150;
/** Where Kolsåsbanen parts from Røabanen at Smestad (CUTTING.junction in metro.mjs), and where Røabanen's own ground ends past Hovseter (roabanen.mjs). */
const JUNCTION = [-2884, -2348], ROA = -4430;
/** North of this lies Holmenkollbanen, whose crossovers by Frognerseteren are as far west as Røa: none of this tool's. */
const NORTHMOST = -4500;

/**
 * Which of OSM's metro ways are this tool's: Kolsåsbanen west of the junction (by its name, or south of a line from the junction towards
 * Østerås), and Røabanen west of Hovseter, north of that line. By the middle of each way.
 */
export function westWays(index, geo) {
  const side = (x, z) => z - (JUNCTION[1] + 0.2 * (JUNCTION[0] - x)); // > 0 on Kolsåsbanen's side
  return [...index.values()].filter((w) => w.type === 'way' && w.tags?.railway === 'subway' && !/^(yard|siding)$/.test(w.tags.service)).flatMap((w) => {
    const p = geo.line(w);
    if (p.length < 2) return [];
    const [x, z] = p[Math.floor(p.length / 2)];
    if (x < JUNCTION[0] - 5 && (side(x, z) > 0 || w.tags.name === 'Kolsåsbanen')) return [{ w, p, line: 'kolsas' }];
    if (x < ROA && z > NORTHMOST && side(x, z) < 0) return [{ w, p, line: 'osteras' }];
    return [];
  });
}

// Heights are kept once fetched: a later run asks only for ways and land not in the file yet.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { loadOsm, geometry } = await import('./osm.mjs'), { sample, dense } = await import('./heights1m.mjs');
  const osm = await loadOsm(), geo = geometry(osm.index), mine = westWays(osm.index, geo), old = existsSync(RAW) ? JSON.parse(readFileSync(RAW, 'utf8')) : { ways: [], land: [] };
  const had = new Map(old.ways.map((w) => [w.id, w]));
  const ways = mine.filter(({ w }) => !had.has(w.id)).map(({ w, p, line }) => ({ id: w.id, line, tunnel: w.tags.tunnel === 'yes', bridge: w.tags.bridge === 'yes', layer: Number(w.tags.layer ?? 0), pts: dense(p, 1) }));
  const along = ways.flatMap((w) => w.pts.map(([x, z]) => [x, z]));
  // The land every 10 m within REACH of the tracks.
  const coarse = mine.flatMap(({ p }) => dense(p, 5)), cells = new Map();
  for (const [x, z] of coarse) { const c = `${Math.floor(x / 100)},${Math.floor(z / 100)}`; if (!cells.has(c)) cells.set(c, []); cells.get(c).push([x, z]); }
  const land = [], seen = new Set(old.land.map(([x, z]) => `${x},${z}`));
  for (const [x, z] of coarse) for (let a = -REACH; a <= REACH; a += 10) for (let b = -REACH; b <= REACH; b += 10) {
    const gx = Math.round((x + a) / 10) * 10, gz = Math.round((z + b) / 10) * 10, k = `${gx},${gz}`;
    if (seen.has(k)) continue;
    let ok = false;
    for (let i = -2; i <= 2 && !ok; i++) for (let j = -2; j <= 2 && !ok; j++) for (const q of cells.get(`${Math.floor(gx / 100) + i},${Math.floor(gz / 100) + j}`) ?? []) if (Math.hypot(q[0] - gx, q[1] - gz) < REACH) { ok = true; break; }
    if (ok) { seen.add(k); land.push([gx, gz]); }
  }
  console.log(`${along.length} points on ${ways.length} ways, ${land.length} on the land still to fetch`);
  // In parts of up to 2000, kept as they come, so that a lost connection does not lose the rest.
  const asks = [...along.map((p) => ['dtm1', p]), ...along.map((p) => ['dom1', p]), ...land.map((p) => ['dtm1', p])], PART = `${RAW}.part`;
  const got = existsSync(PART) ? JSON.parse(readFileSync(PART, 'utf8')) : [];
  while (got.length < asks.length) {
    const k = got.length, kind = asks[k][0];
    let e = k; while (e < asks.length && e < k + 2000 && asks[e][0] === kind) e++; // one kind a part
    for (let t = 0; ; t++) {
      try { got.push(...(await sample(kind, asks.slice(k, e).map((q) => q[1])))); break; } catch (err) { if (t === 5) throw err; console.log(`retrying at ${k}: ${err.message}`); await new Promise((r) => setTimeout(r, 5000)); }
    }
    writeFileSync(PART, JSON.stringify(got)); console.log(`${got.length} of ${asks.length}`);
  }
  if (got.some((v) => typeof v !== 'number')) throw new Error(`${got.filter((v) => typeof v !== 'number').length} heights missing`);
  const r2 = (v) => Math.round(v * 100) / 100, n = along.length;
  let at = 0;
  const out = {
    source: 'Kartverket hoydedata.no dtm1 and dom1 (CC BY 4.0), December 2026',
    ways: [...old.ways, ...ways.map((w) => ({ id: w.id, line: w.line, tunnel: w.tunnel, bridge: w.bridge, layer: w.layer, pts: w.pts.map(([x, z, s]) => { const p = [r2(x), r2(z), s, r2(got[at]), r2(got[n + at])]; at++; return p; }) }))],
    land: [...old.land, ...land.map(([x, z], k) => [x, z, r2(got[2 * n + k])])],
  };
  writeFileSync(RAW, JSON.stringify(out)); if (existsSync(PART)) unlinkSync(PART);
  console.log(`written to ${RAW}, ${(JSON.stringify(out).length / 1e6).toFixed(2)} MB`);
}

const all = ground('kolsas-dtm1.json');
/** What was fetched, but for the ways and land past NORTHMOST that an earlier run took in. */
const raw = all && { ...all, ways: all.ways.filter((w) => w.pts[Math.floor(w.pts.length / 2)][1] > NORTHMOST), land: all.land.filter(([, z]) => z > NORTHMOST) };
export const kolsasRaw = () => raw;

/** The steepest the rails may be: the T-bane climbs up to 5.5 % (Røabanen's 5.4 % between Smestad and Makrellbekken, STEEP in roabanen.mjs). */
const GRADE = 0.055;
/** How far either way of each metre the floor is opened (the humps of the roads' decks taken out), and then averaged (the ballast and ditches). */
const OPEN = 25, MEAN = 4;
/** How far past each end of a bridge or tunnel of the track's own a leap in the ground counts as its abutment or mouth. */
const MOUTH = 20;

/** The ways joined end to end into runs of track from one set of points to the next: each a list of [x, z, dtm1, own] a metre apart, `own` marking a bridge or tunnel. */
function runs(ways) {
  const key = ([x, z]) => `${Math.round(x * 10)},${Math.round(z * 10)}`, ends = new Map();
  for (const w of ways) for (const p of [w.pts[0], w.pts.at(-1)]) ends.set(key(p), [...(ends.get(key(p)) ?? []), w]);
  const used = new Set(), out = [];
  for (const w of ways) {
    if (used.has(w)) continue;
    used.add(w);
    let line = w.pts.map((p) => [p[0], p[1], p[3], w.tunnel || w.bridge]);
    for (const forward of [true, false]) for (;;) {
      const end = forward ? line.at(-1) : line[0], list = ends.get(key(end));
      if (list.length !== 2) break;
      const on = list.find((q) => q !== w && !used.has(q));
      if (!on) break;
      used.add(on);
      let p = on.pts.map((q) => [q[0], q[1], q[3], on.tunnel || on.bridge]);
      if (key(p[0]) !== key(end)) p = p.reverse();
      line = forward ? [...line, ...p.slice(1)] : [...p.reverse().slice(0, -1), ...line];
    }
    out.push(line);
  }
  return out;
}

/** The rails along a run: Kartverket's floor, straight over its bridges and tunnels from abutment to abutment, opened, averaged, and no steeper than GRADE. */
function rails(run) {
  const n = run.length, y = Float64Array.from(run, (p) => p[2]);
  for (let i = 0; i < n; i++) {
    if (!run[i][3] || (i && run[i - 1][3])) continue;
    let j = i; while (j + 1 < n && run[j + 1][3]) j++;
    // The abutments or mouths: the last leap in the ground within MOUTH metres outside either end.
    let a = Math.max(0, i - 1), b = Math.min(n - 1, j + 1);
    for (let k = i - 1; k >= Math.max(1, i - MOUTH); k--) if (Math.abs(y[k] - y[k - 1]) > 0.25) a = k - 1;
    for (let k = j + 2; k <= Math.min(n - 1, j + MOUTH); k++) if (Math.abs(y[k] - y[k - 1]) > 0.25) b = k;
    for (let k = a + 1; k < b; k++) y[k] = y[a] + ((y[b] - y[a]) * (k - a)) / (b - a);
    i = j;
  }
  const run2 = (f, v, w) => Float64Array.from(v, (_, k) => { let m = f === 'min' ? Infinity : -Infinity; for (let j = Math.max(0, k - w); j <= Math.min(n - 1, k + w); j++) m = Math[f](m, v[j]); return m; });
  const opened = run2('max', run2('min', y, OPEN), OPEN);
  const out = Float64Array.from(opened, (_, k) => { let s = 0, c = 0; for (let j = Math.max(0, k - MEAN); j <= Math.min(n - 1, k + MEAN); j++) { s += opened[j]; c++; } return s / c; });
  for (let round = 0, steep = true; steep && round < 4000; round++) {
    steep = false;
    for (let k = 1; k < n; k++) {
      const d = out[k] - out[k - 1], over = Math.abs(d) - GRADE * Math.hypot(run[k][0] - run[k - 1][0], run[k][1] - run[k - 1][1]);
      if (over > 1e-4) { steep = true; out[k] -= (Math.sign(d) * over) / 2; out[k - 1] += (Math.sign(d) * over) / 2; }
    }
  }
  return out;
}

/**
 * The rails' heights on Kolsåsbanen and on Røabanen past Røa, a point every metre on every track, for the metro's solver in build-map.mjs:
 * [x, z, height, true]. By Smestad the cutting's own (`cutting` in metro.mjs) come after these and hold the track within 12 m of Røabanen.
 */
export function kolsasRails() {
  if (!raw) return [];
  // Round Jar the rails are those the trams' link was laid on before (jar.mjs), which the cutting and the square at Jar were built round.
  const jar = jarRails(), cells = new Map(), key = (x, z) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
  for (const p of jar) { const k = key(p[0], p[1]); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(p); }
  const taken = (x, z) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const p of cells.get(key(x + a * 4, z + b * 4)) ?? []) if (Math.hypot(p[0] - x, p[1] - z) < 3) return true; return false; };
  const own = runs(raw.ways).flatMap((run) => { const y = rails(run); return run.flatMap((p, k) => (taken(p[0], p[1]) ? [] : [[p[0], p[1], Math.round(y[k] * 100) / 100, true]])); });
  return [...own, ...jar];
}

/** Metres from the rails where the banks begin, and over how many more they reach Kartverket's land. */
const BANK = [3, 6];
/**
 * Heights with the land beside Kolsåsbanen and Røabanen past Røa as Kartverket has it, every 10 m, out to REACH from the tracks, fading into
 * the map's over the last 50 m. Where another survey has the land already, as round Jar and Øraker (jar.mjs, west.mjs), that one counts.
 */
export function kolsasland(heights) {
  if (!raw?.land.length) return heights;
  const grid = new Map(raw.land.map(([x, z, h]) => [`${x},${z}`, h])), cells = new Map(), cell = (x, z) => `${Math.floor(x / 20)},${Math.floor(z / 20)}`;
  for (const w of raw.ways) for (const [x, z] of w.pts) { const c = cell(x, z); if (!cells.has(c)) cells.set(c, []); cells.get(c).push([x, z]); }
  /** Metres to the nearest track, as far as REACH. */
  const off = (x, z) => {
    let d = REACH, r = Math.ceil(REACH / 20);
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (const p of cells.get(cell(x + a * 20, z + b * 20)) ?? []) { const q = Math.hypot(p[0] - x, p[1] - z); if (q < d) d = q; }
    return d;
  };
  const mine = (x, z) => {
    const gx = Math.floor(x / 10) * 10, gz = Math.floor(z / 10) * 10, v = [[0, 0], [10, 0], [0, 10], [10, 10]].map(([a, b]) => grid.get(`${gx + a},${gz + b}`));
    if (v.includes(undefined)) return undefined;
    const w = Math.min(1, (REACH - 10 - off(x, z)) / 50);
    if (w <= 0) return undefined;
    const u = (x - gx) / 10, t = (z - gz) / 10;
    return { h: (v[0] * (1 - u) + v[1] * u) * (1 - t) + (v[2] * (1 - u) + v[3] * u) * t, w, rail: [BANK[0], BANK[0] + BANK[1]], own: true };
  };
  // Where the land of another place reaches (Jar's round the link from Øraker, say, in its own cutting), it goes over into this as its own fades.
  const near = (x, z) => {
    const n = heights.near?.(x, z); if (n && n.w >= 1) return n;
    const m = mine(x, z); if (!m || m.w <= (n?.w ?? 0)) return n;
    return n?.own && n.w > 0 ? { h: n.h * n.w + m.h * (1 - n.w), w: m.w, rail: n.w >= 0.5 ? n.rail : m.rail, own: true } : m;
  };
  return { ...heights, near, at(x, z) { const h = heights.at(x, z), n = near(x, z); return n?.own ? h + (n.h - h) * n.w : h; } };
}
