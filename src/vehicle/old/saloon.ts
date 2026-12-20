/** The finer inside of an older tram, for whoever walks about in it: buttons, straps, notices, matting, and the paper-thin screens put in later. */
import * as THREE from 'three';
import type { Trip } from '../cab/screens';
import type { Inside } from '../kinds';
import { Mesher, at } from '../mesh';
import type { Plan } from '../plan';
import { Display } from '../saloon';
import { sl18 } from '../sl18';

export interface Fittings {
  plan: Plan; ceiling: number; /** The inner face of the sides, and where the walls end and the ceiling begins. */ wall: number;
  colours: { cloth: string; thread: string; aisle: string; mat: string; button: string; rail: string; strap: string; notice: string };
  /** Screens across the car: how far back and how high. */ screens: readonly (readonly [section: number, d: number, y: number])[];
  /** More of its own. */ extra?: (m: Mesher, section: number, z: (d: number) => number) => void;
}
const made = new Map<Plan, { lit: THREE.BufferGeometry; screens: THREE.BufferGeometry }[]>();

function section(f: Fittings, i: number): { lit: THREE.BufferGeometry; screens: THREE.BufferGeometry } {
  const m = new Mesher(true), screens = new Mesher(), { plan, colours: c, wall } = f, { centre, from, to } = plan.sections[i], z = (d: number) => d - centre;
  for (const s of plan.seats) if (s.section === i) { // a raised cushion, and a grip at the corner by the aisle
    const { x, z: q, facing: g } = s, y = plan.floor(0, q + centre), lean = -g * 0.12, back = q - g * 0.22;
    m.box(0.4, 0.025, 0.36, c.cloth, x, y + 0.494, q + g * 0.01).box(0.035, 0.027, 0.36, c.thread, x - 0.07, y + 0.494, q + g * 0.01).box(0.39, 0.5, 0.02, c.cloth, x, y + 0.8, back + g * 0.04, lean).box(0.035, 0.5, 0.023, c.thread, x - 0.07, y + 0.8, back + g * 0.04, lean);
    if (Math.abs(x) < 0.7 && Math.abs(x) > 0.3) { const e = x - Math.sign(x) * 0.19, h = y + 1.14, b = back - g * 0.055; m.rod([e, h - 0.08, b], [e, h, b], 0.012, c.rail, 6).rod([e, h, b], [e + Math.sign(x) * 0.22, h, b], 0.012, c.rail, 6).rod([e + Math.sign(x) * 0.22, h - 0.08, b], [e + Math.sign(x) * 0.22, h, b], 0.012, c.rail, 6); }
  }
  for (const p of plan.poles) if (p.section === i) { const y = plan.floor(0, p.d) + 1.1; m.box(0.056, 0.11, 0.056, c.strap, p.x, y, z(p.d)).box(0.034, 0.034, 0.064, c.button, p.x, y + 0.02, z(p.d)).box(0.064, 0.034, 0.034, c.button, p.x, y + 0.02, z(p.d)); }
  // A strip of matting along the middle, in pieces that follow the floor.
  const first = Math.max(from, i ? 0 : plan.cab + 0.1), last = i === plan.sections.length - 1 ? to - (plan.oneWay ? 0.5 : plan.cab + 0.1) : to;
  for (let d = first; d < last - 0.01; d += 0.5) { const e = Math.min(last, d + 0.5), a = plan.floor(0, d), b = plan.floor(0, e); m.box(0.5, 0.004, Math.hypot(e - d, b - a), c.aisle, 0, (a + b) / 2 + 0.003, z((d + e) / 2), Math.atan2(a - b, e - d)); }
  // Straps under the ceiling, and notices over the windows.
  for (let d = first + 0.9; d < last - 0.6; d += 0.85) for (const s of [1, -1]) {
    m.box(0.026, 0.14, 0.006, c.strap, s * 0.3, f.ceiling - 0.36, z(d)).add(new THREE.TorusGeometry(0.042, 0.008, 5, 12), c.strap, at(s * 0.3, f.ceiling - 0.47, z(d)));
  }
  for (let d = first + 1.2; d < last - 1; d += 2.3) for (const s of [1, -1]) {
    const far = s * (wall - 0.03), y = f.ceiling - 0.07;
    m.box(0.008, 0.11, 0.5, '#f3f4ef', far, y, z(d)).box(0.01, 0.07, 0.16, c.notice, far, y, z(d - 0.14));
    for (let k = 0; k < 3; k++) m.box(0.01, 0.008, 0.22 - k * 0.05, '#7f8588', far, y + 0.025 - k * 0.025, z(d + 0.1));
  }
  for (const { section: at0, d, leaf, side = 0 } of plan.doors) if (at0 === i) for (const s of side ? [side] : [1, -1]) { // button and lamp by each door
    const post = d + (d > centre ? -1 : 1) * (leaf + 0.18);
    m.box(0.02, 0.17, 0.09, c.strap, s * (wall - 0.05), plan.floor(0, d) + 1.2, z(post)).add(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 14), '#1d8048', at(s * (wall - 0.066), plan.floor(0, d) + 1.22, z(post), 0, 0, Math.PI / 2));
  }
  for (const [at0, d, y] of f.screens) if (at0 === i) {
    m.box(0.6, 0.3, 0.06, '#1b1e20', 0, y, z(d));
    for (const g of [1, -1]) screens.face(0.55, 0.26, at(0, y, z(d) + g * 0.032, 0, g > 0 ? 0 : Math.PI));
  }
  f.extra?.(m, i, z);
  return { lit: m.build(), screens: screens.build() };
}

export class Cosy implements Inside {
  private readonly made: THREE.Mesh[] = [];
  private readonly display = new Display();
  constructor(f: Fittings, sections: readonly THREE.Object3D[]) {
    let parts = made.get(f.plan);
    if (!parts) made.set(f.plan, parts = f.plan.sections.map((_, i) => section(f, i)));
    const screen = new THREE.MeshBasicMaterial({ map: this.display.texture, toneMapped: false });
    sections.forEach((to, i) => { for (const [geo, mat] of [[parts[i].lit, sl18().material.lit], [parts[i].screens, screen]] as const) if (geo.attributes.position.count) { const o = new THREE.Mesh(geo, mat); to.add(o); this.made.push(o); } });
  }
  set visible(on: boolean) { for (const o of this.made) o.visible = on; }
  get visible(): boolean { return this.made[0].visible; }
  show(line: string, to: string, trip?: Trip): void { this.display.show(line, to, trip); }
}
