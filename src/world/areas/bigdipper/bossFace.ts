/**
 * The head of the boss in the back office of Big Dipper, made like the assistant's (clerkFace.ts): a union of ellipsoids, beard and all,
 * so that one distance says how far anything is from his face. Hair, beard and eyes sit on bones. Head frame: y = 0 under the chin, +z ahead.
 */
import * as THREE from 'three';
import { ball, clamp, join, lerp, lit, meet, merge, paint, random, rod, smooth, soft, surface, type Weight } from './clerkFace';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const SKIN = '#e9ab8f';
/** How much larger he is than the numbers here, and where the head's frame stands in the figure's. */
export const SIZE = 1.1, HEAD = V(0, 1.142, 0.0);
/** The lamp on his desk, as a direction in the world: kept up to date by Boss. */
export const LAMP = { value: V(0.4, 0.45, 0.8).normalize() };
const EYE = { x: 0.0335, y: 0.1075, z: 0.0515, r: 0.0215 }, LID = 0.0018;

const q = V();
/** Distance to skin and beard, left and right alike, in the head's own frame. */
export function face(p: THREE.Vector3): number {
  q.set(Math.abs(p.x), p.y, p.z);
  let d = skull(q);
  d = join(d, ball(q, 0.033, 0.047, 0.022, 0.028, 0.032, 0.043), 0.03); // jaw
  d = join(d, ball(q, 0.0385, 0.073, 0.056, 0.0235, 0.019, 0.02), 0.018); // cheeks
  d = -join(-d, ball(q, 0.034, 0.1115, 0.0925, 0.02, 0.0115, 0.012), 0.015); // sockets
  d = join(d, ball(q, 0.027, 0.1285, 0.071, 0.026, 0.0075, 0.012), 0.014); // brows
  d = join(d, ball(q, EYE.x, EYE.y, EYE.z, EYE.r + LID, EYE.r + LID, EYE.r + LID), 0.005);
  d = join(d, ball(q, 0.033, 0.0935, 0.0725, 0.0145, 0.0045, 0.0045), 0.006); // bags
  d = join(d, rod(q, 0.117, 0.076, 0.083, 0.096, 0.0072, 0.0098), 0.012); // nose
  d = join(d, ball(q, 0, 0.0795, 0.0985, 0.0118, 0.0108, 0.0112), 0.007);
  d = join(d, ball(q, 0.0128, 0.0755, 0.0885, 0.0072, 0.0064, 0.0092), 0.006);
  d = join(d, ball(q, 0.045, 0.045, 0.02, 0.0265, 0.036, 0.04), 0.018); // beard: sides, chin, tip, moustache
  d = join(d, ball(q, 0, 0.017, 0.0545, 0.0445, 0.037, 0.0415), 0.024);
  d = join(d, ball(q, 0, -0.018, 0.0515, 0.0295, 0.034, 0.0295), 0.026);
  d = join(d, ball(q, 0.0155, 0.0625, 0.0865, 0.0205, 0.0062, 0.0085), 0.007);
  d = join(d, ball(q, 0, 0.0455, 0.091, 0.0125, 0.0038, 0.0048), 0.004); // lower lip
  return d;
}
const skull = (p: THREE.Vector3): number => join(ball(p, 0, 0.137, -0.016, 0.0765, 0.0885, 0.0965), ball(p, 0, 0.088, 0.021, 0.0665, 0.082, 0.0655), 0.03);
const e = V(), CENTRE = V(0, 0.1, 0), dir = V(), from = V();
function gradient(p: THREE.Vector3, out: THREE.Vector3): void {
  const h = 0.0009, k = [0, 0, 0];
  for (let i = 0; i < 3; i++) { e.copy(p).setComponent(i, p.getComponent(i) + h); k[i] = face(e); e.setComponent(i, p.getComponent(i) - h); k[i] -= face(e); }
  out.fromArray(k).normalize();
}
const heading = (lon: number, lat: number) => dir.set(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat));
const RAD = Math.PI / 180;
/** A place on the skull, or on face and beard, and `off` outside it; degrees to his left and up. */
const onSkull = (lon: number, lat: number, off: number, out = V()) => { heading(lon * RAD, lat * RAD); return meet(skull, CENTRE, dir, 0.25, out).addScaledVector(dir, off); };
const onFace = (lon: number, lat: number, off: number, out = V()) => { heading(lon * RAD, lat * RAD); return meet(face, CENTRE, dir, 0.25, out).addScaledVector(dir, off); };
/** Straight ahead of a place seen from the front. */
const before = (x: number, y: number, out = V()) => meet(face, from.set(x, y, 0), dir.set(0, 0, 1), 0.14, out);
const MOUTH_Y = 0.0505;
/** Where the rim of a glass meets his lips. */
export const LIPS = before(0, 0.0475).add(V(0, 0, 0.002));

// ---- Paint, wrapped round the head so that the beard does not smear at the sides ----
const PX = 1024, SPAN = 0.32, LEFT = -0.16, LOW = -0.085, ROUND = 0.09, flat = V();
const across = (p: THREE.Vector3) => ROUND * Math.atan2(p.x, p.z + 0.008);
const white = (): [number, number] => [0.012, 0.988];
const complexion = () => paint(PX, PX, (c) => {
  const r = random(23), X = (x: number, y: number) => across(before(x, y, flat)), at = (x: number, y: number, f: (a: number, b: number) => void) => f(X(x, y), y);
  c.fillStyle = SKIN; c.fillRect(0, 0, PX, PX);
  const px = PX / SPAN; c.setTransform(px, 0, 0, -px, -LEFT * px, PX + LOW * px);
  const blot = (x: number, y: number, rx: number, ry: number, css: string, a: number) => at(x, y, (u, v) => soft(c, u, v, rx, ry, css, a));
  blot(0, 0.079, 0.019, 0.015, '#d9624e', 0.6); blot(0, 0.2, 0.06, 0.03, '#f4c4aa', 0.5);
  for (const s of [-1, 1]) {
    blot(s * 0.042, 0.077, 0.026, 0.017, '#d8614f', 0.55); blot(s * 0.034, 0.124, 0.024, 0.0065, '#a9634c', 0.4); blot(s * 0.0155, 0.112, 0.007, 0.012, '#a9634c', 0.45);
    blot(s * 0.034, 0.0895, 0.02, 0.0045, '#a8604e', 0.45); blot(s * 0.0055, 0.0715, 0.0045, 0.0022, '#6c2f24', 0.8); blot(s * 0.0185, 0.0775, 0.0035, 0.008, '#9c5240', 0.5);
  }
  // Lines that a life of good jokes leaves.
  c.lineCap = 'round';
  const line = (pts: [number, number][], w: number, a: number) => { c.strokeStyle = `rgba(138,72,54,${a})`; c.lineWidth = w; c.beginPath(); pts.forEach(([x, y], i) => at(x, y, (u, v) => (i ? c.lineTo(u, v) : c.moveTo(u, v)))); c.stroke(); };
  for (const [y, a] of [[0.1455, 0.3], [0.1535, 0.24]]) line(Array.from({ length: 13 }, (_, i) => [(i - 6) * 0.0065, y + Math.cos((i - 6) * 0.35) * 0.0018 + Math.sin(i * 2.1) * 0.0004] as [number, number]), 0.0011, a);
  for (const s of [-1, 1]) {
    for (const [dy, dx] of [[0.006, 0.012], [0.0005, 0.0135], [-0.0055, 0.0115]]) line([[s * 0.0545, EYE.y + dy * 0.45], [s * (0.0545 + dx * 0.5), EYE.y + dy * 1.1], [s * (0.0545 + dx * 0.85), EYE.y + dy * 1.7]], 0.0009, 0.38);
    line([[s * 0.019, 0.0835], [s * 0.026, 0.0765], [s * 0.032, 0.069]], 0.0016, 0.36); line([[s * 0.0215, 0.0975], [s * 0.032, 0.0905], [s * 0.044, 0.0925]], 0.001, 0.4); line([[s * 0.0075, 0.126], [s * 0.0068, 0.134]], 0.0011, 0.34);
  }
  // Beard: how far below its upper edge a place lies, by arc from the middle.
  const edge = (u: number) => { const a = Math.abs(u); return a < 0.035 ? 0.0705 - a * 0.16 : a < 0.052 ? lerp(0.0649, 0.0605, (a - 0.035) / 0.017) : a < 0.1 ? lerp(0.0605, 0.088, ((a - 0.052) / 0.048) ** 1.2) : lerp(0.088, 0.135, (a - 0.1) / 0.04); };
  c.filter = 'blur(5px)'; c.fillStyle = '#8d8681'; c.beginPath(); c.moveTo(-0.17, -0.1); for (let u = -0.17; u <= 0.17; u += 0.004) c.lineTo(u, edge(u) - 0.004); c.lineTo(0.17, -0.1); c.fill(); c.filter = 'none';
  for (let i = 0; i < 5200; i++) {
    const u = (r() * 2 - 1) * 0.165, y = LOW + r() * 0.225, d = edge(u) - y; if (d < -0.0015 || (d < 0.006 && r() > 0.35 + d * 100)) continue;
    const lip = y > 0.054 && Math.abs(u) < 0.034, way = Math.sign(u || 1) * (lip ? 1.15 : 0.28 + Math.min(0.5, Math.abs(u) * 2)) + (r() - 0.5) * 0.5, l = lip ? 0.008 : 0.008 + r() * 0.011, k = r(), pale = Math.abs(u) < 0.045 ? 0.62 : 0.42;
    const g = k < pale ? 196 + r() * 52 : 78 + r() * 60; c.strokeStyle = `rgba(${g},${g * 0.975},${g * 0.94},${0.35 + r() * 0.4})`; c.lineWidth = 0.0005 + r() * 0.0007;
    c.beginPath(); c.moveTo(u, y); c.quadraticCurveTo(u + Math.sin(way) * l * 0.6, y - Math.cos(way) * l * 0.4, u + Math.sin(way) * l * 0.8, y - Math.cos(way) * l); c.stroke();
  }
  // Stubble of thin hair on the crown.
  for (let i = 0; i < 700; i++) { const u = (r() * 2 - 1) * 0.15, y = 0.195 + r() * 0.04; c.strokeStyle = `rgba(150,144,138,${0.1 + r() * 0.2})`; c.lineWidth = 0.0004; c.beginPath(); c.moveTo(u, y); c.lineTo(u * 0.96, y + 0.006); c.stroke(); }
  // Eyes: red rims, then the holes.
  const hole = (s: number, g: number) => {
    const P = (x: number, y: number): [number, number] => { const X0 = s * (EYE.x + x), Y0 = EYE.y + y; return [X(X0, Y0), Y0]; };
    c.beginPath(); c.moveTo(...P(-0.0158 - g, -0.0024)); c.bezierCurveTo(...P(-0.0115, 0.0086 + g), ...P(-0.004, 0.0134 + g), ...P(0.0035, 0.0132 + g)); c.bezierCurveTo(...P(0.0112, 0.0122 + g), ...P(0.0152, 0.006 + g), ...P(0.0165 + g, -0.0012));
    c.bezierCurveTo(...P(0.012, -0.0056 - g), ...P(0.006, -0.0075 - g), ...P(-0.001, -0.0074 - g)); c.bezierCurveTo(...P(-0.008, -0.0072 - g), ...P(-0.012, -0.0048 - g), ...P(-0.0158 - g, -0.0024));
  };
  for (const s of [-1, 1]) { hole(s, 0.0008); c.fillStyle = '#cd8a75'; c.fill(); }
  c.globalCompositeOperation = 'destination-out'; for (const s of [-1, 1]) { hole(s, 0); c.fill(); }
  c.globalCompositeOperation = 'source-over'; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#fff'; c.fillRect(0, 0, 30, 30);
});
/** Blue-grey iris in the left half, white for the lids in the right. */
const iris = () => paint(512, 256, (c) => {
  const r = random(9);
  c.fillStyle = '#fff'; c.fillRect(0, 0, 512, 256);
  let g = c.createRadialGradient(128, 134, 30, 128, 128, 130); g.addColorStop(0, '#f8f1ea'); g.addColorStop(0.55, '#eee0d8'); g.addColorStop(1, '#cf9e93'); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  c.save(); c.beginPath(); c.arc(128, 128, 48, 0, 7); c.clip(); g = c.createLinearGradient(0, 80, 0, 176); g.addColorStop(0, '#2c4250'); g.addColorStop(0.5, '#5d8497'); g.addColorStop(1, '#a3c4cc'); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 110; i++) { const a = r() * 6.283, k = r(); c.strokeStyle = k > 0.5 ? `rgba(215,236,240,${r() * 0.35})` : `rgba(24,40,52,${r() * 0.35})`; c.lineWidth = 1 + r() * 1.5; c.beginPath(); c.moveTo(128 + Math.cos(a) * 20, 128 + Math.sin(a) * 20); c.lineTo(128 + Math.cos(a) * 46, 128 + Math.sin(a) * 46); c.stroke(); }
  c.restore(); c.strokeStyle = 'rgba(20,30,38,.85)'; c.lineWidth = 6; c.beginPath(); c.arc(128, 128, 46, 0, 7); c.stroke();
  c.fillStyle = '#0d0c0e'; c.beginPath(); c.arc(128, 128, 20, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(145, 108, 11, 12, 0.4, 0, 7); c.fill(); c.fillStyle = 'rgba(255,236,206,.7)'; c.beginPath(); c.arc(110, 150, 5, 0, 7); c.fill();
  g = c.createLinearGradient(0, 40, 0, 108); g.addColorStop(0, 'rgba(60,30,26,.75)'); g.addColorStop(1, 'rgba(60,30,26,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 108);
});

export type Mouth = 'smile' | 'grin' | 'ah' | 'eh' | 'oh' | 'mm' | 'sip' | 'aah';
const MOUTHS: Mouth[] = ['smile', 'grin', 'ah', 'eh', 'oh', 'mm', 'sip', 'aah'], BOX = { w: 0.072, h: 0.045 };
/** Half-width, height of the corners, upper and lower edge of the gap, teeth. */
const SHAPE: Record<Mouth, [number, number, number, number, number]> = { smile: [0.0225, 0.0046, 0, 0, 0], mm: [0.018, 0.001, 0, 0, 0], sip: [0.0125, -0.0005, 0.0003, -0.0022, 0], grin: [0.027, 0.0068, 0.0006, -0.0088, 1], ah: [0.0185, 0.0014, 0.0015, -0.0105, 0.5], eh: [0.0215, 0.003, 0.0008, -0.006, 0.8], oh: [0.0105, 0, 0.002, -0.0088, 0.1], aah: [0.0235, 0.0056, 0.0012, -0.0112, 0] };
const lips = () => paint(1024, 320, (c) => MOUTHS.forEach((m, i) => {
  const [w, up, hi, lo, teeth] = SHAPE[m], px = 256 / BOX.w, left = (i % 4) * 256, top = i > 3 ? 160 : 0;
  c.save(); c.beginPath(); c.rect(left, top, 256, 160); c.clip(); c.setTransform(px, 0, 0, -px, left + 128, top + 80);
  const below = (g: number) => { c.beginPath(); c.moveTo(-w, up); c.bezierCurveTo(-w * 0.6, hi * 0.4, -w * 0.3, hi + 0.0004, 0, hi); c.bezierCurveTo(w * 0.3, hi + 0.0004, w * 0.6, hi * 0.4, w, up); c.bezierCurveTo(w * 0.72, lo * 0.8 - g * 0.7, w * 0.36, lo - g, 0, lo - g); c.bezierCurveTo(-w * 0.36, lo - g, -w * 0.72, lo * 0.8 - g * 0.7, -w, up); };
  for (let k = 3; k >= 0; k--) { below(0.0056 + k * 0.0005); c.fillStyle = k ? 'rgba(150,84,72,.25)' : '#b9685c'; c.fill(); } // only the lower lip shows under the moustache
  below(0.0056); c.save(); c.clip(); soft(c, 0.001, lo - 0.003, 0.0095, 0.0019, '#f0b9a8', 0.7); c.restore();
  if (lo < 0) {
    below(0); c.save(); c.clip(); c.fillStyle = '#471517'; c.fillRect(-0.04, -0.03, 0.08, 0.06); soft(c, 0, lo - 0.0005, w * 0.7, 0.005, '#b85452', 0.95);
    if (teeth) { c.fillStyle = '#efe4d2'; c.beginPath(); c.moveTo(-w, up + 0.005); c.lineTo(-w * 0.88, up * 0.9); c.quadraticCurveTo(0, hi - 0.017 * teeth, w * 0.88, up * 0.9); c.lineTo(w, up + 0.005); c.fill(); c.strokeStyle = 'rgba(140,104,84,.4)'; c.lineWidth = 0.0004; for (const x of [-0.0155, -0.0115, -0.0078, -0.0042, 0, 0.0042, 0.0078, 0.0115, 0.0155]) { c.beginPath(); c.moveTo(x, up); c.lineTo(x, hi - 0.005 * teeth * (1 - (x / w) ** 2)); c.stroke(); } }
    c.restore();
  } else { c.strokeStyle = '#642a28'; c.lineWidth = 0.0013; c.lineCap = 'round'; c.beginPath(); c.moveTo(-w, up); c.bezierCurveTo(-w * 0.6, 0, -w * 0.3, 0.0004, 0, 0); c.bezierCurveTo(w * 0.3, 0.0004, w * 0.6, 0, w, up); c.stroke(); }
  c.restore();
}));

/** An ear; he has a plain silver ring in the left one. */
function ear(side: number): THREE.BufferGeometry {
  return surface(8, 14, (s, t, out) => {
    const b = t * Math.PI * 2, up = Math.cos(b), back = Math.sin(b), k = Math.min(1, s / 0.82), R = (0.0335 - 0.002 * back) * k, wide = 0.02 * (up > 0 ? 1 : 1 - 0.3 * up * up) * k;
    const rim = s > 0.82 ? 0.011 - (s - 0.82) * 0.1 : 0.0035 + 0.008 * smooth(k, 0.5, 0.9), y = up * R, z = -back * wide - y * 0.18;
    out.set(side * (0.0715 + rim + back * 0.008 * k + Math.max(0, y) * 0.12), 0.0915 + y, -0.012 + z);
  }, { closed: true, flip: side > 0, uv: white, color: (s, _t, _p, c) => { c.set(SKIN).multiplyScalar(lerp(0.68, 1, smooth(s, 0.15, 0.75))); c.r *= 1.06; } });
}
/** A bent wire or tube; `wide` is across, `deep` along `face`. */
export function sweep(pts: THREE.Vector3[], rows: number, cols: number, size: (s: number) => [deep: number, wide: number], facing: THREE.Vector3, look: Parameters<typeof surface>[3], loop = false): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts, loop, 'centripetal'), A = V(), T = V(), N = V(), B = V();
  return surface(rows, cols, (s, t, out) => { curve.getPoint(Math.min(s, 0.9999), A); curve.getTangent(Math.min(s, 0.9999), T); N.copy(facing).addScaledVector(T, -facing.dot(T)).normalize(); B.crossVectors(N, T); const b = t * Math.PI * 2, [d, w] = size(s); out.copy(A).addScaledVector(N, Math.cos(b) * d).addScaledVector(B, Math.sin(b) * w); }, { closed: true, ...look });
}
/** Reading glasses, pushed up out of the way. */
function spectacles(): THREE.BufferGeometry[] {
  const horn = new THREE.Color('#4a2418'), parts: THREE.BufferGeometry[] = [], wire = () => [0.0015, 0.0019] as [number, number], on = (x: number, y: number, off = 0.0045) => { const p = before(x, y); p.z += off + Math.max(0, y - 0.16) * 0.12; return p; };
  for (const s of [-1, 1]) {
    const ring = Array.from({ length: 12 }, (_, i) => { const b = (i / 12) * Math.PI * 2, c = Math.cos(b), n = Math.sin(b); return on(s * 0.0305 + Math.sign(c) * Math.abs(c) ** 0.75 * 0.0225, 0.1665 + Math.sign(n) * Math.abs(n) ** 0.75 * 0.0145); });
    parts.push(sweep(ring, 20, 4, wire, V(0, 0.25, 1), { uv: white, color: horn }, true));
    const hinge = on(s * 0.053, 0.171); parts.push(sweep([hinge, V(s * 0.0715, 0.166, hinge.z - 0.022), V(s * 0.082, 0.15, 0.008), V(s * 0.0845, 0.128, -0.016), V(s * 0.08, 0.112, -0.034)], 8, 5, wire, V(s, 0.3, 0), { uv: white, color: horn }));
  }
  parts.push(sweep([on(-0.0085, 0.169), on(0, 0.1725, 0.007), on(0.0085, 0.169)], 4, 5, wire, V(0, 0.25, 1), { uv: white, color: horn }));
  return parts;
}
/** Skin with beard, ears and glasses; rigid on the skull. */
export function makeFace(): THREE.Mesh {
  const bend = (t: number, k: number) => k * t + (1 - k) * t ** 3;
  const skin = surface(46, 46, (s, t, out) => { heading(bend(2 * t - 1, 0.4) * 2.0, lerp(-0.2, s < 0.5 ? 1.52 : -1.45, Math.abs(bend(2 * s - 1, 0.5)))); meet(face, CENTRE, dir, 0.18, out); }, { normal: gradient, uv: (_s, _t, p) => [(clamp(across(p), -0.157, 0.157) - LEFT) / SPAN, (p.y - LOW) / SPAN], color: (_s, _t, p, c) => c.setScalar(lerp(0.55, 1, smooth(p.y, -0.06, 0.02))) });
  const pale = new THREE.Color(), flesh = (side: number) => surface(3, 8, (s, t, out) => {
    const b = (t - 0.5) * 2.9; before(side * (EYE.x - 0.0175 * Math.cos(b)), EYE.y + (b > 0 ? 0.0148 : 0.011) * Math.sin(b), out); out.z -= 0.0005;
    out.lerp(e.set(side * (EYE.x - EYE.r * 0.97 * Math.cos(b)), EYE.y + EYE.r * 0.9 * Math.sin(b), EYE.z - 0.006), s);
  }, { flip: side < 0, uv: white, color: (s, _t, _p, c) => { c.set('#d9a79b').lerp(pale.set('#efe2d8'), smooth(s, 0, 0.5)); } });
  const stud = sweep(Array.from({ length: 8 }, (_, i) => V(0.0815, 0.0545 + Math.cos((i / 8) * 6.283) * 0.0065, -0.008 + Math.sin((i / 8) * 6.283) * 0.0065)), 10, 4, () => [0.001, 0.001], V(1, 0, 0), { uv: white, color: new THREE.Color('#d8d8dc') }, true);
  const mesh = new THREE.Mesh(merge([skin, flesh(1), flesh(-1), ear(1), ear(-1), stud, ...spectacles()]), lamplit(new THREE.MeshStandardMaterial({ map: complexion(), vertexColors: true, roughness: 0.6, alphaTest: 0.5 }), 1));
  return mesh;
}
export const lamplit = <T extends THREE.MeshStandardMaterial>(m: T, k: number): T => lit(m, `#${new THREE.Color('#f3cda6').multiplyScalar(k).getHexString()}`, `#${new THREE.Color('#5c443e').multiplyScalar(k).getHexString()}`, LAMP);
/** Both eyes and their lids in one, on four bones that stand where `at` says: ball and lid on his left, then on his right. */
export const EYES = [1, -1].map((s) => V(s * EYE.x, EYE.y, EYE.z));
export function makeEyes(): { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial } {
  const parts: THREE.BufferGeometry[] = [], skin = new THREE.Color(SKIN), blank = (): [number, number] => [0.75, 0.5];
  [1, -1].forEach((side, i) => {
    const bone = (b: number) => (): Weight => [b, b, 0], o = EYES[i];
    parts.push(surface(8, 14, (s, t, out) => { const a = s * 1.4, b = t * Math.PI * 2, r = EYE.r * (1 + 0.03 * Math.max(0, 1 - a / 0.34) ** 1.4); out.set(Math.sin(a) * Math.sin(b) * r, Math.sin(a) * Math.cos(b) * r, Math.cos(a) * r).add(o); }, { closed: true, flip: true, weight: bone(i * 2), uv: (_s, _t, p) => [clamp(0.5 + (p.x - o.x) / 0.0385, 0.01, 0.99) / 2, clamp(0.5 + (p.y - o.y) / 0.0385, 0.01, 0.99)] }));
    const on = (a: number, up: number, r: number, out: THREE.Vector3) => { const k = up - 0.16 * Math.min(1.4, Math.abs(a / 0.9) ** 3.2); return out.set(side * Math.sin(a) * r, Math.cos(a) * Math.sin(k) * r, Math.cos(a) * Math.cos(k) * r); };
    parts.push(surface(5, 14, (s, t, out) => on(lerp(-1.32, 1.02, t), (1 - s) ** 1.3 * 1.15, EYE.r + LID * 0.6, out).add(o), { flip: side < 0, weight: bone(i * 2 + 1), uv: blank, color: (s, _t, _p, c) => { c.copy(skin).multiplyScalar(lerp(0.97, 0.86, s)); if (s > 0.9) c.set('#3f2621'); } }));
  });
  return { geometry: merge(parts), material: lamplit(new THREE.MeshStandardMaterial({ map: iris(), vertexColors: true, roughness: 0.35, side: THREE.DoubleSide }), 0.9) };
}
export function makeMouth(): { mesh: THREE.Mesh; show(shape: Mouth): void } {
  const map = lips(); map.repeat.set(0.25, 0.5);
  // A little off the skin, whose mesh is too coarse to follow the lips.
  const n = V(), mesh = new THREE.Mesh(surface(11, 18, (s, t, out) => { before((t - 0.5) * BOX.w, MOUTH_Y + (0.5 - s) * BOX.h, out); gradient(out, n); out.addScaledVector(n, 0.0019); }, { normal: gradient }), lamplit(new THREE.MeshStandardMaterial({ map, roughness: 0.45, transparent: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -20 }), 1));
  return { mesh, show(shape) { const i = MOUTHS.indexOf(shape); map.offset.set((i % 4) / 4, i > 3 ? 0 : 0.5); } };
}

/** Thin grey hair drawn back into a small tail, bushy brows on a bone of their own, moustache and the outer locks of the beard. In the figure's frame. */
export function makeHair(headBone: number, browBone: number): { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial } {
  const r = random(41), parts: THREE.BufferGeometry[] = [], O = V(), grey = (k: number) => new THREE.Color(0.8 * k, 0.775 * k, 0.74 * k);
  const lock = (pts: THREE.Vector3[], wide: number, thick: number, shade: number, o: { rows?: number; root?: number; tip?: number; bone?: number; mid?: THREE.Vector3 } = {}) => {
    const u0 = r() * 0.7, root = o.root ?? 0.6, tip = o.tip ?? 0.55, bone = o.bone ?? headBone; O.copy(pts[pts.length >> 1]).sub(o.mid ?? CENTRE).normalize();
    parts.push(sweep(pts, o.rows ?? 6, 5, (s) => { const k = lerp(root, 1, smooth(s, 0, 0.35)) * (s > 1 - tip ? Math.max(0.03, 1 - ((s - 1 + tip) / tip) ** 1.5) : 1); return [thick * lerp(k, 1, 0.25), wide * k]; }, O.clone(), { weight: () => [bone, bone, 0], color: grey(shade), uv: (s, t) => [u0 + Math.abs(t * 2 - 1) * 0.2, 1 - s] }));
  };
  const edge = (lon: number) => { const a = Math.abs(lon); return a < 47 ? 89.5 : a < 70 ? lerp(76, 34, (a - 47) / 23) : a < 98 ? lerp(34, 22, (a - 70) / 28) : a < 114 ? lerp(22, -20, (a - 98) / 16) : -28; };
  parts.push(surface(8, 26, (s, t, out) => { const lon = t * 360 - 180; onSkull(lon, lerp(90, edge(lon), s), 0.0065 - 0.005 * s ** 6, out); }, { closed: true, weight: () => [headBone, headBone, 0], color: grey(0.72), uv: (s, t) => [t * 4, 1 - s] }));
  const knot = V(0, 0.088, -0.118);
  for (const lon of [-78, -66, -53, -41, -28, -14, -3, 9, 21, 34, 46, 56, 67, 79]) { // drawn back from a hairline that has moved
    const a = Math.abs(lon), s = Math.sign(lon), thin = a < 47, lat = a < 50 ? 70 - a * 0.2 + r() * 5 : lerp(54, 30, (a - 50) / 30), back = a < 45 ? [onSkull(lon, 84, 0.0035), onSkull(180 - lon * 0.9, 62, 0.0085)] : [onSkull(s * (a + 24), lat + 6, 0.0085)];
    lock([onSkull(lon, lat, 0.001), ...back, onSkull(180 - lon * 0.5, 20, 0.0085), knot.clone().add(V(s * 0.006, 0, 0.006))], thin ? 0.0046 : 0.0155, thin ? 0.0016 : 0.0045, 0.84 + r() * 0.22, { rows: thin ? 8 : 9, root: thin ? 0.15 : 0.35, tip: 0.1 });
  }
  for (const s of [-1, 1]) for (const [lon, lat] of [[112, 8], [128, -6], [146, -14], [166, -18]]) lock([onSkull(s * lon, lat + 20, 0.006), onSkull(s * (lon + 12), lat + 6, 0.0085), knot.clone().add(V(s * 0.008, -0.006, 0.006))], 0.015, 0.004, 0.85 + r() * 0.25, { rows: 5, tip: 0.15 });
  for (const x of [-0.006, 0.006, 0]) lock([knot.clone().add(V(x * 0.5, 0.002, 0.004)), V(x * 1.3, 0.078, -0.14), V(x * 1.8, 0.04, -0.15), V(x * 1.6, 0.0, -0.141), V(x, -0.022 + x, -0.134)], 0.0105, 0.009, 0.95 + r() * 0.25, { rows: 7, mid: V(0, 0.05, 0) });
  parts.push(sweep(Array.from({ length: 8 }, (_, i) => knot.clone().add(V(Math.cos((i / 8) * 6.283) * 0.0098, Math.sin((i / 8) * 6.283) * 0.0098, -0.006))), 10, 5, () => [0.0036, 0.003], V(0, 0, -1), { weight: () => [headBone, headBone, 0], color: new THREE.Color('#25201f') }, true));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) { // brows: tufts that stand out and up
      const t = i / 8, x = 0.011 + t * 0.04, y = 0.1295 + 0.0052 * Math.sin(Math.min(1, t * 1.25) * 2) - 0.0075 * Math.max(0, t - 0.6), p = before(s * x, y), out = 0.0065 + r() * 0.003, up = lerp(0.0075, -0.001, t) + r() * 0.002;
      lock([p.clone().add(V(-s * 0.002, -0.0025, -0.001)), p.clone().add(V(s * 0.0025, up * 0.45, out * 0.75)), p.clone().add(V(s * (0.008 + t * 0.003), up, out * lerp(0.95, 0.35, t)))], 0.0042, 0.0026, 0.72 + r() * 0.35, { rows: 4, root: 0.8, tip: 0.6, bone: browBone, mid: p.clone().add(V(0, 0, -0.05)) });
    }
    for (const [x0, y0, x1, y1, w] of [[0.0025, 0.0675, 0.0185, 0.0605, 0.0052], [0.0055, 0.0685, 0.0265, 0.058, 0.006], [0.0105, 0.0675, 0.034, 0.0515, 0.0056], [0.017, 0.066, 0.0405, 0.0455, 0.0048]]) { // moustache, brushed aside
      lock([before(s * x0, y0).add(V(0, 0, 0.0005)), before(s * lerp(x0, x1, 0.5), lerp(y0, y1, 0.36)).add(V(0, 0, 0.0035)), before(s * x1, y1).add(V(s * 0.001, 0, 0.0022)), before(s * (x1 + 0.005), y1 - 0.0055).add(V(s * 0.002, 0, 0.0012))], w, 0.0029, 1.02 + r() * 0.25, { rows: 6, root: 0.7, mid: V(0, 0.06, 0.04) });
    }
    for (const [lon, lat, l, w] of [[88, 4, 24, 0.0125], [80, -10, 22, 0.0135], [92, -18, 20, 0.0125], [68, -24, 22, 0.0135], [82, -36, 18, 0.0125], [54, -30, 21, 0.0135], [64, -46, 17, 0.0125], [38, -38, 19, 0.013], [44, -54, 15, 0.0125], [22, -44, 18, 0.0125], [8, -49, 16, 0.0115], [26, -62, 12, 0.012], [9, -66, 10, 0.0115]]) {
      const j = (r() - 0.5) * 4; lock([onFace(s * lon, lat + 3, -0.002), onFace(s * (lon - 2) + j, lat - l * 0.45, 0.0028), onFace(s * (lon - 6) + j, lat - l, 0.0032).add(V(0, -0.005 - r() * 0.005, 0))], w, 0.0038, (lon < 45 ? 1.08 : 0.86) + r() * 0.24, { rows: 5, root: 0.45, tip: 0.65 });
    }
  }
  const strands = paint(256, 512, (c) => {
    c.fillStyle = '#b8b4b0'; c.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 620; i++) { const x = r() * 256, k = r(), w = (r() - 0.5) * 16; c.strokeStyle = k > 0.45 ? `rgba(255,253,248,${0.08 + r() * 0.3})` : `rgba(58,54,52,${0.06 + r() * 0.26})`; c.lineWidth = 0.8 + r() * 2.4; c.beginPath(); c.moveTo(x, -4); c.bezierCurveTo(x + w, 170, x - w, 340, x + w * 0.4, 516); c.stroke(); }
  });
  strands.wrapS = strands.wrapT = THREE.RepeatWrapping;
  return { geometry: merge(parts).scale(SIZE, SIZE, SIZE).translate(HEAD.x, HEAD.y, HEAD.z), material: lamplit(new THREE.MeshStandardMaterial({ map: strands, vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), 0.95) };
}
