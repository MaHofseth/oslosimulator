import * as THREE from 'three';

type At = [x: number, y: number, z: number];
/** Collects flat-shaded, coloured shapes. Local -z is forward, and y = 0 is the road. */
export class Shapes {
  private readonly parts: THREE.BufferGeometry[] = [];
  /** `smooth` keeps the normals the shape came with; otherwise every triangle is flat. */
  add(geo: THREE.BufferGeometry, color: string, [x, y, z]: At = [0, 0, 0], smooth = false): this {
    const g = (geo.index ? geo.toNonIndexed() : geo).translate(x, y, z), n = g.getAttribute('position').count, c = new THREE.Color(color), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (!smooth) g.computeVertexNormals();
    this.parts.push(g);
    return this;
  }
  box(w: number, h: number, d: number, color: string, at: At): this { return this.add(new THREE.BoxGeometry(w, h, d), color, at); }
  /** A block that narrows upwards: half widths, then front and back, each at the bottom and the top. */
  taper(y0: number, y1: number, w0: number, w1: number, f0: number, f1: number, b0: number, b1: number, color: string): this {
    const g = new THREE.BoxGeometry(2, 2, 2), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const up = p.getY(i) > 0, front = p.getZ(i) < 0;
      p.setXYZ(i, Math.sign(p.getX(i)) * (up ? w1 : w0), up ? y1 : y0, front ? -(up ? f1 : f0) : up ? b1 : b0);
    }
    return this.add(g, color);
  }
  wheels(x: number, r: number, zs: number[], width = 0.2): this {
    for (const z of zs) for (const s of [-1, 1]) {
      this.add(new THREE.CylinderGeometry(r, r, width, 12).rotateZ(Math.PI / 2), '#14161a', [s * x, r, z]);
      this.add(new THREE.CylinderGeometry(r * 0.6, r * 0.6, width + 0.02, 8).rotateZ(Math.PI / 2), '#8f979c', [s * x, r, z]);
    }
    return this;
  }
  build(): THREE.BufferGeometry {
    const out = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color']) {
      const list = this.parts.map((g) => g.getAttribute(name).array as Float32Array), all = new Float32Array(list.reduce((n, a) => n + a.length, 0));
      let at = 0;
      for (const a of list) { all.set(a, at); at += a.length; }
      out.setAttribute(name, new THREE.BufferAttribute(all, 3));
    }
    return out;
  }
}

const GLASS = '#11181e', LAMP = '#fffbe8', TAIL = '#c3140c', DARK = '#1b1e21', PAINT = '#ffffff';
/** `paint` takes the colour of each car; `trim` looks the same on all. */
export const car = () => ({
  paint: new Shapes().taper(0.28, 0.78, 0.9, 0.88, 2.12, 2.05, 2.1, 2.06, PAINT).taper(0.78, 0.95, 0.88, 0.82, 2.05, 1.05, 2.06, 1.95, PAINT).taper(1.42, 1.48, 0.66, 0.6, 0.32, 0.2, 1.36, 1.2, PAINT).build(),
  trim: new Shapes().taper(0.94, 1.43, 0.8, 0.66, 1.1, 0.34, 1.92, 1.38, GLASS).wheels(0.82, 0.32, [-1.32, 1.3]).box(1.7, 0.14, 4.1, DARK, [0, 0.27, 0])
    .box(0.36, 0.12, 0.06, LAMP, [-0.64, 0.68, -2.07]).box(0.36, 0.12, 0.06, LAMP, [0.64, 0.68, -2.07]).box(0.32, 0.13, 0.06, TAIL, [-0.68, 0.76, 2.07]).box(0.32, 0.13, 0.06, TAIL, [0.68, 0.76, 2.07])
    .box(0.5, 0.11, 0.04, '#f4f4f0', [0, 0.45, -2.12]).box(0.5, 0.11, 0.04, '#f4f4f0', [0, 0.55, 2.11]).build(),
});
export const van = () => ({
  paint: new Shapes().taper(0.32, 1.05, 0.98, 0.97, 2.6, 2.45, 2.6, 2.6, PAINT).taper(1.05, 2.25, 0.97, 0.88, 1.35, 0.95, 2.6, 2.54, PAINT).build(),
  trim: new Shapes().taper(1.05, 1.85, 0.94, 0.86, 2.2, 1.35, 0, 0, GLASS).taper(1.85, 1.95, 0.86, 0.84, 1.35, 1.2, 0, 0, DARK).wheels(0.88, 0.35, [-1.65, 1.6]).box(1.8, 0.14, 5, DARK, [0, 0.3, 0])
    .box(0.3, 0.2, 0.06, LAMP, [-0.75, 0.8, -2.53]).box(0.3, 0.2, 0.06, LAMP, [0.75, 0.8, -2.53]).box(0.14, 0.4, 0.06, TAIL, [-0.88, 1.0, 2.6]).box(0.14, 0.4, 0.06, TAIL, [0.88, 1.0, 2.6])
    .box(0.5, 0.11, 0.04, '#f4f4f0', [0, 0.5, -2.6]).build(),
});
/** Somebody on a scooter, feet at y = 0: the coat takes a colour, the rest does not. */
export const rider = () => ({
  paint: new Shapes().taper(0.78, 1.36, 0.17, 0.22, 0.1, 0.16, 0.13, 0.08, PAINT)
    .add(new THREE.BoxGeometry(0.09, 0.09, 0.5).rotateX(-0.45), PAINT, [-0.24, 1.15, -0.3]).add(new THREE.BoxGeometry(0.09, 0.09, 0.5).rotateX(-0.45), PAINT, [0.24, 1.15, -0.3]).build(),
  trim: new Shapes().box(0.14, 0.8, 0.16, '#26303f', [-0.09, 0.4, -0.1]).box(0.14, 0.8, 0.16, '#26303f', [0.09, 0.4, 0.14]).box(0.13, 0.08, 0.27, '#f0f0ee', [-0.09, 0.04, -0.14]).box(0.13, 0.08, 0.27, '#f0f0ee', [0.09, 0.04, 0.1])
    .add(new THREE.IcosahedronGeometry(0.125, 1), '#d9a783', [0, 1.52, -0.06]).add(new THREE.SphereGeometry(0.155, 10, 5, 0, 7, 0, 1.5), '#22262b', [0, 1.54, -0.05])
    .box(0.26, 0.36, 0.14, '#3a3f45', [0, 1.1, 0.2]).build(),
});
/** Hangs over somebody whose feet are at y = 0. Seen from below too, so it is closed. */
export const parachute = () => {
  const s = new Shapes().add(new THREE.SphereGeometry(1.5, 10, 4, 0, Math.PI * 2, 0, 1.25).scale(1, 0.6, 1), PAINT, [0, 3.2, 0]).add(new THREE.CircleGeometry(1.42, 10).rotateX(Math.PI / 2), '#d8d8d8', [0, 3.49, 0]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, from = new THREE.Vector3(0, 1.35, 0), to = new THREE.Vector3(Math.cos(a) * 1.38, 3.5, Math.sin(a) * 1.38), d = to.clone().sub(from);
    s.add(new THREE.CylinderGeometry(0.012, 0.012, d.length(), 3).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())), DARK, from.add(to).multiplyScalar(0.5).toArray());
  }
  return s.build();
};
export const scooter = () => new Shapes().box(0.17, 0.06, 0.62, DARK, [0, 0.17, 0.02]).box(0.18, 0.03, 0.5, PAINT, [0, 0.125, 0.02])
  .add(new THREE.CylinderGeometry(0.03, 0.035, 1.0, 8).rotateX(0.2), PAINT, [0, 0.66, -0.36]).box(0.5, 0.035, 0.035, DARK, [0, 1.15, -0.26]).box(0.09, 0.1, 0.06, PAINT, [0, 1.1, -0.28])
  .add(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 12).rotateZ(Math.PI / 2), '#14161a', [0, 0.12, -0.5]).add(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 12).rotateZ(Math.PI / 2), '#14161a', [0, 0.12, 0.45])
  .box(0.1, 0.03, 0.26, PAINT, [0, 0.27, 0.43]).box(0.05, 0.05, 0.02, LAMP, [0, 0.98, -0.34]).box(0.06, 0.04, 0.02, TAIL, [0, 0.25, 0.57]).build();
