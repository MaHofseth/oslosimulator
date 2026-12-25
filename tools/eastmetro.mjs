// Lines 2 and 3 east of Tøyen on Kartverket's ground (docs/metro-plan.md): the common track by Ensjø and Helsfyr to Brynseng, Furusetbanen to
// Ellingsrudåsen and Østensjøbanen to Mortensrud. The map knows the land there only every 50 m: in the open the rails lie on Kartverket's
// model of the bare ground (dtm1) along each track, which has the floor of the real cuttings and the tops of the real banks, and the land
// beside them is Kartverket's every 10 m. It is asked once, every 2 m along each track in the open and every 10 m within REACH of them, into
// data/raw/eastmetro-dtm1.json. Heights: Kartverket, hoydedata.no (CC BY 4.0). Fetch from the root: node tools/eastmetro.mjs
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ground } from './kept.mjs';

const RAW = 'data/raw/eastmetro-dtm1.json';
/** Metres to each side of the open track where the land is asked for, every 10 m. */
const REACH = 120;
/** The lines' tracks in the east, by OSM's names; their crossovers come with them. Lambertseterbanen only through Brynseng (L14 lays it on). */
const NAMES = /^(Fellesstrekningen i øst|Østensjøbanen|Furusetbanen|Lambertseterbanen|Overkjøringsspor Ellingsrudåsen)$/;
/** Past Tøyen's tunnel, and Lambertseterbanen no further than the bridge east of Brynseng. */
const EAST = ([x, z]) => x > 3150 && z > -2700;
const BRYNSENG = ([x, z]) => x < 4960 && z < 1215;

/**
 * Where the real track runs under a lid with the street or a house on it: under Mortensrudveien north of Mortensrud's platforms, under Olaf
 * Helsets vei and the station's kiosk at Skullerud, and under Trosterud senter (src/world/metro/lids.ts). OSM has them as scraps of tunnel,
 * layer -1 or covered track, and by the mouth at Økern, where the way off the main road runs right over it (the last four); they are tunnels however shallow the land over them is, with the roof of their tube just under it (shallow in
 * src/world/tracks.ts), not track in the open that the street would cross on the level.
 */
const LIDDED = new Set([24222657, 174343292, 174343293, 195996161, 447858814, 447858815, 1062074332, 1062074333, 145715078, 196113218, 206316976, 239084088, 407007998, 407007999]);
/** Whether a way, or a piece of one (`id/n`), is one of those. */
export const lidded = (id) => LIDDED.has(Number(String(id).split(/[/.]/)[0]));
/** Those by the mouth at Økern, a tram's length each, lie at the height of the open track before them, and the long tunnels begin where they end: `f` with them as track in the open. */
const OKERN = new Set([206316976, 239084088, 407007998, 407007999]);
export function asOpen(metro, f) {
  const lids = metro.filter((e) => e.tunnel && e.segs.every((g) => OKERN.has(Number(String(g.way.id).split(/[/.]/)[0]))));
  for (const e of lids) e.tunnel = false;
  try { return f(); } finally { for (const e of lids) e.tunnel = true; }
}
/** For the metro's ways: those under a lid made tunnels. */
export const underLid = (w) => (lidded(w.id) ? { ...w, tags: { ...w.tags, tunnel: 'yes' } } : w);

/** The subway ways of the east as OSM has them: [{ id, tunnel, bridge, line }], `line` its x, z pairs. */
export function eastWays(index, geo) {
  const all = [...index.values()].filter((w) => w.type === 'way' && w.tags?.railway === 'subway' && !/^(yard|siding)$/.test(w.tags.service ?? ''));
  const named = all.filter((w) => NAMES.test(w.tags.name ?? '') && geo.line(w).every(EAST) && (w.tags.name !== 'Lambertseterbanen' || geo.line(w).every(BRYNSENG)));
  const ends = new Set(named.flatMap((w) => [w.nodes[0], w.nodes.at(-1)]));
  const between = all.filter((w) => !w.tags.name && /^(crossover|connector)$/.test(w.tags.service ?? '') && ends.has(w.nodes[0]) && ends.has(w.nodes.at(-1)));
  return [...named, ...between].map((w) => ({ id: w.id, tunnel: !!w.tags.tunnel && w.tags.tunnel !== 'no', under: Number(w.tags.layer) < 0 || w.tags.covered === 'yes', bridge: !!w.tags.bridge && w.tags.bridge !== 'no', line: geo.line(w), nodes: w.nodes }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { loadOsm, geometry } = await import('./osm.mjs'), { sample, dense } = await import('./heights1m.mjs');
  const osm = await loadOsm(), geo = geometry(osm.index), ways = eastWays(osm.index, geo).filter((w) => !w.tunnel && !w.bridge);
  const tracks = ways.map((w) => ({ id: w.id, line: dense(w.line, 2) }));
  // The land every 10 m within REACH of the open track.
  const mid = tracks.flatMap((t) => t.line.filter((_, k) => k % 5 === 0)), cells = new Map(), key = (x, z) => `${Math.floor(x / 50)},${Math.floor(z / 50)}`;
  for (const p of mid) { const k = key(p[0], p[1]); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(p); }
  const near = (x, z) => { for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) for (const p of cells.get(key(x + a * 50, z + b * 50)) ?? []) if (Math.hypot(p[0] - x, p[1] - z) < REACH) return true; return false; };
  const xs = mid.map((p) => p[0]), zs = mid.map((p) => p[1]), land = [];
  for (let z = Math.floor((Math.min(...zs) - REACH) / 10) * 10; z <= Math.max(...zs) + REACH; z += 10) for (let x = Math.floor((Math.min(...xs) - REACH) / 10) * 10; x <= Math.max(...xs) + REACH; x += 10) if (near(x, z)) land.push([x, z]);
  const all = [...tracks.flatMap((t) => t.line.map(([x, z]) => [x, z])), ...land], PART = `${RAW}.part`, got = existsSync(PART) ? JSON.parse(readFileSync(PART, 'utf8')) : [];
  console.log(`${all.length - land.length} points on ${tracks.length} ways, ${land.length} on the land`);
  // In parts of 2000, kept as they come, so that a lost connection does not lose the rest.
  for (let k = got.length; k < all.length; k += 2000) {
    for (let t = 0; ; t++) { try { got.push(...(await sample('dtm1', all.slice(k, k + 2000)))); break; } catch (e) { if (t === 5) throw e; console.log(`retrying at ${k}: ${e.message}`); await new Promise((r) => setTimeout(r, 5000)); } }
    writeFileSync(PART, JSON.stringify(got)); console.log(`${got.length} of ${all.length}`);
  }
  if (got.some((v) => typeof v !== 'number')) throw new Error(`${got.filter((v) => typeof v !== 'number').length} heights missing`);
  const r2 = (v) => Math.round(v * 100) / 100;
  let at = 0;
  const out = {
    source: 'Kartverket hoydedata.no dtm1 (CC BY 4.0), December 2026',
    tracks: tracks.map((t) => ({ id: t.id, line: t.line.map(([x, z, s]) => [r2(x), r2(z), s, r2(got[at++])]) })),
    land: land.map(([x, z]) => [x, z, r2(got[at++])]),
  };
  writeFileSync(RAW, JSON.stringify(out)); unlinkSync(PART);
  console.log(`written to ${RAW}, ${(JSON.stringify(out).length / 1e6).toFixed(2)} MB`);
}

const raw = ground('eastmetro-dtm1.json');

/** The steepest the rails may be (Ruter's lines climb up to some 5 %). */
export const EAST_GRADE = 0.055;
/** The steepest the rails east of Tøyen climb anywhere, by the flying junctions: under Ruter's 7 % by what rounding to the centimetre adds over 2 m. */
const STEEPEST = 0.064;
/** Metres either way of a sample over which humps are taken out (a road's deck over the track, which Kartverket fills in under it from its ends), and then the running mean. */
const OPEN = 14, MEAN = 4;
/** Where the floor leaps more than this a metre towards a tunnel's mouth it is the ground over the tunnel, not the floor of the cutting. */
const LEAP = 0.12;
/** Where it falls more than this a metre towards a bridge's end, steeper than any track, it is the bank falling away under the deck. */
const FALL = 0.06;
/** The same over 4 m, and within how many metres of the bridge's end it is looked for. */
const SHEER = 0.075, ENDS = 44;

/**
 * Kartverket's floor along each open track of the east (`ways`, as eastWays gives them), every 2 m: humps narrower than 2·OPEN taken out,
 * then a running mean, no steeper than EAST_GRADE; where it climbs to a tunnel's mouth faster than LEAP, or falls away under a bridge's
 * deck faster than FALL, left out. Not where something stands over the track (a lid, as at Olaf Helsets vei and Trosterud senter: OSM's
 * layer under 0, or covered), nor on crossovers and other short pieces: those lie straight between their ends. Each: [x, z, height].
 */
export function eastFloor(ways = []) {
  if (!raw) return [];
  const tunnelEnds = ways.filter((w) => w.tunnel).flatMap((w) => [w.line[0], w.line.at(-1)]), skip = new Set(ways.filter((w) => w.under).map((w) => w.id));
  const bridgeEnds = ways.filter((w) => w.bridge).flatMap((w) => [w.line[0], w.line.at(-1)]);
  return raw.tracks.flatMap(({ id, line: all }) => {
    if (skip.has(id) || all.at(-1)[2] < 30) return [];
    // By a bridge's end, where the land falls away under the deck, from the end inwards as long as it falls: the floor ends at the abutment.
    let lo = 0, hi = all.length - 1;
    const atBridge = (p) => bridgeEnds.some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 2);
    if (atBridge(all[0])) while (lo < hi - 2 && all[lo + 1][3] - all[lo][3] > FALL * (all[lo + 1][2] - all[lo][2])) lo++;
    if (atBridge(all[hi])) while (hi > lo + 2 && all[hi - 1][3] - all[hi][3] > FALL * (all[hi][2] - all[hi - 1][2])) hi--;
    // At the foot of such a bank it may lie flat again before the end (3 m under the rails by the viaduct at 7515, -915): then from where it begins to fall.
    const down = (a, b) => all[a][3] - all[b][3] > SHEER * Math.abs(all[a][2] - all[b][2]), low = (a, b) => all[a][3] - all[b][3] > 1;
    if (atBridge(all[0])) for (let k = Math.min(hi - 4, ENDS / 2); k > lo + 1; k--) if (down(k, k - 2) && low(k, lo)) { lo = k; break; }
    if (atBridge(all.at(-1))) for (let k = Math.max(lo + 4, all.length - 1 - ENDS / 2); k < hi - 1; k++) if (down(k, k + 2) && low(k, hi)) { hi = k; break; }
    const line = all.slice(lo, hi + 1), n = line.length, y = line.map((p) => p[3]);
    // The humps taken out with the line carried on past a bridge's end as it goes there, so that a slope up to the abutment is not cut flat.
    const w = Math.round(OPEN / 2), A = atBridge(all[0]) ? Math.min(w, n - 1) : 0, B = atBridge(all.at(-1)) ? Math.min(w, n - 1) : 0;
    const pad = [...Array.from({ length: A }, (_, j) => 2 * y[0] - y[A - j]), ...y, ...Array.from({ length: B }, (_, j) => 2 * y[n - 1] - y[n - 2 - j])];
    const run = (f, v, r) => Float64Array.from(v, (_, k) => { let m = f === 'min' ? Infinity : -Infinity; for (let j = Math.max(0, k - r); j <= Math.min(v.length - 1, k + r); j++) m = Math[f](m, v[j]); return m; });
    const opened = run('max', run('min', pad, w), w).slice(A, A + n);
    const m = Math.round(MEAN / 2), mean = Float64Array.from(opened, (_, k) => { let s = 0, c = 0; for (let j = Math.max(0, k - m); j <= Math.min(n - 1, k + m); j++) { s += opened[j]; c++; } return s / c; });
    // By a tunnel's mouth, from the end inwards as long as it leaps.
    let from = 0, to = n - 1;
    const by = (p) => tunnelEnds.some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 2);
    if (by(line[0])) while (from < n - 2 && y[from] - y[from + 1] > LEAP * (line[from + 1][2] - line[from][2])) from++;
    if (by(line.at(-1))) while (to > 1 && y[to] - y[to - 1] > LEAP * (line[to][2] - line[to - 1][2])) to--;
    const h = [...mean];
    for (let round = 0, steep = true; steep && round < 4000; round++) {
      steep = false;
      for (let k = from + 1; k <= to; k++) {
        const most = EAST_GRADE * (line[k][2] - line[k - 1][2]), d = h[k] - h[k - 1], over = Math.abs(d) - most;
        if (over > 1e-4) { steep = true; h[k] -= (Math.sign(d) * over) / 2; h[k - 1] += (Math.sign(d) * over) / 2; }
      }
    }
    return line.slice(from, to + 1).map((p, k) => [p[0], p[1], Math.round(h[from + k] * 100) / 100]);
  });
}

/** The rails' heights in the open east, as pins for the solver of tools/track.mjs: [x, z, height, true]. */
export const eastRails = (ways) => eastFloor(ways).map(([x, z, y]) => [x, z, y, true]);

/** Metres from the rails where the banks and cuttings begin, and over how many more they reach Kartverket's land. */
const BANK = [3, 6];
/**
 * Heights with the land beside the open track as Kartverket has it, every 10 m, out to REACH from it, going over into the map's over the
 * last 50 m. Where another survey has the land already, that one counts.
 */
/** Where the rails in the open came to lie off Kartverket's floor (over the tunnels at Brynseng and Hellerud, by the bridges' ends): x, z and how far, by 10 m cells, set by eastLevels for the land to follow. */
const offFloor = new Map(), cell10 = (x, z) => `${Math.floor(x / 10)},${Math.floor(z / 10)}`;
/** How far the land is raised at a place: as the nearest such sample within 6 m, fading out by 16 m. */
const lift = (x, z) => {
  let best;
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const p of offFloor.get(cell10(x + a * 10, z + b * 10)) ?? []) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < (best?.d ?? 16)) best = { d, dy: p[2] }; }
  return best ? best.dy * Math.min(1, Math.max(0, (16 - best.d) / 10)) : 0;
};

export function eastland(heights) {
  if (!raw?.land.length) return heights;
  const grid = new Map(raw.land.map(([x, z, h]) => [`${x},${z}`, h]));
  const cells = new Map(), key = (x, z) => `${Math.floor(x / 20)},${Math.floor(z / 20)}`;
  for (const { line } of raw.tracks) for (const p of line) { const k = key(p[0], p[1]); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(p); }
  const off = (x, z) => { let d = Infinity; for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) for (const p of cells.get(key(x + a * 20, z + b * 20)) ?? []) d = Math.min(d, Math.hypot(p[0] - x, p[1] - z)); return d; };
  const fine = (x, z) => {
    const gx = Math.floor(x / 10) * 10, gz = Math.floor(z / 10) * 10, q = [[0, 0], [10, 0], [0, 10], [10, 10]].map(([a, b]) => grid.get(`${gx + a},${gz + b}`));
    if (q.includes(undefined)) return undefined;
    const w = Math.min(1, (REACH - 10 - off(x, z)) / 50), u = (x - gx) / 10, v = (z - gz) / 10;
    return w > 0 ? { h: (q[0] * (1 - u) + q[1] * u) * (1 - v) + (q[2] * (1 - u) + q[3] * u) * v + lift(x, z), w, rail: BANK.map((b, i) => (i ? BANK[0] + b : b)), own: true } : undefined;
  };
  const near = (x, z) => { const n = heights.near?.(x, z); if (n && n.w > 0) return n; return fine(x, z) ?? n; };
  return { ...heights, near, at(x, z) { const h = heights.at(x, z), n = near(x, z); return n?.own ? h + (n.h - h) * n.w : h; } };
}

/** Where the tunnels of the east are handled here: all their track east of Tøyen's (the tunnel on from Tøyen is the solver's), not Grorudbanen's by Hasle. */
export const EASTBOX = (x, z) => x > 3150 && (z > -300 || (x > 6300 && z > -2700));
/** The steepest a tunnel of the east climbs, unless its mouths lie further apart in height than that allows; and the most it may then. */
const TUNNEL_GRADE = [0.05, 0.07];
/** Ground over the rails a tunnel keeps where it can (the lid of the tube is 7.7 m over its rails, LID in src/world/tracks.ts), reached so many metres past a mouth at so much a metre. */
const COVER = 8.5, MOUTH = [15, 0.5];
/** Rails of track in the open that a tunnel passes under lie at least so far over its own: its tube's lid under their bed. */
const BENEATH = 8.4;

/** A binary heap of [key, value], smallest key first. */
function heap() {
  const a = [];
  const up = (i) => { while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } };
  const down = (i) => { for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } };
  return { push(k, v) { a.push([k, v]); up(a.length - 1); }, pop() { const t = a[0], last = a.pop(); if (a.length) { a[0] = last; down(0); } return t; }, get size() { return a.length; } };
}

/**
 * The rails of the tunnels east of Tøyen, as pins for the solver: as high as the ground over them allows, COVER under it (and BENEATH under
 * the rails of track in the open they pass under), at no more than TUNNEL_GRADE from their mouths, which keep the heights of the track in
 * the open as solved, and level through the stations in them (`stations`: their stop positions, by name, x, z; `platforms` as lines).
 * `metro` are the metro's edges as solved once, `ground` the land. Returns { pins, notes }.
 */
export function eastTunnels(metro, ground, stations, platforms, east = metro.map((e) => e.xz.every(([x, z]) => EASTBOX(x, z)))) {
  const step = (e) => e.length / (e.xz.length - 1), notes = [], pins = [];
  const mine = metro.map((e, i) => e.tunnel && east[i]);
  // Vertices: the samples of these edges, the ends being their nodes.
  const id = new Map(), at = [], key = (i, k) => (k === 0 ? `n${metro[i].a}` : k === metro[i].xz.length - 1 ? `n${metro[i].b}` : `${i}:${k}`);
  const vertex = (i, k) => { const q = key(i, k); if (!id.has(q)) { id.set(q, at.length); at.push({ i, k, x: metro[i].xz[k][0], z: metro[i].xz[k][1], next: [] }); } return id.get(q); };
  metro.forEach((e, i) => { if (!mine[i]) return; for (let k = 1; k < e.xz.length; k++) { const u = vertex(i, k - 1), v = vertex(i, k); at[u].next.push([v, step(e)]); at[v].next.push([u, step(e)]); } });
  // Mouths: nodes where track in the open goes on, at its height there.
  const open = new Map();
  metro.forEach((e, i) => { if (e.tunnel) return; for (const [n, y] of [[e.a, e.y[0]], [e.b, e.y.at(-1)]]) if (id.has(`n${n}`)) open.set(id.get(`n${n}`), y); });
  // The rails of the track in the open, by 10 m cells, for what passes under it.
  const cells = new Map(), cell = (x, z) => `${Math.floor(x / 10)},${Math.floor(z / 10)}`;
  metro.forEach((e) => { if (!e.tunnel) e.xz.forEach(([x, z], k) => { const c = cell(x, z); if (!cells.has(c)) cells.set(c, []); cells.get(c).push([x, z, e.y[k]]); }); });
  const over = (x, z) => { let y = Infinity; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [p, q, h] of cells.get(cell(x + a * 10, z + b * 10)) ?? []) if (Math.hypot(p - x, q - z) < 4.5) y = Math.min(y, h); return y; };
  // Metres from the nearest mouth, through the tunnel.
  const far = new Float64Array(at.length).fill(Infinity), dist = (from, values, grade, sign) => {
    const out = new Float64Array(at.length).fill(sign * Infinity), h = heap();
    for (const [v, y] of from) if (sign * y < sign * out[v]) { out[v] = y; h.push(sign * y, v); }
    while (h.size) { const [k, v] = h.pop(); if (k !== sign * out[v]) continue; for (const [u, l] of at[v].next) { const y = out[v] + sign * grade * l; if (sign * y < sign * out[u]) { out[u] = y; h.push(sign * y, u); } } }
    return out;
  };
  { const d = dist([...open.keys()].map((v) => [v, 0]), null, 1, 1); d.forEach((v, k) => { far[k] = v; }); }
  // What each sample may be at most: under its ground, and under the track it passes beneath.
  const want = at.map((p, v) => { const c = Math.min(COVER, Math.max(0, (far[v] - MOUTH[0]) * MOUTH[1])); return Math.min(c ? ground(p.x, p.z) - c : Infinity, over(p.x, p.z) - BENEATH); });
  // The stations in them: samples by a platform, near one of the stops of `stations`, each station one level.
  const by = (p) => platforms.some((l) => l.slice(1).some((b, j) => { const a = l[j], ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p.x - a[0]) * ux + (p.z - a[1]) * uz) / (ux * ux + uz * uz || 1))); return Math.hypot(a[0] + ux * t - p.x, a[1] + uz * t - p.z) < 5; }));
  const groups = new Map(), level = new Map(), station = (p) => stations.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < 110);
  at.forEach((p, v) => { const s = station(p); if (s && by(p)) { if (!groups.has(s.name)) groups.set(s.name, []); groups.get(s.name).push(v); } });
  // A station whose platforms reach out of the tunnel (Ensjø) lies at the height of its track in the open.
  const outside = new Map();
  metro.forEach((e) => { if (e.tunnel || e.bridge) return; e.xz.forEach(([x, z], k) => { const s = station({ x, z }); if (s && groups.has(s.name) && by({ x, z })) { if (!outside.has(s.name)) outside.set(s.name, []); outside.get(s.name).push(e.y[k]); } }); });
  for (const [name, l] of outside) { l.sort((a, b) => a - b); level.set(name, l[Math.floor(l.length / 2)]); }
  // Each tunnel by itself, as gentle as its mouths and stations allow.
  const y = new Float64Array(at.length).fill(NaN), part = new Int32Array(at.length).fill(-1), steepest = [];
  let parts = 0;
  for (let v0 = 0; v0 < at.length; v0++) { if (part[v0] >= 0) continue; const q = [v0]; part[v0] = parts; while (q.length) for (const [u] of at[q.pop()].next) if (part[u] < 0) { part[u] = parts; q.push(u); } parts++; }
  for (let c = 0; c < parts; c++) {
    const own = (v) => part[v] === c, mouths = [...open].filter(([v]) => own(v)), wants = want.flatMap((w, v) => (own(v) && w < Infinity ? [[v, w]] : []));
    let grade = TUNNEL_GRADE[0], fixed = new Map(mouths), got, lo;
    for (let round = 0; round < 3; round++) {
      for (;;) {
        lo = dist([...mouths], null, grade, -1);
        const low = dist([...fixed], null, grade, -1), hi = dist([...fixed, ...wants.filter(([v]) => !fixed.has(v))], null, grade, 1);
        got = at.map((_, v) => (own(v) ? Math.max(low[v], hi[v]) : NaN));
        if (![...fixed].some(([v, h]) => Math.abs(got[v] - h) > 0.02) || grade >= TUNNEL_GRADE[1]) break;
        grade = Math.min(TUNNEL_GRADE[1], grade + 0.005);
      }
      fixed = new Map(mouths);
      // Each station level, at its lowest, but no lower than its mouths allow.
      for (const [name, vs] of groups) { const mineHere = vs.filter(own); if (!mineHere.length) continue; const h = level.get(name) ?? Math.max(Math.min(...mineHere.map((v) => got[v]).filter(Number.isFinite)), ...mineHere.map((v) => lo[v]).filter(Number.isFinite)); for (const v of mineHere) fixed.set(v, h); }
    }
    // Then rounded off where the gradient changes, the mouths and the stations held: a vertical curve some 20 m long.
    for (let pass = 0; pass < 40; pass++) {
      const was = [...got];
      for (let v = 0; v < at.length; v++) if (own(v) && !fixed.has(v) && Number.isFinite(was[v])) { const n = at[v].next.filter(([u]) => Number.isFinite(was[u])); if (n.length) got[v] = (was[v] + n.reduce((a, [u]) => a + was[u], 0) / n.length) / 2; }
    }
    got.forEach((h, v) => { if (own(v)) y[v] = h; });
    const p = at[part.indexOf(c)];
    steepest.push(`${Math.round(p.x)},${Math.round(p.z)} ${(grade * 100).toFixed(1)} %`);
  }
  at.forEach((p, v) => { if (Number.isFinite(y[v])) pins.push([p.x, p.z, Math.round(y[v] * 100) / 100, true]); });
  let shallow = 0;
  at.forEach((p, v) => { if (Number.isFinite(y[v]) && want[v] < Infinity && y[v] > want[v] + 0.5) shallow++; });
  notes.push(`metro: the tunnels east of Tøyen (${steepest.join(', ')}), level through ${[...groups.keys()].join(', ')}; ${shallow} of ${at.length} samples with less ground over them than they want`);
  return { pins, notes, value: (i, k) => { const v = id.get(key(i, k)); return v === undefined ? undefined : y[v]; }, mine };
}

/**
 * The heights of the metro east of Tøyen, made to the solved `metro` edges and their nodes (`nodeY`), as LEVELS in tools/metro.mjs does it:
 * the solver pulls tracks side by side to one height, and track that passes under other track (by Brynseng and Hellerud, where
 * Lambertseterbanen and Furusetbanen part on flying junctions) would come up to it. In the open each sample lies on Kartverket's floor
 * (eastFloor), a bridge straight between its ends, each node at the mean of the ends that meet there, and every edge goes over into it within
 * 12 m; the tunnels then as eastTunnels has them from those mouths. Track beyond, on to Tøyen, goes over into these heights within 60 m.
 * Returns notes.
 */
export function eastLevels(metro, nodeY, ground, stations, platforms, ways) {
  // Under a lid the track lies as it would in the open, straight between its ends: the land over it is the street's, not cover to be kept.
  const lids = metro.filter((e) => e.tunnel && e.segs.every((g) => lidded(g.way.id)));
  for (const e of lids) e.tunnel = false;
  try { return levels(metro, nodeY, ground, stations, platforms, ways); } finally { for (const e of lids) e.tunnel = true; }
}
function levels(metro, nodeY, ground, stations, platforms, ways) {
  if (!raw) return ['metro: no heights east of Tøyen yet (node tools/eastmetro.mjs)'];
  const step = (e) => e.length / (e.xz.length - 1), notes = [], was = metro.map((e) => [...e.y]);
  // Only the tracks of eastWays: Lambertseterbanen past Brynseng is laid with lines 1 and 4 (tools/lines14.mjs).
  const ids = new Set(ways.map((w) => String(w.id))), east = metro.map((e) => e.segs.every((g) => ids.has(String(g.way.id).split(/[/.]/)[0])) || e.xz.every(([x, z]) => EASTBOX(x, z) && !(x < 5300 && z > 1215))); // pieces are `id/n` or `id.n`
  const cells = new Map(), key = (x, z) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
  for (const p of eastFloor(ways)) { const k = key(p[0], p[1]); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(p); }
  const floor = (x, z) => { let best; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const p of cells.get(key(x + a * 4, z + b * 4)) ?? []) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < (best?.d ?? 1.6)) best = { d, h: p[2] }; } return best?.h; };
  const ends = new Map(), put = (n, y) => { if (!ends.has(n)) ends.set(n, []); ends.get(n).push(y); }, done = new Set();
  // The open track on the floor, between what was found where some is missing (crossovers between two tracks take the nearest).
  metro.forEach((e, i) => {
    if (!east[i] || e.tunnel || e.bridge) return;
    const got = e.xz.map(([x, z]) => floor(x, z)), known = got.flatMap((h, m) => (h === undefined ? [] : [m]));
    if (known.length < Math.min(3, e.xz.length)) return;
    e.y = got.map((h, m) => { if (h !== undefined) return h; const a = known.filter((k) => k < m).at(-1), b = known.find((k) => k > m); return a === undefined ? got[b] : b === undefined ? got[a] : got[a] + ((got[b] - got[a]) * (m - a)) / (b - a); });
    put(e.a, e.y[0]); put(e.b, e.y.at(-1)); done.add(i);
  });
  for (const [n, l] of ends) nodeY[n] = l.reduce((p, q) => p + q, 0) / l.length;
  // A node between bridges and short pieces with no floor (the points on the bridge at Hellerud): between the known ones round it,
  // by how far each is along the track, which is straight between two.
  {
    const open = metro.flatMap((e, i) => (east[i] && !e.tunnel && !done.has(i) ? [i] : []));
    // Where such a piece meets track that is not ours (Lambertseterbanen past the bridge south of Brynseng), the height solved there holds.
    for (const i of open) for (const n of [metro[i].a, metro[i].b]) if (!ends.has(n) && metro.some((f, j) => !east[j] && (f.a === n || f.b === n))) ends.set(n, [nodeY[n]]);
    const inner = new Set(open.flatMap((i) => [metro[i].a, metro[i].b]).filter((n) => !ends.has(n)));
    const guess = new Map();
    for (const n0 of inner) {
      const dist = new Map([[n0, 0]]), queue = [n0], found = [];
      while (queue.length) {
        queue.sort((a, b) => dist.get(a) - dist.get(b));
        const n = queue.shift();
        if (ends.has(n)) { found.push([nodeY[n], dist.get(n)]); continue; }
        for (const i of open) { const e = metro[i]; for (const [u, v] of [[e.a, e.b], [e.b, e.a]]) if (u === n && dist.get(n) + e.length < (dist.get(v) ?? Infinity)) { dist.set(v, dist.get(n) + e.length); queue.push(v); } }
      }
      if (found.length) guess.set(n0, found.reduce((a, [h, d]) => a + h / Math.max(d, 0.1), 0) / found.reduce((a, [, d]) => a + 1 / Math.max(d, 0.1), 0));
    }
    for (const [n, h] of guess) { ends.set(n, [h]); nodeY[n] = h; }
  }
  // Open pieces with no floor of their own, and bridges: straight between their ends, once these are known.
  for (let pass = 0, more = true; more && pass < 6; pass++) {
    more = false;
    metro.forEach((e, i) => {
      if (!east[i] || e.tunnel || done.has(i) || (!ends.has(e.a) && !ends.has(e.b)) || (e.bridge && !(ends.has(e.a) && ends.has(e.b)) && pass < 5)) return;
      const last = e.y.length - 1, da = ends.has(e.a) ? nodeY[e.a] - e.y[0] : undefined, db = ends.has(e.b) ? nodeY[e.b] - e.y[last] : undefined;
      if (e.bridge && da !== undefined && db !== undefined) e.y = e.y.map((_, m) => nodeY[e.a] + ((nodeY[e.b] - nodeY[e.a]) * m) / last);
      else e.y = e.y.map((y, m) => y + (da ?? db) + ((db ?? da) - (da ?? db)) * (m / last));
      for (const [n, y] of [[e.a, e.y[0]], [e.b, e.y[last]]]) if (!ends.has(n)) { ends.set(n, [y]); nodeY[n] = y; }
      done.add(i); more = true;
    });
  }
  // Each edge into its nodes within 12 m.
  for (const i of done) {
    const e = metro[i], s = step(e), last = e.y.length - 1, da = nodeY[e.a] - e.y[0], db = nodeY[e.b] - e.y[last];
    e.y = e.y.map((y, m) => y + da * Math.max(0, 1 - (m * s) / 12) + db * Math.max(0, 1 - ((last - m) * s) / 12));
    // Then the kinks between pieces evened out, a mean over 9 m, and no steeper than EAST_GRADE: the ends stay.
    const r = Math.max(1, Math.round(4.5 / s)), was = [...e.y];
    for (let m = 1; m < last; m++) { let a = 0, c = 0; for (let j = Math.max(0, m - r); j <= Math.min(last, m + r); j++) { a += was[j]; c++; } e.y[m] = a / c; }
    const g = EAST_GRADE * s;
    for (let round = 0; round < 4; round++) {
      for (let m = 1; m < last; m++) e.y[m] = Math.min(Math.max(e.y[m], e.y[m - 1] - g), e.y[m - 1] + g);
      for (let m = last - 1; m > 0; m--) e.y[m] = Math.min(Math.max(e.y[m], e.y[m + 1] - g), e.y[m + 1] + g);
    }
  }
  // The tunnels, from those mouths.
  const t = eastTunnels(metro, ground, stations, platforms, east);
  metro.forEach((e, i) => {
    if (!t.mine[i]) return;
    e.y = e.y.map((y, k) => { const v = t.value(i, k); return Number.isFinite(v) ? v : y; });
    nodeY[e.a] = e.y[0]; nodeY[e.b] = e.y.at(-1); done.add(i);
  });
  notes.push(...t.notes);
  // Crossovers in a tunnel (Mortensrud's scissors) lie straight between the tracks they join, so that where two cross they are at one height.
  const between = (e) => e.segs?.every((g) => /^(crossover|connector)$/.test(g.way.tags.service ?? ''));
  metro.forEach((e, i) => { if (t.mine[i] && between(e)) { const last = e.y.length - 1; e.y = e.y.map((_, m) => nodeY[e.a] + ((nodeY[e.b] - nodeY[e.a]) * m) / last); } });
  // What goes on beyond (the tunnel on to Tøyen) goes over into the nodes within 60 m.
  metro.forEach((e, i) => {
    if (done.has(i)) return;
    const s = step(e), last = e.y.length - 1, da = nodeY[e.a] - e.y[0], db = nodeY[e.b] - e.y[last];
    const touch = [e.a, e.b].map((n) => metro.some((f, j) => done.has(j) && (f.a === n || f.b === n)));
    if (!touch[0] && !touch[1]) return;
    e.y = e.y.map((y, m) => y + (touch[0] ? da * Math.max(0, 1 - (m * s) / 60) : 0) + (touch[1] ? db * Math.max(0, 1 - ((last - m) * s) / 60) : 0));
    if (touch.some(Boolean)) notes.push(`metro: edge ${i} goes over into the heights east of Tøyen, by ${Math.max(Math.abs(touch[0] ? da : 0), Math.abs(touch[1] ? db : 0)).toFixed(2)} m`);
  });
  const lifted = flying(metro, nodeY, east);
  notes.push(...lifted.notes);
  // Tracks side by side to one height first, and then the gradients rounded off, those of the evening too.
  notes.push(evenSides(metro, nodeY, east));
  notes.push(gentle(metro, nodeY, new Set(metro.flatMap((e, i) => (done.has(i) || [e.a, e.b].some((n) => metro.some((f, j) => done.has(j) && (f.a === n || f.b === n))) ? [i] : [])))));
  // And nowhere steeper than STEEPEST from one sample to the next, the nodes held: what is left of a kink by the junctions after rounding.
  metro.forEach((e, i) => {
    if (!east[i]) return;
    const last = e.y.length - 1, d = STEEPEST * (e.length / last);
    for (let round = 0; round < 4; round++) {
      for (let m = 1; m < last; m++) e.y[m] = Math.min(Math.max(e.y[m], e.y[m - 1] - d), e.y[m - 1] + d);
      for (let m = last - 1; m > 0; m--) e.y[m] = Math.min(Math.max(e.y[m], e.y[m + 1] - d), e.y[m + 1] + d);
    }
  });
  // Every node at one height, which the ends of all its edges have to the centimetre.
  for (const e of metro) e.y = e.y.map((y) => Math.round(y * 100) / 100);
  const touched = new Set([...done].flatMap((i) => [metro[i].a, metro[i].b]).concat(lifted.nodes));
  for (const n of touched) {
    nodeY[n] = Math.round(nodeY[n] * 100) / 100;
    for (const e of metro) { if (e.a === n) e.y[0] = nodeY[n]; if (e.b === n) e.y[e.y.length - 1] = nodeY[n]; }
  }
  // For the land beside: where the rails in the open lie off the floor.
  offFloor.clear();
  metro.forEach((e, i) => { if (!east[i] || e.tunnel || e.bridge) return; e.xz.forEach(([x, z], k) => { const f = floor(x, z); if (f === undefined || Math.abs(e.y[k] - f) < 0.05) return; const c = cell10(x, z); if (!offFloor.has(c)) offFloor.set(c, []); offFloor.get(c).push([x, z, e.y[k] - f]); }); });
  let moved = 0; metro.forEach((e, i) => e.y.forEach((y, k) => { moved = Math.max(moved, Math.abs(y - was[i][k])); }));
  notes.push(`metro: ${done.size} edges east of Tøyen on Kartverket's floor and in their tunnels, at most ${moved.toFixed(1)} m from the solver's`);
  return notes;
}

/**
 * Tracks side by side in the open, SIDE metres apart or less, at one height where Kartverket's floor has them a little apart: the map's land,
 * every 10 m, cannot lie at the rails of each where they differ by a few decimetres (by the bridge north of Brynseng four tracks come within
 * 0.3 m of each other). Each sample and node goes to the mean of the open track round it, the nearer and the nearer in height counting the
 * more, nothing that differs by STEP or more (flying junctions, a track climbing to a bridge); bridges then straight between their ends.
 */
const SIDE = 9, STEP = 0.6, PASSES = 3;
function evenSides(metro, nodeY, east) {
  const key = (x, z) => `${Math.floor(x / SIDE)},${Math.floor(z / SIDE)}`, open = (i) => east[i] && !metro[i].tunnel && !metro[i].bridge, was = metro.map((e) => [...e.y]);
  const at = new Map(); metro.forEach((e) => { at.set(e.a, e.xz[0]); at.set(e.b, e.xz.at(-1)); });
  const touching = (n) => new Set(metro.flatMap((e, i) => (e.a === n || e.b === n ? [i] : [])));
  for (let pass = 0; pass < PASSES; pass++) {
    const cells = new Map();
    metro.forEach((e, i) => { if (open(i)) e.xz.forEach(([x, z], k) => { const c = key(x, z); if (!cells.has(c)) cells.set(c, []); cells.get(c).push([x, z, e.y[k], i]); }); });
    /** The mean round a place at height y: of the nearest sample of each track there but those of `own`. */
    const mean = (x, z, y, own) => {
      const best = new Map();
      for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) for (const s of cells.get(key(x + p * SIDE, z + q * SIDE)) ?? []) {
        if (own.has(s[3])) continue;
        const d = Math.hypot(s[0] - x, s[1] - z); if (d < SIDE && d < (best.get(s[3])?.d ?? Infinity)) best.set(s[3], { d, y: s[2] });
      }
      let a = y, w = 1;
      for (const { d, y: v } of best.values()) { const f = (1 - (d / SIDE) ** 2) * Math.max(0, 1 - ((v - y) / STEP) ** 2); a += v * f; w += f; }
      return a / w;
    };
    // The nodes where only the east's track meets, and the samples between.
    const nodes = new Map(), ys = new Map();
    metro.forEach((e, i) => { if (open(i)) for (const n of [e.a, e.b]) if (!nodes.has(n) && metro.every((f, j) => !(f.a === n || f.b === n) || east[j])) nodes.set(n, mean(...at.get(n), nodeY[n], touching(n))); });
    metro.forEach((e, i) => { if (open(i)) ys.set(i, e.y.map((y, k) => (k === 0 || k === e.y.length - 1 ? y : mean(...e.xz[k], y, new Set([i]))))); });
    for (const [i, y] of ys) metro[i].y = y;
    for (const [n, y] of nodes) nodeY[n] = y;
    // Each edge into its nodes again within 12 m, the tunnels' too, and the bridges straight between theirs.
    metro.forEach((e, i) => {
      if (!east[i] || ![e.a, e.b].some((n) => nodes.has(n))) return;
      const last = e.y.length - 1, s = e.length / last, da = nodeY[e.a] - e.y[0], db = nodeY[e.b] - e.y[last];
      e.y = e.bridge ? e.y.map((_, m) => nodeY[e.a] + ((nodeY[e.b] - nodeY[e.a]) * m) / last) : e.y.map((y, m) => y + da * Math.max(0, 1 - (m * s) / 12) + db * Math.max(0, 1 - ((last - m) * s) / 12));
    });
  }
  let most = 0; metro.forEach((e, i) => e.y.forEach((y, k) => { most = Math.max(most, Math.abs(y - was[i][k])); }));
  return `metro: tracks side by side east of Tøyen at one height, moved at most ${most.toFixed(2)} m`;
}

/**
 * How far the rails of track in the open lie at least over those of a tunnel under it: the tube's roof comes down to 1.1 m under the land
 * where it lies shallow (shallow in src/world/tracks.ts, no lower than 4.4 m over its rails), so 6.2 m keeps its lid half a metre under the
 * bed of the track over it, as the real flying junctions have it. And how fast what is missing fades along each track, and over how many
 * metres it holds in full.
 */
const OVERPASS = { gap: 6.2, grade: 0.012, hold: 8 };
/**
 * Where a tunnel passes under track in the open (the flying junctions by Brynseng and Hellerud), with less than OVERPASS.gap between their
 * rails: the track over it is raised by half of what is missing and the tunnel lowered by the rest, each fading out along its track.
 */
function flying(metro, nodeY, east) {
  const step = (e) => e.length / (e.xz.length - 1), notes = [];
  const cross = (p, q, r, w) => { const ux = q[0] - p[0], uz = q[1] - p[1], vx = w[0] - r[0], vz = w[1] - r[1], den = ux * vz - uz * vx; if (Math.abs(den) < 1e-9) return; const t = ((r[0] - p[0]) * vz - (r[1] - p[1]) * vx) / den, u = ((r[0] - p[0]) * uz - (r[1] - p[1]) * ux) / den; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : undefined; };
  /** Metres along the track from a place on an edge to every sample, and to the nodes, as far as `far`. */
  const spread = (i, s, far) => {
    const dist = new Map(), queue = [];
    const reach = (n, d) => { if (d < Math.min(dist.get(n) ?? Infinity, far)) { dist.set(n, d); queue.push(n); } };
    reach(metro[i].a, s); reach(metro[i].b, metro[i].length - s);
    while (queue.length) { const n = queue.shift(); for (const g of metro) for (const [end, there] of [[g.a, g.b], [g.b, g.a]]) if (end === n) reach(there, dist.get(n) + g.length); }
    return { samples: metro.map((g, k) => g.y.map((_, m) => { const t = m * step(g); return Math.min((dist.get(g.a) ?? Infinity) + t, (dist.get(g.b) ?? Infinity) + g.length - t, k === i ? Math.abs(t - s) : Infinity); })), nodes: dist };
  };
  const changes = [];
  metro.forEach((e, i) => {
    if (!east[i] || !e.tunnel) return;
    metro.forEach((f, j) => {
      if (!east[j] || f.tunnel || f.bridge || [f.a, f.b].some((n) => n === e.a || n === e.b)) return;
      for (let k = 1; k < e.xz.length; k++) for (let m = 1; m < f.xz.length; m++) {
        const c = cross(e.xz[k - 1], e.xz[k], f.xz[m - 1], f.xz[m]);
        if (!c) continue;
        const lower = e.y[k - 1] + (e.y[k] - e.y[k - 1]) * c[0], upper = f.y[m - 1] + (f.y[m] - f.y[m - 1]) * c[1], missing = OVERPASS.gap - (upper - lower);
        if (missing <= 0) continue;
        changes.push({ i, s: (k - 1 + c[0]) * step(e), by: -missing / 2 }, { i: j, s: (m - 1 + c[1]) * step(f), by: missing / 2 });
        // And the tracks in the open beside it as much, so that the land between them can lie at one height (Brynseng has four).
        const at = e.xz[k];
        metro.forEach((g, h) => {
          if (h === j || !east[h] || g.tunnel || g.bridge) return;
          let best; g.xz.forEach(([x, z], n) => { const d = Math.hypot(x - at[0], z - at[1]); if (d < 12 && d < (best?.d ?? Infinity)) best = { d, n }; });
          if (best) changes.push({ i: h, s: best.n * step(g), by: missing / 2 });
        });
        notes.push(`metro: the tunnel of edge ${i} under edge ${j} at ${e.xz[k].map(Math.round)}: ${(upper - lower).toFixed(2)} m between their rails, each moved ${(missing / 2).toFixed(2)} m`);
      }
    });
  });
  const fade = (d, out) => (d <= OVERPASS.hold ? 1 : d >= OVERPASS.hold + out ? 0 : 0.5 * (1 + Math.cos((Math.PI * (d - OVERPASS.hold)) / out)));
  const up = metro.map((e) => e.y.map(() => 0)), down = metro.map((e) => e.y.map(() => 0)), nodeUp = new Map(), nodeDown = new Map();
  for (const c of changes) {
    const out = (Math.abs(c.by) * Math.PI) / 2 / OVERPASS.grade, { samples, nodes } = spread(c.i, c.s, OVERPASS.hold + out), [list, at] = c.by > 0 ? [up, nodeUp] : [down, nodeDown];
    samples.forEach((row, k) => row.forEach((d, m) => { list[k][m] = Math.max(list[k][m], Math.abs(c.by) * fade(d, out)); }));
    for (const [n, d] of nodes) at.set(n, Math.max(at.get(n) ?? 0, Math.abs(c.by) * fade(d, out)));
  }
  metro.forEach((e, k) => { e.y = e.y.map((y, m) => y + up[k][m] - down[k][m]); });
  const nodes = [...new Set([...nodeUp.keys(), ...nodeDown.keys()])];
  for (const n of nodes) nodeY[n] += (nodeUp.get(n) ?? 0) - (nodeDown.get(n) ?? 0);
  return { notes, nodes };
}

/** How much the gradient may change from one sample to the next, about 2 m on: a little under what tests/map.test.ts allows. */
const BEND = 0.012; // and rounding to the centimetre adds up to 0.01
/**
 * Rounds off the gradient wherever it changes faster than BEND along the edges in `mine`, through their nodes too (the edges' ends
 * where pieces meet, a bridge's ends, the tunnels' stations and mouths): each such sample, and only those, halfway to the line between
 * its neighbours, over and over. A node another edge also ends at stays.
 */
function gentle(metro, nodeY, mine) {
  const free = new Set(), arms = new Map(); // node: [edge, sample next to the node, metres to it]
  metro.forEach((e, i) => { if (!mine.has(i)) return; const s = e.length / (e.y.length - 1), last = e.y.length - 1; for (const [n, k, end] of [[e.a, 1, 0], [e.b, last - 1, last]]) { if (!arms.has(n)) arms.set(n, []); if (last >= 1) arms.get(n).push([i, Math.max(0, Math.min(last, k)), s, end]); } });
  for (const [n] of arms) if (metro.every((f, j) => mine.has(j) || (f.a !== n && f.b !== n))) free.add(n);
  const value = (i, k) => metro[i].y[k];
  let moved = 0, passes = 0;
  for (; passes < 3000; passes++) {
    let any = false;
    metro.forEach((e, i) => {
      if (!mine.has(i)) return;
      const s = e.length / (e.y.length - 1), last = e.y.length - 1;
      for (let k = 1; k < last; k++) {
        const bend = (e.y[k + 1] - 2 * e.y[k] + e.y[k - 1]) / s;
        if (Math.abs(bend) <= BEND) continue;
        const d = (bend * s) / 4; e.y[k] += d; moved = Math.max(moved, Math.abs(d)); any = true;
      }
    });
    for (const n of free) {
      const l = arms.get(n);
      let worst = 0;
      for (let p = 0; p < l.length; p++) for (let q = p + 1; q < l.length; q++) {
        const [i, k, s, end] = l[p], [j, m, t] = l[q], u = metro[i].xz[k], v = metro[j].xz[m], o = metro[i].xz[end];
        if ((u[0] - o[0]) * (v[0] - o[0]) + (u[1] - o[1]) * (v[1] - o[1]) > -0.5 * s * t) continue; // two ways out of the points, which no train takes from one to the other
        const bend = ((value(i, k) - nodeY[n]) / s + (value(j, m) - nodeY[n]) / t);
        if (Math.abs(bend) > Math.abs(worst)) worst = bend;
      }
      if (Math.abs(worst) <= BEND) continue;
      const d = (worst * Math.min(...l.map((a) => a[2]))) / 4;
      nodeY[n] += d; moved = Math.max(moved, Math.abs(d)); any = true;
      metro.forEach((e) => { if (e.a === n) e.y[0] = nodeY[n]; if (e.b === n) e.y[e.y.length - 1] = nodeY[n]; });
    }
    if (!any) break;
  }
  return `metro: the gradients east of Tøyen rounded off in ${passes} passes, moving the rails at most ${moved.toFixed(2)} m`;
}
