/**
 * The small picture of a section that its light is worked out from (shade/cabin.ts): where its panes are, how open the sides are
 * along the car, how high things reach over the floor and how close to them a place on the floor lies. Read off the finished
 * shapes, so it is right for every vehicle, whatever is built into it.
 */
import * as THREE from 'three';
import { FAR, LOW, mirroring, roomy, ROWS, TALL, type Room } from '../shade/cabin';
import type { Built } from './kinds';
import type { Saloon } from './roomlight';

/** Dots along a section: some 3 cm each. */
const LONG = 512;
type Corners = ArrayLike<number>;

/** Goes through the dots of a grid whose middles lie in the triangle (a, b, c), given as (u, v) in dots, with the weight of each corner. */
function fill(t: readonly (readonly [number, number])[], wide: number, high: number, put: (i: number, j: number, wb: number, wc: number) => void): void {
  const [a, b, c] = t, area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(area) < 1e-6) return;
  const j1 = Math.min(high - 1, Math.floor(Math.max(a[1], b[1], c[1]))), i1 = Math.min(wide - 1, Math.floor(Math.max(a[0], b[0], c[0])));
  for (let j = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); j <= j1; j++) for (let i = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); i <= i1; i++) {
    const x = i + 0.5 - a[0], y = j + 0.5 - a[1], wb = (x * (c[1] - a[1]) - (c[0] - a[0]) * y) / area, wc = ((b[0] - a[0]) * y - x * (b[1] - a[1])) / area;
    if (wb >= -1e-6 && wc >= -1e-6 && wb + wc <= 1 + 1e-6) put(i, j, wb, wc);
  }
}

/** `glass` and `solid` are corners, three to a triangle, in the section's frame. */
export function roomPicture(s: Saloon, glass: Corners, solid: Corners): { data: Uint8Array; pane: [number, number] } {
  const { from, to, wall, ceiling } = s, high = ROWS + FAR, data = new Uint8Array(LONG * high * 4), u = (z: number) => ((z - from) / (to - from)) * LONG, row = (y: number) => ((y - LOW) / (ceiling - LOW)) * ROWS;
  const open = [new Uint8Array(LONG * ROWS), new Uint8Array(LONG * ROWS)];
  const pane = (side: number, t: readonly (readonly [number, number])[]) => fill(t.map(([z, y]) => [u(z), row(y)] as const), LONG, ROWS, (i, j) => { open[side][j * LONG + i] = 1; });
  for (let k = 0; k < glass.length; k += 9) {
    const x = (glass[k] + glass[k + 3] + glass[k + 6]) / 3; if (Math.abs(x) < wall * 0.72) continue; // the windscreen, or a pane across the car
    pane(x > 0 ? 0 : 1, [0, 3, 6].map((q) => [glass[k + q + 2], glass[k + q + 1]] as const));
  }
  for (const { side, z: [z0, z1], y: [y0, y1] } of s.panes ?? []) { pane(side > 0 ? 0 : 1, [[z0, y0], [z1, y0], [z1, y1]]); pane(side > 0 ? 0 : 1, [[z0, y0], [z1, y1], [z0, y1]]); }

  // The band that most of the glass lies in: rows with at least half as much of it as the fullest.
  const rows = Array.from({ length: ROWS }, (_, j) => { let sum = 0; for (const o of open) for (let i = 0; i < LONG; i++) sum += o[j * LONG + i]; return sum; }), most = Math.max(...rows), first = rows.findIndex((r) => r > most / 2), last = ROWS - 1 - [...rows].reverse().findIndex((r) => r > most / 2);
  const band = most ? [first, last] : [ROWS >> 1, (ROWS >> 1) + 1], y = (j: number) => LOW + (j / ROWS) * (ceiling - LOW), step = (to - from) / LONG;
  // How open a side is seen from `off` metres away: what lies opposite counts most, and the further off, the more of the car is in view.
  open.forEach((o, side) => {
    const line = Float32Array.from({ length: LONG }, (_, i) => { let k = 0; for (let j = band[0]; j <= band[1]; j++) k += o[j * LONG + i]; return k / (band[1] - band[0] + 1); });
    for (let r = 0; r < FAR; r++) {
      const off = Math.max(0.06, (r / (FAR - 1)) * 2 * wall), reach = Math.ceil((off * 3) / step), w = Float32Array.from({ length: reach + 1 }, (_, k) => (1 + ((k * step) / off) ** 2) ** -2); let all = w[0]; for (let k = 1; k <= reach; k++) all += 2 * w[k];
      for (let i = 0; i < LONG; i++) { let k = 0; for (let d = -reach; d <= reach; d++) if (i + d >= 0 && i + d < LONG) k += line[i + d] * w[Math.abs(d)]; data[((ROWS + r) * LONG + i) * 4 + side] = Math.round((k / all) * 255); }
    }
    for (let i = 0; i < LONG * ROWS; i++) data[i * 4 + side] = o[i] * 255;
  });

  // What stands on the floor, seen from above.
  const tall = new Float32Array(LONG * ROWS), across = (x: number) => ((x + wall) / (2 * wall)) * ROWS;
  for (let k = 0; k < solid.length; k += 9) {
    const up = [0, 3, 6].map((q) => solid[k + q + 1] - s.plan.floor(solid[k + q], s.back(solid[k + q + 2])));
    if (Math.max(...up) > TALL || Math.max(...up) < 0.04) continue; // the ceiling and what hangs there, or the floor itself
    fill([0, 3, 6].map((q) => [u(solid[k + q + 2]), across(solid[k + q])] as const), LONG, ROWS, (i, j, wb, wc) => { const at = j * LONG + i; tall[at] = Math.max(tall[at], up[0] + (up[1] - up[0]) * wb + (up[2] - up[0]) * wc); });
  }
  // How far it is from each place to the nearest thing, up to half a metre, going through the picture both ways.
  const dx = (2 * wall) / ROWS, dz = step, far = 0.5, off = Float32Array.from(tall, (t) => (t > 0.06 ? 0 : far));
  for (const back of [false, true]) for (let a = 0; a < off.length; a++) {
    const at = back ? off.length - 1 - a : a, i = at % LONG, j = (at - i) / LONG, d = back ? 1 : -1;
    const near = (di: number, dj: number, m: number) => { const p = i + di, q = j + dj; if (p >= 0 && p < LONG && q >= 0 && q < ROWS) off[at] = Math.min(off[at], off[q * LONG + p] + m); };
    near(d, 0, dz); near(0, d, dx); near(d, d, Math.hypot(dx, dz)); near(-d, d, Math.hypot(dx, dz));
  }
  const poles = s.poles ?? [];
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < LONG; i++) {
    const at = j * LONG + i, x = ((j + 0.5) / ROWS) * 2 * wall - wall, z = from + (i + 0.5) * step; let k = 1 - 0.62 * Math.exp(-off[at] / 0.13), h = tall[at];
    for (const p of poles) { if (Math.abs(p.z - z) > 0.3) continue; const r = Math.hypot(p.x - x, p.z - z); k *= 1 - 0.45 * Math.exp(-Math.max(0, r - 0.02) / 0.05); if (r < 0.035) h = TALL; }
    data[at * 4 + 2] = Math.round(k * 255); data[at * 4 + 3] = Math.round(Math.min(1, h / TALL) * 255);
  }
  return { data, pane: [y(band[0]), y(band[1] + 1)] };
}

export function roomFor(s: Saloon, glass: Corners, solid: Corners): Room {
  const { data, pane } = roomPicture(s, glass, solid), map = new THREE.DataTexture(data, LONG, ROWS + FAR);
  map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
  return { wall: s.wall, ceiling: s.ceiling, lamp: s.lamp, floor: s.plan.floor(0, s.back((s.from + s.to) / 2)), from: s.from, to: s.to, pane, map, grain: s.grain };
}

/** The panes as seen from in here: turned round, and a little way in. */
export function panesWithin(s: Saloon, glass: Corners): THREE.BufferGeometry {
  const at: number[] = [], nor: number[] = [], v = (k: number) => new THREE.Vector3(glass[k], glass[k + 1], glass[k + 2]), n = new THREE.Vector3(), IN = 0.03;
  const add = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => { n.crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize(); for (const p of [a, b, c]) { at.push(p.x + n.x * IN, p.y + n.y * IN, p.z + n.z * IN); nor.push(n.x, n.y, n.z); } };
  for (let k = 0; k < glass.length; k += 9) { const [a, b, c] = [v(k), v(k + 3), v(k + 6)], x = (a.x + b.x + c.x) / 3, z = (a.z + b.z + c.z) / 3; if (Math.abs(x) >= s.wall * 0.72 && z > s.from && z < s.to) add(a, c, b); }
  for (const { side, z: [z0, z1], y: [y0, y1] } of s.panes ?? []) {
    const x = side * s.wall, p = (y: number, z: number) => new THREE.Vector3(x, y, z), [a, b, c, d] = [p(y0, z0), p(y0, z1), p(y1, z1), p(y1, z0)];
    if (side > 0) { add(a, b, c); add(a, c, d); } else { add(a, c, b); add(a, d, c); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(at.length / 3 * 2), 2));
  return g;
}

/** What a section needs for its light: a material of its own, as its windows are its own, and its panes from within with theirs. */
export function roomParts(s: Saloon, glass: ArrayLike<number>, solid: ArrayLike<number>): Pick<Built, 'room' | 'panes'> {
  const room = roomFor(s, glass, solid);
  return { room: roomy(room), panes: { geometry: panesWithin(s, glass), material: mirroring(room) } };
}
