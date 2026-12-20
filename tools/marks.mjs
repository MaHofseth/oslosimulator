// Lines, arrows and stop lines on the streets, as far as OpenStreetMap says how many lanes there are and where they lead.
import { underground } from './osm.mjs';
import { across, beside } from './widths.mjs';

const DASH = 3, GAP = 9; // metres: lines between lanes in streets of at most 60 km/h
const ZEBRA = 1.5, LANE = 2.4; // half the width of a crossing, and the least width of a lane that gets lines
const CAR = /^(trunk|primary|secondary|tertiary|residential|unclassified|busway|living_street)(_link)?$/, BUSY = /^(trunk|primary|secondary|tertiary)/;
/** Ways where the numbers of the roads their lanes lead to (destination:ref:lanes) are painted on the street: Grefsenveien before Ring 3 at Storo, where the bridge has its own. Elsewhere they may be on signs only. */
const LETTERED = new Set([666488535, 38302336]);
/** Metres along a street for a parked car, by how it stands, and metres without any before a junction or a crossing, as the law has it. */
const CARS = { parallel: 6, diagonal: 3.4, perpendicular: 2.5 }, FREE = 5;
const r2 = (v) => Math.round(v * 100) / 100;
/** Which ways an arrow points: 1 left, 2 ahead, 4 right. */
export const code = (turn) => turn.split(';').reduce((a, t) => a | (/^(slight_|sharp_)?left$/.test(t) ? 1 : t === 'through' ? 2 : /^(slight_|sharp_)?right$/.test(t) ? 4 : 0), 0);

/** Whether lines part the lanes of a street: not where somebody says there are none, nor down the middle of a quiet one. */
const lined = (t, n) => n >= 2 && parseInt(t.lanes) >= 2 && t.lane_markings !== 'no' && (BUSY.test(t.highway) || t.lane_markings === 'yes' || n >= 3 || t.oneway === 'yes' || t.oneway === '-1');

/** Adds `marks` to the chunks. Each mark goes to the one chunk that its middle lies in. */
export function buildMarks({ osm, geo, chunks, size, ways: roadways, parked = () => false }) {
  const ways = [], at = new Map(), crossings = new Set(), cells = new Map(), count = { dashes: 0, arrows: 0, stops: 0, bikes: 0, bays: 0 };
  for (const e of osm.index.values()) {
    if (e.type !== 'way' || !e.tags || underground(e.tags)) continue;
    if (e.tags.footway === 'crossing') { for (const n of e.nodes) crossings.add(n); continue; }
    if (!CAR.test(e.tags.highway)) continue;
    const back = e.tags.oneway === '-1', nodes = (back ? [...e.nodes].reverse() : e.nodes).filter((n) => geo.pos(n)), p = nodes.map(geo.pos), s = [0];
    if (p.length < 2) continue;
    for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const r = roadways.get(e.id), w = { id: e.id, t: e.tags, nodes, p, s, half: r.w / 2, r: back ? { ...r, at: [-r.at[1], -r.at[0]] } : r, lanes: across(r) };
    ways.push(w); nodes.forEach((n, i) => { if (!at.has(n)) at.set(n, []); at.get(n).push({ w, i }); });
    for (let i = 1; i < p.length; i++) for (let a = Math.floor((Math.min(p[i][0], p[i - 1][0]) - 8) / 50); a * 50 <= Math.max(p[i][0], p[i - 1][0]) + 8; a++) for (let b = Math.floor((Math.min(p[i][1], p[i - 1][1]) - 8) / 50); b * 50 <= Math.max(p[i][1], p[i - 1][1]) + 8; b++) { const k = `${a}_${b}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push({ w, i }); }
  }
  /** Streets far from the tracks are left out of the map, and so is their paint. */
  const drawn = (c, x, z) => c.roads.some(({ t, w, p }) => { if (t === 'r') for (let i = 3; i < p.length; i += 2) { const ux = p[i - 1] - p[i - 3], uz = p[i] - p[i - 2], f = Math.max(0, Math.min(1, ((x - p[i - 3]) * ux + (z - p[i - 2]) * uz) / (ux * ux + uz * uz || 1))); if (Math.hypot(p[i - 3] + ux * f - x, p[i - 2] + uz * f - z) < w / 2) return true; } return false; });
  const put = (kind, x, z, ...v) => { const c = chunks.get(`${Math.floor(x / size)}_${Math.floor(z / size)}`); if (!c || !drawn(c, x, z)) return false; ((c.marks ??= {})[kind] ??= []).push(...v.map((o) => (typeof o === 'number' ? r2(o) : o))); return true; };
  /** A place `side` metres to the right of the middle of the roadway. */
  const point = (w, s, side = 0) => { side += beside(w.r, s, w.s.at(-1)); let i = 1; while (i < w.p.length - 1 && w.s[i] < s) i++; const l = w.s[i] - w.s[i - 1] || 1, u = (s - w.s[i - 1]) / l, dx = (w.p[i][0] - w.p[i - 1][0]) / l, dz = (w.p[i][1] - w.p[i - 1][1]) / l; return { x: w.p[i - 1][0] + dx * l * u - dz * side, z: w.p[i - 1][1] + dz * l * u + dx * side, dx, dz }; };
  const arms = (n) => (at.get(n) ?? []).reduce((a, { w, i }) => a + (i > 0) + (i < w.p.length - 1), 0);
  /** Whether a place belongs to another street more than to this one. */
  const taken = (w, x, z, own) => (cells.get(`${Math.floor(x / 50)}_${Math.floor(z / 50)}`) ?? []).some(({ w: o, i }) => {
    if (o === w || (o.nodes[0] === w.nodes.at(-1) || o.nodes.at(-1) === w.nodes[0])) return false;
    const [a, b] = [o.p[i - 1], o.p[i]], ux = b[0] - a[0], uz = b[1] - a[1], f = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1)));
    const l = Math.hypot(ux, uz) || 1, off = beside(o.r, o.s[i - 1] + f * l, o.s.at(-1)), q = [a[0] + ux * f - (uz / l) * off, a[1] + uz * f + (ux / l) * off];
    return Math.hypot(q[0] - x, q[1] - z) / o.half < own / w.half + 0.15;
  });

  /** A stop line over the lanes that run `dir` along a street, `s` metres along it. */
  const stop = (w, s, dir) => {
    const length = w.s.at(-1), one = w.r.one, done = (w.stops ??= []);
    if (s < 0.5 || s > length - 0.5 || done.some((d) => d.dir === dir && Math.abs(d.s - s) < 15)) return;
    const own = w.lanes.filter((l) => l.use !== 'park' && (one || l.dir === dir)), a = own.length ? own[0].from + 0.1 : dir > 0 ? 0.1 : -w.half + 0.4, b = own.length ? own.at(-1).to - 0.1 : dir > 0 ? w.half - 0.4 : -0.1, p = point(w, s, a), q = point(w, s, b);
    if (![p, q].some((v, k) => taken(w, v.x, v.z, Math.abs(k ? b : a))) && put('stops', (p.x + q.x) / 2, (p.z + q.z) / 2, p.x, p.z, q.x, q.z)) { count.stops++; done.push({ s, dir }); }
  };
  const lit = (n) => osm.index.get(`node/${n}`)?.tags?.highway === 'traffic_signals';
  /** Who comes to a junction with lights stops before its crossing, or before the junction if there is none. Streets are often cut in pieces there: follows them back, but not through the junction itself. */
  const comes = (w, dir) => {
    let way = w, k = dir > 0 ? w.nodes.length - 1 : 0, d = dir, far = 0, at0, side = 0;
    if (arms(way.nodes[k]) < 3 || !lit(way.nodes[k])) return;
    side = Math.max(...at.get(way.nodes[k]).filter((o) => o.w !== w).map((o) => o.w.half)) + 1.5;
    while (far < 28) {
      const j = k - d;
      if (j < 0 || j >= way.p.length) {
        const n = way.nodes[k], next = arms(n) === 2 && at.get(n).find((o) => o.w !== way && (o.i === 0 || o.i === o.w.p.length - 1)); if (!next) { if (arms(n) > 2 && lit(n)) return; break; }
        d = next.i === 0 ? -1 : 1; way = next.w; k = next.i; if (way.r.one && d < 0) return; continue;
      }
      const step = Math.abs(way.s[j] - way.s[k]);
      if (!at0 && far + step >= side) at0 = { way, s: way.s[k] - d * (side - far), d };
      far += step; k = j; if (crossings.has(way.nodes[k]) && far < 24) { at0 = { way, s: way.s[k] - d * (ZEBRA + 1.2), d, n: way.nodes[k] }; if (at0.s < 0.5 || at0.s > way.s.at(-1) - 0.5) { const o = at.get(at0.n).find((o) => o.w !== way && (o.i === 0 || o.i === o.w.p.length - 1)); if (o) { const e = o.i === 0 ? -1 : 1; at0 = { way: o.w, s: o.w.s[o.i] - e * (ZEBRA + 1.2), d: e }; } } break; }
      if (arms(way.nodes[k]) > 2) { if (lit(way.nodes[k])) return; break; }
    }
    if (at0) stop(at0.way, at0.s, at0.d);
  };

  for (const w of ways) {
    const length = w.s.at(-1), cars = w.lanes.filter((l) => l.use === 'car'), cuts = [], joins = [];
    w.nodes.forEach((n, i) => {
      if (arms(n) > 2) { const by = Math.max(...at.get(n).filter((o) => o.w !== w).map((o) => o.w.half), w.half) + 3; cuts.push([w.s[i] - by, w.s[i] + by]); joins.push(cuts.at(-1)); }
      if (crossings.has(n)) cuts.push([w.s[i] - ZEBRA - 1.5, w.s[i] + ZEBRA + 1.5]);
    });
    const gaps = [0, length, ...cuts.flat()].filter((v) => v >= 0 && v <= length).sort((a, b) => a - b);
    for (let k = 1; k < w.lanes.length; k++) {
      const a = w.lanes[k - 1], b = w.lanes[k], side = a.to;
      if (a.use === 'car' && b.use === 'car' && lined(w.t, cars.length) && Math.min(a.to - a.from, b.to - b.from) >= LANE) for (let s = GAP / 2; s + DASH < length; s += DASH + GAP) {
        if (cuts.some(([a, b]) => s + DASH > a && s < b)) continue;
        const p = point(w, s, side), q = point(w, s + DASH, side);
        if ([p, q].some((v) => taken(w, v.x, v.z, Math.abs(side)))) continue;
        if (put(a.dir === b.dir ? 'white' : 'yellow', (p.x + q.x) / 2, (p.z + q.z) / 2, p.x, p.z, q.x, q.z)) count.dashes++;
      }
      // Beside a bike lane a line of short strokes, from junction to junction: where it begins and ends, and how far to its right the lane reaches.
      if ((a.use === 'bike') !== (b.use === 'bike')) {
        const bike = a.use === 'bike' ? a : b, deep = a.use === 'bike' ? a.from - a.to : b.to - b.from, red = /red/.test(w.t[`cycleway:${bike === a ? 'left' : 'right'}:surface:colour`] ?? w.t['cycleway:both:surface:colour'] ?? w.t['cycleway:surface:colour'] ?? '');
        for (let i = 1; i < gaps.length; i++) {
          const [from, to] = [gaps[i - 1], gaps[i]]; if (to - from < 2 || joins.some(([a, b]) => from + 0.1 > a && to - 0.1 < b)) continue;
          const at = [from, ...w.s.filter((v) => v > from + 0.5 && v < to - 0.5), to], all = []; // at every bend, and often enough to belong to one chunk
          at.forEach((v, n) => { if (n) for (let m = 1, c = Math.ceil((v - at[n - 1]) / 25); m <= c; m++) all.push([at[n - 1] + ((v - at[n - 1]) * (m - 1)) / c, at[n - 1] + ((v - at[n - 1]) * m) / c]); });
          for (const [u, v] of all) { const p = point(w, u + 1e-3, side), q = point(w, v - 1e-3, side); if (![p, q].some((o) => taken(w, o.x, o.z, Math.abs(side))) && put('bikes', (p.x + q.x) / 2, (p.z + q.z) / 2, p.x, p.z, q.x, q.z, deep * (red ? 1 : -1), bike === a ? -1 : 1)) count.bikes++; }
        }
      }
    }
    // Bays for parked cars, by the kerbs of the streets along the tracks.
    for (const l of w.lanes) if (l.use === 'park' && l.to - l.from > 1.7) {
      const right = l.from + l.to > 0, side = right ? l.from : l.to, name = right ? 'right' : 'left', of = (k) => w.t[`parking:${name}${k}`] ?? w.t[`parking:both${k}`];
      if (of(':markings') === 'no') continue;
      const each = CARS[of(':orientation') ?? w.t[`parking:lane:${name}`] ?? w.t['parking:lane:both']] ?? CARS.parallel, no = [...w.nodes.flatMap((n, i) => (crossings.has(n) ? [[w.s[i] - ZEBRA - FREE, w.s[i] + ZEBRA + FREE]] : [])), ...joins.map(([a, b]) => [a + 3 - FREE, b - 3 + FREE])].sort((a, b) => a[0] - b[0]);
      let from = 0.5; const runs = [];
      for (const [a, b] of [...no, [length - 0.5, length]]) { if (a - from > each) runs.push([from, a]); from = Math.max(from, b); }
      for (const [a, b] of runs) {
        const n = Math.floor((b - a) / each), first = (a + b - n * each) / 2;
        for (let k = 0; k <= n; k++) { const q = point(w, first + k * each, side), d = right ? 1 : -1; if (parked(q.x, q.z) && !taken(w, q.x, q.z, Math.abs(side)) && put('bays', q.x, q.z, q.x, q.z, q.dx * d, q.dz * d, l.to - l.from)) count.bays++; }
      }
    }
    // Arrows before the junction a way ends in, one to each lane that has a way to go.
    for (const dir of [1, -1]) {
      const all = w.lanes.filter((o) => o.dir === dir && o.use !== 'park'), turns = (dir > 0 ? w.t['turn:lanes:forward'] ?? (w.r.one ? w.t['turn:lanes'] : undefined) : w.t['turn:lanes:backward'])?.split('|'), roads = LETTERED.has(w.id) && (w.t['destination:ref:lanes:forward'] ?? w.t['destination:ref:lanes'])?.split('|'), end = dir > 0 ? length : 0;
      const mine = turns?.length === all.length ? all : all.filter((o) => o.use === 'car'); if (dir < 0) mine.reverse(); // from left to right as they are driven
      if (!turns || turns.length !== mine.length || mine.some((o) => o.use === 'car' && o.to - o.from < LANE) || arms(dir > 0 ? w.nodes.at(-1) : w.nodes[0]) < 3) continue;
      const stop = dir > 0 ? Math.min(length, ...cuts.filter(([, b]) => b >= length).map(([a]) => a)) : Math.max(0, ...cuts.filter(([a]) => a <= 0).map(([, b]) => b));
      for (const back of [6, 30]) {
        const s = stop - back * dir; if (s < 3 || s > length - 3 || cuts.some(([a, b]) => s + 3 > a && s - 3 < b)) continue;
        turns.forEach((turn, k) => {
          const side = (mine[k].from + mine[k].to) / 2, q = point(w, s, side), c = mine[k].use === 'car' ? code(turn) : 0;
          if (c && !taken(w, q.x, q.z, Math.abs(side)) && put('arrows', q.x, q.z, q.x, q.z, q.dx * dir, q.dz * dir, c)) {
            count.arrows++;
            roads[k]?.split(';').forEach((text, i) => { const o = point(w, s - dir * (6 + 2.6 * i), side); put('letters', o.x, o.z, [o.x, o.z, o.dx * dir, o.dz * dir].map(r2).concat(text.replace('E 6', 'E6'))); });
          }
        });
      }
    }
    // Stop lines where traffic lights stand by themselves on a street, and it is known whom they are for.
    const { one } = w.r;
    w.nodes.forEach((n, i) => {
      const t = osm.index.get(`node/${n}`)?.tags, way = t?.['traffic_signals:direction'] ?? t?.direction;
      if (t?.highway !== 'traffic_signals' || arms(n) > 2 || !(one || way === 'forward' || way === 'backward')) return;
      const dir = one || (way === 'forward') ? 1 : -1; let s = w.s[i];
      w.nodes.forEach((m, j) => { const d = (w.s[j] - w.s[i]) * dir; if (crossings.has(m) && d > -4 && d < 12) s = dir > 0 ? Math.min(s, w.s[j] - ZEBRA - 1.2) : Math.max(s, w.s[j] + ZEBRA + 1.2); });
      stop(w, s, dir);
    });
  }
  for (const w of ways) { comes(w, 1); if (!w.r.one) comes(w, -1); }
  return count;
}
