// The city around the tracks, cut into 500 m chunks.
import { tileOf } from './geo.mjs';
import { ROADS } from './bogstad.mjs';
import { thin } from './greenery.mjs';
import { area, inside, underground } from './osm.mjs';
import { LINKS, PLACES, along, wallColour } from './places.mjs';
import { writeFileSync } from 'node:fs';
import { WIDTH, aside, middles } from './widths.mjs';
import { bedSpots, clearRails, gentleStreets, liftRails, noPeaks, carRoads, lifts, profiles, refit } from './roadbed.mjs';

const SIZE = 500, N = 50, G = SIZE / N; // chunk size, grid cells per chunk side, grid spacing
const REACH = 300; // how far from the track the world is built, as far as there is map data (PLACES come on top)
const SURE = 140; // within this distance a chunk always exists
const FLAT = 16, BLEND = 45; // terrain is at rail level within FLAT metres, untouched beyond BLEND
const NARROW = 5.5; // streets below this say so, as they would be taken for drives
const SUNK = 0.35; // the ground inside a depot site lies this far below the rails
const BED = 0.02; // and beside the metro's, which lie on ballast
const LID = 7; // the top of the tunnels' tube over their rails (LID in src/world/tracks.ts), and a little
const COVER = 7.7; // the least ground over the rails of the metro's tunnels, which their tube's lid stays under
const SHOULDER = 0.08; // how steeply that ground falls off beside the tube where a street goes over it
const r1 = (v) => Math.round(v * 10) / 10;
const flat = (pts) => pts.flatMap(([x, z]) => [r1(x), r1(z)]);

/** Kartverket's 50 m grid, with gaps filled from the nearest known heights. */
export function heightGrid({ x0, z0, step, nx, nz, grid, track = [] }) {
  const grown = (grid) => {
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
    return { known, full };
  };
  let { known, full } = grown(grid);
  const cell = (x, z) => {
    const fx = Math.max(0, Math.min(nx - 1.001, (x - x0) / step)), fz = Math.max(0, Math.min(nz - 1.001, (z - z0) / step));
    return [Math.floor(fx), Math.floor(fz), fx % 1, fz % 1];
  };
  return {
    track,
    /** From now on a grid that knows more; what was filled in stays as it was where `keep` says so. */
    learn(more, keep = () => false) { const had = full; ({ known, full } = grown(more.map((v, i) => (v != null && grid[i] == null && keep(x0 + (i % nx) * step, z0 + Math.floor(i / nx) * step) ? had[i] : v)))); },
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
const LIES = 48; // as in src/world/palette.ts
/** How slabs lie in a square: the same as `lie` in src/world/ground.ts, which cannot be read from here. */
export function lie(p) {
  let u = 0, v = 0;
  for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, x = p[j] - p[i], z = p[j + 1] - p[i + 1], a = 4 * Math.atan2(z, x), l = x * x + z * z; u += l * Math.cos(a); v += l * Math.sin(a); }
  return ((Math.round((Math.atan2(v, u) / 4 / Math.PI) * LIES) % LIES) + LIES) % LIES;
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

/** What a list of houses (storo.mjs and its like) says of a front, see `buildings` in src/map.ts: tags f, g, gc, r, rs, rc, y, b, t and s with `x:` before them. */
const fine = (t) => Object.fromEntries(['f', 'g', 'r', 'rs', 'gc', 'rc', 'y', 'b', 't', 's'].filter((k) => t[`x:${k}`]).map((k) => { const v = t[`x:${k}`]; return [k, k === 't' || k === 's' ? JSON.parse(v) : k === 'b' ? v.split(',').map((q) => (q[0] === '#' ? q : +q)) : /c$/.test(k) ? v : +v]; }));

export function buildWorld({ osm: { index, tiles: downloaded }, geo, edges, heights, skip, yards, cellars = [], low = new Set(), ways = new Map(), houses = [], city, more = [], roadHeights }) {
  const { line, polygons, closed } = geo, notes = [];
  // Distance to the track on a 10 m raster: good enough to decide what belongs to the world.
  const samples = [];
  // The metro's tunnels lie deep under the town: they need their chunks to be drawn in, but no town around them of their own. Where the
  // scenery models the metro by hand (`own`), it makes its own ground too; just beyond, the ground goes down a little more, as the scenery's
  // does under its rails.
  const own = (e, k, by = 0) => { for (let i = 0; i < (e.own?.length ?? 0); i += 2) if (k >= e.own[i] - by && k <= e.own[i + 1] + by) return true; return false; };
  // Where the metro lies in a cutting (CUTTING in tools/metro.mjs) the land beside keeps its own height, and the walls go down to the rails.
  const walled = (e, k) => { for (let i = 0; i < (e.cut?.length ?? 0); i += 2) if (k >= e.cut[i] && k <= e.cut[i + 1]) return true; return false; };
  // Nor does it follow the trams' track on a bank of its own over the metro's (tools/bekkestua.mjs).
  const banked = (e, k) => !!e.bank?.some((_, j) => j % 2 === 0 && k >= e.bank[j] && k <= e.bank[j + 1]);
  edges.forEach((e, i) => e.xz.forEach(([x, z], k) => samples.push({ x, z, y: e.y[k], e: i, k, bank: banked(e, k), deep: e.third && (e.tunnel || own(e, k)), bed: e.third ? (own(e, k, 10) ? 0.07 : BED) : 0, cut: walled(e, k) })));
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
    if (edges[s.e].tunnel || edges[s.e].bridge || s.cut || s.bank) continue;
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
  for (const k of more) reached.add(k); // CITY: filled all over, see tools/city.mjs. What is there already stays as it is
  city = city && new Set([...city].filter((k) => reached.has(k)));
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
    const k = key(i, j), m = memo.get(k);
    if (m !== undefined) return m; // BUILDCACHE: one lookup, not two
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
    if (s.cut || s.bank) continue;
    const q = edges[s.e].xz, a = q[Math.max(0, s.k - 1)], b = q[Math.min(q.length - 1, s.k + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    const low = edges[s.e].depot && sunk(s.x, s.z) ? ((street.get(key(Math.round(s.x / G), Math.round(s.z / G))) ?? 20) > 16 ? SUNK : 0.1) : s.bed;
    const f = edges[s.e].floor, wide = f && s.k >= f.from && s.k <= f.to ? [3.5 * f.side, 5 * f.side] : []; // a low platform of the trams' own (build-map.mjs)
    for (const o of [-2, 0, 2, ...wide]) spots.push([s.x - (dz / l) * o, s.z + (dx / l) * o, (s.y - low) * 100]);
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
  for (let round = 0; round < 260; round++) for (const [x, z, y, least] of spots) { // BUILDCACHE: each corner read once, no arrays made for each spot
    const i = Math.floor(x / G), j = Math.floor(z / G), u = x / G - i, v = z / G - j, low = u + v < 1; // the two triangles that get drawn
    const w0 = low ? 1 - u - v : 0, w1 = low ? u : 1 - v, w2 = low ? v : 1 - u, w3 = low ? 0 : u + v - 1;
    const g0 = ground(i, j), g1 = ground(i + 1, j), g2 = ground(i, j + 1), g3 = ground(i + 1, j + 1), err = y - (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3);
    if (least && err <= 0) continue;
    // First fit all, then only the worst. Ground over the rails is worse than under them, as they stand up 5 cm.
    // Where two tracks side by side differ in height neither can be had, and the last rounds only see to it that no rail is covered.
    if (err > (round < 30 ? -1 : round < 200 ? -3 : -8) && err < (round < 30 ? 1 : round < 200 ? 9 : 16)) continue;
    const f = (0.5 * err) / (w0 ** 2 + w1 ** 2 + w2 ** 2 + w3 ** 2);
    memo.set(key(i, j), g0 + f * w0); memo.set(key(i + 1, j), g1 + f * w1); memo.set(key(i, j + 1), g2 + f * w2); memo.set(key(i + 1, j + 1), g3 + f * w3);
  }
  // Then the car roads, smooth along and level across, on the land as it is now (tools/roadbed.mjs); the rails and the rest keep the last word.
  let lift = () => undefined; // the heights the game lays each piece of car road at (ROAD2)
  {
    const on = (x, z) => { const i = Math.floor(x / G), j = Math.floor(z / G), u = x / G - i, v = z / G - j; return ((ground(i, j) * (1 - u) + ground(i + 1, j) * u) * (1 - v) + (ground(i, j + 1) * (1 - u) + ground(i + 1, j + 1) * u) * v) / 100; };
    const rails = new Map(), cuts = new Map(); for (const s of open) { if (s.bank) continue; const c = cell20(s.x, s.z), m = s.cut ? cuts : rails; if (!m.has(c)) m.set(c, []); m.get(c).push(s); }
    // Where the land is Kartverket's finer one, or the metro's rails in the open have it as their own near them.
    const finer = (x, z) => { if ((heights.near?.(x, z)?.w ?? 0) > 0) return 1; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) for (const o of rails.get(cell20(x + a * 20, z + b * 20)) ?? []) if (edges[o.e].third && Math.hypot(o.x - x, o.z - z) < BLEND) return 1; return 0; };
    const over = (x, z) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of cuts.get(cell20(x + a * 20, z + b * 20)) ?? []) if (Math.hypot(o.x - x, o.z - z) < 12) return true; return false; }; // over the cutting
    const rail = (x, z) => { let d = Infinity, y; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of rails.get(cell20(x + a * 20, z + b * 20)) ?? []) { const r = Math.hypot(o.x - x, o.z - z); if (r < d) { d = r; y = o.y - o.bed; } } return { d, y }; };
    // The road to Bogstad lies at the height Kartverket measured along the middle of it (tools/bogstad.mjs).
    // By the roads over the metro the game draws Kartverket's land itself, not the ramp down to the rails that this grid has there: the roads are laid on that, or they bend where the two meet.
    const land = (x, z) => { const h = on(x, z), q = heights.drawn?.(x, z); return q ? h + (q.h - h) * q.e : h; };
    // A road lies where it really lies: at Kartverket's own height along it (tools/roadheights.mjs), not at that of this grid, which is
    // coarse, and pulled down to the rails for 45 m round them, so that streets beside the metro and over the mouths of its tunnels dipped
    // by metres. Only at the trams' rails, which it shares the street with, does it follow them, and never does it lie under a tunnel's lid.
    const lids = new Map(); for (const s of samples) if (edges[s.e].third && edges[s.e].tunnel && !own(edges[s.e], s.k, 0)) { const c = cell20(s.x, s.z); if (!lids.has(c)) lids.set(c, []); lids.get(c).push(s); }
    const spans = new Map(); for (const s of samples) if (edges[s.e].third && edges[s.e].bridge) { const c = cell20(s.x, s.z); if (!spans.has(c)) spans.set(c, []); spans.get(c).push(s); }
    const near = (m, x, z, r, ok = () => true) => { let d = Infinity, at; for (let a = -Math.ceil(r / 20); a <= Math.ceil(r / 20); a++) for (let b = -Math.ceil(r / 20); b <= Math.ceil(r / 20); b++) for (const o of m.get(cell20(x + a * 20, z + b * 20)) ?? []) if (ok(o)) { const q = Math.hypot(o.x - x, o.z - z); if (q < d) { d = q; at = o; } } return { d, at }; };
    const real = (x, z) => {
      const m = heights.road?.(x, z); if (m !== undefined) return m; // measured along the road itself (tools/bogstad.mjs)
      const t = roadHeights?.at(x, z); if (t === undefined) return land(x, z);
      const span = near(spans, x, z, 7); if (span.d < 7 && t > span.at.y - 4) return undefined; // under a bridge of the metro the survey has the bank on either side: the road runs straight on
      // It follows the rails where it lies about level with them, or where they share the street; a street up on a wall beside them, or down below it, keeps its own height.
      const by = (o, from, to) => {
        if (!o.at) return 1;
        const w = Math.max(0, Math.min(1, (o.d - from) / (to - from))), most = 3.2 - 2 * Math.max(0, Math.min(1, (o.d - 4.7) / 3.3));
        return 1 - (1 - w) * Math.max(0, Math.min(1, (most + 0.4 - Math.abs(t - o.at.y + (o.at.bed ?? 0))) / 0.8));
      };
      const w = Math.min(by(near(opens, x, z, 12, (o) => !edges[o.e].third), 4, 12), by(near(rails, x, z, 12, (o) => edges[o.e].third), 3, 12));
      const h = w < 1 ? land(x, z) * (1 - w) + t * w : t, lid = near(lids, x, z, 5);
      return lid.d < 5 ? Math.max(h, lid.at.y + LID) : h;
    };
    const roads = carRoads({ index, geo, ways, low, near: (e, pts) => ROADS.has(e.id) || (!e.fresh && (closestAlong(pts) <= REACH || LINKS.has(e.id))) || !!city && pts.some(([x, z]) => city.has(`${Math.floor(x / SIZE)}_${Math.floor(z / SIZE)}`)) }); // CITY: the land follows the streets that are only painted on it too
    if (process.env.ROAD_LINES) writeFileSync(process.env.ROAD_LINES, JSON.stringify(roads.map((r) => ({ id: r.id, p: r.pts.map((q) => q.map((v) => Math.round(v * 10) / 10)) })))); // for tools/roadheights.mjs
    if (roadHeights) for (const r of roads) roadHeights.add(r.id, r.pts);
    const laid = profiles(roads, real, rail, over, (id) => !!roadHeights?.has(id)), beds = bedSpots(laid, rail, on, finer);
    lift = lifts(laid);
    // Nor do they move the land heaped over the metro's tunnels.
    const heaped = new Set(); for (const [x, z, , least] of spots) if (least) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) heaped.add(key(Math.floor(x / G) + a, Math.floor(z / G) + b));
    // Nor the land on and beside track in the open, nor over a tunnel by its mouth: the track's land wins (ROAD2: a road 15 m off raised the
    // ground over the rails at the mouth by Øraker).
    const mark = (x, z, r) => { for (let i = Math.floor((x - r) / G); i <= Math.floor((x + r) / G) + 1; i++) for (let j = Math.floor((z - r) / G); j <= Math.floor((z + r) / G) + 1; j++) heaped.add(key(i, j)); };
    for (const s of open) mark(s.x, s.z, 3);
    const mouth = (x, z) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of opens.get(cell20(x + a * 20, z + b * 20)) ?? []) if (Math.hypot(o.x - x, o.z - z) < 25) return true; return false; };
    for (const s of samples) if (edges[s.e].tunnel && mouth(s.x, s.z)) mark(s.x, s.z, 6);
    const t0 = Date.now(); refit({ beds, spots, ground, set: (i, j, h) => memo.set(key(i, j), h), size: G, frozen: (i, j) => heaped.has(key(i, j)) || over(i * G, j * G) });
    notes.push(`${roads.length} car roads laid smooth along and level across, ${beds.length} spots, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
  { const n = noPeaks({ spots, ground, set: (i, j, h) => memo.set(key(i, j), h), bare: (i, j) => Math.round(heights.at(i * G, j * G) * 100), size: G }); notes.push(`${n} points of the grid by the rails brought back from where the fit had pushed them`); }
  // No street of the places climbs like a stair where it passes under the metro's bridge (Viggo Hansteens vei at Vinderen, whose land the rails either side hold up).
  {
    // The grid points with a hand in the land at the rails: one at the far corner of a square that a rail only clips has as good as none.
    const kept = new Set(); for (const [x, z, , least] of spots) if (!least) {
      const i = Math.floor(x / G), j = Math.floor(z / G), u = x / G - i, v = z / G - j;
      for (const [a, b, w] of u + v < 1 ? [[0, 0, 1 - u - v], [1, 0, u], [0, 1, v]] : [[1, 0, 1 - v], [0, 1, 1 - u], [1, 1, u + v - 1]]) if (w > 0.1) kept.add(key(i + a, j + b));
    }
    const set = (i, j, h) => memo.set(key(i, j), h), lines = PLACES.map((p) => along(G, [p])); let low = 0;
    // The one may undo a little of the other where a street runs close by the rails; the rails have the last word.
    for (let round = 0; round < 3; round++) { gentleStreets({ lines, ground, set, size: G, kept: (i, j) => kept.has(key(i, j)) }); low = Math.max(low, clearRails({ spots, ground, set, size: G }).low); }
    notes.push(`and up again by at most ${(liftRails({ spots, ground, set, size: G }) / 100).toFixed(2)} m where it hung under them`);
    notes.push(`the land kept under every rail in the open, by at most ${(low / 100).toFixed(1)} m at a point of the grid`);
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
    for (let i = Math.floor((Math.min(...xs) - 2) / 20); i <= Math.floor((Math.max(...xs) + 2) / 20); i++) for (let j = Math.floor((Math.min(...zs) - 2) / 20); j <= Math.floor((Math.max(...zs) + 2) / 20); j++)
      for (const s of tiles.get(key(i, j)) ?? []) if (across(s).some((p) => inside(p, ring)) && !portal(s)) return true;
    return false;
  };
  // EAST: the metro's track is a train wide, 1.4 m either side of its middle, as tests/metrostructures.test.ts looks for a house over it (Brynseng).
  const across = (s) => {
    const e = edges[s.e]; if (!e.third) return [[s.x, s.z]];
    const q = e.xz, a = q[Math.max(0, s.k - 1)], b = q[Math.min(q.length - 1, s.k + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return [0, -1.4, 1.4].map((o) => [s.x - (dz / l) * o, s.z + (dx / l) * o]);
  };
  // EAST: a tunnel's mouth in the wall of the house over it (Trosterud senter, src/world/metro/lids.ts) is not track that runs through it.
  const portal = (s) => { const e = edges[s.e], end = s.k === 0 ? 'a' : s.k === e.xz.length - 1 ? 'b' : undefined; return !!end && !!e.next?.[end]?.some((l) => edges[l.edge].tunnel); };
  // What is beyond the reach of tracks and places goes to tools/city.mjs, in the chunks that are to be filled all over.
  const at0 = ([[x, z]]) => `${Math.floor(r1(x) / SIZE)}_${Math.floor(r1(z) / SIZE)}`, beyond = (h) => { const k = at0(h.outer); if (city.has(k)) (chunks.get(k).far ??= { houses: [], roads: [] }).houses.push(h); };
  const areas = [];
  let through = 0, total = 0;
  for (const e of index.values()) {
    const t = e.tags;
    if (e.type === 'way' && low.has(e.id)) { const pts = line(e); into(pts, 15, (c, box) => { for (const p of clipLine(pts, ...box)) (c.low ??= []).push({ t: 'r', w: parseFloat(t.width), p: flat(p), o: 1 }); }); continue; }
    if (!t || underground(t)) continue;
    if (e.type === 'node') {
      if (t.natural !== 'tree') continue;
      const [x, z] = geo.pos(e.id);
      if (dist([x, z]) > REACH && !city?.has(`${Math.floor(x / SIZE)}_${Math.floor(z / SIZE)}`)) continue;
      let d = Infinity;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const s of tiles.get(key(Math.floor(x / 20) + a, Math.floor(z / 20) + b)) ?? []) d = Math.min(d, Math.hypot(s.x - x, s.z - z));
      if (d > 2.6) chunks.get(`${Math.floor(x / SIZE)}_${Math.floor(z / SIZE)}`)?.trees.push(r1(x), r1(z));
      continue;
    }
    if (t.building && t.building !== 'no' && t.building !== 'roof' && !t.indoor && !(t.building === 'corridor' && t['building:min_level']) && !skip.has(e.id)) for (const { outer, holes } of polygons(e)) {
      const size = area(outer);
      if (size < 12) continue;
      if (e.fresh || closest(outer) > REACH || (city?.has(at0(outer)) && bare.has(at0(outer)))) { if (city) beyond({ e, outer, holes, size, h: heightOf(e, size) }); continue; }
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
      const near = ROADS.has(e.id) || (!e.fresh && (closestAlong(pts) <= REACH || LINKS.has(e.id)));
      if (city && !near && !crossing && t.footway !== 'sidewalk' && road && pts.length > 1) into(pts, 15, (c, box) => { for (const p of clipLine(pts, ...box)) (c.far ??= { houses: [], roads: [] }).roads.push({ e, t: road.t, w, p }); });
      if (road && pts.length > 1 && near) into(pts, 15, (c, box) => { const way = road.t !== 'r' ? 0 : t.oneway === '-1' ? -1 : t.oneway === 'yes' || t.junction === 'roundabout' || t.junction === 'circular' ? 1 : 0;
        for (const p of clipLine(pts, ...box)) { const f = flat(way < 0 ? [...p].reverse() : p), h = road.t === 'r' ? lift(e.id, f) : undefined; c.roads.push({ ...road, p: f, ...(way && { o: 1 }), ...(h && { h }) }); } });
    }
    const kind = t.natural === 'water' ? 'w'
      : t.golf === 'green' ? 'e' : t.golf === 'rough' ? 'm' : t.golf === 'bunker' ? 's' // Bogstad golfbane
      : /^(park|garden)$/.test(t.leisure) || /^(grass|cemetery|flowerbed|village_green|meadow)$/.test(t.landuse) ? 'g'
      : /^(wood|scrub)$/.test(t.natural) || t.landuse === 'forest' ? 'f'
      : t.leisure === 'pitch' || t.leisure === 'playground' ? 's'
      : (t.highway === 'pedestrian' || t.man_made === 'pier' || t.place === 'square') ? 'p' : null;
    if (kind) for (const { outer, holes } of polygons(e)) areas.push({ kind, outer: outer.slice(0, -1), holes: holes.map((h) => h.slice(0, -1)), size: area(outer) });
  }
  areas.sort((a, b) => b.size - a.size); // big first, so details are painted on top
  for (const { kind, outer, holes } of areas) into(outer, 15, (c, box) => {
    const p = clipRing(outer, ...box);
    // The edge of a lawn or a wood needs no corner that is less than half a metre off, which nobody sees on the ground.
    const few = (r) => thin(flat(r), { w: 0.1, p: 0.2 }[kind] ?? 0.5);
    if (!(p.length > 2 && area(p) > 1)) return;
    const a = { t: kind, p: few(p), o: holes.map((h) => clipRing(h, ...box)).filter((h) => h.length > 2).map(few).filter((h) => h.length > 4) };
    // The slabs of a square lie the same way in all its chunks, though the sides of a piece may say something else.
    if (kind === 'p') { const l = lie(few(outer)); if (l !== lie(a.p)) a.l = l; }
    c.areas.push(a);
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

  // A footpath needs no point that is less than 6 cm off the line past it, unless another way meets it there.
  const meets = new Map(), spot = (p, i) => `${p[i]}_${p[i + 1]}`, all = [...new Map([...chunks.values()].flatMap((c) => c.roads).map((r) => [r.p.join(), r.p])).values()];
  for (const p of all) for (const k of new Set(p.flatMap((_, i) => (i % 2 ? [] : [spot(p, i)])))) meets.set(k, (meets.get(k) ?? 0) + 1);
  for (const c of chunks.values()) for (const r of c.roads) if (r.t === 'f') {
    const out = r.p.slice(0, 2); for (let from = 0, i = 2; i < r.p.length; i += 2) if (i + 2 === r.p.length || meets.get(spot(r.p, i)) > 1) { out.push(...thin(r.p.slice(from, i + 2), 0.06).slice(2)); from = i; }
    r.p = out;
  }

  // How well does the 10 m grid follow the rails?
  const gaps = open.filter((s) => !s.cut && !s.bank && !(edges[s.e].depot && sunk(s.x, s.z))).map((s) => height(s.x, s.z) - s.y + s.bed).sort((a, b) => a - b);
  notes.push(`${total} buildings, ${through} left out; ground against rail: ${gaps[0].toFixed(2)} to ${gaps.at(-1).toFixed(2)} m, 1 % ${gaps[Math.floor(gaps.length * 0.01)].toFixed(2)}, 99 % ${gaps[Math.floor(gaps.length * 0.99)].toFixed(2)}`);
  if (city) for (const [k, c] of chunks) if (!city.has(k)) delete c.far;
  return { chunks, bare, chunkSize: SIZE, notes, height, groundUnder: (ring) => Math.min(...ring.map(([x, z]) => height(x, z))) };
}
