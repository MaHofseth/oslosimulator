/** What lies in the hand. Every one of them is held as `CARRY` in index.ts says, with -z ahead and y up. */
import * as THREE from 'three';
import { Shapes } from '../world/traffic/models';

const tone = (roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness });

export class Pistol {
  readonly group = new THREE.Group();
  readonly flash = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), new THREE.MeshBasicMaterial({ color: '#ffe08a', toneMapped: false }));
  constructor() {
    const gun = new Shapes(), part = (color: string, w: number, h: number, l: number, x: number, y: number, z: number, tilt = 0) => gun.add(new THREE.BoxGeometry(w, h, l).rotateX(tilt), color, [x, y, z]);
    part('#2b3034', 0.028, 0.032, 0.19, 0, 0.03, -0.05); // slide
    part('#16191b', 0.026, 0.018, 0.16, 0, 0.006, -0.045); // frame
    part('#0a0b0c', 0.012, 0.012, 0.012, 0, 0.032, -0.148); // muzzle
    part('#16191b', 0.006, 0.01, 0.008, 0, 0.051, -0.135); part('#16191b', 0.02, 0.009, 0.008, 0, 0.05, 0.035); // sights
    part('#1d2022', 0.026, 0.1, 0.042, 0, -0.042, 0.022, 0.22); // grip
    part('#16191b', 0.008, 0.006, 0.045, 0, -0.03, -0.025); part('#16191b', 0.008, 0.032, 0.006, 0, -0.016, -0.046); // guard
    this.flash.position.set(0, 0.032, -0.18); this.flash.visible = false;
    this.group.add(new THREE.Mesh(gun.build(), tone(0.5, 0.2)), this.flash);
  }
}

/** A bright plastic toy with a see-through tank on top. */
export class Soaker {
  readonly group = new THREE.Group();
  /** Where the water comes out. */
  readonly nozzle = new THREE.Object3D();
  private readonly water: THREE.Mesh;
  private readonly full: THREE.BufferAttribute;
  private readonly trigger: THREE.Mesh;
  private shown = 1;
  constructor() {
    const LIME = '#8fd62b', ORANGE = '#ff6a1f', BLUE = '#1f8fe0', toy = new Shapes();
    /** A rounded bar along the barrel, from z0 back to z1. */
    const bar = (color: string, r: number, z0: number, z1: number, y: number, flat = 1, round = 0.3) => {
      const l = z1 - z0, e = Math.min(r * round, l * 0.45);
      toy.add(new THREE.LatheGeometry([[0, 0], [r - e, 0], [r - e * 0.3, e * 0.3], [r, e], [r, l - e], [r - e * 0.3, l - e * 0.3], [r - e, l], [0, l]].map(([x, h]) => new THREE.Vector2(x, h)), 18).rotateX(Math.PI / 2).scale(flat, 1, 1), color, [0, y, z0], true);
    };
    const box = (color: string, w: number, h: number, l: number, x: number, y: number, z: number, tilt = 0) => toy.add(new THREE.BoxGeometry(w, h, l).rotateX(tilt), color, [x, y, z]);
    bar(LIME, 0.024, -0.125, 0.052, 0.018, 0.82); // body
    bar(ORANGE, 0.017, -0.172, -0.118, 0.018); bar(BLUE, 0.0205, -0.185, -0.166, 0.018, 1, 0.45); bar('#10324a', 0.006, -0.188, -0.18, 0.018); // barrel, collar and hole
    for (const z of [-0.1, -0.088, -0.076]) bar(ORANGE, 0.0255, z, z + 0.006, 0.018, 0.82, 0.2); // ribs
    bar(ORANGE, 0.0215, 0.046, 0.06, 0.018, 0.82, 0.5); // end cap
    toy.add(new THREE.CapsuleGeometry(0.017, 0.07, 4, 10).scale(0.82, 1, 1.2).rotateX(0.22), ORANGE, [0, -0.042, 0.022], true); // grip
    box(ORANGE, 0.011, 0.006, 0.052, 0, -0.034, -0.026); box(ORANGE, 0.011, 0.034, 0.006, 0, -0.018, -0.051); // guard
    toy.add(new THREE.CylinderGeometry(0.011, 0.013, 0.02, 14), BLUE, [0, 0.046, -0.02], true); // neck of the tank
    toy.add(new THREE.CylinderGeometry(0.0115, 0.0115, 0.012, 14).rotateX(Math.PI / 2), BLUE, [0, 0.077, 0.04], true); // stopper
    this.trigger = new THREE.Mesh(new Shapes().add(new THREE.BoxGeometry(0.009, 0.026, 0.009).rotateX(-0.2), '#f2d21f').build(), tone(0.4));
    this.trigger.position.set(0, -0.016, -0.026);
    const tank = (r: number) => new THREE.CapsuleGeometry(r, 0.062, 6, 18).rotateX(Math.PI / 2).translate(0, 0.077, -0.02), inside = tank(0.0235);
    const glass = new THREE.Mesh(tank(0.0255), new THREE.MeshStandardMaterial({ color: '#bfe8ff', transparent: true, opacity: 0.3, roughness: 0.1, depthWrite: false }));
    this.water = new THREE.Mesh(inside, new THREE.MeshStandardMaterial({ color: '#39b3f2', roughness: 0.2, transparent: true, opacity: 0.85 }));
    this.full = inside.attributes.position.clone() as THREE.BufferAttribute;
    this.water.renderOrder = 1; glass.renderOrder = 2;
    this.nozzle.position.set(0, 0.018, -0.2);
    this.group.add(new THREE.Mesh(toy.build(), tone(0.32)), this.trigger, this.water, glass, this.nozzle);
  }
  update(left: number, pulled: boolean): void {
    this.trigger.position.z = pulled ? -0.02 : -0.026;
    if (Math.abs(left - this.shown) < 0.005) return;
    // Everything above the surface is pressed down onto it.
    this.shown = left; this.water.visible = left > 0.01;
    const p = this.water.geometry.attributes.position as THREE.BufferAttribute, top = 0.077 + (left * 2 - 1) * 0.0235;
    for (let i = 0; i < p.count; i++) p.setY(i, Math.min(top, this.full.getY(i)));
    p.needsUpdate = true;
  }
}

const LONG = 0.084, FILTER = 0.026; // a cigarette and its filter, in metres
/** Along y: the filter at the bottom with its end at 0, the tip that glows at the top. */
export class Cigarette {
  readonly group = new THREE.Group();
  readonly tip = new THREE.Object3D();
  private readonly paper: THREE.Mesh;
  private readonly ember: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly ash: THREE.Mesh;
  constructor() {
    const r = 0.004, butt = new Shapes().add(new THREE.CylinderGeometry(r, r, FILTER, 14, 1), '#d08f4c', [0, FILTER / 2, 0], true).add(new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.0012, 14, 1), '#b8923f', [0, FILTER - 0.001, 0], true).add(new THREE.CylinderGeometry(r * 0.86, r * 0.86, 0.0004, 14, 1), '#efe4cf', [0, -0.0001, 0]);
    this.paper = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.985, r * 0.985, 1, 14, 1, true).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: '#f4f2ec', roughness: 0.9 }));
    this.paper.position.y = FILTER;
    this.ember = new THREE.Mesh(new THREE.SphereGeometry(r * 0.98, 12, 8).scale(1, 0.75, 1), new THREE.MeshBasicMaterial({ color: '#ff5a1a', toneMapped: false }));
    this.ash = new THREE.Mesh(new THREE.ConeGeometry(r * 0.96, 0.006, 10, 1).translate(0, 0.0045, 0), new THREE.MeshStandardMaterial({ color: '#8f8c88', roughness: 1, flatShading: true }));
    this.group.add(new THREE.Mesh(butt.build(), tone(0.85)), this.paper, this.ember, this.ash, this.tip);
  }
  /** `draw`: how hard somebody pulls at it, 0 to 1. */
  update(left: number, draw: number, time: number): void {
    const l = (LONG - FILTER) * (0.06 + 0.94 * left), heat = 0.42 + 0.12 * Math.sin(time * 2.3) + draw * 0.7;
    this.paper.scale.y = l;
    this.ember.position.y = this.ash.position.y = FILTER + l; this.tip.position.y = FILTER + l + 0.008;
    this.ember.material.color.setRGB(1.1 * heat + 0.12, 0.26 * heat * heat + 0.02, 0.03);
    this.ember.scale.setScalar(1.02 + draw * 0.12);
  }
}

const RIM = 0.148, BASE = 0.012, R0 = 0.0315, R1 = 0.041, SIDES = 32; // of a half-litre glass, in metres
const wall = (y: number) => R0 + ((R1 - R0) * y) / RIM;
/** A half-litre glass, with its foot at 0. */
export class Glass {
  readonly group = new THREE.Group();
  private readonly beer: THREE.Mesh;
  private readonly foam: THREE.Mesh;
  private left = -1; private tilt = 0;
  constructor() {
    const shape = [[0, 0], [R0 - 0.002, 0], [R0, 0.002], [wall(RIM * 0.5), RIM * 0.5], [R1, RIM - 0.001], [R1 - 0.0008, RIM], [R1 - 0.0022, RIM - 0.001], [wall(BASE) - 0.0022, BASE], [0, BASE]].map(([x, y]) => new THREE.Vector2(x, y));
    const body = new THREE.Mesh(new THREE.LatheGeometry(shape, SIDES), new THREE.MeshStandardMaterial({ color: '#e9f4f6', transparent: true, opacity: 0.17, roughness: 0.08, depthWrite: false, side: THREE.DoubleSide }));
    // The edge and the thick foot catch the light.
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R1 - 0.001, 0.0011, 6, SIDES).rotateX(Math.PI / 2).translate(0, RIM, 0), new THREE.MeshStandardMaterial({ color: '#f4fbfc', transparent: true, opacity: 0.5, roughness: 0.15 }));
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(wall(BASE) - 0.001, R0 - 0.001, BASE - 0.002, SIDES).translate(0, BASE / 2, 0), new THREE.MeshStandardMaterial({ color: '#dfeceb', transparent: true, opacity: 0.38, roughness: 0.1 }));
    const light = new THREE.Mesh(new THREE.CylinderGeometry(wall(RIM * 0.92) + 0.0003, wall(0.02) + 0.0003, RIM * 0.92 - 0.02, 5, 1, true, 0.05, 0.28).translate(0, (RIM * 0.92 + 0.02) / 2, 0), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.2, depthWrite: false })); // a window's light down one side
    // The line that says a half litre is this much, and nothing else: no brand.
    const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = 128; c.height = 64;
    g.strokeStyle = g.fillStyle = '#ffffff'; g.lineWidth = 5; g.beginPath(); g.moveTo(8, 10); g.lineTo(120, 10); g.stroke(); g.font = '700 34px "Avenir Next", Arial, sans-serif'; g.textAlign = 'center'; g.fillText('0,5 l', 64, 50);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const mark = new THREE.Mesh(new THREE.CylinderGeometry(wall(0.124) + 0.0004, wall(0.106) + 0.0004, 0.018, 8, 1, true, -1.05, 0.95).translate(0, 0.115, 0), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.75, depthWrite: false }));
    this.beer = new THREE.Mesh(column(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, emissive: '#7a3d00', emissiveIntensity: 0.35, transparent: true, opacity: 0.93 }));
    this.foam = new THREE.Mesh(column(), new THREE.MeshStandardMaterial({ color: '#fff6e2', roughness: 0.95, emissive: '#6b6253', emissiveIntensity: 0.3 }));
    [this.foam, this.beer, foot, body, rim, light, mark].forEach((m, i) => { m.renderOrder = i; this.group.add(m); });
    const low = new THREE.Color('#e08a12'), high = new THREE.Color('#f6b62e'), n = this.beer.geometry.attributes.position.count, colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) (i < RING || i > RING * 3 ? low : high).toArray(colors, i * 3);
    this.beer.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  /** How far it has to lean for the beer to reach the edge. */
  static lean(left: number): number { return Math.min(1.35, Math.atan2(RIM - level(left), R1)); }
  /** `tilt`: how far the glass leans back towards whoever drinks, in radians; the beer stays level. */
  update(left: number, tilt: number): void {
    if (Math.abs(left - this.left) < 0.002 && Math.abs(tilt - this.tilt) < 0.01) return;
    this.left = left; this.tilt = tilt;
    const top = level(left), froth = left > 0 ? 0.004 + 0.011 * left : 0.0022;
    this.beer.visible = left > 0.004;
    fill(this.beer.geometry, () => BASE + 0.0005, (z) => surface(top, z, tilt), 0.0026);
    fill(this.foam.geometry, (z) => (left > 0 ? surface(top, z, tilt) - 0.0005 : BASE + 0.0005), (z) => (left > 0 ? surface(top + froth, z, tilt) : BASE + 0.0005 + froth), 0.0024);
  }
}
const level = (left: number) => BASE + 0.001 + left * (RIM - 0.028 - BASE);
const surface = (y: number, z: number, tilt: number) => Math.max(BASE + 0.001, Math.min(RIM - 0.002, y + z * Math.tan(tilt)));
const RING = SIDES + 1;
/** A column whose ends are set by `fill`: the side first, bottom and top ring, then a fan for the top and one for the bottom. */
function column(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), index: number[] = [], top = RING * 2, low = top + RING + 1;
  for (let i = 0; i < SIDES; i++) index.push(i, i + 1, RING + i, i + 1, RING + i + 1, RING + i, top + RING, top + i, top + i + 1, low + RING, low + i + 1, low + i);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((low + RING + 1) * 3), 3)); g.setIndex(index);
  return g;
}
function fill(g: THREE.BufferGeometry, bottom: (z: number) => number, top: (z: number) => number, gap: number): void {
  const p = g.attributes.position as THREE.BufferAttribute, up = RING * 2, low = up + RING + 1;
  for (let i = 0; i < RING; i++) {
    const a = (i / SIDES) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), y0 = bottom(z * R0), y1 = Math.max(y0 + 0.0002, top(z * wall(RIM * 0.6))), r0 = wall(y0) - gap, r1 = wall(y1) - gap;
    p.setXYZ(i, x * r0, y0, z * r0); p.setXYZ(low + i, x * r0, y0, z * r0);
    p.setXYZ(RING + i, x * r1, y1, z * r1); p.setXYZ(up + i, x * r1, y1, z * r1);
  }
  p.setXYZ(up + RING, 0, top(0), 0); p.setXYZ(low + RING, 0, bottom(0), 0);
  p.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
}
