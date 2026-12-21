import * as THREE from 'three';
import { fan, inside, pieces, rgb, toRing, type Kit, type RGB, type Ring, type Vec3 } from './kit';
import type { Rails } from './rails';
import { CLEAR, type Opening } from './building';
import { GAUGE } from '../tracks';

const LEVEL = 0.03; // above the terrain, below the rail heads; a mapped yard has its terrain lowered and needs none
const REACH = 15; // the terrain is only known to be level with the rails this close to them

export interface Yard { rails: Rails; halls: Ring[]; buildings: Ring[]; area?: Ring; surface: 'setts' | 'asphalt'; tint: string }

const main = (_: number, depot: boolean) => !depot;
const indoors = (rings: Ring[], x: number, z: number) => rings.some((r) => inside(r, x, z));

/** Paving over the mapped site, or around the yard tracks if its outline is not mapped. Stops short of the main line. */
/** The height of the paving, and how far it is from its edge: below zero where there is none. */
function ground(y: Yard) {
  const { rails } = y, reach = y.area ? REACH : 7, apart = y.area ? 3.4 : 2.4;
  const up = (x: number, z: number) => rails.height(x, z) + (y.area ? 0 : LEVEL) - (indoors(y.halls, x, z) ? 0.08 : 0);
  const yardOnly = (_: number, depot: boolean) => depot;
  // Near enough to yard track, clear of the main line, and not across the main line from the yard.
  const room = (x: number, z: number) => {
    const own = rails.distance(x, z, reach + 4, yardOnly), other = rails.distance(x, z, reach + 4, main);
    return Math.min(reach - own, other - apart, other - own + 0.5);
  };
  return { up, room, reach, apart };
}

/**
 * The dark groove inside each rail of the yard, and the thin seal outside it, as in the streets. Without them a rail let into
 * the setts is a line of steel 7 cm wide on grey stone, and in shadow or from afar there is nothing to tell the two apart.
 */
export function grooves(kit: Kit, y: Yard): void {
  const { rails } = y, { up, room } = ground(y), dark = rgb('#1b1916'), seal = rgb('#3a3631'), head = 0.036;
  for (const id of rails.depot.tracks) {
    const length = rails.net.edges[id].length, n = Math.max(1, Math.ceil(length));
    let last: ReturnType<Rails['sample']> | undefined;
    for (let k = 0; k <= n; k++) {
      const p = rails.sample(id, (length * k) / n), paved = room(p.x, p.z) > 0.3 && !indoors(y.halls, p.x, p.z) && (!y.area || inside(y.area, p.x, p.z));
      if (last && paved) {
        const q = last, h = (m: typeof p) => Math.min(m.y + 0.04, Math.max(m.y, up(m.x, m.z)) + 0.012); // over the paving, under the rail head
        const v = (m: typeof p, o: number): Vec3 => [m.x - m.dz * o, h(m), m.z + m.dx * o];
        // A strip between two offsets, wound so that it faces up whichever side of the track it is on.
        const strip = (a: number, b: number, c: RGB) => { const [lo, hi] = a < b ? [a, b] : [b, a]; kit.quad('groove', v(q, lo), v(q, hi), v(p, hi), v(p, lo), c); };
        for (const side of [-1, 1]) {
          const r = (side * GAUGE) / 2;
          strip(r - side * (head + 0.05), r - side * head, dark);
          strip(r + side * head, r + side * (head + 0.015), seal);
        }
      }
      last = paved ? p : undefined;
    }
  }
}

export function paving(kit: Kit, y: Yard): void {
  const { rails } = y, color = rgb(y.tint), { up, room, reach } = ground(y);
  let ring = y.area;
  if (!ring) {
    const p = rails.depot.tracks.flatMap((i) => toRing(rails.net.edges[i].p)), xs = p.map((q) => q.x), zs = p.map((q) => q.y);
    const [x0, x1, z0, z1] = [Math.min(...xs) - reach, Math.max(...xs) + reach, Math.min(...zs) - reach, Math.max(...zs) + reach];
    ring = toRing([x0, z0, x1, z0, x1, z1, x0, z1]);
  }
  const cells = new Map<string, Ring[]>(), seed: string[] = [], cell = (cx: number, cz: number, i = 0, j = 0) => `${Math.floor(cx / 3) + i}_${Math.floor(cz / 3) + j}`;
  const lay = (piece: Ring, key: string) => {
    if (piece.every((p) => indoors(y.halls, p.x, p.y))) return;
    // Trim along the line where there is no room left, for a smooth edge.
    const f = piece.map((p) => room(p.x, p.y)), out: Ring = [];
    if (Math.max(...f) <= 0) return;
    piece.forEach((p, i) => {
      const j = (i + 1) % piece.length;
      if (f[i] >= 0) out.push(p);
      if (f[i] < 0 !== f[j] < 0) out.push(p.clone().lerp(piece[j], f[i] / (f[i] - f[j])));
    });
    if (out.length > 2) cells.set(key, [...(cells.get(key) ?? []), out]);
  };
  pieces(ring, 3, (piece, cx, cz) => {
    const key = cell(cx, cz);
    if (!piece.some((p) => indoors(y.halls, p.x, p.y))) return lay(piece, key);
    seed.push(key);
    pieces(piece, y.area ? 2 : 1, (small) => lay(small, key)); // finer along the walls, so little of it ends up under the floor inside
  });
  // Only what hangs together with a hall: no loose patches between the lines.
  const todo = y.area ? [...cells.keys()] : seed, seen = new Set(todo);
  const rim = new Map<string, [THREE.Vector2, THREE.Vector2]>(), at = (p: THREE.Vector2) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  for (const key of todo) {
    for (const part of cells.get(key) ?? []) {
      fan(kit, y.surface, part, up, color, true, y.surface === 'setts' ? 1 / 3 : 1 / 4);
      part.forEach((p, i) => { const q = part[(i + 1) % part.length]; if (!rim.delete(`${at(q)} ${at(p)}`)) rim.set(`${at(p)} ${at(q)}`, [p, q]); });
    }
    const [i, j] = key.split('_').map(Number);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${i + a}_${j + b}`; if (cells.has(k) && !seen.has(k)) { seen.add(k); todo.push(k); } }
  }
  // An edge that reaches into the ground, as the ground may lie a little lower than the paving.
  for (const [p, q] of rim.values()) {
    if (p.distanceTo(q) < 0.15) continue;
    const a = up(p.x, p.y), b = up(q.x, q.y);
    kit.quad('plain', [q.x, b - 0.8, q.y], [p.x, a - 0.8, p.y], [p.x, a, p.y], [q.x, b, q.y], rgb('#77736b'));
  }
}

/** Metal bar fence on the mapped site boundary, with a sliding gate pushed open where tracks pass. */
export function fence(kit: Kit, y: Yard): void {
  if (!y.area) return;
  const { rails, area } = y, post = rgb('#4a5257'), H = 1.9;
  area.forEach((p, i) => {
    const q = area[(i + 1) % area.length], len = p.distanceTo(q), dx = (q.x - p.x) / len, dz = (q.y - p.y) / len, n = Math.max(1, Math.round(len / 2.6));
    let open = false;
    for (let k = 0; k < n; k++) {
      const a = (len * k) / n, b = (len * (k + 1)) / n, at = (t: number): [number, number] => [p.x + dx * t, p.y + dz * t];
      const spots = [a, (a + b) / 2, b].map(at);
      const near = Math.min(...spots.map(([x, z]) => rails.distance(x, z, REACH + 1)));
      const ok = near >= CLEAR + 0.15 && near < REACH && !spots.some(([x, z]) => indoors(y.buildings, x, z) || rails.distance(x, z, 5, main) < 2.6);
      if (ok) {
        const [[x0, z0], , [x1, z1]] = spots, y0 = rails.height(x0, z0), y1 = rails.height(x1, z1);
        kit.quad('fence', [x0, y0, z0], [x1, y1, z1], [x1, y1 + H, z1], [x0, y0 + H, z0], [1, 1, 1], [0, 0, 1, 1]);
        kit.box('plain', x0, y0 - 0.3, z0, dx, dz, 0.07, H + 0.35, 0.07, post);
        if (open && b - a > 2) { // the gate leaf, parked against the first bay after the gap
          const px = dz * 0.22, pz = -dx * 0.22;
          if (rails.distance(x1 + px, z1 + pz, 4) >= CLEAR) {
            kit.quad('fence', [x0 + px, y0 + 0.1, z0 + pz], [x1 + px, y1 + 0.1, z1 + pz], [x1 + px, y1 + H, z1 + pz], [x0 + px, y0 + H, z0 + pz], [1.2, 1.2, 1.2], [0, 0, 1, 1]);
            for (const [x, yy, z] of [[x0, y0, z0], [x1, y1, z1]]) kit.box('plain', x + px, yy, z + pz, dx, dz, 0.14, H + 0.25, 0.14, rgb('#d8b02c'));
          }
        }
      }
      open = near < CLEAR + 0.15 && rails.distance(...spots[1], 4, (_, d) => d) < 4;
    }
  });
}

/** Tall lighting masts, spread out beside the yard tracks. */
export function masts(kit: Kit, y: Yard): void {
  const { rails } = y, placed: [number, number][] = [], steel = rgb('#7c858a');
  for (const id of rails.depot.tracks) {
    const e = rails.net.edges[id];
    for (let s = 4; s < e.length; s += 6) {
      const p = rails.sample(id, s);
      for (const o of [2.8, -2.8, 4, -4, 6, -6]) {
        const x = p.x - p.dz * o, z = p.z + p.dx * o;
        if (rails.distance(x, z, 4) < 2.5 || indoors(y.buildings, x, z) || placed.some(([a, b]) => Math.hypot(a - x, b - z) < 32)) continue;
        if (!y.area ? rails.distance(x, z, 9, main) < 8 : !inside(y.area, x, z)) continue;
        if (y.buildings.some((r) => r.some((c) => Math.hypot(c.x - x, c.y - z) < 1))) continue;
        placed.push([x, z]);
        const g = rails.height(x, z);
        kit.rod('small', [x, g - 0.3, z], [x, g + 11.5, z], 0.13, steel, 8, false, 0.08);
        for (const side of [-1, 1]) {
          const hx = x + p.dx * side * 0.7, hz = z + p.dz * side * 0.7;
          kit.rod('small', [x, g + 11.3, z], [hx, g + 11.5, hz], 0.035, steel, 5);
          kit.box('small', hx, g + 11.42, hz, p.dx, p.dz, 0.4, 0.12, 0.75, rgb('#3b4348'));
          kit.box('glow', hx, g + 11.38, hz, p.dx, p.dz, 0.3, 0.04, 0.6, rgb('#fff3d6'), true);
        }
        break;
      }
    }
  }
}

type Prop = { w: number; l: number; draw: (kit: Kit, x: number, y: number, z: number, ux: number, uz: number, mat: string) => void };
const at = (x: number, z: number, ux: number, uz: number, a: number, b: number): [number, number] => [x + ux * a - uz * b, z + uz * a + ux * b];

const STEEL = '#6b6f72', RUST = '#6d4a37';
/** Wheelsets on a short rack of rails. */
const wheels: Prop = { w: 1.9, l: 5.2, draw: (kit, x, y, z, ux, uz, mat) => {
  for (const b of [-0.72, 0.72]) { const [px, pz] = at(x, z, ux, uz, 0, b); kit.box(mat, px, y, pz, ux, uz, 0.08, 0.16, 5, rgb(RUST)); }
  for (let k = 0; k < 6; k++) {
    const a = -2.1 + k * 0.84, up = y + 0.16 + 0.33, p = (b: number): Vec3 => { const [px, pz] = at(x, z, ux, uz, a, b); return [px, up, pz]; };
    kit.rod(mat, p(-0.9), p(0.9), 0.08, rgb(STEEL), 6);
    for (const b of [-0.72, 0.72]) { kit.rod(mat, p(b - 0.07), p(b + 0.07), 0.33, rgb(k % 3 ? '#54585b' : RUST), 14, true); }
  }
} };
/** Spare rails on sleepers. */
const railStack: Prop = { w: 1.7, l: 12, draw: (kit, x, y, z, ux, uz, mat) => {
  for (const a of [-4.5, -1.5, 1.5, 4.5]) { const [px, pz] = at(x, z, ux, uz, a, 0); kit.box(mat, px, y, pz, ux, uz, 1.7, 0.15, 0.2, rgb('#5f5243')); }
  for (let r = 0; r < 2; r++) for (let k = 0; k < 6 - r; k++) { const [px, pz] = at(x, z, ux, uz, (k % 2) * 0.3, -0.65 + r * 0.12 + k * 0.25); kit.box(mat, px, y + 0.15 + r * 0.17, pz, ux, uz, 0.11, 0.15, 11, rgb(k % 2 ? RUST : '#7a5642')); }
} };
/** A silo of braking sand on legs. */
const silo: Prop = { w: 2.6, l: 2.6, draw: (kit, x, y, z, ux, uz, mat) => {
  const c = rgb('#c3c7c5');
  for (const [a, b] of [[-0.85, -0.85], [0.85, -0.85], [0.85, 0.85], [-0.85, 0.85]]) { const [px, pz] = at(x, z, ux, uz, a, b); kit.rod(mat, [px, y, pz], [px, y + 3, pz], 0.07, rgb(STEEL), 6); }
  kit.rod(mat, [x, y + 1.5, z], [x, y + 3, z], 0.2, c, 14, false, 1.15);
  kit.rod(mat, [x, y + 3, z], [x, y + 6.6, z], 1.15, c, 16);
  kit.rod(mat, [x, y + 6.6, z], [x, y + 7.1, z], 1.15, rgb('#a9adab'), 16, false, 0.2);
  kit.rod(mat, [x, y + 0.7, z], [x, y + 1.5, z], 0.09, rgb('#2c3236'), 6);
} };
const container: Prop = { w: 2.5, l: 6.1, draw: (kit, x, y, z, ux, uz, mat) => {
  kit.box(mat, x, y, z, ux, uz, 2.4, 2.5, 6, rgb('#39617a'));
  for (let a = -2.8; a < 3; a += 0.4) for (const b of [-1.22, 1.22]) { const [px, pz] = at(x, z, ux, uz, a, b); kit.box(mat, px, y + 0.15, pz, ux, uz, 0.05, 2.2, 0.16, rgb('#32566d')); }
} };
const pallets: Prop = { w: 1.4, l: 2.8, draw: (kit, x, y, z, ux, uz, mat) => {
  for (const a of [-0.7, 0.7]) { const [px, pz] = at(x, z, ux, uz, a, 0); for (let k = 0; k < (a > 0 ? 6 : 4); k++) kit.box(mat, px, y + k * 0.15, pz, ux, uz, 1.15, 0.12, 0.85, rgb(k % 2 ? '#a98a5e' : '#957750')); }
} };
const cabinet: Prop = { w: 0.6, l: 3, draw: (kit, x, y, z, ux, uz, mat) => {
  for (let k = 0; k < 3; k++) { const [px, pz] = at(x, z, ux, uz, -0.95 + k * 0.95, 0); kit.box(mat, px, y + 0.04, pz, ux, uz, 0.5, 1.9, 0.9, rgb(k === 1 ? '#b23a2c' : '#3f6b8c', 0.7)); }
} };
const bench: Prop = { w: 0.8, l: 2.6, draw: (kit, x, y, z, ux, uz, mat) => {
  kit.box(mat, x, y + 0.85, z, ux, uz, 0.75, 0.07, 2.5, rgb('#9a7a4d', 0.8));
  for (const a of [-1.05, 1.05]) { const [px, pz] = at(x, z, ux, uz, a, 0); kit.box(mat, px, y, pz, ux, uz, 0.65, 0.85, 0.35, rgb('#4d5a63', 0.7)); }
  const [px, pz] = at(x, z, ux, uz, -0.6, 0); kit.box(mat, px, y + 0.92, pz, ux, uz, 0.3, 0.28, 0.4, rgb('#2f6f50', 0.8));
} };

/** Puts things along the walls, outside in the yard or inside the hall, wherever trams leave room. */
export function clutter(out: Kit, inner: Kit, y: Yard): void {
  const { rails } = y, taken: [number, number, number][] = [];
  const fits = (p: Prop, x: number, z: number, ux: number, uz: number, hall: Ring | undefined) => {
    if (taken.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + p.l / 2 + 1.5)) return false;
    for (let a = -1; a <= 1; a += 0.25) for (const b of [-1, 0, 1]) {
      const [px, pz] = at(x, z, ux, uz, (a * p.l) / 2, (b * p.w) / 2);
      if (rails.distance(px, pz, 4) < CLEAR + 0.35) return false;
      if (hall ? !inside(hall, px, pz) : indoors(y.buildings, px, pz) || rails.distance(px, pz, REACH + 1) > REACH - 1 || (y.area && !inside(y.area, px, pz))) return false;
    }
    return true;
  };
  const walk = (ring: Ring, offset: (p: Prop) => number, list: Prop[], hall: Ring | undefined, kit: Kit, mat: string) => {
    const queue = [...list];
    for (let i = 0; i < ring.length && queue.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length], len = p.distanceTo(q), ux = (q.x - p.x) / len, uz = (q.y - p.y) / len;
      for (let t = 2; t < len - 2 && queue.length; t += 1.5) {
        const prop = queue[0], o = offset(prop), x = p.x + ux * t + uz * o, z = p.y + uz * t - ux * o;
        if (!fits(prop, x, z, ux, uz, hall)) continue;
        queue.shift();
        taken.push([x, z, prop.l / 2]);
        prop.draw(kit, x, rails.height(x, z) + 0.03, z, ux, uz, mat);
      }
    }
  };
  y.halls.forEach((ring, i) => {
    walk(ring, (p) => p.w / 2 + 0.5, i === 0 ? [silo, wheels, railStack, pallets, container] : [wheels, pallets], undefined, out, 'small');
    walk(ring, (p) => -p.w / 2 - 0.5, [cabinet, bench, wheels, cabinet, pallets, bench, cabinet, wheels, bench], ring, inner, 'inner');
  });
}

/** Yellow safety lines and covered inspection pits on the straight tracks indoors. */
export function markings(inner: Kit, y: Yard): void {
  const { rails } = y, yellow = rgb('#d9b32a', 0.75);
  let count = 0;
  for (const id of rails.depot.tracks) for (const { from, to } of rails.straights(id, 18)) {
    const within = (s: number) => { const p = rails.sample(id, s); return indoors(y.halls, p.x, p.z); };
    let a = from, b = to;
    while (a < b && !within(a)) a += 1;
    while (b > a && !within(b)) b -= 1;
    if (b - a < 18) continue;
    const pit = count++ % 3 === 1, n = Math.ceil((b - a) / 10);
    const strip = (s0: number, s1: number, o0: number, o1: number, up: number, c: [number, number, number]) => {
      const p = rails.sample(id, s0), q = rails.sample(id, s1);
      const v = (m: typeof p, o: number): Vec3 => [m.x - m.dz * o, m.y + up, m.z + m.dx * o];
      inner.quad('inner', v(p, o0), v(p, o1), v(q, o1), v(q, o0), c);
    };
    for (let k = 0; k < n; k++) {
      const s0 = a + ((b - a) * k) / n, s1 = a + ((b - a) * (k + 1)) / n;
      for (const o of [-1.62, 1.54]) strip(s0, s1, o, o + 0.08, 0.06, yellow);
      if (!pit || k === 0 || k === n - 1) continue;
      strip(s0, s1, -0.5, 0.5, 0.06, rgb('#15181a'));
      for (const o of [-0.56, 0.5]) strip(s0, s1, o, o + 0.06, 0.065, yellow);
      strip(s0 + 2, s0 + 5, -0.42, -0.34, 0.067, rgb('#fff2cf'));
    }
  }
}

/** Where the name goes: over the doorway nearest the start, and over the widest one. */
export function signSpots(openings: Opening[], x: number, z: number): Opening[] {
  const fit = openings.filter((o) => o.wallTop - o.top > 0.7 && o.width > 3), far = (o: Opening) => Math.hypot(o.x - x, o.z - z);
  if (!fit.length) return [];
  return [...new Set([fit.reduce((a, b) => (far(b) < far(a) ? b : a)), fit.reduce((a, b) => (b.width > a.width ? b : a))])];
}

export function sign(name: string, board: { material: THREE.Material; aspect: number }, x: number, y: number, z: number, nx: number, nz: number, height: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(height * board.aspect, height), board.material);
  m.name = name;
  m.position.set(x, y, z);
  m.rotation.y = Math.atan2(nx, nz);
  return m;
}
