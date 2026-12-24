// What happens along the tracks: stops, line paths, speed limits, signals and depots.
import { Run, ahead, other } from './track.mjs';
import { inside, underground } from './osm.mjs';

const r1 = (v) => Math.round(v * 10) / 10;
const TRAM = 34.2; // length of an SL18
const BACK = TRAM + 2.3; // from the buffers to its front, when it sets out from a track's end
const isPlatform = (t) => t?.public_transport === 'platform' || t?.railway === 'platform';

/** Where the platform lies along a run near position `at`, for trams driving the run; `half` its length either side where the map has none. */
export function placeStop(run, at, outline, half = 20) {
  let from = at - half, to = at + half, side = 1;
  if (outline?.length > 1) {
    const hits = outline.map((p) => run.locate(p, at - 100, at + 100)).filter((h) => h.d < 25);
    if (hits.length) {
      const a = Math.min(...hits.map((h) => h.s)), b = Math.max(...hits.map((h) => h.s));
      side = Math.sign(hits.reduce((q, h) => q + h.side, 0)) || 1;
      if (b - a > 20) [from, to] = [a, b];
      else [from, to] = [(a + b) / 2 - half, (a + b) / 2 + half];
    }
  }
  from = Math.max(0, from); to = Math.min(run.length, to);
  // Out of a track with buffers the marker stands a tram's length from them, though the platform (Bekkestua) is a little shorter.
  let marker = Math.max(from + 1, to - 2);
  if (marker < BACK && marker > BACK - 6 && run.length > BACK + 10) { marker = BACK; to = Math.max(to, BACK + 0.2); }
  const front = run.at(marker), e = run.offs[front.i], L = run.edges[front.edge].length;
  const cut = [Math.max(from, e), Math.min(to, e + L)].map((s) => r1(run.local(front.i, s))).sort((p, q) => p - q);
  return { edge: front.edge, dir: front.dir, s: r1(front.s), from: cut[0], to: cut[1], side, outline };
}

/** `own` gives the platform of a stop by hand (OSM node -> way), where it is too long for its corners to be near the marker. */
export function buildStops({ index, routes }, geo, graph, own = new Map()) {
  const { edges, paths } = graph, stops = [], lines = new Map(), used = new Map(), notes = [];
  const shape = (e) => (e?.type === 'way' ? geo.line(e) : e?.type === 'relation' ? geo.polygons(e)[0]?.outer : undefined);
  const add = (stop, ref) => {
    const same = stops.find((q) => q.edge === stop.edge && q.dir === stop.dir && q.name === stop.name && Math.abs(q.s - stop.s) < 30);
    if (same) { if (ref && !same.lines.includes(ref)) same.lines.push(ref); return same.id; }
    stops.push({ id: stops.length, ...stop, lines: ref ? [ref] : [] });
    return stops.length - 1;
  };
  const extend = (path, want, from) => { // carries on along the straightest track until there is `want` metres
    const out = [];
    let l = from, got = 0;
    while (got < want) {
      const n = [...ahead(edges, l)].sort((p, q) => Math.abs(p.turn) - Math.abs(q.turn))[0];
      if (!n || [...path, ...out].some((p) => p.edge === n.edge)) break;
      l = { edge: n.edge, dir: n.dir }; out.push(l); got += edges[n.edge].length;
    }
    return out;
  };
  const platforms = [...index.values()].filter((e) => e.type !== 'node' && isPlatform(e.tags) && e.tags.subway !== 'yes').map((e) => ({ e, p: shape(e) })).filter((q) => q.p?.length > 1);
  const findPlatform = (name, pos, run, s) => platforms.map(({ e, p }) => ({ e, p, d: Math.min(...p.map((c) => Math.hypot(c[0] - pos[0], c[1] - pos[1]))) }))
    .filter((c) => c.d < 30 && (!c.e.tags.name || c.e.tags.name.startsWith(name.slice(0, 5)))).map((c) => ({ ...c, side: Math.abs(run.locate(c.p[0], s - 60, s + 60).side) }))
    .filter((c) => c.side < 8).sort((a, b) => a.side - b.side)[0];
  routes.forEach((r, k) => {
    let path = paths[k], run = new Run(edges, path);
    const members = r.members, list = [];
    members.forEach((m, i) => {
      if (!m.role.startsWith('stop')) return;
      const n = index.get(`${m.type}/${m.ref}`), after = members[i + 1], platform = after?.role.startsWith('platform') ? index.get(`${after.type}/${after.ref}`) : undefined;
      const name = n?.tags?.name ?? platform?.tags?.name;
      if (!name) { notes.push(`no name for stop ${m.ref} on ${r.tags.name}`); return; }
      list.push({ id: m.ref, name: name.replace(/ \([A-Z]\)$/, ''), at: geo.pos(m.ref), outline: shape(platform), shelter: platform?.tags?.shelter === 'yes' || undefined });
      used.set(m.ref, true);
    });
    // A tram must fit on the path behind the first marker, and the last stop needs a little track after it.
    const s0 = run.locate(list[0].at).s, s1 = run.locate(list.at(-1).at).s;
    if (s0 < 65) path = [...extend(path, 65 - s0, other(path[0])).map(other).reverse(), ...path];
    if (run.length - s1 < 45) path = [...path, ...extend(path, 45 - (run.length - s1), path.at(-1))];
    run = new Run(edges, path);
    let last = 0;
    const ids = list.map((q) => {
      const hit = run.locate(q.at, last - 5);
      if (hit.d > 3) notes.push(`${r.tags.name}: ${q.name} is ${hit.d.toFixed(1)} m from the path`);
      last = hit.s;
      const found = q.outline ? undefined : findPlatform(q.name, q.at, run, hit.s);
      return add({ name: q.name, ...placeStop(run, hit.s, q.outline ?? found?.p), shelter: q.shelter || found?.e.tags.shelter === 'yes' || undefined }, r.tags.ref);
    });
    if (!lines.has(r.tags.ref)) lines.set(r.tags.ref, { id: r.tags.ref, dirs: [] });
    lines.get(r.tags.ref).dirs.push({ from: r.tags.from, to: r.tags.to, length: r1(run.length), path, stops: ids });
  });

  // Named stops on track that no line uses today.
  edges.forEach((e, i) => e.ids.forEach((id, k) => {
    const t = index.get(`node/${id}`).tags;
    if (used.has(id) || !t?.name || !(t.railway === 'tram_stop' || (t.public_transport === 'stop_position' && t.tram === 'yes'))) return;
    used.set(id, true);
    for (const dir of e.way ? [e.way] : [1, -1]) {
      const back = extend([], 60, { edge: i, dir: -dir }).map(other).reverse(), on = extend([{ edge: i, dir }], 60, { edge: i, dir });
      const run = new Run(edges, [...back, { edge: i, dir }, ...on]), hit = run.locate(geo.pos(id), run.offs[back.length], run.offs[back.length + 1]);
      const mine = own.has(id) && index.get(`way/${own.get(id)}`), near = mine ? { e: mine, p: shape(mine) } : findPlatform(t.name, geo.pos(id), run, hit.s);
      const n = stops.length;
      add({ name: t.name.replace(/ \([A-Z]\)$/, ''), ...placeStop(run, hit.s, near?.p), shelter: near?.e.tags.shelter === 'yes' || undefined });
      if (stops.length > n) notes.push(`extra stop ${t.name} on edge ${i} dir ${dir}`);
    }
  }));
  for (const s of stops) { s.lines.sort(); if (s.outline) s.outline = s.outline.flatMap(([x, z]) => [r1(x), r1(z)]); }
  return { stops, lines: [...lines.values()].sort((a, b) => a.id.localeCompare(b.id)), notes };
}

// The metro's curves are banked: up to 100 mm of cant, and 80 mm more than that felt by the passengers (about 0.5 m/s2).
// Through switches there is no cant. 70 is the MX3000's line speed.
export const CANT = 100, DEFICIENCY = 80;
export const metroCurve = (radius, cant = CANT) => Math.min(70, Math.max(10, Math.floor(Math.sqrt((radius * (cant + DEFICIENCY)) / 11.8) / 5) * 5));

/** Radius of a line of points {xz, s} through three points `half` metres apart, at every point; Infinity near the ends. */
export function radii(pts, length, half) {
  const n = pts.length, at = (s) => {
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m].s <= s) lo = m; else hi = m; }
    const p = pts[lo].xz, q = pts[hi].xz, t = pts[hi].s > pts[lo].s ? (s - pts[lo].s) / (pts[hi].s - pts[lo].s) : 0;
    return [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])];
  };
  return pts.map(({ s, xz: b }) => {
    if (s < half || s > length - half) return Infinity;
    const a = at(s - half), c = at(s + half), area2 = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    return area2 < 1e-9 ? Infinity : (Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1]) * Math.hypot(a[0] - c[0], a[1] - c[1])) / (2 * area2);
  });
}

/** The same over the line averaged twice over +-20 m, so that a single kink in OSM's line counts as the gentle curve it is. */
export function smoothRadii(pts, length) {
  const box = (xs) => {
    const out = [];
    let lo = 0, hi = 0, sx = 0, sz = 0;
    for (const p of xs) {
      while (hi < xs.length && xs[hi].s <= p.s + 20) { sx += xs[hi].xz[0]; sz += xs[hi].xz[1]; hi++; }
      while (xs[lo].s < p.s - 20) { sx -= xs[lo].xz[0]; sz -= xs[lo].xz[1]; lo++; }
      out.push({ s: p.s, xz: [sx / (hi - lo), sz / (hi - lo)] });
    }
    return out;
  };
  return radii(box(box(pts)), length, 20);
}

/**
 * The metro's signs: the quickest limits that keep under `limit` at every point and each hold for 50 m at least (but at the
 * ends), where a sign costs half a second. Dropping a short stretch to its lower neighbour instead would take a run of short
 * steps, as out of a curve, down to the lowest of them.
 */
function signs(limit, pts, length) {
  const n = limit.length, at = (k) => (k < n ? pts[k].s : length), best = new Float64Array(n + 1).fill(Infinity), from = new Int32Array(n + 1), speed = new Float64Array(n + 1);
  best[0] = 0;
  for (let j = 1; j <= n; j++) { // the last stretch before point j starts at point i
    let v = Infinity;
    for (let i = j - 1; i >= 0; i--) {
      v = Math.min(v, limit[i]);
      const len = at(j) - at(i);
      if (len > 400 && i < j - 1) break; // a longer one is as quick cut in two
      if (len < 50 && i > 0 && j < n) continue;
      const t = best[i] + (len * 3.6) / v + 0.5;
      if (t < best[j]) { best[j] = t; from[j] = i; speed[j] = v; }
    }
  }
  const out = [];
  for (let j = n; j > 0; j = from[j]) out.unshift({ s: at(from[j]), v: speed[j] });
  return out.filter((q, k) => k === 0 || q.v !== out[k - 1].v);
}

/** Speed limits: the limit of the track or its street, combined with what the curves allow. */
export function addLimits(edges, chains, index, geo) {
  const cell = (x, z) => `${Math.floor(x / 10)},${Math.floor(z / 10)}`, cells = new Map();
  const runs = chains.map((c) => new Run(edges, c));
  for (const run of runs) run.pts.forEach((p, k) => {
    p.street = { d: 9, v: 0 }; p.k = k; p.run = run;
    const c = cell(...p.xz);
    if (!cells.has(c)) cells.set(c, []);
    cells.get(c).push(p);
  });
  for (const e of index.values()) {
    if (e.type !== 'way' || !/^(primary|secondary|tertiary|residential|unclassified|living_street|busway|pedestrian)$/.test(e.tags?.highway) || underground(e.tags)) continue;
    const v = parseInt(e.tags.maxspeed) || (/pedestrian|living/.test(e.tags.highway) ? 20 : 0);
    if (!v) continue;
    const line = geo.line(e);
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), n = Math.ceil(l / 4);
      for (let k = 0; k < n; k++) {
        const x = a[0] + (dx * k) / n, z = a[1] + (dz * k) / n;
        for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) for (const t of cells.get(cell(x + p * 10, z + q * 10)) ?? []) {
          const d = Math.hypot(t.xz[0] - x, t.xz[1] - z);
          if (d >= t.street.d) continue;
          // Only streets running along the track count; cross streets have their own limits.
          const u = t.run.pts[Math.max(0, t.k - 1)].xz, w = t.run.pts[Math.min(t.run.pts.length - 1, t.k + 1)].xz, tx = w[0] - u[0], tz = w[1] - u[1];
          if (Math.abs(dx * tx + dz * tz) > 0.85 * l * Math.hypot(tx, tz)) t.street = { d, v };
        }
      }
    }
  }
  for (const run of runs) {
    const { pts, links } = run, n = pts.length;
    // The mapped limit of the track itself, by the OSM way under each sample.
    const own = links.map((l) => {
      const e = edges[l.edge], marks = [0];
      for (let k = 1; k < e.pts.length; k++) marks.push(marks[k - 1] + Math.hypot(e.pts[k][0] - e.pts[k - 1][0], e.pts[k][1] - e.pts[k - 1][1]));
      return (s) => { const at = (s / e.length) * marks.at(-1); let k = 0; while (k < e.segs.length - 1 && marks[k + 1] < at) k++; return parseInt(e.segs[k].way.tags.maxspeed) || 0; };
    });
    const slow = links.map((l) => { const e = edges[l.edge]; return e.depot || e.segs.some((s) => s.way.tags.service === 'yard') ? 15 : 0; });
    // The metro is off the streets: their limits do not count, and it runs at 70 where nothing says otherwise.
    const metro = links.every((l) => edges[l.edge].third);
    let carry = metro ? 70 : 30;
    const heading = (a, b) => Math.atan2(b.xz[1] - a.xz[1], b.xz[0] - a.xz[0]);
    // The metro by its smoothed curves; within 40 m of a switch by the tighter of that and the line as drawn, unbanked.
    // And where the line as drawn still wobbles, no faster than the game's passengers keep their footing over 10 m of it
    // (ROUGH in src/sim/service.ts, with the cant and room for braking): 2.3 m/s2 outwards.
    const smooth = metro && smoothRadii(pts, run.length), drawn = metro && radii(pts, run.length, 15), wobble = metro && radii(pts, run.length, 5);
    const switches = metro && links.flatMap((l, i) => {
      const e = edges[l.edge], ends = l.dir === 1 ? [['a', run.offs[i]], ['b', run.offs[i + 1]]] : [['b', run.offs[i]], ['a', run.offs[i + 1]]];
      return ends.filter(([end]) => e.next[end].length > 1 || e.next[end].some((q) => ahead(edges, other(q)).length > 1)).map(([, s]) => s);
    });
    const raw = pts.map((p, i) => {
      const known = slow[p.i] || own[p.i](run.local(p.i, p.s)) || (metro ? 0 : p.street.v);
      if (known) carry = Math.max(slow[p.i] ? 10 : 15, known);
      if (metro) {
        const near = switches.some((s) => Math.abs(s - p.s) < 40);
        const footing = Math.max(10, Math.floor((Math.sqrt(2.3 * wobble[i]) * 3.6) / 5) * 5);
        return Math.min(carry, footing, near ? metroCurve(Math.min(smooth[i], drawn[i]), 0) : metroCurve(smooth[i]));
      }
      const a = pts[Math.max(0, i - 4)], c = pts[Math.min(n - 1, i + 4)];
      let turn = i < 4 || i > n - 5 ? 0 : heading(p, c) - heading(a, p);
      turn = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
      const radius = (c.s - a.s) / 2 / Math.max(turn, 1e-6);
      return Math.min(carry, 70, Math.max(10, Math.floor((Math.sqrt(0.9 * radius) * 3.6) / 5) * 5));
    });
    // A limit must hold for a while to be worth a sign: spread every low value over +-16 m, then drop short bumps.
    const limit = raw.map((_, i) => Math.min(...raw.slice(Math.max(0, i - 8), i + 9)));
    let limits = [];
    if (metro) limits = signs(limit, pts, run.length);
    else limit.forEach((v, i) => { if (!limits.length || limits.at(-1).v !== v) limits.push({ s: pts[i].s, v }); });
    for (let again = !metro, guard = 0; again && guard < 2000; guard++) {
      again = false;
      for (let i = 0; i < limits.length; i++) {
        const len = (limits[i + 1]?.s ?? run.length) - limits[i].s;
        if (len >= 50 || limits.length === 1) continue;
        const around = [limits[i - 1]?.v, limits[i + 1]?.v].filter((v) => v !== undefined);
        if (around.every((v) => v > limits[i].v)) { // a real slow spot: extend it rather than lose it
          if (i > 0 && limits[i].s - limits[i - 1].s > 60) { limits[i].s -= 50 - len; again = true; }
          continue;
        }
        limits[i].v = Math.min(...around.filter((v) => v <= limits[i].v), limits[i].v); again = true;
        limits = limits.filter((l, k) => k === 0 || l.v !== limits[k - 1].v);
        break;
      }
    }
    links.forEach((l, i) => { // cut the chain's limits up by edge, measured from node a
      const [lo, hi] = [run.offs[i], run.offs[i + 1]], e = edges[l.edge], out = [];
      const parts = limits.map((q, k) => ({ from: Math.max(lo, q.s), to: Math.min(hi, limits[k + 1]?.s ?? run.length), v: q.v })).filter((q) => q.to > q.from + 0.05);
      for (const q of l.dir === 1 ? parts : parts.reverse()) { const s = r1(l.dir === 1 ? q.from - lo : hi - q.to); out.push({ s, v: q.v }); }
      if (!out.length) out.push({ s: 0, v: limits.findLast((q) => q.s <= lo + 0.1)?.v ?? 15 });
      out[0].s = 0;
      e.limits = out.filter((q, k) => k === 0 || q.v !== out[k - 1].v);
    });
  }
}

/** A tram signal before every mapped traffic light group. */
export function buildSignals(edges, chains, stops, index, geo) {
  const lights = [...index.values()].filter((e) => e.type === 'node' && (e.tags?.highway === 'traffic_signals' || e.tags?.crossing === 'traffic_signals')).map((e) => geo.pos(e.id));
  const signals = [];
  for (const chain of chains) for (const links of [chain, chain.map(other).reverse()]) {
    const run = new Run(edges, links), xs = run.pts.map((p) => p.xz[0]), zs = run.pts.map((p) => p.xz[1]);
    const box = [Math.min(...xs) - 10, Math.max(...xs) + 10, Math.min(...zs) - 10, Math.max(...zs) + 10];
    const hits = lights.filter(([x, z]) => x > box[0] && x < box[1] && z > box[2] && z < box[3]).map((p) => run.locate(p)).filter((h) => h.d < 9).map((h) => h.s).sort((a, b) => a - b);
    const marks = stops.flatMap((q) => links.flatMap((l, i) => (l.edge === q.edge && l.dir === q.dir ? [{ from: run.offs[i] + (l.dir === 1 ? q.from : edges[l.edge].length - q.to), s: run.offs[i] + (l.dir === 1 ? q.s : edges[l.edge].length - q.s) }] : [])));
    let group = -Infinity;
    for (const s of hits) {
      if (s - group > 45) {
        let at = s - 8;
        const stop = marks.find((q) => at > q.from - 2 && at < q.s + 6);
        if (stop) at = stop.s + 6; // never put a signal where it would block a correct stop
        if (at > 5 && at < run.length - 5) {
          const p = run.at(at), e = edges[p.edge];
          if (!e.depot && !e.tunnel && !e.third && (e.way === 0 || e.way === p.dir)) signals.push({ edge: p.edge, s: r1(p.s), dir: p.dir });
        }
      }
      group = s;
    }
  }
  return signals.sort((a, b) => a.edge - b.edge || a.s - b.s);
}

/**
 * The trams' own track beyond Øraker, by OSM way: through the Øraker tunnel to Kolsåsbanen, their tracks with low platforms beside the metro's at
 * Jar, and the two that end at buffers in the middle of the station at Bekkestua, with the way in and the way out. Mapped as disused since the
 * trams stopped running there in 2024, and laid again (per the user, December 2026). Kolsåsbanen itself is the metro's, with a wire for the
 * trams between the two (`joinTrams` in tools/metro.mjs joins the tracks where they meet). `stops` are stops there that no line calls at as a
 * rule, with their platforms: track 3 at Bekkestua, for a tram that comes while another stands on track 4.
 */
export const JAR = {
  ways: [1463653675, 1577653347, 136445294, 136445293, 112089062, 112089066, 257333438, 156494627, 156494616, 156494633],
  stops: { 2064795838: 363222815 },
};
/** Where the trams' own tracks beside the metro's leave and join its main tracks. There the trams' track is drawn to the metro's, not the metro's to it. */
export const SIDINGS = JAR.ways.slice(4);
/** Set this for line 13 to call at Ringstabekk too, at the metro's high platforms. The trams ran past it, as they had no platforms there. */
export const RINGSTABEKK = false;
/** Line 13 between Øraker and Bekkestua: OSM's two routes, and their stops with the platforms, in driving order. */
export const TRAMLINE = {
  out: 3449391, home: 3201249,
  stops: {
    out: [[1275012086, 156643943], ...(RINGSTABEKK ? [[1713101508, 156494613]] : []), [2064795834, 363222816]],
    home: [[2064795834, 363222816], ...(RINGSTABEKK ? [[1713101327, 156494628]] : []), [1275012193, 156643942]],
  },
};

// Chosen by hand from OSM: which buildings are halls, and heights where none are mapped.
const DEPOTS = [
  { id: 'grefsen', name: 'Grefsen trikkebase', buildings: [
    { way: 59566031, hall: true, h: 8 }, { way: 1023064160, hall: false, h: 14 },
  ] },
  { id: 'holtet', name: 'Holtet trikkebase', site: 28175380, buildings: [
    { way: 143014180, hall: true, h: 8 }, { way: 143014181, hall: true, h: 9, name: 'Holtet vognhall (1917)' }, { way: 864595881, hall: true, h: 8 },
    { way: 272562011, hall: false }, { way: 143014182, hall: false },
  ] },
];
export const DEPOT_WAYS = new Set(DEPOTS.flatMap((d) => d.buildings.map((b) => b.way)));

export function depotSites(index, geo) {
  return DEPOTS.map((d) => {
    const buildings = d.buildings.flatMap((b) => {
      const way = index.get(`way/${b.way}`), outer = way?.nodes && geo.line(way);
      if (!outer) { console.warn(`depot building ${b.way} is missing from the tiles`); return []; }
      const t = way?.tags ?? {}, levels = parseFloat(t['building:levels']);
      return [{ outer, hall: b.hall, name: b.name ?? t.name, h: parseFloat(t.height) || b.h || (levels ? levels * 3.3 + 1.2 : 6) }];
    });
    const site = d.site && index.get(`way/${d.site}`), ring = site && geo.line(site), halls = buildings.filter((b) => b.hall);
    const c = halls.length ? halls[0].outer.reduce((a, p) => [a[0] + p[0] / halls[0].outer.length, a[1] + p[1] / halls[0].outer.length], [0, 0]) : undefined;
    return { ...d, ring, buildings, owns: (way) => !!c && geo.line(way).some((p) => (ring && inside(p, ring)) || halls.some((h) => inside(p, h.outer)) || (way.tags.service === 'yard' && Math.hypot(p[0] - c[0], p[1] - c[1]) < 250)) };
  });
}

/** Chooses where a tram waits: front just out of a hall if possible, with the shortest way out to the lines. */
export function buildDepots(edges, sites) {
  const notes = [], flat = (ring) => ring.slice(0, -1).flatMap(([x, z]) => [r1(x), r1(z)]);
  const wayOut = (start) => { // Dijkstra over (edge, direction); running against the normal direction costs more
    const cost = new Map(), open = [{ l: start, c: 0 }];
    while (open.length) {
      open.sort((a, b) => a.c - b.c);
      const { l, c } = open.shift(), k = `${l.edge}/${l.dir}`, e = edges[l.edge];
      if (cost.has(k)) continue;
      cost.set(k, c);
      if (e.lines.length && (e.way === 0 || e.way === l.dir)) return { c, onto: l };
      for (const n of ahead(edges, l)) { const f = edges[n.edge]; open.push({ l: n, c: c + f.length * (f.way === -n.dir ? 4 : 1) }); }
    }
  };
  const behind = (l, s, hops = 0) => { // longest track behind a tram standing at s
    const e = edges[l.edge], own = l.dir === 1 ? s : e.length - s;
    if (own > 60 || hops > 30) return own;
    return own + Math.max(0, ...ahead(edges, other(l)).map((n) => behind(other(n), n.dir === 1 ? 0 : edges[n.edge].length, hops + 1)));
  };
  const depots = sites.map((d) => {
    const tracks = edges.flatMap((e, i) => (e.depot === d.id ? [i] : [])), halls = d.buildings.filter((b) => b.hall), spots = [];
    for (const edge of tracks) for (const dir of [1, -1]) {
      const out = wayOut({ edge, dir }), e = edges[edge], k = e.xz.length - 1;
      if (!out) continue;
      for (let j = 0; j <= k; j++) {
        const s = (e.length * (dir === 1 ? j : k - j)) / k, p = e.xz[dir === 1 ? j : k - j], indoors = halls.some((h) => inside(p, h.outer));
        if (indoors || (dir === 1 ? s : e.length - s) < 1) continue;
        const back = e.xz[Math.max(0, Math.min(k, (dir === 1 ? j : k - j) - dir * 3))], leaving = halls.some((h) => inside(back, h.outer)), room = behind({ edge, dir }, s);
        if (room < TRAM + 1.8) continue;
        spots.push({ edge, dir, s: r1(s), room, cost: out.c + (dir === 1 ? e.length - s : s) + (leaving ? 0 : 300), leaving });
      }
    }
    spots.sort((a, b) => a.cost - b.cost);
    const best = spots[0];
    if (!best) notes.push(`${d.id}: no start found`);
    else notes.push(`${d.id}: ${tracks.length} track edges, start edge ${best.edge} dir ${best.dir} s ${best.s}, ${best.room.toFixed(0)} m behind, ${best.leaving ? 'nose out of the hall' : 'in the open'}, cost to the line ${best.cost.toFixed(0)}`);
    return {
      id: d.id, name: d.name, start: best ? { edge: best.edge, dir: best.dir, s: best.s } : undefined, tracks, area: d.ring && flat(d.ring),
      buildings: d.buildings.map((b) => ({ p: flat(b.outer), o: [], h: r1(b.h), name: b.name, hall: b.hall })),
    };
  });
  return { depots, notes };
}
