// Akerselva from Sannerbrua down to the culvert at Vaterland: its course, the height of its water, its banks and the bridges over it,
// into src/world/areas/akerselva/survey.ts. Reads OSM (data/raw/tiles and data/raw/akerselva.json, from Overpass) and the map's chunks,
// and asks Kartverket for heights once (data/raw/akerselva-dtm1.json). Heights: Kartverket, hoydedata.no (CC BY 4.0). Run from the root.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { project } from './geo.mjs';
import { sample } from './heights1m.mjs';
import { geometry, inside, loadOsm } from './osm.mjs';

const RAW = 'data/raw/akerselva.json', DTM = 'data/raw/akerselva-dtm1.json', OUT = 'src/world/areas/akerselva/survey.ts';
const STEP = 5; // metres between points of the course
const NORTH = -1093, SOUTH = 657.5; // where it ends: under the north side of Sannerbrua, and at the mouth of the culvert
const OFF = [1, 2.5, 4, 6, 9, 13]; // metres out from the water's edge where the banks are measured
const r2 = (v) => Math.round(v * 100) / 100, r1 = (v) => Math.round(v * 10) / 10;

// ---------- the course ----------
const raw = JSON.parse(readFileSync(RAW, 'utf8')).elements, nodes = new Map(raw.filter((e) => e.type === 'node').map((e) => [e.id, e]));
const wayPts = (id) => raw.find((e) => e.type === 'way' && e.id === id).nodes.map((n) => nodes.get(n)).map((n) => project(n.lat, n.lon));
const line = [...wayPts(80915045), ...wayPts(1527986253).slice(1)];
/** Points every `step` metres along a line, from where it first crosses z = `from` to `till`. */
function resample(p, step) {
  const out = []; let s = 0, next = 0;
  for (let i = 1; i < p.length; i++) {
    const [a, b] = [p[i - 1], p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (next <= s + l) { const t = (next - s) / l; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); next += step; }
    s += l;
  }
  return out;
}
let fine = resample(line, 1);
fine = fine.slice(fine.findIndex((q) => q[1] > NORTH));
fine = fine.slice(0, fine.findIndex((q) => q[1] >= SOUTH) + 1 || fine.length);
// Smoothed a little, so that the walls bend gently, and every STEP metres.
const smooth = fine.map((_, i) => { let x = 0, z = 0, n = 0; for (let k = i - 6; k <= i + 6; k++) { const q = fine[Math.max(0, Math.min(fine.length - 1, k))]; x += q[0]; z += q[1]; n++; } return [x / n, z / n]; });
const course = resample(smooth, STEP);
if (Math.hypot(course.at(-1)[0] - smooth.at(-1)[0], course.at(-1)[1] - smooth.at(-1)[1]) > 1) course.push(smooth.at(-1));
const dir = course.map((_, i) => { const a = course[Math.max(0, i - 1)], b = course[Math.min(course.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
// Left of the way the water runs is (dz, -dx) in this frame (x east, z south), as in decks.ts.
const left = (i, o) => [course[i][0] + dir[i][1] * o, course[i][1] - dir[i][0] * o];

// ---------- its width, out of the water's outline ----------
const { index } = await loadOsm(), geo = geometry(index);
const [outline] = geo.polygons(index.get("relation/2254060")), ring = outline.outer;
const hit = (x, z, dx, dz) => { // distance to the outline along a ray
  let best = Infinity;
  for (let i = 1; i < ring.length; i++) {
    const [a, b] = [ring[i - 1], ring[i]], ex = b[0] - a[0], ez = b[1] - a[1], den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((a[0] - x) * ez - (a[1] - z) * ex) / den, u = ((a[0] - x) * dz - (a[1] - z) * dx) / den;
    if (t > 0.3 && u >= 0 && u <= 1) best = Math.min(best, t);
  }
  return best;
};
const median = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
const width = (side) => {
  const w = course.map(([x, z], i) => Math.max(2.5, Math.min(30, hit(x, z, dir[i][1] * side, -dir[i][0] * side))));
  const m = w.map((_, i) => median(w.slice(Math.max(0, i - 3), i + 4)));
  return m.map((_, i) => { const l = m.slice(Math.max(0, i - 2), i + 3); return l.reduce((a, b) => a + b) / l.length; });
};
const wl = width(1), wr = width(-1); // left, right
// On the inside of a sharp bend the edge may not reach past the bend's own middle, or it folds over itself: there it is kept inside 0.7 of the radius.
for (let pass = 0; pass < 3; pass++) course.forEach((_, i) => {
  const a = dir[Math.max(0, i - 1)], b = dir[Math.min(course.length - 1, i + 1)], turn = Math.asin(Math.max(-1, Math.min(1, a[0] * b[1] - a[1] * b[0]))), radius = (STEP * 2) / Math.max(1e-6, Math.abs(turn));
  const w = turn > 0 ? wr : wl; // turning right, the right is inside
  for (let k = Math.max(0, i - 1); k <= Math.min(course.length - 1, i + 1); k++) w[k] = Math.max(2.5, Math.min(w[k], radius * 0.7));
});

// ---------- heights from Kartverket ----------
const asks = [];
course.forEach((_, i) => {
  for (const o of [-0.35, 0, 0.35]) asks.push(left(i, o * (o < 0 ? wr[i] : wl[i])));
  for (const o of OFF) { asks.push(left(i, wl[i] + o)); asks.push(left(i, -wr[i] - o)); }
});
let dtm = existsSync(DTM) ? JSON.parse(readFileSync(DTM, 'utf8')) : null;
const sum = asks.reduce((t, [x, z], k) => t + (x * 3 + z * 7) * ((k % 13) + 1), 0);
if (!dtm || dtm.n !== asks.length || Math.abs((dtm.sum ?? 0) - sum) > 0.5) {
  console.log(`asking Kartverket for ${asks.length} heights`);
  dtm = { n: asks.length, first: asks[0], sum, h: await sample('dtm1', asks) };
  writeFileSync(DTM, JSON.stringify(dtm));
}
const per = 3 + OFF.length * 2, H = (i, k) => dtm.h[i * per + k] ?? NaN;
const centre = course.map((_, i) => median([H(i, 0), H(i, 1), H(i, 2)].filter(Number.isFinite)));

// The water can only run down: the closest such profile to what was measured (pool adjacent violators), downstream order.
function falling(y) {
  const blocks = [];
  for (const v of y) {
    blocks.push({ sum: v, n: 1 });
    while (blocks.length > 1 && blocks.at(-2).sum / blocks.at(-2).n < blocks.at(-1).sum / blocks.at(-1).n) { const b = blocks.pop(); blocks.at(-1).sum += b.sum; blocks.at(-1).n += b.n; }
  }
  return blocks.flatMap((b) => Array(b.n).fill(b.sum / b.n));
}
const level = falling(centre);

// Small steps of that are noise and run on gently; big ones are falls and weirs, and stay sharp.
const FALL = 0.45;
const water = (() => {
  const out = [...level], cuts = [0, ...level.flatMap((v, i) => (i && level[i - 1] - v > FALL ? [i] : [])), level.length];
  for (let c = 1; c < cuts.length; c++) for (let i = cuts[c - 1]; i < cuts[c]; i++) {
    let sum = 0, n = 0;
    for (let k = Math.max(cuts[c - 1], i - 4); k <= Math.min(cuts[c] - 1, i + 4); k++) { sum += level[k]; n++; }
    out[i] = sum / n;
  }
  return out;
})();
const DEEP = 1; // the bed lies so far under the water; the land at its edge at least 0.3 over it
const edge = (i, side) => Math.max(water[i] + 0.3, [0, 1, 2].map((k) => H(i, (side > 0 ? 3 : 4) + 2 * k)).find(Number.isFinite) ?? water[i] + 0.3);

// ---------- the map's own ground, as the game draws it ----------
const { createServer } = await import('vite');
const game = await createServer({ configFile: false, logLevel: 'error', appType: 'custom', cacheDir: 'data/raw/akerselva-vite', server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } });
const { level: yard } = await game.ssrLoadModule('/src/world/areas/oslos/plan.ts');
await game.close();
const chunks = new Map(), net = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const cell = (i, j) => {
  const k = `${i}_${j}`;
  if (!chunks.has(k)) {
    const file = `public/map/chunks/${k}.json`;
    if (!existsSync(file)) chunks.set(k, null);
    else { const c = JSON.parse(readFileSync(file, 'utf8')), h = Float32Array.from(c.terrain.h, (v) => v / 100); yard(h, c.terrain.n, i * 500, j * 500, 500); chunks.set(k, { n: c.terrain.n, h, data: c }); }
  }
  return chunks.get(k);
};
/** On the two triangles drawn in each square, as terrain.ts `faceted`. */
const map = (x, z) => {
  const i = Math.floor(x / 500), j = Math.floor(z / 500), c = cell(i, j); if (!c) return NaN;
  const { n, h } = c, fx = Math.max(0, Math.min(n - 1e-6, ((x - i * 500) / 500) * n)), fz = Math.max(0, Math.min(n - 1e-6, ((z - j * 500) / 500) * n)), a = Math.floor(fx), b = Math.floor(fz), u = fx - a, v = fz - b, k = b * (n + 1) + a;
  return u + v < 1 ? h[k] + (h[k + 1] - h[k]) * u + (h[k + n + 1] - h[k]) * v : h[k + n + 2] + (h[k + n + 1] - h[k + n + 2]) * (1 - u) + (h[k + 1] - h[k + n + 2]) * (1 - v);
};
// Tracks in the street: the ground beside them stays the map's, which is fitted to the rails.
const rails = net.edges.filter((e) => !e.tunnel && !e.bridge && !e.third).flatMap((e) => e.y.map((_, k) => [e.p[2 * k], e.p[2 * k + 1]])).filter(([x, z]) => x > 1250 && x < 2000 && z > -1200 && z < 760);
const toRail = (x, z) => { let d = Infinity; for (const [a, b] of rails) { const e = Math.abs(a - x) + Math.abs(b - z); if (e < 30) d = Math.min(d, Math.hypot(a - x, b - z)); } return d; };

// ---------- where a place lies beside the water ----------
/** The nearest point of the course: which piece, how far along it, how far to the left (positive) or right, and how far out past the water's edge. */
function where(x, z) {
  let best;
  for (let i = 0; i + 1 < course.length; i++) {
    const [a, b] = [course[i], course[i + 1]], ux = b[0] - a[0], uz = b[1] - a[1], l2 = ux * ux + uz * uz, t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / l2));
    const d = Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t);
    const raw = ((x - a[0]) * ux + (z - a[1]) * uz) / l2, past = (i === 0 && raw < 0) || (i === course.length - 2 && raw > 1) ? Math.abs(raw - t) * Math.sqrt(l2) : 0;
    if (!best || d < best.d) best = { i, t, d, past, o: (uz * (x - a[0]) - ux * (z - a[1])) / Math.sqrt(l2) };
  }
  const { i, t, o } = best, k = Math.min(course.length - 1, i + 1), m = (p) => p[i] + (p[k] - p[i]) * t, side = o >= 0 ? 1 : -1;
  // Past the ends the land is as it is.
  const end = (i === 0 && t === 0) || (i === course.length - 2 && t === 1);
  return { ...best, side, out: Math.abs(o) - m(side > 0 ? wl : wr), water: m(water), edge: edge(i, side) + (edge(k, side) - edge(i, side)) * t, end };
}

// ---------- the land beside it, every 5 m ----------
const ZONE = 15, BLEND = [9, ZONE], G = 5;
const xs = course.map((p) => p[0]), zs = course.map((p) => p[1]);
const X0 = Math.floor((Math.min(...xs) - 60) / 10) * 10, Z0 = Math.floor((Math.min(...zs) - 60) / 10) * 10, NX = Math.ceil((Math.max(...xs) + 60 - X0) / G), NZ = Math.ceil((Math.max(...zs) + 60 - Z0) / G);
const spots = [];
for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
  const x = X0 + i * G, z = Z0 + j * G, w = where(x, z);
  if (w.out <= ZONE + G * 1.5 && w.past < 0.01) spots.push({ i, j, x, z, w });
}
const GRID = 'data/raw/akerselva-grid-dtm1.json';
let gd = existsSync(GRID) ? JSON.parse(readFileSync(GRID, 'utf8')) : null;
const outside = spots.filter((s) => s.w.out > 0), keyOf = (s) => `${s.x},${s.z}`;
if (!gd || outside.some((s) => gd.h[keyOf(s)] === undefined)) {
  const ask = outside.filter((s) => gd?.h[keyOf(s)] === undefined);
  console.log(`asking Kartverket for ${ask.length} heights on the grid`);
  const got = await sample('dtm1', ask.map((s) => [s.x, s.z]));
  gd = { h: { ...(gd?.h ?? {}), ...Object.fromEntries(ask.map((s, k) => [keyOf(s), got[k]])) } };
  writeFileSync(GRID, JSON.stringify(gd));
}
const smoothstep = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// Streets for cars near the water stay at the map's height, which they are painted on; paths follow the land as it was measured.
const streets = [];
for (let i = Math.floor((X0 - 40) / 500); i <= Math.floor((X0 + NX * G + 40) / 500); i++) for (let j = Math.floor((Z0 - 40) / 500); j <= Math.floor((Z0 + NZ * G + 40) / 500); j++) cell(i, j); // all that reach the river, not only those seen so far
for (const [, c] of chunks) for (const r of c?.data.roads ?? []) if (r.t === 'r') for (let k = 2; k < r.p.length; k += 2) streets.push([r.p[k - 2], r.p[k - 1], r.p[k], r.p[k + 1], r.w / 2]);
const toStreet = (x, z) => { let d = Infinity; for (const [ax, az, bx, bz, w] of streets) { if (Math.min(ax, bx) > x + 40 || Math.max(ax, bx) < x - 40 || Math.min(az, bz) > z + 40 || Math.max(az, bz) < z - 40) continue; const ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))); d = Math.min(d, Math.hypot(ax + ux * t - x, az + uz * t - z) - w); } return d; };
for (const s of spots) {
  const { w } = s, m = map(s.x, s.z);
  const pool = Math.max(...water.slice(Math.max(0, w.i - 2), w.i + 4)) + 0.3;
  if (w.out <= 0) { s.y = Math.max(w.edge, pool); continue; }
  const d = gd.h[keyOf(s)], t = Number.isFinite(d) ? smoothstep(...BLEND, w.out) : 1, r = 1 - smoothstep(4, 8, Math.min(toRail(s.x, s.z), toStreet(s.x, s.z) + 3));
  let y = (d * (1 - t) + m * t) * (1 - r) + m * r;
  if (!Number.isFinite(y)) y = m;
  // Near the water the land is over it, and over the pool above, where it falls: the 5 m grid bends the land between the two.
  if (w.out < 4) y = Math.max(y, pool);
  s.y = y;
}
const spotAt = new Map(spots.map((s) => [`${s.i},${s.j}`, s]));
const land = (x, z) => { const fx = (x - X0) / G, fz = (z - Z0) / G, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, at = (a, b) => spotAt.get(`${a},${b}`)?.y ?? map(x, z); return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };

// ---------- the bridges ----------
const FOOT = /^(footway|cycleway|path|steps|pedestrian|bridleway)$/;
const ways = [...index.values()].filter((e) => e.type === 'way' && e.tags && (e.tags.highway || e.tags.railway === 'tram') && e.tags.bridge && e.tags.bridge !== 'no').map((e) => ({ e, p: geo.line(e) })).filter(({ p }) => p.length > 1);
const crosses = (p) => p.some((q, k) => k && [0.25, 0.5, 0.75].some((t) => { const x = p[k - 1][0] + (q[0] - p[k - 1][0]) * t, z = p[k - 1][1] + (q[1] - p[k - 1][1]) * t, w = where(x, z); return w.out < 0 && !w.end; }));
const outlines = [...index.values()].filter((e) => e.type === 'way' && e.tags?.man_made === 'bridge').map((e) => ({ e, ring: geo.line(e) })).filter(({ ring }) => ring.length > 3 && crosses([...ring, ring[0]]));
const bridges = [], used = new Set();
for (const { e, ring } of outlines) {
  const on = ways.filter(({ p }) => { const m = p[Math.floor(p.length / 2)], n = p[Math.floor((p.length - 1) / 2)]; return inside([(m[0] + n[0]) / 2, (m[1] + n[1]) / 2], ring); });
  on.forEach(({ e }) => used.add(e.id));
  bridges.push({ e, id: e.id, name: e.tags.name ?? on.find(({ e }) => e.tags['bridge:name'])?.e.tags['bridge:name'] ?? '', ring, on });
}
for (const w of ways) if (!used.has(w.e.id) && crosses(w.p)) {
  const wide = (parseFloat(w.e.tags.width) || (FOOT.test(w.e.tags.highway) ? 2.6 : 7)) / 2, a = w.p[0], b = w.p.at(-1), l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
  bridges.push({ id: w.e.id, name: w.e.tags.name ?? '', ring: [[a[0] - nx * wide, a[1] - nz * wide], [b[0] - nx * wide, b[1] - nz * wide], [b[0] + nx * wide, b[1] + nz * wide], [a[0] + nx * wide, a[1] + nz * wide]], on: [w], way: w.p, wide });
}
const tramY = (x, z) => { let best = { d: Infinity, y: NaN }; for (const e of net.edges) for (let k = 0; k < e.y.length; k++) { const d = Math.hypot(e.p[2 * k] - x, e.p[2 * k + 1] - z); if (d < best.d) best = { d, y: e.y[k] }; } return best; };
// How high a street that goes on from a bridge really lies, which the grid's coarse land does not know: its own height (tools/roadheights.mjs) by the bridge's end, `out` pointing away from it.
const own = []; for (const [, c] of chunks) for (const r of c?.data.roads ?? []) if (r.t === 'r' && r.h) for (let k = 2, s = 0; k < r.p.length; k += 2) { const [ax, az, bx, bz] = r.p.slice(k - 2, k + 2), l = Math.hypot(bx - ax, bz - az); if (l) own.push({ ax, az, ux: (bx - ax) / l, uz: (bz - az) / l, l, s, h: r.h, w: r.w / 2 }); s += l; }
const streetY = (x, z, out) => {
  let best = 1.5, y; for (const e of own) for (const far of [6, 9]) { const px = x + out[0] * far, pz = z + out[1] * far; if (Math.abs(e.ax - px) > e.l + 20 || Math.abs(e.az - pz) > e.l + 20 || Math.abs(e.ux * out[0] + e.uz * out[1]) < 0.8) continue; const t = Math.max(0, Math.min(e.l, (px - e.ax) * e.ux + (pz - e.az) * e.uz)), d = Math.max(0, Math.hypot(e.ax + e.ux * t - px, e.az + e.uz * t - pz) - e.w) + far / 100; if (d >= best) continue; best = d; const at = (e.s + t) * 10; let k = 2; while (k < e.h.length - 2 && e.h[k] < at) k += 2; y = (e.h[k - 1] + ((e.h[k + 1] - e.h[k - 1]) * Math.max(0, Math.min(1, (at - e.h[k - 2]) / (e.h[k] - e.h[k - 2] || 1))))) / 100; }
  return y;
};
const decks = [], ARCHES = /^(Nybrua|Ankerbrua|Vaterlands bru|Grünerbrua)$/;
for (const b of bridges) if (b.way) {
  // A bridge mapped only as its way, which may bend: its line is the way, carried on a little at both ends until it is over land.
  const p = b.way.map((q) => [...q]), on = (q) => where(q[0], q[1]).out >= 0.6, out = (a, q) => { const l = Math.hypot(q[0] - a[0], q[1] - a[1]); return [(q[0] - a[0]) / l, (q[1] - a[1]) / l]; };
  for (const [a, q] of [[p[1], p[0]], [p.at(-2), p.at(-1)]]) { const [ux, uz] = out(a, q); for (let k = 0; k < 80 && !on(q); k++) { q[0] += ux * 0.5; q[1] += uz * 0.5; } }
  // Its ends are as high as the land they come down on.
  const ends = [[p[1], p[0], -1], [p.at(-2), p.at(-1), 1]].map(([a, q]) => { const [ux, uz] = out(a, q); return land(q[0] + ux * 0.3, q[1] + uz * 0.3); });
  let total = 0; const along = p.map((q, k) => (total += k ? Math.hypot(q[0] - p[k - 1][0], q[1] - p[k - 1][1]) : 0));
  const line = p.map((q, k) => [r2(q[0]), r2(q[1]), r2(ends[0] + ((ends[1] - ends[0]) * along[k]) / total)]);
  const lowest = Math.min(...p.map((q) => where(q[0], q[1])).filter((w) => w.out < 0).map((w) => w.water));
  const y = (t) => ends[0] + ((ends[1] - ends[0]) * t) / total;
  decks.push({ id: b.id, name: b.name, line, half: r2(b.wide), foot: FOOT.test(b.on[0].e.tags.highway ?? ''), tram: false, arch: false, clear: r2(Math.min(...line.map((q) => q[2])) - lowest), path: p, y, total });
} else {
  // Along the pieces of the ways on it that lie inside its outline, or along the longest side of the outline.
  let ax = 0, az = 0;
  for (const { p } of b.on) for (let k = 1; k < p.length; k++) {
    const m = [(p[k - 1][0] + p[k][0]) / 2, (p[k - 1][1] + p[k][1]) / 2]; if (!inside(m, b.ring)) continue;
    let ux = p[k][0] - p[k - 1][0], uz = p[k][1] - p[k - 1][1]; if (ux * ax + uz * az < 0) { ux = -ux; uz = -uz; } ax += ux; az += uz;
  }
  if (Math.hypot(ax, az) < 1) { let best = 0; b.ring.forEach((p, k) => { const q = b.ring[(k + 1) % b.ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > best) { best = l; ax = q[0] - p[0]; az = q[1] - p[1]; } }); }
  const l = Math.hypot(ax, az); ax /= l; az /= l;
  const cx = b.ring.reduce((s, p) => s + p[0], 0) / b.ring.length, cz = b.ring.reduce((s, p) => s + p[1], 0) / b.ring.length;
  const s = b.ring.map((p) => (p[0] - cx) * ax + (p[1] - cz) * az), o = b.ring.map((p) => -(p[0] - cx) * az + (p[1] - cz) * ax); // o to the right, (-az, ax)
  const mid = (Math.max(...o) + Math.min(...o)) / 2, half = (Math.max(...o) - Math.min(...o)) / 2, mx = cx - az * mid, mz = cz + ax * mid;
  const at = (t) => [mx + ax * t, mz + az * t], tram = b.on.some(({ e }) => e.tags.railway === 'tram');
  const foot = b.on.length ? b.on.every(({ e }) => FOOT.test(e.tags.highway ?? '')) : half < 3.5;
  let s0 = Math.min(...s), s1 = Math.max(...s);
  // They lie on land beyond the walls, and their ends are as high as the road they come down on there.
  while (where(...at(s0)).out < 0.6 && s0 > -80) s0 -= 0.5;
  while (where(...at(s1)).out < 0.6 && s1 < 80) s1 += 0.5;
  const road = (t, way) => { const [x, z] = at(t + way * 0.3); if (tram) { const r = tramY(x, z); if (r.d < 12) return r.y; } const g = land(...at(t + way * 0.8)), y = foot ? undefined : streetY(...at(t), [ax * way, az * way]); return y === undefined ? land(x, z) : Math.abs(y - g) < 0.6 ? Math.max(g - 0.2, Math.min(g + 0.2, y)) : y; }; // the street's height, but no step up from the land where that comes near it
  const ends = [road(s0, -1), road(s1, 1)];
  const y = (t) => { if (tram) { const [x, z] = at(t), r = tramY(x, z); if (r.d < 12) return r.y; } return ends[0] + ((ends[1] - ends[0]) * (t - s0)) / (s1 - s0); };
  const line = [s0, (s0 * 2 + s1) / 3, (s0 + 2 * s1) / 3, s1].map((t) => { const [x, z] = at(t); return [r2(x), r2(z), r2(y(t))]; });
  const lowest = Math.min(...[0.3, 0.5, 0.7].map((f) => { const [x, z] = at(s0 + (s1 - s0) * f); return where(x, z).water; }));
  decks.push({ id: b.id, name: b.name, line, half: r2(half), foot, tram, arch: ARCHES.test(b.name) || b.e?.tags?.['bridge:structure'] === 'arch', clear: r2(Math.min(line[1][2], line[2][2]) - lowest), at, ax, az, mx, mz, s0, s1, y });
}
// A bridge may reach farther from the water than the land measured beside it: the grid is carried on under it, at the map's height to begin with.
for (const d of decks) {
  const pts = d.line.map(([x, z]) => [x, z]), r = d.half + 12, box = [Math.min(...pts.map((p) => p[0])) - r, Math.min(...pts.map((p) => p[1])) - r, Math.max(...pts.map((p) => p[0])) + r, Math.max(...pts.map((p) => p[1])) + r];
  for (let j = Math.max(0, Math.floor((box[1] - Z0) / G)); j <= Math.min(NZ, Math.ceil((box[3] - Z0) / G)); j++) for (let i = Math.max(0, Math.floor((box[0] - X0) / G)); i <= Math.min(NX, Math.ceil((box[2] - X0) / G)); i++) {
    if (spotAt.has(`${i},${j}`)) continue;
    const x = X0 + i * G, z = Z0 + j * G, w = where(x, z), s = { i, j, x, z, w, y: map(x, z) };
    if (w.past < (d.path ? 0.01 : d.half + 8) && Number.isFinite(s.y)) { spots.push(s); spotAt.set(`${i},${j}`, s); }
  }
}
// Under a bridge and on the way up to it the land is as high as its road, so that its ends stand on the bank. Over the water this is the
// height the squares of the grid reaching onto the bank see; the bed itself is the cutting's.
const LOW = 0.25; // under it the land keeps so far below its road, but for a square of the grid at each end, where it comes up to it
for (const d of decks) if (!d.path) {
  // The map has the hole under a bridge begin well before the bridge (Waldemar Thranes gate at Sannerbrua): there the land is as high as the road for the last metres of the street too.
  const hole = (t) => { const y = map(d.mx + d.ax * t, d.mz + d.az * t); return !d.foot && !d.tram && d.y(t < 0 ? d.s0 : d.s1) - y > 1.5 ? 16 : G; }; d.far = [hole(d.s0 - 8), hole(d.s1 + 8)];
}
for (const s of spots) {
  for (const d of decks) {
    if (d.path) { // along its way: how far off it, and how far past its ends
      let best = { o: Infinity, t: 0, past: 0 }, at = 0;
      for (let k = 1; k < d.path.length; k++) { const [a, b] = [d.path[k - 1], d.path[k]], ux = b[0] - a[0], uz = b[1] - a[1], l = Math.hypot(ux, uz), raw = ((s.x - a[0]) * ux + (s.z - a[1]) * uz) / (l * l), u = Math.max(0, Math.min(1, raw)), o = Math.hypot(a[0] + ux * u - s.x, a[1] + uz * u - s.z); if (o < best.o) best = { o, t: at + u * l, past: (k === 1 && raw < 0) || (k === d.path.length - 1 && raw > 1) ? Math.abs(raw - u) * l : 0 }; at += l; }
      const k = Math.min(1, Math.max(0, (best.past - G) / 5), Math.max(0, (Math.hypot(best.o, best.past) - d.half - 1) / 2)), y = d.y(best.t);
      if (best.o <= d.half + 3 + best.past && best.past <= G + 5) s.y = s.y * k + (y - 0.04) * (1 - k);
      if (best.past === 0 && best.o < d.half + G * 1.5) s.y = Math.min(s.y, y - LOW * Math.max(0, Math.min(1, best.t / G - 1, (d.total - best.t) / G - 1)));
      continue;
    }
    const t = (s.x - d.mx) * d.ax + (s.z - d.mz) * d.az, o = Math.abs(-(s.x - d.mx) * d.az + (s.z - d.mz) * d.ax);
    const [f0, f1] = d.far, k = Math.min(1, Math.max(0, (d.s0 - t - f0) / 5, (t - d.s1 - f1) / 5), Math.max(0, (o - d.half - 1) / 2)), y = d.y(Math.max(d.s0, Math.min(d.s1, t)));
    if (o <= d.half + 3 && t >= d.s0 - f0 - 5 && t <= d.s1 + f1 + 5) s.y = s.y * k + (y - 0.04) * (1 - k);
    // Under it, and in the squares of the grid that reach under it, the land keeps below its road, which would show through.
    if (t >= d.s0 && t <= d.s1 && o < d.half + G * 1.5) s.y = Math.min(s.y, y - LOW * Math.max(0, Math.min(1, (t - d.s0) / G - 1, (d.s1 - t) / G - 1)));
  }
}
const rows = new Map();
for (const s of spots) { if (!rows.has(s.j)) rows.set(s.j, []); rows.get(s.j).push(s); }
const runs = [];
for (const [j, l] of [...rows].sort((a, b) => a[0] - b[0])) {
  l.sort((a, b) => a.i - b.i);
  let run;
  for (const s of l) { if (run && s.i === run.i0 + run.v.length) run.v.push(s.y); else runs.push(run = { j, i0: s.i, v: [s.y] }); }
}

// ---------- squares of finer land: bands 40 m deep, as wide as the land beside the water in them ----------
const BAND = 40, bands = [];
for (let z = Math.floor(Math.min(...zs) / BAND) * BAND - BAND; z < Math.max(...zs) + BAND; z += BAND) {
  const near = spots.filter((s) => s.z >= z - G && s.z <= z + BAND + G && s.w.out <= ZONE);
  if (!near.length) continue;
  bands.push([Math.floor((Math.min(...near.map((s) => s.x)) - 5) / 10) * 10, z, Math.ceil((Math.max(...near.map((s) => s.x)) + 5) / 10) * 10, z + BAND]);
}
// Land that is not the map's lies well inside them, or the ground would step at their edges.
for (const s of spots) if (Math.abs(s.y - map(s.x, s.z)) > 0.01) for (const b of bands) if (s.z >= b[1] && s.z <= b[3]) {
  if (s.x < b[0] + G) b[0] = Math.floor((s.x - G) / 10) * 10;
  if (s.x > b[2] - G) b[2] = Math.ceil((s.x + G) / 10) * 10;
}

// ---------- out ----------
const num = (l, f) => l.map(f).join(', ');
writeFileSync(OUT, `/**
 * Akerselva from under Sannerbrua down to the culvert at Vaterland, made by tools/akerselva.mjs: do not edit. The course every ${STEP} m from upstream,
 * five numbers each: x, z, the water's height, and its width to the left and to the right of the way it runs. Heights in metres above sea level,
 * from Kartverket's dtm1 (CC BY 4.0); the outline of the water and the bridges from OpenStreetMap (ODbL).
 */
export const COURSE: readonly number[] = [${num(course, (p, i) => `${r1(p[0])}, ${r1(p[1])}, ${r2(water[i])}, ${r1(wl[i])}, ${r1(wr[i])}`)}];
/** The height of the water's edge to the left and to the right, two numbers per point of the course. */
export const EDGES: readonly number[] = [${num(course, (_, i) => `${r2(edge(i, 1))}, ${r2(edge(i, -1))}`)}];
/** The land beside the water every ${G} m from (${X0}, ${Z0}), in centimetres: rows of z, each "j i0 heights from i0 on". Elsewhere the map's own. */
export const GRID = { x0: ${X0}, z0: ${Z0}, step: ${G}, rows: \`
${runs.map((r) => `${r.j} ${r.i0} ${r.v.map((v) => Math.round(v * 100)).join(' ')}`).join('\n')}
\` };
/** The map's land just past its two ends: under Sannerbrua, and over the culvert at Vaterland. */
export const ENDS = [${[[0, 1, -1], [course.length - 1, course.length - 2, 1]].map(([i, k]) => { const ux = course[i][0] - course[k][0], uz = course[i][1] - course[k][1], l = Math.hypot(ux, uz); return r2(map(course[i][0] + (ux / l) * 3, course[i][1] + (uz / l) * 3)); }).join(', ')}] as const;
/** Squares of finer land along it, x0, z0, x1, z1. */
export const BANDS: readonly (readonly [number, number, number, number])[] = [${bands.map((b) => `[${b.join(', ')}]`).join(', ')}];
/** The bridges over it: line across with the height of the road, half the width, whether only for people on foot, whether the tram crosses it, and the room under it at the middle. */
export const BRIDGES: readonly { id: number; name: string; line: readonly (readonly [number, number, number])[]; half: number; foot: boolean; tram: boolean; arch: boolean; clear: number }[] = [
${decks.map((d) => `  { id: ${d.id}, name: '${d.name}', line: [${d.line.map((p) => `[${p.join(', ')}]`).join(', ')}], half: ${d.half}, foot: ${d.foot}, tram: ${d.tram}, arch: ${d.arch}, clear: ${d.clear} },`).join('\n')}
];
`);
console.log(`${course.length} points, ${spots.length} spots in ${runs.length} runs, ${bands.length} bands, ${decks.length} bridges`);
for (const d of decks) console.log(d.id, d.name.padEnd(18), 'half', d.half, 'foot', d.foot, 'tram', d.tram, 'arch', d.arch, 'clear', d.clear, JSON.stringify(d.line[0]), JSON.stringify(d.line.at(-1)));
const falls = []; for (let i = 1; i < water.length; i++) if (water[i - 1] - water[i] > FALL) falls.push(`${i} ${course[i].map(r1)} ${r2(water[i - 1])}->${r2(water[i])}`);
console.log('falls', falls.join(' | '));
