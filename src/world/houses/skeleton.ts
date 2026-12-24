/**
 * Roofs over any outline: every edge of a house moves inwards at its own speed, and where two meet there is a ridge, a hip or a valley.
 * An edge that stands still is a gable or a wall against the neighbour. Courtyards are rings of their own, whose edges move outwards.
 * Everything here is seen from above, as x and z, with `t` for how far the moving edges have come; roofs.ts makes heights of that.
 */
export type Spot = readonly [x: number, z: number, t: number];
/** One plane of a roof: the edge it belongs to, which of the bands between `breaks` it is in, and its outline, with the edge first. */
export interface Face { edge: number; band: number; still: boolean; ring: Spot[] }
export interface Front { faces: Face[]; /** What is left in the middle at `cap`: outlines, each with its holes. */ tops: { ring: Spot[]; holes: Spot[][] }[]; /** How far the edges came. */ end: number }

interface Seg { edge: number; nx: number; nz: number; dx: number; dz: number; c: number; w: number; L: Spot[]; R: Spot[] }
interface Node { x: number; z: number; t: number; vx: number; vz: number; prev: Node; next: Node; seg: Seg }

const EPS = 1e-6, NEAR = 1e-4;

/**
 * `rings` run with the house on their left (x to the right, z up): the outline with positive area, courtyards with negative. `speed` has a number
 * for each edge, ring by ring. At `turn` the edges that stood still start to move, which gives half hips. Nothing comes back if it goes wrong.
 */
export function shrink(rings: readonly (readonly (readonly [number, number])[])[], speed: readonly number[], breaks: readonly number[] = [], cap = Infinity, turn?: { at: number; edges: ReadonlySet<number> }): Front | undefined {
  const faces: Face[] = [], nodes = new Set<Node>(); let time = 0, band = 0, edge = 0, count = 0;
  for (const ring of rings) {
    const made: Node[] = ring.map(([x, z], i) => {
      const [qx, qz] = ring[(i + 1) % ring.length], l = Math.hypot(qx - x, qz - z), dx = (qx - x) / l, dz = (qz - z) / l;
      return { x, z, t: 0, vx: 0, vz: 0, seg: { edge: edge + i, nx: -dz, nz: dx, dx, dz, c: -dz * x + dx * z, w: speed[edge + i], L: [], R: [] } } as unknown as Node;
    });
    if (made.length < 3 || made.some((n) => !Number.isFinite(n.seg.dx))) return undefined;
    made.forEach((n, i) => { n.next = made[(i + 1) % made.length]; n.prev = made[(i + made.length - 1) % made.length]; nodes.add(n); });
    edge += ring.length; count += ring.length;
  }

  const px = (n: Node): number => n.x + n.vx * (time - n.t), pz = (n: Node): number => n.z + n.vz * (time - n.t);
  const put = (list: Spot[], s: Spot): void => { const e = list[list.length - 1]; if (!e || Math.abs(e[0] - s[0]) + Math.abs(e[1] - s[1]) + Math.abs(e[2] - s[2]) > EPS) list.push(s); };
  /** Notes where a corner is now, for the planes on both sides of it. */
  const mark = (n: Node, s: Spot = [px(n), pz(n), time]): Spot => { put(n.prev.seg.R, s); put(n.seg.L, s); return s; };
  const emit = (s: Seg, middle?: Spot): void => {
    const top = [...s.R.slice(1), ...(middle ? [middle] : []), ...s.L.slice(1).reverse()], ring = [s.L[0], s.R[0], ...top];
    faces.push({ edge: s.edge, band, still: s.w === 0, ring: ring.filter((p, i) => { const q = ring[(i + 1) % ring.length]; return i < 2 || Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) > EPS; }) });
  };
  /** Which way a corner goes from here: 1 if its walls run on into each other at different speeds, -1 if they fold back over each other, else 0. */
  const aim = (n: Node): number => {
    const a = n.prev.seg, b = n.seg, det = a.nx * b.nz - a.nz * b.nx, dot = a.nx * b.nx + a.nz * b.nz;
    if (Math.abs(det) < 1e-5) { if (dot < 0) { n.vx = n.vz = 0; return -1; } n.vx = a.nx * a.w; n.vz = a.nz * a.w; return Math.abs(a.w - b.w) < 1e-9 ? 0 : 1; }
    n.vx = (a.w * b.nz - b.w * a.nz) / det; n.vz = (a.nx * b.w - b.nx * a.w) / det; return 0;
  };
  const add = (s: Spot, prev: Node, next: Node, seg: Seg): Node => { const n = { x: s[0], z: s[1], t: s[2], vx: 0, vz: 0, prev, next, seg } as Node; prev.next = n; next.prev = n; nodes.add(n); return n; };
  const shut = (a: Node, b: Node): void => { mark(a); if (b !== a) mark(b); emit(a.seg); if (b !== a) emit(b.seg); nodes.delete(a); nodes.delete(b); };

  /** Puts right what cannot go on moving at a corner: walls that fold over each other or run on into each other. */
  const settle = (from: Node): boolean => {
    let n = from;
    for (let guard = 0; guard < 200; guard++) {
      if (!nodes.has(n)) return true;
      if (n.next === n.prev || n.next === n) { shut(n, n.next); return true; }
      const how = aim(n); if (!how) return true;
      const P = n.prev, Q = n.next, at = mark(n), p: Spot = [px(P), pz(P), time], q: Spot = [px(Q), pz(Q), time];
      const on = how > 0 ? n.seg.w === 0 : Math.hypot(q[0] - at[0], q[1] - at[1]) <= Math.hypot(p[0] - at[0], p[1] - at[1]);
      if (on) { mark(Q, q); put(P.seg.R, q); emit(n.seg); nodes.delete(n); nodes.delete(Q); n = add(q, P, Q.next, Q.seg); }
      else { mark(P, p); put(n.seg.L, p); emit(P.seg); nodes.delete(n); nodes.delete(P); n = add(p, P.prev, Q, n.seg); }
    }
    return false;
  };

  for (const n of nodes) mark(n);
  for (const n of [...nodes]) if (!settle(n)) return undefined;
  const stops = [...breaks.filter((b) => b < cap - NEAR)]; if (turn) stops.push(turn.at); stops.sort((a, b) => a - b);

  for (let step = 0; nodes.size; step++) {
    if (step > 12 * count + 60) return undefined;
    // What happens next: an edge that has shrunk to nothing, or a corner that points inwards and runs into an edge.
    let when = Infinity, end: Node | undefined, hit: Node | undefined;
    for (const n of nodes) {
      const m = n.next, { dx, dz } = n.seg, l = (px(m) - px(n)) * dx + (pz(m) - pz(n)) * dz, r = (m.vx - n.vx) * dx + (m.vz - n.vz) * dz;
      if (l < -0.02) return undefined;
      if (l < EPS && r < 1e-7) { when = time; end = n; hit = undefined; break; }
      if (r < -1e-9) { const t = time + Math.max(0, l) / -r; if (t < when) { when = t; end = n; } }
    }
    if (when > time) for (const v of nodes) {
      const a = v.prev.seg, b = v.seg; if (a.dx * b.dz - a.dz * b.dx > -1e-7) continue;
      const x = px(v), z = pz(v);
      for (const s of nodes) {
        const g = s.seg; if (g === a || g === b) continue;
        const near = g.nx * x + g.nz * z - g.c - g.w * time, r = g.nx * v.vx + g.nz * v.vz - g.w; if (r > -1e-9 || near < -NEAR) continue;
        const dt = Math.max(0, near) / -r, t = time + dt; if (t > when - EPS * 0.1) continue;
        const e = s.next, qx = x + v.vx * dt, qz = z + v.vz * dt, sx = px(s) + s.vx * dt, sz = pz(s) + s.vz * dt, ex = px(e) + e.vx * dt, ez = pz(e) + e.vz * dt;
        if ((qx - sx) * g.dx + (qz - sz) * g.dz < -NEAR || (ex - qx) * g.dx + (ez - qz) * g.dz < -NEAR) continue;
        when = t; end = s; hit = v;
      }
    }
    const stop = Math.min(cap, stops[0] ?? Infinity);
    if (when === Infinity && stop === Infinity) return undefined;
    if (stop <= when) {
      time = stop; for (const n of nodes) mark(n);
      if (stop === cap) { for (const n of nodes) emit(n.seg); break; }
      stops.shift(); const all = [...nodes], turning = turn && turn.at === stop;
      for (const n of all) if (n.seg.w !== 0 || (turning && turn.edges.has(n.seg.edge))) {
        emit(n.seg); const s = n.seg, w = s.w === 0 ? 1 : s.w; n.seg = { ...s, w, c: s.c + (s.w - w) * time, L: [[px(n), pz(n), time]], R: [[px(n.next), pz(n.next), time]] };
      }
      band++; for (const n of all) { n.x = px(n); n.z = pz(n); n.t = time; }
      for (const n of all) if (nodes.has(n) && !settle(n)) return undefined;
      continue;
    }
    time = Math.max(time, when);
    if (!hit) { // an edge is gone
      const a = end!, b = a.next, q: Spot = [(px(a) + px(b)) / 2, (pz(a) + pz(b)) / 2, time];
      if (b.next === a) { shut(a, b); continue; }
      mark(a, q); mark(b, q); emit(a.seg); nodes.delete(a); nodes.delete(b);
      if (!settle(add(q, a.prev, b.next, b.seg))) return undefined;
      continue;
    }
    const s = end!, e = s.next, q: Spot = [px(hit), pz(hit), time], g = s.seg; mark(hit, q);
    const from: Spot = [px(s), pz(s), time], to: Spot = [px(e), pz(e), time]; mark(s, from); mark(e, to); emit(g, q);
    // The edge that was hit becomes two, and so does the corner: one goes on to its end, the other comes from its beginning.
    const one: Seg = { ...g, L: [from], R: [q] }, two: Seg = { ...g, L: [q], R: [to] }, before = hit.prev, after = hit.next; nodes.delete(hit);
    s.seg = one; const v1 = { x: q[0], z: q[1], t: time, vx: 0, vz: 0, prev: before, next: e, seg: two } as Node, v2 = { x: q[0], z: q[1], t: time, vx: 0, vz: 0, prev: s, next: after, seg: hit.seg } as Node;
    before.next = v1; e.prev = v1; s.next = v2; after.prev = v2; nodes.add(v1); nodes.add(v2);
    aim(v1); aim(v2);
    if (!settle(v1)) return undefined; if (nodes.has(v2) && !settle(v2)) return undefined;
  }

  const loops: Spot[][] = [];
  while (nodes.size) { const [first] = nodes, ring: Spot[] = []; let n = first; do { if (!nodes.delete(n)) return undefined; ring.push([px(n), pz(n), time]); n = n.next; } while (n !== first); loops.push(ring); }
  const area = (r: Spot[]): number => r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
  const tops = loops.filter((r) => area(r) > 1e-4).map((ring) => ({ ring, holes: [] as Spot[][] }));
  for (const h of loops) if (area(h) < -1e-4) (tops.find((t) => within(h[0][0], h[0][1], t.ring)) ?? tops[0])?.holes.push(h);
  return { faces, tops, end: time };
}

export function within(x: number, z: number, ring: readonly (readonly number[])[]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > z !== ring[j][1] > z && x < ((ring[j][0] - ring[i][0]) * (z - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) hit = !hit;
  return hit;
}
