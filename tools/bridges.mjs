// Bridges of all streets that nobody has made by hand: in the town away from the lines (`plain`, see city.mjs) and of the streets along them (`roads`). The map gives them as flat
// lines, so without this they dive to the ground under them and up again. Kartverket's laser saw both that ground and their roads. The ground stays as it was by open track (RAIL,
// RAILS), in the places whose land is made by hand (KEEP in roadbed.mjs) and in those with land of their own (SITES in src/world/land.ts), where the bridges take the land as it is.
// Usage: node tools/bridges.mjs measure <map> <folder to keep the height pictures in> [more folders to look for them in]
//            on a map built with an empty bridges.json: finds its bridges, and writes the ground round them and the heights of their roads to data/raw/city/bridges.json.
//        node tools/bridges.mjs decks <map> [file] [dry]
//            lays them into src/world/structures/town/plan.ts, trying each in the game's own code. Those that cannot be laid well go into `left` of the same file of heights, and the next
//            build leaves the town's streets among them out. With `dry` on the map that was measured, else on one built with those heights. WHY=1 says more about what was tried.
// Sources: OpenStreetMap (ODbL); Kartverket's heights (CC BY 4.0).
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { COARSE, EDGE, N, SQUARE, picture } from './greenery.mjs';
import { geometry, loadOsm, underground } from './osm.mjs';
import { KEEP } from './roadbed.mjs';
import { WIDTH, aside, roadways } from './widths.mjs';

/** Ground lower than this is under water. */
const SEA = 0.5;
/** From the metro's rails to the top of its tunnels' lid, and a little (LID in src/world/tracks.ts). */
const LID = 6.97;
/** The most that a street moves the ground beside it from where the survey has it. */
const BANK = 1.5;
/** The three points of the ground's grid that carry a place in one of its squares, and how much each does, as the game draws it (faceted() in src/world/terrain.ts). */
const corners = (u, v) => (u + v < 1 ? [[0, 0, 1 - u - v], [1, 0, u], [0, 1, v]] : [[1, 1, u + v - 1], [0, 1, 1 - u], [1, 0, 1 - v]]);
const FILE = 'data/raw/city/bridges.json', PLAN = 'src/world/structures/town/plan.ts', SIZE = 500, G = 10, STEP = 2, /** How often the bridges are tried in the game itself, and how far past their ends the street there is felt for. */ TURNS = 12, PAST = 0.5, /** How far a street that joins one past its end may lie above or below it, if it can be helped, and how far the ground at an end from one side to the other. */ STEPS = 0.32, LEAN = 0.35, /** Metres from a tram's track within which the ground stays as it was, and over which it comes to move freely; and from the metro's, whose land is Kartverket's already. */ RAIL = [45, 30], RAILS = [16, 14];
/** Metres from a bridge within which the ground is the survey's, and those over which that wears off: in the town away from the lines, and by their streets, where more stands on it. */
const REACHES = { plain: [45, 90], lines: [25, 50] }, FAR = 90;
/** How far a deck goes on past the bridge at either end, over ground that lies as high as it does: the first of these that comes down well. And how thick it is taken to be. */
const RUNS = [16, 24, 32, 40, 20, 28, 36, 12, 10, 8, 6, 4, 2, 48, 60], RUN = Math.max(...RUNS), THICK = 0.9, JOIN = 20, /** How steep a deck may be anywhere: a small street may climb more. */ STEEP = (kind) => (/residential|service|unclassified|living/.test(kind) ? 0.225 : 0.18);
/** Metres over which a deck grows from one width into the next, always on the wider part, and from the middle of a roadway so wide to the edge of its deck: with room to walk beside a street, less beside a ramp or a main road. */
const TAPER = 14, edge = (w) => w / 2 + (w >= 5.5 && w < 10.5 ? 1.4 : 0.5);
const read = (f, or) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : or), r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
const between = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), median = (l) => { const s = l.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
/** In the ground, or in a tunnel. A road that only lies low, as the ramp between a bridge and a tunnel, is drawn nowhere but as the end of the bridge. */
const buried = (t) => underground(t) && !(t.highway && !(t.tunnel && t.tunnel !== 'no') && !t.covered && !t.indoor);
const isBridge = (t) => !!t.highway && !!t.bridge && t.bridge !== 'no' && !/foot|path|cycle|steps|pedestrian|construction|corridor|track/.test(t.highway), afoot = (t) => /^(footway|path|cycleway|pedestrian|steps|track)$/.test(t.highway ?? ''), motor = (t) => !!t.highway && !!WIDTH[t.highway.replace('_link', '')] && !/foot|path|cycle|steps|pedestrian/.test(t.highway);

/** A line by metres along: a place, the direction there, and the nearest spot on it. */
function rod(p) {
  const at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + between(p[i - 1], p[i]));
  const leg = (s) => { let i = 1; while (i < p.length - 1 && at[i] < s) i++; return i; };
  return {
    p, at, length: at.at(-1),
    spot(s) { const i = leg(s), f = (s - at[i - 1]) / (at[i] - at[i - 1] || 1), a = p[i - 1], b = p[i], l = between(a, b) || 1; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; },
    find(x, z) { let best = { d: Infinity, s: 0 }; for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], ux = p[i][0] - ax, uz = p[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))), d = Math.hypot(ax + ux * t - x, az + uz * t - z); if (d < best.d) best = { d, s: at[i - 1] + (at[i] - at[i - 1]) * t }; } return best; },
  };
}
const boxOf = (p, by) => [Math.min(...p.map((q) => q[0])) - by, Math.min(...p.map((q) => q[1])) - by, Math.max(...p.map((q) => q[0])) + by, Math.max(...p.map((q) => q[1])) + by], touch = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/** Loads the game's own code and hands it to `use`; with `plan` in place of the bridges of src/world/structures/town/plan.ts. */
export async function game(use, plan) {
  const [{ createServer }, { mkdtempSync }, { tmpdir }] = await Promise.all([import('vite'), import('node:fs'), import('node:os')]);
  const vite = await createServer({ configFile: false, root: process.cwd(), cacheDir: mkdtempSync(`${tmpdir()}/bridges-`), server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true }, plugins: [{ name: 'plan', enforce: 'pre', load: (id) => (plan && id.split('?')[0].endsWith('/structures/town/plan.ts') ? plan : undefined) }] });
  try { const [decks, town, land, bed] = [await vite.ssrLoadModule('/src/world/decks.ts'), await vite.ssrLoadModule('/src/world/structures/town/plan.ts'), await vite.ssrLoadModule('/src/world/land.ts'), await vite.ssrLoadModule('/src/world/street/bed.ts')], { Terrain } = await vite.ssrLoadModule('/src/world/terrain.ts'), { deck: fort } = await vite.ssrLoadModule('/src/world/areas/akershus/ground.ts'); return await use({ ...decks, ...town, ...land, ...bed, Terrain, fort }); } finally { await vite.close(); }
}
/** The road decks of the game that are not from here (src/world/decks.ts), read as the game itself reads them, and the places with land of their own. */
const byHand = () => game(({ DECKS, TOWN, placeAt, surface, fort }) => ({ made: DECKS.filter((d) => !d.plan.foot && !TOWN.includes(d.plan)), placeAt, surface, fort }));
/** Bridges of a road that has a tool of its own: Sørkedalsveien over the river by Bogstad (bogstad.mjs). */
const OWN = [[-5605, -6115, -5570, -6090]];
/** Inside a place whose land is made by hand: 0 there, 1 from 30 m outside. */
const away = (x, z) => { let w = 1; for (const [x0, z0, x1, z1, by = 12] of [...KEEP, ...OWN]) w = Math.min(w, Math.max(0, Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) - by) / 30); return w; };

/** The map's streets, with the bridges among them that no deck lies on yet, joined end to end where one goes on as the next. */
async function streets(map) {
  const { CITY, cityChunks, withTiles } = await import('./city.mjs'), osm = withTiles(await loadOsm()), geo = geometry(osm.index), wide = roadways({ index: osm.index, geo }), seen = new Set(), lines = new Set(), chunks = new Map(), { made, placeAt, surface, fort } = await byHand();
  /** Every metre along a line that is drawn. */
  const spot = (x, z) => Math.round(x) * 1e6 + Math.round(z), mark = (set, p) => { for (let i = 1; i < p.length; i++) { const n = Math.ceil(between(p[i - 1], p[i])) || 1; for (let k = 0; k <= n; k++) set.add(spot(p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * k) / n, p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * k) / n)); } };
  for (const f of readdirSync(`${map}/chunks`)) {
    const c = read(`${map}/chunks/${f}`), k = f.replace('.json', ''), [i, j] = k.split('_').map((v) => v * SIZE); chunks.set(k, c);
    for (const r of c.plain?.r ?? []) if (!r[0]) { let x = i, z = j; const p = []; for (let q = 2; q < r.length; q += 2) p.push([(x += r[q] / 10), (z += r[q + 1] / 10)]); mark(seen, p); }
    for (const r of c.roads) if (r.t === 'r') mark(lines, r.p.reduce((l, v, q) => (q % 2 ? l.at(-1).push(v) : l.push([v]), l), []));
  }
  const city = cityChunks(CITY), gone = unlaid(), ways = [], paths = [], deep = new Set();
  const net = read(`${map}/network.json`), cells = new Map(), RC = 60;
  for (const e of net.edges) if (!e.tunnel) for (let q = 2; q < e.p.length; q += 2) { const [ax, az, bx, bz] = e.p.slice(q - 2, q + 2); for (const k of new Set([`${Math.floor(ax / RC)}_${Math.floor(az / RC)}`, `${Math.floor(bx / RC)}_${Math.floor(bz / RC)}`])) (cells.get(k) ?? cells.set(k, []).get(k)).push([ax, az, bx, bz, ...(e.third ? RAILS : RAIL)]); }
  /** How freely the ground may move at a place: from 0 by a track in the open to 1 well away from one. */
  const loose = (x, z) => { let f = 1; const u = Math.floor(x / RC), v = Math.floor(z / RC); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const [ax, az, bx, bz, from, over] of cells.get(`${u + a}_${v + b}`) ?? []) { const ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))); f = Math.min(f, Math.max(0, (Math.hypot(ax + ux * t - x, az + uz * t - z) - from) / over)); } return f; };
  /** The height of a deck made by hand that runs along (dx, dz) through a place. */
  const hand = (x, z, dx, dz) => { for (const d of made) { const f = d.find(x, z, 1); if (f && Math.abs(f.dx * dx + f.dz * dz) > 0.8) return f.y; } return fort(x, z); }; // Akershus has its own bridge over Kongens gate
  const spots = (p) => { const l = rod(p), n = Math.max(1, Math.ceil(l.length / 3)); return Array.from({ length: n + 1 }, (_, k) => l.spot((l.length * k) / n)); }, carried = (p) => { const l = spots(p); return l.filter((q) => hand(...q) !== undefined).length > l.length / 2; };
  const has = (set, p) => { const l = spots(p); return l.filter(([x, z]) => [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => set.has(spot(x + a, z + b))))).length > l.length / 2; };
  /** Whether a bridge is one for here, and in which part of town; those that are not are noted. */
  const ours = (e, t, p) => {
    if (!isBridge(t) || !p.every(([x, z]) => chunks.has(`${Math.floor(x / SIZE)}_${Math.floor(z / SIZE)}`))) return undefined;
    const kind = gone.has(e.id) || (has(seen, p) && p.every(([x, z]) => city.has(`${Math.floor(x / SIZE)}_${Math.floor(z / SIZE)}`))) ? 'plain' : has(lines, p) ? 'lines' : undefined; if (!kind || carried(p)) return undefined;
    return kind;
  };
  for (const e of osm.index.values()) if (e.type === 'way' && e.tags?.highway) { if (buried(e.tags)) for (const n of [e.nodes[0], e.nodes.at(-1)]) deep.add(n); else if (afoot(e.tags) && !(e.tags.bridge && e.tags.bridge !== 'no')) { const p = geo.line(e); if (p.length > 1) paths.push({ id: e.id, t: e.tags, nodes: e.nodes, p, w: 2.5, box: boxOf(p, 0) }); } }
  for (const e of osm.index.values()) {
    const t = e.tags; if (e.type !== 'way' || !t || buried(t) || !(motor(t) || t.railway === 'rail') || (e.nodes[0] === e.nodes.at(-1) && t.area === 'yes')) continue;
    const lane = wide.get(e.id), p = lane ? aside(geo.line(e), lane) : geo.line(e); if (p.length < 2) continue;
    const w = t.railway ? 4 : lane?.w ?? (parseFloat(t.width) || WIDTH[t.highway.replace('_link', '')]);
    ways.push({ id: e.id, t, nodes: e.nodes, p, w, box: boxOf(p, 0), bridge: ours(e, t, p) });
  }
  const ends = new Map(); for (const w of ways) if (w.t.highway) for (const n of [w.nodes[0], w.nodes.at(-1)]) (ends.get(n) ?? ends.set(n, []).get(n)).push(w);
  const inner = new Map(); for (const w of ways) if (w.t.highway) for (const n of w.nodes) (inner.get(n) ?? inner.set(n, new Set()).get(n)).add(w);
  /** The way that goes on from the end of another, straight ahead or nearly; where two do, rather the one of the same name than the slip road. */
  const onward = (w, node) => { const dir = (v) => { const p = v.nodes[0] === node ? v.p : [...v.p].reverse(), l = rod(p), [x, z] = l.spot(Math.min(8, l.length)), d = between(p[0], [x, z]) || 1; return [(x - p[0][0]) / d, (z - p[0][1]) / d]; }, a = dir(w); return (ends.get(node) ?? []).filter((v) => v !== w).map((v) => { const b = dir(v); return { v, turn: -(a[0] * b[0] + a[1] * b[1]), same: v.t.name === w.t.name && v.t.highway === w.t.highway ? 0.06 : 0 }; }).filter((q) => q.turn > 0.8).sort((q, r) => r.turn + r.same - q.turn - q.same)[0]?.v; };
  const used = new Set(), decks = [];
  for (const w of ways) if (w.bridge && !used.has(w)) {
    let list = [{ w, p: w.p, nodes: w.nodes }]; used.add(w);
    for (const back of [false, true]) for (;;) {
      const end = back ? list[0] : list.at(-1), node = back ? end.nodes[0] : end.nodes.at(-1), next = onward(end.w, node); if (!next?.bridge || used.has(next) || onward(next, node) !== end.w) break;
      used.add(next); const turned = (next.nodes[0] === node) === back, one = { w: next, p: turned ? [...next.p].reverse() : next.p, nodes: turned ? [...next.nodes].reverse() : next.nodes }; if (back) list.unshift(one); else list.push(one);
    }
    const p = list.flatMap((q, i) => (i ? q.p.slice(1) : q.p)), a = list[0], b = list.at(-1);
    decks.push({ nodes: list.flatMap((q, i) => (i ? q.nodes.slice(1) : q.nodes)), parts: list.map((q) => [rod(q.p).length, q.w.w]), ids: list.map((q) => q.w.id), kinds: list.map((q) => q.w.bridge), name: list.find((q) => q.w.t.name)?.w.t.name ?? a.w.t.ref ?? '', kind: a.w.t.highway, layer: Math.max(...list.map((q) => parseFloat(q.w.t.layer) || 1)), p, w: Math.max(...list.map((q) => q.w.w)),
      from: onward(a.w, a.nodes[0]), to: onward(b.w, b.nodes.at(-1)), first: a.nodes[0], last: b.nodes.at(-1), box: boxOf(p, 0) });
  }
  // On past the ends, along the road that goes on there; not into a place with land of its own, if the bridge is not in one.
  for (const d of decks) {
    d.placed = ((l) => l.filter(([x, z]) => placeAt(x, z)).length > l.length / 2)(spots(d.p));
    const met = [], past = (w, node) => {
      const out = []; let done = 0;
      while (w && !w.bridge && done < RUN && !carried(w.p)) { for (const n of w.nodes) for (const v of inner.get(n) ?? []) if (v !== w && !v.bridge && motor(v.t) && v.w) met.push([n, v]); const on = w.nodes[0] === node, l = rod(on ? w.p : [...w.p].reverse()); for (let s = 2; s <= Math.min(RUN - done, l.length); s += 2) { const q = l.spot(s).slice(0, 2); if (placeAt(...q) && !d.placed) return out; out.push(q); } done += l.length; node = on ? w.nodes.at(-1) : w.nodes[0]; w = onward(w, node); }
      return out;
    };
    const before = past(d.from, d.first).reverse(), after = past(d.to, d.last), all = [...before, ...d.p, ...after], long = (p) => (p.length > 1 ? rod(p).length : 0); d.line = all; d.a = before.length ? long([...before, d.p[0]]) : 0; d.b = after.length ? long([d.p.at(-1), ...after]) : 0; d.rod = rod(all);
    // Where a street joins it on its first or last metres it lies on the ground there: the bridge itself begins past that. And a street that joins it does not pass under it by there.
    d.joins = []; for (const n of d.nodes.slice(1, -1)) { const all = [...(inner.get(n) ?? [])].filter((w) => !d.ids.includes(w.id)), by = all.filter((w) => !w.bridge); if (!all.length) continue; const s = d.rod.find(...geo.pos(n)).s; d.joins.push({ s, ids: all.flatMap((w) => [w.id, ...(w.bridge ? w.nodes.flatMap((m) => [...(inner.get(m) ?? [])].map((v) => v.id)) : [])]) }); if (!by.length) continue; const w = Math.max(...by.map((q) => q.w ?? 4)) / 2 + 1; d.onto = d.onto ?? [0, 0]; if (s - d.a < JOIN) d.onto[0] = Math.max(d.onto[0], s - d.a + w); else if (d.rod.length - d.b - s < JOIN) d.onto[1] = Math.max(d.onto[1], d.rod.length - d.b - s + w); }
    // The streets that join it out there, where it runs on past its ends.
    d.meets = met.filter(([, v]) => v !== d.from && v !== d.to).flatMap(([n, v]) => { const [x, z] = geo.pos(n), q = d.rod.find(x, z), k = v.nodes.indexOf(n), [a, b] = [v.p[Math.max(0, k - 1)], v.p[Math.min(v.p.length - 1, k + 1)]] ?? []; return q.d < 4 && a && b && (q.s < d.a - 1 || q.s > d.rod.length - d.b + 1) ? [{ s: q.s, x, z, away: [v.p.slice(0, k + 1).reverse(), v.p.slice(k)].filter((p) => p.length > 1).map((p) => rod(p)), dx: (b[0] - a[0]) / (between(a, b) || 1), dz: (b[1] - a[1]) / (between(a, b) || 1), t: v.t }] : []; });
    // How wide it is at every place: each part as its own street, the ends as the streets that go on there.
    const parts = [...(d.a ? [[d.a, d.from.w]] : []), ...d.parts, ...(d.b ? [[d.b, d.to.w]] : [])], cuts = [0]; for (const [l] of parts) cuts.push(cuts.at(-1) + l);
    d.seen = [d.a, d.b]; d.a += d.onto?.[0] ?? 0; d.b += d.onto?.[1] ?? 0;
    const along = (of) => (s) => { let i = 0; while (i < parts.length - 1 && cuts[i + 1] < s) i++; let v = of(parts[i][1]); const reach = Math.min(TAPER, parts[i][0]); for (const [k, q] of [[i - 1, s - cuts[i]], [i + 1, cuts[i + 1] - s]]) if (parts[k]) v = Math.min(v, of(parts[k][1]) + Math.max(0, of(parts[i][1]) - of(parts[k][1])) * Math.max(0, Math.min(1, q / reach))); return v; };
    d.wide = along((w) => w); d.half = along(edge);
    d.plain = d.kinds.includes('plain');
    /** Heights of decks made by hand that it runs into. */
    d.fixed = [[0, 0], [d.rod.length, 1]].map(([s, k]) => ((k ? d.b : d.a) ? undefined : hand(...d.rod.spot(s))));
    d.free = [d.first, d.last].map((n, k) => d.fixed[k] === undefined && ![...(inner.get(n) ?? [])].some((w) => w.bridge && !d.ids.includes(w.id)));
  }
  /** The track in the open within `by` metres of a line, every 3 m: places and heights of the rails. */
  const railsBy = (box, by) => { const out = []; for (const e of net.edges) if (!e.tunnel) for (let q = 2; q < e.p.length; q += 2) { const [ax, az, bx, bz] = e.p.slice(q - 2, q + 2); if (Math.max(ax, bx) < box[0] - by || Math.min(ax, bx) > box[2] + by || Math.max(az, bz) < box[1] - by || Math.min(az, bz) > box[3] + by) continue; const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 3) || 1; for (let k = 0; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, e.y[q / 2 - 1] + ((e.y[q / 2] - e.y[q / 2 - 1]) * k) / n]); } return out; };
  /** Every spot of the metro's tunnels, with the height of its rails; not by their mouths, where the ground comes down to the track. */
  const open = new Map(); for (const e of net.edges) if (!e.tunnel || !e.third) e.y.forEach((_, k) => { const c = `${Math.floor(e.p[2 * k] / RC)}_${Math.floor(e.p[2 * k + 1] / RC)}`; (open.get(c) ?? open.set(c, []).get(c)).push([e.p[2 * k], e.p[2 * k + 1], e.third ? 25 : 30]); });
  const mouth = (x, z) => [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => (open.get(`${Math.floor(x / RC) + a}_${Math.floor(z / RC) + b}`) ?? []).some((q) => Math.hypot(q[0] - x, q[1] - z) <= q[2])));
  const tubes = net.edges.flatMap((e) => (e.tunnel && e.third ? e.y.map((y, k) => [e.p[2 * k], e.p[2 * k + 1], y]) : [])).filter(([x, z]) => !mouth(x, z));
  const own = (d) => { const [x, z] = d.rod.spot((d.a + d.rod.length - d.b) / 2); return OWN.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1); };
  return { decks: decks.filter((d) => !own(d)), ways, paths, deep, chunks, loose, railsBy, placeAt, surface, tubes };
}

/** The laser's pictures, fetched as they are asked for. */
function survey(keep, had) {
  const pics = new Map(); let bytes = 0;
  const cell = async (kind, i, j) => { const k = `${i}_${j}-${kind}`; if (!pics.has(k)) { const old = had.find((d) => existsSync(`${d}/${k}.tif`)); if (!old && !existsSync(`${keep}/${k}.tif`)) { bytes += (kind === 'dom' ? N * N : COARSE * COARSE) * 4; await new Promise((r) => setTimeout(r, 150)); } pics.set(k, await picture(kind, i, j, old ?? keep)); } return pics.get(k); };
  const sane = (v) => (v > -20 && v < 700 ? v : NaN), H = SQUARE;
  return {
    get bytes() { return bytes; },
    async top(x, z) { const i = Math.floor(x / H), j = Math.floor(z / H), g = await cell('dom', i, j); return sane(g[Math.min(N - 1, Math.floor(z - j * H + EDGE)) * N + Math.min(N - 1, Math.floor(x - i * H + EDGE))]); },
    async ground(x, z) { const i = Math.floor(x / H), j = Math.floor(z / H), g = await cell('dtm', i, j), s = H / COARSE; return sane(g[Math.min(COARSE - 1, Math.floor((z - j * H) / s)) * COARSE + Math.min(COARSE - 1, Math.floor((x - i * H) / s))]); },
  };
}

async function measure([map, keep, ...had]) {
  mkdirSync(keep, { recursive: true }); const { decks, ways, paths, deep, loose, placeAt, chunks, tubes } = await streets(map), laser = survey(keep, had), land = {}, out = [];
  for (const d of decks) {
    const L = d.rod.length, raw = [];
    for (let s = 0; s < L + STEP; s += STEP) {
      const at = Math.min(s, L), [x, z, dx, dz] = d.rod.spot(at), bridge = at >= d.seen[0] && at <= L - d.seen[1], v = [];
      // Where a higher bridge lies over it the laser saw that one.
      const hidden = decks.some((o) => o !== d && o.layer > d.layer && touch(o.box, [x - 9, z - 9, x + 9, z + 9]) && ((f) => f.d < o.wide(f.s) / 2 + 2.5)(o.rod.find(x, z)));
      const seen = async (from) => { for (const q of [-0.3, -0.15, 0, 0.15, 0.3]) v.push(await from(x - dz * d.wide(at) * q, z + dx * d.wide(at) * q)); };
      if (!hidden) await seen(bridge ? laser.top : laser.ground);
      if (!bridge && median(v) < SEA) { v.length = 0; await seen(laser.top); } // the map's bridge ends before the shore
      raw.push([at, median(v)]);
    }
    // Lorries, signs and trees off, then smooth: a road does not jump.
    const eased = (raw) => {
      const mid = raw.map(([s], i) => [s, median(raw.slice(Math.max(0, i - 5), i + 6).map((q) => q[1]))]), known = mid.filter((q) => Number.isFinite(q[1])); if (known.length < 2) return undefined;
      const filled = mid.map(([s, y]) => { if (Number.isFinite(y)) return y; const b = known.findIndex((q) => q[0] > s), p = known[Math.max(0, b - 1)], q = known[b < 0 ? known.length - 1 : b]; return p[1] + ((q[1] - p[1]) * (s - p[0])) / (q[0] - p[0] || 1); });
      return filled.map((_, i) => { const k = Math.min(4, i, filled.length - 1 - i), l = filled.slice(i - k, i + k + 1); return l.reduce((a, v) => a + v, 0) / l.length; });
    };
    // Where trees hang over a bridge the laser saw those. So besides what it saw the bridge may lie no higher than a street climbs from the ground at its ends: `lay` takes what fits.
    const bare = raw.map((q) => [...q]); for (const [end, out, there] of [[d.a, -1, d.free[0]], [L - d.b, 1, d.free[1]]]) { const y = there ? median(raw.filter(([s]) => (s - end) * out > 0 && (s - end) * out < 9).map((q) => q[1])) : NaN; if (Number.isFinite(y)) for (const q of bare) if (q[0] >= d.a && q[0] <= L - d.b && q[1] > y + 1 + Math.abs(q[0] - end) * 0.1) q[1] = NaN; }
    d.y = eased(raw); if (!d.y) { console.log('no heights', d.name, d.ids[0]); continue; }
    d.under = bare.some((q, i) => Number.isFinite(raw[i][1]) && !Number.isFinite(q[1])) ? eased(bare) : undefined;
    out.push({ ids: d.ids, y: d.y.map(r2), ...(d.under && { under: d.under.map(r2) }) });
  }
  const spots = new Map(), roofs = new Map(); for (const d of decks) if (d.y) for (let i = Math.floor((d.box[0] - FAR) / G); i <= (d.box[2] + FAR) / G; i++) for (let j = Math.floor((d.box[1] - FAR) / G); j <= (d.box[3] + FAR) / G; j++) { const q = d.rod.find(i * G, j * G); { const [full, none] = REACHES[d.plain ? 'plain' : 'lines']; if (q.d < none) { const k = `${i},${j}`; spots.set(k, Math.max(spots.get(k) ?? 0, Math.min(1, (none - q.d) / (none - full)))); } } }
  const low = [...ways, ...paths].filter((w) => !w.bridge && w.t.highway && decks.some((d) => touch(w.box, boxOf(d.p, FAR)))); for (const w of low) { w.rod = rod(w.p); w.shut = [deep.has(w.nodes[0]), deep.has(w.nodes.at(-1))]; w.under = [];
    // Where it goes under a bridge: there the ground is as low as it is, whatever else runs beside it.
    if (motor(w.t)) for (const d of decks) if (d.y && touch(w.box, d.box)) for (let u = 0; u < w.rod.length; u += 2) { const [x, z, dx, dz] = w.rod.spot(u), q = d.rod.find(x, z); if (q.d > d.half(q.s) || q.s < Math.max(12, d.a + 2) || q.s > d.rod.length - Math.max(12, d.b + 2)) continue; const [, , ex, ez] = d.rod.spot(q.s); if (Math.abs(dx * ex + dz * ez) < 0.7) w.under.push(u); }
    // The survey of the bare ground is not to be trusted right under a bridge: there it is no higher than straight on from one side to the other.
    w.runs = []; for (const u of w.under.sort((a, b) => a - b)) { const l = w.runs.at(-1); if (l && u - l[1] < 25) l[1] = u; else w.runs.push([u, u]); }
    for (const q of w.runs) { const at = async (s) => { if (s < 0 || s > w.rod.length) return NaN; const v = []; for (const a of [-1.5, 0, 1.5]) { const [x, z, dx, dz] = w.rod.spot(s); v.push(await laser.ground(x - dz * a, z + dx * a)); } return median(v); };
      // From before it leaps up to the bridge: some way out from under it, where the survey has the bridge itself or its banks.
      const foot = async (from, way) => { let last = await at(from), end = from + way * 7; for (let t = 2; t <= 30; t += 2) { const y = await at(from + way * t); if (last - y > 0.24) end = Math.abs(end - from) > t + 1 ? end : from + way * (t + 1); last = y; } return end; }, [a, b] = [await foot(q[0], -1), await foot(q[1], 1)], [h, k] = [await at(a), await at(b)]; q.push(a, Number.isFinite(h) ? h : k, b, Number.isFinite(k) ? k : h); }
  }
  /** Whether a street that goes under a bridge does so close by. */
  const crossed = (x, z) => low.some((r) => r.under.length && touch(r.box, [x - 14, z - 14, x + 14, z + 14]) && ((q) => q.d < r.w / 2 + 9 && r.under.some((u) => Math.abs(u - q.s) < 14))(r.rod.find(x, z)));
  /** Whether the ground by a bridge's end is that bridge's alone: no other bridge close by, and no street that comes to it from the side. */
  const firm = (d, x, z, q, best) => q.d < d.wide(q.s) / 2 + 6 && (!(best?.o < 1) || best.r === d.from || best.r === d.to) && !decks.some((o) => o !== d && o.y && touch(o.box, [x - 34, z - 34, x + 34, z + 34]) && ((f) => f.d < o.wide(f.s) / 2 + 20)(o.rod.find(x, z)));
  // Less and less of the survey towards the tracks and the places made by hand, where the ground stays as it was: by a track not a point is touched.
  for (const [k, near] of spots) {
    const [i, j] = k.split(',').map(Number), x = i * G, z = j * G, w = placeAt(x, z) ? 0 : near * loose(x, z) * away(x, z); if (w < 0.02) continue;
    let roof = Infinity, over, y = median((await Promise.all([[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]].map(([a, b]) => laser.ground(x + a, z + b))))), best;
    // Level across a street or a path, so that it neither tilts nor climbs the sides of its cutting. Not on past the end of one that goes into a tunnel there: that ground is over it.
    for (const r of low) if (touch(r.box, [x - 12, z - 12, x + 12, z + 12])) { const q = r.rod.find(x, z), o = q.d - r.w / 2 - (q.d - r.w / 2 < 8 && r.under.some((u) => Math.abs(u - q.s) < 10) ? 20 : 0); if (o < 8 && (!best || o < best.o) && !((r.shut[0] && q.s < 0.1 && q.d > 0.1) || (r.shut[1] && q.s > r.rod.length - 0.1 && q.d > 0.1))) best = { o, r, s: q.s }; }
    if (best) { const v = []; for (const a of [-3, 0, 3]) { const [u, t] = best.r.rod.spot(Math.max(0, Math.min(best.r.rod.length, best.s + a))); v.push(await laser.ground(u, t)); } const run = best.r.runs.find((q) => best.s > q[2] && best.s < q[4]), m = Math.min(median(v), Number.isFinite(run?.[3]) ? run[3] + ((run[5] - run[3]) * (best.s - run[2])) / (run[4] - run[2]) : Infinity); if (Number.isFinite(m)) y = best.o > 2 ? Math.max(y - BANK, Math.min(y + BANK, m)) : m; }
    // Under a bridge the ground stays under it, by its ends too, and before and after it lies level across at the height of the road.
    for (const d of decks) if (d.y && touch(d.box, [x - 34, z - 34, x + 34, z + 34])) {
      const q = d.rod.find(x, z), at = Math.min(d.y.length - 1, Math.round(q.s / STEP)), h = Math.min(d.y[at], d.under?.[at] ?? Infinity), past = Math.max(d.a - q.s, q.s - (d.rod.length - d.b)); if (q.d > d.wide(q.s) / 2 + 14) continue; // every point of the grid that has a hand in the ground under it
      if (past > -3 && past <= 4 && firm(d, x, z, q, best) && !crossed(x, z)) y = h - 0.35; // what its end stands on: the survey may have the hole under it there
      else if (past <= 4) y = Math.min(y, h - 0.35); else if (!(best?.o < -8) && !decks.some((o) => o !== d && o.y && o.layer >= d.layer && ((f) => f.d < o.wide(f.s) / 2 + 6)(o.rod.find(x, z)))) y = h - 0.02;
      if (past <= 4 && q.d < d.half(q.s) + 3 && h - 0.35 < roof) { roof = h - 0.35; over = d; }
    }
    if (over) roofs.set(k, { roof, over });
    if (Number.isFinite(y)) land[k] = [Math.round(y * 100), Math.round(w * 100)];
  }
  // Over a tunnel of the metro the ground covers its lid, as it did before: where it no longer would, the points round it come up again, those under a bridge last and not into it.
  const was = (i, j) => { const n = SIZE / G, a = Math.floor(i / n), b = Math.floor(j / n), h = chunks.get(`${a}_${b}`)?.terrain.h[(j - b * n) * (n + 1) + i - a * n]; return h === undefined ? NaN : h / 100; };
  const now = (i, j) => { const h = was(i, j), l = land[`${i},${j}`]; return l && h >= 0 ? h + ((Math.max(20, l[0]) / 100 - h) * l[1]) / 100 : h; }; let thin = 0;
  for (let round = 0; round < 12; round++) for (const [x, z, rails] of tubes) {
    const i = Math.floor(x / G), j = Math.floor(z / G), l = corners(x / G - i, z / G - j).map(([a, b, w]) => ({ i: i + a, j: j + b, k: `${i + a},${j + b}`, w })); if (!l.some((q) => land[q.k])) continue;
    const need = Math.min(l.reduce((a, q) => a + was(q.i, q.j) * q.w, 0), rails + LID), roof = (k) => { const r = roofs.get(k); return r && !r.over.sunk ? r : undefined; }; let short = need - l.reduce((a, q) => a + now(q.i, q.j) * q.w, 0); if (!(short > 0.005)) continue;
    for (const q of l.filter((q) => land[q.k]?.[1] && q.w > 0.05).sort((a, b) => !!roof(a.k) - !!roof(b.k) || b.w - a.w)) {
      const h = now(q.i, q.j), up = Math.min(short / q.w, Math.min(was(q.i, q.j), roof(q.k)?.roof ?? Infinity) - h); if (!(up > 0)) continue;
      const e = was(q.i, q.j), full = land[q.k][1] / 100; land[q.k][0] = Math.ceil((e + (h + up - e) / full) * 100); short -= up * q.w; if (short < 0.005) break;
    }
    // A bridge that leaves no room for that is not laid: the tunnel lies higher in the game than it really does.
    if (round === 5 && short > 0.05) for (const q of l) { const d = roof(q.k)?.over; if (d) { d.sunk = true; out.find((o) => o.ids === d.ids).tunnel = Math.ceil(short * 10) / 10; } }
    if (round === 11 && short > 0.02 && ++thin < 9) console.log(`the metro's tunnel at ${x.toFixed()},${z.toFixed()} lacks ${short.toFixed(2)} m of cover`);
  }
  writeFileSync(FILE, JSON.stringify({ land, decks: out, left: [] })); console.log(`${out.length} bridges, ${Object.keys(land).length} points of the ground, ${(laser.bytes / 1e6).toFixed(1)} MB fetched`);
}

/** Puts the ground round the bridges into the chunks. */
export function bridgeland(chunks, size) {
  const { land } = read(FILE, { land: {} }), n = size / G; let count = 0;
  for (const [k, [y, w]] of Object.entries(land)) {
    const [i, j] = k.split(',').map(Number);
    for (const a of i % n ? [Math.floor(i / n)] : [i / n - 1, i / n]) for (const b of j % n ? [Math.floor(j / n)] : [j / n - 1, j / n]) { const h = chunks.get(`${a}_${b}`)?.terrain.h, q = (j - b * n) * (n + 1) + i - a * n; if (h && h[q] >= 0) { h[q] = Math.floor(h[q] + ((Math.max(20, y) - h[q]) * w) / 100); count++; } } // the sea stays as it is, and a river's bed does not become one
  }
  return count;
}
/**
 * Bridges whose ends are set by hand, by the numbers of their streets: how many metres before and after them the deck begins and ends. Østensjøveien
 * at Bryn begins beside the cutting of Brynsengfaret and ends beside the metro's bank, and the ground tilts too much at both for the rules here.
 */
const SET = { 24378222: [3.5, 12.5] };
/** The streets of bridges that could not be laid well, which are left out. */
export const unlaid = () => new Set(read(FILE, { left: [] }).left);

/** Height at a distance along a street, in metres, from its row of distances (decimetres) and heights (centimetres). */
const along = (h, s) => { let i = 2; while (i < h.length - 2 && h[i] < s * 10) i += 2; const t = Math.max(0, Math.min(1, (s * 10 - h[i - 2]) / (h[i] - h[i - 2] || 1))); return (h[i - 1] + (h[i + 1] - h[i - 1]) * t) / 100; };

/** What is wrong with a deck where it lies in the game: ends that do not meet the ground, and ground that comes up through it. In words, with how many metres it is. */
function faults(d, now, ground, out, meets) {
  const l = [], say = (text, by, k, much = 1) => l.push([`${text} ${by.toFixed(2)} m`, Math.abs(by) * much, k]);
  for (const [k, free] of [[0, d.plan.span[0] > 0], [1, d.plan.span[1] < d.length - 1]]) if (free) { const q = d.at(k ? d.length : 0), way = k ? PAST : -PAST; for (const side of [0, -q.l, q.r]) { const [x, , z] = out(q, side), off = q.y - now(x + q.dx * way, z + q.dz * way);
    // Its sides may stand on the bare land instead: there is a wall of its own where a street beside it lies lower.
    if (Math.min(...[off, side ? q.y - ground(x, z) : off].map((v) => (Number.isFinite(v) ? Math.abs(v) : 0))) > (side ? 0.61 : 0.09)) say(`end ${k}, ${side} m aside, over the ground by`, off, k); } }
  // Where a street that joins it out there leaves it, or turns away from it, as the game tells which streets are on a bridge (streetHeight in decks.ts).
  for (const { away } of meets) for (const l of away) { let last; for (let s = 0; s < Math.min(18, l.length); s += 0.5) { const [x, z, dx, dz] = l.spot(s), f = d.find(x, z); if (f && Math.abs(f.dx * dx + f.dz * dz) > 0.85) { last = f; continue; } if (!last) continue; if (Math.abs(last.y - now(x, z)) > 0.35) say('a street that joins it lies off it by', last.y - now(x, z), last.s < d.length / 2 ? 0 : 1, 0.1); break; } }
  let up = 0, at; for (let s = 1.5; s < d.length - 1.5; s++) { const q = d.at(s); for (const f of [-0.95, -0.5, 0, 0.5, 0.95]) { const [x, , z] = out(q, f < 0 ? f * q.l : f * q.r), over = now(x, z) - q.y - (Math.min(s, d.length - s) < 4 ? 0.13 : 0.02); if (over > up) { up = over; at = s; } } } if (up) say(`ground on it at ${at} m,`, up, at < d.plan.span[0] ? 0 : at > d.plan.span[1] ? 1 : undefined);
  return l;
}

/** The plan as the game reads it. */
const written = (plans) => `import type { DeckPlan } from '../../decks';

/**
 * Bridges of the streets, but those made by hand. Written by tools/bridges.mjs, which says how: do not edit. The lines are OpenStreetMap's, the
 * heights from Kartverket's laser survey; how thick they are and what their railings look like are guesses.
 */
const plain = (name: string, half: number | readonly (readonly [number, number, number])[], span: readonly [number, number], big: 0 | 1, line: DeckPlan['line']): DeckPlan => ({
  name, line, half: typeof half === 'number' ? [half, half] : half, span, solid: [[0, span[0]], [span[1], 1e4]], thick: ${THICK}, beam: 0.3, rails: big ? ['guard', 'guard'] : ['bars', 'bars'], knot: true, walk: true,
});
export const TOWN: readonly DeckPlan[] = [
${plans.map((q) => `  plain(${JSON.stringify(q.name).replace(/^"|"$/g, "'")}, ${JSON.stringify(q.half).replaceAll(',', ', ')}, [${q.a}, ${q.b}], ${q.big ? 1 : 0}, ${JSON.stringify(q.line).replaceAll(',', ', ').replaceAll('], [', '], [')}),`).join('\n')}
];
`;

async function lay([map, file = PLAN, dry]) {
  const { decks, ways, chunks, railsBy, surface } = await streets(map); if (dry) bridgeland(chunks, SIZE); // a map built without them, to try things out on
  const saved = read(FILE), known = new Map(saved.decks.map((d) => [d.ids.join(), d])), laid = [], left = [], notes = [], needless = [];
  // The ground as the game draws it from these chunks, which it changes a little as it loads them; and the finer land of the places that have their own.
  const net = read(`${map}/network.json`), plainly = await game(async ({ Terrain }) => {
    const real = globalThis.fetch, terrain = new Terrain(net, ''); globalThis.fetch = async (url) => ({ ok: true, json: async () => chunks.get(/([-\d]+_[-\d]+)\.json$/.exec(url)[1]) });
    try { for (const k of net.chunks) await terrain.load(k); } finally { globalThis.fetch = real; } return (x, z) => terrain.drawn(x, z) ?? NaN;
  }), ground = (x, z) => surface(x, z, plainly(x, z));
  // Streets with heights of their own (`h` in the chunks) keep them right up to a bridge that is not theirs, whatever the ground does; the bridge's own street comes down to the ground before it, if no other is near (src/world/street/bed.ts).
  const own = []; for (const c of chunks.values()) for (const r of c.roads) if (r.h) for (let q = 2, s = 0; q < r.p.length; q += 2) { const [x, z, u, v] = r.p.slice(q - 2, q + 2), l = Math.hypot(u - x, v - z); if (l) own.push({ x, z, dx: u - x, dz: v - z, l, s, r }); s += l; }
  /** The height a street has in the game where it runs along (dx, dz) through a place: its own, or the ground's. */
  const lies = (x, z, dx, dz) => { let near = 3, y; for (const e of own) { if (Math.abs(e.x - x) > e.l + 5 || Math.abs(e.z - z) > e.l + 5 || Math.abs(dx * e.dx + dz * e.dz) / e.l < 0.9) continue; const t = Math.max(0, Math.min(1, ((x - e.x) * e.dx + (z - e.z) * e.dz) / (e.l * e.l))), away = Math.hypot(x - e.x - e.dx * t, z - e.z - e.dz * t); if (away < near) { near = away; y = along(e.r.h, e.s + e.l * t); } } return y ?? ground(x, z); };
  /** How high the ground at a bridge's end lies in the game, and how far that may be off: where a side street reaches it the streets' own heights count, the bridge's own street's first (src/world/street/bed.ts). */
  const beside = (d, s) => {
    const [x, z, dx, dz] = d.rod.spot(s), g = ground(x, z), by = []; let side = 0; for (const e of own) {
      if (Math.abs(e.x - x) > e.l + 20 || Math.abs(e.z - z) > e.l + 20) continue;
      const t = Math.max(0, Math.min(1, ((x - e.x) * e.dx + (z - e.z) * e.dz) / (e.l * e.l))), past = Math.hypot(x - e.x - e.dx * t, z - e.z - e.dz * t) - e.r.w / 2 - 3; if (past > 6) continue; const q = d.rod.find(e.x + e.dx * t, e.z + e.dz * t); if (q.d < 3 && (s < d.rod.length / 2 ? q.s > s + 1 : q.s < s - 1)) continue; // what lies on the bridge; its shoulder of 3 m lies as high as it, and its bank goes 6 m farther
      const here = Math.min(1, 1 - past / 6); if (Math.abs(dx * e.dx + dz * e.dz) / e.l < 0.85) side = Math.max(side, here); by.push([along(e.r.h, e.s + e.l * t), here, `${e.r.id ?? e.r.n ?? ''} ${(dx * e.dx + dz * e.dz) / e.l > 0 ? '' : '-'}${Math.abs((dx * e.dx + dz * e.dz) / e.l).toFixed(2)}`]);
    }
    const y = side ? g + (lies(x, z, dx, dz) - g) * side : g; return { y, by, side, off: side * by.reduce((a, [h, here]) => Math.max(a, Math.abs(h - y) * here), 0) };
  };
  for (const d of decks) {
    const m = known.get(d.ids.join()); if (!m) { if (d.plain) left.push(...d.ids); notes.push(`${d.name} ${d.ids[0]}: not measured`); continue; }
    if (m.tunnel) { if (d.plain) left.push(...d.ids); notes.push(`${d.name} ${d.ids.join('+')} at ${d.rod.spot(d.a).slice(0, 2).map((v) => v.toFixed()).join()}: the metro's tunnel under it lacks ${m.tunnel} m of cover with it`); continue; }
    const F = d.rod.length, set = SET[d.ids.join('+')]; let seen = m.y; const want = (s) => { const k = Math.max(0, Math.min(seen.length - 1.001, s / STEP)), i = Math.floor(k); return seen[i] + (seen[i + 1] - seen[i]) * (k - i); };
    const over = (s, f, on) => { const [x, z, dx, dz] = d.rod.spot(s), half = d.half(s); return [-1, -0.5, 0, 0.5, 1].map((q) => on(x - dz * half * q, z + dx * half * q)).reduce(f); };
    // The streets that cross it, where and how high; and the track by it.
    d.over = []; for (const w of ways) if (!w.bridge && w.t.highway && touch(w.box, d.box)) { const l = rod(w.p); for (let u = 0; u < l.length; u += 1.5) { const [x, z, dx, dz] = l.spot(u), q = d.rod.find(x, z); if (q.d > d.half(q.s)) continue; const [, , ex, ez] = d.rod.spot(q.s); if (Math.abs(dx * ex + dz * ez) < 0.7) d.over.push({ s: q.s, w, y: lies(x, z, dx, dz) }); } }
    d.rails = railsBy(boxOf(d.line, 0), 12); const lands = new Map(), reached = (s) => { const k = Math.round(s * 100); if (!lands.has(k)) lands.set(k, beside(d, s)); return lands.get(k); };
    /** The deck from one place along to another, and all that is wrong with it; on the ground as the game has it with the deck there, if that is known (`now`). */
    const tried = (A, B, now) => {
      const lie = now ?? ground, end = (s) => { if (!now) return reached(s); const [x, z, dx, dz] = d.rod.spot(s), way = s === A ? -PAST : PAST; return { y: now(x + dx * way, z + dz * way), side: 0, off: 0 }; }, max = (s) => over(s, (a, b) => Math.max(a, b), lie), min = (s) => over(s, (a, b) => Math.min(a, b), lie);
      const L = B - A, why = [], n = Math.max(2, Math.ceil(L / 4)), ys = []; for (let i = 0; i <= n; i++) { const s = A + (L * i) / n; ys.push([s, want(s)]); }
      // At a free end it meets the ground, and over its last metres comes down or up to where the laser saw it. Where another bridge goes on it keeps to the laser's heights, as that one does.
      const { fixed } = d, run = [d.a - A, B - F + d.b], free = d.free.map((f, k) => f || run[k] > 1); // where another bridge begins at its end but a street goes on along the ground too, it comes down past that
      for (const k of [0, 1]) if (free[k] || fixed[k] !== undefined) for (const q of ys) { const at = k ? B : A, away = Math.abs(q[0] - at), gap = (fixed[k] ?? end(at).y + 0.03) - want(at), blend = d.free[k] || fixed[k] !== undefined ? Math.min(L, Math.max(16, Math.min(L * 0.45, Math.abs(gap) * 18))) : run[k]; if (away < blend) { const t = 1 - away / blend; q[1] += gap * t * t * (3 - 2 * t); } }
      // By the lines the street before and after it has a height of its own, which it keeps to there, unless that falls into the hole under the bridge; at its very end it meets the ground.
      if (!d.plain) for (const q of ys) if (q[0] < d.a - 1 || q[0] > F - d.b + 1) { const h = lies(...d.rod.spot(q[0])), off = 0.15 + 0.05 * Math.max(0, 7 - Math.min(q[0] - A, B - q[0])); if (Math.abs(h - q[1]) < 0.5) q[1] = Math.max(h - off, Math.min(h + off, q[1])); }
      for (const q of ys) if ((!free[0] || q[0] > A + 1) && (!free[1] || q[0] < B - 1)) q[1] = Math.max(q[1], ...[-2, -1, 0, 1, 2].map((o) => max(Math.max(A, Math.min(B, q[0] + o))) + 0.09));
      let bad = 0, lean = 0;
      for (const [k, at] of [[0, A], [1, B]]) if (free[k]) { const g = ground(...d.rod.spot(at)), was = (f) => over(at, f, ground), t = Math.max(was((a, b) => Math.max(a, b)) - g, g - was((a, b) => Math.min(a, b))) * (1 - reached(at).side), o = end(at).off; // the streets lay the ground level where a side street reaches it
        lean = Math.max(lean, t); if (!(t < 0.58)) { why.push(`its end tilts ${t.toFixed(2)} m`); bad += t; } if (o > 0.46) { why.push(`side streets move its end ${o.toFixed(2)} m`); bad += o; } }
      // Where the ground still comes through between two of its points it is raised a little.
      const y = (s) => { let i = 1; while (i < ys.length - 1 && ys[i][0] < s) i++; return ys[i - 1][1] + ((ys[i][1] - ys[i - 1][1]) * (s - ys[i - 1][0])) / (ys[i][0] - ys[i - 1][0]); };
      let up = 0; for (let round = 0; round < 4; round++) { up = 0; for (let q = A + 1; q < B - 1; q += 0.5) { const over = max(q) - y(q) - (Math.min(q - A, B - q) < 4 ? 0.11 : 0); up = Math.max(up, over); if (over > 0.03 && round < 3) for (const v of ys) if (Math.abs(v[0] - q) < L / n && v[0] > A + 1 && v[0] < B - 1) v[1] += over + 0.02; } if (up <= 0.037) break; } if (up > 0.037) { why.push(`${up.toFixed(2)} m of ground on it`); bad += up; }
      for (let i = 1; i < ys.length; i++) { const g = Math.abs(ys[i][1] - ys[i - 1][1]) / (ys[i][0] - ys[i - 1][0]); if (!(g < STEEP(d.kind))) { why.push(`climbs ${(g * 100).toFixed(0)} % at ${(ys[i][0] - A).toFixed(0)} m`); bad += g * 5; break; } }
      // Streets that join it past its ends go on from it at about their own height.
      let step = 0; for (const c of d.meets) if (c.s > A + 1 && c.s < B - 1) step = Math.max(step, Math.abs(y(c.s) - lies(c.x, c.z, c.dx, c.dz)));
      // The room it leaves over the streets that cross under it, from edge to edge: as much as a van needs, or as there really is if that is less.
      let low = Infinity, really = Infinity, what;
      for (const c of d.over) { if (c.s < d.a + 2 || c.s > F - d.b - 2 || c.s < A || c.s > B || d.joins.some((j) => j.ids.includes(c.w.id) && Math.abs(j.s - c.s) < 25)) continue; const room = y(c.s) - THICK - c.y; if (room < low) { low = room; really = want(c.s) - THICK - c.y; what = c.w; } }
      if (low < Math.min(3, Math.max(2.05, really - 0.3))) { why.push(`only ${low.toFixed(1)} m over ${what.t.name ?? what.t.ref ?? what.t.highway}`); bad += 4 - low; }
      // Trams and trains go under it, or well over it.
      let rail = Infinity, on = 0; for (const [x, z, h] of d.rails) { const q = d.rod.find(x, z); if (q.d > d.half(q.s) + 1.5 || q.s < A || q.s > B) continue; const room = y(q.s) - THICK - h; if (room > -THICK - 4) { rail = Math.min(rail, room); on++; } }
      if (rail < 4) { why.push(`${rail.toFixed(1)} m over the track, at ${on} places`); bad += 5 - rail; }
      if (ys.some((q) => !Number.isFinite(q[1]))) { why.push('off the map'); bad += 99; }
      if (set) { why.length = 0; bad = 0; } // it is looked at by eye
      return { A, B, ys, low, why, bad, step, off: Math.max(step / STEPS, lean / LEAN), y: seen };
    };
    const runs = (l) => { const v = RUNS.filter((q) => q <= l + 0.5).map((q) => Math.min(q, l)); return v.length ? v : [l]; };
    // As the laser saw it; or lower, where trees hang over it; or else straight from one end of the bridge to the other, where it saw a lorry, a mast or the bridge above.
    const straight = m.y.map((y, i) => { const s = i * STEP; return s < d.a || s > F - d.b ? y : want(d.a) + ((want(F - d.b) - want(d.a)) * (s - d.a)) / (F - d.b - d.a); });
    const options = (function* () { if (set) { seen = m.y; yield tried(d.a - set[0], F - d.b + set[1]); return; } for (const y of [m.y, m.under, straight]) if (y) for (const u of runs(d.a)) for (const v of runs(d.b)) { seen = y; yield tried(d.a - u, F - d.b + v); } })();
    // The first that is well in every way, or else the nearest to it; the others that would do are kept for when it does not fit in the game.
    let best; const others = []; for (const q of { [Symbol.iterator]: () => ({ next: () => options.next() }) }) { if (!q.bad) others.push(q); if (!best || q.bad < best.bad || (!q.bad && !best.bad && q.off < best.off)) best = q; if (!best.bad && best.off < 1) break; }
    others.sort((a, b) => a.off - b.off);
    const { A, B, ys, low, why } = best, L = B - A; seen = best.y;
    /** How far the street in the game lies under a height along the bridge, at most: away from the lines that is the ground. */
    const dip = (of) => ys.reduce((a, [s, h]) => (s >= d.a && s <= F - d.b ? Math.max(a, of(s, h) - lies(...d.rod.spot(s))) : a), -9), called = `${d.name || d.kind} ${d.ids.join('+')}`, at = `${d.p[0].map(Math.round)}`;
    // In a place with land of its own that land may carry the street as high as it should be already, over a cutting with a lid or a deck made with it.
    if (d.placed && dip((_, h) => h) < 1.2) { needless.push(`${called} at ${at}: the street is as high there already (${dip((_, h) => h).toFixed(1)} m)`); continue; }
    // By the lines a street over a pipe or a brook lies well on the ground as it is, if it is not a piece of a longer bridge; and in the town away from them one that cannot be laid.
    if ((why.length ? true : !d.plain && d.free.every((q) => q)) && low === Infinity && !d.rails.some(([x, z]) => d.rod.find(x, z).d < d.w / 2)) { let deep = -9; for (const [s, h] of ys) if (s >= d.a && s <= F - d.b) deep = Math.max(deep, (why.length ? want(s) : h) - over(s, (a, b) => Math.min(a, b), ground)); if (deep < 1.6) { needless.push(`${called} at ${at}: ${deep.toFixed(1)} m`); continue; } }
    const text = `${called}, ${L.toFixed(0)} m at ${at}`; if (why.length) { if (process.env.WHY) console.log(text, why.join(), '\n ', ys.filter((_, i) => i % 2 === 0).map(([s, h]) => { const [x, z] = d.rod.spot(s); return `${(s - A).toFixed(0)}: ${want(s).toFixed(1)}>${h.toFixed(1)}/${ground(x, z).toFixed(1)}`; }).join('  '), 'bridge', (d.a - A).toFixed(), (F - d.b - A).toFixed(), 'ends', ...[A, B].map((v) => { const e = reached(v); return `${e.y.toFixed(1)} side ${e.side.toFixed(1)} [${e.by.map((q) => `${q[0].toFixed(1)}*${q[1].toFixed(1)} ${q[2]}`).join(', ')}]`; }), 'under it', d.over.map((c) => `${(c.s - A).toFixed()}:${c.y.toFixed(1)} ${c.w.t.name ?? c.w.t.highway} ${c.w.id}`).join('; ')); left.push(...d.ids); notes.push(`${text}: ${why.join(', ')}${d.plain ? '' : `; by the lines, its street dips ${Math.max(0, dip(want)).toFixed(1)} m`}`); continue; }
    laid.push({ d, q: best, next: (q, at) => {
      const fits = (o) => !o.bad && o.off <= Math.max(1, q.off, best.off + 0.5) && at.every((k) => Math.abs(k ? o.B - q.B : o.A - q.A) > 1);
      while (others.length) { const o = others.shift(); if (o !== best && fits(o)) return o; } for (;;) { const o = options.next(); if (o.done || fits(o.value)) return o.value; }
    }, again: (q, now) => { seen = q.y; return tried(q.A, q.B, now); }, plan: ({ A, B, ys, low }) => {
      const L = B - A, half = []; for (let i = 0, n = Math.ceil(L / 4); i <= n; i++) half.push([r1((L * i) / n), r1(d.half(A + (L * i) / n)), r1(d.half(A + (L * i) / n))]);
      return { name: `${d.name || d.kind.replace('_', ' ')} at ${d.p[0].map(Math.round).join(', ')}`, line: ys.map(([s, h]) => { const [x, z] = d.rod.spot(s); return [r1(x), r1(z), r2(h)]; }), half: half.every((q) => q[1] === half[0][1]) ? half[0][1] : half.filter((q, i) => !i || i === half.length - 1 || q[1] !== half[i - 1][1] || q[1] !== half[i + 1][1]), a: r1(d.a - A), b: r1(F - d.b - A), big: /trunk|motorway|primary/.test(d.kind), high: r1(low) };
    } });
  }
  // Then in the game itself, where the streets beside a bridge bring banks and shoulders of their own: what does not fit there is fitted to the ground as it is with the bridge in place, or ends elsewhere.
  const off = [];
  for (let turn = 0; turn <= TURNS; turn++) {
    const wrong = await game(({ DECKS, TOWN, land, pave, out }) => {
      pave(net, (k) => chunks.get(k)?.roads); const now = (x, z) => land(x, z, plainly(x, z)), decks = new Map(DECKS.map((d) => [d.plan, d])); let wrong = 0;
      laid.forEach((e, i) => {
        const f = faults(decks.get(TOWN[i]), now, ground, out, e.d.meets), score = f.reduce((a, q) => a + q[1] + 0.02, 0); if (!e.best || score < e.best.score) e.best = { q: e.q, score, f }; if (turn === TURNS && f.length) off.push(`${TOWN[i].name}: ${f[0][0]}${f.length > 1 ? `, and ${f.length - 1} more` : ''}`); if (!f.length) return; wrong++; if (process.env.WHY && turn < 6) console.log(`  ${TOWN[i].name} ${(e.d.a - e.q.A).toFixed()}/${(e.q.B - e.d.rod.length + e.d.b).toFixed()} fit ${e.fits ?? 0}: ${f.slice(0, 3).map((q) => q[0]).join('; ')}`);
        if (turn >= TURNS - 1) { e.q = e.best.q; return; }
        if ((e.fits ?? 0) < 2) { e.fits = (e.fits ?? 0) + 1; const q = e.again(e.q, now); if (!q.bad) { e.q = q; return; } if (process.env.WHY && turn < 6) console.log('    fitted to that:', q.why.join(', ')); }
        const q = e.next(e.q, [...new Set(f.map((v) => v[2]).filter((k) => k !== undefined))]); if (q) { e.q = q; e.fits = 0; } else e.q = e.best.q;
      });
      return wrong;
    }, written(laid.map((e) => e.plan(e.q))));
    if (process.env.WHY) console.log(`in the game, turn ${turn}: ${wrong} do not fit`); if (!wrong) break;
  }
  const plans = laid.map((e) => e.plan(e.q)); laid.forEach((e, i) => { if (e.q.step > STEPS) off.push(`${plans[i].name}: a street that joins it past its end lies ${e.q.step.toFixed(1)} m off it`); });
  if (process.env.WHY) console.log('little room under:\n' + plans.filter((q) => q.high < 3.5).map((q) => `${q.name}: ${q.high}`).join('\n'));
  mkdirSync(file.slice(0, file.lastIndexOf('/')), { recursive: true }); writeFileSync(file, written(plans)); writeFileSync(FILE, JSON.stringify({ ...saved, left }));
  console.log(`${plans.length} bridges laid, ${(plans.reduce((a, q) => a + q.b - q.a, 0) / 1000).toFixed(2)} km; left out:\n${notes.join('\n') || 'none'}\n\nleft on the ground, as there is next to nothing under them: ${needless.length}\n${needless.join('\n')}${off.length ? `\n\nlaid, but not quite right in the game: ${off.length}\n${off.join('\n')}` : ''}`);
}
if (process.argv[1]?.endsWith('bridges.mjs')) { const [, , what, ...rest] = process.argv; if (what === 'measure') void measure(rest); else if (what === 'decks') void lay(rest); } // not awaited: city.mjs, which reads this file too, could never be loaded
