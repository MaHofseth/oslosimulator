/** Draws Akerselva: its water, the walls and edges of its banks, its falls, and the bridges over it with the figures on Ankerbrua. */
import { RIVER as VATERLAND } from '../gronland/plan';
import { Deck, KERB, out, type Station } from '../../decks';
import { CONCRETE, drawDeck, railing, type Works } from '../../decks/model';
import { rgb, type Mesher, type RGB, type Vec } from '../../mesh';
import { BENDS, DEEP, FALL, aside, bank, beside, type Bend, type Bridge } from './plan';
import { ENDS } from './survey';

const GRANITE = ['#8e8a82', '#99948b', '#85827c', '#a19c92'].map((c) => rgb(c)), COPING = rgb('#aaa59b'), DARK = rgb('#4a4843');
/** How high the edge stones of a low bank stand over the grass. */
const EDGING = 0.18;
const WATER = rgb('#34453f'), FOAM = rgb('#e6ebe8'), BRONZE = rgb('#5b5a44'), PATINA = rgb('#4f6658');

/** A quad turned so that it faces `toward`. */
function facing(m: Mesher, a: Vec, b: Vec, c: Vec, d: Vec, toward: Vec, color: RGB): void {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  if (n[0] * toward[0] + n[1] * toward[1] + n[2] * toward[2] >= 0) m.quad(a, b, c, d, color); else m.quad(d, c, b, a, color);
}
const top = (x: number, z: number, near: number): number => bank(x, z, near);

/**
 * The water from bend `from` to bend `to`, five strips wide. Its uv are metres along the course and across it, and the fourth colour says how
 * white it runs: water.ts makes ripples and foam of them.
 */
export function waterOf(m: Mesher, from: number, to: number): void {
  const across = [-1, -0.5, 0, 0.5, 1];
  const white = (i: number): number => { const up = BENDS[Math.max(0, i - 1)].water - BENDS[i].water, down = BENDS[i].water - BENDS[Math.min(BENDS.length - 1, i + 1)].water; return Math.max(0, Math.min(1, (Math.max(up, down * 0.6) - FALL * 0.4) / 1.2)); };
  let first = -1;
  for (let i = from; i <= to; i++) {
    const b = BENDS[i], f = white(i), c: RGB = [0, 1, 2].map((k) => Math.round(WATER[k] + (FOAM[k] - WATER[k]) * f)) as unknown as RGB;
    const row = m.count;
    for (const a of across) {
      const o = a < 0 ? a * b.l : a * b.r, [x, z] = aside(b, o);
      m.vertex(x, b.water, z, 0, 1, 0, c, Math.round(f * 255), b.s, o);
    }
    if (first >= 0) for (let k = 0; k < across.length - 1; k++) m.idx.push(first + k, first + k + 1, row + k, first + k + 1, row + k + 1, row + k); // facing up
    first = row;
  }
}

/** Whether a place by the edge lies under one of the bridges. */
const under = (decks: readonly Deck[], x: number, z: number): boolean => decks.some((d) => d.find(x, z, d.beam + 0.6));

/**
 * The edges of the banks from bend `from` to `to`: a wall of granite from the bed up to the land, with a coping and an iron railing where it
 * stands high over the water as a quay, and only a low edge of stones where the bank slopes down to it.
 */
export function banks(w: Works, from: number, to: number, decks: readonly Deck[]): void {
  for (const side of [-1, 1] as const) {
    const edge = (b: Bend): [number, number] => aside(b, side * (side < 0 ? b.l : b.r));
    const land = (b: Bend): number => { const [x, z] = edge(b), [u, v] = aside(b, side * ((side < 0 ? b.l : b.r) + 0.2)); return Math.max(top(u, v, side < 0 ? b.edgeL : b.edgeR), top(x, z, b.water)); };
    let rail: Vec[] = [];
    const end = (): void => { if (rail.length > 1) ironRail(w, rail); rail = []; };
    for (let i = Math.max(1, from); i <= to; i++) {
      const a = BENDS[i - 1], b = BENDS[i], [ax, az] = edge(a), [bx, bz] = edge(b), A = land(a), B = land(b);
      // The face looks in over the water: to the left of the course that is to the right of it.
      const into: Vec = [b.dz * side, 0, -b.dx * side], c = GRANITE[(i * 7 + (side > 0 ? 3 : 0)) % GRANITE.length];
      // A low bank has a row of edge stones as high as a kerb, so that one sees what stops the van there.
      const quay = Math.min(A - a.water, B - b.water) > 1.3, lift = quay ? 0.12 : EDGING;
      facing(w.stone, [ax, a.water - DEEP - 0.3, az], [bx, b.water - DEEP - 0.3, bz], [bx, B + lift, bz], [ax, A + lift, az], into, c);
      { // on top a coping as wide as the wall, or the edge stones
        const o = side * (quay ? 0.45 : 0.3), [px, pz] = aside(a, side * ((side < 0 ? a.l : a.r)) + o), [qx, qz] = aside(b, side * ((side < 0 ? b.l : b.r)) + o);
        const foot = quay ? 0.4 : 0.1 + Math.max(0, A - top(px, pz, A), B - top(qx, qz, B)), face = quay ? COPING : GRANITE[(i * 5 + (side > 0 ? 1 : 0)) % GRANITE.length];
        facing(w.stone, [ax, A + lift, az], [bx, B + lift, bz], [qx, B + lift, qz], [px, A + lift, pz], [0, 1, 0], COPING);
        facing(w.stone, [px, A - foot, pz], [qx, B - foot, qz], [qx, B + lift, qz], [px, A + lift, pz], [-into[0], 0, -into[2]], face);
      }
      // Where one could fall far, a railing; not under the bridges, nor where Grønland has its own along Vaterlandsparken.
      const high = Math.min(A - a.water, B - b.water) > 1.8, own = bz > VATERLAND.z[0] && bz < VATERLAND.z[1] && bx > VATERLAND.x[0] && bx < VATERLAND.x[1];
      if (high && quay && !own && !under(decks, ax, az) && !under(decks, bx, bz)) { const [px, pz] = aside(b, side * ((side < 0 ? b.l : b.r) + 0.22)); if (!rail.length) { const [sx, sz] = aside(a, side * ((side < 0 ? a.l : a.r) + 0.22)); rail.push([sx, A + lift, sz]); } rail.push([px, B + lift, pz]); }
      else end();
    }
    end();
  }
}

/** A railing of dark iron along points at the foot of its posts. */
function ironRail(w: Works, p: readonly Vec[]): void {
  railing(w, new Deck({ name: '', line: p.map(([x, y, z]) => [x, z, y - KERB] as const), half: [0, 0], beam: 0 }), 'bars', () => 0);
}

/** The falls: a sill of stone across the river at the top of each, just under the water. */
export function falls(w: Works, from: number, to: number): void {
  for (let i = Math.max(1, from); i <= to; i++) {
    const a = BENDS[i - 1], b = BENDS[i];
    if (a.water - b.water <= FALL) continue;
    const [x, z] = aside(a, (a.r - a.l) / 2);
    w.stone.box(x, a.water - 0.6, z, a.dx, a.dz, a.l + a.r + 0.4, 0.55, 0.7, DARK);
  }
}

/** The two ends: a wall across under Sannerbrua, and the mouth of the culvert at Vaterland, which is dark inside. */
export function ends(w: Works): void {
  for (const [b, way, land] of [[BENDS[0], -1, ENDS[0]], [BENDS[BENDS.length - 1], 1, ENDS[1]]] as const) {
    const l = aside(b, -b.l - 0.3), r = aside(b, b.r + 0.3), floor = b.water - DEEP - 0.3, into: Vec = [-b.dx * way, 0, -b.dz * way];
    facing(w.stone, [l[0], floor, l[1]], [r[0], floor, r[1]], [r[0], land + 0.1, r[1]], [l[0], land + 0.1, l[1]], into, GRANITE[1]);
    if (way < 0) continue;
    // The culvert's mouth: a low arch over the water, black inside.
    const n = 10, span = (b.l + b.r) * 0.42, mid = (b.r - b.l) / 2, rise = Math.min(1.9, land - b.water - 0.3);
    for (let k = 0; k < n; k++) {
      const p = (t: number): Vec => { const a = Math.PI * t, [x, z] = aside(b, mid - Math.cos(a) * span); return [x - b.dx * 0.05, b.water - 0.05 + Math.sin(a) * rise, z - b.dz * 0.05]; };
      const q = (t: number): Vec => { const [x, z] = aside(b, mid - Math.cos(Math.PI * t) * span); return [x - b.dx * 0.05, b.water - 0.05, z - b.dz * 0.05]; };
      facing(w.stone, q(k / n), q((k + 1) / n), p((k + 1) / n), p(k / n), into, rgb('#141414'));
    }
  }
}

// ---------- bridges ----------
/** Where a line along a bridge, `side` metres to the right of its middle, is over the water, in metres along it; and the water's height under it. */
function over(d: Deck, side = 0): { a: number; b: number; water: number } | undefined {
  let a: number | undefined, b = 0, water = Infinity;
  for (let s = 0; s <= d.length; s += 0.5) { const [x, , z] = out(d.at(s), side), f = beside(x, z); if (f && f.out < 0) { a ??= s; b = s; water = Math.min(water, f.water); } }
  return a === undefined ? undefined : { a: Math.max(0, a - 0.4), b: Math.min(d.length, b + 0.4), water };
}

/** A bridge of stone: an arch over the water between faces of granite, a parapet on both sides, and the road on top. */
function arch(w: Works, d: Deck, bridge: Bridge): void {
  const middle = over(d); if (!middle) return;
  const nybrua = bridge.name === 'Nybrua', half = nybrua ? 10.94 : bridge.half, face = half + (nybrua ? 0.15 : d.beam);
  // Each face has its arch where the water is under it, as the river does not cross square to the bridge.
  const arches = ([-1, 1] as const).map((side) => {
    const span = over(d, side * face) ?? middle, spring = Math.min(span.water, middle.water) + 0.5, mid = (span.a + span.b) / 2, h = (span.b - span.a) / 2;
    const crown = Math.min(...[0.3, 0.5, 0.7].map((f) => d.at(span.a + (span.b - span.a) * f).y)) - 0.75;
    return { span, spring, curve: (s: number): number => (s <= span.a || s >= span.b ? spring : spring + (crown - spring) * Math.sqrt(Math.max(0, 1 - ((s - mid) / h) ** 2))) };
  });
  const n = Math.max(8, Math.ceil((middle.b - middle.a) / 1.2)), at = (side: 0 | 1, k: number): Station => { const { span } = arches[side]; return d.at(span.a + ((span.b - span.a) * k) / n); };
  for (let k = 0; k < n; k++) { // the underside of the arch
    const y = (side: 0 | 1, q: Station): number => arches[side].curve(q.s) - q.y, [p0, q0, p1, q1] = [at(0, k), at(0, k + 1), at(1, k), at(1, k + 1)];
    facing(w.stone, out(p0, -face, y(0, p0)), out(p1, face, y(1, p1)), out(q1, face, y(1, q1)), out(q0, -face, y(0, q0)), [0, -1, 0], GRANITE[k % 2 ? 0 : 2]);
  }
  // Both faces, from the arch, or from the bank under the ends, up to the parapet; Nybrua's railing and edge are those of areas/lokka.
  const up = nybrua ? -1.25 : 0.95;
  for (const side of [-1, 1] as const) {
    const { span, spring, curve } = arches[side < 0 ? 0 : 1], f = side < 0 ? 0 : 1;
    const l = [d.at(0), ...d.stations.filter((q) => q.s > 0.05 && q.s < d.length - 0.05), ...Array.from({ length: n + 1 }, (_, k) => at(f, k)), d.at(d.length)].sort((p, q) => p.s - q.s);
    for (let k = 1; k < l.length; k++) {
      const p = l[k - 1], q = l[k]; if (q.s - p.s < 0.01) continue;
      const low = (r: Station): number => (r.s > span.a && r.s < span.b ? curve(r.s) : Math.min(r.y - 1.5, spring)) - r.y, toward: Vec = [-q.dz * side, 0, q.dx * side];
      facing(w.stone, out(p, side * face, low(p)), out(q, side * face, low(q)), out(q, side * face, up), out(p, side * face, up), toward, GRANITE[k % 3]);
      if (nybrua) continue;
      const inner = side * (face - 0.45); // the parapet: its inside and its top
      facing(w.stone, out(p, inner, 0), out(q, inner, 0), out(q, inner, up), out(p, inner, up), [-toward[0], 0, -toward[2]], GRANITE[(k + 1) % 3]);
      facing(w.stone, out(p, inner, up), out(q, inner, up), out(q, side * face, up), out(p, side * face, up), [0, 1, 0], COPING);
    }
  }
  if (!nybrua) for (const s of [0, d.length]) for (const side of [-1, 1]) { const q = d.at(s), [x, , z] = out(q, side * (face - 0.22)); w.stone.box(x, q.y, z, q.dx, q.dz, 0.5, 1.15, 0.5, COPING); }
  // The road, carried on a little past both ends over the street's ground, so that no seam of grass shows where they meet. Over Nybrua the
  // tram's rails go on, and the street's bed with them.
  const past = nybrua ? 0 : 0.6, on = (q: Station, by: number): Station => ({ ...q, x: q.x + q.dx * by, z: q.z + q.dz * by }), r = past ? [on(d.stations[0], -past), ...d.stations, on(d.stations[d.stations.length - 1], past)] : d.stations;
  for (let k = 1; k < r.length; k++) w.road.quad(out(r[k - 1], -half + (nybrua ? 0 : 0.45), -0.012), out(r[k - 1], half - (nybrua ? 0 : 0.45), -0.012), out(r[k], half - (nybrua ? 0 : 0.45), -0.012), out(r[k], -half + (nybrua ? 0 : 0.45), -0.012), rgb('#ffffff'));
  if (bridge.name === 'Ankerbrua') figures(w, d, face - 0.22);
}

/** Every bridge of the course. */
export function bridges(w: Works, decks: readonly Deck[], plans: readonly { bridge: Bridge }[]): void {
  decks.forEach((d, k) => {
    const b = plans[k].bridge;
    if (b.arch) arch(w, d, b);
    else { drawDeck(w, d, () => -10); beams(w, d); }
  });
}
/** Under a bridge of steel or concrete, what holds it at both banks: a block of concrete down into the land. */
function beams(w: Works, d: Deck): void {
  const span = over(d); if (!span) return;
  for (const s of [span.a, span.b]) { const q = d.at(s), [x, , z] = out(q, 0); w.stone.box(x, q.y - d.thick - 2.2, z, q.dx, q.dz, (q.l + q.r) + d.beam * 2, 2.2, 0.8, CONCRETE); }
}

// ---------- the four figures on Ankerbrua ----------
/** Dyre Vaa's four figures of bronze from the fairy tales, one on each corner of Ankerbrua, standing on plinths of granite. Only their shapes. */
function figures(w: Works, d: Deck, side: number): void {
  const spots: [number, number][] = [[1.4, -1], [1.4, 1], [d.length - 1.4, -1], [d.length - 1.4, 1]];
  spots.forEach(([s, o], k) => {
    const q = d.at(s), [x, , z] = out(q, o * side), y = q.y + 1.15;
    w.stone.box(x, q.y, z, q.dx, q.dz, 1.1, 1.15, 1.3, COPING);
    const m = w.steel, f = (u: number, v: number): [number, number] => [x + q.dx * u - q.dz * v * o, z + q.dz * u + q.dx * v * o], look = o > 0 ? 1 : -1;
    if (k === 0) { // Kvitebjørn kong Valemon: the white bear, with the girl on its back
      const [bx, bz] = f(0, 0); m.box(bx, y + 0.35, bz, q.dx, q.dz, 0.55, 0.5, 1.05, BRONZE);
      for (const [u, v] of [[-0.35, -0.18], [-0.35, 0.18], [0.35, -0.18], [0.35, 0.18]]) { const [lx, lz] = f(u, v); m.post(lx, y, lz, 0.08, 0.4, BRONZE, 5); }
      const [hx, hz] = f(0.62, 0); m.box(hx, y + 0.55, hz, q.dx, q.dz, 0.32, 0.3, 0.35, BRONZE);
      const [gx, gz] = f(-0.1, 0); m.post(gx, y + 0.85, gz, 0.13, 0.5, PATINA, 6); m.box(gx, y + 1.36, gz, q.dx, q.dz, 0.18, 0.2, 0.18, PATINA);
    } else if (k === 1) { // Per Gynt, in his cap, a stick in his hand
      const [px, pz] = f(0, 0); m.post(px, y, pz, 0.12, 0.85, BRONZE, 6); m.post(px, y + 0.85, pz, 0.2, 0.6, BRONZE, 6); m.box(px, y + 1.45, pz, q.dx, q.dz, 0.2, 0.22, 0.2, BRONZE); m.post(px, y + 1.67, pz, 0.13, 0.2, PATINA, 5);
      const [sx, sz] = f(0.05, 0.3 * look); m.post(sx, y, sz, 0.025, 1.5, PATINA, 4);
    } else if (k === 2) { // Kari Trestakk in her dress of wood
      const [px, pz] = f(0, 0); m.post(px, y, pz, 0.32, 0.4, PATINA, 7); m.post(px, y + 0.4, pz, 0.24, 0.55, PATINA, 7); m.post(px, y + 0.95, pz, 0.15, 0.4, BRONZE, 6); m.box(px, y + 1.35, pz, q.dx, q.dz, 0.19, 0.22, 0.19, BRONZE);
    } else { // Veslefrikk with his fiddle
      const [px, pz] = f(0, 0); m.post(px, y, pz, 0.1, 0.75, BRONZE, 6); m.post(px, y + 0.75, pz, 0.18, 0.55, BRONZE, 6); m.box(px, y + 1.3, pz, q.dx, q.dz, 0.19, 0.21, 0.19, BRONZE);
      const [vx, vz] = f(0.2, 0.12 * look); m.box(vx, y + 1.08, vz, q.dx, q.dz, 0.12, 0.08, 0.42, PATINA); const [bx, bz] = f(0.15, -0.15 * look); m.box(bx, y + 1.12, bz, q.dz, -q.dx, 0.03, 0.03, 0.55, PATINA);
    }
  });
}
