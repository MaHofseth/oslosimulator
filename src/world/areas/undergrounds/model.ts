/**
 * What the stations under the middle of town look like, from photos: the halls dressed in each station's own colours over the tunnel's
 * tiles, and the ways up (plan.ts) with their stairs, escalators and mouths in the street. Shapes only; undergrounds.ts makes meshes of them.
 */
import { Kind, lamps } from '../../../shade/lamps';
import { rgb, type Mesher, type RGB, type Vec } from '../../mesh';
import { APRON, HEAD, PLATFORM, across, type Hall, type Point, type Style, type Underground, type Way } from './plan';

/** Meshers by material: `wall`, `steel` and `lamp` below ground, out of the sun; `stone`, `metal` and `glass` in the street. */
export interface Kit { wall: Mesher; steel: Mesher; lamp: Mesher; stone: Mesher; metal: Mesher; glass: Mesher }
/** Where the boards with names go: two-sided, their middle at (x, y, z), running along (dx, dz). */
export interface Signs { add(text: string, x: number, y: number, z: number, dx: number, dz: number, wide: number, high: number): void }

interface Look {
  wall: RGB; dado?: RGB; band?: RGB; ceiling: RGB; rib?: RGB; floor: RGB; steps: RGB;
  /** The false ceiling over the rails, and its kind. */
  up: number; roof: 'flat' | 'arch' | 'beams' | 'slats' | 'tubes';
  /** Pillars between the tracks, where there is room. */
  pillars?: RGB; cove?: RGB;
}
const c = (s: string): RGB => rgb(s);
const LOOKS: Record<Style, Look> = {
  // Light grey panels, a dark ceiling on cross beams with round lights.
  nationaltheatret: { wall: c('#d4d6d3'), dado: c('#5d6266'), ceiling: c('#2d3034'), rib: c('#3d4146'), floor: c('#8e8c86'), steps: c('#9a9890'), up: 4.9, roof: 'beams' },
  // Orange and red panels with a band of blue saw teeth, a blue dado, and an arched roof of corrugated metal on dark ribs.
  stortinget: { wall: c('#c4542f'), dado: c('#22365a'), band: c('#2d5aa0'), ceiling: c('#aeb3b5'), rib: c('#33383d'), floor: c('#7f8284'), steps: c('#8d8f8f'), up: 4.2, roof: 'arch' },
  // Warm stone and a flat dark ceiling of slats with lines of light, pillars between the tracks.
  jernbanetorget: { wall: c('#c8b597'), dado: c('#8c7a62'), ceiling: c('#38342f'), floor: c('#8f877a'), steps: c('#a39a8b'), up: 4.8, roof: 'slats', pillars: c('#bcae96') },
  // White tiles under a yellow cove.
  gronland: { wall: c('#eceeec'), ceiling: c('#dcdcd7'), floor: c('#8d8c88'), steps: c('#9b9a95'), up: 4.6, roof: 'flat', cove: c('#e2b13a') },
  // Brown panels, a black rough ceiling with tubes of light across.
  toyen: { wall: c('#8e5538'), dado: c('#4f3226'), ceiling: c('#1f1f1f'), floor: c('#7c7b78'), steps: c('#8b8a86'), up: 4.8, roof: 'tubes' },
};
const STEEL = c('#7f878b'), DARK = c('#2c2f32'), WOOD = c('#8a6a4b'), LIGHT = c('#ffffff'), GRANITE = c('#8c8d8b'), COPING = c('#a3a39e'), GLASS = c('#a8c2c4'), BLUE = c('#1c4f9c');
/** Half the width of a metro car and a little: nothing stands closer to the middle of a track. */
export const CLEAR = 1.75;

/** A flat four-cornered piece, seen from both sides (the materials are two-sided). */
const quad = (m: Mesher, a: Vec, b: Vec, d: Vec, e: Vec, col: RGB): void => m.quad(a, b, d, e, col);
function tri(m: Mesher, a: Vec, b: Vec, d: Vec, col: RGB): void {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  const i = m.vertex(...a, nx, ny, nz, col); m.vertex(...b, nx, ny, nz, col); m.vertex(...d, nx, ny, nz, col); m.idx.push(i, i + 1, i + 2);
}
/** Upright between two places on the ground, from y0 to y1. */
const upright = (m: Mesher, p: { x: number; z: number }, q: { x: number; z: number }, y0: number, y1: number, col: RGB): void => quad(m, [p.x, y0, p.z], [q.x, y0, q.z], [q.x, y1, q.z], [p.x, y1, p.z], col);

/** Everything of one station. */
export function station(u: Underground, name: string, kit: Kit, signs: Signs): void {
  const ways = u.ways.filter((w) => w.station === name);
  for (const h of u.halls) if (h.station === name) hall(h, ways, kit, signs);
  for (const w of ways) way(w, kit, signs);
}

/* --- The halls --- */

/** A place `o` metres from the middle of the track towards the hall's wall, at sample k (or between k and k + 1, by f). */
function off(h: Hall, k: number, o: number, f = 0): { x: number; z: number; y: number } {
  const a = h.track[k], b = h.track[Math.min(h.track.length - 1, k + 1)], [dx, dz] = h.dirs[k], [ex, ez] = h.dirs[Math.min(h.dirs.length - 1, k + 1)];
  const x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f, y = a.y + (b.y - a.y) * f, ux = dx + (ex - dx) * f, uz = dz + (ez - dz) * f, l = Math.hypot(ux, uz) || 1;
  return { x: x - (uz / l) * h.side * o, z: z + (ux / l) * h.side * o, y };
}

/** Pieces of the wall between samples k and k + 1, as from and to (0 to 1), with whether a door is in them. */
function pieces(h: Hall, k: number, ways: readonly Way[]): [number, number, Way | undefined][] {
  const a = h.wall[k], b = h.wall[k + 1], cuts: [number, number, Way][] = [];
  for (const w of ways) {
    const d = w.door, n = Math.abs((a.x - d.x) * d.nx + (a.z - d.z) * d.nz);
    if (n > 0.3) continue;
    const sa = (a.x - d.x) * d.tx + (a.z - d.z) * d.tz, sb = (b.x - d.x) * d.tx + (b.z - d.z) * d.tz;
    if (sa === sb) continue;
    const t0 = (-d.half - sa) / (sb - sa), t1 = (d.half - sa) / (sb - sa), lo = Math.max(0, Math.min(t0, t1)), hi = Math.min(1, Math.max(t0, t1));
    if (hi > lo) cuts.push([lo, hi, w]);
  }
  cuts.sort((p, q) => p[0] - q[0]);
  const out: [number, number, Way | undefined][] = []; let t = 0;
  for (const [lo, hi, w] of cuts) { if (lo > t) out.push([t, lo, undefined]); out.push([lo, hi, w]); t = hi; }
  if (t < 1) out.push([t, 1, undefined]);
  return out;
}

function hall(h: Hall, ways: readonly Way[], kit: Kit, signs: Signs): void {
  const look = LOOKS[h.style], W = h.wall, m = kit.wall, s = kit.steel, inner = h.w - 0.05, top = look.up, far = -h.far;
  const near = (p: { x: number; z: number }, by: number): boolean => ways.some((w) => Math.hypot(p.x - w.door.x, p.z - w.door.z) < w.door.half + by);
  for (let k = 0; k + 1 < W.length; k++) {
    if (!h.clear[k] || !h.clear[k + 1]) continue; // where another track comes in, the tunnel's own wall is left as it is
    const plat = (f: number) => h.track[k].y + (h.track[k + 1].y - h.track[k].y) * f + PLATFORM;
    // The wall's dress, but for the doors.
    for (const [f0, f1, w] of pieces(h, k, ways)) {
      const p = off(h, k, inner, f0), q = off(h, k, inner, f1), y0 = plat(f0), y1 = plat(f1), hp = h.track[k].y + (h.track[k + 1].y - h.track[k].y) * f0;
      const cap = hp + top + (look.roof === 'arch' ? 0 : 0.02);
      if (w) { quad(m, [p.x, w.door.y + HEAD, p.z], [q.x, w.door.y + HEAD, q.z], [q.x, cap, q.z], [p.x, cap, p.z], look.wall); continue; }
      quad(m, [p.x, y0 - 0.03, p.z], [q.x, y1 - 0.03, q.z], [q.x, cap, q.z], [p.x, cap, p.z], look.wall);
      const pd = off(h, k, inner - 0.02, f0), qd = off(h, k, inner - 0.02, f1);
      if (look.dado) quad(m, [pd.x, y0 - 0.03, pd.z], [qd.x, y1 - 0.03, qd.z], [qd.x, y1 + 0.9, qd.z], [pd.x, y0 + 0.9, pd.z], look.dado);
      if (look.band) {
        // Saw teeth of blue along the top of the wall, one to every metre or so.
        const n = Math.max(1, Math.round(Math.hypot(q.x - p.x, q.z - p.z) / 1.1));
        for (let i = 0; i < n; i++) {
          const a = off(h, k, inner - 0.02, f0 + ((f1 - f0) * i) / n), b = off(h, k, inner - 0.02, f0 + ((f1 - f0) * (i + 1)) / n), ya = plat(f0 + ((f1 - f0) * i) / n) + 2.35;
          tri(m, [a.x, ya, a.z], [b.x, ya, b.z], [(a.x + b.x) / 2, ya + 0.6, (a.z + b.z) / 2], look.band);
        }
      }
    }
    // The yellow cove at Grønland, between the wall and the ceiling.
    const hp0 = h.track[k].y, hp1 = h.track[k + 1].y;
    if (look.cove) { const a = off(h, k, inner, 0), b = off(h, k, inner, 1), d = off(h, k, inner - 0.7, 1), e = off(h, k, inner - 0.7, 0); quad(m, [a.x, hp0 + top - 0.55, a.z], [b.x, hp1 + top - 0.55, b.z], [d.x, hp1 + top, d.z], [e.x, hp0 + top, e.z], look.cove); }
    ceiling(h, k, look, kit, inner, far);
    // Behind the platform to the wall, as high as the platform: no ditch in between.
    { const o = Math.max(h.w - APRON, 1.75), a = off(h, k, o, 0), b = off(h, k, o, 1), d = off(h, k, h.w + 0.02, 1), e = off(h, k, h.w + 0.02, 0); quad(m, [a.x, hp0 + PLATFORM - 0.05, a.z], [b.x, hp1 + PLATFORM - 0.05, b.z], [d.x, hp1 + PLATFORM - 0.05, d.z], [e.x, hp0 + PLATFORM - 0.05, e.z], look.floor); }
    // Lamps every other sample or so, boards and benches along the wall.
    const at = h.s[k], mid = off(h, k, h.w - 2.4, 0.5), wall = off(h, k, inner - 0.08, 0.5), [dx, dz] = h.dirs[k];
    if (Math.floor(at / 8) !== Math.floor(h.s[k + 1] / 8)) lamps.add(mid.x, mid.y + top - 0.2, mid.z, { kind: Kind.tunnel, power: 0.8, reach: 1.3 });
    if (Math.floor((at + 12) / 24) !== Math.floor((h.s[k + 1] + 12) / 24) && !near(wall, 3) && k > 2 && k < W.length - 4) signs.add(h.station, wall.x, wall.y + PLATFORM + 2.25, wall.z, dx, dz, 3.4, 0.62);
    if (Math.floor(at / 24) !== Math.floor(h.s[k + 1] / 24) && !near(wall, 3.5) && k > 2 && k < W.length - 4) bench(s, off(h, k, inner - 0.3, 0.5), dx, dz, h.track[k].y + PLATFORM);
  }
}

function ceiling(h: Hall, k: number, look: Look, kit: Kit, inner: number, far: number): void {
  const m = kit.wall, y0 = h.track[k].y, y1 = h.track[k + 1].y, top = look.up;
  if (look.roof === 'arch') {
    // From the top of the wall over the tracks to a crown in the middle between them, under the tunnel's own ceiling.
    const N = 6, crown = 6.05, y = (i: number) => top + (crown - top) * Math.sin(((i / N) * Math.PI) / 2), o = (i: number) => inner + (far - inner) * (i / N);
    for (let i = 0; i < N; i++) {
      const a = off(h, k, o(i), 0), b = off(h, k, o(i), 1), d = off(h, k, o(i + 1), 1), e = off(h, k, o(i + 1), 0);
      quad(m, [a.x, y0 + y(i), a.z], [b.x, y1 + y(i), b.z], [d.x, y1 + y(i + 1), d.z], [e.x, y0 + y(i + 1), e.z], look.ceiling);
    }
    // A dark rib at every other sample.
    if (k % 2 === 0) for (let i = 0; i < N; i++) {
      const a = off(h, k, o(i), 0), e = off(h, k, o(i + 1), 0), [dx, dz] = h.dirs[k], r = 0.12;
      quad(kit.steel, [a.x - dx * r, y0 + y(i) - 0.08, a.z - dz * r], [a.x + dx * r, y0 + y(i) - 0.08, a.z + dz * r], [e.x + dx * r, y0 + y(i + 1) - 0.08, e.z + dz * r], [e.x - dx * r, y0 + y(i + 1) - 0.08, e.z - dz * r], look.rib!);
    }
    const l = off(h, k, inner - 2.6, 0), r = off(h, k, inner - 2.6, 1), yl = top + (crown - top) * Math.sin((((inner - (inner - 2.6)) / (inner - far)) * Math.PI) / 2) - 0.12;
    strip(kit.lamp, l, r, y0 + yl, y1 + yl, 0.14);
    return;
  }
  const a = off(h, k, inner, 0), b = off(h, k, inner, 1), d = off(h, k, far, 1), e = off(h, k, far, 0);
  quad(m, [a.x, y0 + top, a.z], [b.x, y1 + top, b.z], [d.x, y1 + top, d.z], [e.x, y0 + top, e.z], look.ceiling);
  const [dx, dz] = h.dirs[k];
  if (look.roof === 'beams' && k % 2 === 0) {
    // Beams across, with a round light between each two over the platform.
    const r = 0.16, low = 0.32;
    quad(kit.steel, [a.x - dx * r, y0 + top - low, a.z - dz * r], [a.x + dx * r, y0 + top - low, a.z + dz * r], [e.x + dx * r, y0 + top - low, e.z + dz * r], [e.x - dx * r, y0 + top - low, e.z - dz * r], look.rib!);
    for (const s of [-1, 1]) { const p = (o: number): Vec => { const q = off(h, k, o, 0); return [q.x + dx * r * s, y0 + top - (o === inner || o === far ? 0 : low), q.z + dz * r * s]; }; quad(kit.steel, p(inner), p(far), [p(far)[0], y0 + top, p(far)[2]], [p(inner)[0], y0 + top, p(inner)[2]], look.rib!); }
    for (const o of [inner - 1.4, inner - 3.6]) { const q = off(h, k, o, 0.5); kit.lamp.box(q.x, q.y + top - 0.04, q.z, dx, dz, 0.34, 0.03, 0.34, LIGHT); }
  }
  if (look.roof === 'slats') {
    // Long lines of light between the slats.
    for (const o of [inner - 1.2, inner - 3.4, 0]) strip(kit.lamp, off(h, k, o, 0), off(h, k, o, 1), y0 + top - 0.02, y1 + top - 0.02, 0.1);
    for (const o of [inner - 2.3, -0.9]) strip(kit.steel, off(h, k, o, 0), off(h, k, o, 1), y0 + top - 0.03, y1 + top - 0.03, 0.5, look.dado!);
  }
  if (look.roof === 'flat') strip(kit.lamp, off(h, k, inner - 2, 0), off(h, k, inner - 2, 1), y0 + top - 0.02, y1 + top - 0.02, 0.22);
  if (look.roof === 'tubes' && k % 2 === 0) {
    const p = off(h, k, inner - 0.5, 0), q = off(h, k, Math.max(far, inner - 6), 0), r = 0.06;
    quad(kit.lamp, [p.x - dx * r, y0 + top - 0.05, p.z - dz * r], [p.x + dx * r, y0 + top - 0.05, p.z + dz * r], [q.x + dx * r, y0 + top - 0.05, q.z + dz * r], [q.x - dx * r, y0 + top - 0.05, q.z - dz * r], LIGHT);
  }
  // Pillars on the line between the tracks, if they leave the cars room.
  if (look.pillars && h.far - 0.18 >= CLEAR && k % 4 === 1) { const q = off(h, k, far, 0.5); kit.wall.box(q.x, y0 - 0.4, q.z, dx, dz, 0.36, top + 0.4, 0.36, look.pillars); }
}

/** A narrow strip along from p to q, flat, `wide` across, at heights ya and yb. */
function strip(m: Mesher, p: { x: number; z: number }, q: { x: number; z: number }, ya: number, yb: number, wide: number, col: RGB = LIGHT): void {
  const ux = q.x - p.x, uz = q.z - p.z, l = Math.hypot(ux, uz) || 1, nx = (-uz / l) * wide * 0.5, nz = (ux / l) * wide * 0.5;
  quad(m, [p.x + nx, ya, p.z + nz], [q.x + nx, yb, q.z + nz], [q.x - nx, yb, q.z - nz], [p.x - nx, ya, p.z - nz], col);
}

function bench(m: Mesher, p: { x: number; z: number }, dx: number, dz: number, y: number): void {
  m.box(p.x, y + 0.42, p.z, dx, dz, 0.42, 0.06, 1.8, WOOD);
  for (const f of [-0.7, 0.7]) m.box(p.x + dx * f, y, p.z + dz * f, dx, dz, 0.36, 0.42, 0.07, DARK);
}

/* --- The ways up --- */

const P = (p: Point, y = p.y): Vec => [p.x, y, p.z];

function way(w: Way, kit: Kit, signs: Signs): void {
  const look = LOOKS[w.style], half = w.wide / 2, { leg: ol, t: ot } = w.open, street = w.mouth.street;
  for (let i = 0; i < w.legs.length; i++) {
    const l = w.legs[i], run = Math.hypot(l.b.x - l.a.x, l.b.z - l.a.z);
    // Floor, steps or escalator.
    if (l.kind === 'walk') quad(i > ol || (i === ol && ot === 0) ? kit.stone : kit.wall, P(w.left[i]), P(w.right[i]), P(w.right[i + 1]), P(w.left[i + 1]), i >= ol ? GRANITE : look.floor);
    else steps(w, i, kit, look);
    // Sides and ceiling: closed below the slab, then open, the sides up to the street.
    const cut = i < ol ? 1 : i === ol ? ot : 0;
    for (const side of [w.left, w.right]) {
      const a = side[i], b = side[i + 1], mid = { x: a.x + (b.x - a.x) * cut, z: a.z + (b.z - a.z) * cut, y: a.y + (b.y - a.y) * cut };
      if (cut > 0) quad(kit.wall, P(a, a.y - 0.25), P(mid, mid.y - 0.25), P(mid, mid.y + HEAD), P(a, a.y + HEAD), look.wall);
      if (cut < 1) quad(kit.stone, P(mid, mid.y - 0.25), P(b, b.y - 0.25), P(b, street + 0.02), P(mid, street + 0.02), GRANITE);
    }
    if (cut > 0) {
      const lf = w.left[i], rf = w.right[i], lh = mix(lf, w.left[i + 1], cut), rh = mix(rf, w.right[i + 1], cut);
      quad(kit.wall, P(lf, lf.y + HEAD), P(rf, rf.y + HEAD), P(rh, rh.y + HEAD), P(lh, lh.y + HEAD), look.ceiling);
      const a = across(w, i, 0, 0), b = across(w, i, cut, 0);
      strip(kit.lamp, a, b, a.y + HEAD - 0.02, b.y + HEAD - 0.02, 0.16);
      for (let s = 3; s < run * cut; s += 7) { const p = across(w, i, s / run, 0); lamps.add(p.x, p.y + HEAD - 0.15, p.z, { kind: Kind.tunnel, power: 0.7, reach: 1.1 }); }
    }
  }
  // The reveal of the door, through the dress on the hall's wall.
  for (const side of [w.left, w.right]) { const a = side[0], b = { x: a.x - w.door.nx * 0.12, z: a.z - w.door.nz * 0.12, y: a.y }; quad(kit.wall, P(b, a.y - 0.05), P(a, a.y - 0.05), P(a, a.y + HEAD), P(b, a.y + HEAD), look.wall); }
  { const a = w.left[0], b = w.right[0], n = (p: Point, up: number): Vec => [p.x - w.door.nx * 0.12, p.y + up, p.z - w.door.nz * 0.12]; quad(kit.wall, P(a, a.y + HEAD), P(b, b.y + HEAD), n(b, HEAD), n(a, HEAD), look.wall); quad(kit.wall, P(a), P(b), n(b, 0), n(a, 0), look.floor); }
  // Where it opens up: the wall over the ceiling's end, up to the street.
  if (ol < w.legs.length) {
    const p = across(w, ol, ot, half), q = across(w, ol, ot, -half);
    quad(kit.stone, P(p, p.y + HEAD), P(q, q.y + HEAD), P(q, street + 0.02), P(p, street + 0.02), GRANITE);
  }
  mouth(w, kit, signs);
}

const mix = (p: Point, q: Point, t: number): Point => ({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t, y: p.y + (q.y - p.y) * t });

/** The treads and risers of stairs, or of an escalator with its handrails, as the walker climbs them (plan.ts, rise). */
function steps(w: Way, i: number, kit: Kit, look: Look): void {
  const l = w.legs[i], n = l.n, up = (l.b.y - l.a.y) / n, half = w.wide / 2, esc = l.kind === 'escalator', open = i > w.open.leg || (i === w.open.leg && w.open.t < 0.5);
  const m = esc ? kit.steel : open ? kit.stone : kit.wall, col = esc ? c('#55595c') : open ? GRANITE : look.steps;
  for (let j = 0; j < n; j++) {
    const y = l.a.y + (j + 1) * up, a = across(w, i, j / n, half), b = across(w, i, j / n, -half), d = across(w, i, (j + 1) / n, -half), e = across(w, i, (j + 1) / n, half);
    quad(m, [a.x, y - up, a.z], [b.x, y - up, b.z], [b.x, y, b.z], [a.x, y, a.z], col);
    quad(m, [a.x, y, a.z], [b.x, y, b.z], [d.x, y, d.z], [e.x, y, e.z], col);
  }
  if (!esc) { handrail(w, i, half - 0.06, kit.steel); handrail(w, i, 0.06 - half, kit.steel); return; }
  // Two escalators and fixed stairs between, apart by the balustrades, with black handrails on top.
  for (const o of [half - 0.08, half / 3, -half / 3, 0.08 - half]) {
    const a = across(w, i, 0, o), b = across(w, i, 1, o), lift = 0.1, high = 1.0, ux = b.x - a.x, uz = b.z - a.z, d = Math.hypot(ux, uz) || 1, nx = (-uz / d) * 0.06, nz = (ux / d) * 0.06;
    for (const s of [-1, 1]) quad(kit.steel, [a.x + nx * s, a.y + lift, a.z + nz * s], [b.x + nx * s, b.y + lift, b.z + nz * s], [b.x + nx * s, b.y + high, b.z + nz * s], [a.x + nx * s, a.y + high, a.z + nz * s], c('#9aa3a6'));
    strip(kit.steel, a, b, a.y + high + 0.01, b.y + high + 0.01, 0.14, DARK);
  }
}

function handrail(w: Way, i: number, o: number, m: Mesher): void {
  const a = across(w, i, 0, o), b = across(w, i, 1, o);
  strip(m, a, b, a.y + 0.95, b.y + 0.95, 0.06, STEEL);
}

/** The top of a way, where it meets the street. */
function mouth(w: Way, kit: Kit, signs: Signs): void {
  const { leg, t } = w.open, n = w.legs.length, street = w.mouth.street, half = w.wide / 2;
  if (leg >= n) return;
  // The outline round the opening: from its back, along both sides, to the top of the way.
  const line = (o: number): { x: number; z: number }[] => { const pts = [across(w, leg, t, o)]; for (let i = leg + 1; i <= n; i++) pts.push(i < n ? across(w, i, 0, o) : across(w, n - 1, 1, o)); return pts; };
  const left = line(half + 0.15), right = line(-half - 0.15), endL = left[left.length - 1], endR = right[right.length - 1];
  const end = across(w, n - 1, 1, 0), l = w.legs[n - 1], ux = l.b.x - l.a.x, uz = l.b.z - l.a.z, d = Math.hypot(ux, uz) || 1, fx = ux / d, fz = uz / d;
  // Coping along the sides and the back.
  for (const side of [left, right]) for (let i = 1; i < side.length; i++) strip(kit.stone, side[i - 1], side[i], street + 0.08, street + 0.08, 0.3, COPING);
  strip(kit.stone, left[0], right[0], street + 0.08, street + 0.08, 0.3, COPING);
  for (const side of [left, right]) for (let i = 1; i < side.length; i++) upright(kit.stone, side[i - 1], side[i], street - 0.3, street + 0.08, COPING);
  upright(kit.stone, left[0], right[0], street - 0.3, street + 0.08, COPING);
  if (w.mouth.kind === 'open') {
    // Glass railings on three sides, on steel posts, with a rail on top.
    const fence = (pts: { x: number; z: number }[]): void => {
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        upright(kit.glass, a, b, street + 0.15, street + 1.05, GLASS);
        strip(kit.metal, a, b, street + 1.1, street + 1.1, 0.07, STEEL);
        const len = Math.hypot(b.x - a.x, b.z - a.z), k = Math.max(1, Math.round(len / 1.6));
        for (let j = 0; j <= k; j++) { const p = { x: a.x + ((b.x - a.x) * j) / k, z: a.z + ((b.z - a.z) * j) / k }; kit.metal.post(p.x, street, p.z, 0.03, 1.1, STEEL, 4); }
      }
    };
    fence(left); fence(right); fence([left[0], right[0]]);
    if (w.mouth.roof) {
      // A glass canopy over the stairs on four posts.
      const corners = [left[0], right[0], endR, endL];
      for (const p of corners) kit.metal.post(p.x, street, p.z, 0.06, 3.1, STEEL, 6);
      quad(kit.glass, [left[0].x, street + 3.1, left[0].z], [right[0].x, street + 3.1, right[0].z], [endR.x, street + 3.1, endR.z], [endL.x, street + 3.1, endL.z], GLASS);
      for (const [a, b] of [[left[0], endL], [right[0], endR]] as const) strip(kit.metal, a, b, street + 3.08, street + 3.08, 0.12, STEEL);
    }
  } else {
    // A house over the top of the way: glass at Grønland and Tøyen, stone at Nationaltheatret, open at the top end.
    const glass = w.mouth.kind === 'pavilion', H = glass ? 2.9 : 3.3, m = glass ? kit.glass : kit.stone, col = glass ? GLASS : GRANITE;
    const L = left, R = right;
    for (const side of [L, R]) for (let i = 1; i < side.length; i++) upright(m, side[i - 1], side[i], street, street + H, col);
    upright(m, L[0], R[0], street, street + H, col);
    for (const p of [L[0], R[0], endL, endR]) kit.metal.post(p.x, street, p.z, 0.07, H + 0.1, glass ? STEEL : GRANITE, 6);
    // The roof: a low barrel of glass on steel at Grønland, flat elsewhere.
    const lift = glass ? 0.6 : 0.15, N = glass ? 4 : 1;
    for (let k = 0; k < N; k++) {
      const s0 = k / N, s1 = (k + 1) / N, y = (s: number) => street + H + lift * Math.sin(s * Math.PI), p = (s: number, a: { x: number; z: number }, b: { x: number; z: number }): Vec => [a.x + (b.x - a.x) * s, y(s), a.z + (b.z - a.z) * s];
      quad(glass ? kit.glass : kit.stone, p(s0, L[0], R[0]), p(s1, L[0], R[0]), p(s1, endL, endR), p(s0, endL, endR), glass ? GLASS : GRANITE);
    }
    for (const [a, b] of [[L[0], endL], [R[0], endR]] as const) strip(kit.metal, a, b, street + H, street + H, 0.16, glass ? STEEL : GRANITE);
    // The blue band with the station's name over the way in.
    const mid = { x: (endL.x + endR.x) / 2 + fx * 0.08, z: (endL.z + endR.z) / 2 + fz * 0.08 };
    signs.add(w.station, mid.x, street + H - 0.35, mid.z, -fz, fx, Math.min(w.wide + 0.2, 3.6), 0.6);
    upright(kit.metal, endL, endR, street + H - 0.7, street + H, BLUE);
  }
  // The round T on its post beside the top of the way, a step out in front.
  const p = { x: endR.x + (endR.x - end.x) * 0.4 + fx * 1.2, z: endR.z + (endR.z - end.z) * 0.4 + fz * 1.2 };
  kit.metal.post(p.x, street, p.z, 0.05, 2.9, STEEL, 6);
  signs.add('T', p.x, street + 3.2, p.z, fx, fz, 0.8, 0.8);
}
