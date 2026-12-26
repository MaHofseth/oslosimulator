// The track from Øraker to Jar (JAR in railway.mjs) on Kartverket's ground. The map knows the land there only every 50 m, and laid the rails
// on it 3 to 7 m too high: the line climbs to Jar in a cutting, and under the square at Jar. Kartverket's model of the bare ground (dtm1) has
// the floor of the cutting, and so the rails; it is asked once, every metre along both tracks and every 10 m beside them, into
// data/raw/jar-dtm1.json. Heights: Kartverket, hoydedata.no (CC BY 4.0). Fetch from the root: node tools/jar.mjs
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ground } from './kept.mjs';
import { layer } from './survey.mjs';

const RAW = 'data/raw/jar-dtm1.json';
/** The two tracks from the Øraker tunnel to the end of the track beyond Jar, by OSM way, in the order they run. */
const TRACKS = [[1463653675, 136449999, 136450007, 257333434], [1577653347, 136445294, 136445293, 93046642, 136450003, 136450004]];
/** Metres to each side of the line where the land is asked for, every 10 m. */
const REACH = 170;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { loadOsm, geometry } = await import('./osm.mjs'), { dense, measure } = await import('./heights1m.mjs');
  const osm = await loadOsm(), geo = geometry(osm.index);
  const line = (ids) => { // one line through the ways, each turned to follow on from the last
    let out = [];
    for (const id of ids) {
      let l = geo.line(osm.index.get(`way/${id}`));
      if (out.length) { const end = out.at(-1), d = (p) => Math.hypot(p[0] - end[0], p[1] - end[1]); if (d(l.at(-1)) < d(l[0])) l = l.reverse(); out.push(...l.slice(1)); }
      else { const next = geo.line(osm.index.get(`way/${ids[1]}`)), d = (p) => Math.min(...[next[0], next.at(-1)].map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))); out = d(l[0]) < d(l.at(-1)) ? l.reverse() : l; }
    }
    return out;
  };
  const lines = TRACKS.map(line), along = lines.map((l) => dense(l, 1));
  // Where OpenStreetMap has each track in a tunnel, metres along it.
  const tunnels = TRACKS.map((ids, t) => ids.filter((id) => osm.index.get(`way/${id}`).tags.tunnel === 'yes').map((id) => {
    const ends = [0, -1].map((k) => geo.line(osm.index.get(`way/${id}`)).at(k)), s = ends.map(([x, z]) => along[t].reduce((b, p) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(b[0] - x, b[1] - z) ? p : b))[2]);
    return [Math.min(...s), Math.max(...s)];
  }));
  const heights = await Promise.all(along.map((l) => measure('dtm1', l.map(([x, z]) => [x, z]))));
  // The land beside: every 10 m within REACH of the first track.
  const mid = dense(lines[0], 5), xs = mid.map((p) => p[0]), zs = mid.map((p) => p[1]);
  const x0 = Math.floor((Math.min(...xs) - REACH) / 10) * 10, z0 = Math.floor((Math.min(...zs) - REACH) / 10) * 10;
  const nx = Math.ceil((Math.max(...xs) + REACH - x0) / 10) + 1, nz = Math.ceil((Math.max(...zs) + REACH - z0) / 10) + 1, ask = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * 10, z = z0 + j * 10; if (mid.some((p) => Math.hypot(p[0] - x, p[1] - z) < REACH)) ask.push([x, z]); }
  const got = await measure('dtm1', ask);
  const round = (v) => Math.round(v * 100) / 100;
  writeFileSync(RAW, JSON.stringify({
    source: 'Kartverket hoydedata.no dtm1 (CC BY 4.0), December 2026',
    tracks: along.map((l, t) => l.map(([x, z, s], k) => [round(x), round(z), s, round(heights[t][k])])), tunnels,
    mid: lines[0].map(([x, z]) => [round(x), round(z)]),
    land: ask.map(([x, z], k) => [x, z, round(got[k])]),
  }));
  console.log(`${along[0].length + along[1].length} points on the tracks, ${ask.length} beside them, written to ${RAW}`);
}

const raw = ground('jar-dtm1.json');

/** The steepest the rails may be: Kolsåsbanen is a metro line. */
const GRADE = 0.042;
/** How much the rails are raised at the far mouth of the Øraker tunnel, and over how many metres that dies away. */
const TROUGH = [0.8, 40];
/**
 * The rails' heights, a point every metre on both tracks, for the solver of tools/track.mjs: [x, z, height, true]. In the open they are
 * Kartverket's floor of the cutting. Where the land lies over the track (Jar bru and the square at Jar) the model has the land on top:
 * there the rails run straight between the last floor on either side, found where the ground leaps up at the mouths.
 *
 * From the end of line 13 down to the Øraker tunnel the track lies in a narrow trough, 1 to 2.5 m below line 13's beside it: the map's
 * 10 m grid cannot have both, so there and in the tunnel the solver lays it as before, beside line 13, and it is Kartverket's again from
 * the far mouth of the tunnel on.
 */
/** The last point of the floor before a tunnel of OpenStreetMap's, and the first after it: where the ground leaps at its mouths. */
function mouths(l, y, [a, b]) {
  const near = l.flatMap((p, k) => (k && p[2] > a - 20 && p[2] < b + 20 && Math.abs(y[k] - y[k - 1]) > 0.25 ? [k] : []));
  return near.length ? [near[0] - 1, near.at(-1)] : [0, 0];
}
export function jarRails() {
  if (!raw) return [];
  return raw.tracks.flatMap((l, t) => {
    const y = l.map((p) => p[3]), from = t === 1 ? mouths(l, y, raw.tunnels[t][0])[1] : 0;
    for (const tunnel of raw.tunnels[t]) {
      const [i, j] = mouths(l, y, tunnel);
      for (let k = i + 1; k < j; k++) y[k] = y[i] + ((y[j] - y[i]) * (l[k][2] - l[i][2])) / (l[j][2] - l[i][2]);
    }
    // The floor has ditches and ballast in it, a few centimetres either way: a running mean over 7 m takes them out.
    const was = [...y];
    for (let k = 0; k < y.length; k++) { let sum = 0, n = 0; for (let j = Math.max(0, k - 3); j <= Math.min(y.length - 1, k + 3); j++) { sum += was[j]; n++; } y[k] = sum / n; }
    // Out of the far mouth of the Øraker tunnel the track lies in a trough 2.5 m below the other, 18 m off: there the 10 m grid can only
    // come so far down between them, and the rails are raised a little to meet it.
    if (t === 1) for (let k = from; k < y.length && l[k][2] < l[from][2] + TROUGH[1]; k++) y[k] += TROUGH[0] * (1 - (l[k][2] - l[from][2]) / TROUGH[1]);
    // Kolsåsbanen is a metro line, no steeper than its trains may climb: what is steeper on the model, of the ditches and the ballast, is
    // eased by drawing the two ends of each such metre towards each other.
    for (let round = 0, steep = true; steep && round < 4000; round++) {
      steep = false;
      for (let k = 1; k < y.length; k++) {
        const most = GRADE * (l[k][2] - l[k - 1][2]), d = y[k] - y[k - 1], over = Math.abs(d) - most;
        if (over > 1e-4) { steep = true; y[k] -= (Math.sign(d) * over) / 2; y[k - 1] += (Math.sign(d) * over) / 2; }
      }
    }
    return l.slice(from).map((p, k) => [p[0], p[1], Math.round(y[from + k] * 1000) / 1000, true]);
  });
}

/** Metres from the rails where the banks of the cutting begin, and over how many more they reach Kartverket's land. */
const BANK = [3, 6];
/** F3's place at Jar (src/world/structures/west/land.ts) has the cutting under Jar bru and the square, and its mouths, by hand. */
const BY_HAND = [-6020, -975, -5910, -875];
/** Deep inside F3's place the map's land never shows, and is left plain: there the 10 m grid could not lay it level with the rails and up the banks. */
const hidden = (x, z) => x > BY_HAND[0] + 10 && x < BY_HAND[2] - 10 && z > BY_HAND[1] + 10 && z < BY_HAND[3] - 10;
/**
 * Heights with the land beside the track as Kartverket has it, every 10 m, out to 140 m from it (survey.mjs). Where another survey has
 * the land already (west.mjs, round Øraker), that one counts.
 */
export function jarland(heights) {
  if (!raw?.land.length) return heights; // what is kept for the tests has none
  const byRow = new Map();
  for (const [x, z, h] of raw.land) { if (!byRow.has(z)) byRow.set(z, []); byRow.get(z).push([x, Math.round(h * 10)]); }
  const rows = [];
  for (const [z, l] of byRow) {
    l.sort((p, q) => p[0] - q[0]);
    let run;
    for (const [x, h] of l) { if (run && x === run.x + 10) { run.row.push(h - run.h); run.x = x; run.h = h; } else { run = { x, h, row: [z, x, h] }; rows.push(run.row); } }
  }
  const mid = raw.mid.flat(), fine = layer({ rows, mid, reach: 150, edge: mid.map(() => BANK[0]) })({ at: () => 0 });
  const near = (x, z) => { if (hidden(x, z)) return undefined; const n = heights.near?.(x, z); if (n && n.w >= 1) return n; const m = fine.near(x, z); return m && m.w > (n?.w ?? 0) ? { ...m, rail: [BANK[0], BANK[0] + BANK[1]], own: true } : n; };
  return { ...heights, near, at(x, z) { const h = heights.at(x, z), n = near(x, z); return n?.own ? h + (n.h - h) * n.w : h; } };
}

/**
 * How the track to Jar dives under Kolsåsbanen in the Øraker tunnel: [metres from the points at Øraker, height]. The mouths lie as Kartverket's
 * floor has them, but the near one half a metre higher, as the track can only leave line 13's height once it is clear of it. Between them no
 * survey sees the rails: they dip far enough for the tube to pass under the ballast of the metro's tracks (118 m along, rails at 58.4 to 58.8 m).
 */
const DIVE = [[57, 54], [110, 52.2], [140, 52.2], [206, 52.95]];
/** Where the dive leaves the height of line 13 beside it, and where it is back on the track as solved. */
const DOWN = 20.5, BACK = 272;
/** Where the track lies between walls, before the tunnel and after it, in the same metres: the 10 m grid cannot have it and the tracks beside it both. */
const WALLED = [[23, 57.5], [203, 256]];
/**
 * Lays the trams' track of the Øraker tunnel at those heights, once the rest is solved, and marks its walled stretches (`cut`, as Røabanen's
 * in tools/metro.mjs). `nodeY` are the heights of the nodes. Returns a note.
 */
export function dive(edges, nodeY) {
  if (!raw) return 'Øraker tunnel: no survey';
  const l = raw.tracks[1], along = (x, z) => { // metres along, between the survey's points; undefined off the track or well past the dive
    let d = 3, s;
    for (let i = 1; i < l.length && l[i][2] < BACK + 40; i++) {
      const [a, b] = [l[i - 1], l[i]], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), r = Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
      if (r < d) { d = r; s = a[2] + t * (b[2] - a[2]); }
    }
    return s;
  };
  const mine = edges.flatMap((e) => (e.metro && !e.third && along(...e.xz[Math.floor(e.xz.length / 2)]) !== undefined ? [{ e, s: e.xz.map(([x, z]) => along(x, z)) }] : []));
  const solved = mine.flatMap(({ e, s }) => s.flatMap((v, k) => (v === undefined ? [] : [[v, e.y[k]]]))).sort((a, b) => a[0] - b[0]);
  const between = (list, s) => { const i = Math.max(1, Math.min(list.length - 1, list.findIndex((p) => p[0] >= s))), [a, b] = [list[i - 1], list[i]]; return a[1] + ((b[1] - a[1]) * Math.max(0, Math.min(1, (s - a[0]) / (b[0] - a[0] || 1)))); };
  const was = (s) => between(solved, s), floor = l.map((p) => [p[2], p[3]]), end = DIVE.at(-1)[0];
  const want = (s) => {
    if (s <= DOWN || s >= BACK) return was(s);
    if (s <= end) return between([[DOWN, was(DOWN)], ...DIVE], s);
    const f = Math.min(1, Math.max(0, (s - end - 4) / 6)), g = Math.max(0, (s - (BACK - 30)) / 30), real = DIVE.at(-1)[1] * (1 - f) + between(floor, s) * f;
    return real * (1 - g) + was(s) * g;
  };
  const R = 7, even = (s) => { let sum = 0, n = 0; for (let o = -R; o <= R + 1e-6; o += 0.5) { sum += want(s + o); n++; } return sum / n; };
  let most = 0, steep = 0;
  for (const { e, s } of mine) {
    const step = e.length / (e.xz.length - 1), walls = [];
    s.forEach((v, k) => {
      if (v === undefined || v < DOWN - R || v > BACK + R) return;
      const y = Math.round(even(v) * 100) / 100; most = Math.max(most, e.y[k] - y); e.y[k] = y;
      if (!e.tunnel && WALLED.some(([a, b]) => v >= a && v <= b)) { if (walls.length && walls.at(-1) === k - 1) walls[walls.length - 1] = k; else walls.push(k, k); }
    });
    for (let k = 1; k < e.y.length; k++) steep = Math.max(steep, Math.abs(e.y[k] - e.y[k - 1]) / step);
    nodeY[e.a] = e.y[0]; nodeY[e.b] = e.y.at(-1);
    if (walls.length) e.cut = walls;
  }
  return `Øraker tunnel: ${most.toFixed(1)} m lower at most, no steeper than ${(steep * 100).toFixed(1)} %`;
}
