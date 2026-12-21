// The Oslo Metro (T-banen) as track of its own (docs/metro-plan.md, step 3): which OSM ways, which way trains run on them, and the stations.
import { Run, ahead, other } from './track.mjs';
import { placeStop } from './railway.mjs';
import { underground } from './osm.mjs';

/** Where the metro is laid from: the shared tunnel under the city. Everything that hangs together with it in the tiles comes along. */
const SEED = 'Fellestunnelen';
/** Platforms on the metro are as long as a six-car train and a little more, where the map has no outline for them. */
const PLATFORM = 110;
/**
 * The stations laid so far (docs/metro-plan.md), as OSM names them. Each line runs `BEYOND` metres past the last of these, though the map may
 * reach further: so a line is laid a stage at a time.
 */
export const LAID = new Set([
  // The shared tunnel, the Ring as far as Storo, Løren off it and Frøen on Holmenkollbanen (step 3).
  'Majorstuen', 'Nationaltheatret', 'Stortinget', 'Jernbanetorget', 'Grønland', 'Tøyen', 'Carl Berners plass', 'Sinsen', 'Storo', 'Løren', 'Frøen',
  // Line 5: the Ring closed.
  'Nydalen', 'Ullevål stadion', 'Forskningsparken', 'Blindern',
  // Line 5 out to its ends (Ruter; no.wikipedia, "T-banen i Oslo" and "Sognsvannsbanen", 2026): Sognsvannsbanen, and Grorudbanen from Carl
  // Berners plass by Hasle.
  'Berg', 'Tåsen', 'Østhorn', 'Holstein', 'Kringsjå', 'Sognsvann',
  'Hasle', 'Økern', 'Risløkka', 'Vollebekk', 'Linderud', 'Veitvet', 'Rødtvet', 'Kalbakken', 'Ammerud', 'Grorud', 'Romsås', 'Rommen', 'Stovner', 'Vestli',
  // Line 2 west on Røabanen as far as Ekraveien (OSM's route relations; no.wikipedia, "Røabanen"). Kolsåsbanen parts from it at Smestad.
  'Borgen', 'Smestad', 'Makrellbekken', 'Holmen', 'Hovseter', 'Røa', 'Ekraveien',
]);
const station = (name) => name.replace(/ (T-bane|stasjon|\([A-Z]\))$/, '');
const isPlatform = (t) => (t?.railway === 'platform' || t?.public_transport === 'platform') && t.subway === 'yes';

/**
 * The metro's ways, cut where the map data ends: above ground only as far as Kartverket's heights reach (`covered`), as the land there would be
 * guessed; in the tunnels as far as the ways are mapped. The yards and sidings stay out, and so does Kolsåsbanen beyond Jar (JAR in railway.mjs).
 * Ways are tagged x:metro and x:third (a third rail, no wire); pieces of a cut way get ids of their own, as the graph knows a way by its id.
 */
export function metroWays(index, geo, covered, skip) {
  nameStops(index, geo);
  const ways = [...index.values()].filter((w) => w.type === 'way' && w.tags?.railway === 'subway' && !/^(yard|siding)$/.test(w.tags.service) && !skip.has(w.id));
  const pieces = [];
  for (const w of ways) {
    const deep = underground(w.tags);
    let run = [];
    const done = () => { if (run.length > 1) pieces.push({ ...w, id: `${w.id}/${pieces.length}`, nodes: run, tags: { ...w.tags, 'x:metro': 'yes', 'x:third': 'yes' } }); run = []; };
    for (const n of w.nodes) { if (deep || covered(...geo.pos(n))) run.push(n); else done(); }
    done();
  }
  // Only what hangs together with the shared tunnel.
  const users = new Map();
  for (const w of pieces) for (const n of w.nodes) users.set(n, [...(users.get(n) ?? []), w]);
  const keep = new Set(pieces.filter((w) => w.tags.name === SEED)), queue = [...keep];
  while (queue.length) for (const n of queue.pop().nodes) for (const w of users.get(n)) if (!keep.has(w)) { keep.add(w); queue.push(w); }
  return trim([...keep], index, geo);
}

/**
 * Stop positions the map leaves without a name (those on Sognsvannsbanen beyond Berg) take the name of the station they belong to: the nearest
 * metro station within 200 m. So do platforms without a name (Smestad, which has no stop positions at all).
 */
function nameStops(index, geo) {
  const halls = [...index.values()].filter((e) => e.type === 'node' && e.tags?.station === 'subway' && /^(station|halt)$/.test(e.tags.railway) && e.tags.name);
  const near = (at) => halls.map((h) => ({ h, d: Math.hypot(...geo.pos(h.id).map((v, i) => v - at[i])) })).filter((q) => q.d < 200).sort((a, b) => a.d - b.d)[0];
  for (const e of index.values()) {
    if (e.type === 'node' && e.tags?.public_transport === 'stop_position' && e.tags.subway === 'yes' && !e.tags.name) {
      const q = near(geo.pos(e.id));
      if (q) e.tags = { ...e.tags, name: q.h.tags.name };
    } else if (e.type === 'way' && isPlatform(e.tags) && !e.tags.name) {
      const p = geo.line(e);
      if (!p.length) continue;
      const q = near(p.reduce((a, v) => [a[0] + v[0] / p.length, a[1] + v[1] / p.length], [0, 0]));
      if (q) e.tags = { ...e.tags, name: q.h.tags.name };
    }
  }
}

/**
 * Where the data ends, a line ends: the track goes on `BEYOND` metres past its last station, for a train to change ends there, and a branch
 * without a station is left out. Keeps the map small, which it must stay.
 */
const BEYOND = 250;
function trim(ways, index, geo) {
  const stop = (n) => { const t = index.get(`node/${n}`)?.tags; return t?.public_transport === 'stop_position' && t.subway === 'yes' && LAID.has(station(t.name ?? '')); };
  // A flat crossing (Kolsåsbanen over Røabanen at Smestad) is no junction: a branch that is cut off is cut off on its far side too, and the
  // crossing stays for the other track.
  const crossing = (n) => index.get(`node/${n}`)?.tags?.railway === 'railway_crossing';
  const over = (from, at) => { for (const w of ways) for (let i = 0; i < w.nodes.length; i++) if (w.nodes[i] === at && (w.nodes[i - 1] === from || w.nodes[i + 1] === from)) return w.nodes[i - 1] === from ? w.nodes[i + 1] : w.nodes[i - 1]; };
  // Nor does a line end on a bridge: the bridge is kept whole.
  const bridged = new Set(ways.filter((w) => w.tags.bridge && w.tags.bridge !== 'no').flatMap((w) => w.nodes.slice(1).map((n, i) => `${w.nodes[i]},${n}`)));
  const onBridge = (a, b) => bridged.has(`${a},${b}`) || bridged.has(`${b},${a}`);
  const gone = new Set();
  for (let changed = true; changed;) {
    changed = false;
    const near = new Map(), link = (a, b) => { if (!near.has(a)) near.set(a, new Set()); near.get(a).add(b); };
    for (const w of ways) w.nodes.forEach((n, i) => { if (gone.has(n)) return; if (i && !gone.has(w.nodes[i - 1])) { link(n, w.nodes[i - 1]); link(w.nodes[i - 1], n); } });
    for (const [at, list] of near) { // a crossover whose track beyond is gone would turn the train right round
      if (list.size !== 2 || gone.has(at)) continue;
      const o = geo.pos(at), [p, q] = [...list].map((n) => geo.pos(n)), u = [p[0] - o[0], p[1] - o[1]], v = [q[0] - o[0], q[1] - o[1]];
      if (u[0] * v[0] + u[1] * v[1] > 0) { gone.add(at); changed = true; }
    }
    for (const [end, list] of near) {
      if (list.size !== 1 || gone.has(end)) continue;
      const walk = [end];
      let at = end, from;
      while (!stop(at)) {
        const list = near.get(at), next = list.size <= 2 ? [...list].find((n) => n !== from) : crossing(at) && from !== undefined ? over(from, at) : undefined;
        if (next === undefined || gone.has(next) || !list.has(next)) break;
        from = at; at = next; walk.push(at);
      }
      if (!stop(at)) { if (near.get(at).size > 2) { walk.pop(); walk.filter((n) => !crossing(n)).forEach((n) => gone.add(n)); changed = walk.length > 0 || changed; } continue; }
      let d = 0; // from the station out to the end
      for (let i = walk.length - 2; i >= 0; i--) {
        const p = geo.pos(walk[i]), q = geo.pos(walk[i + 1]);
        d += Math.hypot(p[0] - q[0], p[1] - q[1]);
        if (d > BEYOND) { while (i > 0 && onBridge(walk[i - 1], walk[i])) i--; walk.slice(0, i).forEach((n) => gone.add(n)); changed = changed || i > 0; break; }
      }
    }
  }
  return ways.flatMap((w) => { const out = []; let run = []; for (const n of [...w.nodes, null]) { if (n !== null && !gone.has(n)) run.push(n); else { if (run.length > 1) out.push({ ...w, id: `${w.id}.${out.length}`, nodes: run }); run = []; } } return out; });
}

/**
 * The normal direction of the metro's edges where OSM gives none: trains keep to the right, so a track with its neighbour on the left is run
 * forwards. What is still open after that takes it from the track it runs straight on into. Crossovers and connectors are run both ways.
 */
export function metroDirections(edges) {
  const own = edges.flatMap((e, i) => (e.third ? [i] : [])), cell = (x, z) => `${Math.floor(x / 10)},${Math.floor(z / 10)}`, grid = new Map();
  for (const i of own) edges[i].xz.forEach(([x, z], k) => { const c = cell(x, z); if (!grid.has(c)) grid.set(c, []); grid.get(c).push([i, k]); });
  const heading = (e, k) => { const a = e.xz[Math.max(0, k - 1)], b = e.xz[Math.min(e.xz.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const crossover = (e) => e.segs.every((s) => /^(crossover|connector)$/.test(s.way.tags.service)); // run either way
  for (const i of own) {
    const e = edges[i];
    if (e.way || crossover(e)) continue;
    let vote = 0;
    for (let k = 2; k < e.xz.length - 2; k += 5) {
      const [x, z] = e.xz[k], [dx, dz] = heading(e, k);
      let best;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [j, q] of grid.get(cell(x + a * 10, z + b * 10)) ?? []) {
        if (j === i) continue;
        const f = edges[j], [ox, oz] = f.xz[q], d = Math.hypot(ox - x, oz - z), [hx, hz] = heading(f, q);
        const side = dx * (oz - z) - dz * (ox - x); // beside, not the same track on ahead
        if (Math.abs(side) > 2.5 && d < 9 && Math.abs(dx * hx + dz * hz) > 0.95 && d < (best?.d ?? Infinity)) best = { d, side };
      }
      if (best) vote += best.side < 0 ? 1 : -1;
    }
    if (Math.abs(vote) >= 2) e.way = Math.sign(vote);
  }
  for (let changed = true; changed;) {
    changed = false;
    for (const i of own) {
      const e = edges[i];
      if (e.way || crossover(e)) continue;
      const straight = (list) => [...list].sort((p, q) => Math.abs(p.turn) - Math.abs(q.turn))[0];
      const b = straight(e.next.b), a = straight(e.next.a);
      const want = (b && edges[b.edge].way && !crossover(edges[b.edge]) ? edges[b.edge].way * b.dir : 0) || (a && edges[a.edge].way && !crossover(edges[a.edge]) ? -edges[a.edge].way * a.dir : 0);
      if (want) { e.way = want; changed = true; }
    }
  }
}

/** Where a platform reaches along a run, as placeStop in railway.mjs finds it. */
function span(run, at, outline, half = PLATFORM / 2) {
  const hits = (outline ?? []).map((p) => run.locate(p, at - 100, at + 100)).filter((h) => h.d < 25);
  if (!hits.length) return [Math.max(0, at - half), Math.min(run.length, at + half)];
  const a = Math.min(...hits.map((h) => h.s)), b = Math.max(...hits.map((h) => h.s));
  return b - a > 20 ? [Math.max(0, a), Math.min(run.length, b)] : [Math.max(0, (a + b) / 2 - half), Math.min(run.length, (a + b) / 2 + half)];
}

/** Takes the straightest track on from `from` until there are `want` metres. */
function extend(edges, want, from) {
  const out = [];
  let l = from, got = 0;
  while (got < want) {
    const n = [...ahead(edges, l)].sort((p, q) => Math.abs(p.turn) - Math.abs(q.turn))[0];
    if (!n || out.some((p) => p.edge === n.edge) || n.edge === from.edge) break;
    l = { edge: n.edge, dir: n.dir }; out.push(l); got += edges[n.edge].length;
  }
  return out;
}

/**
 * A stop on each track of each station: at the stop positions of the map, else (Forskningsparken) at the platforms that have a name. The front
 * of the train stops at the far end of the platform, as a six-car train would. Ids follow on from `first`; no line serves them yet.
 */
export function metroStops(index, geo, edges, first) {
  const stops = [], notes = [];
  const platforms = [...index.values()].filter((e) => e.type === 'way' && isPlatform(e.tags)).map((e) => ({ e, p: geo.line(e) })).filter((q) => q.p.length > 1);
  const apart = (p, line) => Math.min(...line.slice(1).map((b, i) => {
    const a = line[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
  }));
  const put = (i, dir, at, name, outline) => {
    const back = extend(edges, PLATFORM, { edge: i, dir: -dir }).map(other).reverse(), on = extend(edges, PLATFORM, { edge: i, dir });
    const run = new Run(edges, [...back, { edge: i, dir }, ...on]), hit = run.locate(at, run.offs[back.length], run.offs[back.length + 1]);
    let stop = placeStop(run, hit.s, outline, PLATFORM / 2);
    if (stop.to - stop.from < 50) { // the platform reaches over onto another edge (a bridge, a portal): the train stops at the end of its longest part
      const [a, b] = span(run, hit.s, outline);
      const best = run.links.map((_, k) => ({ lo: Math.max(a, run.offs[k]), hi: Math.min(b, run.offs[k + 1]) })).sort((p, q) => q.hi - q.lo - (p.hi - p.lo))[0];
      if (best.hi - best.lo > stop.to - stop.from) stop = { ...placeStop(run, (best.lo + best.hi) / 2, undefined, (best.hi - best.lo) / 2), side: stop.side, outline };
    }
    if (stops.some((q) => q.edge === stop.edge && q.dir === stop.dir && q.name === name)) return;
    if (stop.to - stop.from < 40) notes.push(`metro: ${name} on edge ${stop.edge} has only ${(stop.to - stop.from).toFixed(0)} m of platform on its edge`);
    const shelter = !edges[stop.edge].tunnel && outline ? platforms.find((q) => q.p === outline)?.e.tags.shelter === 'yes' || undefined : undefined;
    stops.push({ id: first + stops.length, name, ...stop, shelter, lines: [] });
  };
  const nearest = (at, most) => platforms.map((q) => ({ ...q, d: apart(at, q.p) })).filter((q) => q.d < most).sort((a, b) => a.d - b.d)[0];
  // Tracks 3 and 4 at Stortinget are on the turning loop, which no train in service runs through: no stop there.
  const loop = new Set([...index.values()].flatMap((w) => (w.type === 'way' && w.tags?.railway === 'subway' && w.tags.service === 'crossover' ? w.nodes : [])));
  const spots = new Map();
  edges.forEach((e, i) => {
    if (!e.third) return;
    e.ids.forEach((id) => {
      const t = index.get(`node/${id}`)?.tags;
      if (t?.public_transport !== 'stop_position' || t.subway !== 'yes' || !t.name || loop.has(id) || !LAID.has(station(t.name))) return;
      const at = geo.pos(id);
      spots.set(station(t.name), at);
      for (const dir of e.way ? [e.way] : [1, -1]) put(i, dir, at, station(t.name), nearest(at, 12)?.p);
    });
  });
  // A station whose stop position is mapped on one track only (Røa) gets a stop on the track beside it too, for the trains the other way.
  for (const [name, at] of spots) {
    const own = stops.filter((q) => q.name === name);
    if (own.length !== 1) continue;
    const beside = edges.flatMap((e, i) => (e.third && e.way && i !== own[0].edge ? [{ i, d: apart(at, e.xz) }] : [])).filter((q) => q.d > 2.5 && q.d < 9).sort((a, b) => a.d - b.d)[0];
    if (beside) put(beside.i, edges[beside.i].way, at, name, nearest(at, 12)?.p);
  }
  // Platforms with a name and no stop position near them: the stop is on the track next to each.
  const placed = new Set(stops.map((q) => q.name));
  for (const { e: w, p } of platforms) {
    const name = w.tags.name && station(w.tags.name);
    if (!name || w.tags.tram === 'yes' || !LAID.has(name) || placed.has(name)) continue;
    const c = p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]);
    const near = edges.flatMap((e, i) => (e.third ? [{ i, d: apart(c, e.xz) }] : [])).filter((q) => q.d < 9).sort((a, b) => a.d - b.d)[0];
    if (!near) continue; // on a line not laid yet
    const e = edges[near.i];
    for (const dir of e.way ? [e.way] : [1, -1]) put(near.i, dir, c, name, p);
  }
  for (const s of stops) if (s.outline) s.outline = s.outline.flatMap(([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]);
  return { stops, notes };
}

/**
 * Where the scenery models the metro by hand (src/world/areas/: the station at Majorstuen, the junction at Storo, the cutting at Sinsen, the
 * station and its bridge at Forskningsparken), read from those sources so that both stay one: `at(x, z)` the height of its rails, if it has them there, and `own(x, z)` whether it draws the track
 * itself. `halls` are the stations whose platforms it draws.
 */
export function scenery(read, land) {
  const nums = (s) => [...s.matchAll(/\[([-\d.]+), ([-\d.]+), ([-\d.]+)\]/g)].map((m) => m.slice(1).map(Number));
  const storo = read('src/world/areas/storo/rails.ts'), sinsen = read('src/world/areas/sinsen/rails.ts'), major = read('src/world/areas/majorstuen/plan.ts'), park = read('src/world/areas/forskningsparken/plan.ts');
  const lines = [...['west', 'east'].map((k) => nums(storo.match(new RegExp(`${k}: (\\[\\[.*?\\]\\])`))[1])),
    ...['OUTWARD', 'INWARD'].map((k) => nums(park.match(new RegExp(`export const ${k}: readonly Spot3\\[\\] = \\[([\\s\\S]*?)\\];`))[1])),
    ...sinsen.slice(sinsen.indexOf('export const UNDERGROUND'), sinsen.indexOf('const BOX')).split('[[').slice(1).map((p) => nums(`[${p}`))];
  const S = Object.fromEntries([...major.match(/STATION = \{([^}]*)\}/)[1].matchAll(/(\w+): ([-\d.]+)/g)].map((m) => [m[1], +m[2]]));
  const profile = major.match(/RAILS = line\('([^']*)'\)/)[1].trim().split(/\s+/).map((q) => q.split(',').map(Number));
  const [cut, end] = ['CUT', 'END'].map((k) => +major.match(new RegExp(`${k} = ([\\d.]+)`))[1]), stones = 0.1 + +major.match(/STONES = ([\d.]+)/)[1];
  const station = (x, z) => { const a = x - S.x, b = z - S.z; return [a * S.ux + b * S.uz, a * S.nx + b * S.nz]; };
  const tracks = [...major.slice(major.indexOf('export const TRACKS')).matchAll(/line\('([^']*)'\)/g)].slice(0, 2).map((m) => m[1].trim().split(/\s+/).map((q) => q.split(',').map(Number)));
  const along = (p, s) => { for (let i = 1; i < p.length; i++) if (s <= p[i][0] || i === p.length - 1) { const [a, b] = p[i - 1], [c, e] = p[i]; return b + (e - b) * Math.max(0, Math.min(1, (s - a) / (c - a))); } };
  const mine = (x, z, from) => { const [s, d] = station(x, z); return s > from && s < end && tracks.some((t) => Math.abs(d - along(t, s)) < 4); }; // on one of the scenery's two tracks
  const rails = (s) => { for (let i = 1; i < profile.length; i++) if (s <= profile[i][0] || i === profile.length - 1) { const [a, b] = profile[i - 1], [c, e] = profile[i]; return b + (e - b) * Math.max(0, Math.min(1, (s - a) / (c - a))); } };
  const onLine = (x, z) => { // the nearest of the lines within 1.5 m, with its height there
    let best;
    for (const p of lines) for (let i = 1; i < p.length; i++) {
      const [ax, az, ay] = p[i - 1], [bx, bz, by] = p[i], ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))), d = Math.hypot(ax + ux * t - x, az + uz * t - z);
      if (d < 1.5 && d < (best?.d ?? Infinity)) best = { d, y: ay + (by - ay) * t };
    }
    return best;
  };
  return {
    // Beyond the cutting at Majorstuen the rails lie on the stones on the ground, as in railY of src/world/areas/majorstuen/ground.ts.
    at(x, z) {
      const [s] = station(x, z);
      if (mine(x, z, -60)) { const t = Math.max(0, Math.min(1, (s - cut + 12) / 24)); return rails(Math.min(s, cut)) * (1 - t) + (land(x, z) + stones) * t; }
      return onLine(x, z)?.y;
    },
    own(x, z) { return mine(x, z, -40) || !!onLine(x, z); },
    halls: new Set(['Majorstuen', 'Storo', 'Forskningsparken']),
  };
}

/** Sample ranges of each edge whose track the scenery draws, as pairs of first and last; undefined where there are none. */
export function ownRanges(edges, own) {
  for (const e of edges) {
    if (!e.third) continue;
    const out = [];
    e.xz.forEach(([x, z], k) => { if (!own(x, z)) return; if (out.length && out.at(-1) === k - 1) out[out.length - 1] = k; else out.push(k, k); });
    e.own = out.length ? out : undefined;
  }
}

/** How much lower a tunnel's rails lie where it crosses under another: the floor of the upper tube (1.5 m under its rails) clears the lid of the lower (7.7 m over its rails, LID in src/world/tracks.ts). */
export const UNDER = 10;
/** The gradient on the way down to such a crossing and up from it, as on the rest of the metro. */
const DOWN = 0.04;
/**
 * Where one metro tunnel crosses under another, as OSM's layers have it (the turning loop at Stortinget goes down on a slope and passes under
 * the main tracks), but the heights solved so far leave their tubes in each other, the lower track is pinned: `UNDER` metres under the upper for `reach` metres either
 * side of the crossing, and from there up at `DOWN` until it meets its heights as they were.
 * Samples right by other track that is not pinned are left alone, as a pin holds whatever track lies at its place.
 */
export function beneath(edges, reach = 20) {
  const box = edges.map((e) => { const xs = e.xz.map((p) => p[0]), zs = e.xz.map((p) => p[1]); return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; });
  const layer = (e, [x, z]) => { // of the OSM way at that place on the edge
    let best = { d: Infinity, l: 0 };
    e.segs.forEach((s, k) => { const [a, b] = [e.pts[k], e.pts[k + 1]], d = Math.hypot((a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - z); if (d < best.d) best = { d, l: Number(s.way.tags.layer) || 0 }; });
    return best.l;
  };
  const loop = (e, [x, z]) => { // a crossover way at that place: the turning loop at Stortinget
    let best = { d: Infinity, s: undefined };
    e.segs.forEach((s, k) => { const [a, b] = [e.pts[k], e.pts[k + 1]], d = Math.hypot((a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - z); if (d < best.d) best = { d, s: s.way.tags.service }; });
    return best.s === 'crossover';
  };
  const step = (e) => e.length / (e.xz.length - 1), want = edges.map((e) => e.y.map(() => Infinity)), notes = [];
  edges.forEach((e, i) => {
    if (!e.tunnel) return;
    edges.forEach((f, j) => {
      if (j === i || !f.tunnel || box[i][0] > box[j][2] || box[j][0] > box[i][2] || box[i][1] > box[j][3] || box[j][1] > box[i][3]) return;
      for (let a = 1; a < e.xz.length; a++) for (let b = 1; b < f.xz.length; b++) {
        const [p, q] = [e.xz[a - 1], e.xz[a]], [r, s] = [f.xz[b - 1], f.xz[b]];
        const ux = q[0] - p[0], uz = q[1] - p[1], vx = s[0] - r[0], vz = s[1] - r[1], den = ux * vz - uz * vx;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((r[0] - p[0]) * vz - (r[1] - p[1]) * vx) / den, u = ((r[0] - p[0]) * uz - (r[1] - p[1]) * ux) / den;
        if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        const at = [p[0] + t * ux, p[1] + t * uz], upper = f.y[b - 1] + u * (f.y[b] - f.y[b - 1]), lower = e.y[a - 1] + t * (e.y[a] - e.y[a - 1]);
        const ends = [e.xz[0], e.xz.at(-1), f.xz[0], f.xz.at(-1)].some(([x, z]) => Math.hypot(x - at[0], z - at[1]) < 15); // where they part, at points
        if (ends || layer(e, at) >= layer(f, at) || upper - lower >= UNDER) continue;
        // Only the turning loop for now: the main lines that cross at Carl Berners plass would need steeper ramps than the metro has elsewhere.
        if (!loop(e, at)) { notes.push(`metro: track under track at ${at.map(Math.round)}, only ${(upper - lower).toFixed(1)} m apart`); continue; }
        notes.push(`metro: track under track at ${at.map(Math.round)}, ${(upper - lower).toFixed(1)} m apart, laid ${UNDER} m under`);
        // Metres along the track from the crossing, to every sample near enough to matter.
        const far = reach + 400, mid = (a - 1 + t) * step(e), dist = new Map([[e.a, mid], [e.b, e.length - mid]]), queue = [e.a, e.b];
        while (queue.length) {
          const n = queue.shift();
          for (const g of edges) for (const [end, there] of [[g.a, g.b], [g.b, g.a]]) if (end === n && dist.get(n) + g.length < Math.min(dist.get(there) ?? Infinity, far)) { dist.set(there, dist.get(n) + g.length); queue.push(there); }
        }
        edges.forEach((g, k) => g.y.forEach((_, m) => {
          const d = Math.min(k === i ? Math.abs(m * step(g) - mid) : Infinity, ...[[g.a, m * step(g)], [g.b, g.length - m * step(g)]].map(([n, o]) => (dist.get(n) ?? Infinity) + o));
          if (d < far && g.tunnel) want[k][m] = Math.min(want[k][m], upper - UNDER + DOWN * Math.max(0, d - reach));
        }));
      }
    });
  });
  // Pins where the way down lies under the heights as they are, and no other track is in the way.
  const pinned = edges.map((g, k) => g.y.map((y, m) => want[k][m] < y - 0.05)), pins = [];
  edges.forEach((g, k) => g.xz.forEach(([x, z], m) => {
    if (!pinned[k][m]) return;
    const clash = edges.some((h, j) => j !== k && h.xz.some(([p, q], o) => !pinned[j][o] && Math.abs(p - x) < 1.5 && Math.abs(q - z) < 1.5));
    if (!clash) pins.push([x, z, want[k][m], true]);
  }));
  return { pins, notes };
}

/**
 * Røabanen (line 2) from the portal at Volvat out past Smestad runs in a cutting between concrete walls, some metres under the ground beside it,
 * with no level crossings: roads go over it on bridges, as at Skøyenveien, and over the junction at Smestad (docs/metro-plan.md). `ways` is
 * the westbound track the stretch is measured along, from the east end of the tunnel out of Majorstuen; the cutting begins at the end of the
 * first, and is kept deep as far as the end of the third, past Smestad, from where it climbs back to the track as it was. `deep` is how far
 * the rails lie under the ground beside, `least` how far at least, `cover` the least ground over the tunnel's rails by Sørkedalsveien, where
 * the tube must stay under it (COVER in tools/world.mjs). Gradients stay under `grade`, at the stations under `flat`, and on the way back up
 * under `ramp`, a little steeper than the real line's 5 %, as it starts lower.
 */
export const CUTTING = { ways: [211735253, 4239723, 312668019, 312668016, 52003987], deep: 4.8, least: 4.3, cover: 7.9, grade: 0.04, flat: 0.012, ramp: 0.06 };
const STEP = 2;

/**
 * The heights of the rails along the cutting, as pins for smoothHeights in track.mjs, and which samples of which edges lie in it. `pieces` are
 * the lines of CUTTING's ways, `ground` the height of the land as the world draws it, and `platforms` the outlines of the stations' platforms.
 */
export function cutting(edges, pieces, ground, platforms) {
  const line = pieces.flat().filter((p, i, all) => !i || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 0.01), offs = [0];
  for (let i = 1; i < line.length; i++) offs.push(offs[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const ends = pieces.map((p) => { const [x, z] = p.at(-1); return offs[line.findIndex((q) => q[0] === x && q[1] === z)]; });
  const portal = ends[0], deepEnd = ends[2], total = offs.at(-1);
  /** Metres along the line, and to its right, of a place near it. */
  const locate = (x, z) => {
    let best;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]], ux = b[0] - a[0], uz = b[1] - a[1], l = Math.hypot(ux, uz), t = ((x - a[0]) * ux + (z - a[1]) * uz) / (l * l);
      const c = Math.max(i > 1 ? 0 : -1, Math.min(i < line.length - 1 ? 1 : 2, t)), d = ((z - a[1]) * ux - (x - a[0]) * uz) / l, off = Math.hypot(x - a[0] - c * ux, z - a[1] - c * uz);
      if (off < (best?.off ?? Infinity)) best = { s: offs[i - 1] + c * l, d, off, out: (i === 1 && t < -0.01 / l) || (i === line.length - 1 && t > 1 + 0.01 / l) };
    }
    return best;
  };
  const along = (s) => { let i = 1; while (i < line.length - 1 && offs[i] < s) i++; const [a, b] = [line[i - 1], line[i]], l = offs[i] - offs[i - 1] || 1, t = (s - offs[i - 1]) / l; return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, nx: -(b[1] - a[1]) / l, nz: (b[0] - a[0]) / l }; };
  const n = Math.ceil(total / STEP) + 1, at = (i) => i * STEP;
  // The rails as they are, and the land beside: the least within reach of the walls, and over the tube.
  const sum = new Float64Array(n), many = new Float64Array(n), mine = edges.map(() => []);
  edges.forEach((e, i) => e.xz.forEach(([x, z], k) => {
    const q = locate(x, z);
    if (!q || q.out || q.off > 12) return;
    mine[i][k] = q.s;
    const j = Math.round(q.s / STEP); sum[j] += e.y[k]; many[j]++;
  }));
  const was = Float64Array.from({ length: n }, (_, j) => { for (let r = 0; r < n; r++) for (const o of [j - r, j + r]) if (many[o]) return sum[o] / many[o]; return 0; });
  const land = (j, reach) => { const p = along(at(j)); let low = Infinity; for (let o = -reach; o <= reach; o += 3) low = Math.min(low, ground(p.x + p.nx * o, p.z + p.nz * o)); return low; };
  const beside = Float64Array.from({ length: n }, (_, j) => land(j, 12)), over = Float64Array.from({ length: n }, (_, j) => land(j, 3));
  // Stations lie nearly level.
  const level = new Uint8Array(n);
  for (const p of platforms) { const s = p.map(([x, z]) => locate(x, z)).filter((q) => q && !q.out && q.off < 30).map((q) => q.s); if (s.length) for (let j = Math.floor((Math.min(...s) - 10) / STEP); j <= (Math.max(...s) + 10) / STEP; j++) if (j >= 0 && j < n) level[j] = 1; }
  // What is wanted, and what is the most allowed: under the ground over the tunnel (away from its portals), in the cutting under the land beside.
  const want = new Float64Array(n), grade = new Float64Array(n);
  for (let j = 0; j < n; j++) {
    const s = at(j);
    if (s < portal) want[j] = s > portal - 100 ? Math.min(was[j], over[j] - Math.min(CUTTING.cover, Math.max(0, portal - s - 13.8))) : was[j];
    else if (s <= deepEnd) want[j] = Math.min(was[j], beside[j] - CUTTING.deep, beside[j] - CUTTING.least);
    else want[j] = was[j];
    grade[j] = level[j] ? CUTTING.flat : s > deepEnd ? CUTTING.ramp : CUTTING.grade;
  }
  want[0] = was[0]; // where the tunnel begins, by Majorstuen
  // As high as that allows, at gradients no steeper than allowed; then rounded off, never higher.
  const y = Float64Array.from(want);
  for (let j = 1; j < n; j++) y[j] = Math.min(y[j], y[j - 1] + grade[j] * STEP);
  for (let j = n - 2; j >= 0; j--) y[j] = Math.min(y[j], y[j + 1] + grade[j] * STEP);
  const W = 6, low = Float64Array.from(y, (_, j) => { let m = Infinity; for (let o = -W; o <= W; o++) m = Math.min(m, y[Math.max(0, Math.min(n - 1, j + o))]); return m; });
  const round = Float64Array.from(y, (_, j) => { let a = 0; for (let o = -W; o <= W; o++) a += low[Math.max(0, Math.min(n - 1, j + o))]; return a / (2 * W + 1); });
  round[0] = was[0];
  const height = (s) => { const f = Math.max(0, Math.min(n - 1.001, s / STEP)), j = Math.floor(f); return round[j] + (round[j + 1] - round[j]) * (f - j); };
  // The cutting goes on past the deep part for as long as the rails are under the land beside them, and they are pinned as far as they
  // are back on the track as it was.
  let open = deepEnd, back = deepEnd;
  while (open < total - STEP && over[Math.round(open / STEP)] - height(open) > 0.8) open += STEP;
  while (back < total - STEP && y[Math.round(back / STEP)] < was[Math.round(back / STEP)] - 0.01) back += STEP;
  if (back > total - 60) throw new Error(`Røabanen's cutting does not climb back to the track as it was before ${Math.round(back)} m`);
  const pins = [], cut = edges.map(() => []), notes = [];
  edges.forEach((e, i) => e.xz.forEach(([x, z], k) => {
    const s = mine[i][k];
    if (s === undefined || s < portal - 110 || s > back + 40) return; // the tunnel's east end, by Majorstuen, is left as it was
    pins.push([x, z, Math.round(height(s) * 100) / 100, true]);
    if (s >= portal - 1 && s <= open) cut[i].push(k); // from the portal on
  }));
  let deepest = 0, shallowest = Infinity;
  for (let j = Math.ceil(portal / STEP); j * STEP <= deepEnd; j++) { deepest = Math.max(deepest, beside[j] - round[j]); shallowest = Math.min(shallowest, beside[j] - round[j]); }
  notes.push(`metro: Røabanen in its cutting for ${(open - portal).toFixed(0)} m from the portal at Volvat, rails ${shallowest.toFixed(1)} to ${deepest.toFixed(1)} m under the land beside as far as Smestad`);
  return { pins, cut, height, notes, locate, portal, deepEnd, open, back };
}

/** The platforms of the metro, as lines of x, z pairs. */
export const platformLines = (index, geo) => [...index.values()].filter((e) => e.type === 'way' && isPlatform(e.tags)).map((e) => geo.line(e)).filter((p) => p.length > 1);

/**
 * The roads and paths over a cutting (CUTTING): where one crosses the track in it, a bridge as wide as the road and a metre more on either
 * side, along the road's line. Ways that lie side by side over it, as a road and its sidewalks, are one bridge. A path mapped as going under
 * the track, as it did when that lay on the ground, goes over it now; what is deeper (Ring 3 at Smestad) stays where it is. `width` gives
 * the width of a way as the map draws it.
 */
export function bridgesOver(edges, index, geo, width) {
  const cut = edges.flatMap((e) => (e.cut ? e.xz.slice(1).flatMap((b, k) => (e.cut.some((_, i) => i % 2 === 0 && k >= e.cut[i] && k + 1 <= e.cut[i + 1]) ? [[e.xz[k], b]] : [])) : []));
  const box = cut.reduce((q, [a, b]) => [Math.min(q[0], a[0], b[0]), Math.min(q[1], a[1], b[1]), Math.max(q[2], a[0], b[0]), Math.max(q[3], a[1], b[1])], [Infinity, Infinity, -Infinity, -Infinity]);
  const found = [], notes = [];
  for (const w of index.values()) {
    const t = w.tags;
    if (w.type !== 'way' || !t?.highway || /^(construction|proposed|platform|corridor)$/.test(t.highway) || t.area === 'yes' || (underground(t) && Number(t.layer ?? -1) < -1)) continue;
    const p = geo.line(w);
    if (!p.some(([x, z]) => x > box[0] - 50 && x < box[2] + 50 && z > box[1] - 50 && z < box[3] + 50)) continue;
    for (let i = 1; i < p.length; i++) for (const [a, b] of cut) {
      const [c, d] = [p[i - 1], p[i]], ux = b[0] - a[0], uz = b[1] - a[1], vx = d[0] - c[0], vz = d[1] - c[1], den = ux * vz - uz * vx;
      if (Math.abs(den) < 1e-9) continue;
      const s = ((c[0] - a[0]) * vz - (c[1] - a[1]) * vx) / den, r = ((c[0] - a[0]) * uz - (c[1] - a[1]) * ux) / den;
      if (s < 0 || s > 1 || r < 0 || r > 1) continue;
      const l = Math.hypot(vx, vz), sin = Math.abs(den) / (Math.hypot(ux, uz) * l);
      if (sin < 0.3) { notes.push(`metro: way ${w.id} runs along the cutting at ${Math.round(a[0])},${Math.round(a[1])}, no bridge`); continue; }
      found.push({ x: a[0] + s * ux, z: a[1] + s * uz, dx: vx / l, dz: vz / l, w: (width(w) ?? 3) + 2, id: w.id });
    }
  }
  // One for each place, the same way crossing both tracks; side by side, one.
  const out = found.map((f) => ({ ...f, ids: [f.id] })), across = (o, q) => (q.x - o.x) * -o.dz + (q.z - o.z) * o.dx;
  const one = (o, f) => Math.abs(o.dx * f.dz - o.dz * f.dx) < (o.ids.some((id) => f.ids.includes(id)) ? 0.5 : 0.25) && Math.abs(across(o, f)) < (o.w + f.w) / 2 + 2 && Math.hypot(f.x - o.x, f.z - o.z) < 30; // a road that bends a little between the tracks is one
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < out.length && !again; i++) for (let j = i + 1; j < out.length && !again; j++) {
      const o = out[i], f = out[j];
      if (!one(o, f)) continue;
      // Wide enough to take in both, across the road's line.
      const lo = Math.min(-o.w / 2, across(o, f) - f.w / 2), hi = Math.max(o.w / 2, across(o, f) + f.w / 2), mid = (lo + hi) / 2;
      o.x += -o.dz * mid; o.z += o.dx * mid; o.w = hi - lo;
      for (const id of f.ids) if (!o.ids.includes(id)) o.ids.push(id);
      out.splice(j, 1); again = true;
    }
  }
  const r = (v) => Math.round(v * 100) / 100;
  for (const o of out) notes.push(`metro: a bridge over the cutting at ${Math.round(o.x)},${Math.round(o.z)}, ${o.w.toFixed(1)} m wide, for ways ${o.ids.join(', ')}`);
  return { bridges: out.map((o) => ({ x: r(o.x), z: r(o.z), dx: r(o.dx * 1000) / 1000, dz: r(o.dz * 1000) / 1000, w: r(o.w) })), notes };
}
