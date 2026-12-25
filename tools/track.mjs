// The rail network: OSM tram ways -> a graph of smooth edges with heights.
// Everything is solved on the whole graph at once, so edges meet exactly and bend smoothly through junctions.

const STEPS = 2; // metres between samples
const ARM = 8; // directions at a junction are judged over this distance
const MAX_TURN = (60 * Math.PI) / 180; // sharper than this is not a continuation
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const other = (l) => ({ edge: l.edge, dir: -l.dir });

/**
 * Splits the tram ways into raw edges. `depotOf(way)` labels depot tracks; the network ends where `covered` (terrain data) does.
 * `metro` are the metro's own ways (tools/metro.mjs): they come after all the trams', so the trams' edges and nodes keep their numbers.
 */
export function buildGraph({ index, routes }, geo, depotOf, covered, metro = []) {
  const routeLines = new Map(); // way id -> line refs
  for (const r of routes) for (const m of r.members) if (m.type === 'way' && m.role === '') {
    if (!routeLines.has(m.ref)) routeLines.set(m.ref, new Set());
    routeLines.get(m.ref).add(r.tags.ref);
  }
  const all = [];
  for (const e of index.values()) {
    if (e.type !== 'way') continue;
    if (routeLines.has(e.id)) all.push(e); // whatever its tag: Briskebylinjen (line 11) is being rebuilt until 2027
    else if (e.tags?.railway === 'tram') {
      let best = [], run = [];
      for (const n of e.nodes) { if (covered(...geo.pos(n))) run.push(n); else run = []; if (run.length > best.length) best = run; }
      if (best.length > 1) all.push(best.length === e.nodes.length ? e : { ...e, nodes: best });
    }
  }
  const users = new Map();
  for (const w of all) for (const n of w.nodes) { if (!users.has(n)) users.set(n, []); users.get(n).push(w); }
  // Keep only what hangs together with the route network.
  const ways = new Set(all.filter((w) => routeLines.has(w.id))), queue = [...ways];
  while (queue.length) for (const n of queue.pop().nodes) for (const w of users.get(n)) if (!ways.has(w)) { ways.add(w); queue.push(w); }
  // The trams' own tracks at Jar and Bekkestua hang together with the rest only by the metro's (JAR in railway.mjs).
  for (const w of all) if (w.tags?.['x:metro'] === 'yes') ways.add(w);
  for (const w of metro) ways.add(w);

  const info = new Map([...ways].map((w) => {
    const t = w.tags, a = {
      lines: [...(routeLines.get(w.id) ?? [])].sort(), depot: routeLines.has(w.id) ? undefined : depotOf(w),
      tunnel: !!t.tunnel && t.tunnel !== 'no', bridge: !!t.bridge && t.bridge !== 'no', metro: t['x:metro'] === 'yes' || undefined, third: t['x:third'] === 'yes' || undefined,
    };
    return [w, { ...a, sig: JSON.stringify(a) }];
  }));
  const arms = new Map(); // OSM node -> [{ way, i, d }]
  for (const w of ways) w.nodes.forEach((n, i) => {
    if (!arms.has(n)) arms.set(n, []);
    if (i > 0) arms.get(n).push({ way: w, i, d: -1 });
    if (i < w.nodes.length - 1) arms.get(n).push({ way: w, i, d: 1 });
  });
  // A negative node is the metro's where it meets the trams' (joinTrams in tools/metro.mjs): an edge ends there.
  const isBreak = (n) => { const a = arms.get(n); return n < 0 || a.length !== 2 || info.get(a[0].way).sig !== info.get(a[1].way).sig; };

  const edges = [], nodeIds = [], nodeOf = new Map(), seen = new Set(), steps = new Map();
  const node = (id) => { if (!nodeOf.has(id)) { nodeOf.set(id, nodeIds.length); nodeIds.push(id); } return nodeOf.get(id); };
  for (const [start, list] of arms) {
    if (!isBreak(start)) continue;
    for (const first of list) {
      if (seen.has(`${first.way.id}/${first.i}/${first.d}`)) continue;
      const ids = [start], segs = [];
      let arm = first;
      for (;;) {
        const { way, i, d } = arm, n = way.nodes[i + d];
        seen.add(`${way.id}/${i}/${d}`); seen.add(`${way.id}/${i + d}/${-d}`);
        ids.push(n); segs.push({ way, d });
        if (isBreak(n)) break;
        arm = arms.get(n).find((a) => !(a.way === way && a.i === i + d && a.d === -d));
      }
      const id = edges.length, pts = ids.map(geo.pos), { lines, depot, tunnel, bridge, metro, third } = info.get(first.way);
      ids.forEach((n, k) => { if (k) { steps.set(`${ids[k - 1]}>${n}`, { edge: id, dir: 1 }); steps.set(`${n}>${ids[k - 1]}`, { edge: id, dir: -1 }); } });
      edges.push({ a: node(start), b: node(ids.at(-1)), ids, pts, segs, lines, depot, tunnel, bridge, metro, third });
    }
  }

  dropTwins(edges, steps);

  // Drive each route through the graph.
  const paths = routes.map((r) => {
    const list = r.members.filter((m) => m.type === 'way' && m.role === '').map((m) => index.get(`way/${m.ref}`).nodes), ids = [];
    list.forEach((nodes, i) => {
      let n = nodes;
      if (i === 0 ? list[1].includes(n[0]) : n.at(-1) === ids.at(-1)) n = [...n].reverse();
      if (i > 0 && n[0] !== ids.at(-1)) throw new Error(`Route ${r.id}: gap before way ${i}`);
      ids.push(...(i === 0 ? n : n.slice(1)));
    });
    const path = [];
    for (let i = 1; i < ids.length; i++) {
      const l = steps.get(`${ids[i - 1]}>${ids[i]}`), last = path.at(-1);
      if (!l) { const ws = r.members.filter((m) => m.type === 'way' && m.role === '').map((m) => index.get(`way/${m.ref}`)).filter((w) => w.nodes.includes(ids[i])); throw new Error(`Route ${r.id}: no track ${ids[i - 1]} > ${ids[i]} on ${ws.map((w) => w.id + JSON.stringify(w.tags))}`); }
      if (!last || last.edge !== l.edge || last.dir !== l.dir) path.push(l);
    }
    return path;
  });
  linkUp(edges, nodeIds, index);
  return { edges, nodeIds, paths };
}

/** OSM has a few tracks drawn twice between the same two points. Keeps one of each pair, so the driver gets no meaningless choice. */
function dropTwins(edges, steps) {
  const apart = (p, line) => Math.min(...line.slice(1).map((b, i) => {
    const a = line[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
  }));
  const swap = new Map(); // dropped edge -> { edge, flip }
  edges.forEach((e, i) => edges.forEach((f, j) => {
    if (j <= i || swap.has(i) || swap.has(j)) return;
    const along = e.a === f.a && e.b === f.b, against = e.a === f.b && e.b === f.a;
    if (!(along || against) || Math.max(...f.pts.map((p) => apart(p, e.pts)), ...e.pts.map((p) => apart(p, f.pts))) > 0.8) return;
    swap.set(j, { edge: i, flip: along ? 1 : -1 });
    e.lines = [...new Set([...e.lines, ...f.lines])].sort();
  }));
  const renumber = new Map();
  for (let i = 0, n = 0; i < edges.length; i++) if (!swap.has(i)) renumber.set(i, n++);
  for (const l of new Set(steps.values())) {
    const twin = swap.get(l.edge);
    if (twin) { l.edge = twin.edge; l.dir *= twin.flip; }
    l.edge = renumber.get(l.edge);
  }
  for (const j of [...swap.keys()].sort((a, b) => b - a)) edges.splice(j, 1);
}

const tip = (e, dir) => (dir === 1 ? e.b : e.a); // node reached when driving in dir
const raw = (e, dir) => (dir === 1 ? e.pts : [...e.pts].reverse());

/** Fills `next` (which edges can follow which) from the angles between tracks. */
function linkUp(edges, nodeIds, index) {
  const leaving = nodeIds.map(() => []);
  edges.forEach((e, i) => { leaving[e.a].push({ edge: i, dir: 1 }); leaving[e.b].push({ edge: i, dir: -1 }); });
  const direction = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]);
  // Heading from the node to a point ARM metres along the track, carrying straight on past short edges.
  const heading = (l) => {
    let left = ARM, at = l, pts = raw(edges[l.edge], l.dir), from = pts[0];
    for (let hops = 0; hops < 6; hops++) {
      for (let i = 1; i < pts.length; i++) {
        const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        if (d >= left) { const t = left / d; return direction(from, [pts[i - 1][0] + t * (pts[i][0] - pts[i - 1][0]), pts[i - 1][1] + t * (pts[i][1] - pts[i - 1][1])]); }
        left -= d;
      }
      const now = direction(pts.at(-2), pts.at(-1)), n = tip(edges[at.edge], at.dir);
      const on = leaving[n].filter((m) => m.edge !== at.edge).map((m) => { const q = raw(edges[m.edge], m.dir); return { m, turn: Math.abs(wrap(direction(q[0], q[1]) - now)) }; })
        .filter((c) => c.turn < 1).sort((a, b) => a.turn - b.turn)[0];
      if (!on) return direction(from, pts.at(-1));
      at = on.m; pts = raw(edges[at.edge], at.dir);
    }
    return direction(from, pts.at(-1));
  };
  for (const e of edges) e.next = { a: [], b: [] };
  nodeIds.forEach((id, n) => {
    const out = leaving[n].map((l) => ({ l, h: heading(l) }));
    let pairs = [];
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      const turn = wrap(out[j].h - out[i].h - Math.PI); // 0 = straight from i onto j
      pairs.push({ i, j, turn });
    }
    pairs.sort((p, q) => Math.abs(p.turn) - Math.abs(q.turn));
    if (out.length >= 4) { // flat crossing: each track only goes straight over
      const used = new Set();
      pairs = pairs.filter((p) => !used.has(p.i) && !used.has(p.j) && used.add(p.i) && used.add(p.j));
    }
    for (const { i, j, turn } of pairs) {
      if (Math.abs(turn) > (out.length === 2 ? 1.6 : MAX_TURN)) continue;
      // Driving in along arm i (so against its leaving direction) and out along j; positive turn is right (z points south).
      const put = (from, to, t) => edges[from.edge].next[from.dir === 1 ? 'a' : 'b'].push({ ...to, turn: t });
      put(out[i].l, out[j].l, turn);
      put(out[j].l, out[i].l, -turn);
    }
  });
  for (const e of edges) for (const end of ['a', 'b']) e.next[end].sort((p, q) => p.turn - q.turn);
}

export const ahead = (edges, l) => edges[l.edge].next[l.dir === 1 ? 'b' : 'a'];

/** Links every edge to its straightest mutual continuation; the result is a list of through tracks. */
export function buildChains(edges) {
  // The metro's track and the trams' own are chains apart also where they meet, as at Jar: their limits are not the same (addLimits).
  const best = (l) => ahead(edges, l).filter((n) => !edges[n.edge].third === !edges[l.edge].third).sort((p, q) => Math.abs(p.turn) - Math.abs(q.turn))[0];
  const follow = (l) => { const n = best(l); if (!n) return; const back = best(other(n)); return back && back.edge === l.edge && back.dir === -l.dir ? { edge: n.edge, dir: n.dir } : undefined; };
  const done = new Set(), chains = [];
  edges.forEach((_, i) => {
    if (done.has(i)) return;
    let first = { edge: i, dir: 1 };
    const back = new Set([i]);
    for (let p = follow(other(first)); p && !back.has(p.edge); p = follow(p)) { back.add(p.edge); first = other(p); }
    const chain = [];
    for (let l = first; l && !done.has(l.edge); l = follow(l)) { done.add(l.edge); chain.push(l); }
    chains.push(chain);
  });
  return chains;
}

/**
 * Conjugate gradients on A x = rhs, where A = diagonal + bending triples + springs between pairs.
 * Samples are ordered along the tracks, which makes most of A a band two wide; that band, factorised, is the preconditioner.
 */
function solve({ n, order, weight, triples, w, pairs = [] }, rhs, x, tol = 1e-7, max = 1500) {
  const { pos, block } = order, d0 = new Float64Array(n), d1 = new Float64Array(n), d2 = new Float64Array(n);
  const put = (a, b, v) => { // each off-diagonal entry once
    if (block[a] !== block[b]) return;
    const i = Math.max(pos[a], pos[b]), g = Math.abs(pos[a] - pos[b]);
    if (g === 1) d1[i] += v; else if (g === 2) d2[i] += v;
  };
  for (let v = 0; v < n; v++) d0[pos[v]] = weight[v];
  for (let k = 0; k < triples.length; k++) {
    const [a, b, c, g, h] = triples[k], q = w[k], m = -(1 / g + 1 / h);
    d0[pos[a]] += q / (g * g); d0[pos[b]] += q * m * m; d0[pos[c]] += q / (h * h);
    put(a, b, (q * m) / g); put(b, c, (q * m) / h); put(a, c, q / (g * h));
  }
  for (const [a, b, k] of pairs) { d0[pos[a]] += k; d0[pos[b]] += k; put(a, b, -k); }
  for (let i = 0; i < n; i++) { // LDL'
    if (i > 1) { d2[i] /= d0[i - 2]; d1[i] -= d2[i] * d1[i - 1] * d0[i - 2]; }
    if (i > 0) d1[i] /= d0[i - 1];
    d0[i] -= (i > 0 ? d1[i] ** 2 * d0[i - 1] : 0) + (i > 1 ? d2[i] ** 2 * d0[i - 2] : 0);
  }
  const tmp = new Float64Array(n);
  const precondition = (r, z) => {
    for (let v = 0; v < n; v++) tmp[pos[v]] = r[v];
    for (let i = 1; i < n; i++) tmp[i] -= d1[i] * tmp[i - 1] + (i > 1 ? d2[i] * tmp[i - 2] : 0);
    for (let i = 0; i < n; i++) tmp[i] /= d0[i];
    for (let i = n - 2; i >= 0; i--) tmp[i] -= d1[i + 1] * tmp[i + 1] + (i < n - 2 ? d2[i + 2] * tmp[i + 2] : 0);
    for (let v = 0; v < n; v++) z[v] = tmp[pos[v]];
  };
  // BUILDCACHE: the triples and pairs in flat arrays, read many thousand times over (the same sums in the same order).
  const T = triples.length, P = pairs.length, ta = new Int32Array(T), tb = new Int32Array(T), tc = new Int32Array(T), tg = new Float64Array(T), th = new Float64Array(T);
  const pa = new Int32Array(P), pb = new Int32Array(P), pk = new Float64Array(P);
  for (let k = 0; k < T; k++) { const t = triples[k]; ta[k] = t[0]; tb[k] = t[1]; tc[k] = t[2]; tg[k] = t[3]; th[k] = t[4]; }
  for (let k = 0; k < P; k++) { const t = pairs[k]; pa[k] = t[0]; pb[k] = t[1]; pk[k] = t[2]; }
  const apply = (v, out) => {
    for (let i = 0; i < n; i++) out[i] = weight[i] * v[i];
    for (let k = 0; k < T; k++) {
      const a = ta[k], b = tb[k], c = tc[k], g = tg[k], h = th[k], f = ((v[c] - v[b]) / h - (v[b] - v[a]) / g) * w[k];
      out[a] += f / g; out[b] -= f / h + f / g; out[c] += f / h;
    }
    for (let q = 0; q < P; q++) { const a = pa[q], b = pb[q], f = pk[q] * (v[a] - v[b]); out[a] += f; out[b] -= f; }
  };
  const r = new Float64Array(n), q = new Float64Array(n), p = new Float64Array(n), z = new Float64Array(n);
  const dot = (u, v) => { let t = 0; for (let i = 0; i < n; i++) t += u[i] * v[i]; return t; };
  apply(x, q);
  for (let i = 0; i < n; i++) r[i] = rhs[i] - q[i];
  precondition(rhs, z);
  const stop = tol * tol * Math.abs(dot(rhs, z));
  precondition(r, z); p.set(z);
  let rz = dot(r, z), k = 0;
  for (; k < max && rz > stop; k++) {
    apply(p, q);
    const alpha = rz / dot(p, q);
    for (let i = 0; i < n; i++) { x[i] += alpha * p[i]; r[i] -= alpha * q[i]; }
    precondition(r, z);
    const next = dot(r, z), beta = next / rz;
    rz = next;
    for (let i = 0; i < n; i++) p[i] = z[i] + beta * p[i];
  }
  return k;
}

/** Samples every edge and lists all triples of samples that lie in a row along a drivable path. */
function sampleGraph(edges, nodeCount, coords) {
  let n = nodeCount;
  const vars = edges.map((e, i) => {
    const k = coords[i].n, v = [e.a];
    for (let j = 1; j < k; j++) v.push(n++);
    v.push(e.b);
    return v;
  });
  const triples = [];
  edges.forEach((e, i) => {
    const v = vars[i], h = coords[i].h;
    for (let j = 1; j < v.length - 1; j++) triples.push([v[j - 1], v[j], v[j + 1], h, h]);
    for (const dir of [1, -1]) for (const l of ahead(edges, { edge: i, dir })) {
      if (l.edge * 2 + (l.dir === 1 ? 0 : 1) < i * 2 + (dir === 1 ? 1 : 0)) continue; // each pair once
      const w = vars[l.edge];
      triples.push([dir === 1 ? v.at(-2) : v[1], dir === 1 ? e.b : e.a, l.dir === 1 ? w[1] : w.at(-2), h, coords[l.edge].h]);
    }
  });
  // Position of every sample along the through tracks, for the solver.
  const pos = new Int32Array(n).fill(-1), block = new Int32Array(n);
  let at = 0;
  buildChains(edges).forEach((chain, c) => { for (const l of chain) for (const v of l.dir === 1 ? vars[l.edge] : [...vars[l.edge]].reverse()) if (pos[v] < 0) { pos[v] = at++; block[v] = c; } });
  return { n, vars, triples, order: { pos, block } };
}
/** Evenly spaced points on a polyline, keeping the ends. */
export function even(pts, count) {
  const s = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const out = [];
  for (let k = 0, i = 1; k <= count; k++) {
    const at = (s.at(-1) * k) / count;
    while (i < pts.length - 1 && s[i] < at) i++;
    const t = Math.min(1, (at - s[i - 1]) / (s[i] - s[i - 1] || 1));
    out.push([pts[i - 1][0] + t * (pts[i][0] - pts[i - 1][0]), pts[i - 1][1] + t * (pts[i][1] - pts[i - 1][1])]);
  }
  return { pts: out, length: s.at(-1) };
}

/** Replaces raw polylines by smooth, evenly spaced samples in e.xz, `STEP` metres apart; sets e.length and graph node positions. */
export function smoothPlan(edges, nodeCount, STEP = STEPS) {
  const coords = edges.map((e) => {
    const L = even(e.pts, 1).length, n = Math.max(1, Math.round(L / STEP));
    return { n, h: L / n, pts: even(e.pts, n).pts };
  });
  const { n, vars, triples, order } = sampleGraph(edges, nodeCount, coords);
  const target = [new Float64Array(n), new Float64Array(n)], weight = new Float64Array(n);
  edges.forEach((e, i) => {
    let j = 0, s = 0;
    const { h } = coords[i], marks = e.pts.map((p, k) => (k ? (s += Math.hypot(p[0] - e.pts[k - 1][0], p[1] - e.pts[k - 1][1])) : 0));
    vars[i].forEach((v, k) => {
      target[0][v] = coords[i].pts[k][0]; target[1][v] = coords[i].pts[k][1];
      while (j < marks.length - 1 && Math.abs(marks[j + 1] - k * h) <= Math.abs(marks[j] - k * h)) j++;
      weight[v] += (Math.abs(marks[j] - k * h) < STEP * 0.6 ? 1 : 0.3) * h; // mapped points count more than the chords between them
    });
  });
  const served = new Uint8Array(n);
  edges.forEach((e, i) => { if (e.lines.length) for (const v of vars[i]) served[v] = 1; });
  const L4 = 4 ** 4, gain = new Float64Array(triples.length).fill(1);
  const x = target.map((t) => Float64Array.from(t));
  const turn = ([a, b, c, g, h]) => Math.abs(wrap(Math.atan2(x[1][c] - x[1][b], x[0][c] - x[0][b]) - Math.atan2(x[1][b] - x[1][a], x[0][b] - x[0][a]))) / Math.max(1, (g + h) / 2 / STEP);
  const at = Array.from({ length: n }, () => []);
  triples.forEach((t, k) => at[t[1]].push(k));
  for (let round = 0; round < 8; round++) {
    const w = gain.map((g, k) => (g * L4 * 2) / (triples[k][3] + triples[k][4]));
    for (const c of [0, 1]) solve({ n, order, weight, triples, w }, target[c].map((t, i) => t * weight[i]), x[c]);
    // Real street corners here go down to about 16 m radius (7 degrees a sample). Stiffen only what bends harder, together with their neighbours.
    const hot = new Set();
    triples.forEach((t, k) => { if (turn(t) > (served[t[1]] ? 0.14 : 0.12)) for (const v of t.slice(0, 3)) for (const q of at[v]) hot.add(q); });
    if (!hot.size) break;
    if (round < 8 - 1) for (const k of hot) gain[k] *= 1.25;
  }
  const r2 = (v) => Math.round(v * 100) / 100;
  let moved = 0;
  edges.forEach((e, i) => {
    const pts = vars[i].map((v) => [x[0][v], x[1][v]]);
    pts.forEach((p, k) => { moved = Math.max(moved, Math.hypot(p[0] - coords[i].pts[k][0], p[1] - coords[i].pts[k][1])); });
    const count = Math.max(1, Math.round(even(pts, 1).length / STEP));
    e.xz = even(pts, count).pts.map(([a, b]) => [r2(a), r2(b)]);
    e.length = r2(even(e.xz, 1).length);
  });
  return { moved, nodes: Array.from({ length: nodeCount }, (_, v) => [r2(x[0][v]), r2(x[1][v])]) };
}

/** Least-squares plane through [x, z, h] points. */
function plane(points) {
  const n = points.length, m = [0, 1, 2].map((c) => points.reduce((a, p) => a + p[c], 0) / n);
  let xx = 0, xz = 0, zz = 0, xh = 0, zh = 0;
  for (const p of points) { const [x, z, h] = p.map((v, c) => v - m[c]); xx += x * x; xz += x * z; zz += z * z; xh += x * h; zh += z * h; }
  const det = xx * zz - xz * xz, a = (xh * zz - zh * xz) / det, b = (zh * xx - xh * xz) / det;
  return (x, z) => m[2] + a * (x - m[0]) + b * (z - m[1]);
}

/**
 * Rail heights: follows the measured ground smoothly, spans bridges and tunnels, keeps gradients drivable.
 * `indoors(x, z)` marks depot halls, where ground measurements mean nothing. Each depot yard is laid on one sloping plane.
 * `points` are heights measured on the track itself ([x, z, h]); `terrain` is the coarse grid, used where there are none.
 * With `deep`, tunnels lie that far below the ground once they are `slope` metres in, instead of only spanning between their mouths.
 */
export function smoothHeights(edges, nodeCount, terrain, points, indoors, { reach = 20, maxGrade = 0.07, deep = 0, slope = 150 } = {}) {
  const coords = edges.map((e) => ({ n: e.xz.length - 1, h: Math.max(0.05, e.length / (e.xz.length - 1)) }));
  const { n, vars, triples, order } = sampleGraph(edges, nodeCount, coords);
  const target = new Float64Array(n), weight = new Float64Array(n), px = new Float64Array(n), pz = new Float64Array(n), owner = new Int32Array(n).fill(-1);
  const off = new Uint8Array(n), seg = [], near = Array.from({ length: n }, () => []);
  edges.forEach((e, i) => vars[i].forEach((v, k) => {
    const [a, b] = e.xz[k], h = coords[i].h;
    px[v] = a; pz[v] = b; target[v] = terrain(a, b); weight[v] += h * 0.05;
    if (v >= nodeCount) owner[v] = i;
    if (e.tunnel || e.bridge) off[v] = 1;
    if (k) { const u = vars[i][k - 1]; seg.push([u, v, h]); near[v].push([u, h]); near[u].push([v, h]); }
  }));
  const cells = new Map(), cell = (a, b) => `${Math.floor(a / 10)},${Math.floor(b / 10)}`;
  for (let v = 0; v < n; v++) { const c = cell(px[v], pz[v]); if (!cells.has(c)) cells.set(c, []); cells.get(c).push(v); }
  const around = (a, b) => { const out = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push(...(cells.get(cell(a + i * 10, b + j * 10)) ?? [])); return out; };
  const measured = new Set(), sure = new Set(); // sure: true even on a bridge, see underbridge.mjs
  const inside = new Uint8Array(n).fill(1); edges.forEach((e, i) => { if (!e.tunnel) for (const v of vars[i]) inside[v] = 0; });
  // `open` in place of true: only for track in the open, not a tunnel that crosses under it there, and the nearest of them counts, a little
  // further off too, as curves are laid up to 1.6 m from the lines they were measured along.
  const nearest = new Map();
  for (const [a, b, h, known] of points) if (!indoors(a, b)) for (const v of around(a, b)) {
    const d = Math.hypot(px[v] - a, pz[v] - b), open = known === 'open'; if (!(d < (open ? 2 : 1.3)) || (open && (inside[v] || d >= (nearest.get(v) ?? Infinity) || (d >= 1.3 && sure.has(v) && !nearest.has(v))))) continue;
    if (open) nearest.set(v, d);
    target[v] = h; measured.add(v); if (known) sure.add(v);
  }
  for (const v of measured) weight[v] += 10;
  // Ground heights near portals and abutments may belong to the wrong level: trust them only a little way off.
  const depth = new Float64Array(n).fill(Infinity), queue = [];
  for (let v = 0; v < n; v++) if (off[v]) { depth[v] = 0; queue.push(v); }
  while (queue.length) { const v = queue.shift(); for (const [u, h] of near[v]) if (depth[v] + h < Math.min(depth[u], 20)) { depth[u] = depth[v] + h; queue.push(u); } }
  for (let v = 0; v < n; v++) weight[v] *= sure.has(v) ? 1 : off[v] ? 1e-5 : depth[v] < 20 ? 0.02 + 0.3 * (depth[v] / 20) : 1;
  if (deep) { // how far into the tunnel each sample is, from the nearest piece in the open
    const into = new Float64Array(n).fill(Infinity), line = [];
    edges.forEach((e, i) => { if (!e.tunnel) for (const v of vars[i]) { into[v] = 0; line.push(v); } });
    while (line.length) { const v = line.shift(); for (const [u, h] of near[v]) if (into[v] + h < Math.min(into[u], slope)) { into[u] = into[v] + h; line.push(u); } }
    edges.forEach((e, i) => { if (e.tunnel) for (const v of vars[i]) if (!sure.has(v) && into[v] > 0) { target[v] -= deep * Math.min(1, into[v] / slope); weight[v] = coords[i].h * 0.05 * Math.min(1, into[v] / 40); } });
  }
  for (const id of new Set(edges.map((e) => e.depot).filter(Boolean))) {
    const yard = new Set(edges.flatMap((e, i) => (e.depot === id ? vars[i] : [])));
    const level = plane([...yard].filter((v) => measured.has(v)).map((v) => [px[v], pz[v], target[v]]));
    const way = new Map([...yard].filter((v) => near[v].some(([u]) => !yard.has(u))).map((v) => [v, 0])), line = [...way.keys()];
    while (line.length) { const v = line.shift(); for (const [u, h] of near[v]) if (yard.has(u) && way.get(v) + h < Math.min(way.get(u) ?? Infinity, 40)) { way.set(u, way.get(v) + h); line.push(u); } }
    for (const v of yard) { target[v] = level(px[v], pz[v]); weight[v] = 20 * Math.min(1, (way.get(v) ?? 40) / 40) ** 2 + 1e-3; } // free near the exits, to join the main line
  }
  // Tracks side by side in the same street lie at the same height. So do the metro's two tracks side by side in a tunnel, where they share
  // one hall or tube: those that only cross, one over the other, run at an angle there.
  const springs = [], heading = (v) => { const [u] = near[v][0] ?? [v]; return Math.atan2(pz[v] - pz[u], px[v] - px[u]); };
  const tube = (v, u, d) => deep && d < 7.5 && Math.abs(Math.cos(heading(v) - heading(u))) > 0.98;
  for (let v = 0; v < n; v++) if (!off[v] || deep) {
    const best = new Map();
    for (const u of around(px[v], pz[v])) {
      const d = Math.hypot(px[u] - px[v], pz[u] - pz[v]);
      if (u > v && (off[u] || off[v] ? tube(v, u, d) : d < 10) && owner[u] !== owner[v] && !near[v].some(([q]) => q === u) && d < (best.get(owner[u])?.d ?? Infinity)) best.set(owner[u], { u, d });
    }
    // But where both are known to lie apart, as the Ring's beside Sognsvannsbanen's on their way under them by Berg, each keeps its own; and a
    // tunnel beside track in the open whose height is known does not pull at it.
    const apart = (u) => ((nearest.has(u) || nearest.has(v)) && sure.has(u) && sure.has(v) && Math.abs(target[u] - target[v]) > 0.5) || (inside[u] !== inside[v] && nearest.has(inside[u] ? v : u));
    for (const { u, d } of best.values()) if (!apart(u)) springs.push([v, u, d < 6 ? 20 : 6]);
  }
  const y = Float64Array.from(target), want = new Float64Array(seg.length), w = Float64Array.from(triples, (t) => (reach ** 4 * 2) / (t[3] + t[4]));
  for (let round = 0; round < 12; round++) {
    const rhs = target.map((t, i) => t * weight[i]), pairs = [...springs];
    seg.forEach(([a, b, h], k) => { // pull steep stretches towards the steepest allowed gradient
      if (!want[k]) return;
      const q = (reach ** 2 * 30) / h;
      pairs.push([a, b, q]); rhs[b] += q * want[k] * h; rhs[a] -= q * want[k] * h;
    });
    solve({ n, order, weight, triples, w, pairs }, rhs, y);
    let steep = 0;
    seg.forEach(([a, b, h], k) => { const g = (y[b] - y[a]) / h; if (Math.abs(g) > maxGrade + 0.001) { want[k] = Math.sign(g) * maxGrade * 0.99; steep++; } });
    if (!steep) break;
  }
  const r2 = (v) => Math.round(v * 100) / 100;
  edges.forEach((e, i) => { e.y = vars[i].map((v) => r2(y[v])); });
  return Array.from({ length: nodeCount }, (_, v) => r2(y[v]));
}

/**
 * The heights `y` (a list for each edge) rounded off over `reach` metres wherever they bend, through the junctions too: all but those `held`,
 * which only lend their slope to the rest. `ties` are pairs of samples, [edge, sample, edge, sample], that go along with each other. Rounded to
 * the centimetre, and a node at one height at the end of every edge.
 */
export function rounded(edges, nodeCount, y, held, reach, ties = []) {
  const coords = edges.map((e) => ({ n: e.xz.length - 1, h: Math.max(0.05, e.length / (e.xz.length - 1)) }));
  const { n, vars, triples, order } = sampleGraph(edges, nodeCount, coords), x = new Float64Array(n), weight = new Float64Array(n), stiff = Float64Array.from(triples, (t) => (reach ** 4 * 2) / (t[3] + t[4]));
  edges.forEach((e, i) => vars[i].forEach((v, k) => { x[v] = y[i][k]; weight[v] = Math.max(weight[v], held[i][k] ? reach ** 4 : coords[i].h); }));
  solve({ n, order, weight, triples, w: stiff, pairs: ties.map(([i, k, j, m]) => [vars[i][k], vars[j][m], 2e4]) }, Float64Array.from(x, (v, i) => v * weight[i]), x, 1e-9, 4000);
  return vars.map((l) => l.map((v) => Math.round(x[v] * 100) / 100));
}

/** A drive along consecutive edges, with positions measured from its start. */
export class Run {
  constructor(edges, links) {
    this.edges = edges; this.links = links; this.offs = [0]; this.pts = [];
    links.forEach((l, i) => {
      const e = edges[l.edge], k = e.xz.length - 1;
      for (let j = i ? 1 : 0; j <= k; j++) this.pts.push({ xz: e.xz[l.dir === 1 ? j : k - j], s: this.offs[i] + (e.length * j) / k, i });
      this.offs.push(this.offs[i] + e.length);
    });
    this.length = this.offs.at(-1);
  }
  /** Run position -> edge position. */
  at(s) {
    let i = 0;
    while (i < this.links.length - 1 && this.offs[i + 1] <= s) i++;
    return { i, ...this.links[i], s: this.local(i, s) };
  }
  local(i, s) { const l = this.links[i], L = this.edges[l.edge].length, d = Math.max(0, Math.min(L, s - this.offs[i])); return l.dir === 1 ? d : L - d; }
  /** Nearest place on the run between two positions: s along it, d away from it, side (positive = right of travel). */
  locate([x, z], lo = -Infinity, hi = Infinity) {
    let best = { s: 0, d: Infinity, side: 0 };
    for (let k = 1; k < this.pts.length; k++) {
      const p = this.pts[k - 1], q = this.pts[k];
      if (q.s < lo || p.s > hi) continue;
      const dx = q.xz[0] - p.xz[0], dz = q.xz[1] - p.xz[1], l = dx * dx + dz * dz;
      if (!l) continue;
      const t = Math.max(0, Math.min(1, ((x - p.xz[0]) * dx + (z - p.xz[1]) * dz) / l)), ex = x - p.xz[0] - t * dx, ez = z - p.xz[1] - t * dz, d = Math.hypot(ex, ez);
      if (d < best.d) best = { s: p.s + t * (q.s - p.s), d, side: (dx * ez - dz * ex) / Math.sqrt(l) };
    }
    return best;
  }
}
