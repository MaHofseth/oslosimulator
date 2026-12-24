// Lines 1, 4 and 5 where they run in the open on Kartverket's ground (docs/metro-plan.md): Holmenkollbanen from Frøen up to Frognerseteren,
// Lambertseterbanen from the bridges east of Brynseng (where tools/eastmetro.mjs leaves off) to Bergkrystallen, Sognsvannsbanen from Ullevål
// stadion with the Ring beside it down to its tunnel by Berg, and Grorudbanen from Økern. The map knows the land
// there only every 50 m, and Holmenkollbanen climbs 400 m in 11 km. In the open the rails lie on Kartverket's model of the bare ground
// (dtm1) along each track, which has the floor of the real cuttings and the tops of the real banks, and the land beside them is
// Kartverket's every 10 m. It is asked once, every 2 m along each track in the open and every 10 m within REACH of them, into
// data/raw/lines14-dtm1.json. Heights: Kartverket, hoydedata.no (CC BY 4.0). Fetch from the root: node tools/lines14.mjs
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ground } from './kept.mjs';
import { GRADES } from './metro.mjs';
import { unproject } from './geo.mjs';

const RAW = 'data/raw/lines14-dtm1.json';
/** Metres to each side of the open track where the land is asked for, every 10 m. */
const REACH = 120;
/**
 * Each line's tracks by OSM's name, and where on them: Holmenkollbanen north of Slemdalsveien's bridge at Frøen (the flyovers between
 * Majorstuen and Frøen are LEVELS' in tools/metro.mjs), Lambertseterbanen past the bridges east of Brynseng (EAST's as far as them), and line
 * 5's: Sognsvannsbanen and the Ring from Ullevål stadion, and Grorudbanen from Økern.
 */
export const LINES14 = [
  { name: 'Holmenkollbanen', where: ([, z]) => z < -1985 },
  { name: 'Lambertseterbanen', where: ([x, z]) => !(x < 4960 && z < 1215) && z > 1100 },
  { name: 'Sognsvannsbanen', where: ([, z]) => z < -3380 },
  { name: 'T-baneringen;Sognsvannsbanen', where: ([x, z]) => x > 222 && z < -3140 }, // from where the scenery's own track ends (Forskningsparken's)
  { name: 'T-baneringen', where: ([x, z]) => x > 455 && x < 720 && z < -3380 },
  { name: 'Grorudbanen', where: ([x]) => x > 4340 },
];

/**
 * Platforms whose track OSM gives no stop position: at Frognerseteren only the inward track has one, and the track by the other platform
 * (ref 2), which trains come in on, would be cut off 250 m past Voksenkollen (`trim` in tools/metro.mjs). Its node nearest the platform's
 * middle is made one, as OSM would have it.
 */
const STOPS14 = [{ name: 'Frognerseteren', platform: 146395146 }];
/**
 * Platforms OSM draws a little short of six cars where the real ones take them (en.wikipedia "Oslo Metro": all but Holmenkollbanen's):
 * the end towards `to` is moved on by `by` metres. Bergkrystallen's track 2 is 107.5 m from the buffers to the platform's end, 2.4 m short.
 */
const LONGER14 = [{ platform: 180732647, to: [5000, 5700], by: 4 }];
/**
 * OSM's short bridges of the lines over paths, a few metres longer at the ends named, along the track: below Heftyebakken the ski path
 * passes 1.5 m from the west end of Holmenkollbanen's 11 m bridges, and by Sandstuveien Lambertseterbanen's bridges over the footway are
 * 4 m, too short for land.ts to dig the path under them. Each end node is moved on along its bridge, onto the next way's line.
 */
const BRIDGES14 = [
  { ways: [161795310, 161795313], toward: [-2240, -4870], by: 4 },
  { ways: [1350138000, 1350138002], by: 3 },
];
/**
 * Holmenkollbanen's platforms take one three-car unit, 54 m (en.wikipedia "Holmenkollen Line": line 1 runs single three-car MX3000 sets,
 * and the stations were rebuilt for them in 2010-11); OSM draws most of them 36 to 53 m. Each shorter than THREE is lengthened at its end
 * away from the stop position, where the back of the train stands, unless a level crossing lies there: then at the other end.
 */
const THREE = 57;
const holmenkoll = ([x, z]) => z < -1985 && x < -900;
export function stops14(index, geo) {
  for (const { ways, toward, by } of BRIDGES14) for (const id of ways) {
    const way = index.get(`way/${id}`); if (!way) { console.warn(`bridge ${id} is missing from the tiles`); continue; }
    const a = geo.pos(way.nodes[0]), b = geo.pos(way.nodes.at(-1));
    for (const [n, from, to] of [[way.nodes[0], b, a], [way.nodes.at(-1), a, b]]) {
      if (toward && Math.hypot(to[0] - toward[0], to[1] - toward[1]) > Math.hypot(from[0] - toward[0], from[1] - toward[1])) continue;
      const l = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1, node = index.get(`node/${n}`);
      [node.lat, node.lon] = unproject(to[0] + ((to[0] - from[0]) / l) * by, to[1] + ((to[1] - from[1]) / l) * by);
    }
  }
  for (const { name, platform } of STOPS14) {
    const way = index.get(`way/${platform}`), p = way ? geo.line(way) : [];
    if (!p.length) { console.warn(`platform ${platform} at ${name} is missing from the tiles`); continue; }
    const mid = p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]);
    let best;
    for (const w of index.values()) if (w.type === 'way' && w.tags?.railway === 'subway') for (const n of w.nodes) { const q = geo.pos(n), d = Math.hypot(q[0] - mid[0], q[1] - mid[1]); if (d < (best?.d ?? 8)) best = { d, n }; }
    const node = best && index.get(`node/${best.n}`);
    if (node && node.tags?.public_transport !== 'stop_position') node.tags = { ...node.tags, public_transport: 'stop_position', subway: 'yes', name };
  }
  /** Moves the vertices of a platform at one end (`sign` along `u` from its middle) on by `by` metres. */
  // A node the platform shares with another way (a house's wall at Frognerseteren) is left where it is, and the platform given a copy.
  let shared;
  const others = (n, way) => {
    if (!shared) { shared = new Map(); for (const w of index.values()) if (w.type === 'way') for (const m of new Set(w.nodes)) shared.set(m, (shared.get(m) ?? 0) + 1); }
    return (shared.get(n) ?? 0) > 1 || !way;
  };
  const stretch = (way, ids, at, u, sign, by) => {
    const along = at.map((q) => q[0] * u[0] + q[1] * u[1]), end = sign > 0 ? Math.max(...along) : Math.min(...along);
    ids.forEach((n, i) => {
      if (Math.abs(along[i] - end) > 3) return;
      const [lat, lon] = unproject(at[i][0] + u[0] * sign * by, at[i][1] + u[1] * sign * by);
      if (!others(n, way)) { const node = index.get(`node/${n}`); node.lat = lat; node.lon = lon; return; }
      const id = `l14-${n}`; index.set(`node/${id}`, { type: 'node', id, lat, lon });
      way.nodes = way.nodes.map((m) => (m === n ? id : m)); ids[i] = id;
    });
  };
  for (const { platform, to, by } of LONGER14) {
    const way = index.get(`way/${platform}`);
    if (!way) { console.warn(`platform ${platform} is missing from the tiles`); continue; }
    const ids = [...new Set(way.nodes)], at = ids.map((n) => geo.pos(n)), mid = at.reduce((a, q) => [a[0] + q[0] / at.length, a[1] + q[1] / at.length], [0, 0]);
    const l = Math.hypot(to[0] - mid[0], to[1] - mid[1]);
    stretch(way, ids, at, [(to[0] - mid[0]) / l, (to[1] - mid[1]) / l], 1, by);
  }
  // Holmenkollbanen's short platforms.
  const nodes = [...index.values()].filter((e) => e.type === 'node' && e.tags);
  const stops = nodes.filter((e) => e.tags.public_transport === 'stop_position').map((e) => geo.pos(e.id));
  const crossings = nodes.filter((e) => e.tags.railway === 'level_crossing' || e.tags.railway === 'crossing').map((e) => geo.pos(e.id));
  const tracks = [...index.values()].filter((w) => w.type === 'way' && w.tags?.railway === 'subway' && w.nodes.some((n) => holmenkoll(geo.pos(n) ?? [0, 0]))).map((w) => w.nodes.map((n) => geo.pos(n)));
  let longer = 0;
  for (const way of index.values()) {
    if (way.type !== 'way' || (way.tags?.railway !== 'platform' && !(way.tags?.railway === 'disused' && way.tags.public_transport === 'platform'))) continue; // the closed one at Gulleråsen too (metroStops in metro.mjs)
    const ids = [...new Set(way.nodes)], at = ids.map((n) => geo.pos(n));
    if (at.length < 3 || at.some((q) => !q)) continue;
    const mid = at.reduce((a, q) => [a[0] + q[0] / at.length, a[1] + q[1] / at.length], [0, 0]);
    if (!holmenkoll(mid)) continue;
    let u, near = 15; // along the nearest track
    for (const t of tracks) for (let i = 1; i < t.length; i++) {
      const [a, b] = [t[i - 1], t[i]], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((mid[0] - a[0]) * dx + (mid[1] - a[1]) * dz) / l2)), d = Math.hypot(a[0] + dx * k - mid[0], a[1] + dz * k - mid[1]);
      if (d < near) { near = d; const l = Math.sqrt(l2); u = [dx / l, dz / l]; }
    }
    if (!u) continue;
    const along = at.map((q) => (q[0] - mid[0]) * u[0] + (q[1] - mid[1]) * u[1]), lo = Math.min(...along), hi = Math.max(...along), by = THREE - (hi - lo);
    if (by <= 0) continue;
    const on = (q) => ({ s: (q[0] - mid[0]) * u[0] + (q[1] - mid[1]) * u[1], o: Math.abs((q[0] - mid[0]) * u[1] - (q[1] - mid[1]) * u[0]) });
    const stop = stops.map(on).filter((q) => q.o < 12 && q.s > lo - 10 && q.s < hi + 10).sort((a, b) => Math.abs(a.s) - Math.abs(b.s))[0];
    const blocked = (sign) => crossings.map(on).some((q) => q.o < 12 && (sign > 0 ? q.s > hi - 2 && q.s < hi + by + 4 : q.s < lo + 2 && q.s > lo - by - 4));
    let sign = stop ? (Math.abs(stop.s - lo) < Math.abs(stop.s - hi) ? 1 : -1) : 0;
    if (sign && blocked(sign)) sign = blocked(-sign) ? 0 : -sign;
    if (sign) stretch(way, ids, at, u, sign, by);
    else { stretch(way, ids, at, u, 1, by / 2); stretch(way, ids, at.map((q, i) => (Math.abs(along[i] - hi) <= 3 ? [q[0] + u[0] * by / 2, q[1] + u[1] * by / 2] : q)), u, -1, by / 2); }
    longer++;
  }
  return longer;
}

/** The open ways of those lines as OSM has them, crossovers between them too: [{ id, tunnel, bridge, line, nodes, name }], `line` its x, z pairs. */
export function lines14Ways(index, geo) {
  const all = [...index.values()].filter((w) => w.type === 'way' && w.tags?.railway === 'subway' && !/^(yard|siding)$/.test(w.tags.service ?? ''));
  const of = (w) => LINES14.find((l) => (w.tags.name ?? '') === l.name && geo.line(w).some(l.where));
  const ours = all.filter(of), ends = new Set(ours.flatMap((w) => [w.nodes[0], w.nodes.at(-1)]));
  const between = all.filter((w) => !w.tags.name && /^(crossover|connector)$/.test(w.tags.service ?? '') && ends.has(w.nodes[0]) && ends.has(w.nodes.at(-1)) && LINES14.some((l) => geo.line(w).every(l.where)));
  // A way that runs out of a line's part keeps only what is in it.
  return [...ours, ...between].map((w) => {
    const l = of(w), keep = w.nodes.map((n) => !l || l.where(geo.pos(n)));
    return { id: w.id, name: w.tags.name ?? '', tunnel: w.tags.tunnel === 'yes' || w.tags.covered === 'yes', bridge: !!w.tags.bridge && w.tags.bridge !== 'no', line: geo.line(w).filter((_, i) => keep[i]), nodes: w.nodes.filter((_, i) => keep[i]) };
  }).filter((w) => w.line.length > 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { loadOsm, geometry } = await import('./osm.mjs'), { sample, dense } = await import('./heights1m.mjs');
  const osm = await loadOsm(), geo = geometry(osm.index), ways = lines14Ways(osm.index, geo).filter((w) => !w.tunnel && !w.bridge);
  const tracks = ways.map((w) => ({ id: w.id, line: dense(w.line, 2) }));
  // The land every 10 m within REACH of the open track.
  const mid = tracks.flatMap((t) => t.line.filter((_, k) => k % 5 === 0)), cells = new Map(), key = (x, z) => `${Math.floor(x / 50)},${Math.floor(z / 50)}`;
  for (const p of mid) { const k = key(p[0], p[1]); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(p); }
  const near = (x, z) => { for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) for (const p of cells.get(key(x + a * 50, z + b * 50)) ?? []) if (Math.hypot(p[0] - x, p[1] - z) < REACH) return true; return false; };
  const xs = mid.map((p) => p[0]), zs = mid.map((p) => p[1]), land = [];
  for (let z = Math.floor((Math.min(...zs) - REACH) / 10) * 10; z <= Math.max(...zs) + REACH; z += 10) for (let x = Math.floor((Math.min(...xs) - REACH) / 10) * 10; x <= Math.max(...xs) + REACH; x += 10) if (near(x, z)) land.push([x, z]);
  // What was fetched before is not asked for again.
  const old = existsSync(RAW) ? JSON.parse(readFileSync(RAW, 'utf8')) : { tracks: [], land: [] }, id = (x, z) => `${x.toFixed(2)},${z.toFixed(2)}`, had = new Map([...old.tracks.flatMap((t) => t.line.map(([x, z, , h]) => [id(x, z), h])), ...old.land.map(([x, z, h]) => [id(x, z), h])]);
  const every = [...tracks.flatMap((t) => t.line.map(([x, z]) => [x, z])), ...land], all = every.filter(([x, z]) => !had.has(id(x, z))), PART = `${RAW}.part`, got = existsSync(PART) ? JSON.parse(readFileSync(PART, 'utf8')) : [];
  console.log(`${every.length - land.length} points on ${tracks.length} ways, ${land.length} on the land, ${all.length} of them new`);
  // In parts of 2000, kept as they come, so that a lost connection does not lose the rest.
  for (let k = got.length; k < all.length; k += 2000) {
    for (let t = 0; ; t++) { try { got.push(...(await sample('dtm1', all.slice(k, k + 2000)))); break; } catch (e) { if (t === 5) throw e; console.log(`retrying at ${k}: ${e.message}`); await new Promise((r) => setTimeout(r, 5000)); } }
    writeFileSync(PART, JSON.stringify(got)); console.log(`${got.length} of ${all.length}`);
  }
  if (got.some((v) => typeof v !== 'number')) throw new Error(`${got.filter((v) => typeof v !== 'number').length} heights missing`);
  const r2 = (v) => Math.round(v * 100) / 100;
  all.forEach(([x, z], k) => had.set(id(x, z), got[k]));
  let at = 0; const height = () => { const [x, z] = every[at++]; return r2(had.get(id(x, z))); };
  const out = {
    source: 'Kartverket hoydedata.no dtm1 (CC BY 4.0), December 2026',
    tracks: tracks.map((t) => ({ id: t.id, line: t.line.map(([x, z, s]) => [r2(x), r2(z), s, height()]) })),
    land: land.map(([x, z]) => [x, z, height()]),
  };
  writeFileSync(RAW, JSON.stringify(out)); if (existsSync(PART)) unlinkSync(PART);
  console.log(`written to ${RAW}, ${(JSON.stringify(out).length / 1e6).toFixed(2)} MB`);
}

const raw = ground('lines14-dtm1.json');

/** The steepest the rails may be: Holmenkollbanen climbs at up to some 5 to 6 % (no.wikipedia, "Holmenkollbanen"). */
export const GRADE14 = 0.06;
/** Metres over which humps are taken out (a road over the track, which Kartverket fills in under it from its ends) and dips (the ground falling away under a bridge's end), and then the running mean. */
const OPEN = 24, MEAN = 6;
/** Where the floor leaps more than this a metre towards a tunnel's mouth it is the ground over the tunnel, not the floor of the cutting. */
const LEAP = 0.12;
/** A platform whose floor slopes less than this along it, and lies within 0.8 m of level, lies level; the rest keep the real slope. */
const LEVEL = 0.015;
/** Within this of where a road crosses over the track Kartverket's floor may be the road's deck (6 m up at Manglerud). */
const DECK = 20;
/** Where a path passes under the track on Sognsvannsbanen dtm1 has a slope down to the path all along the bank before it (4 m under the rails): x, z and how far. */
const GONE = [[831, -4561, 27]];
/** Within so many metres of a bridge's end the floor may fall away with the bank, or climb on an abutment: what is steeper than FALL there, and what lies beyond it, is left out. */
const ENDS = 45, FALL = 0.075;

/**
 * Kartverket's floor along each of those tracks, every 2 m: humps narrower than OPEN taken out, then a running mean, level at
 * the platforms (`platforms`: lines of x, z pairs) where the real floor nearly is, no steeper than GRADE14, and where it climbs to a tunnel's
 * mouth faster than LEAP, or falls away by a bridge, left out (the solver takes it on). `tunnelEnds` and `bridgeEnds` are x, z pairs. Each:
 * [x, z, height].
 */
export function floor14(tunnelEnds = [], platforms = [], bridgeEnds = []) {
  if (!raw) return [];
  const seg = (p, a, b) => { const ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ux + (p[1] - a[1]) * uz) / (ux * ux + uz * uz || 1))); return Math.hypot(a[0] + ux * t - p[0], a[1] + uz * t - p[1]); };
  const by = (p, l) => l.some((q, i) => i && seg(p, l[i - 1], q) < 4.5);
  return raw.tracks.flatMap(({ line }) => {
    const n = line.length, y = line.map((p) => p[3]);
    // Under the roads over the track (GRADES.roads in tools/metro.mjs) the floor runs straight on from either side where it climbs to a deck.
    const decks = GRADES.roads.map((r) => r.at), under = line.map((p) => decks.some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < DECK));
    for (let k = 0; k < n; k++) {
      if (!under[k]) continue;
      let b = k; while (b < n - 1 && under[b + 1]) b++;
      let a0 = k - 1, b0 = b + 1; const deck = Math.max(...y.slice(k, b + 1));
      // Past the foot of the road's own bank, if that reaches further.
      if (deck - Math.min(y[Math.max(0, a0)], y[Math.min(n - 1, b0)]) > 1.5) {
        for (let j = 0; j < 10 && a0 > 1 && y[a0] - y[a0 - 1] > LEAP * (line[a0][2] - line[a0 - 1][2]); j++) a0--;
        for (let j = 0; j < 10 && b0 < n - 2 && b0 > 0 && y[b0] - y[b0 + 1] > LEAP * (line[b0 + 1][2] - line[b0][2]); j++) b0++;
        k = a0 + 1; b = b0 - 1;
      }
      if (a0 >= 0 && b0 < n && deck - Math.max(y[a0], y[b0]) > 1.5)
        for (let j = k; j <= b; j++) y[j] = y[a0] + ((y[b0] - y[a0]) * (line[j][2] - line[a0][2])) / (line[b0][2] - line[a0][2]);
      k = b;
    }
    for (const [x, z, r] of GONE) {
      const a = line.findIndex((p) => Math.hypot(p[0] - x, p[1] - z) < r), b = line.findLastIndex((p) => Math.hypot(p[0] - x, p[1] - z) < r);
      if (a > 0 && b < n - 1) for (let j = a; j <= b; j++) y[j] = y[a - 1] + ((y[b + 1] - y[a - 1]) * (line[j][2] - line[a - 1][2])) / (line[b + 1][2] - line[a - 1][2]);
    }
    const run = (f, v, w) => Float64Array.from(v, (_, k) => { let m = f === 'min' ? Infinity : -Infinity; for (let j = Math.max(0, k - w); j <= Math.min(n - 1, k + w); j++) m = Math[f](m, v[j]); return m; });
    const w = Math.round(OPEN / 4), opened = run('min', run('max', run('max', run('min', y, w), w), w), w); // humps out, then dips (a road or a brook under the track by a bridge's end)
    const m = Math.round(MEAN / 2), h = Array.from(opened, (_, k) => { let s = 0, c = 0; for (let j = Math.max(0, k - m); j <= Math.min(n - 1, k + m); j++) { s += opened[j]; c++; } return s / c; });
    let from = 0, to = n - 1;
    const mouth = (p) => tunnelEnds.some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 2);
    if (mouth(line[0])) while (from < n - 2 && y[from] - y[from + 1] > LEAP * (line[from + 1][2] - line[from][2])) from++;
    if (mouth(line.at(-1))) while (to > 1 && y[to] - y[to - 1] > LEAP * (line[to][2] - line[to - 1][2])) to--;
    const bridge = (p) => bridgeEnds.some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 2), steep = (a, b) => Math.abs(y[a] - y[b]) > FALL * Math.abs(line[a][2] - line[b][2]);
    if (bridge(line[0])) for (let k = Math.min(n - 5, 22); k > from; k--) if (steep(k, k + 2) || steep(k - 1, k + 1)) { if (line[k][2] - line[0][2] < ENDS) from = k + 2; break; }
    if (bridge(line.at(-1))) for (let k = Math.max(4, n - 23); k < to; k++) if (steep(k, k - 2) || steep(k + 1, k - 1)) { if (line.at(-1)[2] - line[k][2] < ENDS) to = k - 2; break; }
    // Platforms: a straight line fitted to the floor along each, and where that is nearly level, level, faded out either side over 20 m.
    for (const l of platforms) {
      const at = []; for (let k = from; k <= to; k++) if (by(line[k], l)) at.push(k);
      if (at.length < 10 || line[at.at(-1)][2] - line[at[0]][2] < 0.4 * l.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - l[i][0], q[1] - l[i][1]), 0)) continue; // most of it lies elsewhere (Ullevål stadion)
      const s = at.map((k) => line[k][2]), v = at.map((k) => h[k]), c = at.length, ms = s.reduce((a, b) => a + b, 0) / c, mv = v.reduce((a, b) => a + b, 0) / c;
      const slope = s.reduce((a, q, i) => a + (q - ms) * (v[i] - mv), 0) / (s.reduce((a, q) => a + (q - ms) ** 2, 0) || 1);
      if (Math.abs(slope) >= LEVEL || v.some((q) => Math.abs(q - mv) > 0.8)) continue;
      const [a, b] = [at[0], at.at(-1)], da = mv - h[a], db = mv - h[b];
      for (let k = a; k <= b; k++) h[k] = mv;
      for (let k = a - 1; k >= from && line[a][2] - line[k][2] < 20; k--) h[k] += da * (1 - (line[a][2] - line[k][2]) / 20);
      for (let k = b + 1; k <= to && line[k][2] - line[b][2] < 20; k++) h[k] += db * (1 - (line[k][2] - line[b][2]) / 20);
    }
    for (let round = 0, steep = true; steep && round < 4000; round++) {
      steep = false;
      for (let k = from + 1; k <= to; k++) {
        const most = GRADE14 * (line[k][2] - line[k - 1][2]), d = h[k] - h[k - 1], over = Math.abs(d) - most;
        if (over > 1e-4) { steep = true; h[k] -= (Math.sign(d) * over) / 2; h[k - 1] += (Math.sign(d) * over) / 2; }
      }
    }
    return line.slice(from, to + 1).map((p, k) => [p[0], p[1], Math.round(h[from + k] * 100) / 100]);
  });
}

/** The rails' heights there, as pins for the solver of tools/track.mjs, which hold no tunnel that passes under them: [x, z, height, 'open']. */
export const rails14 = (tunnelEnds, platforms, bridgeEnds) => floor14(tunnelEnds, platforms, bridgeEnds).map(([x, z, y]) => [x, z, y, 'open']);
/** Kartverket's floor as it was fetched, every 2 m along each open track: [x, z, height], for the tests. */
export const raw14 = () => raw;

/** Metres from the rails where the banks and cuttings begin, and over how many more they reach Kartverket's land. */
const BANK = [3, 6];
/**
 * Heights with the land beside the open track as Kartverket has it, every 10 m, out to REACH from it, going over into the map's over the
 * last 50 m. Where another survey has the land already, that one counts.
 */
export function land14(heights, ways = []) {
  if (!raw?.land.length) return heights;
  const grid = new Map(raw.land.map(([x, z, h]) => [`${x},${z}`, h]));
  // Under the lines' bridges dtm1 has the bank carried on over the road below (Viggo Hansteens vei at Vinderen, 4 m over the street): there
  // the land is the lowest of Kartverket's points round about that are clear of the bridge, as the way under it goes on.
  const dense = (l) => l.flatMap((p, i) => { if (!i) return [p]; const q = l[i - 1], n = Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 2); return Array.from({ length: n }, (_, k) => [q[0] + ((p[0] - q[0]) * (k + 1)) / n, q[1] + ((p[1] - q[1]) * (k + 1)) / n]); });
  const decks = ways.filter((w) => w.bridge).flatMap((w) => dense(w.line)), banks = ways.filter((w) => !w.bridge && !w.tunnel).flatMap((w) => dense(w.line));
  const reach = (l, x, z, r) => l.some((p) => Math.abs(p[0] - x) < r && Math.abs(p[1] - z) < r && Math.hypot(p[0] - x, p[1] - z) < r);
  const under = [...grid.keys()].filter((k) => { const [x, z] = k.split(',').map(Number); return reach(decks, x, z, 6) && !reach(banks, x, z, 4); });
  const flagged = new Set(under);
  for (const k of under) {
    const [x, z] = k.split(',').map(Number); let low = Infinity;
    for (let a = -20; a <= 20; a += 10) for (let b = -20; b <= 20; b += 10) { const o = `${x + a},${z + b}`, h = grid.get(o); if (h !== undefined && !flagged.has(o) && Math.hypot(a, b) <= 20) low = Math.min(low, h); }
    if (low < grid.get(k)) grid.set(k, low);
  }
  const cells = new Map(), key = (x, z) => `${Math.floor(x / 20)},${Math.floor(z / 20)}`;
  for (const { line } of raw.tracks) for (const p of line) { const k = key(p[0], p[1]); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(p); }
  const off = (x, z) => { let d = Infinity; for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) for (const p of cells.get(key(x + a * 20, z + b * 20)) ?? []) d = Math.min(d, Math.hypot(p[0] - x, p[1] - z)); return d; };
  // How far each point of the land lies from the track, once: the map asks for heights many times over.
  const far = new Map(raw.land.map(([x, z]) => [`${x},${z}`, off(x, z)]));
  const fine = (x, z) => {
    const gx = Math.floor(x / 10) * 10, gz = Math.floor(z / 10) * 10, corners = [[0, 0], [10, 0], [0, 10], [10, 10]].map(([a, b]) => `${gx + a},${gz + b}`), q = corners.map((k) => grid.get(k));
    if (q.includes(undefined)) return undefined;
    const u = (x - gx) / 10, v = (z - gz) / 10, d = corners.map((k) => far.get(k)), w = Math.min(1, (REACH - 10 - ((d[0] * (1 - u) + d[1] * u) * (1 - v) + (d[2] * (1 - u) + d[3] * u) * v)) / 50);
    return w > 0 ? { h: (q[0] * (1 - u) + q[1] * u) * (1 - v) + (q[2] * (1 - u) + q[3] * u) * v, w, rail: [BANK[0], BANK[0] + BANK[1]], own: true } : undefined;
  };
  const near = (x, z) => { const n = heights.near?.(x, z); if (n && n.w > 0) return n; return fine(x, z) ?? n; };
  return { ...heights, near, at(x, z) { const h = heights.at(x, z), n = near(x, z); return n?.own ? h + (n.h - h) * n.w : h; } };
}
