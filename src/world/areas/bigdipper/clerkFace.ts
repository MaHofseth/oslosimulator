/**
 * The head of the assistant in Big Dipper: a soft union of ellipsoids gives the form, paint gives brows, blush and freckles, and the
 * eyes are real balls behind holes in the skin with lids that turn over them. Frame of the head: y = 0 under the chin, +z is where she looks.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Point = (s: number, t: number, out: THREE.Vector3) => void;
/** Two bones, and how much of it follows the second one. */
export type Weight = [a: number, b: number, share: number];
interface Look {
  uv?: (s: number, t: number, p: THREE.Vector3) => [number, number];
  color?: THREE.Color | ((s: number, t: number, p: THREE.Vector3, out: THREE.Color) => void);
  weight?: (p: THREE.Vector3, s: number, t: number) => Weight;
  normal?: (p: THREE.Vector3, out: THREE.Vector3) => void;
  /** The last column meets the first. */ closed?: boolean;
  flip?: boolean;
}
export const smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** A smooth surface over s (rows) and t (columns), both 0..1. Outwards is where columns run anticlockwise seen from above and rows downwards. */
export function surface(rows: number, cols: number, at: Point, o: Look = {}): THREE.BufferGeometry {
  const W = cols + 1, n = (rows + 1) * W, pos: THREE.Vector3[] = [], nor = Array.from({ length: n }, () => V()), idx: number[] = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const p = V(); at(i / rows, j / cols, p); pos.push(p); }
  const a = V(), b = V();
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const q = i * W + j;
    for (const [x, y, z] of [[q, q + W, q + 1], [q + 1, q + W, q + W + 1]]) {
      a.copy(pos[y]).sub(pos[x]); b.copy(pos[z]).sub(pos[x]); a.cross(b);
      if (a.lengthSq() < 1e-20) continue;
      if (o.flip) { a.negate(); idx.push(x, z, y); } else idx.push(x, y, z);
      nor[x].add(a); nor[y].add(a); nor[z].add(a);
    }
  }
  if (o.closed) for (let i = 0; i <= rows; i++) { const l = nor[i * W], r = nor[i * W + cols]; l.add(r); r.copy(l); }
  for (const i of [0, rows]) if (pos[i * W].distanceToSquared(pos[i * W + (cols >> 1)]) < 1e-12) { a.set(0, 0, 0); for (let j = 0; j <= cols; j++) a.add(nor[i * W + j]); for (let j = 0; j <= cols; j++) nor[i * W + j].copy(a); }
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 3).fill(1), B = new Uint16Array(n * 4), S = new Float32Array(n * 4), c = new THREE.Color();
  for (let q = 0; q < n; q++) {
    const p = pos[q], s = Math.floor(q / W) / rows, t = (q % W) / cols;
    if (o.normal) o.normal(p, nor[q]); else nor[q].normalize();
    p.toArray(P, q * 3); nor[q].toArray(N, q * 3); U.set(o.uv?.(s, t, p) ?? [t, 1 - s], q * 2);
    if (o.color instanceof THREE.Color) o.color.toArray(C, q * 3); else if (o.color) { o.color(s, t, p, c); c.toArray(C, q * 3); }
    const [x, y, w] = o.weight?.(p, s, t) ?? [0, 0, 0]; B.set([x, y, 0, 0], q * 4); S.set([1 - w, w, 0, 0], q * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)).setAttribute('normal', new THREE.BufferAttribute(N, 3)).setAttribute('uv', new THREE.BufferAttribute(U, 2)).setAttribute('color', new THREE.BufferAttribute(C, 3))
    .setAttribute('skinIndex', new THREE.BufferAttribute(B, 4)).setAttribute('skinWeight', new THREE.BufferAttribute(S, 4)).setIndex(idx);
  return g;
}
export const merge = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(parts);

/** Where the shop's light comes from, in the world: kept up to date by Clerk. */
export const KEY = { value: V(0.3, 0.75, 0.6).normalize() };
/** Adds light of her own, from the side of the lamps that the scene does not have, so that the shape reads with and without the sun. */
export function lit<T extends THREE.MeshStandardMaterial>(m: T, bright: string, dim: string, key = KEY): T {
  m.onBeforeCompile = (s) => {
    s.uniforms.keyDir = key; s.uniforms.glowBright = { value: new THREE.Color(bright) }; s.uniforms.glowDim = { value: new THREE.Color(dim) };
    s.fragmentShader = `uniform vec3 keyDir, glowBright, glowDim;\n${s.fragmentShader}`.replace('#include <emissivemap_fragment>',
      'totalEmissiveRadiance += diffuseColor.rgb * mix(glowDim, glowBright, smoothstep(-0.55, 1.0, dot(normal, normalize((viewMatrix * vec4(keyDir, 0.0)).xyz))));');
  };
  return m;
}
export function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const el = document.createElement('canvas'); el.width = w; el.height = h; draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
export function random(seed: number): () => number { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

export const SKIN = '#f3bda6';
const LIP = '#c9625c';
/** Centre and radius of the right-hand eyeball (her left), and how far the skin lies outside it. */
const EYE = { x: 0.0328, y: 0.1075, z: 0.0493, r: 0.0235 }, LID = 0.0016;
export const MOUTH_Y = 0.0485;

export const ball = (p: THREE.Vector3, x: number, y: number, z: number, a: number, b: number, c: number): number => {
  const X = p.x - x, Y = p.y - y, Z = p.z - z, k = Math.hypot(X / a, Y / b, Z / c);
  return k < 1e-6 ? -Math.min(a, b, c) : (k * (k - 1)) / Math.hypot(X / (a * a), Y / (b * b), Z / (c * c));
};
export const join = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const cut = (a: number, b: number, k: number) => -join(-a, b, k);
export const rod = (p: THREE.Vector3, ay: number, az: number, by: number, bz: number, ra: number, rb: number): number => {
  const Y = by - ay, Z = bz - az, h = clamp(((p.y - ay) * Y + (p.z - az) * Z) / (Y * Y + Z * Z), 0, 1);
  return Math.hypot(p.x, p.y - ay - Y * h, p.z - az - Z * h) - lerp(ra, rb, h);
};
/** The skull without features: what the hair lies on. */
const skull = (p: THREE.Vector3): number => {
  let d = ball(p, 0, 0.137, -0.016, 0.0735, 0.0885, 0.0935);
  d = join(d, ball(p, 0, 0.088, 0.021, 0.059, 0.0805, 0.0635), 0.03);
  return d;
};
const q = V();
/** Distance to the skin, left and right alike. */
function skin(p: THREE.Vector3): number {
  q.set(Math.abs(p.x), p.y, p.z);
  let d = skull(q);
  d = join(d, ball(q, 0.0235, 0.05, 0.026, 0.0205, 0.0265, 0.04), 0.024); // jaw
  d = join(d, ball(q, 0, 0.0185, 0.0585, 0.0165, 0.018, 0.0225), 0.032); // chin
  d = join(d, ball(q, 0.0345, 0.0715, 0.056, 0.021, 0.0185, 0.018), 0.02); // cheeks
  d = cut(d, ball(q, 0.034, 0.112, 0.0905, 0.021, 0.0125, 0.012), 0.016); // sockets
  d = join(d, ball(q, 0.026, 0.1318, 0.068, 0.024, 0.007, 0.0105), 0.016); // brows
  d = join(d, ball(q, EYE.x, EYE.y, EYE.z, EYE.r + LID, EYE.r + LID, EYE.r + LID), 0.005);
  d = join(d, rod(q, 0.116, 0.0735, 0.0815, 0.092, 0.0052, 0.0068), 0.013); // nose
  d = join(d, ball(q, 0, 0.0785, 0.094, 0.0078, 0.0072, 0.0082), 0.006);
  d = join(d, ball(q, 0.0086, 0.0752, 0.0855, 0.0052, 0.0049, 0.0072), 0.0055);
  d = join(d, ball(q, 0, 0.0535, 0.0765, 0.02, 0.0125, 0.0085), 0.014); // round the mouth
  d = join(d, ball(q, 0.005, 0.0517, 0.0838, 0.0135, 0.0034, 0.0046), 0.005); // lips
  d = join(d, ball(q, 0, 0.0442, 0.0826, 0.0125, 0.0039, 0.005), 0.005);
  return d;
}
/** Comes in along a line from outside until it meets the surface. */
export function meet(f: (p: THREE.Vector3) => number, from: THREE.Vector3, dir: THREE.Vector3, far: number, out: THREE.Vector3): THREE.Vector3 {
  let t = far;
  for (let i = 0; i < 36; i++) { const d = f(out.copy(from).addScaledVector(dir, t)); t -= d * 0.85; if (Math.abs(d) < 2e-5) break; }
  return out;
}
const e = V();
function gradient(p: THREE.Vector3, out: THREE.Vector3): void {
  const h = 0.0009, k = [0, 0, 0];
  for (let i = 0; i < 3; i++) { e.copy(p).setComponent(i, p.getComponent(i) + h); k[i] = skin(e); e.setComponent(i, p.getComponent(i) - h); k[i] -= skin(e); }
  out.fromArray(k).normalize();
}
const CENTRE = V(0, 0.1, 0), CORNER = V(), dir = V();
const heading = (lon: number, lat: number) => dir.set(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat));
/** A place on the skull (degrees: to her left, up) and `off` outside it. */
export function onSkull(lon: number, lat: number, off: number, out = V()): THREE.Vector3 {
  heading((lon * Math.PI) / 180, (lat * Math.PI) / 180);
  meet(skull, CENTRE, dir, 0.25, out);
  return out.addScaledVector(dir, off);
}

/** Paint on the face, straight from the front: metres to canvas. */
const SHEET = { x: -0.09, y: -0.02, size: 0.18 }, PX = 1024;
function metres(c: CanvasRenderingContext2D, x: number, y: number, px: number, h: number): void { c.setTransform(px, 0, 0, -px, -x * px, h + y * px); }
/** Half an eye's opening, x outwards from the middle of the eye. */
function opening(c: CanvasRenderingContext2D, side: number, grow = 0): void {
  const X = (x: number) => side * (EYE.x - 0.0003 + x * 1.16), Y = (y: number) => EYE.y + y * 1.17;
  c.beginPath(); c.moveTo(X(-0.0163 - grow), Y(-0.0022));
  c.bezierCurveTo(X(-0.0115), Y(0.0072 + grow), X(-0.003), Y(0.0112 + grow), X(0.0035), Y(0.0108 + grow));
  c.bezierCurveTo(X(0.011), Y(0.0102 + grow), X(0.0155), Y(0.006 + grow), X(0.0172 + grow), Y(0.0012));
  c.bezierCurveTo(X(0.0125), Y(-0.0048 - grow), X(0.006), Y(-0.0078 - grow), X(-0.001), Y(-0.0076 - grow));
  c.bezierCurveTo(X(-0.008), Y(-0.0074 - grow), X(-0.012), Y(-0.0048 - grow), X(-0.0163 - grow), Y(-0.0022));
}
export function soft(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, css: string, a: number): void {
  c.save(); c.translate(x, y); c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1), k = new THREE.Color(css).getStyle().slice(4, -1);
  for (const [s, f] of [[0, 1], [0.35, 0.78], [0.65, 0.3], [1, 0]]) g.addColorStop(s, `rgba(${k},${a * f})`);
  c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
}
const complexion = () => paint(PX, PX, (c) => {
  c.fillStyle = SKIN; c.fillRect(0, 0, PX, PX);
  metres(c, SHEET.x, SHEET.y, PX / SHEET.size, PX);
  const r = random(11);
  soft(c, 0, 0.012, 0.05, 0.02, '#dc9a7c', 0.35); soft(c, 0, 0.0335, 0.016, 0.0055, '#cf8a6e', 0.4); // under the chin and the lip
  soft(c, 0, 0.0775, 0.013, 0.011, '#ea9182', 0.4);
  for (const s of [-1, 1]) {
    soft(c, s * 0.043, 0.0755, 0.026, 0.019, '#ea7f74', 0.5); soft(c, s * 0.036, 0.0735, 0.011, 0.007, '#fbd8c2', 0.35);
    soft(c, s * 0.0335, 0.1255, 0.023, 0.0065, '#cf8f78', 0.3); soft(c, s * 0.016, 0.114, 0.007, 0.013, '#c8836b', 0.35); // above the eye and at the bridge
    soft(c, s * 0.0335, 0.0965, 0.02, 0.0055, '#d48f7a', 0.28);
    soft(c, s * 0.0125, 0.0785, 0.0035, 0.008, '#c47a62', 0.35); soft(c, s * 0.0049, 0.0708, 0.004, 0.0022, '#8e4636', 0.85);
    soft(c, s * 0.055, 0.04, 0.02, 0.03, '#d99478', 0.14);
    for (let i = 0; i < 46; i++) { // freckles, thickest beside the nose
      const x = s * (0.006 + r() ** 0.8 * 0.046), y = 0.082 + (r() + r() - 1) * 0.015 - Math.abs(x) * 0.06;
      c.fillStyle = `rgba(176,98,66,${0.16 + r() * 0.3})`; c.beginPath(); c.ellipse(x, y, 0.00035 + r() * 0.0005, 0.0003 + r() * 0.00045, r() * 3, 0, 7); c.fill();
    }
    // Brow: single hairs that lie down towards the temple.
    c.lineCap = 'round';
    for (let i = 0; i < 300; i++) {
      const t = r(), x = 0.0125 + t * 0.0385, arch = 0.1285 + 0.0055 * Math.sin(Math.min(1, t * 1.35) * 1.75) - 0.0145 * Math.max(0, t - 0.5) ** 1.3, w = 0.0029 * Math.min(1, t * 6 + 0.45) * (1 - t * 0.78), y = arch + (r() - 0.5) * 2 * w;
      const a = lerp(1.15, -0.25, Math.min(1, t * 1.7)) + (r() - 0.5) * 0.4, l = 0.0028 + r() * 0.0022;
      c.strokeStyle = `rgba(${72 + r() * 26},${45 + r() * 16},${34 + r() * 12},${0.22 + r() * 0.3})`; c.lineWidth = 0.00042 + r() * 0.0003;
      c.beginPath(); c.moveTo(s * x, y); c.quadraticCurveTo(s * (x + Math.cos(a) * l * 0.6), y + Math.sin(a) * l * 0.6, s * (x + Math.cos(a) * l), y + Math.sin(a) * l * 0.75); c.stroke();
    }
    // Rims of the lids, and the fold above the upper one.
    opening(c, s, 0.0006); c.fillStyle = '#cc8a78'; c.fill();
    c.strokeStyle = 'rgba(120,62,48,.55)'; c.lineWidth = 0.0008; c.beginPath();
    c.moveTo(s * (EYE.x - 0.0148), EYE.y + 0.0088); c.bezierCurveTo(s * (EYE.x - 0.0065), EYE.y + 0.0166, s * (EYE.x + 0.009), EYE.y + 0.0168, s * (EYE.x + 0.0198), EYE.y + 0.0068); c.stroke();
    c.lineWidth = 0.0011; c.strokeStyle = 'rgba(52,28,24,.85)'; c.beginPath(); // the outer corner, where the lashes start
    c.moveTo(s * (EYE.x + 0.0236), EYE.y + 0.0056); c.quadraticCurveTo(s * (EYE.x + 0.0188), EYE.y + 0.0008, s * (EYE.x + 0.0122), EYE.y - 0.0057); c.stroke();
    c.lineWidth = 0.00035; c.strokeStyle = 'rgba(70,38,32,.6)';
    for (let i = 0; i < 11; i++) { const t = i / 10, x = lerp(-0.004, 0.0172, t), y = -0.0094 + 0.0085 * Math.max(0, (x - 0.002) / 0.0172) ** 1.7; c.beginPath(); c.moveTo(s * (EYE.x + x), EYE.y + y); c.lineTo(s * (EYE.x + x + 0.0004 + t * 0.0013), EYE.y + y - 0.0017); c.stroke(); }
  }
  c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000';
  for (const s of [-1, 1]) { opening(c, s); c.fill(); }
});

/** White, iris and pupil with light in them; the middle half of the ball's front. */
const iris = () => paint(256, 256, (c) => {
  const r = random(5);
  let g = c.createRadialGradient(128, 138, 30, 128, 128, 128);
  g.addColorStop(0, '#fbf6f1'); g.addColorStop(0.55, '#f3e9e3'); g.addColorStop(1, '#d9b9ae'); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  const R = 58;
  c.save(); c.beginPath(); c.arc(128, 128, R, 0, 7); c.clip();
  g = c.createLinearGradient(0, 128 - R, 0, 128 + R); g.addColorStop(0, '#3a1f12'); g.addColorStop(0.45, '#6f3f20'); g.addColorStop(1, '#c0803f'); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 150; i++) { const a = r() * 6.283, k = r(); c.strokeStyle = k > 0.5 ? `rgba(226,160,92,${0.1 + r() * 0.25})` : `rgba(50,24,12,${0.1 + r() * 0.25})`; c.lineWidth = 1 + r() * 1.6; c.beginPath(); c.moveTo(128 + Math.cos(a) * 24, 128 + Math.sin(a) * 24); c.lineTo(128 + Math.cos(a) * (40 + r() * 16), 128 + Math.sin(a) * (40 + r() * 16)); c.stroke(); }
  c.restore();
  g = c.createRadialGradient(128, 128, R - 13, 128, 128, R + 3); g.addColorStop(0, 'rgba(34,16,10,0)'); g.addColorStop(0.75, 'rgba(34,16,10,.9)'); g.addColorStop(1, 'rgba(34,16,10,0)'); c.fillStyle = g; c.beginPath(); c.arc(128, 128, R + 3, 0, 7); c.fill();
  c.fillStyle = '#140b09'; c.beginPath(); c.arc(128, 128, 25, 0, 7); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.ellipse(108, 101, 13, 15, 0.4, 0, 7); c.fill(); c.fillStyle = 'rgba(255,240,222,.75)'; c.beginPath(); c.arc(153, 157, 6, 0, 7); c.fill();
  g = c.createLinearGradient(0, 40, 0, 112); g.addColorStop(0, 'rgba(60,30,26,.75)'); g.addColorStop(1, 'rgba(60,30,26,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 112); // shade of the lid
});

export type Mouth = 'smile' | 'grin' | 'ah' | 'eh' | 'oh' | 'mm';
const MOUTHS: Mouth[] = ['smile', 'grin', 'ah', 'eh', 'oh', 'mm'], BOX = { w: 0.064, h: 0.04 };
/** Half-width, height of the corners, upper edge, lower edge of the gap between the lips, and how much the teeth show. */
const SHAPE: Record<Mouth, [number, number, number, number, number]> = { smile: [0.0218, 0.0042, 0, 0, 0], mm: [0.0175, 0.0012, 0, 0, 0], grin: [0.0238, 0.0054, 0.0002, -0.0066, 1], ah: [0.0175, 0.0012, 0.0018, -0.0088, 0.6], eh: [0.0205, 0.0026, 0.001, -0.005, 0.9], oh: [0.0115, 0.0004, 0.0026, -0.0068, 0.15] };
const lips = () => paint(768, 320, (c) => {
  MOUTHS.forEach((m, i) => {
    const [w, up, hi, lo, teeth] = SHAPE[m], px = 256 / BOX.w, open = lo < 0;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect((i % 3) * 256, (i > 2 ? 1 : 0) * 160, 256, 160); c.clip();
    c.setTransform(px, 0, 0, -px, (i % 3) * 256 + 128, (i > 2 ? 1 : 0) * 160 + 80);
    const gap = () => { c.beginPath(); c.moveTo(-w, up); c.bezierCurveTo(-w * 0.62, hi * 0.4 - 0.0002, -w * 0.3, hi + 0.0004, 0, hi); c.bezierCurveTo(w * 0.3, hi + 0.0004, w * 0.62, hi * 0.4 - 0.0002, w, up); };
    const full = (g: number) => {
      c.beginPath(); c.moveTo(-w - g * 0.3, up); c.bezierCurveTo(-w * 0.6, hi + 0.0028 + g, -w * 0.3, hi + 0.0052 + g, -0.0035, hi + 0.0052 + g); c.quadraticCurveTo(0, hi + 0.0036 + g, 0.0035, hi + 0.0052 + g);
      c.bezierCurveTo(w * 0.3, hi + 0.0052 + g, w * 0.6, hi + 0.0028 + g, w + g * 0.3, up); c.bezierCurveTo(w * 0.62, lo - 0.0035 - g, w * 0.36, lo - 0.0072 - g, 0, lo - 0.0072 - g); c.bezierCurveTo(-w * 0.36, lo - 0.0072 - g, -w * 0.62, lo - 0.0035 - g, -w - g * 0.3, up);
    };
    for (let k = 4; k >= 0; k--) { full(k * 0.0004); c.fillStyle = `rgba(206,108,98,${k ? 0.22 : 1})`; c.fill(); }
    full(0); c.save(); c.clip();
    const g = c.createLinearGradient(0, hi + 0.0055, 0, lo - 0.0075); g.addColorStop(0, '#d0736a'); g.addColorStop(0.4, '#b9524f'); g.addColorStop(0.6, LIP); g.addColorStop(1, '#d9817a'); c.fillStyle = g; c.fillRect(-0.04, -0.03, 0.08, 0.06);
    soft(c, 0.001, lo - 0.0036, 0.0085, 0.0021, '#ffd9cf', 0.6); soft(c, 0, hi + 0.0042, 0.006, 0.0012, '#f3b3a6', 0.4); c.restore();
    if (open) {
      gap(); c.bezierCurveTo(w * 0.7, lo * 0.75 + up * 0.2, w * 0.36, lo, 0, lo); c.bezierCurveTo(-w * 0.36, lo, -w * 0.7, lo * 0.75 + up * 0.2, -w, up);
      c.save(); c.clip(); c.fillStyle = '#5a1d1f'; c.fillRect(-0.04, -0.03, 0.08, 0.06); soft(c, 0, lo - 0.0005, w * 0.7, 0.0042, '#c9605f', 0.95);
      c.fillStyle = '#fbf3ea'; c.beginPath(); c.moveTo(-w, up + 0.004); c.lineTo(-w * 0.9, up); c.quadraticCurveTo(0, hi - 0.0118 * teeth ** 0.7, w * 0.9, up); c.lineTo(w, up + 0.004); c.lineTo(0, hi + 0.004); c.fill();
      c.strokeStyle = 'rgba(176,136,122,.22)'; c.lineWidth = 0.0003; for (const x of [-0.0105, -0.0073, -0.0039, 0, 0.0039, 0.0073, 0.0105]) { c.beginPath(); c.moveTo(x, up); c.lineTo(x, hi - 0.0075 * teeth); c.stroke(); }
      const sh = c.createLinearGradient(0, hi + 0.001, 0, hi - 0.0016); sh.addColorStop(0, 'rgba(96,36,32,.45)'); sh.addColorStop(1, 'rgba(96,36,32,0)'); c.fillStyle = sh; c.fillRect(-0.04, -0.03, 0.08, 0.06);
      soft(c, -w, up, 0.005, 0.004, '#5a1d1f', 0.5); soft(c, w, up, 0.005, 0.004, '#5a1d1f', 0.5); c.restore();
    } else { gap(); c.strokeStyle = '#7c2f31'; c.lineWidth = 0.0008; c.lineCap = 'round'; c.stroke(); }
    for (const s of [-1, 1]) { soft(c, s * (w + 0.0012), up + 0.0003, 0.0026, 0.0024, '#a4574a', 0.55); }
    c.restore();
  });
});

export interface Head {
  /** Everything in the frame of the head. */ readonly group: THREE.Group;
  /** -1..1 for both: gaze to her left and up. */ gaze(x: number, y: number): void;
  /** 0 is open, 1 shut. */ lids(shut: number): void;
  mouth(shape: Mouth): void;
  /** 0 is her usual colour, 1 a deep blush. */ blush(k: number): void;
}
const PLAIN = (): [number, number] => [0.5, 0.97];
/** An ear with a ring in the lobe, on her left (1) or right. */
function ear(side: number): THREE.BufferGeometry[] {
  const shape = surface(8, 14, (s, t, out) => {
    const b = t * Math.PI * 2, up = Math.cos(b), back = Math.sin(b), k = Math.min(1, s / 0.82), R = (0.0295 - 0.002 * back) * k, wide = 0.0175 * (up > 0 ? 1 : 1 - 0.36 * up * up) * k;
    const rim = s > 0.82 ? 0.0095 - (s - 0.82) * 0.09 : 0.0035 + 0.0065 * smooth(k, 0.5, 0.9) - 0.0035 * smooth(0.5 - Math.hypot(k * up + 0.12, k * back + 0.1), 0, 0.5);
    const y = up * R, z = -back * wide - y * 0.18;
    out.set(side * (0.0675 + rim + back * 0.006 * k + Math.max(0, y) * 0.12), 0.0915 + y, -0.012 + z);
  }, { closed: true, flip: side > 0, uv: PLAIN, color: (s, _t, _p, c) => { const k = lerp(0.72, 1, smooth(s, 0.15, 0.75)); c.setRGB(1, k * 0.95, k * 0.93); } });
  const ring = surface(14, 5, (s, t, out) => { const a = s * Math.PI * 2, b = t * Math.PI * 2, R = 0.0078 + Math.cos(b) * 0.0011; out.set(side * 0.0765 + Math.sin(b) * 0.0011, 0.0575 + Math.cos(a) * R, -0.007 + Math.sin(a) * R); }, { closed: true, flip: true, uv: PLAIN, color: new THREE.Color(1.05, 1.15, 0.42) });
  return [shape, ring];
}
/** Face, ears, eyes, lids and mouth: 6 draw calls, and one more while she blushes. */
export function makeHead(): Head {
  const group = new THREE.Group(), bright = '#f2d4c2', dim = '#8c6052', skinColor = new THREE.Color(SKIN);
  const add = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D = group) => { const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; to.add(mesh); return mesh; };
  const bend = (t: number, k: number) => k * t + (1 - k) * t ** 3;
  const face = surface(42, 52, (s, t, out) => { heading(bend(2 * t - 1, 0.34) * 1.95, lerp(-0.2, s < 0.5 ? 1.0 : -1.36, Math.abs(bend(2 * s - 1, 0.45)))); meet(skin, CENTRE, dir, 0.16, out); },
    { normal: gradient, uv: (_s, _t, p) => [(p.x - SHEET.x) / SHEET.size, (p.y - SHEET.y) / SHEET.size], color: (_s, _t, p, c) => { const k = smooth(p.y, -0.004, 0.02) * 0.4 + 0.6; c.setRGB(lerp(k, 1, 0.35), k, k * 0.98); } });
  // Flesh from the inner corner back to the ball, for looks past it from the side.
  const bowl = (side: number) => surface(3, 10, (s, t, out) => {
    const b = (t - 0.5) * 2.9; heading(0, 0); CORNER.set(side * (EYE.x - 0.0199 * Math.cos(b)), EYE.y + 0.0005 + 0.0136 * Math.sin(b), 0); meet(skin, CORNER, dir, 0.12, out); out.z -= 0.0005;
    out.lerp(CORNER.set(side * (EYE.x - EYE.r * 0.97 * Math.cos(b)), EYE.y + EYE.r * 0.9 * Math.sin(b), EYE.z - 0.006), s);
  }, { flip: side < 0, uv: PLAIN, color: (s, _t, _p, c) => { const k = smooth(s, 0, 0.6); c.setRGB(lerp(0.92, 0.95, k), lerp(1.0, 1.45, k), lerp(1.05, 1.8, k)); } });
  add(merge([face, bowl(1), bowl(-1), ...ear(1), ...ear(-1)]), lit(new THREE.MeshStandardMaterial({ map: complexion(), vertexColors: true, roughness: 0.62, alphaTest: 0.5 }), bright, dim));

  const eyeMat = lit(new THREE.MeshStandardMaterial({ map: iris(), roughness: 0.25 }), '#dcd2ca', '#988880'), lidMat = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide }), bright, dim);
  const cap = surface(8, 14, (s, t, out) => { const a = s * 1.4, b = t * Math.PI * 2, r = EYE.r * (1 + 0.03 * Math.max(0, 1 - a / 0.36) ** 1.4); out.set(Math.sin(a) * Math.sin(b) * r, Math.sin(a) * Math.cos(b) * r, Math.cos(a) * r); }, { closed: true, flip: true, uv: (_s, _t, p) => [0.5 + p.x / 0.0435, 0.5 + p.y / 0.0435] });
  const balls: THREE.Mesh[] = [], shades: THREE.Group[] = [], lash = new THREE.Color('#2a1714');
  for (const side of [1, -1]) {
    const hold = new THREE.Group(), lid = new THREE.Group(); hold.position.set(side * EYE.x, EYE.y, EYE.z); hold.rotation.z = side * 0.05; group.add(hold); hold.add(lid);
    balls.push(add(cap, eyeMat, hold)); shades.push(lid);
    const edge = (a: number) => -0.16 * Math.min(1.4, Math.abs(a / 0.9) ** 3.2), on = (a: number, up: number, r: number, out: THREE.Vector3) => { const k = edge(a) + up; out.set(side * Math.sin(a) * r, Math.cos(a) * Math.sin(k) * r, Math.cos(a) * Math.cos(k) * r); };
    const upper = surface(5, 14, (s, t, out) => on(lerp(-1.32, 0.98, t), (1 - s) ** 1.3 * 1.15, EYE.r + LID * 0.6, out), { flip: side < 0, color: (s, _t, _p, c) => { c.copy(skinColor).multiplyScalar(lerp(0.98, 0.86, s)); if (s > 0.9) c.copy(lash); } });
    // Lashes: longest at the outer corner, with a jagged rim.
    const fringe = surface(2, 34, (s, t, out) => {
      const a = lerp(-0.86, 0.98, t), jag = Math.round(t * 34) % 2 ? 1 : lerp(0.94, 0.72, t), l = (0.0016 + 0.0034 * smooth(t, 0.05, 0.85)) * jag * s;
      on(a, 0, EYE.r + LID * 0.6, out); out.x += side * l * (a * 0.75 + 0.12); out.y += l * (0.15 + s * 0.75); out.z += l * 0.75; if (s === 0) out.y += 0.0007;
    }, { flip: side < 0, color: lash });
    add(merge([upper, fringe]), lidMat, lid);
  }
  const p = V(), down = V(0, 0, -1), n = V(), mouthMap = lips(); mouthMap.repeat.set(1 / 3, 0.5);
  const mouth = surface(11, 18, (s, t, out) => { p.set((t - 0.5) * BOX.w, MOUTH_Y + (0.5 - s) * BOX.h, 0); meet(skin, p, n.copy(down).negate(), 0.12, out); gradient(out, n); out.addScaledVector(n, 0.0003); }, { normal: gradient });
  add(mouth, lit(new THREE.MeshStandardMaterial({ map: mouthMap, roughness: 0.42, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), bright, dim));
  // The blush lies on the cheeks, and a little on the nose.
  const cheeks = merge([1, -1].map((s) => surface(12, 14, (row, t, out) => { p.set(s * lerp(0.0125, 0.0675, s > 0 ? t : 1 - t), lerp(0.0965, 0.0535, row), 0); meet(skin, p, n.copy(down).negate(), 0.12, out); gradient(out, n); out.addScaledVector(n, 0.00025); }, { normal: gradient, uv: (_row, _t, q) => [(Math.abs(q.x) - 0.0125) / 0.055, (q.y - 0.0535) / 0.043] })));
  const rosy = new THREE.MeshStandardMaterial({ map: paint(128, 128, (c) => { soft(c, 60, 62, 60, 62, '#ef5a68', 0.58); soft(c, 34, 58, 34, 40, '#ef5a68', 0.16); }), roughness: 0.62, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const flush = add(cheeks, lit(rosy, bright, dim)); flush.visible = false;
  const head: Head = {
    group,
    blush(k) { flush.visible = k > 0.004; rosy.opacity = k; },
    gaze(x, y) { for (const b of balls) { b.rotation.y = clamp(x, -1, 1) * 0.3; b.rotation.x = -clamp(y, -1, 1) * 0.2; } },
    lids(shut) { for (const l of shades) l.rotation.x = lerp(-0.345, 0.4, shut); },
    mouth(shape) { const i = MOUTHS.indexOf(shape); mouthMap.offset.set((i % 3) / 3, i > 2 ? 0 : 0.5); },
  };
  head.gaze(0, 0); head.lids(0); head.mouth('smile');
  return head;
}

/** Where the head's frame stands in the figure's: the chin, above the neck. */
export const HEAD = V(0, 1.449, 0.016), SIZE = 1.05;
const strands = () => paint(512, 512, (c) => {
  const r = random(3);
  c.fillStyle = '#a89c94'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { const x = r() * 512, k = r(), sway = (r() - 0.5) * 26; c.strokeStyle = k > 0.52 ? `rgba(255,236,214,${0.05 + r() * 0.2})` : `rgba(38,20,14,${0.06 + r() * 0.22})`; c.lineWidth = 0.8 + r() * 3.2; c.beginPath(); c.moveTo(x, -4); c.bezierCurveTo(x + sway, 170, x - sway, 340, x + sway * 0.4, 516); c.stroke(); }
  // Sheen where the hair bends over the head, darker at root and tip.
  const g = c.createLinearGradient(0, 0, 0, 512); for (const [s, a] of [[0, 0], [0.16, 0.1], [0.27, 0.42], [0.38, 0.12], [0.5, 0]]) g.addColorStop(s, `rgba(255,214,176,${a})`); c.globalCompositeOperation = 'soft-light'; c.fillStyle = g; c.fillRect(0, 0, 512, 512); c.fillRect(0, 0, 512, 512);
  c.globalCompositeOperation = 'multiply'; const d = c.createLinearGradient(0, 0, 0, 512); d.addColorStop(0, '#8f8580'); d.addColorStop(0.12, '#fff'); d.addColorStop(0.75, '#fff'); d.addColorStop(1, '#b9aaa0'); c.fillStyle = d; c.fillRect(0, 0, 512, 512);
});
/** Long dark hair in the figure's frame: a fringe, the sides drawn back into a bun, the rest down her back and over her right shoulder. */
export function makeHair(headBone: number, chestBone: number): { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial } {
  const r = random(29), parts: THREE.BufferGeometry[] = [], brown = new THREE.Color('#5f4232');
  const weight = (p: THREE.Vector3): Weight => [headBone, chestBone, smooth(-p.y, -0.05, 0.075)];
  const A = V(), T = V(), O = V(), S = V(), tint = (k: number) => brown.clone().multiplyScalar(k);
  /** One lock along a curve: a flat lens across, pointed at the end. */
  const lock = (pts: THREE.Vector3[], wide: number, thick: number, shade: number, o: { rows?: number; root?: number; tip?: number; u?: number } = {}) => {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), u0 = o.u ?? r() * 0.7, root = o.root ?? 0.55, tip = o.tip ?? 0.45;
    parts.push(surface(o.rows ?? 8, 6, (s, t, out) => {
      curve.getPoint(s, A); curve.getTangent(s, T); O.set(A.x, A.y - clamp(A.y, -0.5, 0.11), A.z - (A.y < 0.03 ? -0.01 : 0)).normalize(); S.crossVectors(O, T).normalize(); O.crossVectors(T, S);
      const b = t * Math.PI * 2, k = lerp(root, 1, smooth(s, 0, 0.35)) * (s > 1 - tip ? Math.max(0.02, 1 - ((s - 1 + tip) / tip) ** 1.45) : 1), x = Math.cos(b);
      out.copy(A).addScaledVector(S, -x * wide * k).addScaledVector(O, Math.sin(b) * thick * (Math.sin(b) < 0 ? 0.4 : 1) * lerp(k, 1, 0.3));
    }, { closed: true, weight, color: tint(shade), uv: (s, t) => [u0 + Math.abs(t * 2 - 1) * Math.min(0.28, wide * 9), 1 - s] }));
  };
  const on = (lon: number, lat: number, off = 0.012) => onSkull(lon, lat, off);
  // The cap under it all, down to the hairline.
  const line = (lon: number) => { const a = Math.abs(lon); return a < 40 ? lerp(56, 50, a / 40) : a < 72 ? lerp(50, 30, (a - 40) / 32) : a < 96 ? lerp(30, 21, (a - 72) / 24) : a < 112 ? lerp(21, -22, (a - 96) / 16) : -30; };
  parts.push(surface(8, 24, (s, t, out) => { const lon = t * 360 - 180; onSkull(lon, lerp(90, line(lon), s), 0.0085 - 0.006 * s ** 6, out); }, { closed: true, weight, color: tint(0.62), uv: (s, t) => [t * 5, 1 - s] }));
  // Drawn back over the top and above the ears to the bun.
  const knot = V(0, 0.2, -0.094);
  for (const lon of [-84, -64, -44, -24, -7, 10, 27, 46, 66, 86]) {
    const a = Math.abs(lon), lat = line(lon) + 1, side = Math.sign(lon), end = knot.clone().add(V(side * 0.014 * (a / 80), 0.012 - a * 0.0003, 0.018));
    const back = V(side * lerp(0.008, 0.06, a / 86), lerp(0.2235, 0.165, (a / 86) ** 1.5), -0.06), mid = on(lon, lat + (a > 50 ? 9 : 18), 0.0125);
    if (a > 60) mid.copy(on(side * (a + 22), 30 + (86 - a) * 0.35, 0.0115));
    back.sub(CENTRE); const lo = (Math.atan2(back.x, back.z) * 180) / Math.PI, la = (Math.asin(back.y / back.length()) * 180) / Math.PI;
    lock([on(lon, lat, 0.004), mid, on(lo, la, 0.0115), end], 0.0165, 0.0055, 0.94 + r() * 0.16, { tip: 0.12, root: 0.8, rows: 8 });
  }
  // The bun: a coil, with two ends let out of it.
  parts.push(surface(10, 14, (s, t, out) => { const a = s * Math.PI, b = t * Math.PI * 2, f = 0.0015 * Math.sin(b * 3 + a * 5), R = 0.0275 + f; out.set(Math.sin(a) * Math.sin(b) * R, Math.cos(a) * R * 0.86, Math.sin(a) * Math.cos(b) * R).applyAxisAngle(T.set(1, 0, 0), -0.75).add(knot); out.y += 0.016; out.z -= 0.011; }, { closed: true, weight, color: tint(1.0), uv: (s, t) => [t * 2 + s * 1.2, 0.85 - s * 0.45] }));
  parts.push(surface(10, 5, (s, t, out) => { const a = s * Math.PI * 2, b = t * Math.PI * 2, R = 0.0185 + Math.cos(b) * 0.0038; out.set(Math.sin(a) * R, Math.sin(b) * 0.0042, Math.cos(a) * R).applyAxisAngle(T.set(1, 0, 0), -0.75).add(knot); out.y += 0.001; out.z += 0.002; }, { closed: true, flip: true, weight, color: new THREE.Color('#a3322e') }));
  // Down her back: a broad shell, and locks on it that break its edge.
  parts.push(surface(11, 16, (s, t, out) => {
    const b = lerp(-1.75, 1.75, t), k = smooth(s, 0, 0.42), low = -0.275 - 0.02 * Math.cos(b * 1.4) - 0.012 * Math.sin(t * 31), y = lerp(0.125, low, s);
    onSkull(180 - (b * 180) / Math.PI * 0.98, 14, 0.011, out); A.set(Math.sin(b) * lerp(0.074, 0.088, k) * (1 - 0.2 * smooth(s, 0.7, 1)), 0, -Math.cos(b) * lerp(0.07, 0.05, k) - lerp(0.03, 0.092, smooth(s, 0.1, 0.62)) + 0.012 * smooth(s, 0.7, 1));
    out.lerp(A, smooth(s, 0, 0.3)); out.y = y; const wave = Math.sin(t * 44) * 0.0028 + Math.sin(s * 9 + t * 5) * 0.003; out.x += Math.sin(b) * wave; out.z -= Math.cos(b) * wave;
  }, { weight, color: (_s, t, _p, c) => { c.copy(brown).multiplyScalar(0.84 + 0.14 * Math.sin(t * 44)); }, uv: (s, t) => [t * 2.2, 0.8 - s * 0.8], flip: true }));
  for (let i = 0; i < 7; i++) { const b = lerp(-1.55, 1.55, i / 6), x = Math.sin(b), z = -Math.cos(b), j = (r() - 0.5) * 0.02; lock([on(180 - (b * 180) / Math.PI, 24, 0.012), V(x * 0.083, 0.03, z * 0.068 - 0.04), V(x * 0.09, -0.08, z * 0.06 - 0.078), V(x * 0.094 + j, -0.19, z * 0.056 - 0.094), V(x * 0.076 - j, -0.3 - r() * 0.03, z * 0.045 - 0.086)], 0.021, 0.0075, 0.9 + r() * 0.2, { tip: 0.5 }); }
  // In front of her right shoulder.
  for (const [lon, dx, dz, end, w] of [[-78, 0, 0, -0.165, 0.017], [-92, -0.014, -0.012, -0.185, 0.02], [-69, 0.01, 0.004, -0.125, 0.012], [-101, -0.004, 0.004, -0.15, 0.016]]) {
    lock([on(lon, 33, 0.009), on(lon - 3, 4, 0.013), V(-0.079 + dx * 0.4, 0.03, 0.018 + dz), V(-0.086 + dx, -0.03, 0.034 + dz), V(-0.094 + dx, end * 0.52, 0.062 + dz), V(-0.095 + dx, end * 0.8, 0.085 + dz), V(-0.092 + dx, end - 0.025, 0.1 + dz)], w, 0.008, 0.92 + r() * 0.2, { rows: 12, tip: 0.5 });
  }
  // On her left it is tucked behind the ear, with one thin strand left out.
  lock([on(80, 32, 0.01), on(100, 27, 0.013), on(118, 8, 0.013), V(0.079, 0.02, -0.052), V(0.09, -0.07, -0.06), V(0.093, -0.18, -0.1), V(0.08, -0.28, -0.12)], 0.018, 0.0075, 1.02, { rows: 11 });
  lock([on(62, 40, 0.007), on(66, 22, 0.0095), V(0.0695, 0.082, 0.032), V(0.066, 0.066, 0.034), V(0.0655, 0.047, 0.03)], 0.0042, 0.0026, 1.08, { tip: 0.7 });
  // The fringe: parted a little to her left, longest at the temples.
  for (const [from, to, low, w] of [[8, 3, 33, 0.008], [3, -9, 29, 0.0105], [-3, -20, 25, 0.0115], [-10, -31, 20, 0.012], [-18, -43, 13, 0.012], [-27, -56, 4, 0.0115], [-38, -66, -8, 0.0105], [12, 16, 31, 0.0095], [17, 28, 26, 0.0115], [24, 41, 19, 0.0115], [31, 53, 9, 0.0105], [38, 62, 0, 0.008]]) {
    const j = (r() - 0.5) * 2;
    lock([on(180 - from * 1.6, 77, 0.007), on(from * 0.8, 82, 0.0125), on(lerp(from, to, 0.28), 60, 0.0145), on(lerp(from, to, 0.68), lerp(56, low, 0.5), 0.0115), on(to + j, low + j, 0.0085), on(to + Math.sign(to) * 5 + j, low - 8 - r() * 4, 0.0065)], w, 0.0048, 0.96 + r() * 0.18, { tip: 0.6, root: 0.5, rows: 9 });
  }
  const map = strands(); map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return { geometry: merge(parts).scale(SIZE, SIZE, SIZE).translate(HEAD.x, HEAD.y, HEAD.z), material: lit(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.46, side: THREE.DoubleSide }), '#e0c8b4', '#6a544a') };
}
