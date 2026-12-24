// The metro's older tunnels: under the city, round the Ring, to Løren and under Romsås and Vestli. No survey sees rails in a tunnel. The solver
// of tools/track.mjs lays them 16 m under the land, so they went up and down with every hill, at 7 % and more, and through stations as steep.
// Real tunnels are driven straight from one station to the next. Here each lies as a string pulled tight between its fixed ends, under the
// land and whatever else it must pass beneath, and is rounded off where it bends. The east's have a tool of their own (tools/eastmetro.mjs).
import { rounded } from './track.mjs';

/** Ground over the rails: the tube's lid (LID in src/world/tracks.ts), a little earth, and what the rounding takes; reached from MOUTH[0] metres past a mouth at MOUTH[1] a metre. */
const COVER = 8.5, MOUTH = [15, 0.5];
/** How far the rails lie under those of track in the open over them, and under another tunnel's (UNDER in tools/metro.mjs, and what the rounding takes). */
const BENEATH = 8.4, UNDER = 10.2;
/** Steepest way up to a station from either side: one the solver put higher comes down to where that will do. */
const GRADE = 0.05;
/** The same on the way down to where one passes under other track. */
const DIVE = 0.055;
/** And on the way over or under another tunnel. */
const PASS = 0.057;
/** A station that differs less than this from end to end stays as it is. */
const SLOPED = 1.2;
/** Stations with halls and ways modelled by hand (src/world/areas/undergrounds), whose rails must stay where they are. */
const BY_HAND = new Set(['Nationaltheatret', 'Stortinget', 'Jernbanetorget', 'Grønland', 'Tøyen', 'Carl Berners plass', 'Stovner']);
/** How far two tracks that part share one tube. */
const APART = 5;
/** Metres between the points of the string, and over how many it is rounded off. */
const STEP = 10, REACH = 20, EASE = 25;

/**
 * Lays the tunnels among the metro's `edges` that `mine` tells, once all the rest has its height; `nodeY` are the nodes' heights. `ground` is
 * the land, `own` tells the track the scenery draws, `stations` are the stop positions by name, x and z, and `platforms` the platforms as
 * lines. Returns notes.
 */
export function tubes(edges, nodeY, { ground, own, stations, platforms, mine }) {
  const step = (e) => e.length / (e.xz.length - 1), was = edges.map((e) => [...e.y]), on = edges.map((e, i) => !!e.tunnel && mine(e, i));
  // Points: the nodes, and along each edge one every STEP metres or so; each sample lies between two of them.
  const at = [], node = new Map(), line = new Map();
  const point = (x, z, y, i, k) => at.push({ x, z, y, i, k, next: [], beside: [], most: Infinity, roof: Infinity, far: Infinity, fixed: false }) - 1;
  const nodeAt = (n, [x, z], y, i, k) => { if (!node.has(n)) node.set(n, point(x, z, y, i, k)); return node.get(n); };
  edges.forEach((e, i) => {
    if (!on[i]) return;
    const last = e.xz.length - 1, n = Math.max(1, Math.round(e.length / STEP)), list = [];
    for (let j = 0; j <= n; j++) { const k = Math.round((j * last) / n); list.push([k, j === 0 ? nodeAt(e.a, e.xz[0], e.y[0], i, 0) : j === n ? nodeAt(e.b, e.xz[last], e.y[last], i, last) : point(...e.xz[k], e.y[k], i, k)]); }
    for (let j = 1; j <= n; j++) { const [[k, u], [m, v]] = [list[j - 1], list[j]], l = Math.max(0.05, (m - k) * step(e)); at[u].next.push([v, l]); at[v].next.push([u, l]); }
    line.set(i, list);
  });
  // Fixed: where track that is not ours goes on, and where the scenery draws the rails.
  edges.forEach((e, i) => { if (!on[i]) for (const n of [e.a, e.b]) if (node.has(n)) { const p = at[node.get(n)]; p.fixed = true; if (!e.tunnel) p.mouth = true; } });
  for (const p of at) if (own(p.x, p.z)) p.fixed = true;
  const walk = (from) => { const d = new Float64Array(at.length).fill(Infinity), q = [...from]; for (const v of q) d[v] = 0; while (q.length) { const v = q.shift(); for (const [u, l] of at[v].next) if (d[v] + l < d[u] - 1e-9) { d[u] = d[v] + l; q.push(u); } } return d; };
  walk(at.flatMap((p, v) => (p.mouth ? [v] : []))).forEach((d, v) => { at[v].far = d; });
  // What each may be at most: under its ground, and under track in the open.
  const cells = new Map(), cell = (x, z, s = 10) => `${Math.floor(x / s)},${Math.floor(z / s)}`;
  edges.forEach((e) => { if (!e.tunnel) e.xz.forEach(([x, z], k) => { const c = cell(x, z); if (!cells.has(c)) cells.set(c, []); cells.get(c).push([x, z, e.y[k]]); }); });
  for (const p of at) {
    const c = Math.min(COVER, Math.max(0, (p.far - MOUTH[0]) * MOUTH[1]));
    if (c) p.most = ground(p.x, p.z) - c;
    if (p.far > 25) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [x, z, y] of cells.get(cell(p.x + a * 10, p.z + b * 10)) ?? []) if (Math.hypot(x - p.x, z - p.z) < 8) p.roof = Math.min(p.roof, y - BENEATH);
  }
  // Two tracks in one tube go along with each other.
  const heading = (p) => { const e = edges[p.i], a = e.xz[Math.max(0, p.k - 1)], b = e.xz[Math.min(e.xz.length - 1, p.k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const near = new Map(); at.forEach((p, v) => { const c = cell(p.x, p.z, 20); if (!near.has(c)) near.set(c, []); near.get(c).push(v); });
  at.forEach((p, v) => {
    const h = heading(p); let best;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const u of near.get(cell(p.x + a * 20, p.z + b * 20, 20)) ?? []) {
      const q = at[u], d = Math.hypot(q.x - p.x, q.z - p.z); if (q.i === p.i || u === v || Math.abs(q.y - p.y) > 1.5 || p.next.some(([w]) => w === u)) continue;
      const g = heading(q), across = Math.abs((q.x - p.x) * h[1] - (q.z - p.z) * h[0]);
      if (across < 7.5 && Math.abs(h[0] * g[0] + h[1] * g[1]) > 0.98 && d < Math.min(9.5, best?.d ?? Infinity)) best = { d, u };
    }
    if (best) { p.beside.push(best.u); at[best.u].beside.push(v); }
  });
  // And two that part by points stay as high as each other until each has its own tube, sample by sample.
  const ties = [];
  edges.forEach((e, i) => edges.forEach((f, j) => {
    if (j <= i || !on[i] || !on[j]) return;
    for (const [n, k0, way] of [[e.a, 0, 1], [e.b, e.xz.length - 1, -1]]) for (const [m, l0, back] of [[f.a, 0, 1], [f.b, f.xz.length - 1, -1]]) {
      if (n !== m || e.xz.length < 3 || f.xz.length < 3) continue;
      const [o, p, q] = [e.xz[k0], e.xz[k0 + 2 * way], f.xz[l0 + 2 * back]]; if ((p[0] - o[0]) * (q[0] - o[0]) + (p[1] - o[1]) * (q[1] - o[1]) <= 0) continue; // the one goes on in the other
      for (let k = 1, l = 1; k < e.xz.length - 1 && k * step(e) < 60; k++) {
        const [x, z] = e.xz[k0 + way * k], away = (q) => Math.hypot(f.xz[l0 + back * q][0] - x, f.xz[l0 + back * q][1] - z);
        while (l < f.xz.length - 2 && away(l + 1) < away(l)) l++;
        if (l >= f.xz.length - 1 || away(l) > APART) break;
        ties.push([i, k0 + way * k, j, l0 + back * l]);
      }
    }
  }));
  // The same for the points of the string: each with the two of the other track it lies between, and how far from the first to the second.
  const joined = ties.flatMap(([i, k, j, m]) => [[i, k, j, m], [j, m, i, k]]).flatMap(([i, k, j, m]) => {
    const own = line.get(i).find(([q]) => q === k), l = line.get(j), n = l.findIndex(([q]) => q >= m); if (!own || n < 1) return [];
    const [[a, u], [b, w]] = [l[n - 1], l[n]]; return b > a && own[1] !== u && own[1] !== w ? [[own[1], u, w, (m - a) / (b - a)]] : [];
  });
  // Where one tunnel passes under another, as they lie now.
  const pairs = [], box = edges.map((e) => { const xs = e.xz.map((p) => p[0]), zs = e.xz.map((p) => p[1]); return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; });
  for (const [i, li] of line) for (const [j, lj] of line) {
    if (j <= i || box[i][0] > box[j][2] || box[j][0] > box[i][2] || box[i][1] > box[j][3] || box[j][1] > box[i][3]) continue;
    const e = edges[i], f = edges[j], ends = [e.xz[0], e.xz.at(-1), f.xz[0], f.xz.at(-1)];
    for (let a = 1; a < e.xz.length; a++) for (let b = 1; b < f.xz.length; b++) {
      const p = e.xz[a - 1], q = e.xz[a], r = f.xz[b - 1], s = f.xz[b], ux = q[0] - p[0], uz = q[1] - p[1], vx = s[0] - r[0], vz = s[1] - r[1], den = ux * vz - uz * vx;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((r[0] - p[0]) * vz - (r[1] - p[1]) * vx) / den, w = ((r[0] - p[0]) * uz - (r[1] - p[1]) * ux) / den;
      if (t < 0 || t > 1 || w < 0 || w > 1 || ends.some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 15)) continue; // where they part, at points
      const by = (l, k) => l.map(([m, v]) => [Math.abs(m - k), v]).sort((m, n) => m[0] - n[0]).slice(0, 2).map((m) => m[1]), up = e.y[a] > f.y[b];
      for (const v of by(up ? li : lj, up ? a : b)) for (const u of by(up ? lj : li, up ? b : a)) pairs.push([v, u]);
    }
  }
  // Stations: level where they are not nearly so already, as high as before but for the ways up to them, and what lies over them.
  const by = (p) => platforms.some((l) => l.slice(1).some((b, j) => { const a = l[j], ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p.x - a[0]) * ux + (p.z - a[1]) * uz) / (ux * ux + uz * uz || 1))); return Math.hypot(a[0] + ux * t - p.x, a[1] + uz * t - p.z) < 5; }));
  const groups = new Map(), notes = [];
  at.forEach((p, v) => { const s = stations.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < 110); if (s && !p.fixed && by(p)) { if (!groups.has(s.name)) groups.set(s.name, []); groups.get(s.name).push(v); } });
  const solid = [...groups].filter(([name, l]) => { const y = l.map((v) => at[v].y); return BY_HAND.has(name) || Math.max(...y) - Math.min(...y) < SLOPED; });
  for (const [, l] of solid) for (const v of l) at[v].fixed = true;
  const anchors = at.flatMap((p, v) => (p.fixed ? [[v, walk([v])]] : []));
  for (const [name, l] of groups) {
    if (solid.some((s) => s[0] === name)) continue;
    let y = l.reduce((a, v) => a + at[v].y, 0) / l.length;
    for (const v of l) { y = Math.min(y, at[v].most); for (const [a, d] of anchors) if (d[v] < Infinity) y = Math.min(y, at[a].y + GRADE * Math.max(0, d[v] - REACH)); }
    for (const v of l) { at[v].y = y; at[v].fixed = true; }
    notes.push(`metro: ${name} level at ${y.toFixed(1)} m`);
  }
  // Nothing is so low that the way down to it from a fixed place would be steeper than it may: there the cover is less.
  const lowest = (grade, ease) => bound(-1, grade, ease), highest = (grade, ease) => bound(1, grade, ease);
  /** The highest (1) or lowest (-1) each may lie, if the way from every fixed place is no steeper than `grade`, and level for the first `ease` metres. */
  const bound = (way, grade, ease = 0) => {
    const key = new Float64Array(at.length).fill(Infinity), from = new Int32Array(at.length).fill(-1), queue = at.flatMap((p, v) => (p.fixed ? [v] : [])); for (const v of queue) { key[v] = way * at[v].y - grade * ease; from[v] = v; }
    while (queue.length) { const v = queue.shift(); for (const [u, l] of at[v].next) if (!at[u].fixed && key[v] + grade * l < key[u] - 1e-9) { key[u] = key[v] + grade * l; from[u] = from[v]; queue.push(u); } }
    return Float64Array.from(key, (k, v) => (from[v] < 0 ? way * Infinity : way * Math.max(k, way * at[from[v]].y)));
  };
  const gentle = lowest(GRADE), low = lowest(DIVE), least = lowest(PASS, EASE), high = highest(PASS, EASE); // the slope begins some way out of a station, where the rounding takes it
  at.forEach((p, v) => { p.most = Math.min(Math.max(p.most, gentle[v]), Math.max(p.roof, low[v])); });
  // The string: every point at the mean of those next to it, the nearer the more, and under what lies over it.
  // Of two that cross each gives way, as far as the tightness of the string lets it.
  for (const [v, u] of pairs) { (at[v].over ??= []).push(u); (at[u].under ??= []).push(v); }
  for (const p of at) if (!p.fixed) p.y = Math.min(p.y, p.most);
  const PUSH = 20; // how firmly two that cross keep apart
  for (let round = 0; round < 20000; round++) {
    let moved = 0;
    for (const p of at) {
      if (p.fixed) continue;
      let a = 0, w = 0;
      for (const [u, l] of p.next) { a += at[u].y / l; w += 1 / l; }
      for (const u of p.beside) { a += at[u].y * 1.5; w += 1.5; }
      for (const u of p.over ?? []) if (p.y < at[u].y + UNDER) { a += (at[u].y + UNDER) * PUSH; w += PUSH; }
      for (const v of p.under ?? []) if (p.y > at[v].y - UNDER) { a += (at[v].y - UNDER) * PUSH; w += PUSH; }
      const y = Math.min(p.most, p.y + 1.6 * (a / w - p.y)); moved = Math.max(moved, Math.abs(y - p.y)); p.y = y;
    }
    if (moved < 1e-4) break;
  }
  // That leaves ramps up to such a place too steep, while the track beside them has room. So what is too steep, too near or too high is put
  // right a little at a time, each by as little as it takes, till all of it is; not where two fixed places lie too far apart in height for it.
  const links = at.flatMap((p, v) => p.next.flatMap(([u, l]) => (u > v && !(p.fixed && at[u].fixed) && least[v] <= high[v] && least[u] <= high[u] ? [[v, u, PASS * l]] : [])));
  /** Brings `v` down and `u` up, `by` metres in all; a fixed one stays. */
  const part = (v, u, by) => { const p = at[v], q = at[u]; if (p.fixed && q.fixed) return; const f = p.fixed || q.fixed ? by : by / 2; if (!p.fixed) p.y -= f; if (!q.fixed) q.y += f; };
  for (let round = 0; round < 20000; round++) {
    let worst = 0;
    for (const [v, u] of pairs) { const by = UNDER - (at[v].y - at[u].y); if (by > 0) { part(u, v, by); worst = Math.max(worst, by); } }
    for (const [v, a, b, t] of joined) {
      const parts = [[v, 1], [a, t - 1], [b, -t]].filter(([k, f]) => f && !at[k].fixed), by = at[v].y - at[a].y * (1 - t) - at[b].y * t, sum = parts.reduce((n, [, f]) => n + f * f, 0);
      if (sum) for (const [k, f] of parts) at[k].y -= (by * f) / sum;
      if (sum) worst = Math.max(worst, Math.abs(by));
    }
    for (const [v, u, most] of links) { const d = at[v].y - at[u].y, by = Math.abs(d) - most; if (by > 0) { if (d > 0) part(v, u, by); else part(u, v, by); worst = Math.max(worst, by); } }
    at.forEach((p, v) => {
      if (p.fixed) return;
      const y = Math.min(p.most, least[v] <= high[v] ? Math.max(least[v], Math.min(high[v], p.y)) : p.y); worst = Math.max(worst, Math.abs(y - p.y)); p.y = y;
    });
    if (worst < 0.005) break;
  }
  // Every sample between its points, and rounded off, into the slope of the track in the open too.
  const y = edges.map((e, i) => { if (!on[i]) return [...e.y]; const l = line.get(i), out = []; for (let j = 1; j < l.length; j++) { const [k, u] = l[j - 1], [m, v] = l[j]; for (let s = k; s <= m; s++) out[s] = m === k ? at[v].y : at[u].y + ((at[v].y - at[u].y) * (s - k)) / (m - k); } return out; });
  const held = edges.map((e, i) => e.xz.map(([x, z], k) => !on[i] || own(x, z) || (solid.some(([, l]) => l.some((v) => Math.hypot(at[v].x - x, at[v].z - z) < 6)) && Math.abs(y[i][k] - was[i][k]) < 1)));
  // Kept stations keep each sample as it was.
  edges.forEach((e, i) => { if (on[i]) held[i].forEach((h, k) => { if (h) y[i][k] = was[i][k]; }); });
  const round = rounded(edges, nodeY.length, y, held, REACH, ties);
  let steep = 0, most = 0;
  edges.forEach((e, i) => {
    if (!on[i]) return;
    e.y = round[i].map((v, k) => (held[i][k] ? was[i][k] : v));
    for (const [n, k] of [[e.a, 0], [e.b, e.y.length - 1]]) if (at[node.get(n)].fixed && edges.some((f, j) => !on[j] && (f.a === n || f.b === n))) e.y[k] = nodeY[n]; else nodeY[n] = e.y[k];
    e.y.forEach((v, k) => { most = Math.max(most, Math.abs(v - was[i][k])); if (k) steep = Math.max(steep, Math.abs(v - e.y[k - 1]) / step(e)); });
  });
  notes.push(`metro: ${line.size} pieces of tunnel laid straight between their stations and mouths, at most ${most.toFixed(1)} m from the solver's and ${(steep * 100).toFixed(1)} % steep`);
  return notes;
}
