/** Lamps on the outside that go on and off: headlights, indicators and brake lights. Only for the tram being driven. */
import * as THREE from 'three';
import { Mesher, at } from './mesh';
import { HALF, K, SECTIONS, TOTAL, skin, skinNormal } from './sl18';

/** Frame on the nose at a headlight, with x to the right for somebody looking at it. */
export function nose(s: number, out: number): THREE.Matrix4 {
  const p = skin(s, 0.9), n = skinNormal(s, 0.9), right = new THREE.Vector3(0, 1, 0).cross(n).normalize();
  return new THREE.Matrix4().makeBasis(right, n.clone().cross(right), n).setPosition(p.x + n.x * out, p.y + n.y * out, (p.z + n.z * out) * K);
}
const BACK = at(0, 0, TOTAL * K, 0, Math.PI);

/** Adds shapes to the section they ride on, in metres back from the nose of a straight tram. */
class Riding {
  readonly mesh = new Mesher();
  private readonly bones: number[] = [];
  on(section: number, add: (m: Mesher) => void): this { add(this.mesh); while (this.bones.length < this.mesh.vertices) this.bones.push(section); return this; }
  build(skeleton: THREE.Skeleton): THREE.SkinnedMesh {
    const g = this.mesh.build(), n = this.bones.length;
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.bones.flatMap((b) => [b, 0, 0, 0]), 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
    const o = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    o.bind(skeleton, new THREE.Matrix4()); o.frustumCulled = false; o.visible = false;
    return o;
  }
}

/** Shapes by the section they ride on, in metres back from the nose. Indicators: left, right. */
type Shapes = readonly (readonly [section: number, add: (m: Mesher) => void])[];
export interface Lamps { low: Shapes; high: Shapes; brake: Shapes; turn: readonly [Shapes, Shapes] }

const disc = (r: number, hex: string) => (m: Mesher) => { for (const s of [-0.8, 0.8]) m.add(new THREE.CircleGeometry(r, 22), hex, nose(s, 0.03)); };
/** The outer half of the ring, seen from in front: to the left on the tram's right side. */
const half = (s: number) => new THREE.RingGeometry(0.153, 0.178, 18, 1, s > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI);
const turning = (side: number): Shapes => [
  [0, (m) => { m.add(half(side), '#ffa21f', nose(side * 0.8, 0.03)); const v = skin(side * 2.2, 0.93, 0.012); m.box(0.02, 0.06, 0.13, '#ffa21f', v.x, v.y, v.z * K, 0, side * 0.1); }],
  [4, (m) => { m.add(half(-side), '#ffa21f', BACK.clone().multiply(nose(-side * 0.8, 0.03))); const v = skin(-side * 2.2, 0.93, 0.012); m.add(new THREE.BoxGeometry(0.02, 0.06, 0.13), '#ffa21f', BACK.clone().multiply(at(v.x, v.y, v.z * K, 0, -side * 0.1))); }],
  ...[1, 3].map((i) => [i, (m: Mesher) => void m.box(0.02, 0.06, 0.13, '#ffa21f', side * (HALF + 0.004), 0.93, SECTIONS[i].centre * K)] as const),
];
export const SL18_LAMPS: Lamps = {
  low: [[0, disc(0.082, '#fff6dd')]], high: [[0, disc(0.114, '#ffffff')]], turn: [turning(-1), turning(1)],
  brake: [[4, (m) => {
    for (const s of [-0.8, 0.8]) m.add(half(s), '#ff2a18', BACK.clone().multiply(nose(s, 0.03))).add(new THREE.CircleGeometry(0.1, 20), '#ff3a22', BACK.clone().multiply(nose(s, 0.031)));
    const v = skin(1e-6, 2.94, 0.02); m.add(new THREE.BoxGeometry(0.4, 0.045, 0.014), '#ff3a22', BACK.clone().multiply(at(v.x, v.y, v.z * K, 0.4)));
  }]],
};

export class Lights {
  readonly group = new THREE.Group();
  private readonly low: THREE.SkinnedMesh;
  private readonly high: THREE.SkinnedMesh;
  private readonly brake: THREE.SkinnedMesh;
  /** Left, right. */
  private readonly turn: THREE.SkinnedMesh[];

  constructor(skeleton: THREE.Skeleton, lamps: Lamps = SL18_LAMPS) {
    const make = (shapes: Shapes) => { const r = new Riding(); for (const [section, add] of shapes) r.on(section, add); return r.build(skeleton); };
    this.low = make(lamps.low); this.high = make(lamps.high); this.brake = make(lamps.brake); this.turn = lamps.turn.map(make);
    this.group.add(this.low, this.high, this.brake, ...this.turn);
  }

  /** `beam` 0 off, 1 low, 2 high. `turn` -1 left, 1 right, 2 both, 0 none, and already blinking. The front is out of sight from the cab. */
  set(beam: number, brake: boolean, turn: number, inside: boolean): void {
    this.low.visible = beam === 1 && !inside; this.high.visible = beam === 2 && !inside; this.brake.visible = brake && !inside;
    this.turn.forEach((o, i) => (o.visible = turn === 2 || turn === i * 2 - 1));
  }
}
