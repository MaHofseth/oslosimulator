// The trams on Kolsåsbanen from Øraker by Jar to Bekkestua, where line 13 ran from 2007 to 2009 and from 2014 to 2024: the trams' own
// tracks beside the metro's (JAR in railway.mjs), their heights, line 13 along them, and its timetable.
// Heights: Kartverket, hoydedata.no (CC BY 4.0), every metre along the trams' own tracks, once, into data/raw/bekkestua-dtm1.json. Fetch
// from the root: node tools/bekkestua.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ahead } from './track.mjs';
import { SIDINGS, TRAMLINE } from './railway.mjs';

const RAW = 'data/raw/bekkestua-dtm1.json';

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { loadOsm, geometry } = await import('./osm.mjs'), { dense, measure } = await import('./heights1m.mjs');
  const osm = await loadOsm(), geo = geometry(osm.index), lines = SIDINGS.map((id) => dense(geo.line(osm.index.get(`way/${id}`)), 1).map(([x, z]) => [x, z]));
  const got = await measure('dtm1', lines.flat()), r2 = (v) => Math.round(v * 100) / 100;
  let at = 0;
  writeFileSync(RAW, JSON.stringify({
    source: 'Kartverket hoydedata.no dtm1 (CC BY 4.0), December 2026',
    ways: Object.fromEntries(SIDINGS.map((id, i) => [id, lines[i].map(([x, z]) => [r2(x), r2(z), r2(got[at++])])])),
  }));
  console.log(`${got.length} points on ${SIDINGS.length} ways, written to ${RAW}`);
}

/** The rails' heights on the trams' own tracks at Jar and Bekkestua, for the solver of tools/track.mjs: Kartverket's floor, a running mean over 7 m. */
export function bekkestuaRails(file = RAW) {
  if (!existsSync(file)) throw new Error(`${file} is missing, the heights of the trams' tracks at Jar and Bekkestua: run node tools/bekkestua.mjs`);
  return Object.values(JSON.parse(readFileSync(file, 'utf8')).ways).flatMap((l) => l.map(([x, z], k) => {
    const near = l.slice(Math.max(0, k - 3), k + 4);
    return [x, z, near.reduce((a, p) => a + p[2], 0) / near.length, true];
  }));
}

/** Where the trams' own track is HIGH over the metro's within NEAR metres, it lies on a bank (src/world/metro/bank.ts) and the land follows the metro's. The bank goes on over the points until it is no more than OVER. */
const HIGH = 0.3, OVER = 0.05, NEAR = 14;
/** Marks where: `bank` on the edges, pairs of first and last sample. Returns a note. */
export function banks(edges) {
  const metro = edges.flatMap((e) => (e.third && !e.tunnel && !e.bridge ? e.xz.map(([x, z], k) => ({ x, z, y: e.y[k] })) : [])), up = new Map(); let m = 0, most = 0;
  edges.forEach((e, i) => {
    if (!e.metro || e.third || e.tunnel || e.bridge) return;
    up.set(i, e.xz.map(([x, z], k) => { let d = NEAR, y; for (const q of metro) { const r = Math.hypot(q.x - x, q.z - z); if (r < d) { d = r; y = q.y; } } return y === undefined ? 0 : e.y[k] - y; }));
  });
  const open = [...up].filter(([, l]) => Math.max(...l) > HIGH).map(([i]) => i), seen = new Set(open);
  for (let i = open.shift(); i !== undefined; i = open.shift()) {
    const e = edges[i], l = up.get(i), ranges = [];
    l.forEach((u, k) => { if (u > OVER) { if (ranges.length && ranges.at(-1) === k - 1) ranges[ranges.length - 1] = k; else ranges.push(k, k); } });
    for (let r = ranges.length - 2; r >= 0; r -= 2) if (ranges[r] === ranges[r + 1]) ranges.splice(r, 2);
    if (!ranges.length) continue;
    e.bank = ranges; m += ranges.reduce((a, v, k) => a + (k % 2 ? v : -v), 0) * (e.length / (l.length - 1)); most = Math.max(most, ...l);
    for (const [end, k] of [['a', 0], ['b', l.length - 1]]) if (l[k] > OVER) for (const n of e.next[end]) if (up.has(n.edge) && !seen.has(n.edge)) { seen.add(n.edge); open.push(n.edge); }
  }
  return `the trams' own track on a bank along ${m.toFixed(0)} m, at most ${most.toFixed(2)} m over the metro's`;
}

/** The cheapest way on from a link to any of the goals, along the running direction and over no crossover it can do without. */
function wayTo(edges, start, done) {
  const cost = (l) => { const e = edges[l.edge]; return e.length + (e.segs.some((s) => /^(crossover|siding)$/.test(s.way.tags.service)) ? 5000 : 0) + (e.segs.some((s) => ({ forward: s.d, backward: -s.d })[s.way.tags['railway:preferred_direction']] === -l.dir) ? 20000 : 0); };
  const open = [{ l: start, c: 0, by: undefined }], seen = new Set();
  while (open.length) {
    open.sort((a, b) => a.c - b.c);
    const at = open.shift(), k = `${at.l.edge}/${at.l.dir}`;
    if (seen.has(k)) continue;
    seen.add(k);
    if (at.by && done(at.l)) { const out = []; for (let p = at; p.by; p = p.by) out.unshift(p.l); return out; }
    if (at.c > 40000) break;
    for (const n of ahead(edges, at.l)) open.push({ l: { edge: n.edge, dir: n.dir }, c: at.c + cost(n), by: at });
  }
  return undefined;
}

/**
 * Line 13 on from Øraker by its own stops at Jar to Bekkestua, and back (TRAMLINE in railway.mjs), once the trams' and the metro's tracks are
 * one network: `paths` are the routes' paths through the graph, changed in place. The edges it now runs along get its number.
 */
export function onToBekkestua(edges, routes, paths) {
  const on = (node) => { const i = edges.findIndex((e) => e.ids.includes(node)); if (i < 0) throw new Error(`stop ${node} of line 13 is not on any track`); return i; };
  const at = (l) => edges[l.edge].ids, notes = [];
  for (const [route, stops] of [[TRAMLINE.out, TRAMLINE.stops.out], [TRAMLINE.home, TRAMLINE.stops.home]]) {
    const k = routes.findIndex((r) => r.id === route), path = paths[k], own = stops.map(([n]) => n), more = [];
    const go = (from, done) => { const l = wayTo(edges, from, done); if (!l) throw new Error('no way on for line 13 towards Bekkestua'); return l; };
    if (route === TRAMLINE.out) {
      // The route runs on past Øraker onto the track to turn on there: back to where the way to Jar parts from it.
      for (let n = 0; n < 4 && !wayTo(edges, path.at(-1), (l) => at(l).includes(own[0])); n++) path.pop();
      for (const n of own) more.push(...go(more.at(-1) ?? path.at(-1), (l) => at(l).includes(n)));
    }
    else {
      // Out of the buffers: the way that has the track's end behind it.
      const edge = on(own[0]), start = { edge, dir: edges[edge].next.a.length ? -1 : 1 };
      more.push(start);
      for (const n of own.slice(1)) more.push(...go(more.at(-1), (l) => at(l).includes(n)));
      more.push(...go(more.at(-1), (l) => l.edge === path[0].edge && l.dir === path[0].dir).slice(0, -1));
    }
    if (route === TRAMLINE.out) path.push(...more); else path.unshift(...more);
    for (const { edge } of more) if (!edges[edge].lines.includes('13')) edges[edge].lines = [...edges[edge].lines, '13'].sort();
    notes.push(`line 13 ${route === TRAMLINE.out ? 'on to' : 'from'} Bekkestua: ${more.length} edges, ${more.reduce((s, l) => s + edges[l.edge].length, 0).toFixed(0)} m`);
  }
  return notes;
}

/** Minutes from Øraker to each stop beyond it, as the trams' timetable has whole minutes: the game's own running time, about what it was (6 to 7). */
const BEYOND = { Jar: 2, Ringstabekk: 4, Bekkestua: 6 };
/**
 * Line 13's timetable, which Ruter now has end at Øraker (tools/timetable.mjs), with the stops beyond it to Bekkestua put in: every trip that
 * ends or begins at Øraker goes on, or comes from there. Changes `table` in place; one that has them already is left as it is.
 */
export function timetableBeyond(table, net) {
  const line = net.lines.find((l) => l.id === '13');
  if (!line) return 0;
  const names = line.dirs.map((d) => d.stops.map((i) => net.stops[i].name)), home = names.findIndex((n) => n[0] === 'Bekkestua'), out = 1 - home;
  if (home < 0) return 0;
  const past = names[home].indexOf('Øraker'), all = names[out].length, away = names[home].slice(0, past).map((n) => BEYOND[n]);
  let trips = 0;
  for (const day of table.days) {
    const dirs = day['13'];
    if (!dirs) continue;
    const reach = Math.max(0, ...dirs[out].runs.map((r) => r.from + r.t.length));
    if (reach === all) continue; // done before
    if (reach !== all - past) throw new Error(`line 13's timetable has ${reach} stops, its map ${all}`);
    for (const r of dirs[out].runs) if (r.from + r.t.length === reach) r.t.push(...[...away].reverse().map((m) => r.t.at(-1) + m));
    // Numbered from Øraker as the line once was, or from Bekkestua already, as tools/timetable.mjs counts along the line as it is now.
    const shift = dirs[home].runs.some((r) => r.from === 0) ? past : 0;
    const whole = new Set();
    dirs[home].runs.forEach((r, i) => { r.from += shift; if (r.from === past) { whole.add(i); r.from = 0; r.t = [...away.map((m) => away[0] - m), ...r.t.map((t) => t + away[0])]; } });
    for (const t of dirs[home].trips) if (whole.has(t[1])) { t[0] -= away[0]; trips++; }
    dirs[home].trips.sort((a, b) => a[0] - b[0]);
  }
  return trips;
}
