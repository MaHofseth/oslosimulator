/**
 * The assistant at the till of Big Dipper, whole, in code: one skinned body and one skinned mesh of hair, with the head of
 * clerkFace.ts on the same bones. Arms reach for places over the counter, so that the hands lie where they should.
 */
import * as THREE from 'three';
import { HEAD, KEY, SIZE, SKIN, clamp, lerp, lit, makeHair, makeHead, merge, paint, random, smooth, surface, type Mouth, type Weight } from './clerkFace';
import { CLERK } from './place';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** She stands this much closer to the counter than CLERK, so that her hands reach it. The figure's own frame starts there. */
const STEP = 0.34;
/** The counter's back edge in the figure's frame. */
const EDGE = CLERK.v - 12.8 - STEP, TOP = 1.05;
const HIPS = 0, CHEST = 1, NECK = 2, SKULL = 3, UPPER = 4, FORE = 5, HAND = 6, FINGERS = 7; // the other arm follows at +4
const SHOULDER = V(0.155, 1.372, -0.006), UP = 0.28, LOW = 0.235, KNUCKLE = 0.085, WAIST = 1.06, NAPE = 1.43, JOINT = 1.478;

// ---- Clothes, all on one sheet ----
const SHEET = 1024;
type Cell = readonly [x: number, y: number, w: number, h: number];
const CELL = { tee: [0, 0, 512, 512], stripes: [512, 0, 256, 512], denim: [768, 0, 256, 512], cloth: [0, 512, 512, 512], white: [512, 512, 128, 128], badge: [640, 512, 384, 160] } satisfies Record<string, Cell>;
const on = ([x, y, w, h]: Cell, u: number, v: number): [number, number] => [(x + 3 + clamp(u, 0, 1) * (w - 6)) / SHEET, 1 - (y + 3 + (1 - clamp(v, 0, 1)) * (h - 6)) / SHEET];
const white = () => on(CELL.white, 0.5, 0.5);
/** The Plough as it stands in the sky, in metres on the chest. */
const STARS: [number, number, number][] = [[-0.088, 0.02, 1], [-0.057, 0.031, 1.1], [-0.03, 0.02, 1], [0, 0.009, 0.8], [0.011, -0.027, 1], [0.061, -0.025, 1.05], [0.07, 0.018, 1.2]];
const clothes = () => paint(SHEET, SHEET, (c) => {
  const r = random(7), weave = ([x, y, w, h]: Cell, css: string, n: number, a: number) => {
    c.fillStyle = css; c.fillRect(x, y, w, h);
    for (let i = 0; i < n; i++) { c.fillStyle = r() > 0.5 ? `rgba(255,255,255,${a * r()})` : `rgba(0,0,0,${a * r()})`; c.fillRect(x + r() * w, y + r() * h, 1 + r() * 2, 1 + r() * 3); }
  };
  const fold = (x: number, y: number, dx: number, dy: number, w: number, a: number) => { for (const [s, css] of [[-0.35, `rgba(0,0,0,${a})`], [0.35, `rgba(255,255,255,${a * 0.45})`]] as const) { c.strokeStyle = css; c.lineWidth = w; c.lineCap = 'round'; c.filter = `blur(${w * 0.55}px)`; c.beginPath(); c.moveTo(x + s * w, y); c.quadraticCurveTo(x + dx * 0.5 + s * w + 6, y + dy * 0.5, x + dx + s * w, y + dy); c.stroke(); } c.filter = 'none'; };
  for (const cell of [CELL.tee, CELL.cloth]) {
    weave(cell, '#3b3a40', 9000, 0.03);
    c.save(); c.beginPath(); c.rect(...(cell as unknown as [number, number, number, number])); c.clip(); c.translate(cell[0], cell[1]);
    for (const [x, y, dx, dy, w] of [[96, 150, 70, 60, 12], [416, 150, -70, 60, 12], [120, 330, 30, 130, 14], [392, 330, -26, 130, 14], [210, 380, -10, 120, 11], [300, 390, 14, 110, 12], [160, 250, 50, 40, 9], [352, 250, -50, 40, 9]]) fold(x, y, dx, dy, w, 0.34);
    c.restore();
  }
  // The shop's seven stars, with the lines between them as thin chalk.
  const px = 512 / 0.44, X = (x: number) => 262 + x * px, Y = (y: number) => 512 - (1.232 + y - 0.94) * (512 / 0.5);
  c.strokeStyle = 'rgba(240,232,212,.5)'; c.lineWidth = 1.6; c.beginPath(); STARS.forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)))); c.lineTo(X(STARS[3][0]), Y(STARS[3][1])); c.stroke();
  c.fillStyle = '#f4ecd8';
  for (const [x, y, k] of STARS) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, R = (i % 2 ? 4.6 : 10.5) * k; c.lineTo(X(x) + Math.cos(a) * R, Y(y) + Math.sin(a) * R); } c.fill(); }
  c.font = '800 23px "Avenir Next", Avenir, Futura, "Century Gothic", Arial, sans-serif'; c.textAlign = 'center'; c.fillText('big dipper', 256, Y(-0.062));
  // Striped jersey.
  weave(CELL.stripes, '#efe6d3', 5000, 0.06);
  for (let i = 0; i < 17; i++) { c.fillStyle = '#8e3236'; c.fillRect(512, 8 + i * 30, 256, 12); }
  for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '40,20,20'},${r() * 0.07})`; c.fillRect(512 + r() * 256, r() * 512, 1, 3 + r() * 5); }
  // Denim: twill, worn pale along the front of the leg.
  weave(CELL.denim, '#4a6384', 9000, 0.12);
  const g = c.createLinearGradient(768, 0, 1024, 0); g.addColorStop(0, 'rgba(20,30,50,.35)'); g.addColorStop(0.5, 'rgba(190,210,228,.28)'); g.addColorStop(1, 'rgba(20,30,50,.35)'); c.fillStyle = g; c.fillRect(768, 0, 256, 512);
  c.fillStyle = '#fff'; c.fillRect(512, 512, 128, 128);
  const [bx, by, bw, bh] = CELL.badge;
  c.fillStyle = '#f7f1e3'; c.fillRect(bx, by, bw, bh); c.fillStyle = '#1d4a3a'; c.fillRect(bx, by, bw, 44);
  c.fillStyle = '#f7f1e3'; c.font = '800 28px "Avenir Next", Avenir, Futura, Arial, sans-serif'; c.fillText('big dipper', bx + bw / 2, by + 32);
  c.fillStyle = '#22302b'; c.font = '700 43px "Avenir Next", Avenir, "Helvetica Neue", Arial, sans-serif'; c.fillText('Her for å hjelpe', bx + bw / 2, by + 115, bw - 26);
});

// ---- The body, in the figure's frame with the arms hanging straight down ----
type Row = [y: number, wide: number, front: number, back: number, z?: number];
const TORSO: Row[] = [[1.452, 0.052, 0.047, 0.05], [1.44, 0.064, 0.056, 0.06], [1.428, 0.094, 0.062, 0.069], [1.414, 0.127, 0.068, 0.077], [1.398, 0.153, 0.074, 0.083], [1.374, 0.169, 0.082, 0.091], [1.335, 0.166, 0.093, 0.097], [1.29, 0.155, 0.104, 0.097], [1.24, 0.148, 0.112, 0.092], [1.18, 0.142, 0.11, 0.085], [1.1, 0.14, 0.105, 0.084], [1.02, 0.152, 0.107, 0.103], [0.955, 0.168, 0.114, 0.123]];
const JEANS: Row[] = [[1.05, 0.12, 0.083, 0.076], [1.0, 0.133, 0.088, 0.086], [0.94, 0.156, 0.097, 0.11], [0.88, 0.173, 0.1, 0.117], [0.83, 0.17, 0.09, 0.1], [0.79, 0.12, 0.06, 0.06]];
function row(rows: Row[], y: number, k: 1 | 2 | 3): number {
  for (let i = 1; i < rows.length; i++) if (y >= rows[i][0]) { const a = rows[i - 1], b = rows[i]; return lerp(b[k], a[k], smooth(y, b[0], a[0]) * 0.5 + clamp((y - b[0]) / (a[0] - b[0]), 0, 1) * 0.5); }
  return rows[rows.length - 1][k];
}
/** Around the trunk at a height: `b` is 0 in front and grows towards her left. */
function trunk(rows: Row[], y: number, b: number, out: THREE.Vector3, loose = 0): THREE.Vector3 {
  const s = Math.sin(b), c = Math.cos(b), n = 2 / lerp(2.35, 2.05, smooth(y, 1.22, 1.34)), x = Math.sign(s) * Math.abs(s) ** n * row(rows, y, 1);
  let z = c > 0 ? c ** n * row(rows, y, 2) : -((-c) ** n) * row(rows, y, 3);
  if (c > 0 && loose) z += c * 0.011 * Math.exp(-(((Math.abs(x) - 0.066) / 0.05) ** 2) - ((y - 1.245) / 0.055) ** 2);
  const f = loose * smooth(-y, -1.22, -1.0) * (Math.sin(b * 7 + y * 9) * 0.0035 + Math.sin(b * 11 - y * 23) * 0.002);
  return out.set(x * (1 + f * 5), y, z * (1 + f * 7));
}
/** The front of the shirt straight behind a place on the chest. */
function chestAt(x: number, y: number, off: number, out: THREE.Vector3): THREE.Vector3 {
  let lo = -1.5, hi = 1.5;
  for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; trunk(TORSO, y, m, out, 1); if (out.x < x) lo = m; else hi = m; }
  out.z += off; return out;
}
const tube = (rows: number, cols: number, at: (s: number, o: { x: number; y: number; z: number; rx: number; rz: number }) => void, look: Parameters<typeof surface>[3]) => {
  const o = { x: 0, y: 0, z: 0, rx: 0, rz: 0 };
  return surface(rows, cols, (s, t, out) => { at(s, o); const b = t * Math.PI * 2; out.set(o.x + Math.sin(b) * o.rx, o.y, o.z + Math.cos(b) * o.rz); }, { closed: true, ...look });
};
const steps = (s: number, list: number[]) => { const f = clamp(s, 0, 1) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(f)); return lerp(list[i], list[i + 1], f - i); };

function makeBody(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], skin = new THREE.Color(SKIN), one = (b: number) => (): Weight => [b, b, 0];
  const chest = (p: THREE.Vector3): Weight => { const a = smooth(Math.abs(p.x), 0.11, 0.185) * smooth(p.y, 1.2, 1.33) * 0.5; return a > 0.001 ? [CHEST, p.x > 0 ? UPPER : UPPER + 4, a] : [CHEST, HIPS, smooth(-p.y, -1.12, -0.96) * 0.8]; };
  // Shirt, front and back apart so that the print does not wrap.
  for (const back of [0, 1]) parts.push(surface(19, 18, (s, t, out) => { trunk(TORSO, lerp(1.452, 0.955, s ** 1.25), (t - 0.5) * Math.PI + back * Math.PI, out, 1); }, { weight: chest, uv: (_s, _t, p) => on(back ? CELL.cloth : CELL.tee, p.x / 0.44 + 0.5, (p.y - 0.94) / 0.5), color: (s, _t, _p, c) => { c.setScalar(s > 0.93 ? 0.8 : 1); } }));
  parts.push(surface(1, 20, (s, t, out) => { trunk(TORSO, 0.955, t * Math.PI * 2, out, 1); out.multiply(V(1 - s * 0.14, 1, 1 - s * 0.14)); out.y += s * 0.05; }, { closed: true, weight: chest, uv: () => on(CELL.cloth, 0.5, 0.5), color: new THREE.Color(0.4, 0.4, 0.4) }));
  // Ribbed collar, the jersey under it, the neck.
  const collar = (y: number, wide: number, deep: number, r: number, cell: Cell, css: string, v: number) => parts.push(surface(5, 20, (s, t, out) => { const a = s * Math.PI * 2, b = t * Math.PI * 2, R = Math.cos(a) * r; out.set(Math.sin(b) * (wide + R), y - Math.cos(b) * 0.012 + Math.sin(a) * r * 1.25, Math.cos(b) * (deep + R) - 0.002); }, { closed: true, flip: true, weight: one(CHEST), uv: (s) => on(cell, 0.5, v + s * 0.03), color: new THREE.Color(css) }));
  collar(1.447, 0.0555, 0.0515, 0.0052, CELL.cloth, '#ffffff', 0.5); collar(1.4545, 0.0505, 0.047, 0.005, CELL.stripes, '#ffffff', 0.958);
  parts.push(tube(7, 18, (s, o) => { o.y = lerp(1.515, 1.425, s); o.z = lerp(0.012, -0.006, s); o.rx = steps(s, [0.0445, 0.0435, 0.0435, 0.0455, 0.052]); o.rz = steps(s, [0.047, 0.046, 0.046, 0.048, 0.054]); }, { uv: white, weight: (p) => (p.y > 1.465 ? [NECK, SKULL, smooth(p.y, 1.465, 1.51)] : [CHEST, NECK, smooth(p.y, 1.43, 1.465)]), color: (s, _t, p, c) => { c.copy(skin).multiplyScalar(lerp(0.62, 0.96, smooth(s, 0.1, 0.8)) * (p.z > 0 ? 1 : 0.9)); c.r *= 1.05; } }));
  // Name badge on her left.
  parts.push(surface(4, 6, (s, t, out) => { const e = Math.min(s, 1 - s, t, 1 - t); chestAt(0.083 + (t - 0.5) * 0.078, 1.312 + (0.5 - s) * 0.0325, e < 0.05 ? 0.001 : 0.0078, out); }, { weight: one(CHEST), uv: (s, t) => on(CELL.badge, (t - 0.1) / 0.8 * 0.94 + 0.03, 1 - ((s - 0.15) / 0.7 * 0.94 + 0.03)) }));
  // Jeans, belt and boots.
  parts.push(surface(9, 26, (s, t, out) => trunk(JEANS, lerp(1.05, 0.79, s), t * Math.PI * 2, out), { closed: true, weight: (p) => [HIPS, CHEST, smooth(p.y, 1.0, 1.08) * 0.7], uv: (s, t) => on(CELL.denim, Math.abs(((t * 2 + 0.5) % 1) * 2 - 1) * 0.5 + 0.25, 1 - s * 0.3) }));
  for (const side of [1, -1]) {
    parts.push(tube(10, 14, (s, o) => { o.x = side * steps(s, [0.083, 0.086, 0.088, 0.09, 0.094]); o.y = lerp(0.86, 0.13, s); o.z = steps(s, [-0.006, 0.004, 0.008, -0.004, -0.014]); o.rx = steps(s, [0.087, 0.078, 0.062, 0.054, 0.052, 0.054]); o.rz = steps(s, [0.098, 0.084, 0.066, 0.06, 0.057, 0.058]); }, { weight: one(HIPS), uv: (s, t) => on(CELL.denim, Math.abs(((t + 0.5) % 1) * 2 - 1) * 0.5 + 0.25, 1 - s), color: (s, _t, _p, c) => { c.setScalar(s > 0.95 ? 1.35 : 1); } }));
    // Boot: rings along the foot from heel to toe, flat below.
    const leather = new THREE.Color('#5d3427'), sole = new THREE.Color('#2a211d');
    parts.push(surface(9, 10, (row, t, out) => {
      const s = 0.5 - 0.5 * Math.cos(row * Math.PI), b = t * Math.PI * 2, k = Math.sqrt(1 - Math.max(0, 1 - s * 6) ** 2) * (s > 0.8 ? Math.sqrt(Math.max(0, 1 - ((s - 0.8) / 0.2) ** 2)) : 1), h = steps(s, [0.07, 0.1, 0.12, 0.1, 0.08, 0.066, 0.052]) * lerp(k, 1, 0.45), w = steps(s, [0.034, 0.037, 0.036, 0.041, 0.047, 0.047, 0.042]) * k;
      out.set(side * (0.095 + s * 0.02) + Math.cos(b) * w, Math.max(0, h * 0.42 + Math.sin(b) * h * 0.58), -0.076 + s * 0.24);
    }, { closed: true, weight: one(HIPS), uv: white, color: (_s, _t, p, c) => { c.copy(p.y < 0.026 ? sole : leather); }, flip: true }));
    parts.push(tube(3, 14, (s, o) => { o.x = side * 0.0945; o.y = lerp(0.2, 0.07, s); o.z = -0.013; o.rx = 0.045; o.rz = 0.045; }, { weight: one(HIPS), uv: white, color: leather }));
  }
  for (const side of [1, -1]) {
    const up = side > 0 ? UPPER : UPPER + 4, fore = up + FORE - UPPER, hand = up + HAND - UPPER, tips = up + FINGERS - UPPER, x0 = side * SHOULDER.x, elbow = SHOULDER.y - UP, wrist = elbow - LOW;
    // Short sleeve, open and turned in below.
    parts.push(surface(10, 14, (s, t, out) => {
      const b = t * Math.PI * 2, d = s < 0.4 ? s / 0.4 : 1, f = smooth(s, 0.4, 0.92), inn = s > 0.95;
      const r = (inn ? 0.042 : lerp(0.0465, 0.0555, f)) * Math.sin(d * Math.PI / 2) + (s > 0.5 && !inn ? Math.sin(b * 4 + s * 9) * 0.0014 : 0);
      out.set(x0 + side * (0.002 - 0.014 * (1 - d)) + Math.sin(b) * r, SHOULDER.y - 0.044 + Math.cos(d * Math.PI / 2) * 0.059 - (s > 0.4 ? Math.min(1, (s - 0.4) / 0.55) * (0.11 + Math.sin(b) * side * 0.012) : 0) + (inn ? 0.02 : 0), SHOULDER.z + Math.cos(b) * r * lerp(1.42, 1.05, smooth(s, 0.2, 0.85)));
    }, { closed: true, weight: (p) => [CHEST, up, smooth(-p.y, -1.4, -1.28) * 0.7 + 0.3 * smooth(side * p.x, 0.1, 0.19)], uv: (s, t) => on(CELL.cloth, 0.2 + Math.abs(t * 2 - 1) * 0.4, 0.9 - s * 0.5), color: (s, _t, _p, c) => { c.setScalar(s > 0.95 ? 0.4 : s > 0.83 ? 0.82 : 1); } }));
    // Striped sleeve down to the wrist.
    parts.push(surface(18, 12, (s, t, out) => {
      const b = t * Math.PI * 2, end = s > 0.97, y = lerp(SHOULDER.y - 0.085, wrist + 0.004, Math.min(1, s / 0.97)), r = end ? 0.017 : steps(s / 0.97, [0.034, 0.0385, 0.038, 0.036, 0.0355, 0.0365, 0.034, 0.0305, 0.027, 0.0262]) + Math.sin(b * 3 + s * 40) * 0.0009;
      out.set(x0 + Math.sin(b) * r, y + (end ? 0.012 : 0), SHOULDER.z + Math.cos(b) * r);
    }, { closed: true, weight: (p) => [up, fore, smooth(-p.y, -elbow - 0.032, -elbow + 0.032)], uv: (s, t) => on(CELL.stripes, Math.abs(t * 2 - 1), 1 - s), color: (s, _t, _p, c) => { c.setScalar(s > 0.97 ? 0.5 : 1); } }));
    // Hand: fingers down, thumb forward, palm towards her. The fingers have a bone of their own.
    const put = (x: number, y: number, z: number, out: THREE.Vector3) => out.set(x0 + side * x, wrist + y, SHOULDER.z + z), tone = (_s: number, _t: number, p: THREE.Vector3, c: THREE.Color) => { c.copy(skin).multiplyScalar(0.94); const k = Math.exp(-(((p.y - wrist + 0.082) / 0.012) ** 2)); c.g *= 1 - 0.1 * k; c.b *= 1 - 0.1 * k; };
    parts.push(surface(9, 12, (s, t, out) => {
      const b = t * Math.PI * 2, c = Math.cos(b), n = Math.sin(b), y = lerp(0.016, -0.0965, s), end = s > 0.88 ? Math.sqrt(Math.max(0, 1 - ((s - 0.88) / 0.12) ** 2)) : 1;
      put(Math.sign(n) * Math.abs(n) ** 0.85 * steps(s, [0.0145, 0.0145, 0.0155, 0.0155, 0.0135, 0.0115]) * end - 0.002 * Math.sin(s * 3), y, Math.sign(c) * Math.abs(c) ** 0.8 * steps(s, [0.0185, 0.0195, 0.027, 0.034, 0.0365, 0.036]) * lerp(end, 1, 0.5) + 0.002, out);
    }, { closed: true, flip: side < 0, weight: one(hand), uv: white, color: tone }));
    const finger = (pts: THREE.Vector3[], r0: number, r1: number, bone: number) => {
      const curve = new THREE.CatmullRomCurve3(pts), A = V(), T = V(), X = V(), Z = V(0, 0, 1);
      parts.push(surface(7, 8, (s, t, out) => {
        const along = steps(s, [0, 0.22, 0.45, 0.67, 0.87, 1, 1, 1]), tip = steps(s, [0, 0, 0, 0, 0, 0, 0.72, 1]), b = t * Math.PI * 2, r = lerp(r0, r1, along) * Math.sqrt(Math.max(0, 1 - tip * tip)) * (1 + 0.05 * Math.cos(along * 9));
        curve.getPoint(along, A); curve.getTangent(along, T); X.crossVectors(T, Z).normalize(); out.crossVectors(X, T).normalize().multiplyScalar(Math.cos(b) * r).addScaledVector(X, -Math.sin(b) * r).add(A).addScaledVector(T, tip * r1 * 0.95); put(out.x, out.y, out.z, out);
      }, { closed: true, flip: side > 0, weight: one(bone), uv: white, color: (s, t, p, c) => { tone(s, t, p, c); const k = 1 - 0.3 * Math.abs(Math.cos(t * Math.PI * 2)) ** 3 * (1 - s * 0.6); c.r *= lerp(k, 1, 0.3); c.g *= k; c.b *= k; } }));
    };
    const fan = [[0.0265, 0.068, 0.006, 0.0078], [0.0095, 0.0765, 0.002, 0.008], [-0.008, 0.071, -0.002, 0.0077], [-0.0245, 0.056, -0.007, 0.0068]];
    for (const [z, l, spread, r] of fan) finger([V(0, -0.078, z), V(0.0005, -KNUCKLE - l * 0.3, z + spread * 0.4), V(-0.003, -KNUCKLE - l * 0.68, z + spread * 0.8), V(-0.0095, -KNUCKLE - l, z + spread)], r, r * 0.78, tips);
    finger([V(0, -0.014, 0.016), V(-0.006, -0.036, 0.034), V(-0.0105, -0.061, 0.045), V(-0.0125, -0.083, 0.0475)], 0.0112, 0.0074, hand);
  }
  return merge(parts);
}

// ---- Motion ----
interface Arm { side: number; upper: THREE.Bone; fore: THREE.Bone; hand: THREE.Bone; fingers: THREE.Bone; at: THREE.Vector3; speed: THREE.Vector3; goal: THREE.Vector3; turn: THREE.Quaternion; turnGoal: THREE.Quaternion; pole: THREE.Vector3; poleGoal: THREE.Vector3; curl: number; curlGoal: number }
const a = V(), b = V(), c = V(), d = V(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
/** How a hand is held: where the fingers point and where the palm faces. */
function held(side: number, fingers: THREE.Vector3, palm: THREE.Vector3, out: THREE.Quaternion): void {
  b.copy(fingers).normalize().negate(); a.copy(palm).addScaledVector(b, -palm.dot(b)).normalize().multiplyScalar(-side); c.crossVectors(a, b);
  out.setFromRotationMatrix(m.makeBasis(a, b, c));
}
const ease = (from: number, to: number, rate: number, dt: number) => lerp(to, from, Math.exp(-rate * dt));

export class Clerk {
  /** Stands at CLERK in the frame of place.ts, facing the door. */
  readonly group = new THREE.Group();
  /** Not drawn, but a ray hits it. */
  readonly body: THREE.Object3D;
  private readonly head = makeHead();
  private readonly bones: THREE.Bone[] = [];
  private readonly arms: Arm[];
  private readonly target = V();
  private readonly f = V();
  private readonly p = V();
  private watching = false; private near = false;
  private time = 0; private waving = 0; private ringing = 0; private talking = 0; private pleased = 0;
  private yaw = 0; private pitch = 0; private turnBody = 0; private bow = 0; private tilt = 0;
  private blink = 2; private shut = 0; private nextMouth = 0; private shape: Mouth = 'smile'; private gazeX = 0; private gazeY = 0; private dart = 0; private dartX = 0; private dartY = 0;
  private readonly chance = random(17);

  constructor() {
    this.group.name = 'Clerk'; this.group.position.set(CLERK.u, 0, -CLERK.v);
    const figure = new THREE.Group(); figure.position.z = STEP; this.group.add(figure);
    const bone = (parent: THREE.Object3D, x: number, y: number, z: number) => { const k = new THREE.Bone(); k.position.set(x, y, z); parent.add(k); this.bones.push(k); return k; };
    const hips = bone(figure, 0, 0.95, 0), chest = bone(hips, 0, WAIST - 0.95, 0), neck = bone(chest, 0, NAPE - WAIST, -0.004), skull = bone(neck, 0, JOINT - NAPE, 0.012);
    this.arms = [1, -1].map((side) => {
      const upper = bone(chest, side * SHOULDER.x, SHOULDER.y - WAIST, SHOULDER.z), fore = bone(upper, 0, -UP, 0), hand = bone(fore, 0, -LOW, 0), fingers = bone(hand, 0, -KNUCKLE, 0);
      return { side, upper, fore, hand, fingers, at: side > 0 ? V(0.2, 0.87, 0.04) : V(-0.2, 1.0815, EDGE + 0.05), speed: V(), goal: V(), turn: new THREE.Quaternion(), turnGoal: new THREE.Quaternion(), pole: V(side * 0.4, -0.3, -0.8), poleGoal: V(), curl: 0.3, curlGoal: 0.3 };
    });
    this.group.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(this.bones), hair = makeHair(SKULL, CHEST);
    const cloth = lit(new THREE.MeshStandardMaterial({ map: clothes(), vertexColors: true, roughness: 0.8 }), '#dcc6b4', '#745a50');
    for (const [g, mat] of [[makeBody(), cloth], [hair.geometry, hair.material]] as const) {
      const mesh = new THREE.SkinnedMesh(g, mat); figure.add(mesh); mesh.updateMatrixWorld(true); mesh.bind(skeleton); mesh.receiveShadow = true; mesh.boundingSphere = new THREE.Sphere(V(0, 0.9, 0), 1.4); mesh.raycast = () => {};
    }
    this.head.group.position.set(HEAD.x, HEAD.y - JOINT, HEAD.z - 0.008); this.head.group.scale.setScalar(SIZE); skull.add(this.head.group);
    this.head.group.traverse((o) => { o.raycast = () => {}; });
    const shape = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 1.2, 4, 10), new THREE.MeshBasicMaterial({ visible: false })); shape.position.set(0, 0.87, STEP); shape.name = 'clerk'; this.group.add(shape); this.body = shape;
    for (let i = 0; i < 90; i++) this.update(1 / 30); // into her stance before anybody sees her
  }

  /** Looks at a place in the frame of place.ts, or ahead. */
  look(at?: THREE.Vector3): void { this.watching = !!at; if (at) this.target.copy(at); }
  wave(): void { this.waving = 2.4; this.pleased = 3.2; }
  /** Works at the till for so many seconds. */
  ring(seconds: number): void { this.ringing = seconds; }
  talk(seconds: number): void { this.talking = seconds; this.pleased = seconds + 1.4; }

  update(dt: number): void {
    const t = (this.time += dt), left = this.arms[0], right = this.arms[1], chest = this.bones[CHEST], neck = this.bones[NECK], skull = this.bones[SKULL], waving = this.waving > 0, ringing = this.ringing > 0, talking = this.talking > 0;
    this.waving -= dt; this.ringing -= dt; this.talking -= dt; this.pleased -= dt;
    KEY.value.set(0.35, 0.75, 0.58).normalize().transformDirection(this.group.matrixWorld);

    // Where she looks: the eyes first, then the head, the body a little.
    let wantYaw = Math.sin(t * 0.23) * 0.07, wantPitch = -0.02;
    if (this.watching) {
      a.copy(this.target).sub(this.group.position); a.y -= 1.56; a.z -= STEP + 0.06;
      const far = Math.hypot(a.x, a.z); wantYaw = clamp(Math.atan2(a.x, a.z), -1.3, 1.3); wantPitch = clamp(Math.atan2(a.y, Math.max(0.25, far)), -0.6, 0.45);
      const close = far < 2.6; if (close && !this.near) this.pleased = Math.max(this.pleased, 2.5); this.near = close;
    } else this.near = false;
    const glance = ringing && this.ringing > 0.5 && Math.sin(t * 2.1) > -0.45;
    if (glance) { wantYaw = wantYaw * 0.25 + Math.sin(t * 2.6) * 0.16; wantPitch = -0.5; }
    this.turnBody = ease(this.turnBody, clamp(wantYaw * 0.4, -0.46, 0.46), 2.6, dt); this.bow = ease(this.bow, ringing ? 0.1 : 0.045, 3, dt);
    const headYaw = clamp(wantYaw - this.turnBody, -0.78, 0.78) * 0.92, headPitch = wantPitch * 0.8;
    this.yaw = ease(this.yaw, headYaw, 5.5, dt); this.pitch = ease(this.pitch, headPitch, 5.5, dt);
    this.tilt = ease(this.tilt, (waving ? 0.13 : 0.035) + Math.sin(t * 0.37) * 0.035 + (talking ? Math.sin(t * 2.3) * 0.04 : 0), 3, dt);
    if ((this.dart -= dt) < 0) { this.dart = 0.6 + this.chance() * 2.6; this.dartX = (this.chance() - 0.5) * 0.16; this.dartY = (this.chance() - 0.5) * 0.12; }
    this.gazeX = ease(this.gazeX, clamp((wantYaw - this.turnBody - this.yaw) / 0.3, -1, 1) + this.dartX, 22, dt); this.gazeY = ease(this.gazeY, clamp((wantPitch - this.pitch) / 0.2, -1, 1) + this.dartY, 22, dt);
    this.head.gaze(this.gazeX, this.gazeY);

    const breath = Math.sin(t * 1.55), nod = talking ? Math.sin(t * 5.1) * 0.022 + Math.sin(t * 7.7) * 0.012 : 0;
    chest.position.y = WAIST - 0.95 + breath * 0.0012; chest.rotation.set(this.bow - breath * 0.006, this.turnBody, Math.sin(t * 0.41) * 0.012);
    neck.rotation.set(-this.bow * 0.5 - this.pitch * 0.4 + breath * 0.004, this.yaw * 0.4, this.tilt * 0.4); skull.rotation.set(-this.bow * 0.5 - this.pitch * 0.6 + nod, this.yaw * 0.6, this.tilt * 0.6);

    // Lids: a blink takes a seventh of a second; they follow the eyes down.
    if ((this.blink -= dt) < -0.15) this.blink = this.chance() < 0.15 ? 0.12 : 1.8 + this.chance() * 3.6;
    const k = this.blink < 0 ? Math.sin((-this.blink / 0.15) * Math.PI) : 0;
    this.shut = ease(this.shut, clamp(-this.gazeY * 0.22, -0.06, 0.3) + (this.pleased > 0 && !talking ? 0.1 : 0), 14, dt); this.head.lids(Math.max(this.shut, Math.min(1, k * 1.25)));
    let mouth: Mouth = this.pleased > 0 ? 'grin' : 'smile';
    if (talking) { if ((this.nextMouth -= dt) < 0) { this.nextMouth = 0.08 + this.chance() * 0.08; const i = this.chance(); this.shape = i < 0.28 ? 'ah' : i < 0.55 ? 'eh' : i < 0.72 ? 'oh' : i < 0.86 ? 'mm' : 'grin'; } mouth = this.shape; }
    this.head.mouth(mouth);

    // Hands: her right one on the counter, the left one down; both at the till; the left one up to wave.
    const f = this.f, p = this.p;
    if (ringing) {
      const s = Math.sin(t * 3.1), w = Math.cos(t * 3.1);
      right.goal.set(-0.19 + s * 0.11, 1.122 + Math.max(0, w) * 0.03, EDGE + 0.06 + s * 0.015); held(-1, f.set(0.25, -0.2, 1), p.set(0.1, -1, -0.1), right.turnGoal); right.curlGoal = right.at.y < 1.112 ? -0.18 : 0.12 + Math.max(0, w) * 0.35;
      left.goal.set(0.15 + Math.sin(t * 1.9) * 0.06, 1.146 + Math.abs(Math.sin(t * 7.3)) * 0.016, EDGE + 0.035); held(1, f.set(-0.15, -0.3, 1), p.set(-0.1, -1, -0.15), left.turnGoal); left.curlGoal = 0.35;
      right.poleGoal.set(-0.42, -0.6, -0.5); left.poleGoal.set(0.42, -0.6, -0.5);
    } else {
      right.goal.set(-0.2, 1.0815, EDGE + 0.05); held(-1, f.set(0.22, -0.17, 1), p.set(0, -1, -0.15), right.turnGoal); right.curlGoal = -0.18; right.poleGoal.set(-0.4, -0.6, -0.6);
      left.goal.set(0.2, 0.868, 0.04); held(1, f.set(0.02, -1, 0.12), p.set(-1, 0, -0.25), left.turnGoal); left.curlGoal = 0.42; left.poleGoal.set(0.15, -0.2, -0.9);
      if (talking) { right.goal.y += 0.05 + Math.sin(t * 3.3) * 0.025; right.goal.x += Math.sin(t * 2.2) * 0.03; held(-1, f.set(0.35, 0.12, 1), p.set(0.75, -0.6, 0), right.turnGoal); right.curlGoal = 0.25; }
    }
    if (waving) { const s = Math.sin(t * 10.5) * Math.min(1, this.waving * 2); left.goal.set(0.292 + s * 0.035, 1.475, 0.15); held(1, f.set(0.16 + s * 0.3, 1, 0.04), p.set(-0.12, 0, 1), left.turnGoal); left.curlGoal = 0.04; left.poleGoal.set(0.55, -0.85, -0.1); }
    m.compose(a.set(0, chest.position.y + 0.95, 0), q.setFromEuler(chest.rotation), b.set(1, 1, 1)); this.toChest.copy(m).invert(); this.unturn.copy(q).invert();
    for (const arm of this.arms) this.reach(arm, dt);
  }
  private readonly toChest = new THREE.Matrix4();
  private readonly unturn = new THREE.Quaternion();

  /** Moves a hand on its way and bends shoulder, elbow and wrist to follow it. */
  private reach(arm: Arm, dt: number): void {
    const g = a.copy(arm.goal), out = EDGE - 0.24;
    if (arm.side > 0) { // around the edge of the counter, not through it: up beside her first, then out; back the same way
      if (arm.at.y < TOP + 0.075) g.z = Math.min(g.z, out);
      if (arm.at.z > out + 0.02) g.y = Math.max(g.y, TOP + 0.09);
    }
    const rate = 9.5, n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n;
    for (let i = 0; i < n; i++) { b.copy(g).sub(arm.at).multiplyScalar(rate * rate).addScaledVector(arm.speed, -2 * rate); arm.speed.addScaledVector(b, h); arm.at.addScaledVector(arm.speed, h); }
    const s = arm.side > 0 && arm.goal.y < TOP && arm.at.z > out + 0.03 ? 0 : 1 - Math.exp(-9 * dt); // the hand keeps its shape until it is off the counter
    arm.turn.slerp(arm.turnGoal, s); arm.pole.lerp(arm.poleGoal, s); arm.curl = lerp(arm.curl, arm.curlGoal, s);
    // Two bones and a corner between them.
    const way = a.copy(arm.at).applyMatrix4(this.toChest).sub(arm.upper.position), L = clamp(way.length(), 0.1, UP + LOW - 0.002); way.normalize();
    const cos = clamp((UP * UP + L * L - LOW * LOW) / (2 * UP * L), -1, 1);
    b.copy(arm.pole).addScaledVector(way, -arm.pole.dot(way)).normalize();
    const elbow = c.copy(way).multiplyScalar(UP * cos).addScaledVector(b, UP * Math.sqrt(1 - cos * cos)), along = d.copy(way).multiplyScalar(L).sub(elbow).normalize(), first = elbow.normalize(), bend = Math.acos(clamp(first.dot(along), -1, 1));
    b.addScaledVector(first, -b.dot(first)).normalize().negate(); first.negate(); a.crossVectors(first, b);
    arm.upper.quaternion.setFromRotationMatrix(m.makeBasis(a, first, b)); arm.fore.quaternion.setFromAxisAngle(a.set(1, 0, 0), -bend);
    q.copy(arm.upper.quaternion).multiply(arm.fore.quaternion).invert(); q2.copy(this.unturn).multiply(arm.turn); arm.hand.quaternion.copy(q).multiply(q2);
    arm.fingers.quaternion.setFromAxisAngle(a.set(0, 0, 1), -arm.side * arm.curl);
  }
}
