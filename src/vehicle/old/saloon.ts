/** The finer inside of an older tram, for whoever walks about in it: buttons, straps, notices, matting, and the paper-thin screens put in later. */
import * as THREE from 'three';
import type { Trip } from '../cab/screens';
import type { Built, Inside } from '../kinds';
import { Mesher, at, woven } from '../mesh';
import { coupledAfter, type Plan } from '../plan';
import { Display } from '../saloon';
import { steady } from '../../shade/cabin';
import { lightRoom } from '../roomlight';
import { saloonOf, tipped, type Inside as Room } from './body';

export interface Fittings {
  plan: Plan; ceiling: number; /** The inner face of the sides, and where the walls end and the ceiling begins. */ wall: number; room: Room;
  colours: { cloth: string; /** Under a tip-up seat. */ shell?: string; thread: string; aisle: string; mat: string; button: string; rail: string; strap: string; notice: string };
  /** Screens across the car: how far back and how high. */ screens: readonly (readonly [section: number, d: number, y: number])[];
  /** What hangs on the poles by the doors to press, where it is not a button at every pole and a plate beside each door. Says whether this pole has one. */ press?: (m: Mesher, pole: Plan['poles'][number], z: number) => boolean;
  /** More of its own. */ extra?: (m: Mesher, section: number, z: (d: number) => number) => void;
}
interface Made { lit: THREE.BufferGeometry; screens: THREE.BufferGeometry; /** The tip-up seats as they are with somebody on them, by their place among the plan's seats. */ tips: (readonly [seat: number, cushion: THREE.BufferGeometry])[] }
const made = new Map<Fittings, Made[]>();

function section(f: Fittings, i: number): Made {
  const m = new Mesher(true), screens = new Mesher(), { plan, colours: c, wall } = f, { centre, from, to } = plan.sections[i], z = (d: number) => d - centre;
  woven.add(c.cloth).add(c.thread);
  for (const s of plan.seats) if (s.section === i && !s.tip) { // a raised cushion, and a grip at the corner by the aisle
    const { x, z: q, facing: g } = s, y = plan.floor(0, q + centre), lean = -g * 0.12, back = q - g * 0.22;
    m.box(0.4, 0.025, 0.36, c.cloth, x, y + 0.494, q + g * 0.01).box(0.035, 0.027, 0.36, c.thread, x - 0.07, y + 0.494, q + g * 0.01).box(0.39, 0.5, 0.02, c.cloth, x, y + 0.8, back + g * 0.04, lean).box(0.035, 0.5, 0.023, c.thread, x - 0.07, y + 0.8, back + g * 0.04, lean);
    if (Math.abs(x) < 0.7 && Math.abs(x) > 0.3) { const e = x - Math.sign(x) * 0.19, h = y + 1.14, b = back - g * 0.055; m.rod([e, h - 0.08, b], [e, h, b], 0.012, c.rail, 6).rod([e, h, b], [e + Math.sign(x) * 0.22, h, b], 0.012, c.rail, 6).rod([e + Math.sign(x) * 0.22, h - 0.08, b], [e + Math.sign(x) * 0.22, h, b], 0.012, c.rail, 6); }
  }
  for (const p of plan.poles) if (p.section === i && !f.press?.(m, p, z(p.d))) { const y = plan.floor(0, p.d) + 1.1; m.box(0.056, 0.11, 0.056, c.strap, p.x, y, z(p.d)).box(0.034, 0.034, 0.064, c.button, p.x, y + 0.02, z(p.d)).box(0.064, 0.034, 0.034, c.button, p.x, y + 0.02, z(p.d)); }
  // A strip of matting along the middle, in pieces that follow the floor.
  // Not into a cab: at the ends, and where two units are coupled.
  const first = Math.max(from, i ? 0 : plan.cab + 0.1, i && coupledAfter(plan, i - 1) ? from + plan.cab + 0.1 : 0), last = i === plan.sections.length - 1 || coupledAfter(plan, i) ? to - (plan.oneWay ? 0.5 : plan.cab + 0.1) : to;
  for (let d = first; d < last - 0.01; d += 0.5) { const e = Math.min(last, d + 0.5), a = plan.floor(0, d), b = plan.floor(0, e); m.box(0.5, 0.004, Math.hypot(e - d, b - a), c.aisle, 0, (a + b) / 2 + 0.003, z((d + e) / 2), Math.atan2(a - b, e - d)); }
  // Straps under the ceiling, and notices over the windows.
  for (let d = first + 0.9; d < last - 0.6; d += 0.85) for (const s of [1, -1]) {
    m.box(0.026, 0.14, 0.006, c.strap, s * 0.3, f.ceiling - 0.36, z(d)).add(new THREE.TorusGeometry(0.042, 0.008, 7, 24), c.strap, at(s * 0.3, f.ceiling - 0.47, z(d)));
  }
  for (let d = first + 1.2; d < last - 1; d += 2.3) for (const s of [1, -1]) {
    const far = s * (wall - 0.03), y = f.ceiling - 0.07;
    m.box(0.008, 0.11, 0.5, '#f3f4ef', far, y, z(d)).box(0.01, 0.07, 0.16, c.notice, far, y, z(d - 0.14));
    for (let k = 0; k < 3; k++) m.box(0.01, 0.008, 0.22 - k * 0.05, '#7f8588', far, y + 0.025 - k * 0.025, z(d + 0.1));
  }
  if (!f.press) for (const { section: at0, d, leaf, side = 0 } of plan.doors) if (at0 === i) for (const s of side ? [side] : [1, -1]) { // button and lamp by each door
    const post = d + (d > centre ? -1 : 1) * (leaf + 0.18);
    m.box(0.02, 0.17, 0.09, c.strap, s * (wall - 0.05), plan.floor(0, d) + 1.2, z(post)).add(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 14), '#1d8048', at(s * (wall - 0.066), plan.floor(0, d) + 1.22, z(post), 0, 0, Math.PI / 2));
  }
  for (const [at0, d, y] of f.screens) if (at0 === i) {
    m.box(0.6, 0.3, 0.06, '#1b1e20', 0, y, z(d));
    for (const g of [1, -1]) screens.face(0.55, 0.26, at(0, y, z(d) + g * 0.032, 0, g > 0 ? 0 : Math.PI));
  }
  f.extra?.(m, i, z);
  const room = saloonOf(plan, i, f.room), tips = plan.seats.flatMap((s, k) => { if (s.section !== i || !s.tip) return []; const q = new Mesher(true); tipped(q, s, plan.floor(0, s.z + centre), c.cloth, c.shell ?? c.cloth, c.thread); return [[k, lightRoom(q, room).build()] as const]; });
  lightRoom(m, room);
  return { lit: m.build(), screens: screens.build(), tips };
}

export class Cosy implements Inside {
  private readonly made: THREE.Mesh[] = [];
  private readonly tips = new Map<number, THREE.Mesh>();
  private readonly display = new Display();
  /** `built` are the sections of the model it goes into, whose light it shares. */
  constructor(f: Fittings, sections: readonly THREE.Object3D[], built: readonly Built[]) {
    let parts = made.get(f);
    if (!parts) made.set(f, parts = f.plan.sections.map((_, i) => { const p = section(f, i); if (built[i].turned) for (const g of [p.lit, p.screens, ...p.tips.map(([, t]) => t)]) g.rotateY(Math.PI); return p; })); // as the section itself is laid, or its light would be the wrong way round
    const screen = new THREE.MeshBasicMaterial({ map: this.display.texture, toneMapped: false });
    sections.forEach((to, i) => { for (const [geo, mat] of [[parts[i].lit, built[i].room!], [parts[i].screens, screen]] as const) if (geo.attributes.position.count) { const o = new THREE.Mesh(steady(geo, mat), mat); if (built[i].turned) o.rotation.y = Math.PI; to.add(o); this.made.push(o); } });
    sections.forEach((to, i) => { for (const [seat, geo] of parts[i].tips) { const mat = built[i].room!, o = new THREE.Mesh(steady(geo, mat), mat); o.visible = false; if (built[i].turned) o.rotation.y = Math.PI; to.add(o); this.tips.set(seat, o); } });
  }
  set visible(on: boolean) { for (const o of this.made) o.visible = on; if (!on) for (const o of this.tips.values()) o.visible = false; }
  get visible(): boolean { return this.made[0].visible; }
  tip(sits: (seat: number) => boolean): void { for (const [seat, o] of this.tips) o.visible = this.visible && sits(seat); }
  show(line: string, to: string, trip?: Trip): void { this.display.show(line, to, trip); }
}
