// How wide the roadway of every street is, and what it is divided into, in this order: a width somebody has measured, its lanes
// with those for turning, buses and trams, bike lanes and parking, and only where nothing of that is mapped the kind of street.
// What is worked out and not measured is checked against the houses: people must have room to walk between the street and the walls.
// Rows of trees are checked against too, as they are on the map one by one: no row stands in a roadway.
import { area, underground } from './osm.mjs';

/** Metres by kind of street. */
export const WIDTH = { motorway: 11, trunk: 10, primary: 10, secondary: 9, tertiary: 8, unclassified: 7, residential: 7, living_street: 6, busway: 7, service: 4, pedestrian: 6, footway: 2.4, path: 2, cycleway: 2.5, steps: 2.2 };
/** Metres: a lane, the strips beside its kerbs together, a bike lane, a row of parked cars by how they stand, and what is left free by each wall. */
const LANE = 3.25, RIM = 0.5, BIKE = 1.8, PARKED = { parallel: 2, diagonal: 4.4, perpendicular: 5 }, WALK = 1.7;
const CAR = /^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|busway|living_street)(_link)?$/, BUSY = /^(motorway|trunk|primary|secondary|tertiary)/;
const num = (v) => { const n = parseFloat(v); return n > 0 ? n : undefined; };
const list = (v) => v?.split('|');
export const oneWay = (t) => t.oneway === 'yes' || t.oneway === '-1' || /^(roundabout|circular)$/.test(t.junction ?? '') || /^motorway/.test(t.highway);

/** A bike lane on one side of a street, as wide as it is. Those behind a kerb or only painted as a symbol take nothing from the roadway. */
const bike = (t, side) => {
  const of = [side, 'both'].map((s) => t[`cycleway:${s}`]).find(Boolean) ?? (oneWay(t) && side === 'left' ? undefined : t.cycleway);
  return of === 'lane' ? num(t[`cycleway:${side}:width`]) ?? num(t['cycleway:both:width']) ?? BIKE : 0;
};
/** A row of parked cars on one side, if it stands in the street. Nothing known: undefined. */
const parked = (t, side) => {
  const of = t[`parking:${side}`] ?? t['parking:both'], old = t[`parking:lane:${side}`] ?? t['parking:lane:both'];
  if (of === undefined && old === undefined) return undefined;
  if (of !== undefined ? !/^(lane|yes|half_on_kerb)$/.test(of) : !/^(parallel|diagonal|perpendicular|marked)$/.test(old)) return 0;
  const how = t[`parking:${side}:orientation`] ?? t['parking:both:orientation'] ?? old;
  return (PARKED[how] ?? PARKED.parallel) * (of === 'half_on_kerb' ? 0.5 : 1);
};

/**
 * What a street is divided into, from left to right in the order of its points: `lanes` with their width, what they are for
 * (car, bike, park) and whether they run along the points (1), against them (-1) or both (0). `known` says where that comes from, and `w` is the whole roadway.
 */
export function section(t) {
  const one = oneWay(t), quiet = !BUSY.test(t.highway), link = /_link$/.test(t.highway), fast = /^(motorway|trunk)/.test(t.highway) && (num(t.maxspeed) ?? 50) >= 70;
  const lanes = [], put = (w, use, dir) => lanes.push({ w, use, dir });
  const [left, right] = ['left', 'right'].map((s) => ({ bike: bike(t, s), park: parked(t, s) }));
  /** The lanes one way, from left to right as they are driven, with the widths that are mapped. */
  const way = (n, dir, key) => {
    const widths = list(t[`width:lanes${key}`]), bikes = list(t[`bicycle:lanes${key}`]) ?? [], motors = list(t[`motor_vehicle:lanes${key}`]) ?? [], bus = list(t[`bus:lanes${key}`]) ?? list(t[`psv:lanes${key}`]) ?? [];
    const all = Math.max(widths?.length ?? 0, n), out = [];
    for (let k = 0; k < all; k++) {
      const narrow = num(widths?.[k]), only = bikes.length === all && bikes[k] === 'designated' && !/designated|yes/.test(bus[k] ?? '') && (motors[k] === 'no' || motors.length !== all);
      out.push({ w: narrow ?? (only ? BIKE : LANE), use: only || narrow < 2.4 && k === all - 1 ? 'bike' : 'car', dir });
    }
    return out;
  };
  const tagged = num(t.lanes), forth = num(t['lanes:forward']), back = num(t['lanes:backward']);
  let known = tagged || t['width:lanes'] || t['width:lanes:forward'] ? 'lanes' : 'kind';
  if (one) lanes.push(...way(tagged ?? (quiet || link ? 1 : /^motorway/.test(t.highway) ? 2 : 1), 1, ''));
  else {
    const n = tagged ?? 2, b = back ?? (forth ? n - forth : Math.floor(n / 2)), f = forth ?? n - b;
    if (n === 1 || (quiet && !tagged && !t['width:lanes:forward'])) put(tagged ? 3.5 : 5, 'car', 0); // nobody has drawn a line down the middle: room for two that go slowly
    else lanes.push(...way(b, -1, ':backward').reverse(), ...way(f, 1, ':forward'));
  }
  if (quiet && n2(t)) for (const l of lanes) if (l.use === 'car' && l.dir) l.w = Math.min(l.w, 3);
  // Bike lanes are counted among the lanes by some and not by others.
  if (right.bike && lanes.at(-1).use !== 'bike') put(right.bike, 'bike', 1);
  if (left.bike && lanes[0].use !== 'bike') lanes.unshift({ w: left.bike, use: 'bike', dir: t['cycleway:left:oneway'] === '-1' || !one ? -1 : 1 });
  const stands = left.park !== undefined || right.park !== undefined;
  if (left.park) lanes.unshift({ w: left.park, use: 'park', dir: 0 });
  if (right.park) put(right.park, 'park', 0);
  if (stands && known === 'kind') known = 'parking';
  let w = lanes.reduce((a, l) => a + l.w, RIM) + (fast ? 1.5 : 0);
  const typed = WIDTH[t.highway.replace('_link', '')], measured = num(t.width);
  // Along quiet streets cars are parked whether somebody has mapped it or not, and a street without any lanes mapped is as its kind.
  if (known === 'kind' || (quiet && !stands && !/^(no|private|permit)$/.test(t.motor_vehicle ?? '') && !/tram/.test(t.embedded_rails ?? '') && t.highway !== 'busway')) w = one && !quiet && known === 'kind' ? w : Math.max(w, typed - (one && quiet ? 1 : 0));
  if (lanes.length === 1 && lanes[0].dir) w = Math.max(w, link || fast ? 4.8 : 4); // past a van that unloads, or on a ramp
  if (measured >= 2.4) { w = measured; known = 'width'; }
  if (t['width:lanes'] || (t['width:lanes:forward'] && t['width:lanes:backward'])) if (known !== 'width') known = 'widths';
  return { w, lanes, known, one, shift: known === 'width' || t.oneway === '-1' ? 0 : shiftOf(t, lanes, w) };
}
const n2 = (t) => num(t.lanes) === 2 && !oneWay(t);

/** How far to the right of the mapped line the middle of the roadway is. */
function shiftOf(t, lanes, w) {
  const m = /^(left_of|right_of|middle_of):(\d)$/.exec(t.placement ?? t['placement:forward'] ?? ''); if (!m) return 0;
  const mine = lanes.filter((l) => l.dir === 1 && l.use !== 'park'), first = lanes.indexOf(mine[0]), lane = mine[m[2] - 1]; if (!lane) return 0;
  let at = -w / 2 + RIM / 2; for (let i = 0; i < first + (m[2] - 1); i++) at += lanes[i].w;
  return -(at + (m[1] === 'left_of' ? 0 : m[1] === 'right_of' ? lane.w : lane.w / 2));
}

/** A row of trees is as many as this along one way; metres from the middle of a trunk to the kerb, and a little more between the halves of a street, where there is a kerb on both sides of it. */
const ROW = 4, TRUNK = 0.5;

/** Metres between the halves of a main road, kerbs and all. */
const STRIP = 1.4, lanesOf = (r) => r.lanes.reduce((sum, l) => sum + l.w, 0);

/** Built by hand for streets as wide as their kind says, with bridges and walls of fixed measures: Sinsenkrysset and the bridge of Ring 3 at Gaustadalléen (x from, z from, x to, z to). */
const HAND = [[2990, -2430, 3290, -1980], [-644, -3074, -530, -3000]];

/** Streets that fill what is left between kerbs laid by hand, by way: Kirkeveien and Valkyriegata before the squares at Majorstuen. */
const KERBED = { 141130037: 10, 515410661: 9.4 };

/** The roadways of all streets, by the id of their way. `w` is the width, `s` how far its middle lies to the right of the line. */
export function roadways({ index, geo }) {
  const out = new Map(), walls = new Map(), CELL = 20, key = (x, z) => `${Math.floor(x / CELL)}_${Math.floor(z / CELL)}`;
  for (const e of index.values()) if (e.tags?.building && e.tags.building !== 'no' && e.tags.building !== 'roof' && !e.tags.indoor && !underground(e.tags) && e.type !== 'node') for (const { outer } of geo.polygons(e)) if (area(outer) >= 40) for (let i = 1; i < outer.length; i++) {
    const [a, b] = [outer[i - 1], outer[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL / 2)), done = new Set();
    for (let k = 0; k <= n; k++) done.add(key(a[0] + ((b[0] - a[0]) * k) / (n || 1), a[1] + ((b[1] - a[1]) * k) / (n || 1)));
    for (const k of done) { const l = walls.get(k); if (l) l.push([...a, ...b]); else walls.set(k, [[...a, ...b]]); }
  }
  /** Metres to the first wall in a direction. */
  const free = (x, z, dx, dz, most = 18) => {
    let d = most; const seen = new Set();
    for (let r = 0; r <= most; r += 6) for (const g of walls.get(key(x + dx * r, z + dz * r)) ?? []) {
      if (seen.has(g)) continue; seen.add(g);
      const ux = g[2] - g[0], uz = g[3] - g[1], det = dx * uz - dz * ux; if (Math.abs(det) < 1e-6) continue;
      const q = ((g[0] - x) * uz - (g[1] - z) * ux) / det, v = ((g[0] - x) * dz - (g[1] - z) * dx) / det;
      if (q > 0 && q < d && v >= 0 && v <= 1) d = q;
    }
    return d;
  };
  const trunks = new Map();
  for (const e of index.values()) if (e.type === 'node' && e.tags?.natural === 'tree') { const q = geo.pos(e.id), k = key(...q); const l = trunks.get(k); if (l) l.push(q); else trunks.set(k, [q]); }
  /** Keeps a roadway between the rows of trees along it: moved over if there is room, and narrower if not. */
  const between = (p, r) => {
    const sides = [[], []], seen = new Set();
    for (let i = 1; i < p.length; i++) {
      const [a, b] = [p[i - 1], p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
      for (let s = 0; s < l + CELL / 2; s += CELL / 2) for (const dx of [-CELL, 0, CELL]) for (const dz of [-CELL, 0, CELL]) for (const q of trunks.get(key(a[0] + ux * s + dx, a[1] + uz * s + dz)) ?? []) {
        const t = (q[0] - a[0]) * ux + (q[1] - a[1]) * uz, off = ux * (q[1] - a[1]) - uz * (q[0] - a[0]);
        if (!seen.has(q) && t >= 0 && t <= l && Math.abs(off - r.shift) < r.w / 2 + 1.5) { seen.add(q); sides[off < 0 ? 0 : 1].push(Math.abs(off)); }
      }
    }
    const edge = [r.w / 2 - r.shift, r.w / 2 + r.shift], row = sides.map((d, k) => (d.length < ROW ? Infinity : d.sort((a, b) => a - b)[Math.floor(d.length * 0.3)] - (r.one && !k ? TRUNK + 0.3 : TRUNK)));
    if (row.every((d, k) => d >= edge[k])) return;
    const room = row[0] + row[1], w = Math.min(r.w, room); if (w < Math.max(r.one ? 3.5 : 5, r.w * 0.6)) return; // the trees are not where they seem
    const [left, right] = row[0] < edge[0] ? [row[0], Math.min(row[1], w - row[0])] : [Math.min(row[0], w - row[1]), row[1]], shift = (right - left) / 2;
    if (Math.abs(shift - r.shift) > 1.5) return;
    r.w = left + right; r.shift = shift; r.known += '+trees';
  };
  for (const e of index.values()) {
    if (e.type !== 'way' || !CAR.test(e.tags?.highway ?? '')) continue;
    const r = section(e.tags), p = geo.line(e); let gap;
    if (p.some(([x, z], i) => { const [a, b] = p[i - 1] ?? [x, z], n = Math.ceil(Math.hypot(x - a, z - b) / 10) || 1; return Array.from({ length: n + 1 }, (_, k) => [a + ((x - a) * k) / n, b + ((z - b) * k) / n]).some(([x, z]) => HAND.some((q) => x > q[0] && z > q[1] && x < q[2] && z < q[3])); })) {
      out.set(e.id, { ...r, w: num(e.tags.width) ?? WIDTH[e.tags.highway.replace('_link', '')], shift: 0, known: 'hand', at: [0, 0] }); continue;
    }
    if (p.length > 1 && r.known !== 'width' && !underground(e.tags)) {
      const gaps = [];
      for (let i = 1; i < p.length; i++) { const dx = p[i][0] - p[i - 1][0], dz = p[i][1] - p[i - 1][1], l = Math.hypot(dx, dz); for (let s = 3; s < l - 2; s += 6) { const x = p[i - 1][0] + (dx * s) / l, z = p[i - 1][1] + (dz * s) / l, a = free(x, z, -dz / l, dx / l), b = free(x, z, dz / l, -dx / l); if (a < 18 && b < 18) gaps.push(a + b); } }
      if (gaps.length > 2) { gaps.sort((a, b) => a - b); gap = gaps[Math.floor(gaps.length * 0.25)]; const most = Math.max(gap - 2 * WALK, r.one ? 3.5 : 5); if (r.w > most) { r.w = most; r.known += '+walls'; } }
    }
    if (p.length > 1 && !underground(e.tags)) between(p, r);
    if (KERBED[e.id]) r.w = KERBED[e.id];
    out.set(e.id, { ...r, w: Math.round(r.w * 10) / 10, shift: Math.round(r.shift * 10) / 10, gap, at: [0, 0] });
  }
  // The halves of a main road keep room for a strip with kerbs between them, if it only costs them of their shoulders.
  const halves = [...out].filter(([, r]) => r.one && r.known !== 'hand' && r.lanes.length > 1 && r.w > lanesOf(r) + 0.4).map(([id, r]) => { const way = index.get(`way/${id}`); return { r, t: way.tags, p: geo.line(way) }; }).filter(({ t, p }) => /^(motorway|trunk)$/.test(t.highway) && !underground(t) && p.length > 1), lack = new Map();
  for (const a of halves) for (const b of halves) if (a !== b && Math.abs(a.p[0][0] - b.p[0][0]) < 900 && Math.abs(a.p[0][1] - b.p[0][1]) < 900) for (let i = 1; i < a.p.length; i++) {
    const [p, q] = [a.p[i - 1], a.p[i]], l = Math.hypot(q[0] - p[0], q[1] - p[1]), x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2;
    for (let j = 1; l > 4 && j < b.p.length; j++) {
      const [c, d] = [b.p[j - 1], b.p[j]], m = Math.hypot(d[0] - c[0], d[1] - c[1]) || 1, ux = (d[0] - c[0]) / m, uz = (d[1] - c[1]) / m, t = (x - c[0]) * ux + (z - c[1]) * uz;
      if (t < 0 || t > m || ((q[0] - p[0]) * ux + (q[1] - p[1]) * uz) / l > -0.95) continue;
      const off = Math.abs((x - c[0]) * uz - (z - c[1]) * ux), want = STRIP - off + (a.r.w + b.r.w) / 2;
      if (off > 5 && want > 0 && want < 2.5) for (const { r } of [a, b]) lack.set(r, Math.max(lack.get(r) ?? 0, want));
    }
  }
  for (const [r, by] of lack) r.w = Math.round(Math.max(Math.min(r.w, lanesOf(r)), r.w - by) * 10) / 10;
  // Where one way goes on as the next, both are as far from the line there; at a junction they meet on it.
  const ends = new Map();
  for (const [id, r] of out) {
    const way = index.get(`way/${id}`); if (underground(way.tags)) continue;
    const p = geo.line(way); if (p.length < 2) continue;
    const leave = (from, to) => { const l = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1; return [(to[0] - from[0]) / l, (to[1] - from[1]) / l]; };
    for (const [n, k, d] of [[way.nodes[0], 0, leave(p[0], p[1])], [way.nodes.at(-1), 1, leave(p.at(-1), p.at(-2))]]) (ends.get(n) ?? ends.set(n, []).get(n)).push({ id, r, k, d });
  }
  for (const list of ends.values()) for (const a of list) {
    const b = list.filter((o) => o !== a && o.d[0] * a.d[0] + o.d[1] * a.d[1] < -0.9 && o.r.one === a.r.one).sort((o, q) => Math.abs(o.r.w - a.r.w) - Math.abs(q.r.w - a.r.w))[0];
    if (b) a.r.at[a.k] = (a.r.shift + b.r.shift * (a.k === b.k ? -1 : 1)) / 2;
  }
  return out;
}

/** Where the lanes of a roadway lie: how far to the right of its middle each begins and ends. What the width leaves over is beside the kerbs; if it is too little, all lanes are narrower. */
export function across({ w, lanes, known }) {
  const sum = lanes.reduce((a, l) => a + l.w, 0), f = known === 'hand' ? w / sum : Math.min(1, (w - 0.2) / sum); let at = (-sum * f) / 2;
  return lanes.map((l) => ({ ...l, from: at, to: (at += l.w * f) }));
}

/** The middles of the lanes for cars, so far to the right of the middle of the roadway: for those who drive along the line and those who come towards them. Nothing where it is as one would think, nor on bridges built by hand, where the next one is too near. */
export function middles(roadway) {
  const all = across(roadway).filter((l) => l.use === 'car' && l.dir), r = (v) => Math.round(v * 10) / 10 || 0, [on, back] = [1, -1].map((d) => all.filter((l) => l.dir === d).map((l) => r((d * (l.from + l.to)) / 2)));
  const usual = roadway.one ? on.length === 1 && Math.abs(on[0]) < 0.3 : on.length === 1 && back.length === 1 && [...on, ...back].every((v) => Math.abs(v - roadway.w / 4) < 0.3);
  return !all.length || usual || roadway.known === 'hand' ? undefined : roadway.one ? [on] : [on, back];
}

const TAPER = 8;
/** How far to the right of its mapped line the middle of a roadway is, `s` metres along the `l` of it. */
export const beside = ({ shift, at }, s, l) => { const t = Math.min(TAPER, l / 2) || 1; return s < t ? at[0] + (shift - at[0]) * (s / t) : s > l - t ? at[1] + (shift - at[1]) * ((l - s) / t) : shift; };
/** A line of points moved so far to the right as its roadway says, less at its ends where it meets others. */
export function aside(p, roadway) {
  const { shift, at } = roadway;
  if (!shift && !at[0] && !at[1]) return p;
  const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const l = s.at(-1), t = Math.min(TAPER, l / 2), cuts = [...new Set([...s, t, l - t])].filter((v) => s.every((q) => q === v || Math.abs(q - v) > 0.5)).sort((a, b) => a - b);
  const dir = (i) => { const a = p[Math.max(0, i)], b = p[Math.min(p.length - 1, i + 1)], k = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / k, (b[1] - a[1]) / k]; };
  return cuts.map((v) => {
    let i = 0; while (i < p.length - 2 && s[i + 1] <= v) i++;
    const f = (v - s[i]) / (s[i + 1] - s[i] || 1), x = p[i][0] + (p[i + 1][0] - p[i][0]) * f, z = p[i][1] + (p[i + 1][1] - p[i][1]) * f;
    const a = f < 1e-6 && i ? dir(i - 1) : dir(i), b = dir(i), k = Math.max(0.5, 1 + a[0] * b[0] + a[1] * b[1]), by = beside(roadway, v, l);
    return [x - ((a[1] + b[1]) / k) * by, z + ((a[0] + b[0]) / k) * by];
  });
}
