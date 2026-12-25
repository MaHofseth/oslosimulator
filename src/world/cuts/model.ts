/** Draws the cuttings and tunnels of cut.ts: walls, portals, railings, and the insides with their lamps. */
import { mark, railing, CONCRETE, type Works } from '../decks/model';
import { Deck, out, type Rail, type Station } from '../decks';
import { land, surface } from '../land';
import { Mesher, rgb, type RGB, type Vec } from '../mesh';
import type { Cut } from './cut';

const COPING = rgb('#b9b6ad'), DARK = rgb('#8d8a83');
/** Inside the tunnels colours are fixed, as if lit by their own lamps: neither sun nor clouds reach them, and the weather makes no difference. */
const INSIDE = { wall: '#8f8c84', roof: '#6d6b66', floor: '#5a5854' }, LAMPS = 9;
const WALL = 0.35; // thickness of what shows on top of a wall

/** Walls, mouths and insides of one cutting. `inner` takes the insides of tunnels. */
export function drawCut(to: Works, inner: Mesher, cut: Cut): void { const steps = cutting(to, inner, cut); while (!steps.next().done); }
/** The same a little at a time, for a long one. */
export function* cutting(to: Works, inner: Mesher, cut: Cut): Generator<void> {
  const { plan, deck } = cut, top = (x: number, z: number, y: number): number => surface(x, z, y), edge = (q: Station, side: number): number => (side < 0 ? -q.l : q.r);
  for (const { open, from, to: till, stations: l } of cut.parts) {
    if (!open) { tunnel(to, inner, cut, from, till, l); yield; continue; }
    for (const side of [-1, 1] as const) {
      const land = (q: Station): number => { const p = out(q, edge(q, side) + side * 0.2); return top(p[0], p[2], q.y); };
      for (let i = 1; i < l.length; i++) {
        if (i % 8 === 0) yield;
        // Its face is towards the middle, and what shows of its back above the ground away from it.
        const mid = (l[i - 1].s + l[i].s) / 2, flush = cut.carries(side, mid, top), bare = !cut.walled(side, mid);
        const [a, b] = side > 0 ? [l[i - 1], l[i]] : [l[i], l[i - 1]], A = land(a), B = land(b), w = (q: Station): number => edge(q, side);
        if (bare) { // no wall, but nothing to look through either: the land bends every 5 m, so in short pieces
          const n = Math.ceil(Math.abs(b.s - a.s)), at = Array.from({ length: n + 1 }, (_, k) => deck.at(a.s + ((b.s - a.s) * k) / n));
          const up = (q: Station): number => { const p = out(q, w(q)); return top(p[0], p[2], q.y) - q.y; };
          for (let k = 1; k <= n; k++) for (const [p, q] of [[at[k], at[k - 1]], [at[k - 1], at[k]]]) to.stone.quad(out(p, w(p), Math.min(0, up(p)) - 0.2), out(q, w(q), Math.min(0, up(q)) - 0.2), out(q, w(q), Math.max(0, up(q)) + 0.1), out(p, w(p), Math.max(0, up(p)) + 0.1), DARK);
          continue;
        }
        if (Math.max(Math.abs(A - a.y), Math.abs(B - b.y)) < 0.25) { // only the crack between floor and land is closed
          for (const [p, q, P, Q] of [[b, a, B, A], [a, b, A, B]] as const) to.stone.quad(out(p, w(p), Math.min(0, P - p.y) - 0.1), out(q, w(q), Math.min(0, Q - q.y) - 0.1), out(q, w(q), Math.max(0, Q - q.y)), out(p, w(p), Math.max(0, P - p.y)), DARK);
          continue;
        }
        const high = (q: Station, y: number): number => Math.max(y, q.y) - q.y + (flush ? -0.06 : 0.14), low = (q: Station, y: number): number => Math.min(y, q.y) - q.y - 0.5;
        to.stone.quad(out(b, w(b), -0.5), out(a, w(a), -0.5), out(a, w(a), high(a, A)), out(b, w(b), high(b, B)), CONCRETE);
        const o = side * WALL;
        to.stone.quad(out(a, w(a), high(a, A)), out(a, w(a) + o, high(a, A)), out(b, w(b) + o, high(b, B)), out(b, w(b), high(b, B)), COPING);
        to.stone.quad(out(a, w(a) + o, low(a, A)), out(b, w(b) + o, low(b, B)), out(b, w(b) + o, high(b, B)), out(a, w(a) + o, high(a, A)), DARK);
      }
      // A railing where one could fall down.
      const rail: Rail = plan.rail ?? 'bars';
      let run: Station[] = [];
      const end = (): void => { if (run.length > 1) along(to, run, rail, (q) => edge(q, side) + side * WALL / 2, (q) => Math.max(land(q), q.y) + 0.14); run = []; };
      for (const q of l) { if (land(q) - q.y > (rail === 'bars' ? 1.5 : 0.5) && cut.walled(side, q.s) && !cut.carries(side, q.s, top)) run.push(q); else end(); }
      end(); yield;
    }
  }
  sills(to, cut);
  for (const [a, b] of plan.covered) { if (a > 0.1) mouth(to, cut, a, 1); if (b < deck.length - 0.1) mouth(to, cut, b, -1); }
  yield;
  if (plan.kind === 'road') {
    const [middle, half, many = 2] = plan.lanes ?? [5.75, 3.6];
    for (const c of [-middle, middle]) { for (let k = 1; k < many; k++) mark(to, deck, { at: c + half * ((2 * k) / many - 1), dash: [3, 6], lift: 0.05 }); for (const e of [-half, half]) mark(to, deck, { at: c + e, w: 0.15, lift: 0.05 }); yield; }
    if (!plan.wall) railing(to, deck, 'guard', () => 0); else for (const p of cut.parts) if (p.open) railing(to, deck, 'guard', () => 0, p.from, p.to);
  }
}

/**
 * Where it comes out of the ground, what is left between floor and land is closed: the land as it lies just past the end, which is another
 * cutting's floor where the track goes straight on into that one.
 */
export function sills(to: Works, cut: Cut): void {
  const { deck, plan } = cut;
  for (const [s, way] of [[0, -1], [deck.length, 1]]) {
    const q = deck.at(s), at = (k: number): readonly [number, number, number] => {
      const o = -q.l + ((q.l + q.r) * k) / 6, p = out(q, o), up = cut.lean(s, o), past = land(p[0] + q.dx * way * 0.05, p[2] + q.dz * way * 0.05, q.y + up) - q.y; const top = Math.min(past, surface(p[0], p[2], q.y + up) - q.y);
      return [o, Math.min(up, past) - 0.1, Math.min(Math.max(up - (plan.lean ? 0.01 : 0), top), (plan.low?.(p[0], p[2]) ?? Infinity) - q.y)]; // as high as the higher of the two, or one sees the sky through the crack between them
    };
    if (way > 0 && plan.on) { // but for the tubes that go on there, which are higher than this one
      const wall = (a: number, b: number, low: number): void => { for (const [o, p] of [[a, b], [b, a]]) to.stone.quad(out(q, o, low), out(q, p, low), out(q, p, plan.clear + 2.4), out(q, o, plan.clear + 2.4), DARK); };
      // Between two of them stands a pier, this deep, as they need not begin side by side: the wall of the one that comes further out lies in it.
      const deep = 2.05, back = (o: number, y: number, by: number): Vec => { const p = out(q, o, y); return [p[0] - q.dx * by, p[1], p[2] - q.dz * by]; }, top = plan.clear + 0.1;
      const pier = (a: number, b: number): void => {
        to.stone.quad(back(b, -0.4, deep), back(a, -0.4, deep), back(a, top, deep), back(b, top, deep), DARK); to.stone.quad(back(a, -0.4, deep), back(b, -0.4, deep), back(b, top, deep), back(a, top, deep), DARK);
        for (const o of [a + 0.03, b - 0.03]) for (const [u, v] of [[0, deep], [deep, 0]]) to.stone.quad(back(o, -0.4, u), back(o, -0.4, v), back(o, top, v), back(o, top, u), DARK);
      };
      let o = -q.l; for (const [i, [a, b]] of plan.on.entries()) { wall(o, a, -0.1); if (i) pier(o, a); wall(a, b, plan.clear); o = b; } wall(o, q.r, -0.1); continue;
    }
    for (let k = 1; k <= 6; k++) for (const [a, b] of [[at(k - 1), at(k)], [at(k), at(k - 1)]]) to.stone.quad(out(q, a[0], a[1]), out(q, b[0], b[1]), out(q, b[0], b[2]), out(q, a[0], a[2]), DARK);
  }
}

/** A railing at heights of its own. */
function along(to: Works, l: Station[], kind: Rail, side: (q: Station) => number, y: (q: Station) => number): void {
  const p = l.map((q) => { const [x, , z] = out(q, side(q)); return [x, z, y(q)] as const; });
  if (Math.hypot(p[p.length - 1][0] - p[0][0], p[p.length - 1][1] - p[0][1]) < 1) return;
  railing(to, new Deck({ name: '', line: p, half: [0, 0], beam: 0 }), kind, () => 0);
}

/** The inside of a tunnel: floor, walls, roof and lamps, and a lid above it so that the sun stays out. */
function tunnel(to: Works, inner: Mesher, { plan }: Cut, from: number, till: number, l: readonly Station[]): void {
  const w = plan.inner, h = plan.clear, count = Math.max(1, Math.round((till - from) / LAMPS)), gap = (till - from) / count, lit = (s: number): number => {
    let k = 0.13; for (let i = 0; i < count; i++) k += 0.36 * Math.exp(-(((s - from - (i + 0.5) * gap) / 4) ** 2)); // under the lamps
    return Math.min(1, k + 0.35 * Math.exp(-Math.min(s - from, till - s) / 2.5)); // and near the mouths
  };
  const quad = (a: Vec, b: Vec, c: Vec, d: Vec, css: string, s: number, t: number): void => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n: Vec = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], long = Math.hypot(...n) || 1, [x, y, z] = [n[0] / long, n[1] / long, n[2] / long]; // which way it faces, for the grain
    const p: RGB = rgb(css, lit(s)), q: RGB = rgb(css, lit(t)), i = inner.vertex(...a, x, y, z, p); inner.vertex(...b, x, y, z, q); inner.vertex(...c, x, y, z, q); inner.vertex(...d, x, y, z, p); inner.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i], floor = plan.kind === 'tram' || plan.kind === 'rail' ? 0 : 0.01;
    quad(out(a, w, floor), out(b, w, floor), out(b, -w, floor), out(a, -w, floor), INSIDE.floor, a.s, b.s);
    quad(out(a, -w, h), out(b, -w, h), out(b, w, h), out(a, w, h), INSIDE.roof, a.s, b.s);
    quad(out(a, w, h), out(b, w, h), out(b, w, floor), out(a, w, floor), INSIDE.wall, a.s, b.s);
    quad(out(a, -w, floor), out(b, -w, floor), out(b, -w, h), out(a, -w, h), INSIDE.wall, a.s, b.s);
    if (plan.wall) for (const [p, q, o] of [[b, a, plan.wall], [a, b, -plan.wall]] as const) quad(out(q, o, h), out(p, o, h), out(p, o, floor), out(q, o, floor), INSIDE.wall, q.s, p.s); // between two tubes
    to.stone.quad(out(a, -w - 0.3, h + 0.06), out(a, w + 0.3, h + 0.06), out(b, w + 0.3, h + 0.06), out(b, -w - 0.3, h + 0.06), DARK);
    for (const [p, q, o] of [[a, b, w + 0.3], [b, a, -w - 0.3]] as const) to.stone.quad(out(p, o, -0.3), out(q, o, -0.3), out(q, o, h + 0.06), out(p, o, h + 0.06), DARK);
  }
}

/** Where a tunnel begins: the wall round its mouth, as high as the land above, with a railing on it. `way` is 1 if the tunnel lies ahead. */
function mouth(to: Works, cut: Cut, s: number, way: 1 | -1): void {
  const { plan, deck } = cut, road = cut.roofed(s, (x, z, y) => surface(x, z, y));
  const q = deck.at(s), w = plan.inner, [x, , z] = out(q, 0), l = Math.max(q.l, w + 0.35) + (plan.kind === 'tram' || plan.kind === 'rail' ? 0 : 0.1), r = Math.max(q.r, w + 0.35) + (plan.kind === 'tram' || plan.kind === 'rail' ? 0 : 0.1), behind = (o: number): number => { const p = out(q, o); return surface(p[0] + q.dx * way, p[2] + q.dz * way, q.y) - q.y; };
  const high = road === undefined ? Math.max(plan.clear + 0.3, behind(0), behind(-l), behind(r), surface(x, z, q.y) - q.y) + 0.3 : Math.max(plan.clear + 0.12, road - q.y - 0.06);
  // Corners of a flat piece of wall facing out of the tunnel, `back` for the side that shows above ground.
  const face = (a: number, b: number, lo: number, hi: number, f: number, back = false): void => {
    const p = (o: number, y: number): Vec => { const v = out(q, o, y); return [v[0] + q.dx * f, v[1], v[2] + q.dz * f]; }, [m, n] = (way > 0) !== back ? [a, b] : [b, a];
    to.stone.quad(p(m, lo), p(n, lo), p(n, hi), p(m, hi), CONCRETE);
  };
  const front = -0.06 * way, rear = 0.4 * way;
  face(-l, -w, -0.5, high, front); face(w, r, -0.5, high, front); face(-w, w, plan.clear, high, front); if (plan.wall) face(-plan.wall, plan.wall, -0.1, plan.clear, front);
  face(-l, r, plan.clear + 0.1, high, rear, true);
  const c = (o: number, f: number): Vec => { const v = out(q, o, high); return [v[0] + q.dx * f, v[1], v[2] + q.dz * f]; }, [n, f] = way > 0 ? [front, rear] : [rear, front];
  to.stone.quad(c(-l, n), c(r, n), c(r, f), c(-l, f), COPING);
  // The edges of the opening are as thick as the wall.
  const deep = (o: number, y0: number, y1: number, turn: boolean): void => { const a = out(q, o, y0), b = out(q, o, y1), g = (v: readonly number[], k: number): Vec => [v[0] + q.dx * k, v[1], v[2] + q.dz * k], [i, j] = turn ? [0, front] : [front, 0]; to.stone.quad(g(a, i), g(a, j), g(b, j), g(b, i), DARK); };
  deep(-w, -0.1, plan.clear, way < 0); deep(w, -0.1, plan.clear, way > 0);
  const a = out(q, -l, high), b = out(q, r, high), mid = (front + rear) / 2, at = (v: readonly number[]): [number, number, number] => [v[0] + q.dx * mid, v[2] + q.dz * mid, v[1]];
  if (high > 1.5 && road === undefined) railing(to, new Deck({ name: '', line: [at(a), at(b)], half: [0, 0], beam: 0 }), plan.rail ?? 'bars', () => 0);
}

/** Lamps in the roof of the tunnels. They are drawn apart from everything, in one bright colour. */
export function lampsIn(to: Works, cut: Cut): void {
  for (const [a, b] of cut.plan.covered) {
    const n = Math.max(1, Math.round((b - a) / LAMPS)), wide = cut.plan.kind !== 'path';
    for (let i = 0; i < n; i++) for (const side of wide ? [-1, 1] : [0]) { const q = cut.deck.at(a + ((i + 0.5) * (b - a)) / n), [x, y, z] = out(q, side * (cut.plan.inner - 0.45), cut.plan.clear - 0.1); to.lamp.box(x, y, z, q.dx, q.dz, 0.16, 0.07, 1.3, rgb('#ffffff')); }
  }
}
