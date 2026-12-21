// The city around the tracks, cut into 500 m chunks.
import { tileOf } from './geo.mjs';
import { area, inside, underground } from './osm.mjs';
import { LINKS, along, wallColour } from './places.mjs';
import { WIDTH, aside, middles } from './widths.mjs';

const SIZE = 500, N = 50, G = SIZE / N; // chunk size, grid cells per chunk side, grid spacing
const REACH = 300; // how far from the track the world is built, as far as there is map data (PLACES come on top)
const SURE = 140; // within this distance a chunk always exists
const FLAT = 16, BLEND = 45; // terrain is at rail level within FLAT metres, untouched beyond BLEND
const NARROW = 5.5; // streets below this say so, as they would be taken for drives
const SUNK = 0.35; // the ground inside a depot site lies this far below the rails
const BED = 0.02; // and beside the metro's, which lie on ballast
const COVER = 7.7; // the least ground over the rails of the metro's tunnels, which their tube's lid stays under
const SHOULDER = 0.08; // how steeply that ground falls off beside the tube where a street goes over it
const r1 = (v) => Math.round(v * 10) / 10;
const flat = (pts) => pts.flatMap(([x, z]) => [r1(x), r1(z)]);

/** Kartverket's 50 m grid, with gaps filled from the nearest known heights. */
export function heightGrid({ x0, z0, step, nx, nz, grid, track = [] }) {
  const known = grid.map((v) => v != null), full = grid.map((v) => v ?? 0);
  let edge = [];
  const seen = [...known];
  known.forEach((k, i) => { if (k) edge.push(i); });
  while (edge.length) { // grow outwards ring by ring
    const next = new Map();
    for (const i of edge) {
      const x = i % nx, z = (i - x) / nx;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const p = x + a, q = z + b, j = q * nx + p;
        if (p < 0 || q < 0 || p >= nx || q >= nz || seen[j]) continue;
        const s = next.get(j) ?? [0, 0];
        s[0] += full[i]; s[1]++; next.set(j, s);
      }
    }
    for (const [j, [sum, n]] of next) { full[j] = sum / n; seen[j] = true; }
    edge = [...next.keys()];
  }
  const cell = (x, z) => {
    const fx = Math.max(0, Math.min(nx - 1.001, (x - x0) / step)), fz = Math.max(0, Math.min(nz - 1.001, (z - z0) / step));
    return [Math.floor(fx), Math.floor(fz), fx % 1, fz % 1];
  };
  return {
    track,
    at(x, z) { const [a, b, u, v] = cell(x, z), i = b * nx + a; return (full[i] * (1 - u) + full[i + 1] * u) * (1 - v) + (full[i + nx] * (1 - u) + full[i + nx + 1] * u) * v; },
    covered(x, z) { const [a, b] = cell(x, z), i = b * nx + a; return known[i] && known[i + 1] && known[i + nx] && known[i + nx + 1]; },
  };
}

// ---------- sea ----------
/** OSM coastlines keep water on their right (z points south, so right of (dx, dz) is (-dz, dx)). */
function coastline(index, geo) {
  const chains = [...index.values()].filter((e) => e.type === 'way' && e.tags?.natural === 'coastline').map((e) => [...e.nodes]);
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < chains.length && !again; i++) {
      const a = chains[i];
      if (a[0] === a.at(-1)) continue;
      const j = chains.findIndex((c, k) => k !== i && c[0] === a.at(-1) && c[0] !== c.at(-1));
      if (j >= 0) { a.push(...chains[j].slice(1)); chains.splice(j, 1); again = true; }
    }
  }
  return chains.map((nodes) => geo.line({ nodes }));
}

/** Sea polygons inside the box [x0, x1] x [z0, z1]. */
function seaIn(coast, x0, z0, x1, z1) {
  const w = x1 - x0, h = z1 - z0, round = 2 * (w + h);
  const within = ([x, z]) => x > x0 && x < x1 && z > z0 && z < z1;
  const rim = ([x, z]) => { // distance clockwise (on the map) round the box from its north-west corner
    const d = [Math.abs(z - z0), Math.abs(x - x1), Math.abs(z - z1), Math.abs(x - x0)], k = d.indexOf(Math.min(...d));
    return [x - x0, w + (z - z0), w + h + (x1 - x), 2 * w + h + (z1 - z)][k];
  };
  const corners = [[0, [x0, z0]], [w, [x1, z0]], [w + h, [x1, z1]], [2 * w + h, [x0, z1]]];
  const pieces = [], islands = [];
  let nearest = { d: Infinity, lean: 0, wet: false };
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  for (const c of coast) {
    const closed = c[0][0] === c.at(-1)[0] && c[0][1] === c.at(-1)[1];
    const bx = c.reduce((q, [x, z]) => [Math.min(q[0], x), Math.max(q[1], x), Math.min(q[2], z), Math.max(q[3], z)], [Infinity, -Infinity, Infinity, -Infinity]);
    if (bx[1] < x0 - 800 || bx[0] > x1 + 800 || bx[3] < z0 - 800 || bx[2] > z1 + 800) continue;
    let now = within(c[0]) && !closed ? [c[0]] : null, head = within(c[0]) && closed ? [c[0]] : null;
    const first = head;
    if (first) now = null;
    let cur = first ?? now;
    for (let i = 1; i < c.length; i++) {
      const [a, b] = [c[i - 1], c[i]], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
      if (!l2) continue;
      const t = Math.max(0, Math.min(1, ((mx - a[0]) * dx + (mz - a[1]) * dz) / l2)), d = Math.hypot(mx - a[0] - t * dx, mz - a[1] - t * dz);
      const cross = dx * (mz - a[1]) - dz * (mx - a[0]), lean = Math.abs(cross) / Math.sqrt(l2);
      // At a corner two segments are equally near; the one faced more squarely tells the side.
      if (d < nearest.d - 1e-6 || (d < nearest.d + 1e-6 && lean > nearest.lean)) nearest = { d, lean, wet: cross > 0 };
      let lo = 0, hi = 1; // clip the segment to the box
      for (const [p, q] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dz, a[1] - z0], [dz, z1 - a[1]]]) {
        if (p === 0) { if (q <= 0) hi = -1; } else if (p < 0) lo = Math.max(lo, q / p); else hi = Math.min(hi, q / p);
      }
      if (lo >= hi) { cur = null; continue; }
      const at = (k) => [a[0] + k * dx, a[1] + k * dz];
      if (lo > 0 || !cur) cur = [at(lo)];
      cur.push(hi < 1 ? at(hi) : b);
      if (hi < 1 || i === c.length - 1 || !within(b)) { if (cur !== first || !closed) pieces.push(cur); else if (hi < 1 || !within(b)) head = cur; if (cur === first && closed && i === c.length - 1 && within(b)) { islands.push(cur); head = null; } if (hi < 1 || !within(b)) cur = null; }
    }
    if (head && head.length > 1 && !islands.includes(head)) { // closed ring that started inside the box: join its two ends
      const tail = pieces.find((p) => p !== head && p.at(-1)[0] === head[0][0] && p.at(-1)[1] === head[0][1]);
      if (tail) tail.push(...head.slice(1)); else pieces.push(head);
    }
  }
  const whole = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  if (islands.length && w > 20) { // a ring cannot have a hole, so split the box through the island
    const xs = islands[0].map((p) => p[0]), zs = islands[0].map((p) => p[1]), cut = (Math.min(...xs) + Math.max(...xs)) / 2 + 0.013, cuz = (Math.min(...zs) + Math.max(...zs)) / 2 + 0.013;
    return w >= h ? [...seaIn(coast, x0, z0, cut, z1), ...seaIn(coast, cut, z0, x1, z1)] : [...seaIn(coast, x0, z0, x1, cuz), ...seaIn(coast, x0, cuz, x1, z1)];
  }
  if (!pieces.length) return nearest.wet ? [whole] : [];
  for (const p of pieces) { // coast that stops inside the box (not downloaded further): carry it straight on
    const out = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(...[[dx, x0, x1, b[0]], [dz, z0, z1, b[1]]].map(([d, lo, hi, v]) => (d > 0 ? (hi - v) / d : d < 0 ? (lo - v) / d : Infinity))); return [b[0] + t * dx, b[1] + t * dz]; };
    if (within(p.at(-1))) p.push(out(p.at(-2), p.at(-1)));
    if (within(p[0])) p.unshift(out(p[1], p[0]));
  }
  const left = pieces.map((p) => ({ p, from: rim(p[0]), to: rim(p.at(-1)) })), rings = [];
  while (left.length) {
    const start = left.pop(), ring = [...start.p];
    for (let cur = start; ;) { // water is on the right, so from each exit walk clockwise to the next entry
      const gap = (q) => (q.from - cur.to + round) % round;
      const next = [start, ...left].sort((a, b) => gap(a) - gap(b))[0], reach = gap(next);
      ring.push(...corners.map(([s, c]) => [(s - cur.to + round) % round, c]).filter(([s]) => s < reach).sort((a, b) => a[0] - b[0]).map((q) => q[1]));
      if (next === start) break;
      ring.push(...next.p); left.splice(left.indexOf(next), 1); cur = next;
    }
    if (ring.length > 2 && area(ring) > 1) rings.push(ring);
  }
  return rings;
}

// ---------- clipping ----------
function clipRing(ring, x0, z0, x1, z1) {
  let out = ring;
  for (const [k, v, s] of [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]]) {
    const src = out; out = [];
    src.forEach((b, i) => {
      const a = src[(i + src.length - 1) % src.length], ia = (a[k] - v) * s >= 0, ib = (b[k] - v) * s >= 0;
      if (ia !== ib) { const t = (v - a[k]) / (b[k] - a[k]); out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); }
      if (ib) out.push(b);
    });
    if (!out.length) return out;
  }
  return out;
}
/** The stretches of a line that pass through the box. */
function clipLine(pts, x0, z0, x1, z1) {
  const out = [];
  let cur = null;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    let lo = 0, hi = 1;
    const dx = b[0] - a[0], dz = b[1] - a[1];
    for (const [p, q] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dz, a[1] - z0], [dz, z1 - a[1]]]) {
      if (p === 0) { if (q < 0) hi = -1; } else if (p < 0) lo = Math.max(lo, q / p); else hi = Math.min(hi, q / p);
    }
    if (lo > hi) { cur = null; continue; }
    if (!cur) out.push((cur = [a]));
    cur.push(b);
  }
  return out;
}

/** Buildings by the tracks whose real height OSM only gives for their parts, and the two that lie under the bridge of Nylandsveien, by way id, in metres. */
const HEIGHTS = { 621094377: 29, 621094376: 29, 1255962939: 5, 1030903481: 4.4, 646643338: 2.4 };
/** Height of a building over the ground: as mapped, else from its storeys, else guessed from its size. */
export const heightOf = ({ id, tags: t }, size) => { const levels = parseFloat(t['building:levels']); return HEIGHTS[id] ?? (parseFloat(t.height) || (levels ? levels * 3.3 + 1.2 : size < 60 ? 3 : size < 180 ? 7 : 15)); };

/** What a list of houses (storo.mjs and its like) says of a front, see `buildings` in src/map.ts: tags f, g, gc, r, rs, rc and b with `x:` before them. */
const fine = (t) => Object.fromEntries(['f', 'g', 'r', 'rs', 'gc', 'rc', 'b', 't'].filter((k) => t[`x:${k}`]).map((k) => { const v = t[`x:${k}`]; return [k, k === 't' ? JSON.parse(v) : k === 'b' ? v.split(',').map((q) => (q[0] === '#' ? q : +q)) : /c$/.test(k) ? v : +v]; }));

export function buildWorld({ osm: { index, tiles: downloaded }, geo, edges, heights, skip, yards, cellars = [], low = new Set(), ways = new Map(), houses = [] }) {
  const { line, polygons, closed } = geo, notes = [];
  // Distance to the track on a 10 m raster: good enough to decide what belongs to the world.
  const samples = [];
  // The metro's tunnels lie deep under the town: they need their chunks to be drawn in, but no town around them of their own. Where the
  // scenery models the metro by hand (`own`), it makes its own ground too; just beyond, the ground goes down a little more, as the scenery's
  // does under its rails.
  const own = (e, k, by = 0) => { for (let i = 0; i < (e.own?.length ?? 0); i += 2) if (k >= e.own[i] - by && k <= e.own[i + 1] + by) return true; return false; };
  // Where the metro lies in a cutting (CUTTING in tools/metro.mjs) the land beside keeps its own height, and the walls go down to the rails.
  const walled = (e, k) => { for (let i = 0; i < (e.cut?.length ?? 0); i += 2) if (k >= e.cut[i] && k <= e.cut[i + 1]) return true; return false; };
  edges.forEach((e, i) => e.xz.forEach(([x, z], k) => samples.push({ x, z, y: e.y[k], e: i, k, deep: e.third && (e.tunnel || own(e, k)), bed: e.third ? (own(e, k, 10) ? 0.07 : BED) : 0, cut: walled(e, k) })));
  const key = (i, j) => (i + 4096) * 8192 + (j + 4096);
  const places = along(10);
  const street = new Map(); // grid point -> distance to the nearest track outside the depots
  const surface = new Map(), at = (c) => [...edges.flatMap((e) => e.xz.map((p) => p[c])), ...places.map((p) => (c ? p.z : p.x))];
  const lo = [0, 1].map((c) => Math.floor(at(c).reduce((a, v) => Math.min(a, v)) / G) - 40), hi = [0, 1].map((c) => Math.ceil(at(c).reduce((a, v) => Math.max(a, v)) / G) + 40);
  const wide = hi[0] - lo[0] + 1, raster = new Float32Array(wide * (hi[1] - lo[1] + 1)).fill(Infinity);
  const main = new Float32Array(raster.length).fill(Infinity); // the same to the streets in PLACES
  const R = Math.ceil((REACH + 10) / G);
  for (const s of samples) {
    const ci = Math.round(s.x / G), cj = Math.round(s.z / G);
    if (s.deep) continue;
    const less = edges[s.e].third ? REACH / 2 : 0; // the town round the metro out in the open is only that next to it: the map must stay small
    if (s.k % 4 === 0 || s.k === edges[s.e].xz.length - 1) for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) {
      const d = Math.hypot((ci + a) * G - s.x, (cj + b) * G - s.z) + less;
      const q = (cj + b - lo[1]) * wide + ci + a - lo[0];
      if (d < raster[q]) raster[q] = d;
    }
    if (edges[s.e].tunnel || edges[s.e].bridge || s.cut) continue;
    for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) {
      const d = Math.hypot((ci + a) * G - s.x, (cj + b) * G - s.z), k = key(ci + a, cj + b);
      if (d < BLEND && d < (surface.get(k)?.d ?? Infinity)) surface.set(k, { d, s });
      if (!edges[s.e].depot && d < (street.get(k) ?? 20)) street.set(k, d);
    }
  }
  const read = (grid, [x, z]) => { const i = Math.round(x / G), j = Math.round(z / G); return i < lo[0] || j < lo[1] || i > hi[0] || j > hi[1] ? Infinity : grid[(j - lo[1]) * wide + i - lo[0]]; };
  const toTrack = (p) => read(raster, p), town = raster.slice();
  for (const { x, z, reach, all } of places) { // `reach` metres from such a street count as REACH metres from the track
    const ci = Math.round(x / G), cj = Math.round(z / G), r = Math.ceil((reach + 10) / G);
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
      const d = Math.hypot((ci + a) * G - x, (cj + b) * G - z), q = (cj + b - lo[1]) * wide + ci + a - lo[0];
      if (d < main[q] || all) main[q] = all ? 0 : d;
      if (d + REACH - reach < town[q]) town[q] = d + REACH - reach;
    }
  }
  const dist = (p) => read(town, p);
  const closest = (pts) => { let d = Infinity; for (const p of pts) d = Math.min(d, dist(p)); return d; };
  const closestAlong = (pts) => { let d = closest(pts); for (let i = 1; i < pts.length && d > REACH; i++) { const [a, b] = [pts[i - 1], pts[i]], n = Math.min(60, Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / 40)); for (let k = 1; k < n; k++) d = Math.min(d, dist([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n])); } return d; };

  // ---------- chunks ----------
  const reached = new Set(), maybe = new Set(), deep = new Set();
  for (const s of samples) {
    const ci = Math.floor(s.x / SIZE), cj = Math.floor(s.z / SIZE);
    if (s.deep) { for (const [a, b] of [[0, 0], [-100, 0], [100, 0], [0, -100], [0, 100]]) deep.add(`${Math.floor((s.x + a) / SIZE)}_${Math.floor((s.z + b) / SIZE)}`); continue; }
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      const d = Math.hypot(Math.max(i * SIZE - s.x, 0, s.x - (i + 1) * SIZE), Math.max(j * SIZE - s.z, 0, s.z - (j + 1) * SIZE));
      if (d <= SURE) reached.add(`${i}_${j}`); else if (d <= REACH) maybe.add(`${i}_${j}`);
    }
  }
  const have = new Set(downloaded);
  for (const k of maybe) { // further out only where tiles were downloaded
    const [i, j] = k.split('_').map(Number);
    let all = 0, known = 0;
    for (let x = i * SIZE + 25; x < (i + 1) * SIZE; x += 50) for (let z = j * SIZE + 25; z < (j + 1) * SIZE; z += 50) if (toTrack([x, z]) <= REACH) { all++; if (have.has(tileOf(x, z))) known++; }
    if (known > 0.6 * all) reached.add(k);
  }
  for (const { x, z, reach } of places) for (let i = Math.floor((x - reach) / SIZE); i <= Math.floor((x + reach) / SIZE); i++) for (let j = Math.floor((z - reach) / SIZE); j <= Math.floor((z + reach) / SIZE); j++) {
    if (Math.hypot(Math.max(i * SIZE - x, 0, x - (i + 1) * SIZE), Math.max(j * SIZE - z, 0, z - (j + 1) * SIZE)) <= reach) reached.add(`${i}_${j}`);
  }
  const bare = new Set([...deep].filter((k) => !reached.has(k))); // only the ground over a tunnel, for the tunnel to be drawn in
  for (const k of bare) reached.add(k);
  const coast = coastline(index, geo), chunks = new Map(), wetRings = new Map();
  for (const k of [...reached].sort()) {
    const [i, j] = k.split('_').map(Number), x = i * SIZE, z = j * SIZE;
    chunks.set(k, { terrain: { n: N, h: [] }, buildings: [], roads: [], areas: [], sea: seaIn(coast, x, z, x + SIZE, z + SIZE).map((r) => flat(r)), trees: [] });
  }

  // ---------- terrain: 10 m grid, one global function so neighbouring chunks agree ----------
  const wet = (x, z) => {
    const i = Math.floor(x / SIZE), j = Math.floor(z / SIZE), k = `${i}_${j}`;
    if (!wetRings.has(k)) wetRings.set(k, seaIn(coast, i * SIZE - 1.37, j * SIZE - 1.37, (i + 1) * SIZE + 1.37, (j + 1) * SIZE + 1.37));
    return wetRings.get(k).some((r) => inside([x, z], r));
  };
  const memo = new Map();
  // Shops one can walk into are cut into the slope: every grid point around their floor is kept below it.
  cellars = cellars.map(({ ring, y }) => {
    const corners = new Set(), [a, b] = [0, 1].map((c) => [Math.floor(Math.min(...ring.map((p) => p[c])) / G), Math.floor(Math.max(...ring.map((p) => p[c])) / G)]);
    for (let i = a[0]; i <= a[1]; i++) for (let j = b[0]; j <= b[1]; j++) if (ring.some(([x, z]) => Math.floor(x / G) === i && Math.floor(z / G) === j)) for (const o of [0, 1]) for (const q of [0, 1]) corners.add(key(i + o, j + q));
    return { corners, y };
  });
  const sunk = (x, z) => yards.some((r) => inside([x, z], r)); // src/world/depots.ts lays its own paving over mapped depot sites
  const railAt = (s, x, z) => { // rail height beside the nearest sample, between it and its neighbour
    const e = edges[s.e];
    let best = { d: Infinity, y: s.y };
    for (const o of [-1, 1]) {
      const q = e.xz[s.k + o];
      if (!q) continue;
      const dx = q[0] - s.x, dz = q[1] - s.z, t = Math.max(0, Math.min(1, ((x - s.x) * dx + (z - s.z) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - s.x - t * dx, z - s.z - t * dz);
      if (d < best.d) best = { d, y: s.y + t * (e.y[s.k + o] - s.y) };
    }
    return best.y - s.bed;
  };
  const ground = (i, j) => {
    const k = key(i, j);
    if (memo.has(k)) return memo.get(k);
    const x = i * G, z = j * G, n = surface.get(k);
    let h = Math.max(0.8, heights.at(x, z));
    if ((!n || n.d > 12) && wet(x, z)) h = -3;
    else if (n) {
      const between = (a, b) => Math.max(0, Math.min(1, (n.d - a) / (b - a))), fine = heights.near?.(x, z), w = fine?.w ?? 0;
      const f = between(FLAT, BLEND) * (1 - w) + (w && between(...fine.rail) * w); // where the land is known well, banks and walls stand close to the rails
      h = railAt(n.s, x, z) * (1 - f) + h * f;
    }
    if (sunk(x, z) && (street.get(k) ?? 20) > 14) h -= SUNK;
    for (const c of cellars) if (c.corners.has(k)) h = Math.min(h, c.y);
    h = Math.round(h * 100);
    memo.set(k, h);
    return h;
  };
  // A 10 m grid cannot follow every curve on a slope by itself: nudge the points around the rails until the ground between them fits.
  const open = samples.filter((s) => !edges[s.e].tunnel && !edges[s.e].bridge && !s.deep), spots = [];
  for (const s of open) {
    if (s.cut) continue;
    const q = edges[s.e].xz, a = q[Math.max(0, s.k - 1)], b = q[Math.min(q.length - 1, s.k + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    const low = edges[s.e].depot && sunk(s.x, s.z) ? ((street.get(key(Math.round(s.x / G), Math.round(s.z / G))) ?? 20) > 16 ? SUNK : 0.1) : s.bed;
    for (const o of [-2, 0, 2]) spots.push([s.x - (dz / l) * o, s.z + (dx / l) * o, (s.y - low) * 100]);
  }
  // Over the metro's tunnels the ground lies at least as high as the top of their tube (LID in src/world/tracks.ts), so that none stands on it
  // as a concrete box: by the portals, where the ground is that of the open track, and over a short tunnel under a road the map draws on the
  // ground. It is heaped up over the tube, but not within reach of track in the open, nor near the trams'.
  const cell20 = (x, z) => `${Math.floor(x / 20)},${Math.floor(z / 20)}`, opens = new Map();
  for (const s of open) { const c = cell20(s.x, s.z); if (!opens.has(c)) opens.set(c, []); opens.get(c).push(s); }
  // Nor under the houses of their own, which stand on the ground as it was (landmarks in network.json).
  const boxes = houses.map((r) => [Math.min(...r.map((p) => p[0])) - 25, Math.min(...r.map((p) => p[1])) - 25, Math.max(...r.map((p) => p[0])) + 25, Math.max(...r.map((p) => p[1])) + 25]);
  /** How far it is to the metro's track in the open; 0 where the ground must stay as it is. */
  const clear = (x, z) => {
    if (boxes.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) return 0;
    let d = Infinity;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const o of opens.get(cell20(x + a * 20, z + b * 20)) ?? []) {
      const r = Math.hypot(o.x - x, o.z - z);
      if (!edges[o.e].third && r < 30) return 0;
      d = Math.min(d, r);
    }
    return d;
  };
  const streets = new Map(); // the places' streets, by 20 m cells, near enough to look up
  for (const p of along(5)) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const c = cell20(p.x + a * 20, p.z + b * 20); if (!streets.has(c)) streets.set(c, []); streets.get(c).push(p); }
  for (const s of samples) {
    const e = edges[s.e];
    if (!e.third || !e.tunnel || own(e, s.k, 10) || s.k % 2) continue;
    // Past a portal the ground climbs as a steep bank over the tube, which stands out of it as a box for the first few metres.
    const d = clear(s.x, s.z), street = streets.get(cell20(s.x, s.z))?.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 40), cover = Math.min(COVER, d - 14);
    if (d < 17) continue;
    const q = e.xz, a = q[Math.max(0, s.k - 1)], b = q[Math.min(q.length - 1, s.k + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    for (const o of [-3, 0, 3]) spots.push([s.x - (dz / l) * o, s.z + (dx / l) * o, (s.y + cover) * 100, true]);
    // Where a street of the places runs over it (Sørkedalsveien by the portal at Volvat), the heap slopes off gently either side, so the
    // street climbs over it rather than up a step.
    if (street) {
      for (let o = 7; o <= 43; o += 6) for (const side of [-1, 1]) spots.push([s.x - (dz / l) * o * side, s.z + (dx / l) * o * side, (s.y + cover - SHOULDER * (o - 3)) * 100, true]);
    }
  }
  for (let round = 0; round < 260; round++) for (const [x, z, y, least] of spots) {
    const i = Math.floor(x / G), j = Math.floor(z / G), u = x / G - i, v = z / G - j, w = u + v < 1 ? [1 - u - v, u, v, 0] : [0, 1 - v, 1 - u, u + v - 1]; // the two triangles that get drawn
    const err = y - (ground(i, j) * w[0] + ground(i + 1, j) * w[1] + ground(i, j + 1) * w[2] + ground(i + 1, j + 1) * w[3]);
    if (least && err <= 0) continue;
    // First fit all, then only the worst. Ground over the rails is worse than under them, as they stand up 5 cm.
    // Where two tracks side by side differ in height neither can be had, and the last rounds only see to it that no rail is covered.
    if (err > (round < 30 ? -1 : round < 200 ? -3 : -8) && err < (round < 30 ? 1 : round < 200 ? 9 : 16)) continue;
    const f = (0.5 * err) / (w[0] ** 2 + w[1] ** 2 + w[2] ** 2 + w[3] ** 2);
    [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].forEach(([a, b], c) => memo.set(key(a, b), ground(a, b) + f * w[c]));
  }
  for (const [k, h] of memo) memo.set(k, Math.floor(h));
  for (const [k, c] of chunks) {
    const [i, j] = k.split('_').map(Number);
    for (let b = 0; b <= N; b++) for (let a = 0; a <= N; a++) c.terrain.h.push(ground(i * N + a, j * N + b));
  }
  const height = (x, z) => { const i = Math.floor(x / G), j = Math.floor(z / G), u = x / G - i, v = z / G - j; return ((ground(i, j) * (1 - u) + ground(i + 1, j) * u) * (1 - v) + (ground(i, j + 1) * (1 - u) + ground(i + 1, j + 1) * u) * v) / 100; };

  // ---------- city ----------
  const into = (pts, margin, put) => { // calls put for every chunk the bounding box touches
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    for (let i = Math.floor((Math.min(...xs) - margin) / SIZE); i <= Math.floor((Math.max(...xs) + margin) / SIZE); i++)
      for (let j = Math.floor((Math.min(...zs) - margin) / SIZE); j <= Math.floor((Math.max(...zs) + margin) / SIZE); j++) {
        const c = chunks.get(`${i}_${j}`);
        if (c) put(c, [i * SIZE - margin, j * SIZE - margin, (i + 1) * SIZE + margin, (j + 1) * SIZE + margin]);
      }
  };
  const tiles = new Map();
  for (const s of open) { const k = key(Math.floor(s.x / 20), Math.floor(s.z / 20)); if (!tiles.has(k)) tiles.set(k, []); tiles.get(k).push(s); }
  const trackIn = (ring) => { // does a surface track run through this outline?
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
    for (let i = Math.floor(Math.min(...xs) / 20); i <= Math.floor(Math.max(...xs) / 20); i++) for (let j = Math.floor(Math.min(...zs) / 20); j <= Math.floor(Math.max(...zs) / 20); j++)
      for (const s of tiles.get(key(i, j)) ?? []) if (inside([s.x, s.z], ring)) return true;
    return false;
  };
  const areas = [];
  let through = 0, total = 0;
  for (const e of index.values()) {
    const t = e.tags;
    if (e.type === 'way' && low.has(e.id)) { const pts = line(e); into(pts, 15, (c, box) => { for (const p of clipLine(pts, ...box)) (c.low ??= []).push({ t: 'r', w: parseFloat(t.width), p: flat(p), o: 1 }); }); continue; }
    if (!t || underground(t)) continue;
    if (e.type === 'node') {
      if (t.natural !== 'tree') continue;
      const [x, z] = geo.pos(e.id);
      if (dist([x, z]) > REACH) continue;
      let d = Infinity;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const s of tiles.get(key(Math.floor(x / 20) + a, Math.floor(z / 20) + b)) ?? []) d = Math.min(d, Math.hypot(s.x - x, s.z - z));
      if (d > 2.6) chunks.get(`${Math.floor(x / SIZE)}_${Math.floor(z / SIZE)}`)?.trees.push(r1(x), r1(z));
      continue;
    }
    if (t.building && t.building !== 'no' && t.building !== 'roof' && !t.indoor && !(t.building === 'corridor' && t['building:min_level']) && !skip.has(e.id)) for (const { outer, holes } of polygons(e)) {
      const size = area(outer);
      if (size < 12 || closest(outer) > REACH) continue;
      if (trackIn(outer) && !holes.length) { through++; notes.push(`building ${e.type} ${e.id} left out: a track runs through it`); continue; }
      const h = heightOf(e, size);
      const office = /office|commercial|retail|civic|public|hotel|government|university|train_station/.test(t.building) || !!t.office;
      const pts = outer.slice(0, -1), first = pts.findIndex((p) => chunks.has(`${Math.floor(r1(p[0]) / SIZE)}_${Math.floor(r1(p[1]) / SIZE)}`));
      if (first < 0) continue;
      const p = [...pts.slice(first), ...pts.slice(0, first)]; // start in a chunk that exists
      chunks.get(`${Math.floor(r1(p[0][0]) / SIZE)}_${Math.floor(r1(p[0][1]) / SIZE)}`).buildings.push({
        p: flat(p), o: holes.map((q) => flat(q.slice(0, -1))), h: r1(h), k: size < 60 ? 2 : office ? 1 : 0, ...fine(t), c: /^#[0-9a-f]{6}$/i.test(t['building:colour'] ?? '') ? t['building:colour'] : !office && t.building === 'apartments' ? wallColour(outer, h) : undefined,
      });
      total++;
    }
    if (t.highway && e.type === 'way' && !(closed(e) && t.area === 'yes')) {
      const lane = ways.get(e.id), w = lane?.w ?? (parseFloat(t.width) || WIDTH[t.highway.replace('_link', '')]), pts = lane ? aside(line(e), lane) : line(e), crossing = t.footway === 'crossing';
      const road = crossing ? t['crossing:markings'] !== 'no' && pts.some((p) => toTrack(p) < 60 || read(main, p) < 60) && { t: 'x', w: 3, ...(/^(unmarked|informal|no)$/.test(t.crossing) && !t['crossing:markings'] && t.crossing_ref !== 'zebra' && { u: 1 }) }
        : w && { t: /footway|path|cycleway|steps|pedestrian/.test(t.highway) ? 'f' : 'r', w, ...(lane && w < NARROW && { k: 1 }), ...(lane && middles(lane) && { l: middles(lane) }), ...(lane && /^(sett|cobblestone|unhewn_cobblestone)/.test(t.surface ?? '') && { q: 1 }) };
      if (road && pts.length > 1 && (closestAlong(pts) <= REACH || LINKS.has(e.id))) into(pts, 15, (c, box) => { const way = road.t !== 'r' ? 0 : t.oneway === '-1' ? -1 : t.oneway === 'yes' || t.junction === 'roundabout' || t.junction === 'circular' ? 1 : 0;
        for (const p of clipLine(pts, ...box)) c.roads.push({ ...road, p: flat(way < 0 ? [...p].reverse() : p), ...(way && { o: 1 }) }); });
    }
    const kind = t.natural === 'water' ? 'w'
      : /^(park|garden)$/.test(t.leisure) || /^(grass|cemetery|flowerbed|village_green|meadow)$/.test(t.landuse) ? 'g'
      : /^(wood|scrub)$/.test(t.natural) || t.landuse === 'forest' ? 'f'
      : t.leisure === 'pitch' || t.leisure === 'playground' ? 's'
      : (t.highway === 'pedestrian' || t.man_made === 'pier' || t.place === 'square') ? 'p' : null;
    if (kind) for (const { outer, holes } of polygons(e)) areas.push({ kind, outer: outer.slice(0, -1), holes: holes.map((h) => h.slice(0, -1)), size: area(outer) });
  }
  areas.sort((a, b) => b.size - a.size); // big first, so details are painted on top
  for (const { kind, outer, holes } of areas) into(outer, 15, (c, box) => {
    const p = clipRing(outer, ...box);
    if (p.length > 2 && area(p) > 1) c.areas.push({ t: kind, p: flat(p), o: holes.map((h) => clipRing(h, ...box)).filter((h) => h.length > 2).map((h) => flat(h)) });
  });

  // A tree that stands just inside a kerb stands just behind it. One further out would be run over, and is none.
  for (const c of chunks.values()) {
    const lanes = c.roads.filter((r) => r.t === 'r'), from = (x, z, r) => { let best; for (let i = 3; i < r.p.length; i += 2) { const a = r.p[i - 3], b = r.p[i - 2], ux = r.p[i - 1] - a, uz = r.p[i] - b, t = Math.max(0, Math.min(1, ((x - a) * ux + (z - b) * uz) / (ux * ux + uz * uz || 1))), d = Math.hypot(a + ux * t - x, b + uz * t - z); if (!best || d < best.d) best = { d, x: a + ux * t, z: b + uz * t }; } return best; };
    const keep = [];
    for (let i = 0; i < c.trees.length; i += 2) {
      let x = c.trees[i], z = c.trees[i + 1]; const deep = () => { for (const r of lanes) { const q = from(x, z, r), over = r.w / 2 + 0.35 - q.d; if (over > 0.05) return { q, over }; } };
      const at = deep(); if (at) { const { q, over } = at; if (over > 2.5 || q.d < 0.5) continue; x = r1(x + ((x - q.x) / q.d) * over); z = r1(z + ((z - q.z) / q.d) * over); if (deep() || toTrack([x, z]) < 2.6) continue; }
      keep.push(x, z);
    }
    c.trees = keep;
  }

  // How well does the 10 m grid follow the rails?
  const gaps = open.filter((s) => !s.cut && !(edges[s.e].depot && sunk(s.x, s.z))).map((s) => height(s.x, s.z) - s.y + s.bed).sort((a, b) => a - b);
  notes.push(`${total} buildings, ${through} left out; ground against rail: ${gaps[0].toFixed(2)} to ${gaps.at(-1).toFixed(2)} m, 1 % ${gaps[Math.floor(gaps.length * 0.01)].toFixed(2)}, 99 % ${gaps[Math.floor(gaps.length * 0.99)].toFixed(2)}`);
  return { chunks, bare, chunkSize: SIZE, notes, height, groundUnder: (ring) => Math.min(...ring.map(([x, z]) => height(x, z))) };
}
