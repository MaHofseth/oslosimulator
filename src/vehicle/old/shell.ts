/** The shapes of an older tram's cab: the shell that every such tram has, and the finer parts for the one being driven. In the cab's frame. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Rig, near, type Part, type Solid } from '../cab/model';
import { glassOf as flat, type Glass } from '../../shade/cab';
import { indoors } from '../../shade/dark';
import { uv, type Rect } from '../cab/layout';
import type { GlassPlan } from '../cab/glass';
import { Mesher, at, cell, loft } from '../mesh';
import { CAPS, LIVE, PAGE, lever, rectOf, spot, type DeskPlan, type Item, type Pane, type Partition, type Plate } from './desk';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), METAL = '#c3c7c6', BLACK = '#121415', RUBBER = '#17191a';
export const within = (p: DeskPlan, s: number, y: number, inset = 0): THREE.Vector3 => { const v = p.nose.skin(s, y, -inset); v.x -= p.eye[0]; v.z -= p.eye[1]; return v; };
/** How far past the side of the body a place in the cab is. Not for the very front, which is no side. */
export function past(p: DeskPlan, v: THREE.Vector3): number {
  const x = v.x + p.eye[0], d = v.z + p.eye[1];
  return d < 0.25 ? 0 : Math.abs(x) - Math.abs(p.nose.skin(p.nose.round(Math.min(d, p.back)), v.y).x);
}
/** The panes of a cab, for the light in it. */
export const windows = (p: DeskPlan): Glass[] => p.panes.flatMap(({ s, y }) => flat((a, b) => within(p, a, b), s, y));
/** A material for its shell and desk: `share` of the sun, `sky` of the sky. */
export const inCab = <M extends THREE.Material>(m: M, p: DeskPlan, share: number, sky?: number): M => indoors(m, share, sky, windows(p));
const solid = (f: Plate): Solid => ({ back: f.m.clone().multiply(at(0, 0, -0.06)).invert(), half: V(f.w / 2, f.h / 2, 0.055) });
/**
 * How much of the light gets to a place in the cab: less near the floor and close to the panels, more on what faces up, and least under the
 * desk, where few of the lines to the windscreen are free.
 */
function light(p: DeskPlan): (at: THREE.Vector3, n: THREE.Vector3) => number {
  const block = (w: number, h: number, d: number, x: number, y: number, z: number): Solid => ({ back: at(x, y, z).invert(), half: V(w / 2, h / 2, d / 2) });
  // The panels, what they stand on, the seat, and the desk itself: solid from the ledge to the floor.
  const solids = [...Object.values(p.faces).map(solid), ...p.stands.map(([w, h, d, , x, y, z]) => block(w, h, d, x, y, z)), block(0.5, 0.2, 0.5, 0.02, 1.42, 0.18), block(1.9, p.ledge - p.floor, 0.4, -p.eye[0], (p.ledge + p.floor) / 2, -0.82)];
  const inner = solids.map(({ back, half }) => ({ back, half: half.clone().subScalar(0.012) })), [{ s, y }] = p.panes, eyes = [-0.75, -0.25, 0.25, 0.75].flatMap((a) => [0.25, 0.8].map((b) => within(p, a * s[1], y[0] + b * (y[1] - y[0]))));
  const from = V(), a = V(), b = V();
  const free = (to: THREE.Vector3): boolean => !inner.some(({ back, half }) => {
    a.copy(from).applyMatrix4(back); b.copy(to).applyMatrix4(back).sub(a); let t0 = 0, t1 = 1;
    for (const k of ['x', 'y', 'z'] as const) { if (Math.abs(b[k]) < 1e-9) { if (Math.abs(a[k]) > half[k]) return false; continue; } const u = (-half[k] - a[k]) / b[k], v = (half[k] - a[k]) / b[k]; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); if (t0 > t1) return false; }
    return true;
  });
  return (q, n) => {
    from.copy(q).addScaledVector(n, 0.02); let seen = 1;
    if (q.y < p.ledge + 0.5) { seen = 0; for (const e of eyes) if (free(e)) seen += 1 / eyes.length; }
    return (0.5 + 0.5 * THREE.MathUtils.smoothstep(q.y, p.floor - 0.1, 1.55)) * (0.82 + 0.18 * n.y) * (0.55 + 0.45 * seen) * near(solids, q, n, 0.22, 0.62);
  };
}
/** Distance along a ray in the cab to the first solid thing, or Infinity. */
export function blocked(p: DeskPlan, ray: THREE.Ray): number {
  let near = Infinity; const hit = V();
  for (const { back, half } of Object.values(p.faces).map(solid)) { const r = ray.clone().applyMatrix4(back); if (r.intersectBox(new THREE.Box3(half.clone().negate(), half), hit)) near = Math.min(near, hit.distanceTo(r.origin)); }
  return near;
}

/** The inside of the body round the cab, all but the openings, and the rubber round each of those. `more` are further places round it where the light may change. */
export function walls(to: Mesher, p: DeskPlan, more: readonly number[] = []): void {
  const { nose, colours: c } = p, end = nose.reach[nose.reach.length - 1];
  const marks = [...nose.reach.slice(1).flatMap((s) => [s, -s]), ...p.panes.flatMap(({ s }) => s), ...more].filter((s) => Math.abs(s) <= end), ss = [...new Set([...marks, 0, ...[-0.6, -0.3, 0.3, 0.6]])].sort((a, b) => a - b);
  const rows = [...new Set([...nose.rows.map((r) => r[0]), ...p.panes.flatMap(({ y }) => y)])].filter((y) => y > p.floor - 0.35 && y <= p.ceiling + 0.25).sort((a, b) => a - b), grid = rows.map((y) => ss.map((s) => within(p, s, y)));
  const open = (s: number, y: number) => p.panes.some((q) => s > q.s[0] && s < q.s[1] && y > q.y[0] && y < q.y[1]);
  loft(grid, (i, j, normals) => { const s = (ss[j] + ss[j + 1]) / 2, y = (rows[i] + rows[i + 1]) / 2; if (!open(s, y)) cell(to, grid, normals, i, j, y < p.ledge ? c.low : c.lining, 0.035); });
  for (const { s: [a, b], y: [low, high] } of p.panes) {
    const loop = (grow: number, inset: number) => {
      const pts: THREE.Vector3[] = [], n = b - a > 1.2 ? 12 : 4, [l, r, d, u] = [a - grow, b + grow, low - grow, high + grow];
      for (let i = 0; i < n; i++) pts.push(within(p, l + ((r - l) * i) / n, d, inset));
      for (let i = 0; i < 4; i++) pts.push(within(p, r, d + ((u - d) * i) / 4, inset));
      for (let i = 0; i < n; i++) pts.push(within(p, r - ((r - l) * i) / n, u, inset));
      for (let i = 0; i <= 4; i++) pts.push(within(p, l, u - ((u - d) * i) / 4, inset));
      return pts;
    };
    for (const [x, y] of [[loop(0, -0.002), loop(0, 0.043)], [loop(0, 0.043), loop(0.03, 0.043)]]) to.sheet([x, y], RUBBER).sheet([y, x], RUBBER);
  }
}

/** The wall behind the driver, with its openings for the glass, from `left` to `right` of the middle; `dx` is where x is 0. Both the cab and the saloon have their own side of it. */
export function partition(to: Mesher, { sill, top, panes, door, hex }: Partition, [left, right]: readonly [number, number], [low, high]: readonly [number, number], z: number, deep: number, dx = 0): void {
  const box = (a: number, b: number, y0: number, y1: number, c = hex, more = 0) => { if (b - a > 1e-3) to.box(b - a, y1 - y0, deep + more, c, (a + b) / 2 - dx, (y0 + y1) / 2, z); };
  box(left, right, low, sill); box(left, right, top, high);
  let from = left; for (const [a, b] of panes) {
    box(from, a, sill, top); from = b;
    for (const y of [sill, top]) box(a - 0.012, b + 0.012, y - 0.012, y + 0.012, RUBBER, 0.008);
    for (const x of [a, b]) box(x - 0.012, x + 0.012, sill, top, RUBBER, 0.008);
  }
  box(from, right, sill, top);
  if (door) { for (const x of door) box(x - 0.004, x + 0.004, low, high, RUBBER, 0.004); box(door[0] + 0.03, door[0] + 0.05, sill - 0.24, sill - 0.08, METAL, 0.05); }
}

export function shell(p: DeskPlan): Mesher {
  const to = new Mesher(), { nose, colours: c, eye } = p, end = nose.reach[nose.reach.length - 1], back = p.back - eye[1], right = p.right - eye[0];
  walls(to, p);
  // The ledge under the windscreen, the ceiling, the floor, and the walls between the driver and the passengers.
  const n = 20, half = nose.reach[4] ?? 0.9, round = Array.from({ length: n + 1 }, (_, i) => -half + (2 * half * i) / n), edge = round.map((s) => within(p, s, p.ledge, 0.03));
  to.sheet([0, 0.5, 1].map((t) => edge.map((v) => v.clone().lerp(V(v.x * 0.92, p.ledge, -0.62), t))), c.plastic);
  to.sheet([p.ledge, 1.1, p.floor].map((y) => edge.map((v) => V(v.x * 0.92, y, -0.62))), c.plastic);
  const wide = within(p, end, 2).x - 0.06, left = within(p, -end, 2).x + 0.06, nearest = within(p, 0, p.ceiling).z + 0.1;
  to.box(wide - left, 0.02, back - nearest, c.ceiling, (wide + left) / 2, p.ceiling + 0.03, (back + nearest) / 2);
  to.box(right - left, 0.03, back + 0.62, c.floor, (right + left) / 2, p.floor - 0.015, (back - 0.62) / 2);
  if (p.partition) partition(to, p.partition, [left + eye[0], p.right], [p.floor, p.ceiling], back - 0.02, 0.04, eye[0]);
  else to.box(right - left, p.ceiling - p.floor, 0.04, c.lining, (right + left) / 2, (p.ceiling + p.floor) / 2, back - 0.02).box((right - left) * 0.42, 1.05, 0.012, '#39464e', right - 0.36, 2.05, back - 0.045);
  const tall = Math.min(1.55, (p.partition?.sill ?? 9) - p.floor - 0.03); // a cupboard, no higher than the glass
  to.box(0.46, tall, 0.3, c.frame, left + 0.27, p.floor + tall / 2, back - 0.2).box(0.4, 0.004, 0.006, RUBBER, left + 0.27, p.floor + 0.8, back - 0.352).box(0.1, 0.02, 0.006, METAL, left + 0.27, p.floor + 1.05, back - 0.353);
  // Half a wall on the right with a rail on top: from there the driver sees who gets on.
  to.box(0.035, 0.72, back - 0.1, c.lining, right, p.floor + 0.36, (back - 0.1) / 2 + 0.05).rod([right, p.floor + 0.76, 0.08], [right, p.floor + 0.76, back - 0.04], 0.018, '#f2c21c', 8).rod([right, p.floor, 0.08], [right, p.ceiling, 0.08], 0.02, '#f2c21c', 8);

  // The panels of the desk, each in a frame, the added screen, and the seat. What else there is only the driver sees (below).
  cases(to, p);
  const pad = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string, rx = 0) => to.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.35), hex, at(x, y, z, rx));
  pad(0.5, 0.12, 0.48, 0.02, 1.44, 0.17, c.cushion); pad(0.48, 0.6, 0.12, 0.02, 1.78, 0.47, c.cushion, 0.12); pad(0.52, 0.5, 0.06, 0.02, 1.76, 0.53, c.seat, 0.12); pad(0.27, 0.18, 0.1, 0.02, 2.19, 0.54, c.seat, 0.1);
  if (c.stripe) { pad(0.27, 0.12, 0.49, 0.02, 1.447, 0.165, c.stripe); pad(0.25, 0.61, 0.12, 0.02, 1.78, 0.462, c.stripe, 0.12); }
  to.add(new RoundedBoxGeometry(0.42, 0.07, 0.4, 2, 0.02), RUBBER, at(0.02, 1.35, 0.18)).add(new THREE.CylinderGeometry(0.1, 0.18, 1.34 - p.floor, 12), RUBBER, at(0.02, (1.34 + p.floor) / 2, 0.2));
  // The body narrows towards the front, and what is square in here must not stick out through it.
  return to.bend((v) => { const over = past(p, v); if (over > 0.004) v.x -= Math.sign(v.x + eye[0]) * (over + 0.03); }).fine(0.32, 0.035).shade(light(p));
}

/** The panels in their frames, what they stand on, and the added screen's case. */
function cases(to: Mesher, p: DeskPlan): void {
  for (const f of Object.values(p.faces)) to.add(new RoundedBoxGeometry(f.w + 0.016, f.h + 0.016, 0.07, 2, 0.008), p.colours.plastic, f.m.clone().multiply(at(0, 0, -0.036)));
  for (const s of p.stands) to.box(...s);
  if (p.added) to.add(new RoundedBoxGeometry(p.added.w + 0.03, p.added.h + 0.03, 0.03, 2, 0.008), BLACK, p.added.m.clone().multiply(at(0, 0, -0.017)));
}

/** The order in which the lights are printed on the page. */
export const printed = (p: DeskPlan): Item[] => p.items.filter((k) => k.kind !== 'switch');
export const capRect = (i: number, lit: boolean): Rect => { const k = i * 2 + (lit ? 1 : 0), row = Math.floor(PAGE[0] / CAPS.size); return [(k % row) * CAPS.size, CAPS.y + Math.floor(k / row) * CAPS.size, CAPS.size, CAPS.size]; };

/** Everything that only the driver sees. */
export function detail(p: DeskPlan) {
  const knobs = new Mesher(), faces = new Mesher(), caps = new Mesher(), live = new Mesher(), slow = new Mesher(), mirror = new Mesher(), parts = new Map<string, Part>(), capParts = new Map<string, Part>(), { colours: c } = p;
  const part = (id: string, frame: THREE.Matrix4, build: () => void) => { const from = knobs.vertices; build(); parts.set(id, { from, count: knobs.vertices - from, frame }); };
  const on = (m: THREE.Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => m.clone().multiply(at(x, y, z, rx, ry, rz));
  for (const f of Object.values(p.faces)) faces.face(f.w, f.h, on(f.m, 0, 0, 0.0008), uv(f.art, PAGE));

  const order = printed(p), [bw, bh] = p.button;
  for (const k of p.items) {
    const m = spot(p.faces[k.face], k.u, k.v), lamp = k.kind === 'lamp', w = k.w ?? bw, h = k.h ?? bh;
    if (k.kind === 'switch') { // a black handle, on a square plate of metal if it has one
      const g = Math.max(0.034, w) / 0.036;
      if (w) knobs.add(new THREE.BoxGeometry(w + 0.004, w + 0.004, 0.003), BLACK, on(m, 0, 0, 0.0015)).add(new THREE.BoxGeometry(w, w, 0.003), METAL, on(m, 0, 0, 0.003));
      part(k.id, m, () => {
        knobs.add(new THREE.CylinderGeometry(0.014 * g, 0.016 * g, 0.014, 20), BLACK, on(m, 0, 0, 0.01, Math.PI / 2));
        if (w) knobs.add(new RoundedBoxGeometry(0.011 * g, 0.036 * g, 0.018, 2, 0.003), c.knob, on(m, 0, 0.004 * g, 0.023)).add(new THREE.BoxGeometry(0.002 * g, 0.012 * g, 0.001), '#f2f4f4', on(m, 0, 0.014 * g, 0.0325));
        else knobs.add(new THREE.CylinderGeometry(0.0145, 0.0155, 0.02, 20), c.knob, on(m, 0, 0, 0.02, Math.PI / 2)).add(new THREE.BoxGeometry(0.002, 0.013, 0.001), '#f2f4f4', on(m, 0, 0.007, 0.0305));
      });
      continue;
    }
    if (k.round && p.rim) knobs.add(new THREE.RingGeometry(w / 2 + 0.0005, w / 2 + 0.0055, 16), p.rim, on(m, 0, 0, 0.0012));
    else if (k.round) knobs.add(new THREE.TorusGeometry(w / 2 + 0.002, 0.0032, 8, 28), BLACK, on(m, 0, 0, 0.002));
    else for (const [x, y, a, b] of [[0, h / 2 + 0.002, w + 0.007, 0.004], [0, -h / 2 - 0.002, w + 0.007, 0.004], [w / 2 + 0.002, 0, 0.004, h], [-w / 2 - 0.002, 0, 0.004, h]]) knobs.add(new THREE.BoxGeometry(a, b, 0.008), BLACK, on(m, x, y, 0.003));
    // The cap itself, with its sides.
    const from = caps.vertices, out = lamp ? 0.004 : 0.011, [u0, v0, u1, v1] = uv(capRect(order.indexOf(k), false), PAGE), face = V(0, 0, 1).transformDirection(m), n = k.round ? (p.rim ? 16 : 20) : 4;
    const put = (x: number, y: number, z: number, hex: string) => caps.vertex(V(x, y, z).applyMatrix4(m), face, hex, (u0 + u1) / 2 + (x / Math.max(w, h)) * 0.94 * (u1 - u0), (v0 + v1) / 2 + (y / Math.max(w, h)) * 0.94 * (v1 - v0));
    const ring = (g: number, z: number) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * 2 * Math.PI - Math.PI, r = k.round ? 1 : Math.SQRT2; return [(Math.cos(a) * r * (w - g)) / 2, (Math.sin(a) * r * (h - g)) / 2, z] as const; }), top = ring(0.004, out), low = ring(0.0005, -0.001);
    for (let i = 1; i < n - 1; i++) for (const j of [0, i, i + 1]) put(...top[j], '#fff');
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; for (const [q, hex] of [[low[i], '#555'], [low[j], '#555'], [top[j], '#aaa'], [low[i], '#555'], [top[j], '#aaa'], [top[i], '#aaa']] as const) put(...q, hex); }
    capParts.set(k.id, { from, count: caps.vertices - from, frame: m });
  }
  // Instruments behind glass, in their frames.
  for (const g of p.gauges) {
    const m = spot(p.faces[g.face], g.u, g.v), { w, h } = g;
    if (g.round) { // a disc of the picture, in a ring
      const [u0, v0, u1, v1] = uv(rectOf(g), LIVE), n = V(0, 0, 1).transformDirection(m), N = 32, at0 = (a: number, r: number) => { const x = Math.cos(a) * r, y = Math.sin(a) * r; live.vertex(V(x * w, y * h, 0.004).applyMatrix4(m), n, '#fff', u0 + (x + 0.5) * (u1 - u0), v0 + (y + 0.5) * (v1 - v0)); };
      for (let i = 0; i < N; i++) { at0(0, 0); at0((i / N) * 2 * Math.PI, 0.5); at0(((i + 1) / N) * 2 * Math.PI, 0.5); }
      knobs.add(new THREE.TorusGeometry(w / 2 + 0.004, 0.0055, p.rim ? 5 : 8, p.rim ? 24 : 40), '#33373a', on(m, 0, 0, 0.004)).add(new THREE.CylinderGeometry(w / 2 + 0.008, w / 2 + 0.008, 0.006, p.rim ? 24 : 40, 1, true), '#1d1f21', on(m, 0, 0, 0.001, Math.PI / 2));
      continue;
    }
    live.face(w, h, on(m, 0, 0, 0.004), uv(rectOf(g), LIVE));
    for (const [x, y, a, b] of [[0, h / 2 + 0.003, w + 0.012, 0.006], [0, -h / 2 - 0.003, w + 0.012, 0.006], [w / 2 + 0.003, 0, 0.006, h], [-w / 2 - 0.003, 0, 0.006, h]]) knobs.add(new THREE.BoxGeometry(a, b, 0.012), BLACK, on(m, x, y, 0.005));
    if (g.look === 'meter') knobs.add(new THREE.CylinderGeometry(0.0045, 0.0045, 0.005, 12), BLACK, on(m, 0, -h * 0.36, 0.006, Math.PI / 2));
  }
  // Sticks, each standing in a boot of rubber folds.
  for (const k of p.sticks) {
    const m = spot(p.faces[k.face], k.u, k.v), t = k.tall;
    part(k.id, m, () => knobs.add(new THREE.LatheGeometry([[0.021, 0], [0.021, 0.1], [0.015, 0.16], [0.018, 0.24], [0.0125, 0.32], [0.0155, 0.4], [0.01, 0.48], [0.012, 0.55], [0.006, 0.6]].map(([r, y]) => new THREE.Vector2(r, y * t)), 16).rotateX(Math.PI / 2), k.boot, m)
      .add(new THREE.CylinderGeometry(0.0075, 0.006, t * 0.42, 12), k.boot, on(m, 0, 0, t * 0.78, Math.PI / 2)).add(new THREE.SphereGeometry(0.009, 12, 8), k.boot, on(m, 0, 0, t)));
  }
  if (p.added) slow.face(p.added.w, p.added.h, p.added.m.clone().multiply(at(0, 0, 0.0005)));
  // The middle band of each camera's picture, the left one first.
  p.monitors?.forEach(({ m, w, h }, i) => mirror.face(w, h, m, [i / 2, 0.25, (i + 1) / 2, 0.75]));
  if (p.bare) cases(knobs, p); // there is no shell round it

  // The controller: a short lever with a black ball, in its slot; or a joystick, a grip in a round boot with a red button on top.
  const hinge = lever(p), { r: ball, reach } = p.knob ?? { r: 0.0245, reach: 0.146 };
  if (p.grip) {
    knobs.add(new THREE.CylinderGeometry(0.03, 0.036, 0.012, 20), BLACK, on(hinge, 0, 0.004, 0));
    part('lever', hinge, () => knobs.add(new THREE.LatheGeometry([[0.024, 0], [0.02, 0.012], [0.014, 0.02], [0.012, 0.03], [0.008, 0.036]].map(([x, y]) => new THREE.Vector2(x, y)), 12), RUBBER, hinge)
      .add(new THREE.CylinderGeometry(0.006, 0.006, reach * 0.4, 8), METAL, on(hinge, 0, reach * 0.4, 0)).add(new THREE.CylinderGeometry(ball * 0.85, ball, reach * 0.55, 12), c.knob, on(hinge, 0, reach * 0.72, 0))
      .add(new THREE.SphereGeometry(ball * 0.85, 12, 4, 0, 2 * Math.PI, 0, Math.PI / 2), c.knob, on(hinge, 0, reach, 0)).add(new THREE.CylinderGeometry(0.006, 0.006, 0.006, 10), '#c8281c', on(hinge, 0, reach + ball * 0.8, 0)));
  } else {
    knobs.add(new THREE.CylinderGeometry(0.03, 0.03, 0.034, 24, 1, false, -Math.PI / 2, Math.PI), BLACK, on(hinge, 0, -0.002, 0, 0, 0, Math.PI / 2));
    part('lever', hinge, () => knobs.add(new THREE.CylinderGeometry(0.007, 0.009, 0.1, 12), METAL, on(hinge, 0, reach - 0.066, 0)).add(new THREE.SphereGeometry(ball, 18, 12), c.knob, on(hinge, 0, reach, 0)));
  }
  const red = spot(p.faces[p.stop.face], p.stop.u, p.stop.v), r = p.stop.r;
  knobs.add(new THREE.CylinderGeometry(r * 0.64, r * 0.75, 0.014, 18), '#d9b21c', on(red, 0, 0, 0.006, Math.PI / 2));
  part('stopButton', red, () => knobs.add(new THREE.LatheGeometry([[0.01, 0.008], [0.01, 0.026], [r * 0.98, 0.0275], [r, 0.031], [r * 0.9, 0.037], [r * 0.5, 0.042], [0, 0.043]].map(([x, y]) => new THREE.Vector2(x, y)), 24).rotateX(Math.PI / 2), '#cf241c', red));
  // The bell is rung by foot, beside the dead man.
  if (!p.bare) for (const [x, w] of [[0.13, 0.16], [-0.1, 0.07], [0.32, 0.06]]) knobs.add(new RoundedBoxGeometry(w, 0.02, 0.1, 2, 0.005), BLACK, at(x, p.floor + 0.05, -0.42, 0.25));
  // The mirrors outside. Each picture is flipped, as in a mirror.
  p.mirrors.forEach(({ x, y, d, w, h }, i) => {
    const at0 = V(x - p.eye[0], y, d - p.eye[1]), look = new THREE.Matrix4().lookAt(V(0, 2.2, 0), at0, V(0, 1, 0)).setPosition(at0), s = Math.sign(x);
    mirror.face(w, h, look, [(i + 1) / 2, 0, i / 2, 1]);
    knobs.add(new RoundedBoxGeometry(w + 0.035, h + 0.035, 0.06, 2, 0.015), BLACK, on(look, 0, 0, -0.033)).rod([at0.x, y + h / 2, at0.z - 0.03], [at0.x - s * 0.02, y + h / 2 + 0.14, at0.z - 0.02], 0.016, p.arms ?? c.frame, 6).rod([at0.x - s * 0.02, y + h / 2 + 0.14, at0.z - 0.02], [s * 0.9 - p.eye[0], 2.98, 0.35 - p.eye[1]], 0.016, p.arms ?? c.frame, 6);
  });
  p.furnish(knobs, p);
  // Sun blind, lamp, and the part of the saloon beside the driver, which is out of sight with the rest of the first section, where that is not shown (behind.ts).
  const blind = RUN.map((k) => within(p, k * p.panes[0].s[1], p.panes[0].y[1] - 0.01, 0.06));
  if (!p.bare) knobs.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(blind), 16, 0.02, 8), '#8a8f90');
  part('lamp', new THREE.Matrix4(), () => knobs.box(0.3, 0.014, 0.1, '#f4f6f4', 0, p.ceiling - 0.01, -0.05));
  const right = p.right - p.eye[0], wide = within(p, p.nose.reach[p.nose.reach.length - 1], 1.6).x - 0.05, back = p.back - p.eye[1];
  if (!p.bare && !p.partition) knobs.box(wide - right, 0.03, back + 0.9, c.floor, (wide + right) / 2, p.floor - 0.32, (back - 0.9) / 2).box(wide - right, p.ceiling - p.floor + 0.3, 0.03, '#59656e', (wide + right) / 2, (p.ceiling + p.floor - 0.3) / 2, back);
  if (p.partition?.drop) knobs.box(wide - right + 0.1, p.partition.drop + 0.06, 0.03, p.partition.hex, (wide + right + 0.1) / 2, p.ceiling - p.partition.drop / 2, back);
  const lit = light(p); knobs.shade(p.shade ?? ((v, n) => Math.max(0.5, lit(v, n))));
  return { knobs: new Rig(knobs.build(), parts), caps: new Rig(caps.build(), capParts), faces: faces.build(), live: live.build(), slow: slow.build(), mirror: mirror.build(), triangles: knobs.triangles + caps.triangles + faces.triangles };
}
const RUN = Array.from({ length: 13 }, (_, i) => -0.97 + (1.94 * i) / 12);

/** The cloth of the sun blind, let down `t` of its way. */
export function blindGeometry(p: DeskPlan, t: number): THREE.BufferGeometry {
  const cloth = new Mesher(), top = p.panes[0].y[1] - 0.02, foot = top - 0.26 * t, hang = (y: number) => RUN.map((k) => within(p, k * p.panes[0].s[1], y, 0.065));
  for (const [a, b, hex] of [[foot, top, '#3a3d40'], [foot - 0.016, foot, METAL]] as const) cloth.sheet([hang(a), hang(b)], hex).sheet([hang(b), hang(a)], hex);
  return cloth.build();
}

/** The windows of this cab for rain, snow and wipers. */
export function glassOf(p: DeskPlan): GlassPlan {
  const [screen, ...rest] = p.panes, [from, to] = p.swing, swing = (to - from) / 2, ARMS = 8, BLADE = 12, f = (v: number) => v.toFixed(4), glazed: Pane[] = [screen, ...rest.filter((q) => !q.open)];
  return {
    half: screen.s[1], sill: screen.y[0], side: screen.s[1] + 0.02, swing, within: (s, y, inset) => within(p, s, y, inset), strips: p.wipers.flatMap(() => [ARMS, BLADE]),
    wiped: `if (abs(p.x) > ${f(screen.s[1])}) return -1e3;
          float best = -1e3; vec2 v; float r, a;
          ${p.wipers.map((w) => `v = p - vec2(${f(w.s)}, ${f(w.y)}); r = length(v); a = atan(v.x, v.y);
          if (r > ${f(w.near)} && r < ${f(w.far)} && a > ${f(from - 0.02)} && a < ${f(to + 0.02)}) best = max(best, last[int(clamp((a - ${f(from)}) / ${f(to - from)}, 0., 1.) * 63.)]);`).join('\n          ')}
          return best;`,
    lay(angle, put) {
      const a = angle + (from + to) / 2, c = Math.cos(a), d = Math.sin(a);
      for (const w of p.wipers) for (const [n, near, far, thick, out] of [[ARMS, 0, (w.near + w.far) / 2, 0.011, -0.045], [BLADE, w.near, w.far, 0.009, -0.03]] as const)
        for (let k = 0; k < n; k++) { const t = near + ((far - near) * k) / (n - 1); for (const e of [-thick, thick]) put(w.s + d * t + c * e, w.y + c * t - d * e, out); }
    },
    panes() {
      const pos: number[] = [], uvs: number[] = [], index: number[] = [];
      for (const { s: [a, b], y: [low, high] } of glazed) {
        const base = pos.length / 3, n = b - a > 1.2 ? 18 : 5, rows = 7;
        for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) { const s = a + ((b - a) * i) / n, y = low + ((high - low) * j) / rows, v = within(p, s, y); pos.push(v.x, v.y, v.z); uvs.push(s, y); }
        for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const q = base + j * (n + 1) + i; index.push(q, q + 1, q + n + 2, q, q + n + 2, q + n + 1); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(index);
      return g;
    },
  };
}
