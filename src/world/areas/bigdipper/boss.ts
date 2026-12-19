/**
 * The boss of Big Dipper, behind the door marked "kun ansatte", with a haulier's dram: a tumbler the size of a vase that never gets
 * emptier. Skinned like the assistant (clerk.ts). The glass goes where the story wants it and the right hand follows the glass.
 */
import * as THREE from 'three';
import { clamp, lerp, merge, paint, random, smooth, surface, type Weight } from './clerkFace';
import { EYES, HEAD, LAMP, LIPS, SIZE, SKIN, lamplit, makeEyes, makeFace, makeHair, makeMouth, sweep, type Mouth } from './bossFace';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const CHEST = 1, NECK = 2, SKULL = 3, BROW = 4, EYE = 5, UPPER = 9, FORE = 10, HAND = 11, FINGERS = 12; // eyes: ball, lid, ball, lid; the right arm follows at +4
const HIP = 0.55, WAIST = 0.68, NAPE = 1.1, JOINT = 1.165, BACK = -0.06, SHOULDER = V(0.205, 1.03, BACK), UP = 0.3, LOW = 0.262, KNUCKLE = 0.092;

// ---- The glass: its own frame has y along the axis and 0 where the hand holds it ----
const GLASS = { foot: -0.115, rim: 0.135, low: 0.05, high: 0.062, base: 0.022 };
const bore = (y: number) => lerp(GLASS.low, GLASS.high, (y - GLASS.foot) / (GLASS.rim - GLASS.foot));
/** The glass in the hand that holds it, as built: fingers down, thumb ahead, palm towards the middle. */
const GRIP = V(0.0745, -0.088, 0.012), R = bore(0) + 0.0085;

// ---- Clothes on one sheet ----
const SHEET = 1024;
type Cell = readonly [x: number, y: number, w: number, h: number];
const CELL = { tee: [0, 0, 512, 512], flannel: [512, 0, 512, 512], denim: [0, 512, 384, 512], white: [400, 530, 64, 64] } satisfies Record<string, Cell>;
const on = ([x, y, w, h]: Cell, u: number, v: number): [number, number] => [(x + 3 + clamp(u, 0, 1) * (w - 6)) / SHEET, 1 - (y + 3 + (1 - clamp(v, 0, 1)) * (h - 6)) / SHEET];
const white = () => on(CELL.white, 0.5, 0.5);
const clothes = () => paint(SHEET, SHEET, (c) => {
  const r = random(19), weave = ([x, y, w, h]: Cell, n: number, a: number) => { for (let i = 0; i < n; i++) { c.fillStyle = r() > 0.5 ? `rgba(255,255,255,${a * r()})` : `rgba(0,0,0,${a * r()})`; c.fillRect(x + r() * w, y + r() * h, 1 + r() * 2, 1 + r() * 3); } };
  // Black once. The band never was: DIESELVRÅL, with a tanker's wheel on wings.
  c.fillStyle = '#4a4747'; c.fillRect(0, 0, 512, 512);
  c.save(); c.beginPath(); c.rect(0, 0, 512, 512); c.clip();
  for (let i = 0; i < 26; i++) { c.filter = 'blur(14px)'; c.fillStyle = `rgba(150,142,136,${0.05 + r() * 0.07})`; c.beginPath(); c.ellipse(r() * 512, r() * 512, 20 + r() * 60, 14 + r() * 40, r() * 3, 0, 7); c.fill(); } c.filter = 'none';
  const ink = '#d8cbb4'; c.strokeStyle = c.fillStyle = ink; c.textAlign = 'center'; c.lineJoin = 'round';
  c.font = '900 47px Impact, "Arial Narrow", "Helvetica Neue", Arial, sans-serif'; c.lineWidth = 3; c.save(); c.translate(256, 168); c.transform(1, 0, -0.12, 1, 0, 0); c.fillText('DIESELVRÅL', 0, 0, 250); c.fillRect(-126, 9, 252, 4); c.restore();
  c.save(); c.translate(256, 258); c.lineWidth = 9; c.beginPath(); c.arc(0, 0, 44, 0, 7); c.stroke(); c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 32, 0, 7); c.stroke();
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; c.beginPath(); c.arc(Math.cos(a) * 21, Math.sin(a) * 21, 4.4, 0, 7); c.fill(); } c.beginPath(); c.arc(0, 0, 9, 0, 7); c.fill();
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(s * 50, -22 + i * 11); c.quadraticCurveTo(s * (92 - i * 4), -46 + i * 15, s * (128 - i * 12), -34 + i * 17); c.quadraticCurveTo(s * (94 - i * 6), -20 + i * 14, s * 50, -13 + i * 11); c.fill(); }
  c.fillStyle = '#c4573c'; for (const [x, l] of [[-18, 30], [0, 44], [18, 30]]) { c.beginPath(); c.moveTo(x - 9, -50); c.quadraticCurveTo(x - 12, -50 - l * 0.5, x + 2, -50 - l); c.quadraticCurveTo(x + 11, -50 - l * 0.45, x + 9, -50); c.fill(); } c.restore();
  c.fillStyle = ink; c.font = '700 21px "Arial Narrow", "Helvetica Neue", Arial, sans-serif'; c.fillText('FULL TANK-TURNEEN 1987', 256, 338, 230);
  c.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(74,71,71,${r() * 0.75})`; c.fillRect(120 + r() * 272, 120 + r() * 230, 1 + r() * 3, 1 + r() * 2); } c.restore(); // cracked by many washes
  weave(CELL.tee, 7000, 0.04);
  // Flannel: twelve checks across the sheet.
  c.save(); c.beginPath(); c.rect(512, 0, 512, 512); c.clip(); c.fillStyle = '#a23a2c'; c.fillRect(512, 0, 512, 512);
  const k = 512 / 12; for (let i = 0; i < 12; i++) for (const [off, w, css] of [[0, 0.46, 'rgba(28,24,28,.6)'], [0.68, 0.07, 'rgba(238,206,140,.6)'], [0.82, 0.035, 'rgba(28,24,28,.5)']] as const) { c.fillStyle = css; c.fillRect(512 + (i + off) * k, 0, w * k, 512); c.fillRect(512, (i + off) * k, 512, w * k); }
  c.restore(); weave(CELL.flannel, 12000, 0.1);
  const [dx, dy, dw, dh] = CELL.denim; c.fillStyle = '#41536b'; c.fillRect(dx, dy, dw, dh); weave(CELL.denim, 9000, 0.12);
  const g = c.createLinearGradient(dx, 0, dx + dw, 0); g.addColorStop(0, 'rgba(16,24,40,.4)'); g.addColorStop(0.5, 'rgba(184,200,214,.3)'); g.addColorStop(1, 'rgba(16,24,40,.4)'); c.fillStyle = g; c.fillRect(dx, dy, dw, dh);
  c.fillStyle = '#fff'; c.fillRect(392, 520, 100, 100);
});

// ---- The body, seated, in the figure's frame, arms hanging straight down ----
type Row = [y: number, wide: number, front: number, back: number];
const TRUNK: Row[] = [[1.118, 0.066, 0.066, 0.068], [1.1, 0.084, 0.074, 0.08], [1.083, 0.126, 0.084, 0.094], [1.06, 0.176, 0.098, 0.109], [1.03, 0.205, 0.118, 0.122], [0.97, 0.215, 0.155, 0.134], [0.89, 0.222, 0.204, 0.134], [0.81, 0.236, 0.252, 0.132], [0.73, 0.247, 0.277, 0.134], [0.66, 0.244, 0.265, 0.138], [0.59, 0.228, 0.215, 0.144], [0.5, 0.205, 0.15, 0.15]];
function row(y: number, k: 1 | 2 | 3): number {
  for (let i = 1; i < TRUNK.length; i++) if (y >= TRUNK[i][0]) { const a = TRUNK[i - 1], b = TRUNK[i]; return lerp(b[k], a[k], smooth(y, b[0], a[0]) * 0.5 + clamp((y - b[0]) / (a[0] - b[0]), 0, 1) * 0.5); }
  return TRUNK[TRUNK.length - 1][k];
}
/** Around the trunk at a height, `off` outside the T-shirt: `b` is 0 in front and grows towards his left. */
function trunk(y: number, b: number, off: number, out: THREE.Vector3): THREE.Vector3 {
  const s = Math.sin(b), c = Math.cos(b), n = 2 / 2.2, fold = smooth(-y, -0.8, -0.6) * Math.sin(b * 9 + y * 14) * 0.0025;
  return out.set(Math.sign(s) * Math.abs(s) ** n * (row(y, 1) + off + fold), y, BACK + Math.sign(c) * Math.abs(c) ** n * (row(y, c > 0 ? 2 : 3) + off + fold));
}
const steps = (s: number, list: number[]) => { const f = clamp(s, 0, 1) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(f)); return lerp(list[i], list[i + 1], f - i); };

function makeBody(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], skin = new THREE.Color(SKIN), one = (b: number) => (): Weight => [b, b, 0], TAU = Math.PI * 2, AHEAD = V(0, 0, 1);
  const chest = (p: THREE.Vector3): Weight => { const a = smooth(Math.abs(p.x), 0.14, 0.235) * smooth(p.y, 0.84, 0.99) * 0.5; return a > 0.001 ? [CHEST, p.x > 0 ? UPPER : UPPER + 4, a] : [CHEST, 0, smooth(-p.y, -0.76, -0.56)]; };
  parts.push(surface(17, 18, (s, t, out) => { trunk(lerp(1.118, 0.52, s), (t - 0.5) * 2.5, 0, out); }, { weight: chest, uv: (_s, _t, p) => on(CELL.tee, p.x / 0.5 + 0.5, (p.y - 0.62) / 0.5), color: new THREE.Color(1, 1, 1) }));
  parts.push(sweep(Array.from({ length: 12 }, (_, i) => { const b = (i / 12) * TAU; return V(Math.sin(b) * 0.066, 1.113 - Math.cos(b) * 0.014, BACK + 0.003 + Math.cos(b) * 0.066); }), 20, 5, () => [0.005, 0.007], V(0, 1, 0), { weight: one(CHEST), uv: () => on(CELL.tee, 0.06, 0.05), color: new THREE.Color(0.8, 0.8, 0.8) }, true));
  // Flannel shirt, open in front; its tails lie over his lap and the seat.
  const open = (y: number) => lerp(0.8, 0.42, smooth(y, 0.72, 1.1)), plaid = (b: number, y: number) => on(CELL.flannel, b / TAU, (y - 0.46) / 0.7);
  parts.push(surface(14, 26, (s, t, out) => {
    const f = Math.abs(t * 2 - 1), low = lerp(0.49, 0.635, f ** 3), y = lerp(1.104, low, s), o = open(y), b = lerp(o, TAU - o, t), hem = f > 0.97 ? 0.002 : 0.0115 + 0.006 * s + Math.sin(t * 40 + s * 5) * 0.0018 * s;
    trunk(y, b, hem, out);
  }, { weight: chest, uv: (_s, t, p) => plaid(lerp(0.4, TAU - 0.4, t), p.y), color: (s, t, _p, c) => { c.setScalar(Math.abs(t * 2 - 1) > 0.95 || s > 0.95 ? 0.82 : 1); } }));
  parts.push(surface(5, 22, (s, t, out) => { // collar, folded down, with points in front
    const b = lerp(0.5, TAU - 0.5, t), f = Math.abs(t * 2 - 1), drop = lerp(0.034, 0.07, f ** 4), k = Math.sin(Math.min(1, s * 2.4) * Math.PI / 2), fall = Math.max(0, s - 0.3) / 0.7, r = lerp(0.073, 0.085, k) + fall * lerp(0.016, 0.03, f ** 3);
    out.set(Math.sin(b) * r, 1.1 + 0.026 * k - fall * drop - Math.cos(b) * 0.012 - f ** 4 * 0.008, BACK + Math.cos(b) * (r + fall * 0.004));
  }, { weight: one(CHEST), uv: (s, t) => plaid(t * 5, 1.1 - s * 0.07), color: (s, _t, _p, c) => { c.setScalar(s < 0.3 ? 0.6 : 1); } }));
  parts.push(surface(5, 16, (s, t, out) => { const b = t * TAU; out.set(Math.sin(b) * lerp(0.06, 0.066, s), lerp(1.215, 1.085, s), lerp(-0.035, BACK, s) + Math.cos(b) * lerp(0.062, 0.068, s)); }, { closed: true, weight: (p) => (p.y > 1.15 ? [NECK, SKULL, smooth(p.y, 1.15, 1.2)] : [CHEST, NECK, smooth(p.y, 1.1, 1.15)]), uv: white, color: (s, _t, _p, c) => { c.copy(skin).multiplyScalar(lerp(0.6, 0.88, s)); } }));
  // Seat of the jeans, flat on the chair; legs under the desk, boots.
  const denim = (s: number, t: number) => on(CELL.denim, Math.abs(((t + 0.5) % 1) * 2 - 1) * 0.6 + 0.2, 1 - s);
  parts.push(surface(7, 20, (s, t, out) => { const b = t * TAU, k = s > 0.8 ? lerp(1, 0.2, (s - 0.8) / 0.2) : 1; out.set(Math.sin(b) * steps(s, [0.2, 0.208, 0.212, 0.205]) * k, Math.max(0.463, lerp(0.66, 0.45, s)), BACK + 0.005 + Math.cos(b) * steps(s, [0.14, 0.155, 0.165, 0.16]) * k); }, { closed: true, weight: one(0), uv: denim }));
  for (const side of [1, -1]) {
    const leg = sweep([V(side * 0.092, 0.548, -0.1), V(side * 0.118, 0.552, 0.08), V(side * 0.142, 0.548, 0.27), V(side * 0.15, 0.52, 0.375), V(side * 0.152, 0.42, 0.418), V(side * 0.155, 0.26, 0.408), V(side * 0.158, 0.1, 0.4)], 14, 12, (s) => { const r = steps(s, [0.098, 0.098, 0.092, 0.084, 0.075, 0.072, 0.068, 0.064, 0.063]); return [r, r]; }, V(0, 1, 0.9), { weight: one(0), uv: denim, color: (s, _t, _p, c) => { c.setScalar(s > 0.97 ? 1.25 : 1); } });
    const P = leg.getAttribute('position'); for (let i = 0; i < P.count; i++) if (P.getZ(i) < 0.3) P.setY(i, Math.max(0.463, P.getY(i)));
    parts.push(leg);
    const leather = new THREE.Color('#2e2826'), sole = new THREE.Color('#191615');
    parts.push(surface(9, 10, (w, t, out) => {
      const s = 0.5 - 0.5 * Math.cos(w * Math.PI), b = t * TAU, k = Math.sqrt(1 - Math.max(0, 1 - s * 6) ** 2) * (s > 0.8 ? Math.sqrt(Math.max(0, 1 - ((s - 0.8) / 0.2) ** 2)) : 1), h = steps(s, [0.09, 0.12, 0.13, 0.105, 0.085, 0.075, 0.062]) * lerp(k, 1, 0.45), x = steps(s, [0.04, 0.043, 0.042, 0.047, 0.053, 0.053, 0.047]) * k;
      out.set(side * (0.155 + s * 0.03) + Math.cos(b) * x, Math.max(0, h * 0.42 + Math.sin(b) * h * 0.58), 0.32 + s * 0.29);
    }, { closed: true, flip: true, weight: one(0), uv: white, color: (_s, _t, p, c) => { c.copy(p.y < 0.026 ? sole : leather); } }));
    const up = side > 0 ? UPPER : UPPER + 4, fore = up + FORE - UPPER, hand = up + HAND - UPPER, tips = up + FINGERS - UPPER, x0 = side * SHOULDER.x, elbow = SHOULDER.y - UP, wrist = elbow - LOW, shirt = new THREE.Color(1, 1, 1);
    // Sleeve from a dropped shoulder to a cuff turned up below the elbow, then the forearm.
    parts.push(surface(20, 12, (s, t, out) => {
      const b = t * TAU, d = Math.min(1, s / 0.22), f = clamp((s - 0.22) / 0.78, 0, 1), cuff = f > 0.86, inside = f > 0.97, r = inside ? 0.036 : steps(f, [0.066, 0.065, 0.063, 0.06, 0.057, 0.057, 0.055, 0.052, 0.05]) * Math.sin((d * Math.PI) / 2) + (cuff ? 0.005 : Math.sin(b * 3 + s * 34) * 0.0016);
      out.set(x0 - side * 0.018 * (1 - d) + Math.sin(b) * r, SHOULDER.y - 0.05 + Math.cos((d * Math.PI) / 2) * 0.073 - f * (UP + LOW * 0.52 - 0.05) + (inside ? 0.014 : 0), SHOULDER.z + Math.cos(b) * r * lerp(1.32, 1.04, smooth(s, 0.1, 0.5)));
    }, { closed: true, weight: (p) => (p.y > elbow + 0.07 ? [CHEST, up, smooth(-p.y, -SHOULDER.y - 0.02, -SHOULDER.y + 0.1) * 0.7 + 0.3 * smooth(side * p.x, 0.13, 0.25)] : [up, fore, smooth(-p.y, -elbow - 0.045, -elbow + 0.045)]), uv: (_s, t, p) => on(CELL.flannel, (t * 0.36) / 1.35 + 0.1, (p.y - 0.5) / 0.7), color: (s, _t, _p, c) => { c.copy(shirt).multiplyScalar(s > 0.97 ? 0.35 : s > 0.885 ? 1.12 : 1); } }));
    const joint = (p: THREE.Vector3): Weight => [fore, hand, smooth(-p.y, -wrist - 0.045, -wrist + 0.025)];
    parts.push(surface(7, 12, (s, t, out) => { const b = t * TAU, r = steps(s, [0.042, 0.04, 0.035, 0.0305, 0.0275, 0.0235]); out.set(x0 + Math.sin(b) * r * 0.94, lerp(elbow - LOW * 0.36, wrist - 0.022, s), SHOULDER.z + Math.cos(b) * r); }, { closed: true, weight: joint, uv: white, color: (s, _t, _p, c) => { c.copy(skin).multiplyScalar(lerp(0.7, 0.95, smooth(s, 0.05, 0.5))); } }));
    const put = (x: number, y: number, z: number, out = V()) => out.set(x0 + side * x, wrist + y, SHOULDER.z + z), tone = (p: THREE.Vector3, c: THREE.Color) => { c.copy(skin).multiplyScalar(0.95); const k = Math.exp(-(((p.y - wrist + KNUCKLE) / 0.014) ** 2)); c.g *= 1 - 0.12 * k; c.b *= 1 - 0.12 * k; };
    parts.push(surface(9, 12, (s, t, out) => {
      const b = t * TAU, c = Math.cos(b), n = Math.sin(b), end = s > 0.88 ? Math.sqrt(Math.max(0, 1 - ((s - 0.88) / 0.12) ** 2)) : 1;
      put(Math.sign(n) * Math.abs(n) ** 0.85 * steps(s, [0.0185, 0.0225, 0.0205, 0.02, 0.0175, 0.0145]) * end - 0.002 * Math.sin(s * 3), lerp(0.022, -0.106, s), Math.sign(c) * Math.abs(c) ** 0.8 * steps(s, [0.0205, 0.0265, 0.034, 0.042, 0.0445, 0.044]) * lerp(end, 1, 0.5) + 0.002, out);
    }, { closed: true, flip: side < 0, weight: joint, uv: white, color: (_s, _t, p, c) => tone(p, c) }));
    const finger = (pts: THREE.Vector3[], r0: number, r1: number, bone: number, facing: THREE.Vector3) => parts.push(sweep(pts, 8, 7, (s) => { const tip = Math.max(0, (s - 0.86) / 0.14), r = lerp(r0, r1, s) * Math.sqrt(Math.max(0, 1 - tip * tip * 0.98)) * (1 + 0.05 * Math.cos(s * 9)); return [r, r]; }, facing, { weight: one(bone), uv: white, color: (_s, t, p, c) => { tone(p, c); const k = 1 - 0.26 * Math.abs(Math.cos(t * TAU)) ** 3; c.g *= k; c.b *= k; c.r *= lerp(k, 1, 0.3); } }));
    const fan = [[0.0325, 0.074, 0.007, 0.0102], [0.0115, 0.083, 0.002, 0.0106], [-0.0095, 0.077, -0.003, 0.0102], [-0.0295, 0.061, -0.009, 0.009]];
    if (side > 0) {
      for (const [z, l, w, r] of fan) finger([put(0, -0.084, z), put(0.0005, -KNUCKLE - l * 0.3, z + w * 0.4), put(-0.004, -KNUCKLE - l * 0.68, z + w * 0.8), put(-0.012, -KNUCKLE - l, z + w)], r, r * 0.82, tips, AHEAD);
      finger([put(0, -0.014, 0.02), put(-0.008, -0.04, 0.042), put(-0.014, -0.068, 0.055), put(-0.017, -0.092, 0.058)], 0.0145, 0.0098, hand, V(0, 0, 1));
    } else { // closed round the glass
      const round = (a: number, z: number) => { const k = R + (bore(z - GRIP.z) - bore(0)); return put(-GRIP.x + k * Math.cos(a), GRIP.y - k * Math.sin(a), z); };
      for (const [z, l, , r] of fan) finger([put(-0.0005, -0.07, z), ...[0.12, 0.42, 0.72, 1].map((f) => round(f * (l + 0.03) / R + 0.02, z * 0.96 + 0.001))], r, r * 0.84, hand, AHEAD);
      finger([put(0, -0.016, 0.02), round(-0.78, 0.036), round(-1.2, 0.046), round(-1.62, 0.05), round(-1.95, 0.05)], 0.0145, 0.0098, hand, AHEAD);
    }
  }
  return merge(parts);
}

/** Glass and dram. The top of the dram stays level, and runs through the lowest point of the rim: full, whatever he does. */
function makeGlass(): { glass: THREE.Mesh; dram: THREE.Mesh; slope: THREE.Vector3 } {
  const slope = V(), H = GLASS.rim - GLASS.foot, shine = (m: THREE.MeshStandardMaterial, thin: number, edge: number, level: boolean) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.lampDir = LAMP; s.uniforms.slope = { value: slope };
      if (level) s.vertexShader = `uniform vec3 slope;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat up = clamp((position.y - ${(GLASS.foot + GLASS.base).toFixed(4)}) / ${(H - GLASS.base).toFixed(4)}, 0.0, 1.0); transformed.y -= up * (dot(slope.xy, position.xz) + slope.z);`);
      s.fragmentShader = `uniform vec3 lampDir;\n${s.fragmentShader}`.replace('#include <emissivemap_fragment>', `vec3 eye = normalize(vViewPosition), lamp = normalize((viewMatrix * vec4(lampDir, 0.0)).xyz); float rimLight = 1.0 - abs(dot(normal, eye)), glint = pow(abs(dot(normal, normalize(eye + lamp))), 60.0);
        diffuseColor.a = clamp((${level ? '0.16 * smoothstep(0.5, 1.0, abs(dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz))))' : '0.0'}) + mix(${thin.toFixed(2)}, ${edge.toFixed(2)}, pow(rimLight, 2.4)) + glint, 0.0, 1.0); totalEmissiveRadiance += vec3(1.0, 0.93, 0.82) * (0.22 * rimLight + 0.9 * glint);`);
    };
    return m;
  };
  const turn = (list: [r: number, y: number][], flip = false) => surface(list.length - 1, 28, (s, t, out) => { const [r, y] = list[Math.round(s * (list.length - 1))]; out.set(Math.sin(t * Math.PI * 2) * r, y, Math.cos(t * Math.PI * 2) * r); }, { closed: true, flip });
  const { foot, rim, low, high, base } = GLASS, wall = 0.0026;
  const glass = new THREE.Mesh(turn([[high - wall, rim], [high - wall * 0.5, rim + 0.0012], [high, rim], [(low + high) / 2, (foot + rim) / 2], [low, foot + 0.006], [low - 0.004, foot], [0, foot]]), shine(new THREE.MeshStandardMaterial({ color: '#e4f0f0', roughness: 0.12, transparent: true, depthWrite: false, side: THREE.DoubleSide }), 0.07, 0.85, false));
  const full = rim - 0.0015, dram = new THREE.Mesh(turn([[0, full], [high - wall - 0.004, full], [high - wall - 0.0006, full + 0.0008], [(low + high) / 2 - wall, (foot + rim) / 2], [low - wall, foot + base + 0.003], [low - wall - 0.004, foot + base], [0, foot + base]]), shine(new THREE.MeshStandardMaterial({ color: '#d6e6e4', roughness: 0.1, transparent: true, depthWrite: false, side: THREE.DoubleSide }), 0.13, 0.6, true));
  dram.renderOrder = 1; glass.renderOrder = 2;
  return { glass, dram, slope };
}

// ---- Motion ----
interface Arm { side: number; upper: THREE.Bone; fore: THREE.Bone; hand: THREE.Bone; at: THREE.Vector3; turn: THREE.Quaternion; pole: THREE.Vector3 }
const a = V(), b = V(), c = V(), d = V(), UNIT = V(1, 1, 1), m = new THREE.Matrix4(), m2 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
/** How a hand is held: where the fingers point and where the palm faces. */
function held(side: number, fingers: THREE.Vector3, palm: THREE.Vector3, out: THREE.Quaternion): void {
  b.copy(fingers).normalize().negate(); a.copy(palm).addScaledVector(b, -palm.dot(b)).normalize().multiplyScalar(-side); c.crossVectors(a, b);
  out.setFromRotationMatrix(m.makeBasis(a, b, c));
}
const ease = (from: number, to: number, rate: number, dt: number) => lerp(to, from, Math.exp(-rate * dt));
/** A spring that arrives without swinging past. */
interface Spring { x: number; v: number }
const pull = (s: Spring, to: number, rate: number, dt: number) => { const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { s.v += ((to - s.x) * rate * rate - 2 * rate * s.v) * h; s.x += s.v * h; } };
/** How the glass stands on its way: hand on the right of it, fingers ahead; the same turned a little for the toast. */
const YAW = 0.95;
type Act = 'rest' | 'raise' | 'sip' | 'lower' | 'ahh' | 'startle' | 'freeze' | 'toast' | 'grin';

export class Boss {
  /** Stands on the floor under the middle of his seat; he faces +z, the way of the door. */
  readonly group = new THREE.Group();
  private readonly bones: THREE.Bone[] = [];
  private readonly arms: Arm[];
  private readonly lips = makeMouth();
  private readonly slope: THREE.Vector3;
  private readonly target = V(); private readonly hold = V(); private readonly sip = V(); private readonly rest = V(); private readonly tilt = new THREE.Quaternion(); private readonly glassTurn = new THREE.Quaternion(); private readonly goal = new THREE.Quaternion();
  private readonly f = V(); private readonly p = V(); private readonly toHead = new THREE.Matrix4(); private readonly toChest = new THREE.Matrix4(); private readonly unturn = new THREE.Quaternion();
  private watching = false; private time = 0; private act: Act = 'rest'; private left = 1.2; private talking = 0; private nextMouth = 0; private shape: Mouth = 'smile';
  private readonly lift: Spring = { x: 0, v: 0 }; private readonly cheer: Spring = { x: 0, v: 0 }; private readonly hush: Spring = { x: 0, v: 0 };
  private yaw = 0; private pitch = 0; private turnBody = 0; private gazeX = 0; private gazeY = 0; private dart = 0; private dartX = 0; private dartY = 0; private blink = 2; private shut = 0; private brow = 0; private curl = 0;
  private readonly chance = random(31);

  constructor() {
    this.group.name = 'Boss';
    const bone = (parent: THREE.Object3D, x: number, y: number, z: number) => { const k = new THREE.Bone(); k.position.set(x, y, z); parent.add(k); this.bones.push(k); return k; };
    const hips = bone(this.group, 0, HIP, BACK), chest = bone(hips, 0, WAIST - HIP, 0), neck = bone(chest, 0, NAPE - WAIST, 0.005), skull = bone(neck, 0, JOINT - NAPE, 0.025);
    const inHead = (p: THREE.Vector3) => V(HEAD.x + p.x * SIZE, HEAD.y + p.y * SIZE - JOINT, HEAD.z + p.z * SIZE - BACK - 0.03);
    bone(skull, 0, 0.14, 0.07); for (const at of EYES) for (let i = 0; i < 2; i++) { const o = inHead(at); bone(skull, o.x, o.y, o.z); }
    this.arms = [1, -1].map((side) => { const upper = bone(chest, side * SHOULDER.x, SHOULDER.y - WAIST, 0), fore = bone(upper, 0, -UP, 0), hand = bone(fore, 0, -LOW, 0); bone(hand, 0, -KNUCKLE, 0); return { side, upper, fore, hand, at: V(), turn: new THREE.Quaternion(), pole: V() }; });
    this.group.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(this.bones), hair = makeHair(SKULL, BROW), eyes = makeEyes();
    const si = eyes.geometry.getAttribute('skinIndex'); for (let i = 0; i < si.count; i++) si.setXYZW(i, si.getX(i) + EYE, si.getX(i) + EYE, 0, 0);
    eyes.geometry.scale(SIZE, SIZE, SIZE).translate(HEAD.x, HEAD.y, HEAD.z);
    const cloth = lamplit(new THREE.MeshStandardMaterial({ map: clothes(), vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), 0.92);
    for (const [g, mat] of [[makeBody(), cloth], [hair.geometry, hair.material], [eyes.geometry, eyes.material]] as const) { const mesh = new THREE.SkinnedMesh(g, mat); this.group.add(mesh); mesh.updateMatrixWorld(true); mesh.bind(skeleton); mesh.boundingSphere = new THREE.Sphere(V(0, 0.7, 0.1), 1.2); }
    const head = new THREE.Group(); head.add(makeFace(), this.lips.mesh); head.scale.setScalar(SIZE); head.position.copy(inHead(V())); skull.add(head);
    const { glass, dram, slope } = makeGlass(), grip = new THREE.Group(); this.slope = slope; grip.add(dram, glass); grip.position.copy(GRIP); grip.rotation.x = Math.PI / 2; this.bones[HAND + 4].add(grip); // its axis runs along the thumb's side of the hand
    this.group.traverse((o) => { o.receiveShadow = true; o.raycast = () => {}; });
    for (let i = 0; i < 60; i++) this.update(1 / 30);
  }

  /** Looks at a place in the frame of place.ts, or ahead. */
  look(at?: THREE.Vector3): void { this.watching = !!at; if (at) this.target.copy(at); }
  /** Somebody opened the door: he stops dead in the middle of a sip, then grins and drinks to them. Call it as the door starts to move. */
  caught(): void { this.set('startle', 0.42); }
  talk(seconds: number): void { this.talking = seconds; }

  private set(act: Act, seconds: number): void { this.act = act; this.left = seconds; }
  private next(): void {
    switch (this.act) {
      case 'rest': this.set('raise', 1.15); break; case 'raise': this.set('sip', 1.5 + this.chance() * 0.7); break; case 'sip': this.set('lower', 0.85); break;
      case 'lower': this.set('ahh', 1.5); break; case 'startle': this.set('freeze', 1.05); break; case 'freeze': this.set('toast', 2.5); break; case 'toast': this.set('grin', 1.3); break;
      default: this.set('rest', 2.6 + this.chance() * 3);
    }
  }

  update(dt: number): void {
    if ((this.left -= dt) < 0 && !(this.talking > 0 && this.act === 'rest')) this.next();
    const act = this.act, still = act === 'freeze', t = (this.time += still ? 0 : dt), sipping = act === 'raise' || act === 'sip', alarmed = act === 'startle' || still, chest = this.bones[CHEST], neck = this.bones[NECK], skull = this.bones[SKULL];
    const talking = this.talking > 0 && !alarmed && !sipping; if (talking) this.talking -= dt;
    LAMP.value.set(0.45, 0.42, 0.8).normalize().transformDirection(this.group.matrixWorld);
    pull(this.lift, alarmed ? 0.88 : sipping ? 1 : 0, alarmed ? 15 : 5.2, dt); pull(this.cheer, act === 'toast' ? 1 : 0, 5.5, dt); pull(this.hush, alarmed ? 1 : 0, 12, dt);
    const lift = clamp(this.lift.x, 0, 1), cheer = clamp(this.cheer.x, 0, 1), gulp = act === 'sip' ? Math.sin(t * 7) * 0.5 + 0.5 : 0;

    // Where he looks: the eyes first, then the head; into the glass while he drinks.
    let wantYaw = Math.sin(t * 0.21) * 0.1 + 0.05, wantPitch = -0.1;
    if (this.watching) { a.copy(this.target).sub(this.group.position).applyQuaternion(q.copy(this.group.quaternion).invert()); a.y -= 1.29; a.z -= 0.05; wantYaw = clamp(Math.atan2(a.x, a.z), -1.1, 1.1); wantPitch = clamp(Math.atan2(a.y, Math.max(0.3, Math.hypot(a.x, a.z))), -0.5, 0.42); }
    const drink = lift * (1 - this.hush.x), seeYaw = wantYaw * (1 - 0.75 * drink), seePitch = lerp(wantPitch, 0, drink);
    this.turnBody = ease(this.turnBody, clamp(seeYaw * 0.25, -0.2, 0.2), 2.4, dt); const rate = alarmed ? 9 : 4.5;
    this.yaw = ease(this.yaw, clamp(seeYaw - this.turnBody, -0.75, 0.75) * 0.9, rate, dt); this.pitch = ease(this.pitch, seePitch * 0.75 + drink * (0.1 + gulp * 0.03) + (act === 'ahh' ? 0.06 : 0) + (act === 'toast' ? 0.05 : 0), rate, dt);
    if (!still && (this.dart -= dt) < 0) { this.dart = 0.8 + this.chance() * 2.4; this.dartX = (this.chance() - 0.5) * 0.14; this.dartY = (this.chance() - 0.5) * 0.1; }
    this.gazeX = ease(this.gazeX, clamp((seeYaw - this.turnBody - this.yaw) / 0.3, -1, 1) + (alarmed ? 0 : this.dartX), 20, dt); this.gazeY = ease(this.gazeY, clamp((lerp(wantPitch, -0.35, drink) - this.pitch) / 0.22, -1, 1) + (alarmed ? 0 : this.dartY), 20, dt);

    const breath = Math.sin(t * 1.3), chuckle = act === 'grin' || act === 'toast' ? Math.sin(t * 15) * 0.006 : 0, nod = talking ? Math.sin(t * 4.7) * 0.022 + Math.sin(t * 7.1) * 0.012 : 0;
    chest.position.y = WAIST - HIP + breath * 0.0018 + chuckle * 0.4; chest.rotation.set(0.02 - drink * 0.05 - breath * 0.006 - (act === 'ahh' ? 0.02 : 0), this.turnBody, Math.sin(t * 0.33) * 0.01);
    neck.rotation.set(-this.pitch * 0.4, this.yaw * 0.4, 0.01); skull.rotation.set(-this.pitch * 0.6 + nod + chuckle, this.yaw * 0.6, 0.02 + cheer * 0.06 + Math.sin(t * 0.29) * 0.02);

    // Lids and brows: wide when caught, shut with pleasure after a mouthful.
    if (!alarmed && (this.blink -= dt) < -0.16) this.blink = 2 + this.chance() * 3.4;
    const wink = this.blink < 0 && !alarmed ? Math.sin((-this.blink / 0.16) * Math.PI) * 1.2 : 0, bliss = act === 'ahh' && this.left < 1.25 && this.left > 0.25 ? 1 : 0;
    this.shut = ease(this.shut, alarmed ? -0.62 : bliss || clamp(-this.gazeY * 0.2, -0.05, 0.35) + (act === 'toast' || act === 'grin' ? 0.16 : 0.03), alarmed ? 24 : 11, dt);
    this.brow = ease(this.brow, alarmed ? 1 : bliss ? 0.6 : talking ? 0.25 + Math.sin(t * 2.9) * 0.25 : cheer * 0.45, alarmed ? 20 : 8, dt); this.bones[BROW].position.y = 0.14 + this.brow * 0.0155;
    const lid = lerp(-0.26, 0.315, Math.min(1, Math.max(this.shut, wink)));
    for (let i = 0; i < 2; i++) { const ball = this.bones[EYE + i * 2], cover = this.bones[EYE + i * 2 + 1]; ball.rotation.set(-clamp(this.gazeY, -1, 1) * 0.2, clamp(this.gazeX, -1, 1) * 0.3, 0); cover.rotation.set(lid, 0, i ? 0.06 : -0.06); }
    let mouth: Mouth = 'smile';
    if (talking) { if ((this.nextMouth -= dt) < 0) { this.nextMouth = 0.09 + this.chance() * 0.09; const i = this.chance(); this.shape = i < 0.28 ? 'ah' : i < 0.55 ? 'eh' : i < 0.72 ? 'oh' : i < 0.86 ? 'mm' : 'grin'; } mouth = this.shape; }
    else if (alarmed) mouth = this.hush.x > 0.5 ? 'oh' : 'sip'; else if (lift > 0.75) mouth = 'sip'; else if (act === 'ahh') mouth = this.left > 1.2 ? 'mm' : bliss ? 'aah' : 'grin'; else if (act === 'toast' || act === 'grin') mouth = 'grin';
    this.lips.show(mouth);

    // The glass: over the desk, at his lips, or held up to the guest.
    m.compose(a.set(0, chest.position.y + HIP, BACK), q.setFromEuler(chest.rotation), UNIT); this.toChest.copy(m).invert(); this.unturn.copy(q).invert();
    for (let i = NECK; i <= SKULL; i++) m.multiply(m2.compose(this.bones[i].position, q.setFromEuler(this.bones[i].rotation), UNIT)); this.toHead.copy(m);
    const lean = 0.66, hold = this.hold; // how far the glass leans in to him at the lips, against his head
    b.set(0, Math.cos(lean), -Math.sin(lean)); c.set(0, Math.sin(lean), Math.cos(lean));
    this.sip.copy(LIPS).multiplyScalar(SIZE); this.sip.x += HEAD.x; this.sip.y += HEAD.y - JOINT; this.sip.z += HEAD.z - BACK - 0.03; this.sip.addScaledVector(c, GLASS.high).addScaledVector(b, -GLASS.rim).applyMatrix4(this.toHead);
    this.tilt.setFromRotationMatrix(this.toHead).multiply(q.setFromAxisAngle(a.set(1, 0, 0), -lean));
    this.rest.set(-0.14, 0.89 + breath * 0.002, 0.425); if (talking) { this.rest.y += 0.02 + Math.sin(t * 2.7) * 0.012; this.rest.x -= 0.02; }
    hold.copy(this.rest).lerp(this.sip, lift); hold.z += Math.sin(lift * Math.PI) * 0.06; q.identity().slerp(this.tilt, smooth(lift, 0.35, 1));
    const clink = act === 'toast' ? Math.sin(Math.min(1, Math.max(0, 1.75 - this.left) / 0.45) * Math.PI) * 0.03 : 0;
    hold.lerp(a.set(-0.25, 1.2 + clink, 0.36), cheer); q.slerp(q2.setFromAxisAngle(a.set(0.8, 0, -0.6), 0.14), cheer);
    if (cheer > 0.01 && lift > 0.01) hold.z += cheer * lift * 0.12;
    this.glassTurn.copy(q);
    const right = this.arms[1], left = this.arms[0];
    // The hand follows: fingers round the far side, thumb on the near one.
    held(-1, this.f.set(Math.sin(YAW), 0, Math.cos(YAW)), this.p.set(Math.cos(YAW), 0, -Math.sin(YAW)), this.goal);
    right.turn.copy(this.glassTurn).multiply(this.goal); right.at.copy(hold).sub(a.copy(GRIP).applyQuaternion(right.turn)); right.pole.set(-0.55, -0.75, -0.25);
    // Where up is, seen from the glass: that levels the dram.
    q.copy(right.turn).multiply(q2.setFromAxisAngle(a.set(1, 0, 0), Math.PI / 2)).invert(); a.set(0, 1, 0).applyQuaternion(q); const gx = a.x / a.y, gz = a.z / a.y; this.slope.set(gx, gz, Math.hypot(gx, gz) * (GLASS.high - 0.0026));
    const wave = talking ? 1 : 0; this.curl = ease(this.curl, wave, 5, dt);
    left.at.set(0.235 + this.curl * 0.03, 0.789 + this.curl * (0.075 + Math.sin(t * 3.1) * 0.025), 0.455 - this.curl * 0.02); held(1, this.f.set(-0.3 + this.curl * 0.2, -0.15 + this.curl * 0.35, 1), this.p.set(-0.75 * this.curl, -1 + this.curl * 0.7, -0.1), left.turn); left.pole.set(0.5, -0.6, -0.5);
    this.bones[FINGERS].quaternion.setFromAxisAngle(a.set(0, 0, 1), 0.16 - this.curl * 0.4 - (act === 'sip' ? Math.max(0, Math.sin(t * 5)) * 0.05 : 0));
    for (const arm of this.arms) this.reach(arm);
  }

  /** Bends shoulder, elbow and wrist to bring a hand where it should be. */
  private reach(arm: Arm): void {
    const way = a.copy(arm.at).applyMatrix4(this.toChest).sub(arm.upper.position), L = clamp(way.length(), 0.1, UP + LOW - 0.002); way.normalize();
    const cos = clamp((UP * UP + L * L - LOW * LOW) / (2 * UP * L), -1, 1);
    b.copy(arm.pole).addScaledVector(way, -arm.pole.dot(way)).normalize();
    const elbow = c.copy(way).multiplyScalar(UP * cos).addScaledVector(b, UP * Math.sqrt(1 - cos * cos)), along = d.copy(way).multiplyScalar(L).sub(elbow).normalize(), first = elbow.normalize(), bend = Math.acos(clamp(first.dot(along), -1, 1));
    b.addScaledVector(first, -b.dot(first)).normalize().negate(); first.negate(); a.crossVectors(first, b);
    arm.upper.quaternion.setFromRotationMatrix(m.makeBasis(a, first, b)); arm.fore.quaternion.setFromAxisAngle(a.set(1, 0, 0), -bend);
    q.copy(arm.upper.quaternion).multiply(arm.fore.quaternion).invert(); q2.copy(this.unturn).multiply(arm.turn); arm.hand.quaternion.copy(q).multiply(q2);
  }
}
