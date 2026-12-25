// Røabanen (line 2) in its cutting, from the portal at Volvat out past Hovseter, on Kartverket's ground. The map knows the land there only
// every 50 m, up to 9 m too high, and laid the rails under it at gentler grades than the real line's: the cutting came out 7 to 12 m deep,
// where the real one is some 4 to 6 m. Kartverket's model of the bare ground (dtm1) has the floor of the cutting along the tracks, and the
// real ground beside it; it is asked once, every metre along each track, across the cutting every 4 m and over the land every 10 m, into
// data/raw/roabanen-dtm1.json. Heights: Kartverket, hoydedata.no (CC BY 4.0). Fetch from the root, after the map is built: node tools/roabanen.mjs
import { even } from './track.mjs';
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { CUTTING } from './metro.mjs';

const RAW = 'data/raw/roabanen-dtm1.json';
/** Metres before the portal at Volvat where the tracks are asked for. */
const BEFORE = 160;
/** Metres across the line where the cutting and its sides are asked for, every metre; and to each side where the land is, every 10 m. */
const ACROSS = 20, REACH = 260;

// With `dom`, the surface with the bridges and buildings on it (dom1) along the tracks and across, added to the same file: over the track
// that is the road on a bridge, where Kartverket's bare ground has none.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href && process.argv[2] === 'dom') {
  const { sample } = await import('./heights1m.mjs'), raw = JSON.parse(readFileSync(RAW, 'utf8')), A = raw.across, across = [];
  for (let r = 0; r < A.h.length; r++) {
    const k = r * A.every, a = raw.mid[Math.max(0, k - 1)], b = raw.mid[Math.min(raw.mid.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
    for (let o = A.from; o <= -A.from; o++) across.push([raw.mid[k][0] + nx * o, raw.mid[k][1] + nz * o]);
  }
  const all = [...raw.tracks.flat().map(([x, z]) => [x, z]), ...across], got = [];
  for (let k = 0; k < all.length; k += 2000) {
    for (let t = 0; ; t++) { try { got.push(...(await sample('dom1', all.slice(k, k + 2000)))); break; } catch (e) { if (t === 5) throw e; console.log(`retrying at ${k}: ${e.message}`); await new Promise((r) => setTimeout(r, 5000)); } }
    console.log(`${got.length} of ${all.length}`);
  }
  const r2 = (v) => Math.round(v * 100) / 100, w = 2 * -A.from + 1;
  let at = 0;
  raw.dom = { source: 'Kartverket hoydedata.no dom1 (CC BY 4.0), December 2026', tracks: raw.tracks.map((t) => t.map(() => r2(got[at++]))), across: A.h.map(() => got.slice(at, (at += w)).map(r2)) };
  writeFileSync(RAW, JSON.stringify(raw));
  console.log(`dom1 added to ${RAW}, ${(JSON.stringify(raw).length / 1e6).toFixed(2)} MB`);
} else if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href && process.argv[2] === 'cross') {
  // With `cross`, where OpenStreetMap's roads and paths cross over the line: on a bridge, or over a short tunnel of the track (Smestad).
  const { loadOsm, geometry } = await import('./osm.mjs'), osm = await loadOsm(), geo = geometry(osm.index), raw = JSON.parse(readFileSync(RAW, 'utf8'));
  const segs = CUTTING.ways.flatMap((id) => { const w = osm.index.get(`way/${id}`), l = geo.line(w); return l.slice(1).map((b, i) => [l[i], b, w.tags.tunnel === 'yes']); });
  const X = (a, b, c, d) => { const ux = b[0] - a[0], uz = b[1] - a[1], vx = d[0] - c[0], vz = d[1] - c[1], den = ux * vz - uz * vx; if (Math.abs(den) < 1e-9) return; const t = ((c[0] - a[0]) * vz - (c[1] - a[1]) * vx) / den, u = ((c[0] - a[0]) * uz - (c[1] - a[1]) * ux) / den; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + t * ux, a[1] + t * uz] : undefined; };
  const s = (x, z) => raw.mid.reduce((b, m) => (Math.hypot(m[0] - x, m[1] - z) < Math.hypot(b[0] - x, b[1] - z) ? m : b))[2];
  raw.cross = [];
  for (const w of osm.index.values()) {
    if (w.type !== 'way' || !w.tags?.highway || w.tags.tunnel === 'yes') continue;
    const p = geo.line(w); if (!p || p.length < 2) continue;
    for (let i = 1; i < p.length; i++) for (const [a, b, under] of segs) { const c = X(p[i - 1], p[i], a, b); if (c && (w.tags.bridge === 'yes' || under)) raw.cross.push([Math.round(s(...c) * 10) / 10, w.id]); }
  }
  raw.cross = raw.cross.filter(([v]) => v > -5 && v < raw.mid.at(-1)[2]).sort((a, b) => a[0] - b[0]);
  writeFileSync(RAW, JSON.stringify(raw)); console.log(raw.cross.map((c) => c.join(':')).join(' '));
} else if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { loadOsm, geometry } = await import('./osm.mjs'), { sample, dense } = await import('./heights1m.mjs');
  const osm = await loadOsm(), geo = geometry(osm.index), net = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
  const pieces = CUTTING.ways.map((id) => geo.line(osm.index.get(`way/${id}`))), line = pieces.flat().filter((p, i, all) => !i || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 0.01);
  const mid = dense(line, 2), portal = mid.find((p) => Math.hypot(p[0] - pieces[0].at(-1)[0], p[1] - pieces[0].at(-1)[1]) < 1.5)[2];
  const wanted = mid.filter((p) => p[2] >= portal - BEFORE);
  const near = (x, z, r) => wanted.some((p) => Math.abs(p[0] - x) < r && Math.abs(p[1] - z) < r && Math.hypot(p[0] - x, p[1] - z) < r);
  // Each track of the metro along the line, every metre, as the map has laid it.
  const tracks = [];
  for (const e of net.edges) {
    if (!e.third) continue;
    const p = []; for (let i = 0; i < e.p.length; i += 2) p.push([e.p[i], e.p[i + 1]]);
    const along = dense(p, 1), runs = [];
    for (const q of along) { const ok = near(q[0], q[1], 14); if (ok && (!runs.length || !runs.at(-1).open)) runs.push({ open: true, l: [] }); if (ok) runs.at(-1).l.push(q); else if (runs.length) runs.at(-1).open = false; }
    for (const r of runs) if (r.l.length > 4) tracks.push(r.l.map(([x, z]) => [x, z]));
  }
  // Across the line every 4 m, a point every metre; the land every 10 m within REACH of it.
  const across = [];
  for (let k = 0; k < wanted.length; k += 2) {
    const a = wanted[Math.max(0, k - 1)], b = wanted[Math.min(wanted.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
    for (let o = -ACROSS; o <= ACROSS; o++) across.push([wanted[k][0] + nx * o, wanted[k][1] + nz * o]);
  }
  const xs = wanted.map((p) => p[0]), zs = wanted.map((p) => p[1]), x0 = Math.floor((Math.min(...xs) - REACH) / 10) * 10, z0 = Math.floor((Math.min(...zs) - REACH) / 10) * 10;
  const nx = Math.ceil((Math.max(...xs) + REACH - x0) / 10) + 1, nz = Math.ceil((Math.max(...zs) + REACH - z0) / 10) + 1, land = [], coarse = wanted.filter((_, k) => k % 5 === 0);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * 10, z = z0 + j * 10; if (coarse.some((p) => Math.abs(p[0] - x) < REACH + 10 && Math.abs(p[1] - z) < REACH + 10 && Math.hypot(p[0] - x, p[1] - z) < REACH + 10)) land.push([x, z]); }
  console.log(`${tracks.reduce((n, t) => n + t.length, 0)} points on ${tracks.length} tracks, ${across.length} across, ${land.length} on the land`);
  // In parts of 2000, kept as they come, so that a lost connection does not lose the rest.
  const all = [...tracks.flat(), ...across, ...land], PART = `${RAW}.part`, got = existsSync(PART) ? JSON.parse(readFileSync(PART, 'utf8')) : [];
  for (let k = got.length; k < all.length; k += 2000) {
    for (let t = 0; ; t++) { try { got.push(...(await sample('dtm1', all.slice(k, k + 2000)))); break; } catch (e) { if (t === 5) throw e; console.log(`retrying at ${k}: ${e.message}`); await new Promise((r) => setTimeout(r, 5000)); } }
    writeFileSync(PART, JSON.stringify(got)); console.log(`${got.length} of ${all.length}`);
  }
  if (got.some((v) => typeof v !== 'number')) throw new Error(`${got.filter((v) => typeof v !== 'number').length} heights missing`);
  const r2 = (v) => Math.round(v * 100) / 100;
  let at = 0;
  const out = {
    source: 'Kartverket hoydedata.no dtm1 (CC BY 4.0), December 2026',
    mid: wanted.map(([x, z, s]) => [r2(x), r2(z), r2(s - portal)]),
    tracks: tracks.map((t) => t.map(([x, z]) => [r2(x), r2(z), r2(got[at++])])),
    across: { every: 2, from: -ACROSS, h: wanted.filter((_, k) => k % 2 === 0).map((_, k) => got.slice(at + k * (2 * ACROSS + 1), at + (k + 1) * (2 * ACROSS + 1)).map(r2)) },
    land: land.map(([x, z], k) => [x, z, r2(got[at + across.length + k])]),
  };
  writeFileSync(RAW, JSON.stringify(out)); unlinkSync(PART);
  console.log(`written to ${RAW}, ${(JSON.stringify(out).length / 1e6).toFixed(2)} MB`);
}

export const roaRaw = () => (existsSync(RAW) ? JSON.parse(readFileSync(RAW, 'utf8')) : undefined);

const raw = roaRaw();
/** How far either way of each metre the floor is opened (the bridges' humps taken out, as Kartverket fills the ground under a deck from its ends), and then averaged (the ballast and ditches). */
const OPEN = 30, MEAN = 5;
/** Over the land: the real ground counts fully within this many metres of the line, and fades into the map's over the next FADE. */
const FULL = 190, FADE = 60;
/** Along the line, the real ground fades in over this many metres past the start of the data and out before its end, where the bridges past Hovseter keep the map's land. */
const ENDS = 90;
/** Something over the tracks this much higher than their floor is a deck; walls stand where the real cutting is WALL deep or more (GAP, SHORT: see `walled`). */
const DECK = 3.5, WALL = 1.5, GAP = 20, SHORT = 12;
/** How far along the line past a deck's ends the land over the cutting is the deck's surface. */
const NEAR = 6;
/** And how far past them the walls go on at least, so that the track out in the open, which the map's 10 m grid of land meets, is clear of the deck. */
const PAST = 20;

/** The line and the metres along it: `locate` gives metres along from the portal, `d` to the right (as in metro.mjs) and `off` from it. */
function frame(mid) {
  const n = mid.length, x0 = Math.min(...mid.map((p) => p[0])) - 400, z0 = Math.min(...mid.map((p) => p[1])) - 400;
  const nx = Math.ceil((Math.max(...mid.map((p) => p[0])) + 400 - x0) / 20), nz = Math.ceil((Math.max(...mid.map((p) => p[1])) + 400 - z0) / 20);
  const nearest = new Int32Array(nx * nz); // for each 20 m cell, the nearest point of every fifth
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * 20 + 10, z = z0 + j * 20 + 10; let best = 0, bd = Infinity;
    for (let k = 0; k < n; k += 5) { const d = (mid[k][0] - x) ** 2 + (mid[k][1] - z) ** 2; if (d < bd) { bd = d; best = k; } }
    nearest[j * nx + i] = best;
  }
  return (x, z) => {
    const i = Math.floor((x - x0) / 20), j = Math.floor((z - z0) / 20);
    if (i < 0 || j < 0 || i >= nx || j >= nz) return undefined;
    const c = nearest[j * nx + i];
    let best;
    for (let k = Math.max(1, c - 25); k <= Math.min(n - 1, c + 25); k++) {
      const a = mid[k - 1], b = mid[k], ux = b[0] - a[0], uz = b[1] - a[1], l = Math.hypot(ux, uz) || 1e-9, t = Math.max(k > 1 ? 0 : -1e9, Math.min(k < n - 1 ? 1 : 1e9, ((x - a[0]) * ux + (z - a[1]) * uz) / (l * l)));
      const off = Math.hypot(x - a[0] - t * ux, z - a[1] - t * uz);
      if (off < (best?.off ?? Infinity)) best = { s: a[2] + t * (b[2] - a[2]), d: ((z - a[1]) * ux - (x - a[0]) * uz) / l, off };
    }
    return best;
  };
}

/** The real floor of the cutting along each track: Kartverket's heights opened over 2·OPEN metres, then a running mean over 2·MEAN + 1. */
function floors(tracks) {
  return tracks.map((t) => {
    const y = t.map((p) => p[2]), n = y.length, run = (f, v, w) => Float64Array.from(v, (_, k) => { let m = f === 'min' ? Infinity : -Infinity; for (let j = Math.max(0, k - w); j <= Math.min(n - 1, k + w); j++) m = Math[f](m, v[j]); return m; });
    const opened = run('max', run('min', y, OPEN), OPEN);
    return Float64Array.from(opened, (_, k) => { let s = 0, c = 0; for (let j = Math.max(0, k - MEAN); j <= Math.min(n - 1, k + MEAN); j++) { s += opened[j]; c++; } return s / c; });
  });
}

/**
 * Kartverket's floor of Røabanen's cutting and the ground beside it. `floor(s)` is the floor of the tracks at metres `s` along the line from
 * the portal at Volvat (the median of the tracks there), `beside(s)` the real ground just outside the walls, the lower side's, and `land` puts
 * the real ground under the map's heights: undefined where there is no data.
 */
export function roabanen() {
  if (!raw) return undefined;
  const locate = frame(raw.mid), clean = floors(raw.tracks), STEP = 2, s0 = raw.mid[0][2], n = Math.ceil((raw.mid.at(-1)[2] - s0) / STEP) + 1;
  // The floor by 2 m along the line: the median of the tracks within 12 m of it.
  const bins = Array.from({ length: n }, () => []);
  raw.tracks.forEach((t, i) => t.forEach(([x, z], k) => { const q = locate(x, z); if (q && q.off < 12) { const j = Math.round((q.s - s0) / STEP); if (j >= 0 && j < n) bins[j].push({ y: clean[i][k], d: q.d, raw: t[k][2] }); } }));
  const median = (l) => { const v = l.map((o) => o.y).sort((a, b) => a - b); return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : undefined; };
  const fl = bins.map(median);
  for (let j = 0; j < n; j++) if (fl[j] === undefined) { let a = j, b = j; while (a > 0 && fl[a] === undefined) a--; while (b < n - 1 && fl[b] === undefined) b++; fl[j] = fl[a] ?? fl[b]; }
  const lerp = (arr, s) => { const f = Math.max(0, Math.min(arr.length - 1.001, (s - s0) / STEP)), j = Math.floor(f); return arr[j] + (arr[j + 1] - arr[j]) * (f - j); };
  // Across, every 4 m: where the real cutting's edges are on either side of its tracks, and the ground just beyond them.
  const A = raw.across, rows = A.h.map((h, r) => {
    const s = raw.mid[r * A.every][2], f = lerp(fl, s), ds = bins[Math.round((s - s0) / STEP)].map((o) => o.d), lo = Math.min(-1, ...ds), hi = Math.max(1, ...ds);
    const at = (o) => h[Math.max(0, Math.min(h.length - 1, Math.round(o) - A.from))];
    const side = (dir, from) => { // first offset outwards past the tracks where the land is half way up, and the land 1 to 4 m beyond it
      const far = []; for (let o = from + dir * 6; Math.abs(o) <= -A.from; o += dir) far.push(at(o));
      const g = far.length ? far.sort((a, b) => a - b)[Math.floor(far.length / 2)] : at(from + dir * 3), depth = g - f;
      let edge = from + dir * 2.5;
      if (depth > 1.5) for (let o = from + dir; Math.abs(o) <= -A.from; o += dir) if (at(o) >= f + depth / 2) { edge = o; break; }
      const near = [1, 2, 3, 4].map((k) => at(edge + dir * k)).sort((a, b) => a - b);
      return { edge, g: (near[1] + near[2]) / 2 };
    };
    const l = side(-1, lo), rr = side(1, hi);
    return { s, L: l.edge, R: rr.edge, gl: l.g, gr: rr.g, bad: Math.min(...[-2, -1, 0, 1, 2].map((o) => at(lo + o)), ...[-2, -1, 0, 1, 2].map((o) => at(hi + o))) > f + 1 };
  });
  // What stands over the tracks (dom1): the road on a bridge, or on the ground over the short tunnel at Smestad. Each crossing of
  // OpenStreetMap's (`cross`) has its deck as far either way as dom1 stands DECK metres or more over the floor along the tracks.
  const over = Array.from({ length: n }, () => []);
  raw.tracks.forEach((t, i) => t.forEach(([x, z], k) => { const q = locate(x, z); if (q && q.off < 12) { const j = Math.round((q.s - s0) / STEP); if (j >= 0 && j < n) over[j].push({ y: raw.dom.tracks[i][k] }); } }));
  const top = over.map(median), high = (s) => { const j = Math.round((s - s0) / STEP); return top[j] !== undefined && top[j] - fl[j] > DECK; };
  const decks = [];
  for (const [c] of raw.cross ?? []) {
    let a = c, b = c; while (a > c - 30 && high(a - 1)) a -= 1; while (b < c + 30 && high(b + 1)) b += 1;
    const d = [Math.min(a, c - 2) - 1, Math.max(b, c + 2) + 1], joins = decks.find((q) => q[0] <= d[1] && d[0] <= q[1]);
    if (joins) { joins[0] = Math.min(joins[0], d[0]); joins[1] = Math.max(joins[1], d[1]); } else decks.push(d);
  }
  const decked = (s) => decks.some(([a, b]) => s >= a && s <= b);
  rows.forEach((r, r0) => {
    if (!decked(r.s)) return;
    const h = raw.dom.across[r0], ds = bins[Math.round((r.s - s0) / STEP)].map((o) => o.d), lo = Math.min(-1, ...ds), hi = Math.max(1, ...ds), v = [];
    for (let o = Math.floor(lo) - 1; o <= Math.ceil(hi) + 1; o++) v.push(h[Math.max(0, Math.min(h.length - 1, o - A.from))]);
    v.sort((x, y) => x - y);
    Object.assign(r, { deck: true, bad: false, gl: v[Math.floor(v.length / 2)], gr: v[Math.floor(v.length / 2)] });
  });
  // One surface for each deck: the lower quarter of its rows' that stand high enough (not the roof of the building at Hovseter).
  // Along the tracks every 2 m, so that a narrow footbridge between two rows is seen too.
  for (const d of decks) {
    const v = []; for (let j = Math.ceil((d[0] - s0) / STEP); j * STEP + s0 <= d[1]; j++) if (top[j] - fl[j] > DECK) v.push(top[j]);
    v.sort((x, y) => x - y); d.push(d[1] - d[0] > 16 ? v[Math.floor((v.length - 1) / 4)] : v.at(-1)); // a narrow one is seen best at its highest
    for (const r of rows) if (r.deck && r.s >= d[0] && r.s <= d[1] && d[2] !== undefined) r.gl = r.gr = d[2];
  }
  // Elsewhere, under a bridge of the tracks' own or a hump of Kartverket's, the rows take the nearest good ones'.
  rows.forEach((r, i) => { if (!r.bad) return; let a = i, b = i; while (a > 0 && rows[a].bad) a--; while (b < rows.length - 1 && rows[b].bad) b++; const g = rows[a].bad ? rows[b] : rows[b].bad || i - a <= b - i ? rows[a] : rows[b]; Object.assign(r, { L: g.L, R: g.R, gl: g.gl, gr: g.gr }); });
  // Walls where the real cutting is WALL deep or more on its lower side, and under the decks and PAST them; gaps under GAP metres closed, and pieces
  // shorter than SHORT left out.
  const walls = rows.map((r) => decks.some(([a, b]) => r.s > a - PAST && r.s < b + PAST) || Math.min(r.gl, r.gr) - lerp(fl, r.s) >= WALL), every = STEP * A.every;
  for (let i = 0; i < walls.length; i++) if (!walls[i] && i && walls[i - 1]) { let k = i; while (k < walls.length && !walls[k]) k++; if (k < walls.length && (k - i) * every < GAP) for (let j = i; j < k; j++) walls[j] = true; }
  for (let i = 0; i < walls.length; i++) if (walls[i] && (!i || !walls[i - 1])) { let k = i; while (k < walls.length && walls[k]) k++; if ((k - i) * every < SHORT) for (let j = i; j < k; j++) walls[j] = false; }
  const walled = (s) => { const i = Math.round((s - rows[0].s) / every); let lo = 0, hi = rows.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (rows[m].s <= s) lo = m; else hi = m; } return walls[Math.abs(rows[lo].s - s) < Math.abs(rows[hi].s - s) ? lo : hi] && i >= 0; };
  const row = (s) => {
    let lo = 0, hi = rows.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (rows[m].s <= s) lo = m; else hi = m; }
    const a = rows[lo], b = rows[hi], t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1))); return { L: a.L + (b.L - a.L) * t, R: a.R + (b.R - a.R) * t, gl: a.gl + (b.gl - a.gl) * t, gr: a.gr + (b.gr - a.gr) * t }; };
  /** Across the cutting, from its edge on the left to that on the right (and 3 m beyond), the ground beside it straight across, as if there were none. */
  const across = (q) => {
    const r = row(q.s); if (q.d < r.L - 3 || q.d > r.R + 3) return undefined;
    // On and near a deck its surface, so that the map's 10 m grid has it even over a narrow footbridge.
    const d = decks.find(([a, b, top]) => top !== undefined && q.s > a - NEAR && q.s < b + NEAR); if (d) return d[2];
    return r.gl + ((r.gr - r.gl) * Math.max(0, Math.min(1, (q.d - r.L) / (r.R - r.L || 1))));
  };
  // The land every 10 m, with what lies in the cutting taken as the ground beside it.
  const grid = new Map();
  for (const [x, z, h] of raw.land) { const q = locate(x, z), c = q && across(q); grid.set(`${x},${z}`, c ?? h); }
  const first = raw.mid[0][2], last = raw.mid.at(-1)[2];
  const real = (x, z) => {
    const q = locate(x, z);
    if (!q || q.off > FULL + FADE) return undefined;
    const w = Math.min(1, (FULL + FADE - q.off) / FADE, (q.s - first) / ENDS, (last - q.s) / ENDS);
    if (w <= 0) return undefined;
    const c = across(q);
    if (c !== undefined) return { h: c, w, q };
    const gx = Math.floor(x / 10) * 10, gz = Math.floor(z / 10) * 10, v = [[0, 0], [10, 0], [0, 10], [10, 10]].map(([a, b]) => grid.get(`${gx + a},${gz + b}`));
    if (v.includes(undefined)) return undefined;
    const u = (x - gx) / 10, t = (z - gz) / 10;
    return { h: (v[0] * (1 - u) + v[1] * u) * (1 - t) + (v[2] * (1 - u) + v[3] * u) * t, w, q };
  };
  /** Heights with the real ground round the cutting; near the open track beyond it banks stand close to the rails, as where the land is surveyed. */
  const land = (heights) => {
    const near = (x, z) => { const m = real(x, z); return m ? { h: m.h, w: m.w, rail: [3, 9], own: true } : heights.near?.(x, z); };
    return { ...heights, near, at(x, z) { const h = heights.at(x, z), m = real(x, z); return m ? h + (m.h - h) * m.w : h; } };
  };
  return { rails: realRails, walled, decks, floor: (s) => lerp(fl, s), beside: (s) => { const r = row(s); return Math.min(r.gl, r.gr); }, row, locate, land, rows, first, last, fl, bins };
}

/** The steepest the real line is along its tracks, by Kartverket's floor: 5.4 % over 50 m between Smestad and Makrellbekken. */
export const STEEP = 0.056;
/** Stations whose floor slopes less than this along the platform lie level; the slope of the rest is the real one. */
const LEVEL = 0.015;

/**
 * The rails along Røabanen by 2 m (`n` of them, `step` apart) as metro.mjs's `cutting` measures it: from the portal at `portal` metres on
 * as far as `stop`, before the bridges past Hovseter, they lie on Kartverket's floor (`real`, from roabanen()), level at the stations
 * (`level`) where the real ones nearly are, and no steeper than STEEP. Before the portal the tunnel keeps `want`, as it was solved, and past
 * `stop` the track keeps it too; either meets the floor at no more than `grade`. Gives the heights, which of them are Kartverket's, and
 * where that ends.
 */
export function realRails({ n, step, portal, stop, want, level, grade, real }) {
  const at = (j) => j * step, y = Float64Array.from(want), fixed = new Uint8Array(n), end = Math.min(stop, portal + real.last - 2);
  for (let j = 0; j < n; j++) if (at(j) >= portal && at(j) <= end) { y[j] = real.floor(at(j) - portal); fixed[j] = 1; }
  // Stations whose floor is nearly level lie level, and the floor either side is eased to meet them; the others lie on the real floor.
  for (let j = 0; j < n; j++) {
    if (!level[j] || (j && level[j - 1]) || !fixed[j]) continue;
    let k = j; while (k + 1 < n && level[k + 1] && fixed[k + 1]) k++;
    let sx = 0, sy = 0, sxx = 0, sxy = 0; const c = k - j + 1;
    for (let i = j; i <= k; i++) { sx += i; sy += y[i]; sxx += i * i; sxy += i * y[i]; }
    let slope = (c * sxy - sx * sy) / (c * sxx - sx * sx || 1); const mean = sy / c, mid = sx / c;
    if (Math.abs(slope / step) >= LEVEL) continue; // a station on a slope stays on the real floor
    slope = 0;
    const was0 = y[j], was1 = y[k];
    for (let i = j; i <= k; i++) y[i] = mean + slope * (i - mid);
    // Either side the difference fades out at no more than 0.5 % more than the floor's own grade.
    for (const [from, d, dir] of [[j, y[j] - was0, -1], [k, y[k] - was1, 1]]) {
      const len = Math.max(15, Math.abs(d) / 0.005);
      for (let i = from + dir, o = step; i >= 0 && i < n && o < len && fixed[i] && !level[i]; i += dir, o += step) y[i] += d * (1 - o / len);
    }
  }
  // No steeper than the real line: what is steeper on the floor is eased by drawing the two ends of each such step towards each other.
  for (let round = 0, steep = true; steep && round < 4000; round++) {
    steep = false;
    for (let j = 1; j < n; j++) {
      if (!fixed[j] || !fixed[j - 1]) continue;
      const d = y[j] - y[j - 1], over = Math.abs(d) - STEEP * step;
      if (over > 1e-4) { steep = true; y[j] -= (Math.sign(d) * over) / 2; y[j - 1] += (Math.sign(d) * over) / 2; }
    }
  }
  // Before the portal and past the end, the track as it was meets the floor at no more than `grade`, up or down.
  for (let round = 0; round < 3; round++) for (const dir of [1, -1]) for (let j = dir > 0 ? 1 : n - 2; j >= 0 && j < n; j += dir) {
    if (fixed[j] || j === 0) continue;
    const prev = y[j - dir], g = grade[j] * step;
    y[j] = Math.max(prev - g, Math.min(prev + g, y[j]));
  }
  return { y, fixed, end };
}

/**
 * The rails from the points west of Majorstuen to the portal at Volvat: they lie on the floor of a cutting at 49 m, go under Thaulows vei, and
 * climb a little through the tunnel. The 50 m grid has the hill beside them there, and laid by that they were up to 5 m too high, and Thaulows vei
 * on top of their tunnel 8 m too high. Kartverket's dtm1 along the tracks, x and metres above the sea; between the last two the tunnel climbs evenly.
 */
const VOLVAT = [[-1113, 50.3], [-1123, 50.0], [-1133, 49.65], [-1143, 49.3], [-1153, 48.95], [-1163, 48.65], [-1173, 48.6], [-1183, 48.95], [-1192, 49.4], [-1202, 49.95], [-1212, 50.4], [-1392, 52.65]];
/**
 * Those heights at each point of the metro's tracks there, for the solver to hold firmly. As far as x = -1130 the scenery's land lies some 0.9 m over
 * Kartverket's (`lift` in LEVELS, tools/metro.mjs), and so do they; from there they come down to it before the tunnel. The track from Frøen, north of
 * the other, comes in half a metre higher.
 */
export const volvatRails = (metro) => metro.flatMap((e) => e.xz.flatMap(([x, z]) => {
  if (x > VOLVAT[0][0] || x < VOLVAT.at(-1)[0] || z < -1662 || z > -1605) return [];
  const i = Math.max(1, VOLVAT.findIndex(([a]) => a <= x)), [a, p] = VOLVAT[i - 1], [b, q] = VOLVAT[i];
  return [[x, z, p + ((q - p) * (x - a)) / (b - a) + (z < -1649 && x > -1143 ? (0.55 * (x + 1143)) / 30 : 0), true]];
}));

/**
 * The tunnel at Volvat begins under the very edge of Thaulows vei on the map, so that the pavement would hang over the last of the open track: both
 * tracks go into it a sample (2 m) earlier. `nodes` are those of the metro, from `first` on in the list.
 */
export function volvatMouths(metro, nodes, first) {
  const r2 = (v) => Math.round(v * 100) / 100, count = (e) => e.xz.length - 1; let moved = 0;
  for (const open of metro) {
    if (open.tunnel) continue;
    for (const end of ['a', 'b']) {
      const [x, z] = open.xz.at(end === 'a' ? 0 : -1); if (Math.hypot(x + 1164, z + 1641.5) > 5) continue;
      const tube = metro.find((e) => e.tunnel && (e.a === open[end] || e.b === open[end])); if (!tube) continue;
      const gone = end === 'a' ? open.xz.shift() : open.xz.pop(), at = open.xz.at(end === 'a' ? 0 : -1), n = count(tube);
      if (tube.a === open[end]) tube.xz.unshift(at); else tube.xz.push(at);
      if (!gone) throw new Error('no open track at Volvat');
      for (const [e, k] of [[open, count(open)], [tube, n + 1]]) { e.xz = even(e.xz, k).pts.map(([a, b]) => [r2(a), r2(b)]); e.length = r2(even(e.xz, 1).length); }
      nodes[first + open[end]] = [...at]; moved++;
    }
  }
  if (moved !== 2) throw new Error(`the tunnel at Volvat has ${moved} tracks`);
}
