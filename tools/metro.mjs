// The Oslo Metro (T-banen) as track of its own (docs/metro-plan.md, step 3): which OSM ways, which way trains run on them, and the stations.
import { Run, ahead, other } from './track.mjs';
import { placeStop } from './railway.mjs';
import { area, inside, underground } from './osm.mjs';
import { existsSync, readFileSync } from 'node:fs';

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
  // West (December 2026): line 2 on to Østerås, and line 3's Kolsåsbanen from Smestad to Kolsås (OSM's route relations 2636244 and
  // 2635251; no.wikipedia, "Røabanen" and "Kolsåsbanen"), Jar with it.
  'Eiksmarka', 'Lijordet', 'Østerås',
  'Montebello', 'Ullernåsen', 'Åsjordet', 'Bjørnsletta', 'Jar', 'Ringstabekk', 'Bekkestua', 'Gjønnes', 'Haslum', 'Avløs', 'Gjettum', 'Hauger', 'Kolsås',
  // EAST: lines 2 and 3 east of Tøyen (OSM's route relations 452520, 2636244, 453207, 2635251). The common track by Ensjø and Helsfyr to
  // Brynseng, where Lambertseterbanen (lines 1 and 4) parts from it, with its own tracks through the station; Furusetbanen from Hellerud to
  // Ellingsrudåsen (line 2) and Østensjøbanen to Mortensrud (line 3). On Kartverket's ground: tools/eastmetro.mjs.
  'Ensjø', 'Helsfyr', 'Brynseng', 'Hellerud', 'Tveita', 'Haugerud', 'Trosterud', 'Lindeberg', 'Furuset', 'Ellingsrudåsen',
  'Godlia', 'Skøyenåsen', 'Oppsal', 'Ulsrud', 'Bøler', 'Bogerud', 'Skullerud', 'Mortensrud',
  // End of EAST.
  // Line 1 / L14: Holmenkollbanen from Frøen up to Frognerseteren (OSM's route relations 451860, 2890636, 6099199 and 6099200). On
  // Kartverket's ground: tools/lines14.mjs.
  'Steinerud', 'Vinderen', 'Gaustad', 'Ris', 'Slemdal', 'Gråkammen', 'Gulleråsen', 'Vettakollen', 'Skådalen', 'Midtstuen', 'Besserud',
  'Holmenkollen', 'Voksenlia', 'Skogen', 'Lillevann', 'Voksenkollen', 'Frognerseteren',
  // Lines 1 and 4 / L14: Lambertseterbanen from Brynseng (EAST's) to Bergkrystallen (421527, 2826133).
  'Høyenhall', 'Manglerud', 'Ryen', 'Brattlikollen', 'Karlsrud', 'Lambertseter', 'Munkelia', 'Bergkrystallen',
  // End of line 1 / L14.
]);
const station = (name) => name.replace(/ (T-bane|stasjon|\([A-Z]\))$/, '');
const isPlatform = (t) => (t?.railway === 'platform' || t?.public_transport === 'platform') && t.subway === 'yes';

/**
 * The metro's ways, cut where the map data ends: above ground only as far as Kartverket's heights reach (`covered`), as the land there would be
 * guessed; in the tunnels as far as the ways are mapped. The yards and sidings stay out.
 * Ways are tagged x:metro and x:third (a third rail, no wire); pieces of a cut way get ids of their own, as the graph knows a way by its id.
 */
export function metroWays(index, geo, covered, skip) {
  routeStops(index, geo);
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
  return joinTrams(trim([...keep], index, geo), index, skip);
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
/**
 * A track on which trains change ends beyond a station, which both of the station's tracks run together into: no branch without a station, though
 * it looks like one. At Frognerseteren it bends round to its buffers, 138 m past the points.
 */
const TURNING = new Set(['218301427']);
const osmId = (way) => String(way.id).split(/[/.]/)[0];
function trim(ways, index, geo) {
  const turning = new Set(ways.filter((w) => TURNING.has(osmId(w))).flatMap((w) => w.nodes));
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
      if (list.size !== 1 || gone.has(end) || turning.has(end)) continue;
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
 * Tracks by the buffers that trains both come in and leave on, by OSM way. At Sognsvann line 5 has platform 1 to itself both ways (OSM's
 * route relations 453461 and 2640903: in over the crossover before the station, out along the same track): it is 111 m long, for six cars.
 * Platform 2, straight on along the inward track, is only 75 m, with points behind it. And the tracks for changing ends.
 */
const BOTH_WAYS = new Set(['102905937', ...TURNING]);
const bothWays = (e) => !!e.third && e.segs.every((s) => BOTH_WAYS.has(osmId(s.way)));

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
  // A train cannot turn round where two pieces of plain track meet, so every piece from one set of points to the next runs the same way: the
  // way most of their length runs. Short bridges by Berg that OSM gives the wrong way, and a piece west of Majorstuen where the track
  // beside it is the line parting, are turned round.
  const ends = new Map();
  for (const i of own) for (const n of [edges[i].a, edges[i].b]) ends.set(n, [...(ends.get(n) ?? []), i]);
  const plain = (n) => ends.get(n).length === 2 && !ends.get(n).some((i) => crossover(edges[i]));
  const seen = new Set();
  for (const i of own) {
    if (seen.has(i) || crossover(edges[i])) continue;
    const run = [[i, 1]]; // pieces, each +1 where it points from a to b of the first
    seen.add(i);
    for (const [start, sign] of [[edges[i].b, 1], [edges[i].a, -1]]) {
      for (let n = start, at = i; plain(n);) {
        const j = ends.get(n).find((k) => k !== at);
        if (j === undefined || seen.has(j)) break;
        run.push([j, edges[j].a === n ? sign : -sign]); seen.add(j);
        at = j; n = edges[j].a === n ? edges[j].b : edges[j].a;
      }
    }
    const way = Math.sign(run.reduce((v, [j, s]) => v + edges[j].length * edges[j].way * s, 0));
    if (way) for (const [j, s] of run) if (edges[j].way === -way * s) edges[j].way = way * s;
  }
  for (const i of own) if (bothWays(edges[i])) edges[i].way = 0;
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
    // Points to the trams' own track right after a platform (Jar): the marker a little back, to leave the signal its 10 m (src/sim/metroblocks.ts).
    const { length, next } = edges[stop.edge], left = stop.dir === 1 ? length - stop.s : stop.s;
    if (left < 10 && next[stop.dir === 1 ? 'b' : 'a'].some((l) => !edges[l.edge].third)) stop.s = Math.round((stop.s - (10.1 - left) * stop.dir) * 10) / 10;
    if (stops.some((q) => q.edge === stop.edge && q.dir === stop.dir && q.name === name)) return;
    if (stop.to - stop.from < 40) notes.push(`metro: ${name} on edge ${stop.edge} has only ${(stop.to - stop.from).toFixed(0)} m of platform on its edge`);
    const shelter = !edges[stop.edge].tunnel && outline ? platforms.find((q) => q.p === outline)?.e.tags.shelter === 'yes' || undefined : undefined;
    stops.push({ id: first + stops.length, name, ...stop, shelter, lines: [] });
  };
  const nearest = (at, most) => platforms.map((q) => ({ ...q, d: apart(at, q.p) })).filter((q) => q.d < most).sort((a, b) => a.d - b.d)[0];
  // Tracks 3 and 4 at Stortinget are on the turning loop, which no train in service runs through: no stop there.
  const loop = new Set([...index.values()].flatMap((w) => (w.type === 'way' && w.tags?.railway === 'subway' && w.tags.service === 'crossover' ? w.nodes : [])));
  const spots = new Map(), inward = [];
  edges.forEach((e, i) => {
    if (!e.third) return;
    e.ids.forEach((id) => {
      const t = index.get(`node/${id}`)?.tags;
      if (t?.public_transport !== 'stop_position' || t.subway !== 'yes' || !t.name || loop.has(id) || !LAID.has(station(t.name))) return;
      const at = geo.pos(id);
      spots.set(station(t.name), at);
      const outline = nearest(at, 12)?.p;
      if (bothWays(e) && outline) { // by the buffers: the way out now, the way in last of all, so that no other stop's number moves
        const out = e.next.b.length ? 1 : -1, middle = [0, 1].map((k) => outline.reduce((sum, p) => sum + p[k] / outline.length, 0));
        put(i, out, middle, station(t.name), outline);
        inward.push(() => put(i, -out, middle, station(t.name), outline));
        return;
      }
      for (const dir of e.way ? [e.way] : [1, -1]) put(i, dir, at, station(t.name), outline);
    });
  });
  // A station whose stop position is mapped on one track only (Røa) gets a stop on the track beside it too, for the trains the other way.
  for (const [name, at] of spots) {
    const own = stops.filter((q) => q.name === name);
    if (own.length !== 1) continue;
    const beside = edges.flatMap((e, i) => (e.third && e.way && i !== own[0].edge ? [{ i, d: apart(at, e.xz) }] : [])).filter((q) => q.d > 2.5 && q.d < 9).sort((a, b) => a.d - b.d)[0];
    if (!beside) continue;
    // STOPS: that track has a platform of its own to the right of it, further along at some stations of Holmenkollbanen (Gulleråsen, Skådalen):
    // the nearest that no stop has yet, on the track it lies by. Only where there is none do both tracks share the one.
    const middle = (p) => p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]);
    const right = (e, c) => { let best = { d: Infinity, on: false }; for (let k = 1; k < e.xz.length; k++) { const a = e.xz[k - 1], b = e.xz[k], d = apart(c, [a, b]); if (d < best.d) best = { d, on: ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * e.way > 0 }; } return best; };
    // Trains out no longer call at Gulleråsen, but the platform is still there: it is mapped as disused.
    const closed = [...index.values()].filter((e) => e.type === 'way' && e.tags?.railway === 'disused' && e.tags.public_transport === 'platform').map((e) => ({ e, p: geo.line(e) })).filter((q) => q.p.length > 1);
    const mine = [...platforms, ...closed].filter((q) => q.e.tags.tram !== 'yes' && apart(at, q.p) < 130 && !stops.some((o) => o.outline === q.p) && (!q.e.tags.name || station(q.e.tags.name) === name)).flatMap((q) => {
      const c = middle(q.p), near = edges.flatMap((e, i) => (e.third && e.way && !e.tunnel ? [{ i, ...right(e, c) }] : [])).sort((a, b) => a.d - b.d)[0];
      return near && near.d < 6 && near.on && near.i !== own[0].edge ? [{ ...q, c, i: near.i, far: apart(at, q.p) }] : [];
    }).sort((a, b) => a.far - b.far)[0];
    if (mine) put(mine.i, edges[mine.i].way, mine.c, name, mine.p); else put(beside.i, edges[beside.i].way, at, name, nearest(at, 12)?.p);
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
  for (const stop of inward) stop();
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
    halls: new Set(['Majorstuen', 'Storo', 'Forskningsparken', 'Røa']),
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
 * The same where main lines cross close by their junctions, north of Carl Berners plass (the Ring under Grorudbanen) and where Lørenbanen
 * leaves the Ring (under both its tracks): there is no room for more than the steepest the metro climbs elsewhere, a little under the 7 %
 * the heights are solved to (maxGrade in tools/build-map.mjs).
 */
const STEEP = 0.06;
/**
 * Stations that lie no higher than a height of their own: every tunnel sample within `r` of `at`, and the track on either way no higher than
 * a ramp up from there at `slope`. Løren comes straight after Lørenbanen has gone under the Ring: as high as the land over it would have it
 * (91 m) the way up from under the Ring would be too steep, and so would the crossover west of its platforms, which joins the track on its
 * way up to the other.
 */
export const LEVEL = [{ name: 'Løren', at: [3483, -1265], r: 75, y: 81, slope: 0.02 }];
/**
 * Where one metro tunnel crosses under another, as OSM's layers have it (the turning loop at Stortinget goes down on a slope and passes under
 * the main tracks), but the heights solved so far leave their tubes in each other, the lower track is pinned: `UNDER` metres under the upper for `reach` metres either
 * side of the crossing, and from there up at `DOWN` (`STEEP` on the main lines) until it meets its heights as they were.
 * Samples right by other track are left alone, unless it is pinned to the same height, as a pin holds whatever track lies at its place.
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
  const step = (e) => e.length / (e.xz.length - 1), cones = [], notes = [];
  /** Metres along the track from the nearest of some places on it (edge, metres along), to every tunnel sample less than `far` from them. */
  const spread = (from, far) => {
    const dist = new Map(), queue = [], on = new Map();
    const reach = (n, d) => { if (d < Math.min(dist.get(n) ?? Infinity, far)) { dist.set(n, d); queue.push(n); } };
    for (const [k, s] of from) { reach(edges[k].a, s); reach(edges[k].b, edges[k].length - s); on.set(k, [...(on.get(k) ?? []), s]); }
    while (queue.length) { const n = queue.shift(); for (const g of edges) for (const [end, there] of [[g.a, g.b], [g.b, g.a]]) if (end === n) reach(there, dist.get(n) + g.length); }
    return edges.map((g, k) => g.y.map((_, m) => {
      if (!g.tunnel) return Infinity;
      const s = m * step(g);
      return Math.min((dist.get(g.a) ?? Infinity) + s, (dist.get(g.b) ?? Infinity) + g.length - s, ...(on.get(k) ?? []).map((o) => Math.abs(s - o)));
    }));
  };
  let want = edges.map((e) => e.y.map(() => Infinity));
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
        const slope = loop(e, at) ? DOWN : STEEP;
        notes.push(`metro: track under track at ${at.map(Math.round)}, ${(upper - lower).toFixed(1)} m apart, laid ${UNDER} m under`);
        const far = reach + 400;
        cones.push({ j, b, upper, slope, d: spread([[i, (a - 1 + t) * step(e)]], far), far });
      }
    });
  });
  // The upper track may be on its way down to a crossing of its own (the Ring from under Grorudbanen, over Lørenbanen): the lower goes under
  // it as it will lie, which a few rounds settle.
  const levels = LEVEL.map(({ at: [cx, cz], r, y, slope }) => {
    const inside = edges.flatMap((g, k) => (g.tunnel ? g.xz.flatMap(([x, z], m) => (Math.hypot(x - cx, z - cz) < r ? [[k, m * step(g)]] : [])) : []));
    return spread(inside, 450).map((row) => row.map((v) => (v < 450 ? y + slope * v : Infinity)));
  });
  for (let round = 0; round < 4; round++) {
    const next = edges.map((e, k) => e.y.map((_, m) => Math.min(...levels.map((l) => l[k][m]))));
    for (const { j, b, upper, slope, d, far } of cones) {
      const top = Math.min(upper, want[j][b - 1], want[j][b]);
      d.forEach((row, k) => row.forEach((v, m) => { if (v < far) next[k][m] = Math.min(next[k][m], top - UNDER + slope * Math.max(0, v - reach)); }));
    }
    want = next;
  }
  // Pins where the way down lies under the heights as they are, and no other track is in the way: where a track that is pinned itself, by
  // another crossing, passes over (the Ring over Lørenbanen, on its way down from under Grorudbanen), it is in the way all the same.
  const pinned = edges.map((g, k) => g.y.map((y, m) => want[k][m] < y - 0.05)), pins = [];
  edges.forEach((g, k) => g.xz.forEach(([x, z], m) => {
    if (!pinned[k][m]) return;
    const clash = edges.some((h, j) => j !== k && h.xz.some(([p, q], o) => (!pinned[j][o] || Math.abs(want[j][o] - want[k][m]) > 0.5) && Math.abs(p - x) < 1.5 && Math.abs(q - z) < 1.5));
    if (!clash) pins.push([x, z, want[k][m], true]);
  }));
  return { pins, notes };
}

/**
 * Where one of the metro's tracks crosses over another in the open, and where a road crosses it on a bridge. The heights as solved would
 * leave them on the level, as track.mjs pulls tracks that lie close together to one height. At Frøen Holmenkollbanen's outward track goes
 * over both of Sognsvannsbanen's on a bridge, and west of Majorstuen Røabanen's outward track goes over Sognsvannsbanen's and the inward
 * track of both lines (LEVELS lays them all on Kartverket's ground first). Where less than `gap` lies between their rails (the deck 0.9 m
 * under the upper ones, DECK in src/world/tracks.ts, and 4.5 m for the train), the upper track is raised by as much as `up` and the lower
 * lowered by the rest: the real bridge west of Majorstuen has some 4.6 m, and its approaches already climb at 6 %. Under a road's bridge
 * the rails lie at least `room` under the underside of its deck, `top` being its surface over the track and `thick` the deck. Each change
 * holds for `reach` metres along the track either way (GRADES' if not given), and fades out as a cosine so that it adds no more than `grade`
 * (`low` for the lower track) to the gradient. It never reaches the track the scenery draws, whose heights are its own. Kartverket's dtm1
 * has the rails under those roads 1 to 2.5 m lower than the 50 m grid would lay them.
 */
export const GRADES = {
  gap: 5.6, room: 4.6, reach: 18, grade: 0.025,
  over: [
    { name: 'Holmenkollbanen over Sognsvannsbanen at Frøen', at: [-1055, -1810], up: 0, grade: 0.02, low: 0.035, reach: 12 },
    { name: 'Røabanen over Sognsvannsbanen and Holmenkollbanen west of Majorstuen', at: [-1032, -1643], up: 0, grade: 0.02, low: 0.035, reach: 12 },
  ],
  roads: [
    { name: 'Slemdalsveien at Frøen', at: [-1036, -1954], top: 62, thick: 0.5, grade: 0.02, reach: 12 }, // a thin slab, and a short dip, so that the street beside it does not drop like a stair
    { name: 'Risløkkveien', at: [4600, -1136], top: 101.9, thick: 0.7 },
    { name: 'Brobekkveien', at: [5565, -1680], top: 120.9, thick: 0.7 },
    { name: 'The cycleway at Vollebekk', at: [5962, -2315], top: 138.3, thick: 0.5 },
    { name: 'Linderudveien', at: [6238, -2541], top: 148.4, thick: 0.7 },
    { name: 'Aasta Hansteens vei', at: [10642, -4811], top: 173.2, thick: 0.7 },
    // West: the roads and paths over Kolsåsbanen and Røabanen past Røa on bridges of their own (OSM bridge=yes), `top` from Kartverket's dom1
    // over the track (tools/kolsas.mjs). Jar bru is the structures' own (src/world/structures/west). Where the track climbs under one, the dip
    // under it is short and adds less to the gradient, under a thin deck.
    { name: 'Høgåsveien over the track at Hauger', at: [-12152, 842], top: 63.8, thick: 0.7 }, // way 301824503, rails 58.2 m
    { name: 'Levretoppen over the track at Gjettum', at: [-11548, 1386], top: 90.1, thick: 0.5, grade: 0.015, reach: 8 }, // way 301824523, rails 85 m
    { name: 'Vallerveien over the track at Gjettum', at: [-10759, 1036], top: 91.9, thick: 0.7 }, // way 109965989, rails 86.1 m
    { name: 'The cycleway and footway over the track at Avløs', at: [-10156, 682], top: 83, thick: 0.5 }, // way 306379261, rails 77.8 m
    { name: 'The cycleway and footway over the track at Haslum', at: [-8750, 235], top: 66.3, thick: 0.5 }, // way 109965972, rails 59.7 m
    { name: 'Bærumsveien over the track at Gjønnes', at: [-8170, 443], top: 62.4, thick: 0.7 }, // way 27311454, rails 55.5 m
    { name: 'Bekkestua bru over the track at Bekkestua', at: [-7716, 139], top: 68.7, thick: 0.7 }, // way 34886277, rails 62 m
    // (The cycleway beside Bekkestua bru, way 212414106, is the bridge's own sidewalk.)
    { name: 'The cycleway and footway over the track at Bekkestua', at: [-7772, 162], top: 66.5, thick: 0.5 }, // way 212414108, rails 61 m; its floor in dom1 (the roof over its stairs to the platform is 70.5)
    { name: 'The cycleway and footway over the track at Gjønnes', at: [-8330, 340], top: 57.8, thick: 0.5 }, // way 220641790, rails 52.6 m
    { name: 'The cycleway and footway over the track at Ringstabekk', at: [-6807, -171], top: 70, thick: 0.5 }, // way 156494641, rails 63.3 m
    { name: 'Ringstabekkveien over the track at Ringstabekk', at: [-7048, -190], top: 72.2, thick: 0.7 }, // way 283182587, rails 65.4 m
    { name: 'The cycleway and footway over the track at Jar', at: [-6180, -767], top: 75.9, thick: 0.5 }, // way 112089063, rails 69 m
    { name: 'Bærumsveien over the track at Bjørnsletta', at: [-5512, -857], top: 66.45, thick: 0.5, grade: 0.015, reach: 8, west: 40 }, // way 150418061, rails 61.3 m; CLEAN2: 61.42 m under its north-east edge, where dom1 is 66.4-66.5 m
    { name: 'The cycleway and footway over the track at Åsjordet', at: [-4567, -1151], top: 93.1, thick: 0.5 }, // way 35598528, rails 87.9 m
    { name: 'The cycleway and footway over the track at Montebello', at: [-3399, -1869], top: 96.4, thick: 0.5 }, // way 109810744, rails 91 m
    { name: 'Snaret over the track at Eiksmarka', at: [-5866, -3178], top: 139.3, thick: 0.7 }, // way 116769447, rails 133.4 m
    // End of west.
    // EAST: over lines 2 and 3 east of Tøyen, the tops from Kartverket's dom1 over the tracks (tools/eastmetro.mjs lays the rails on dtm1).
    // Two have dom1 off a tree or a ramp: west of Ulsrud the top is 6 m over the rails.
    { name: 'The cycleway over the track at Ensjø', at: [3289, 495], top: 58.3, thick: 0.5 }, // way 682535586, rails 52.5 m
    { name: 'The cycleway over the tracks at Brynseng, west', at: [4752, 1038], top: 90.2, thick: 0.5 }, // way 113281406, rails 84.9 m
    { name: 'The cycleway over the tracks at Brynseng, east', at: [4763, 1040], top: 90.15, thick: 0.5 }, // way 155228111, rails 85 m
    { name: 'Stordamveien over the track at Hellerud', at: [6146, 813], top: 136.9, thick: 0.7 }, // way 242249937, rails 130.9 m
    { name: 'The cycleway beside Stordamveien, south', at: [6151, 808], top: 137, thick: 0.5 }, // way 537844243, rails 131.1 m
    { name: 'The cycleway beside Stordamveien, north', at: [6142, 819], top: 136.9, thick: 0.5 }, // way 537844245, rails 130.7 m
    { name: 'Haugerudhagan over the track at Haugerud', at: [6820, 31], top: 160, thick: 0.7 }, // way 145715110, rails 154.3 m
    { name: 'The cycleway beside Haugerudhagan, west', at: [6816, 36], top: 159.7, thick: 0.5 }, // way 339796606, rails 154.2 m
    { name: 'The cycleway beside Haugerudhagan, east', at: [6824, 28], top: 160.3, thick: 0.5 }, // way 339796631, rails 154.4 m
    { name: 'The cycleway over the track at Trosterud', at: [7107, -456], top: 169.9, thick: 0.5 }, // way 31313772, rails 163.6 m
    { name: 'The cycleway over the track north of Trosterud', at: [7101, -445], top: 170.1, thick: 0.5 }, // way 622732617, rails 163.7 m; dom1 has its roof, 3 m up
    { name: 'Utmarkveien over the track at Oppsal', at: [6535, 3829], top: 156.9, thick: 0.7 }, // way 68192377, rails 150.7 m
    { name: 'The cycleway beside Utmarkveien, west', at: [6529, 3831], top: 157.05, thick: 0.5 }, // way 133895153, rails 150.7 m
    { name: 'The cycleway beside Utmarkveien, east', at: [6540, 3827], top: 157, thick: 0.5 }, // way 133895155, rails 150.75 m
    { name: 'The cycleway over the track east of Utmarkveien', at: [6558, 3820], top: 156.75, thick: 0.5 }, // way 334490952, rails 150.7 m; beside the roof of the station house, which the laser has at 161 m
    { name: 'The cycleway over the track west of Ulsrud', at: [6639, 3788], top: 156.7, thick: 0.5 }, // way 440239345, rails 150.7 m
    { name: 'Ulsrudveien over the track at Ulsrud', at: [6785, 3210], top: 163.05, thick: 0.7 }, // way 120233902, rails 157 m
    { name: 'The cycleway beside Ulsrudveien, south', at: [6787, 3214], top: 163.25, thick: 0.5 }, // way 120233910, rails 157 m
    { name: 'The cycleway beside Ulsrudveien, north', at: [6782, 3205], top: 163.3, thick: 0.5 }, // way 120233915, rails 157 m
    { name: 'Skullerudveien over the track at Skullerud', at: [6305, 5580], top: 137, thick: 0.7 }, // way 123383713, rails 130.9 m
    { name: 'The cycleway beside Skullerudveien, north', at: [6306, 5573], top: 137.1, thick: 0.5 }, // way 438837393, rails 130.7 m
    { name: 'The cycleway beside Skullerudveien, south', at: [6303, 5586], top: 137.1, thick: 0.5 }, // way 439069161, rails 131.05 m
    // End of EAST.
    // Line 5: Sognsveien over the south end of the platforms at Ullevål stadion, its top from dom1 (99.8 m, as far as 99.5 at the walk's side).
    // `platforms`: its cutting goes out behind them, and ends within its own land.
    { name: 'Sognsveien over the track at Ullevål stadion', at: [268, -3192], top: 99.8, thick: 0.5, platforms: true }, // way 102154931, rails 94.2 m
    // L14: over Holmenkollbanen, the tops from Kartverket's dom1 over the tracks (tools/lines14.mjs lays the rails on dtm1). `far`: the
    // road's line is carried on past short bridge ways in tools/metrobridges.mjs, so that its deck reaches the land past the cutting.
    { name: 'Heftyebakken over Holmenkollbanen', at: [-2258, -4849], top: 220.1, thick: 0.5, far: true },
    { name: 'Lillevannsveien over Holmenkollbanen at Holmenkollen', at: [-3570, -4616], top: 280.3, thick: 0.5, far: true },
    { name: 'Tomm Murstadbakken over Holmenkollbanen', at: [-3579, -6885], top: 462.1, thick: 0.5, far: true },
    // And over Lambertseterbanen. Footways and cycleways are named cycleways, as tools/metrobridges.mjs tells them so.
    { name: 'The cycleway over Lambertseterbanen at Høyenhall', at: [5066, 1833], top: 121, thick: 0.5, far: true },
    { name: 'Traktorveien over Lambertseterbanen', at: [4918, 2063], way: 120105881, top: 127.2, thick: 0.7, far: true },
    { name: 'The cycleway over Lambertseterbanen north of Manglerud', at: [4716, 2311], top: 137.5, thick: 0.5, far: true }, // under the roof of the station house, which the laser has at 141.2 m
    { name: 'The cycleway beside Plogveien at Manglerud, north', at: [4702, 2325], top: 137.3, thick: 0.5, far: true },
    { name: 'Plogveien over Lambertseterbanen at Manglerud', at: [4698, 2329], top: 137.2, thick: 0.7, far: true },
    { name: 'The cycleway beside Plogveien at Manglerud, south', at: [4693, 2334], top: 137.4, thick: 0.5, far: true },
    { name: 'The cycleway over Lambertseterbanen east of Ryen', at: [4344, 2529], top: 129, thick: 0.5, far: true },
    { name: 'The cycleway beside Europaveien at Ryen', at: [4296, 2544], top: 130.7, thick: 0.5, far: true },
    { name: 'Europaveien over Lambertseterbanen at Ryen, east', at: [4289, 2546], top: 130.5, thick: 0.7, far: true },
    { name: 'Europaveien over Lambertseterbanen at Ryen, west', at: [4279, 2549], top: 130.9, thick: 0.7, far: true },
    { name: 'The cycleway beside Enebakkveien at Ryen', at: [4228, 2565], top: 131, thick: 0.5, far: true },
    { name: 'Enebakkveien over Lambertseterbanen at Ryen', at: [4222, 2567], top: 131.5, thick: 0.7, far: true },
    { name: 'The service road over Lambertseterbanen at Ryen', at: [4164, 2598], top: 131.4, thick: 0.5, far: true },
    { name: 'The cycleway over Lambertseterbanen north of Lambertseter', at: [4580, 4946], top: 161.4, thick: 0.5, far: true },
    { name: 'The cycleway beside Lambertseterveien, north', at: [4603, 5010], top: 161.4, thick: 0.5, far: true },
    { name: 'Lambertseterveien over Lambertseterbanen', at: [4605, 5015], top: 161.3, thick: 0.7, far: true },
    { name: 'The cycleway beside Lambertseterveien, south', at: [4607, 5022], top: 161.4, thick: 0.5, far: true },
    { name: 'The cycleway over Lambertseterbanen south of Lambertseter', at: [4616, 5047], top: 160.2, thick: 0.5, far: true },
    { name: 'The cycleway Hellinga over Lambertseterbanen', at: [4697, 5369], top: 157.7, thick: 0.5, far: true },
    // End of L14.
  ],
};

/**
 * Places where the metro's tracks run side by side at different heights, laid at one by the 50 m grid. Between Majorstuen and Frøen
 * Sognsvannsbanen's two lie low in a cutting with walls, Holmenkollbanen's outward track climbs on a bank to the east and over them at Frøen,
 * its inward one climbs to the west, and Røabanen's outward track goes over them all on a bank from the junction west of Majorstuen: the map
 * had them all at one height, up to 3.5 m too high at Frøen. From Hasle to Økern Lørenbanen comes out of its tunnel some 3 m under
 * Grorudbanen's tracks on either side of it, and they all go into the tunnel at Økern under Hjalmar Brantings vei: the map had the rails
 * there 6 m too low by Hasle and 3 m too high at the portal, under the road. In each the rails lie on Kartverket's ground along each track
 * (tools/metrobridges.mjs fetches it into data/raw/metro-bridges-dtm1.json, `levels`), lifted by `lift` metres, which goes along x or z
 * (`axis` 0 or 1) from what the map is higher at one end to what it is at the other, so that the track beyond keeps its heights. Within
 * `rails` it counts fully, and fades out over `reach` metres beyond; at Frøen also along Røabanen's tracks north of `west.z`, from `west.x[0]`
 * to nothing at `west.x[1]`, before the tunnel to Volvat. Where an edge goes on into a tunnel, the tunnel follows from its portal and goes
 * back to its own heights within it. The land of `box` is fetched every 5 m for the scenery (src/world/metro/bridges/levels.ts). No grade comes out
 * steeper than STEEPEST.
 */
export const LEVELS = [
  { name: 'Majorstuen to Frøen', box: [-1130, -1875, -960, -1580], rails: [-1135, -1895, -955, -1545], reach: 30, lift: { axis: 1, at: [[-1580, 1.2], [-1890, 0]] }, west: { z: -1665, x: [-1060, -1150] } },
  { name: 'Hasle to Økern', box: [3840, -990, 4170, -690], rails: [3855, -965, 4140, -700], reach: 30, lift: { axis: 0, at: [[3855, -0.55], [4120, 0]] } },
  // Stovner: the track comes in through a trough with its floor at 172 to 173 m, and the platforms lie under a lid with the roundabout of
  // Fossumveien on it at 178.6 m. `hold`: from the portal the rails climb gently through the station, as far as `to` metres, and are back at
  // their own heights in the tunnel `back` metres on.
  { name: 'Stovner', box: [10690, -4910, 10990, -4770], rails: [10700, -4860, 10850, -4795], reach: 40, lift: { axis: 0, at: [[10690, 0], [10990, 0]] }, hold: { grade: 0.007, to: 112, back: 150 } },
];
const STEEPEST = 0.065;
const HOLD = [40, 60];

/** The ground of a place every 5 m, with a point more than 1.5 m off the middle of the nine round it (a ramp down to a garage, say) brought to that. */
export const levelGround = ({ grid, nx }) => grid.map((v, k) => {
  const i = k % nx, j = (k - i) / nx, near = [];
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const p = i + a, q = j + b, w = grid[q * nx + p]; if (p >= 0 && p < nx && w !== undefined && q >= 0) near.push(w); }
  near.sort((p, q) => p - q); const mid = near[Math.floor(near.length / 2)];
  return Math.abs(v - mid) > 1.5 ? mid : v;
});
/** How much a place lifts the rails at x, z. */
export const lifted = (place, x, z) => { const { axis, at: [[pa, a], [pb, b]] } = place.lift, t = Math.max(0, Math.min(1, ((axis ? z : x) - pa) / (pb - pa))); return a + (b - a) * t; };

/** The rails of a place of LEVELS on Kartverket's ground, made to the solved heights of `edges` and their nodes (`nodeY`). Returns notes. */
function levels(place, edges, nodeY, own, file) {
  const data = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).levels?.[place.name] : undefined;
  if (!data) return [`metro: no heights for ${place.name} yet (node tools/metrobridges.mjs)`];
  const step = (e) => e.length / (e.xz.length - 1), cells = new Map(), key = (x, z) => `${Math.floor(x / 5)},${Math.floor(z / 5)}`;
  // Not where the ground stands more than a metre over the track's within 15 m along it either way: a road over it, or a portal's lid.
  for (const w of Object.values(data.ways)) {
    if (w.bridge) continue;
    w.line.forEach((p, m) => {
      const near = w.line.slice(Math.max(0, m - 15), m + 16).map((q) => q[2]).sort((a, b) => a - b);
      if (p[2] > near[Math.floor(near.length / 2)] + 1) return;
      const k = key(p[0], p[1]); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(p);
    });
  }
  /** Kartverket's ground under the track nearest a place, if one lies within 1.5 m. */
  const real = (x, z) => {
    let best;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const p of cells.get(key(x + a * 5, z + b * 5)) ?? []) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < (best?.d ?? 1.5)) best = { d, h: p[2] }; }
    return best?.h;
  };
  const fade = (t) => (t <= 0 ? 1 : t >= 1 ? 0 : 0.5 * (1 + Math.cos(Math.PI * t)));
  const [a0, b0, a1, b1] = place.rails, { reach, west } = place;
  // How much it counts: within the box, and along Røabanen's tracks short of the tunnel; and along the track, from HOLD[0] metres beyond
  // where the scenery draws it at Majorstuen, in full HOLD[1] metres on, so that the 10 m grid round the end of the scenery's land has one
  // height to follow.
  const weight = (x, z) => {
    let w = fade(Math.max(a0 - x, x - a1, b0 - z, z - b1, 0) / reach);
    if (west && z > west.z) w *= fade((west.x[0] - x) / (west.x[0] - west.x[1]));
    return w;
  };
  // Metres along the track to the nearest of the scenery's, over the nodes from edge to edge.
  const owned = edges.map((e) => e.xz.map(([x, z]) => own(x, z))), far = new Map(), queue = [];
  const reachNode = (n, d) => { if (d < (far.get(n) ?? Infinity)) { far.set(n, d); queue.push(n); } };
  edges.forEach((e, i) => { const at = owned[i].flatMap((v, m) => (v ? [m] : [])); if (at.length) { reachNode(e.a, at[0] * step(e)); reachNode(e.b, (owned[i].length - 1 - at.at(-1)) * step(e)); } });
  while (queue.length) { const n = queue.shift(), d = far.get(n); edges.forEach((e) => { if (e.a === n) reachNode(e.b, d + e.length); if (e.b === n) reachNode(e.a, d + e.length); }); }
  const away = (e, i) => {
    const s = step(e), last = e.y.length - 1, at = owned[i].flatMap((v, m) => (v ? [m] : []));
    return e.y.map((_, m) => {
      const d = Math.min(...at.map((k) => Math.abs(k - m) * s), (far.get(e.a) ?? Infinity) + m * s, (far.get(e.b) ?? Infinity) + (last - m) * s);
      return 1 - fade(Math.max(0, d - HOLD[0]) / HOLD[1]);
    });
  };
  const notes = [], touched = new Set(), off = edges.map(() => []);
  edges.forEach((e, i) => {
    if (e.tunnel || e.bridge) return;
    off[i] = away(e, i); const w = e.xz.map(([x, z], m) => weight(x, z) * off[i][m]);
    if (w.every((v) => v < 0.005)) return;
    const n = e.y.length, got = e.xz.map(([x, z]) => real(x, z)), known = got.flatMap((h, m) => (h === undefined ? [] : [m]));
    if (!known.length) return;
    // Where nothing was fetched, between what was; then the ditches and ballast evened out, a median over 17 m and a mean over 13 m.
    const raw = got.map((h, m) => { if (h !== undefined) return h; const a = known.filter((k) => k < m).at(-1), b = known.find((k) => k > m); return a === undefined ? got[b] : b === undefined ? got[a] : got[a] + ((got[b] - got[a]) * (m - a)) / (b - a); });
    const run = (v, r, f) => v.map((_, m) => f(v.slice(Math.max(0, m - r), Math.min(n, m + r + 1))));
    const med = run(raw, Math.round(8 / step(e)), (l) => [...l].sort((p, q) => p - q)[Math.floor(l.length / 2)]), even = run(med, Math.round(6 / step(e)), (l) => l.reduce((p, q) => p + q, 0) / l.length);
    e.y = e.y.map((y, m) => y + w[m] * (even[m] + lifted(place, ...e.xz[m]) - y));
    touched.add(i);
  });
  // Each node where such an edge ends lies at the mean of their ends, and they go over into it within 12 m; a bridge lies straight between its ends.
  const ends = new Map();
  for (const i of touched) { const e = edges[i]; for (const [n, y] of [[e.a, e.y[0]], [e.b, e.y.at(-1)]]) { if (!ends.has(n)) ends.set(n, []); ends.get(n).push(y); } }
  for (const [n, l] of ends) nodeY[n] = l.reduce((p, q) => p + q, 0) / l.length;
  // A short piece with no ground of its own along it, under a road before a portal say, goes along with the track it comes from.
  for (let pass = 0, more = true; more && pass < 4; pass++) {
    more = false;
    edges.forEach((e, i) => {
      if (e.tunnel || e.bridge || touched.has(i) || !off[i].length || (!ends.has(e.a) && !ends.has(e.b))) return;
      if (e.xz.every(([x, z], m) => weight(x, z) * off[i][m] < 0.005)) return;
      const last = e.y.length - 1, da = ends.has(e.a) ? nodeY[e.a] - e.y[0] : undefined, db = ends.has(e.b) ? nodeY[e.b] - e.y[last] : undefined;
      e.y = e.y.map((y, m) => y + (da ?? db) + ((db ?? da) - (da ?? db)) * (m / last));
      for (const [n, y] of [[e.a, e.y[0]], [e.b, e.y[last]]]) if (!ends.has(n)) { ends.set(n, [y]); nodeY[n] = y; }
      touched.add(i); more = true;
    });
  }
  for (const i of touched) {
    const e = edges[i], s = step(e), da = nodeY[e.a] - e.y[0], db = nodeY[e.b] - e.y.at(-1), last = e.y.length - 1;
    e.y = e.y.map((y, m) => y + da * Math.max(0, 1 - (m * s) / 12) + db * Math.max(0, 1 - ((last - m) * s) / 12));
    // No steeper than STEEPEST: where it would fall faster, from a bridge say, the lower is raised, and where that is held, the higher
    // lowered; but never at its ends nor where it is the scenery's.
    const fixed = e.y.map((_, m) => m === 0 || m === last || off[i][m] < 0.005), g = STEEPEST * s * 0.98;
    for (let round = 0; round < 4; round++) {
      for (let m = 1; m <= last; m++) if (!fixed[m]) e.y[m] = Math.max(e.y[m], e.y[m - 1] - g);
      for (let m = last - 1; m >= 0; m--) if (!fixed[m]) e.y[m] = Math.max(e.y[m], e.y[m + 1] - g);
      for (let m = 1; m <= last; m++) if (!fixed[m]) e.y[m] = Math.min(e.y[m], e.y[m - 1] + g);
      for (let m = last - 1; m >= 0; m--) if (!fixed[m]) e.y[m] = Math.min(e.y[m], e.y[m + 1] + g);
    }
  }
  // A tunnel goes on from its portal at the height the track comes to, and back to its own heights within it: where the portal was lowered
  // over the longest length, and where raised over the shortest, that is no steeper than STEEPEST, so that the most earth lies over it; if
  // none is, over whatever length leaves it least steep. In no less than would add 7 % to its gradient.
  const steepest = (e, y) => { const w = Math.max(1, Math.round(10 / step(e))); let g = 0; for (let m = w; m < y.length; m++) g = Math.max(g, Math.abs(y[m] - y[m - w]) / (w * step(e))); return g; };
  edges.forEach((e) => {
    if (!e.tunnel) return;
    const s = step(e), last = e.y.length - 1, da = ends.has(e.a) ? nodeY[e.a] - e.y[0] : 0, db = ends.has(e.b) ? nodeY[e.b] - e.y[last] : 0;
    if (Math.abs(da) < 0.005 && Math.abs(db) < 0.005) return;
    const la = (Math.abs(da) * Math.PI) / (2 * 0.07), lb = (Math.abs(db) * Math.PI) / (2 * 0.07);
    if (la + lb > e.length) notes.push(`metro: ${place.name}, the tunnel from ${e.xz[0].map(Math.round)} is too short to go back to its heights`);
    const made = (a, b) => e.y.map((y, m) => y + (a ? da * fade((m * s) / a) : 0) + (b ? db * fade(((last - m) * s) / b) : 0));
    let best, kept;
    const ka = la ? 40 : 0, kb = lb ? 40 : 0;
    for (let i = 0; i <= ka; i++) for (let j = 0; j <= kb; j++) {
      const room = e.length - la - lb, a = la && la + (room * i) / 40, b = lb && lb + (room * j) / 40;
      if (a + b > Math.max(e.length, la + lb) + 1e-6) continue;
      const y = made(a, b), g = steepest(e, y), worth = (da < 0 ? a : -a) + (db < 0 ? b : -b);
      if (!best || g < best.g - 1e-4) best = { g, y };
      if (g <= STEEPEST && (!kept || worth > kept.worth)) kept = { g, y, worth };
    }
    e.y = (kept ?? best).y;
    if (place.hold) for (const [n, k] of [[e.a, 0], [e.b, last]]) {
      const [x, z] = e.xz[k], { grade, to, back } = place.hold; if (!ends.has(n) || x < a0 || x > a1 || z < b0 || z > b1) continue;
      e.y = e.y.map((y, m) => { const d = Math.abs(m - k) * s, w = fade((d - to) / back); return y + (nodeY[n] + grade * d - y) * w; });
    }
  });
  edges.forEach((e, i) => {
    if (!e.bridge || !ends.has(e.a) || !ends.has(e.b)) return;
    const last = e.y.length - 1; e.y = e.y.map((_, m) => nodeY[e.a] + ((nodeY[e.b] - nodeY[e.a]) * m) / last); touched.add(i);
  });
  for (const i of touched) {
    const e = edges[i], w = Math.max(1, Math.round(10 / step(e)));
    let g = 0, at = 0; for (let m = w; m < e.y.length; m++) { const v = Math.abs(e.y[m] - e.y[m - w]) / (w * step(e)); if (v > g) { g = v; at = m; } }
    e.y = e.y.map((y) => Math.round(y * 100) / 100);
    if (g > STEEPEST) notes.push(`metro: ${place.name}, edge ${i} climbs ${(g * 100).toFixed(1)} % at ${e.xz[at].map(Math.round)}`);
  }
  for (const n of ends.keys()) nodeY[n] = Math.round(nodeY[n] * 100) / 100;
  notes.push(`metro: ${place.name}, ${touched.size} edges on Kartverket's ground`);
  return notes;
}

/**
 * The changes of GRADES, made to the solved heights of the metro's `edges` and its nodes (`nodeY`, by the edges' a and b) alike: a node lies
 * as far along the track from a crossing whichever edge it is reached by. `own` tells the track the scenery draws. Returns notes.
 */
export function grades(edges, nodeY, own, file = 'data/raw/metro-bridges-dtm1.json') {
  const was = edges.map((e) => [...e.y]), step = (e) => e.length / (e.xz.length - 1), notes = LEVELS.flatMap((p) => levels(p, edges, nodeY, own, file));
  const cross = (p, q, r, w) => { const ux = q[0] - p[0], uz = q[1] - p[1], vx = w[0] - r[0], vz = w[1] - r[1], den = ux * vz - uz * vx; if (Math.abs(den) < 1e-9) return; const t = ((r[0] - p[0]) * vz - (r[1] - p[1]) * vx) / den, u = ((r[0] - p[0]) * uz - (r[1] - p[1]) * ux) / den; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : undefined; };
  /** Where two edges cross: metres along each, and the height of the rails of each there. */
  const crossings = (e, f) => {
    const out = [], lerp = (y, k, t) => y[k - 1] + (y[k] - y[k - 1]) * t;
    for (let k = 1; k < e.xz.length; k++) for (let j = 1; j < f.xz.length; j++) { const c = cross(e.xz[k - 1], e.xz[k], f.xz[j - 1], f.xz[j]); if (c) out.push({ se: (k - 1 + c[0]) * step(e), ye: lerp(e.y, k, c[0]), sf: (j - 1 + c[1]) * step(f), yf: lerp(f.y, j, c[1]), x: e.xz[k][0], z: e.xz[k][1] }); }
    return out;
  };
  /** Metres along the track from a place on an edge to every sample and node, as far as `far`. */
  const spread = (i, s, far) => {
    const dist = new Map(), queue = [];
    const reach = (n, d) => { if (d < Math.min(dist.get(n) ?? Infinity, far)) { dist.set(n, d); queue.push(n); } };
    reach(edges[i].a, s); reach(edges[i].b, edges[i].length - s);
    while (queue.length) { const n = queue.shift(); for (const g of edges) for (const [end, there] of [[g.a, g.b], [g.b, g.a]]) if (end === n) reach(there, dist.get(n) + g.length); }
    const samples = edges.map((g, k) => g.y.map((_, m) => { const t = m * step(g); return Math.min((dist.get(g.a) ?? Infinity) + t, (dist.get(g.b) ?? Infinity) + g.length - t, k === i ? Math.abs(t - s) : Infinity); }));
    return { samples, nodes: dist };
  };
  // Every change, as an edge, a place on it, how far up (or down), and how fast it may fade.
  const changes = [];
  for (const o of GRADES.over) {
    const near = (e) => e.xz.some(([x, z]) => Math.hypot(x - o.at[0], z - o.at[1]) < 40);
    edges.forEach((e, i) => {
      if (!e.bridge || !near(e)) return;
      edges.forEach((f, j) => {
        if (j === i || f.bridge || f.tunnel || !near(f) || [f.a, f.b].some((n) => n === e.a || n === e.b)) return; // not the track it goes on in
        for (const c of crossings(e, f)) {
          const missing = GRADES.gap - (c.ye - c.yf);
          if (missing <= 0) continue;
          if (o.up > 0) changes.push({ i, s: c.se, by: Math.min(o.up, missing), grade: o.grade, reach: o.reach });
          changes.push({ i: j, s: c.sf, by: -Math.max(0, missing - o.up), grade: o.low, reach: o.reach });
          notes.push(`metro: ${o.name}, edge ${i} over edge ${j} at ${Math.round(c.x)},${Math.round(c.z)}: ${(c.ye - c.yf).toFixed(2)} m apart, the one raised ${Math.min(o.up, missing).toFixed(2)} m and the other lowered ${Math.max(0, missing - o.up).toFixed(2)} m`);
        }
      });
    });
  }
  // Every track under a road is lowered as far as the one that must go furthest, so that they stay level with each other.
  for (const r of GRADES.roads) {
    const under = edges.flatMap((e, i) => {
      if (e.tunnel || e.bridge) return [];
      let best;
      e.xz.forEach(([x, z], k) => { const d = Math.hypot(x - r.at[0], z - r.at[1]); if (d < 12 && d < (best?.d ?? Infinity)) best = { d, k }; });
      return best ? [{ e, i, k: best.k, by: r.top - r.thick - GRADES.room - Math.max(...e.y.filter((_, k) => Math.abs(k - best.k) * step(e) <= (r.reach ?? GRADES.reach))) }] : []; // the highest under it
    });
    const by = Math.min(0, ...under.map((u) => u.by));
    for (const u of under) {
      if (by < 0) changes.push({ i: u.i, s: u.k * step(u.e), by, grade: r.grade ?? GRADES.grade, reach: r.reach });
      notes.push(`metro: ${r.name} over edge ${u.i}, rails ${u.e.y[u.k].toFixed(2)} m, ${by < 0 ? `lowered ${(-by).toFixed(2)} m` : 'room enough'} for ${GRADES.room} m under its deck`);
    }
  }
  // The changes, the largest up and down at each sample.
  const up = edges.map((e) => e.y.map(() => 0)), down = edges.map((e) => e.y.map(() => 0)), nodeUp = new Map(), nodeDown = new Map();
  const fade = (d, fadeOut, R) => (d <= R ? 1 : d >= R + fadeOut ? 0 : 0.5 * (1 + Math.cos((Math.PI * (d - R)) / fadeOut)));
  for (const c of changes) {
    const R = c.reach ?? GRADES.reach, fadeOut = (Math.abs(c.by) * Math.PI) / 2 / c.grade, { samples, nodes } = spread(c.i, c.s, R + fadeOut), [list, at] = c.by > 0 ? [up, nodeUp] : [down, nodeDown];
    samples.forEach((row, k) => row.forEach((d, m) => {
      const v = Math.abs(c.by) * fade(d, fadeOut, R);
      if (v < 0.005) return;
      const [x, z] = edges[k].xz[m];
      if (own(x, z)) throw new Error(`metro: the change at edge ${c.i} reaches the scenery's track at ${Math.round(x)},${Math.round(z)}, ${v.toFixed(2)} m`);
      list[k][m] = Math.max(list[k][m], v);
    }));
    for (const [n, d] of nodes) at.set(n, Math.max(at.get(n) ?? 0, Math.abs(c.by) * fade(d, fadeOut, R)));
  }
  edges.forEach((e, k) => { e.y = e.y.map((y, m) => y + up[k][m] - down[k][m]); });
  for (const n of new Set([...nodeUp.keys(), ...nodeDown.keys()])) nodeY[n] = Math.round((nodeY[n] + (nodeUp.get(n) ?? 0) - (nodeDown.get(n) ?? 0)) * 100) / 100;
  // Where the changes meet, or a bank is raised to keep it from falling too fast, the gradient would change at a stroke: it is eased there,
  // the ends and the scenery's track kept.
  edges.forEach((e, k) => {
    if (e.y.every((y, m) => Math.abs(y - was[k][m]) < 0.005)) return;
    const s = step(e), last = e.y.length - 1, keep = e.xz.map(([x, z], m) => m === 0 || m === last || own(x, z));
    for (let pass = 0; pass < 400; pass++) {
      let worst = 0;
      for (let m = 1; m < last; m++) {
        const c = e.y[m + 1] - 2 * e.y[m] + e.y[m - 1];
        if (keep[m] || Math.abs(c) / s < 0.018) continue;
        e.y[m] += c / 3; worst = Math.max(worst, Math.abs(c) / s);
      }
      if (!worst) break;
    }
    e.y = e.y.map((y) => Math.round(y * 100) / 100);
  });
  return notes;
}

/**
 * Heights for the 10 m grid round the roads over the track (GRADES.roads), where the rails are lowered to pass under them: the land there is
 * Kartverket's, as tools/metrobridges.mjs fetched it every 5 m, and comes down to the rails from as far as 45 m off, lying at their height
 * only within 3 m of them, so that the street on its way over the track never drops to them as down a stair (in the game the scenery has its
 * own land there, src/world/metro/bridges/crossings.ts). Out to ROUND[0] from the crossing it is so, by ROUND[1] as everywhere else, and over
 * the last 10 m of Kartverket's grid it goes over into the map's. In the places of LEVELS the land is Kartverket's lifted as the rails are,
 * but the 10 m grid lies at the rails within 16 m of them, as everywhere, since it cannot stand up as a wall (src/world/metro/bridges/levels.ts
 * has walls there, on its own 5 m grid, and the houses stand on that); it goes over into the map's over the last 40 m.
 */
const ROUND = [35, 55], RAIL = [3, 45];
export function roadland(heights, file = 'data/raw/metro-bridges-dtm1.json') {
  const raw = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}, sites = raw.sites ?? {}, L = raw.levels ?? {};
  const grids = GRADES.roads.flatMap((r) => {
    for (const [key, v] of Object.entries(sites)) {
      if (!key.startsWith('over ') || !v.grid) continue;
      const [x0, z0, n] = key.slice(5).split(',').map(Number), x1 = x0 + (n - 1) * 5, z1 = z0 + (n - 1) * 5;
      if (r.at[0] > x0 && r.at[0] < x1 && r.at[1] > z0 && r.at[1] < z1) return [{ at: r.at, x0, z0, n, x1, z1, g: v.grid }];
    }
    return [];
  });
  // In the places of LEVELS the land is Kartverket's, lifted as the rails are, going over into the map's over the last 40 m: by Frøen the
  // street climbs some 5 m higher than the map has it.
  const levelLand = (x, z) => {
    for (const p of LEVELS) {
      const [x0, z0, x1, z1] = p.box, F = L[p.name]; if (!F?.grid || F.x0 !== x0 || F.z0 !== z0 || x <= x0 || x >= x1 || z <= z0 || z >= z1) continue;
      F.even ??= levelGround(F);
      const n = F.nx, fx = Math.min(n - 1.001, (x - x0) / 5), fz = Math.min(F.grid.length / n - 1.001, (z - z0) / 5), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * n + i, g = F.even;
      const e = Math.min(1, Math.min(x - x0, x1 - x, z - z0, z1 - z) / 40);
      return { h: (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + n] * (1 - u) + g[k + n + 1] * u) * v + lifted(p, x, z), e, w: e, rail: [16, 30] };
    }
  };
  const mine = (x, z) => {
    const f = levelLand(x, z); if (f) return f;
    for (const { at, x0, z0, n, x1, z1, g } of grids) {
      const w = Math.min(1, (ROUND[1] - Math.hypot(x - at[0], z - at[1])) / (ROUND[1] - ROUND[0]));
      if (w <= 0) continue;
      const e = Math.max(0, Math.min(1, Math.min(x - x0, x1 - x, z - z0, z1 - z) / 10));
      const fx = Math.max(0, Math.min(n - 1.001, (x - x0) / 5)), fz = Math.max(0, Math.min(n - 1.001, (z - z0) / 5)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * n + i;
      return { h: (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + n] * (1 - u) + g[k + n + 1] * u) * v, e: e * w, w, rail: RAIL };
    }
  };
  /** Kartverket's land there as the game draws it in those places, all over their boxes, and how much of it counts: it goes over into the map's by their edges. */
  const drawn = (x, z) => {
    let best;
    for (const { x0, z0, n, x1, z1, g } of grids) {
      const e = Math.min(1, Math.min(x - x0, x1 - x, z - z0, z1 - z) / 10); if (e <= (best?.e ?? 0)) continue;
      const fx = Math.min(n - 1.001, (x - x0) / 5), fz = Math.min(n - 1.001, (z - z0) / 5), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * n + i;
      best = { h: (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + n] * (1 - u) + g[k + n + 1] * u) * v, e };
    }
    return best;
  };
  return {
    ...heights, drawn,
    near: (x, z) => mine(x, z) ?? heights.near?.(x, z),
    at(x, z) { const h = heights.at(x, z), q = mine(x, z); return q ? h + (q.h - h) * q.e : h; },
  };
}

/**
 * Røabanen (line 2) from the portal at Volvat out to Hovseter runs in a cutting between concrete walls, some metres under the ground beside it,
 * with no level crossings: roads go over it on bridges, as at Skøyenveien, Sørkedalsveien at Makrellbekken and Gamle Hovsetervei at Hovseter,
 * where the station building stands on the track too (docs/metro-plan.md). `ways` is the westbound track the stretch is measured along, from the
 * east end of the tunnel out of Majorstuen to the bridges past Hovseter; the cutting begins at the end of the first, and is kept deep as far as
 * `till`, the west end of the platforms at Hovseter, from where it climbs back to the track as it was before those bridges. `deep` is how far
 * the rails lie under the lowest ground within `side` metres of the track (as far as Smestad, and beyond), `least` how far at least, `cover`
 * the least ground over the tunnel's rails by Sørkedalsveien, where the tube must stay under it (COVER in tools/world.mjs). Gradients stay
 * under `grade` as far as Smestad, at the stations under `flat`. West of Smestad the land climbs 4–5 % for two kilometres: the rails climb at
 * up to `hill` along this line, which is 4.5 % along the tracks (on the inside of a curve, and where they are drawn apart from OSM's line, a
 * little steeper), and the stations there lie on slopes of up to `slope`, as Holmen does (Kartverket's heights along the track). Even so the
 * rails cannot climb as fast as the land, which the 50 m grid has lower at Smestad than the streets: the cutting is 7–11 m deep from Smestad
 * to Makrellbekken, 12 m at its deepest, and 5–8 m on to Hovseter. Kolsåsbanen (line 3, not laid yet) parts from it at `junction`, some 7 m
 * down in the cutting: it must climb out of it westwards before its bridge over Hagan terrasse.
 */
export const CUTTING = {
  ways: [211735253, 4239723, 312668019, 312668016, 52003987, 109827173, 71537404, 71537408],
  till: [-4140, -3099], junction: [-2884, -2348], deep: 4.8, least: 4.3, side: [12, 8], cover: 7.9, grade: 0.04, flat: 0.012, hill: 0.041, slope: 0.03,
};
const STEP = 2;

/**
 * The heights of the rails along the cutting, as pins for smoothHeights in track.mjs, and which samples of which edges lie in it. `pieces` are
 * the lines of CUTTING's ways, `ground` the height of the land as the world draws it, and `platforms` the outlines of the stations' platforms.
 * With `real` (tools/roabanen.mjs) the rails lie on Kartverket's floor of the real line from the portal to the bridges past Hovseter, and
 * the walls stand only where the real cutting is deep, and under the roads' decks.
 */
export function cutting(edges, pieces, ground, platforms, real) {
  const line = pieces.flat().filter((p, i, all) => !i || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 0.01), offs = [0];
  for (let i = 1; i < line.length; i++) offs.push(offs[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const ends = pieces.map((p) => { const [x, z] = p.at(-1); return offs[line.findIndex((q) => q[0] === x && q[1] === z)]; });
  const portal = ends[0], smestad = ends[2], total = offs.at(-1);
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
  const deepEnd = locate(...CUTTING.till).s;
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
  const beside = Float64Array.from({ length: n }, (_, j) => land(j, at(j) > smestad ? CUTTING.side[1] : CUTTING.side[0])), over = Float64Array.from({ length: n }, (_, j) => land(j, 3));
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
    grade[j] = s > smestad ? (level[j] ? CUTTING.slope : CUTTING.hill) : level[j] ? CUTTING.flat : CUTTING.grade;
  }
  want[0] = was[0]; // where the tunnel begins, by Majorstuen
  // As high as that allows, at gradients no steeper than allowed; then rounded off, never higher. On Kartverket's floor as it is, only
  // rounded off; the track goes on as it was from 25 m before the bridges past Hovseter (CUTTING's sixth way).
  const kart = real && real.rails({ n, step: STEP, portal, stop: ends[4] - 25, want, level, grade, real });
  const y = kart ? kart.y : Float64Array.from(want);
  if (!kart) for (let j = 1; j < n; j++) y[j] = Math.min(y[j], y[j - 1] + grade[j] * STEP);
  if (!kart) for (let j = n - 2; j >= 0; j--) y[j] = Math.min(y[j], y[j + 1] + grade[j] * STEP);
  const W = 6, low = kart ? y : Float64Array.from(y, (_, j) => { let m = Infinity; for (let o = -W; o <= W; o++) m = Math.min(m, y[Math.max(0, Math.min(n - 1, j + o))]); return m; });
  const round = Float64Array.from(y, (_, j) => { let a = 0; for (let o = -W; o <= W; o++) a += low[Math.max(0, Math.min(n - 1, j + o))]; return a / (2 * W + 1); });
  round[0] = was[0];
  const height = (s) => { const f = Math.max(0, Math.min(n - 1.001, s / STEP)), j = Math.floor(f); return round[j] + (round[j + 1] - round[j]) * (f - j); };
  // The cutting goes on past the deep part for as long as the rails are under the land beside them, and they are pinned as far as they
  // are back on the track as it was.
  let open = deepEnd, back = deepEnd;
  if (kart) { open = portal; for (let s = portal; s <= kart.end; s += STEP) if (real.walled(s - portal)) open = s; back = kart.end; }
  else while (open < total - STEP && over[Math.round(open / STEP)] - height(open) > 0.8) open += STEP;
  if (kart) while (back < total - STEP && Math.abs(y[Math.round(back / STEP)] - was[Math.round(back / STEP)]) > 0.01) back += STEP;
  else while (back < total - STEP && y[Math.round(back / STEP)] < was[Math.round(back / STEP)] - 0.01) back += STEP;
  if (back > total - 60) throw new Error(`Røabanen's cutting does not climb back to the track as it was before ${Math.round(back)} m`);
  const pins = [], cut = edges.map(() => []), notes = [];
  edges.forEach((e, i) => e.xz.forEach(([x, z], k) => {
    const s = mine[i][k];
    if (s === undefined || s < portal - 110 || s > back + 40) return; // the tunnel's east end, by Majorstuen, is left as it was
    pins.push([x, z, Math.round(height(s) * 100) / 100, true]);
    if (s >= portal - 1 && s <= open && (!kart || real.walled(s - portal))) cut[i].push(k); // from the portal on
  }));
  let deepest = 0, shallowest = Infinity;
  for (let j = Math.ceil(portal / STEP); j * STEP <= deepEnd; j++) { deepest = Math.max(deepest, beside[j] - round[j]); shallowest = Math.min(shallowest, beside[j] - round[j]); }
  notes.push(`metro: Røabanen in its cutting for ${(open - portal).toFixed(0)} m from the portal at Volvat, rails ${shallowest.toFixed(1)} to ${deepest.toFixed(1)} m under the land beside as far as Hovseter`);
  { const s = locate(...CUTTING.junction).s, j = Math.round(s / STEP); notes.push(`metro: Kolsåsbanen's junction ${(beside[j] - round[j]).toFixed(1)} m down in the cutting, rails at ${round[j].toFixed(1)} m`); }
  let steepest = 0;
  for (let j = Math.ceil(portal / STEP); j * STEP < back; j++) steepest = Math.max(steepest, Math.abs(round[j + 1] - round[j]) / STEP);
  notes.push(`metro: Røabanen's cutting at most ${(steepest * 100).toFixed(1)} % steep`);
  if (kart) {
    let far = 0, worst = 0;
    for (let j = Math.ceil(portal / STEP); j * STEP <= kart.end; j++) { const d = Math.abs(round[j] - real.floor(at(j) - portal)); if (d > far) { far = d; worst = at(j) - portal; } }
    notes.push(`metro: Røabanen on Kartverket's floor for ${(kart.end - portal).toFixed(0)} m from the portal, at most ${far.toFixed(2)} m off it (${worst.toFixed(0)} m from the portal)`);
  }
  return { pins, cut, height, notes, locate, portal, deepEnd, open, back };
}

/** Where the Ring goes down beside Sognsvannsbanen to its tunnel by Berg, and how much lower than track in the open so near it lies between walls. */
const DIP = { box: [450, -3530, 590, -3380], near: 14, lower: 0.5 };
/** The samples of an edge there that lie so, as pairs of first and last (`cut` in network.json). */
export function beside(edges, i) {
  const e = edges[i], [x0, z0, x1, z1] = DIP.box, out = [];
  if (e.tunnel || e.bridge || !e.xz.every(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1)) return out;
  const others = edges.flatMap((f, j) => (j === i || f.tunnel ? [] : f.xz.flatMap(([x, z], k) => (x > x0 - 20 && x < x1 + 20 && z > z0 - 20 && z < z1 + 20 ? [[x, z, f.y[k]]] : []))));
  const low = e.xz.findIndex(([x, z], k) => others.some((o) => o[2] - e.y[k] > DIP.lower && Math.hypot(o[0] - x, o[1] - z) < DIP.near)), high = e.xz.findLastIndex(([x, z], k) => others.some((o) => o[2] - e.y[k] > DIP.lower && Math.hypot(o[0] - x, o[1] - z) < DIP.near));
  return low < 0 ? out : [low, high];
}

/** The platforms of the metro, as lines of x, z pairs. */
export const platformLines = (index, geo) => [...index.values()].filter((e) => e.type === 'way' && isPlatform(e.tags)).map((e) => geo.line(e)).filter((p) => p.length > 1);

/**
 * The roads and paths over a cutting (CUTTING): where one crosses the track in it, a bridge as wide as the road and a metre more on either
 * side, along the road's line. Ways that lie side by side over it, as a road and its sidewalks, are one bridge. A path mapped as going under
 * the track, as it did when that lay on the ground, goes over it now; what is deeper (Ring 3 at Smestad) stays where it is. `width` gives
 * the width of a way as the map draws it. Where the map has the bridge's deck (man_made=bridge), as at Makrellbekken and Hovseter, that is the
 * bridge, as long as the deck along the track, with the roads on it. A building that stands over the track, as the station building at
 * Hovseter, comes with its outline `p` and height `h` (`tall` gives it), for the cutting to draw on the bridge under it: the world leaves it out.
 */
export function bridgesOver(edges, index, geo, width, tall = () => 4) {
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
  // Bridge decks mapped as such (man_made=bridge), and buildings over it: as long as they reach along the track nearest their middle, across it.
  const track = (p) => {
    if (p.length < 4 || !p.some(([x, z]) => x > box[0] - 30 && x < box[2] + 30 && z > box[1] - 30 && z < box[3] + 30)) return undefined;
    const mx = p.slice(1).reduce((a, q) => a + q[0], 0) / (p.length - 1), mz = p.slice(1).reduce((a, q) => a + q[1], 0) / (p.length - 1);
    const near = cut.map(([a, b]) => { const ux = b[0] - a[0], uz = b[1] - a[1], l = Math.hypot(ux, uz), t0 = Math.max(0, Math.min(l, ((mx - a[0]) * ux + (mz - a[1]) * uz) / l)); return { x: a[0] + (ux * t0) / l, z: a[1] + (uz * t0) / l, ux: ux / l, uz: uz / l }; })
      .sort((a, b) => Math.hypot(a.x - mx, a.z - mz) - Math.hypot(b.x - mx, b.z - mz))[0];
    return near && Math.hypot(near.x - mx, near.z - mz) <= 15 ? near : undefined;
  };
  /** Points a metre apart along lines of x, z pairs. */
  const dense = (p) => p.slice(1).flatMap((b, i) => { const a = p[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1; return Array.from({ length: n + 1 }, (_, f) => [a[0] + ((b[0] - a[0]) * f) / n, a[1] + ((b[1] - a[1]) * f) / n]); });
  /** A bridge across the track `near`, as long as the points reach along it, and a little more. */
  const span = (near, points, more = 0.6) => {
    const along = points.map(([x, z]) => (x - near.x) * near.ux + (z - near.z) * near.uz), lo = Math.min(...along), hi = Math.max(...along), mid = (lo + hi) / 2;
    return { x: near.x + near.ux * mid, z: near.z + near.uz * mid, dx: -near.uz, dz: near.ux, w: hi - lo + more };
  };
  const decks = [], houses = [], mapped = [];
  for (const w of index.values()) {
    const t = w.tags;
    if (w.type !== 'way' || !(t?.building || t?.man_made === 'bridge') || Number(t.layer ?? 0) < 1) continue;
    const p = geo.line(w), near = track(p);
    if (!near) continue;
    if (t.man_made === 'bridge') mapped.push({ p, near, id: w.id });
    else houses.push({ ...span(near, p), id: w.id, ring: p, p: p.slice(0, -1).flatMap(([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]), h: Math.round(tall(w, area(p)) * 10) / 10 });
  }
  // A deck reaches as far as the roads and buildings on it over the tracks, within 5 m of the one nearest, not the whole of its outline, as a
  // ramp off to one side; or, with none, as far as its outline does there. The land kept under a bridge shows the bed of the track painted on it.
  const over = (near) => ([x, z]) => Math.abs((z - near.z) * near.ux - (x - near.x) * near.uz) <= 5;
  for (const { p, near, id } of mapped) {
    const on = [...index.values()].filter((w) => w.type === 'way' && w.tags?.highway && !/^(construction|proposed|platform|corridor)$/.test(w.tags.highway)).flatMap((w) => {
      const q = geo.line(w);
      return q.some(([x, z]) => Math.abs(x - near.x) < 60 && Math.abs(z - near.z) < 60) ? dense(q).filter((r) => inside(r, p) && over(near)(r)) : [];
    });
    on.push(...houses.filter((o) => inside([o.x, o.z], p)).flatMap((o) => o.ring));
    const own = dense(p).filter(over(near));
    if (on.length || own.length) decks.push({ ...(on.length ? span(near, on, 2.6) : span(near, own)), id });
  }
  /** Whether a deck takes in the whole of a bridge or building. */
  const covered = (o) => decks.some((d) => { const a = (o.x - d.x) * -d.dz + (o.z - d.z) * d.dx, b = (o.x - d.x) * d.dx + (o.z - d.z) * d.dz; return Math.abs(b) < 30 && Math.abs(a) + o.w / 2 <= d.w / 2 + 1; });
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
  // A deck takes in the bridges of the roads that reach onto it, as long as they are; a building on none stands on a bridge of its own.
  for (const d of decks) for (const o of out) {
    const a = (o.x - d.x) * -d.dz + (o.z - d.z) * d.dx, b = (o.x - d.x) * d.dx + (o.z - d.z) * d.dz;
    if (Math.abs(b) >= 30 || Math.abs(a) - o.w / 2 > d.w / 2) continue;
    const lo = Math.min(-d.w / 2, a - o.w / 2), hi = Math.max(d.w / 2, a + o.w / 2), mid = (lo + hi) / 2;
    d.x += -d.dz * mid; d.z += d.dx * mid; d.w = hi - lo;
  }
  const roads = out.filter((o) => !covered(o)), own = houses.filter((o) => !covered(o));
  const r = (v) => Math.round(v * 100) / 100;
  for (const o of roads) notes.push(`metro: a bridge over the cutting at ${Math.round(o.x)},${Math.round(o.z)}, ${o.w.toFixed(1)} m wide, for ways ${o.ids.join(', ')}`);
  for (const o of decks) notes.push(`metro: a bridge deck over the cutting at ${Math.round(o.x)},${Math.round(o.z)}, ${o.w.toFixed(1)} m long, way ${o.id}, for ways ${out.filter(covered).filter((q) => Math.hypot(q.x - o.x, q.z - o.z) < 40).flatMap((q) => q.ids).join(', ')}`);
  for (const o of houses) notes.push(`metro: building ${o.id} over the cutting at ${Math.round(o.x)},${Math.round(o.z)}, ${o.w.toFixed(1)} m long, ${o.h} m high`);
  const flat = (o) => ({ x: r(o.x), z: r(o.z), dx: r(o.dx * 1000) / 1000, dz: r(o.dz * 1000) / 1000, w: r(o.w) });
  return { bridges: [...roads.map(flat), ...decks.map(flat), ...own.map(flat), ...houses.map((o) => ({ ...flat(o), p: o.p, h: o.h }))], notes };
}

// ---------- West (December 2026): line 2 on to Østerås, and line 3's Kolsåsbanen to Kolsås, joined to the trams' link from Øraker at Jar ----------

/**
 * Where the metro's ways meet the trams' (the link from Øraker, JAR in railway.mjs, joins both of Kolsåsbanen's tracks east of Jar), the
 * metro's take a node of their own in the same place, numbered as the map's but negative, so that the two are solved apart as before (the
 * metro's graph comes after the trams' and may not touch it); `joinUp` makes them one again once both are solved.
 */
export function joinTrams(ways, index, tram) {
  const shared = new Set([...tram].flatMap((id) => index.get(`way/${id}`)?.nodes ?? []));
  return ways.map((w) => (!w.nodes.some((n) => shared.has(n)) ? w : {
    ...w,
    nodes: w.nodes.map((n) => {
      if (!shared.has(n)) return n;
      if (!index.has(`node/${-n}`)) index.set(`node/${-n}`, { ...index.get(`node/${n}`), id: -n, tags: undefined });
      return -n;
    }),
  }));
}

/** How far from such a join the metro's track is drawn over to the trams' node, which lies where the trams' track was solved. */
const JOIN = 12;
/** How far the trams' own track turns towards the metro's there, as a share of the angle between them. */
const EASE = 0.3;
/**
 * The metro's nodes of `joinTrams` (negative ids in `nodeIds`) made one with the trams' nodes there: their edges end at the trams' node, the
 * last JOIN metres drawn over to where it lies and to its height, and each way through the points is linked as track.mjs links the rest,
 * up to 60 degrees from straight on. The metro's node is left without track. At the map's nodes in `stay`, on the trams' own tracks beside the
 * metro's at Jar and Bekkestua, it is the trams' track that is drawn over, and the metro's lies as it was. Returns notes.
 */
export function joinUp(edges, nodes, nodeY, nodeIds, stay = new Set()) {
  const notes = [], wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  nodeIds.forEach((id, g) => {
    if (id >= 0) return;
    const t = nodeIds.indexOf(-id);
    if (t < 0) return;
    const leaving = (n) => edges.flatMap((e, i) => [...(e.a === n ? [{ edge: i, dir: 1 }] : []), ...(e.b === n ? [{ edge: i, dir: -1 }] : [])]);
    const tram = leaving(t), metro = leaving(g), firm = stay.has(-id);
    if (firm) { nodes[t] = nodes[g]; nodeY[t] = nodeY[g]; }
    // The place `s` metres out along the metro's track, on the side of `p`, straight on from the node.
    const onward = (links, p, x, z, s) => {
      const ways = links.map(({ edge, dir }) => { const q = dir === 1 ? edges[edge].xz[1] : edges[edge].xz.at(-2), l = Math.hypot(q[0] - x, q[1] - z) || 1; return [(q[0] - x) / l, (q[1] - z) / l]; });
      const [ux, uz] = ways.reduce((a, b) => ((p[0] - x) * b[0] + (p[1] - z) * b[1] > (p[0] - x) * a[0] + (p[1] - z) * a[1] ? b : a));
      return [x + ux * s, z + uz * s];
    };
    const [x, z] = nodes[t], y = nodeY[t];
    let moved = 0, rose = 0;
    if (firm) for (const { edge, dir } of metro) if (dir === 1) edges[edge].a = t; else edges[edge].b = t;
    for (const { edge, dir } of firm ? tram : metro) {
      const e = edges[edge], last = e.xz.length - 1, step = e.length / last, k0 = dir === 1 ? 0 : last, [dx, dz] = [x - e.xz[k0][0], z - e.xz[k0][1]], dy = y - e.y[k0];
      moved = Math.max(moved, Math.hypot(dx, dz)); rose = Math.max(rose, Math.abs(dy));
      for (let m = 0; m <= last; m++) {
        const from = (dir === 1 ? m : last - m) * step, f = Math.max(0, 1 - from / JOIN);
        if (!f) continue;
        const p = [e.xz[m][0] + dx * f, e.xz[m][1] + dz * f];
        // The trams' own track leaves the metro's more nearly along it than the map's straight pieces have it, as points do.
        if (firm) { const [tx, tz] = onward(metro, p, x, z, from), g = EASE * f; p[0] += (tx - p[0]) * g; p[1] += (tz - p[1]) * g; }
        e.xz[m] = p.map((v) => Math.round(v * 100) / 100);
        e.y[m] = Math.round((e.y[m] + dy * f) * 100) / 100;
      }
      e.length = e.xz.slice(1).reduce((s, q, m) => s + Math.hypot(q[0] - e.xz[m][0], q[1] - e.xz[m][1]), 0);
      if (dir === 1) e.a = t; else e.b = t;
    }
    // Heading from the node, 8 m out along each track.
    const heading = ({ edge, dir }) => {
      const p = dir === 1 ? edges[edge].xz : [...edges[edge].xz].reverse();
      let s = 0, k = 1; for (; k < p.length - 1 && s < 8; k++) s += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]);
      return Math.atan2(p[k][1] - p[0][1], p[k][0] - p[0][0]);
    };
    const put = (from, to, turn) => edges[from.edge].next[from.dir === 1 ? 'a' : 'b'].push({ ...to, turn });
    for (const i of tram) for (const j of metro) {
      const turn = wrap(heading(j) - heading(i) - Math.PI);
      if (Math.abs(turn) > (60 * Math.PI) / 180) continue;
      put(i, j, turn); put(j, i, -turn);
    }
    for (const l of [...tram, ...metro]) { const e = edges[l.edge], end = l.dir === 1 ? 'a' : 'b'; e.next[end].sort((p, q) => p.turn - q.turn); }
    notes.push(`metro: the trams' link meets the metro at node ${t} (${x.toFixed(0)},${z.toFixed(0)}), ${firm ? 'their' : 'its'} track drawn over by ${moved.toFixed(2)} m and ${rose.toFixed(2)} m in height`);
  });
  return notes;
}

/**
 * Stop positions that the tiles have without their tags, as they are tagged only public_transport=stop_position (Kolsås, Haslum, Gjønnes,
 * Åsjordet, Ullernåsen): their tags from the metro's route relations (data/raw/metro/lines.json), west of the junction at Smestad.
 */
function routeStops(index, geo, file = 'data/raw/metro/lines.json') {
  if (!existsSync(file)) return;
  for (const e of JSON.parse(readFileSync(file, 'utf8'))) {
    if (e.type !== 'node' || e.tags?.public_transport !== 'stop_position' || e.tags.subway !== 'yes') continue;
    const n = index.get(`node/${e.id}`);
    if (n && !n.tags?.public_transport && geo.pos(e.id)[0] < CUTTING.junction[0]) n.tags = { ...n.tags, ...e.tags };
  }
}
