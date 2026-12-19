import * as THREE from 'three';
import type { Weather } from '../../sim/tram';
import { random, type Slot } from './layout';

/**
 * One low-poly person with every garment in it. Each copy switches garments off and picks its colours,
 * so a whole crowd is a single draw call and still no two people look the same.
 */
const enum Part { skin, coat, legs, hair, dark, extra, sleeve }
enum Wear { always, beanie, short, long, longcoat, hang, phone, backpack, umbrella, scarf, bag }

const M = new THREE.Matrix4(), Q = new THREE.Quaternion();

function person(): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], part: number[] = [], idx: number[] = [];
  const add = (g: THREE.BufferGeometry, p: Part, wear: Wear, limb = 0) => {
    const start = pos.length / 3;
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) part.push(p, wear, limb);
    idx.push(...Array.from(g.index!.array, (i) => i + start));
  };
  const tube = (top: number, low: number, h: number, sides = 6) => new THREE.CylinderGeometry(top, low, h, sides, 1);
  const ball = (r: number, w = 8, h = 6, ...rest: number[]) => new THREE.SphereGeometry(r, w, h, ...rest);
  for (const [side, limb] of [[-1, 1], [1, 2]]) {
    add(tube(0.085, 0.06, 0.82).translate(0.085 * side, 0.47, 0), Part.legs, Wear.always, limb);
    add(new THREE.BoxGeometry(0.09, 0.08, 0.25).translate(0.09 * side, 0.04, -0.045), Part.dark, Wear.always, limb);
    // Arms at the sides, hands just in front of the hips.
    add(tube(0.05, 0.045, 0.32).rotateZ(0.12 * side).translate(0.225 * side, 1.26, 0.01), Part.sleeve, Wear.hang);
    add(tube(0.045, 0.038, 0.3).rotateX(0.28).rotateZ(0.04 * side).translate(0.25 * side, 0.97, -0.035), Part.sleeve, Wear.hang);
    add(ball(0.045, 5, 4).translate(0.255 * side, 0.81, -0.08), Part.skin, Wear.hang);
  }
  // One arm bent to hold a phone, the other with the hand in the pocket.
  add(tube(0.05, 0.045, 0.32).rotateZ(0.1).translate(0.215, 1.26, 0), Part.sleeve, Wear.phone);
  add(tube(0.036, 0.045, 0.3).rotateX(-1.95).rotateZ(0.25).translate(0.185, 1.15, -0.14), Part.sleeve, Wear.phone);
  add(ball(0.043, 5, 4).translate(0.145, 1.2, -0.29), Part.skin, Wear.phone);
  add(new THREE.BoxGeometry(0.075, 0.14, 0.012).rotateX(-0.7).translate(0.135, 1.24, -0.32), Part.dark, Wear.phone);
  add(tube(0.05, 0.045, 0.32).rotateZ(-0.22).translate(-0.24, 1.26, 0.01), Part.sleeve, Wear.phone);
  add(tube(0.045, 0.045, 0.28).rotateZ(0.3).rotateX(0.2).translate(-0.235, 1, -0.02), Part.sleeve, Wear.phone);
  // Body: hips to shoulders, then the rounded shoulders.
  add(tube(0.205, 0.165, 0.5, 8).scale(1, 1, 0.62).translate(0, 1.13, 0), Part.coat, Wear.always);
  add(ball(0.205, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.48, 0.62).translate(0, 1.38, 0), Part.coat, Wear.always);
  add(tube(0.17, 0.17, 0.1, 8).scale(1, 1, 0.64).translate(0, 0.86, 0), Part.legs, Wear.always);
  add(tube(0.18, 0.25, 0.52, 8).scale(1, 1, 0.7).translate(0, 0.72, 0), Part.coat, Wear.longcoat);
  // Head, with a nose so that it has a front.
  add(tube(0.05, 0.06, 0.12).translate(0, 1.5, 0), Part.skin, Wear.always);
  add(ball(0.108, 9, 7).scale(0.88, 1.12, 1).translate(0, 1.645, 0), Part.skin, Wear.always);
  add(tube(0.008, 0.02, 0.05, 4).translate(0, 1.64, -0.11), Part.skin, Wear.always);
  add(ball(0.118, 9, 5, 0, Math.PI * 2, 0, Math.PI * 0.52).rotateX(0.5).scale(0.93, 1.1, 1.02).translate(0, 1.665, 0.008), Part.hair, Wear.short);
  add(ball(0.12, 9, 5, 0, Math.PI * 2, 0, Math.PI * 0.55).rotateX(0.45).scale(0.95, 1.1, 1.04).translate(0, 1.665, 0.01), Part.hair, Wear.long);
  add(tube(0.1, 0.115, 0.28, 7).scale(1, 1, 0.5).translate(0, 1.53, 0.075), Part.hair, Wear.long);
  add(ball(0.125, 9, 5, 0, Math.PI * 2, 0, Math.PI * 0.5).rotateX(0.18).scale(0.95, 1.2, 1.04).translate(0, 1.675, 0), Part.extra, Wear.beanie);
  add(ball(0.04, 5, 4).translate(0, 1.84, 0.02), Part.extra, Wear.beanie);
  add(tube(0.095, 0.115, 0.11, 8).translate(0, 1.485, 0), Part.extra, Wear.scarf);
  add(new THREE.BoxGeometry(0.27, 0.4, 0.15).translate(0, 1.2, 0.2), Part.extra, Wear.backpack);
  add(new THREE.BoxGeometry(0.1, 0.24, 0.3).translate(0.28, 0.86, 0.04), Part.extra, Wear.bag);
  add(new THREE.BoxGeometry(0.03, 0.62, 0.03).rotateZ(-0.36).translate(0.1, 1.24, -0.135), Part.extra, Wear.bag);
  add(tube(0.012, 0.012, 0.85, 4).translate(0.13, 1.62, -0.27), Part.dark, Wear.umbrella);
  for (const flip of [false, true]) { // both sides of the canopy
    const g = new THREE.ConeGeometry(0.52, 0.24, 8, 1, true).translate(0.13, 2.06, -0.2);
    if (flip) { const a = g.index!.array as Uint16Array; for (let i = 0; i < a.length; i += 3) [a[i], a[i + 1]] = [a[i + 1], a[i]]; const n = g.attributes.normal.array; for (let i = 0; i < n.length; i++) n[i] *= -1; }
    add(g, Part.extra, Wear.umbrella);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('part', new THREE.Float32BufferAttribute(part, 3));
  g.setIndex(idx);
  return g;
}

const HEAD = `
attribute vec3 part; attribute vec3 iSkin, iCoat, iLegs, iHair, iExtra; attribute vec4 iLook; // iLook: garments, stride, seed, bare arms
uniform float uTime; varying vec3 vCloth;
bool worn(float w) { return w < .5 || mod(floor((iLook.x + .5) / exp2(w)), 2.) > .5; }
vec3 dress(vec3 p) {
  if (!worn(part.y)) return vec3(0.);
  if (part.z > .5 && iLook.y > 0.) { // walking: legs swing from the hip
    float a = sin(iLook.y) * .5 * (part.z < 1.5 ? 1. : -1.), y = p.y - .88;
    p.yz = vec2(.88 + y * cos(a) - p.z * sin(a), p.z * cos(a) + y * sin(a));
  }
  float t = uTime * .6 + iLook.z * 40.; // standing still is never quite still
  p.x += sin(t) * .012 * p.y * p.y; p.z += sin(t * .73 + 1.) * .008 * p.y * p.y;
  return p;
}`;
const COLOR = `
float k = part.x;
vCloth = k < .5 ? iSkin : k < 1.5 ? iCoat : k < 2.5 ? iLegs : k < 3.5 ? iHair : k < 4.5 ? vec3(.02) : k < 5.5 ? iExtra : mix(iCoat, iSkin, iLook.w);`;

const FIELDS = [['iSkin', 3], ['iCoat', 3], ['iLegs', 3], ['iHair', 3], ['iExtra', 3], ['iLook', 4]] as const;
const LOOK = 19; // numbers per person in the fields above

const COLORS: Record<Weather, { coat: string[]; legs: string[]; extra: string[] }> = {
  clear: {
    coat: ['#e8e4da', '#3d5a80', '#c8553d', '#7d9c86', '#22303d', '#d9b15b', '#8d6f94', '#f1f1ee', '#4f7f9e', '#b7a58c', '#2e2e33', '#a33f52'],
    legs: ['#34465c', '#22262b', '#c7b89c', '#5d6b78', '#3f3a36', '#8a8f86'], extra: ['#3b4a3f', '#7a4b2f', '#1f2733', '#b34a3a', '#c9a45a'],
  },
  rain: {
    coat: ['#e3b62f', '#2c4a66', '#3c5d4a', '#1f2429', '#9c3b34', '#5f6b73', '#7a6a55', '#274f5c', '#2a2c35'],
    legs: ['#22262b', '#2f3c4d', '#3f3a36', '#1b1d20'], extra: ['#16191c', '#22405e', '#8e2f33', '#1c1f23', '#3f6b57'],
  },
  snow: {
    coat: ['#1d2126', '#26364a', '#5b2730', '#34453a', '#6a5740', '#2b2b2f', '#a63a31', '#35577a', '#54595e', '#c9a13b', '#3b2f45'],
    legs: ['#1e2227', '#29364a', '#2f2b28', '#17191c'], extra: ['#b5393a', '#e7e3d8', '#27384f', '#c98b2c', '#4b5b50', '#7d8a94', '#20242a'],
  },
};
const SKIN = ['#e8bd9e', '#dba98a', '#c98f6c', '#8d5b3e', '#5e3b29', '#f0cbb0', '#e3b392'];
const HAIR = ['#2a1d15', '#5a3d26', '#b08a52', '#d8b878', '#141215', '#8c8c8c', '#7a4526', '#c9c5bd'];

/** Writes the looks of the person in a slot. The same slot always gives the same person, dressed for the weather. */
function dress(slot: Slot, seed: number, weather: Weather, out: Float32Array, at: number): number {
  const rnd = random(seed), pick = (list: string[]) => list[Math.floor(rnd() * list.length)], bit = (w: Wear) => 2 ** w, c = new THREE.Color();
  const woman = rnd() < 0.5, child = rnd() < 0.06, skin = pick(SKIN), hair = pick(HAIR), set = COLORS[weather];
  const coat = pick(set.coat), legs = pick(set.legs), extra = pick(set.extra), roll = Array.from({ length: 6 }, rnd);
  let wear = rnd() < 0.35 ? bit(Wear.phone) : bit(Wear.hang), bare = 0;
  const cap = weather === 'snow' && roll[0] < 0.65;
  if (cap) wear += bit(Wear.beanie);
  if (woman && roll[1] < 0.75) wear += bit(Wear.long); else if (!cap) wear += bit(Wear.short);
  if (weather === 'snow' && roll[2] < 0.5) wear += bit(Wear.scarf);
  if (roll[3] < { clear: 0.1, rain: 0.35, snow: 0.5 }[weather]) wear += bit(Wear.longcoat);
  if (roll[4] < 0.28) wear += bit(Wear.backpack); else if (roll[4] < 0.48) wear += bit(Wear.bag);
  if (weather === 'rain' && !slot.sheltered && roll[5] < 0.4 && !(wear & bit(Wear.beanie))) wear = (wear | bit(Wear.umbrella) | bit(Wear.phone)) & ~bit(Wear.hang);
  if (weather === 'clear' && roll[5] < 0.45) bare = 1;
  for (const v of [skin, coat, legs, hair, extra]) { c.set(v).toArray(out, at); at += 3; }
  out[at] = wear; out[at + 1] = 0; out[at + 2] = rnd(); out[at + 3] = bare;
  return child ? 0.68 + rnd() * 0.12 : (woman ? 0.9 : 0.97) + rnd() * 0.1;
}

/** Shared by every crowd. */
export class Wardrobe {
  readonly time = { value: 0 };
  readonly geometry = person();
  readonly material: THREE.MeshStandardMaterial;
  readonly depth: THREE.MeshDepthMaterial;
  constructor() {
    this.material = new THREE.MeshStandardMaterial({ roughness: 0.92 });
    this.material.onBeforeCompile = (s) => {
      s.uniforms.uTime = this.time;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}`)
        .replace('#include <begin_vertex>', `vec3 transformed = dress(position);\n${COLOR}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCloth;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vCloth;');
    };
    this.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    this.depth.onBeforeCompile = (s) => {
      s.uniforms.uTime = this.time;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <begin_vertex>', 'vec3 transformed = dress(position); vCloth = vec3(0.);');
    };
  }
}

/** An instanced group of people with room for a fixed number. */
export class Crowd {
  readonly mesh: THREE.InstancedMesh;
  private fields: THREE.InstancedBufferAttribute[];

  constructor(wardrobe: Wardrobe, size: number, private readonly origin: THREE.Vector3, sphere?: THREE.Sphere) {
    const g = new THREE.BufferGeometry(), src = wardrobe.geometry;
    g.setIndex(src.index);
    for (const n of ['position', 'normal', 'part']) g.setAttribute(n, src.attributes[n]);
    this.fields = FIELDS.map(([n, k]) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(size * k), k); g.setAttribute(n, a); return a; });
    this.mesh = new THREE.InstancedMesh(g, wardrobe.material, size);
    this.mesh.customDepthMaterial = wardrobe.depth;
    this.mesh.position.copy(origin);
    this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    this.mesh.count = 0; this.mesh.visible = false;
    if (sphere) this.mesh.boundingSphere = sphere; else this.mesh.frustumCulled = false;
  }

  begin(): void { this.mesh.count = 0; }
  add(who: Folk, i: number, x: number, y: number, z: number, yaw: number, stride = 0): void {
    const n = this.mesh.count;
    if (n >= this.mesh.instanceMatrix.count) return;
    const s = who.tall[i], o = this.origin;
    M.compose(V.set(x - o.x, y - o.y, z - o.z), Q.setFromAxisAngle(UP, yaw), S.set(0.5 * s + 0.5, s, 0.5 * s + 0.5)).toArray(this.mesh.instanceMatrix.array, n * 16);
    let at = i * LOOK;
    FIELDS.forEach(([, k], f) => { (this.fields[f].array as Float32Array).set(who.looks.subarray(at, at + k), n * k); at += k; });
    if (stride) (this.fields[5].array as Float32Array)[n * 4 + 1] = stride;
    this.mesh.count = n + 1;
  }
  end(): void {
    this.mesh.visible = this.mesh.count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const f of this.fields) f.needsUpdate = true;
  }
}
const V = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

/** The people who may stand at one platform. */
export class Folk {
  readonly looks: Float32Array;
  readonly tall: Float32Array;
  constructor(private readonly slots: Slot[], private readonly seed: number) { this.looks = new Float32Array(slots.length * LOOK); this.tall = new Float32Array(slots.length); }
  dress(weather: Weather): void { this.slots.forEach((s, i) => { this.tall[i] = dress(s, this.seed * 101 + i * 7 + 3, weather, this.looks, i * LOOK); }); }
}
