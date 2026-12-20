/** The shapes of an older tram's cab: the shell that every such tram has, and the finer parts for the one being driven. In the cab's frame. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Rig, type Part } from '../cab/model';
import { uv, type Rect } from '../cab/layout';
import type { GlassPlan } from '../cab/glass';
import { Mesher, at, cell, loft } from '../mesh';
import { ADDED, CAPS, DIAL, GAUGES, LEVER, LIVE, MUSHROOM, PAGE, PIVOT, PRESS, PULL, spot, type DeskPlan, type Item, type Pane, type Plate } from './desk';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), METAL = '#c3c7c6', BLACK = '#121415', RUBBER = '#17191a';
export const within = (p: DeskPlan, s: number, y: number, inset = 0): THREE.Vector3 => { const v = p.nose.skin(s, y, -inset); v.x -= p.eye[0]; v.z -= p.eye[1]; return v; };
/** Less light near the floor, and more on what faces up. */
const light = (floor: number) => (p: THREE.Vector3, n: THREE.Vector3): number => (0.45 + 0.55 * THREE.MathUtils.smoothstep(p.y, floor - 0.1, 1.55)) * (0.82 + 0.18 * n.y);
const solid = (f: Plate) => ({ back: f.m.clone().multiply(at(0, 0, -0.06)).invert(), half: V(f.w / 2, f.h / 2, 0.055) });
/** Distance along a ray in the cab to the first solid thing, or Infinity. */
export function blocked(p: DeskPlan, ray: THREE.Ray): number {
  let near = Infinity; const hit = V();
  for (const { back, half } of Object.values(p.faces).map(solid)) { const r = ray.clone().applyMatrix4(back); if (r.intersectBox(new THREE.Box3(half.clone().negate(), half), hit)) near = Math.min(near, hit.distanceTo(r.origin)); }
  return near;
}

export function shell(p: DeskPlan): Mesher {
  const to = new Mesher(), { nose, colours: c, eye } = p, end = nose.reach[nose.reach.length - 1], back = p.back - eye[1], right = p.right - eye[0];
  // The inside of the body, all but the openings.
  const marks = [...nose.reach.slice(1).flatMap((s) => [s, -s]), ...p.panes.flatMap(({ s }) => s)].filter((s) => Math.abs(s) <= end), ss = [...new Set([...marks, 0, ...[-0.6, -0.3, 0.3, 0.6]])].sort((a, b) => a - b);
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
  // The ledge under the windscreen, the ceiling, the floor, and the walls between the driver and the passengers.
  const n = 20, half = nose.reach[4] ?? 0.9, round = Array.from({ length: n + 1 }, (_, i) => -half + (2 * half * i) / n), edge = round.map((s) => within(p, s, p.ledge, 0.03));
  to.sheet([0, 0.5, 1].map((t) => edge.map((v) => v.clone().lerp(V(v.x * 0.92, p.ledge, -0.62), t))), c.plastic);
  to.sheet([p.ledge, 1.1, p.floor].map((y) => edge.map((v) => V(v.x * 0.92, y, -0.62))), c.plastic);
  const wide = within(p, end, 2).x - 0.06, left = within(p, -end, 2).x + 0.06, nearest = within(p, 0, p.ceiling).z + 0.1;
  to.box(wide - left, 0.02, back - nearest, c.ceiling, (wide + left) / 2, p.ceiling + 0.03, (back + nearest) / 2);
  to.box(right - left, 0.03, back + 0.62, c.floor, (right + left) / 2, p.floor - 0.015, (back - 0.62) / 2);
  to.box(right - left, p.ceiling - p.floor, 0.04, c.lining, (right + left) / 2, (p.ceiling + p.floor) / 2, back - 0.02).box((right - left) * 0.42, 1.05, 0.012, '#39464e', right - 0.36, 2.05, back - 0.045);
  to.box(0.46, 1.55, 0.3, c.frame, left + 0.27, p.floor + 0.78, back - 0.2).box(0.4, 0.004, 0.006, RUBBER, left + 0.27, p.floor + 0.8, back - 0.352).box(0.1, 0.02, 0.006, METAL, left + 0.27, p.floor + 1.05, back - 0.353);
  // Half a wall on the right with a rail on top: from there the driver sees who gets on.
  to.box(0.035, 0.72, back - 0.1, c.lining, right, p.floor + 0.36, (back - 0.1) / 2 + 0.05).rod([right, p.floor + 0.76, 0.08], [right, p.floor + 0.76, back - 0.04], 0.018, '#f2c21c', 8).rod([right, p.floor, 0.08], [right, p.ceiling, 0.08], 0.02, '#f2c21c', 8);

  // The panels of the desk, each in a frame, and what they stand on.
  for (const f of Object.values(p.faces)) {
    const on = (x: number, y: number, z: number) => f.m.clone().multiply(at(x, y, z));
    to.add(new RoundedBoxGeometry(f.w + 0.016, f.h + 0.016, 0.07, 2, 0.008), c.plastic, on(0, 0, -0.036));
    const m = V().applyMatrix4(f.m), foot = m.y - 0.06 - p.floor, yaw = Math.atan2(f.m.elements[8], f.m.elements[10]);
    to.add(new THREE.BoxGeometry(f.w * 0.94, foot, Math.max(0.2, f.h * 0.6)), c.low, at(m.x, p.floor + foot / 2, m.z - 0.02, 0, yaw));
  }
  // The added screen on its arm, seat and armrests.
  to.add(new RoundedBoxGeometry(ADDED.w + 0.03, ADDED.h + 0.03, 0.03, 2, 0.008), BLACK, ADDED.m.clone().multiply(at(0, 0, -0.017))).rod([-0.6, 1.7, -0.7], [-0.57, 1.88, -0.64], 0.012, BLACK, 6);
  const pad = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string, rx = 0) => to.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.35), hex, at(x, y, z, rx));
  pad(0.5, 0.12, 0.48, 0.02, 1.44, 0.17, c.cushion); pad(0.48, 0.6, 0.12, 0.02, 1.78, 0.47, c.cushion, 0.12); pad(0.52, 0.5, 0.06, 0.02, 1.76, 0.53, c.seat, 0.12); pad(0.27, 0.18, 0.1, 0.02, 2.19, 0.54, c.seat, 0.1);
  to.add(new THREE.CylinderGeometry(0.1, 0.18, 1.38 - p.floor, 12), RUBBER, at(0.02, (1.38 + p.floor) / 2, 0.2));
  return to.shade(light(p.floor));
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
    const m = spot(p.faces[k.face], k.u, k.v), lamp = k.kind === 'lamp', w = lamp ? bw * 0.86 : bw, h = lamp ? bh * 0.7 : bh;
    if (k.kind === 'switch') { // a black handle on a square plate of metal
      knobs.add(new THREE.BoxGeometry(0.036, 0.036, 0.003), '#5a5f61', on(m, 0, 0, 0.002));
      part(k.id, m, () => knobs.add(new THREE.CylinderGeometry(0.016, 0.018, 0.012, 16), BLACK, on(m, 0, 0, 0.009, Math.PI / 2)).add(new RoundedBoxGeometry(0.011, 0.038, 0.018, 2, 0.003), c.knob, on(m, 0, 0, 0.022)).add(new THREE.BoxGeometry(0.002, 0.014, 0.001), '#f2f4f4', on(m, 0, 0.01, 0.0315)));
      continue;
    }
    for (const [x, y, a, b] of [[0, h / 2 + 0.002, w + 0.007, 0.004], [0, -h / 2 - 0.002, w + 0.007, 0.004], [w / 2 + 0.002, 0, 0.004, h], [-w / 2 - 0.002, 0, 0.004, h]]) knobs.add(new THREE.BoxGeometry(a, b, 0.008), BLACK, on(m, x, y, 0.003));
    // The cap itself, with its sides.
    const from = caps.vertices, out = lamp ? 0.004 : 0.011, [u0, v0, u1, v1] = uv(capRect(order.indexOf(k), false), PAGE), face = V(0, 0, 1).transformDirection(m);
    const put = (x: number, y: number, z: number, hex: string, edge = 1) => caps.vertex(V(x, y, z).applyMatrix4(m), face, hex, (u0 + u1) / 2 + (x / w) * 0.94 * edge * (u1 - u0), (v0 + v1) / 2 + (y / Math.max(w, h)) * 0.94 * edge * (v1 - v0));
    const ring = (g: number, z: number) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [(x * (w - g)) / 2, (y * (h - g)) / 2, z] as const), top = ring(0.004, out), low = ring(0.0005, -0.001);
    for (const i of [0, 1, 2, 0, 2, 3]) put(...top[i], '#fff');
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; for (const [q, hex] of [[low[i], '#555'], [low[j], '#555'], [top[j], '#aaa'], [low[i], '#555'], [top[j], '#aaa'], [top[i], '#aaa']] as const) put(...q, hex); }
    capParts.set(k.id, { from, count: caps.vertices - from, frame: m });
  }
  // Instruments behind glass, in their frames.
  const { main } = p.faces;
  for (const [[u, v, size], rect, big] of [[GAUGES.dial, DIAL, true], [GAUGES.pull, PULL, false], [GAUGES.press, PRESS, false]] as const) {
    const m = spot(main, u, v);
    const area = uv(rect, LIVE), front = on(m, 0, 0, 0.004);
    if (p.square) live.face(size, size, front, area);
    else for (let i = 0; i < 40; i++) for (const [a, far] of [[0, 0], [i, 1], [i + 1, 1]]) { // round, so that no dark corners show
      const x = (Math.cos((a * Math.PI) / 20) * far) / 2, y = (Math.sin((a * Math.PI) / 20) * far) / 2;
      live.vertex(V(x * size, y * size, 0).applyMatrix4(front), V(0, 0, 1).transformDirection(front), '#fff', (area[0] + area[2]) / 2 + x * (area[2] - area[0]), (area[1] + area[3]) / 2 + y * (area[3] - area[1]));
    }
    const r = size / 2 + 0.004;
    if (p.square) for (const [x, y, a, b] of [[0, r, size + 0.016, 0.008], [0, -r, size + 0.016, 0.008], [r, 0, 0.008, size], [-r, 0, 0.008, size]]) knobs.add(new THREE.BoxGeometry(a, b, 0.012), BLACK, on(m, x, y, 0.005));
    else knobs.add(new THREE.TorusGeometry(size / 2, big ? 0.006 : 0.005, 8, 36), METAL, on(m, 0, 0, 0.005));
  }
  slow.face(ADDED.w, ADDED.h, ADDED.m.clone().multiply(at(0, 0, 0.0005)));

  // The controller: a short lever with a black ball, in its slot.
  knobs.add(new THREE.CylinderGeometry(0.046, 0.046, 0.04, 24, 1, false, -Math.PI / 2, Math.PI), BLACK, new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(PIVOT.x, PIVOT.y - 0.01, PIVOT.z));
  part('lever', LEVER, () => knobs.add(new THREE.CylinderGeometry(0.007, 0.009, 0.1, 12), METAL, on(LEVER, 0, 0.08, 0)).add(new THREE.SphereGeometry(0.0245, 18, 12), c.knob, on(LEVER, 0, 0.146, 0)));
  const red = spot(p.faces[MUSHROOM.face], MUSHROOM.u, MUSHROOM.v), r = MUSHROOM.r;
  knobs.add(new THREE.CylinderGeometry(0.018, 0.021, 0.014, 18), '#d9b21c', on(red, 0, 0, 0.006, Math.PI / 2));
  part('stopButton', red, () => knobs.add(new THREE.LatheGeometry([[0.01, 0.008], [0.01, 0.026], [r * 0.98, 0.0275], [r, 0.031], [r * 0.9, 0.037], [r * 0.5, 0.042], [0, 0.043]].map(([x, y]) => new THREE.Vector2(x, y)), 24).rotateX(Math.PI / 2), '#cf241c', red));
  // The bell is rung by foot, beside the dead man.
  for (const [x, w] of [[0.13, 0.16], [-0.1, 0.07], [0.32, 0.06]]) knobs.add(new RoundedBoxGeometry(w, 0.02, 0.1, 2, 0.005), BLACK, at(x, p.floor + 0.05, -0.42, 0.25));
  // The mirrors outside. Each picture is flipped, as in a mirror.
  p.mirrors.forEach(({ x, y, d, w, h }, i) => {
    const at0 = V(x - p.eye[0], y, d - p.eye[1]), look = new THREE.Matrix4().lookAt(V(0, 2.2, 0), at0, V(0, 1, 0)).setPosition(at0), s = Math.sign(x);
    mirror.face(w, h, look, [(i + 1) / 2, 0, i / 2, 1]);
    knobs.add(new RoundedBoxGeometry(w + 0.035, h + 0.035, 0.06, 2, 0.015), BLACK, on(look, 0, 0, -0.033)).rod([at0.x, y + h / 2, at0.z - 0.03], [at0.x - s * 0.02, y + h / 2 + 0.14, at0.z - 0.02], 0.016, c.frame, 6).rod([at0.x - s * 0.02, y + h / 2 + 0.14, at0.z - 0.02], [s * 0.9 - p.eye[0], 2.98, 0.35 - p.eye[1]], 0.016, c.frame, 6);
  });
  // Sun blind, lamp, and the part of the saloon beside the driver, which is out of sight with the rest of the first section.
  const blind = RUN.map((k) => within(p, k * p.panes[0].s[1], p.panes[0].y[1] - 0.01, 0.06));
  knobs.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(blind), 16, 0.02, 8), '#8a8f90');
  part('lamp', new THREE.Matrix4(), () => knobs.box(0.3, 0.014, 0.1, '#f4f6f4', 0, p.ceiling - 0.01, -0.05));
  const right = p.right - p.eye[0], wide = within(p, p.nose.reach[p.nose.reach.length - 1], 1.6).x - 0.05, back = p.back - p.eye[1];
  knobs.box(wide - right, 0.03, back + 0.9, c.floor, (wide + right) / 2, p.floor - 0.32, (back - 0.9) / 2).box(wide - right, p.ceiling - p.floor + 0.3, 0.03, '#59656e', (wide + right) / 2, (p.ceiling + p.floor - 0.3) / 2, back);
  knobs.shade((v, n) => Math.max(0.55, light(p.floor)(v, n)));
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
