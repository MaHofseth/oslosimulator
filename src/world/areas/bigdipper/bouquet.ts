/** A bouquet of roses, tulips and daisies in paper, and the zinc bucket it waits in outside the door. Light and shade are in the vertex colours. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUCKET } from './place';

const v = new THREE.Vector3(), c = new THREE.Color();
const random = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** One colour all over, darker where `shade` says so. */
function dye(g: THREE.BufferGeometry, css: string, shade: (p: THREE.Vector3) => number = () => 1): THREE.BufferGeometry {
  const flat = g.index ? g.toNonIndexed() : g, p = flat.getAttribute('position'), out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) c.set(css).multiplyScalar(shade(v.fromBufferAttribute(p, i))).toArray(out, i * 3);
  flat.deleteAttribute('uv');
  return flat.setAttribute('color', new THREE.BufferAttribute(out, 3));
}
/** A petal standing on its foot, hollow like a spoon, leaning out by `lean` and curling at the tip. */
function petal(w: number, l: number, lean: number, curl: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, 4, 4), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 2, t = p.getY(i) + 0.5, wide = Math.sin(Math.min(1, t * 1.25 + 0.16) * Math.PI * 0.62) * (1 - 0.35 * t ** 6), a = lean + curl * t * t;
    p.setXYZ(i, x * wide * w / 2, Math.cos(a) * t * l, Math.sin(a) * t * l - x * x * w * 0.16);
  }
  g.computeVertexNormals();
  return g;
}
/** A petal that is part of a cup: `half` is how far it reaches round to either side, `out` how far its rim rolls outwards, `point` how pointed it is. */
function cupped(round: (t: number) => number, tall: number, way: number, half: number, out: number, point: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(2, 1, 6, 6), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i), t = p.getY(i) + 0.5, roll = THREE.MathUtils.smoothstep(t, 0.55, 1), a = way + s * half * (1 - point * t ** 4), r = round(t) + out * roll * roll + 0.0011 * s;
    p.setXYZ(i, Math.sin(a) * r, tall * t * (1 - 0.16 * s * s * t) - out * 0.45 * roll ** 3, Math.cos(a) * r);
  }
  g.computeVertexNormals();
  return g;
}
/** Tight in the middle, each ring of petals wider and more open than the last. */
function rose(css: string, r: () => number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], turn = r() * 6;
  for (const [k, [n, wide, tall, half, out]] of ([[2, 0.0062, 0.034, 2, 0], [3, 0.0115, 0.0345, 1.45, 0.0012], [4, 0.0172, 0.033, 1.1, 0.0035], [5, 0.0235, 0.0305, 0.92, 0.0075], [6, 0.0295, 0.026, 0.8, 0.012]] as const).entries()) for (let i = 0; i < n; i++)
    parts.push(dye(cupped((t) => wide * (0.3 + 0.7 * Math.sin(Math.min(1, t * 1.35) * Math.PI / 2)), tall, turn + k * 1.9 + (i / n) * Math.PI * 2, half, out, 0.22), css, (p) => { const t = Math.max(0, p.y / tall); return (0.4 + 0.66 * t * t) * (0.86 + k * 0.045); }));
  return mergeGeometries(parts);
}
/** An egg, closed at the top but for the tips of its petals. */
function tulip(css: string): THREE.BufferGeometry {
  return mergeGeometries([0, 1].flatMap((ring) => [0, 1, 2].map((i) => dye(cupped((t) => (0.0185 + ring * 0.0016) * Math.sin(0.3 + Math.min(1, t * 1.12) * 2.05) ** 0.8, 0.047 - ring * 0.002, (i / 3) * Math.PI * 2 + ring * 1.05, 1.08, 0.001 + ring * 0.002, 0.8), css, (p) => 0.68 + 0.36 * Math.min(1, p.y / 0.04) - 0.07 * Math.abs(Math.sin(Math.atan2(p.x, p.z) * 9))))));
}
function daisy(): THREE.BufferGeometry {
  return mergeGeometries([...Array.from({ length: 15 }, (_, i) => dye(petal(0.0095, 0.024, 1.2 + (i % 2) * 0.12, 0.22).translate(0, 0, 0.006).rotateY((i / 15) * Math.PI * 2), '#fffdf6', (p) => 0.74 + 0.26 * Math.min(1, Math.hypot(p.x, p.z) / 0.016))),
    dye(new THREE.SphereGeometry(0.0085, 10, 6).scale(1, 0.6, 1).translate(0, 0.0035, 0), '#f5b81c', (p) => 0.7 + p.y * 36)]);
}
/** A sprig of eucalyptus: round leaves in pairs up a thin stem. */
function sprig(long: number, r: () => number): THREE.BufferGeometry {
  const parts = [dye(new THREE.CylinderGeometry(0.0011, 0.0016, long, 4).translate(0, long / 2, 0), '#7d8a62')], n = Math.round(long / 0.019);
  for (let i = 2; i < n; i++) for (const s of [0, Math.PI]) { const k = 1 - 0.45 * (i / n) ** 2; parts.push(dye(petal(0.021 * k, 0.021 * k, 0.75 + r() * 0.5, 0.35).translate(0, 0, 0.0015).rotateY(i * 1.25 + s + r() * 0.4).translate(0, (i / n) * long, 0), ['#8fae98', '#7d9f86', '#a3bba4'][i % 3], (p) => 0.7 + 0.35 * Math.min(1, Math.hypot(p.x, p.z) / 0.018))); }
  return mergeGeometries(parts);
}
/** Tiny white blossoms on threads. */
function mist(r: () => number): THREE.BufferGeometry {
  return mergeGeometries(Array.from({ length: 9 }, () => { const a = r() * 6.28, o = 0.004 + r() * 0.019; return dye(new THREE.IcosahedronGeometry(0.0025 + r() * 0.0012, 0).translate(Math.sin(a) * o, 0.012 + r() * 0.02 - o * 0.3, Math.cos(a) * o), '#fffaf2', (p) => 0.86 + p.y * 4); }));
}

/** Upright, held where its origin is, with the flowers some 0.3 m above. */
export function bouquet(): THREE.BufferGeometry {
  const r = random(11), parts: THREE.BufferGeometry[] = [], rosy = ['#ef7fa3', '#c81f45', '#f9c3cf', '#e2476f'], cup = ['#f9a65a', '#fff1d6', '#e86f9a', '#f7d257'];
  /** On the dome: `out` from the middle, `way` round it, leaning outwards the more the further out. */
  const put = (g: THREE.BufferGeometry, out: number, way: number, lift = 0, size = 1) => {
    const q = new THREE.Quaternion().setFromAxisAngle(v.set(Math.cos(way), 0, -Math.sin(way)), out * 7.5);
    parts.push(g.scale(size, size, size).translate(0, lift, 0).applyQuaternion(q).translate(Math.sin(way) * out, 0.262 - out * out * 5, Math.cos(way) * out));
  };
  put(rose(rosy[1], r), 0.001, 0, 0.006, 1.12);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.2; if (i % 2) put(tulip(cup[i >> 1]), 0.05, a, 0.004, 1.1); else put(rose(rosy[[0, 2, 3][i / 2]], r), 0.052, a, 0, 1.05); }
  for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2 + 0.1; if (i % 3 === 0) put(rose(rosy[(i / 3 + 2) % 4], r), 0.094, a, 0, 0.95); else if (i % 3 === 1) put(daisy(), 0.093, a, 0.024, 1.15); else put(tulip(cup[(i + 1) % 4]), 0.092, a, 0, 1); }
  for (let i = 0; i < 6; i++) put(daisy(), 0.073, (i + 0.5) / 6 * Math.PI * 2 + 0.2, 0.033, 0.95);
  for (let i = 0; i < 9; i++) put(mist(r), 0.03 + (i % 3) * 0.033, i * 2.4, 0.02, 1.1);
  for (let i = 0; i < 9; i++) put(sprig(0.1 + r() * 0.03, r), 0.06 + (i % 2) * 0.042, (i / 9) * Math.PI * 2 + 0.3, -0.045);
  for (let i = 0; i < 18; i++) put(dye(petal(0.026, 0.058, 0.5, 0.5), ['#4f7d43', '#6d9a58', '#3f6b3c'][i % 3], (p) => 0.55 + 0.45 * Math.min(1, p.y / 0.05)), 0.03 + r() * 0.072, r() * 6.28, -0.034);
  // Stems below the hand, and two sheets of paper around it all, with a ribbon.
  for (let i = 0; i < 9; i++) { const a = i * 2.4, k = 0.004 + (i / 9) * 0.011; parts.push(dye(new THREE.CylinderGeometry(0.0032, 0.0032, 0.17, 5).rotateX(0.07 * Math.cos(a)).rotateZ(-0.07 * Math.sin(a)).translate(Math.sin(a) * k, -0.085 - (i % 3) * 0.006, Math.cos(a) * k), '#5f8a4a', (p) => 0.75 + p.y * 1.5)); }
  for (const [css, size, turn, top] of [['#f2cdd0', 1, 0.5, 0.178], ['#dfc7a2', 0.92, 0.5, 0.197]] as const) {
    const g = new THREE.CylinderGeometry(0.118 * size, 0.019, top + 0.045, 44, 6, true, turn), p = g.getAttribute('position');
    g.translate(0, (top - 0.045) / 2, 0);
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), k = Math.max(0, p.getY(i) / top), f = 1 + Math.sin(a * 9) * 0.04 * k + 0.3 * k * (1 - k); p.setXYZ(i, p.getX(i) * f, p.getY(i) + Math.sin(a * 5 + size * 30) * 0.013 * k * k, p.getZ(i) * f); }
    parts.push(dye(g, css, (q) => 0.78 + 0.2 * Math.min(1, Math.max(0, q.y / top)) + 0.11 * Math.sin(Math.atan2(q.x, q.z) * 9) * Math.min(1, Math.max(0, q.y / 0.1))));
  }
  parts.push(dye(new THREE.CylinderGeometry(0.0262, 0.0245, 0.022, 18, 1, true).translate(0, 0.004, 0), '#c9274f'));
  for (const s of [1, -1]) {
    parts.push(dye(new THREE.TorusGeometry(0.015, 0.004, 5, 12).scale(1.25, 0.8, 1.6).rotateZ(s * 0.5).translate(s * 0.02, 0.009, 0.029), '#d9365e'));
    parts.push(dye(petal(0.012, 0.075, 0.12, 0.2).rotateX(Math.PI).rotateZ(s * 0.3).translate(s * 0.004, 0.004, 0.027), '#c9274f'));
  }
  const all = mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; }));
  // Indoors nothing lights it, so a little light from above and in front is in its colours.
  const at = all.getAttribute('position'), n = all.getAttribute('normal'), col = all.getAttribute('color'), w = new THREE.Vector3(), light = new THREE.Vector3(0.25, 0.8, 0.5).normalize();
  for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i); w.fromBufferAttribute(n, i); if (w.dot(v.setY(v.y - 0.1)) < 0) w.negate(); const k = 0.84 + 0.24 * Math.max(0, w.dot(light)); col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k); }
  return all;
}
/** In the shop and in the hand nothing lights it but itself, like the records. */
export const indoors = (): THREE.Material => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });

/** Height of the crate the bucket stands on. */
const BOX = 0.22;
/** An upturned crate of rough boards, sunk a little, as the street is not level. */
function crate(): THREE.BufferGeometry {
  const r = random(8), parts: THREE.BufferGeometry[] = [], board = (w: number, h: number, d: number, x: number, y: number, z: number) => { const k = 0.86 + r() * 0.2; parts.push(dye(new THREE.BoxGeometry(w, h, d).translate(x, y, z), '#b98d5a', (p) => k * (0.62 + 0.4 * Math.min(1, (p.y + BOX) / BOX)))); };
  for (let i = 0; i < 4; i++) board(0.4, 0.014, 0.077, 0, -0.007, (i - 1.5) * 0.082);
  for (const s of [-1, 1]) for (const [y, h] of [[-0.052, 0.062], [-0.125, 0.062], [-0.225, 0.11]]) { board(0.4, h, 0.013, 0, y, s * 0.156); board(0.013, h, 0.3, s * 0.1935, y, 0); }
  for (const x of [-0.178, 0.178]) for (const z of [-0.14, 0.14]) board(0.03, 0.26, 0.026, x, -0.145, z);
  return mergeGeometries(parts);
}
/** The bucket by the door, with the bouquet while nobody has taken it. */
export class Bucket {
  readonly group = new THREE.Group();
  readonly flowers: THREE.Mesh;
  /** Around it, to point at. Never drawn. */
  readonly hit = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.85, 8).translate(0, 0.2, 0), new THREE.MeshBasicMaterial({ visible: false }));

  constructor(geometry: THREE.BufferGeometry) {
    this.group.position.set(BUCKET.u, BUCKET.y + BOX, -BUCKET.v);
    const zinc = (g: THREE.BufferGeometry, k = 1) => dye(g, '#a9b2b6', (p) => k * (0.86 + 0.14 * Math.sin(Math.atan2(p.x, p.z) * 3 + 1)));
    const r = random(5), green = Array.from({ length: 8 }, (_, i) => sprig(0.15 + r() * 0.07, r).scale(1.25, 1.25, 1.25).rotateX(0.3 + r() * 0.3).translate(0, 0.17, 0.035).rotateY(i * 2.4));
    const pail = mergeGeometries([zinc(new THREE.CylinderGeometry(0.135, 0.1, 0.27, 24, 1, true).translate(0, 0.135, 0)), zinc(new THREE.CylinderGeometry(0.128, 0.096, 0.262, 24, 1, true).scale(-1, 1, 1).translate(0, 0.135, 0), 0.6), dye(new THREE.CircleGeometry(0.12, 20).rotateX(-Math.PI / 2).translate(0, 0.2, 0), '#33444a'),
      zinc(new THREE.TorusGeometry(0.135, 0.006, 6, 26).rotateX(Math.PI / 2).translate(0, 0.27, 0), 1.1), zinc(new THREE.TorusGeometry(0.121, 0.004, 5, 26).rotateX(Math.PI / 2).translate(0, 0.16, 0), 1.1), zinc(new THREE.TorusGeometry(0.136, 0.004, 5, 20, Math.PI).rotateX(1.25).translate(0, 0.262, 0)), crate(), ...green]
      .map((g) => { g.deleteAttribute('uv'); return g; }));
    const stuff = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
    this.flowers = new THREE.Mesh(geometry, stuff);
    this.flowers.position.set(0.01, 0.235, 0.015); this.flowers.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, -0.5).normalize(), 0.2);
    const tub = new THREE.Mesh(pail, stuff), tag = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.085), new THREE.MeshStandardMaterial({ map: card(), roughness: 0.9 }));
    tag.position.set(0, 0.125, 0.125); tag.rotation.x = -0.12;
    for (const m of [tub, this.flowers]) m.castShadow = m.receiveShadow = true;
    this.group.add(tub, this.flowers, tag, this.hit);
  }
}
/** "Take a bouquet, give it to someone." */
function card(): THREE.CanvasTexture {
  const e = document.createElement('canvas'), g = e.getContext('2d')!; e.width = 300; e.height = 170;
  g.fillStyle = '#23302b'; g.fillRect(0, 0, 300, 170); g.strokeStyle = '#c9a46a'; g.lineWidth = 10; g.strokeRect(5, 5, 290, 160);
  g.fillStyle = '#f7f1e2'; g.textAlign = 'center'; g.font = 'italic 600 42px Georgia, serif'; g.fillText('Ta en bukett', 150, 78); g.font = 'italic 30px Georgia, serif'; g.fillText('og gi den til noen', 150, 126);
  const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
/** A small glass vase for the counter, whose foot is in its origin. */
export const vase = (): THREE.Mesh => new THREE.Mesh(dye(new THREE.LatheGeometry([[0, 0], [0.036, 0], [0.042, 0.03], [0.034, 0.1], [0.03, 0.13], [0.037, 0.15]].map(([x, y]) => new THREE.Vector2(x, y)), 20), '#9fd0c6', (p) => 0.6 + p.y * 2.5 + 0.2 * Math.sin(Math.atan2(p.x, p.z) * 2)), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.72, side: THREE.DoubleSide }));
