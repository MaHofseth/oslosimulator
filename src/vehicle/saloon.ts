/**
 * The finer things inside the tram, for whoever walks about in it: upholstery, frames, straps, screens. All trams share the
 * plain inside in sl18.ts, which is made to be seen through the windows; this is only added to the one being walked in.
 * Colours and fittings are guessed from what such trams look like; where things stand comes from plan.ts.
 */
import * as THREE from 'three';
import type { Trip } from './cab/screens';
import { at, Mesher, woven } from './mesh';
import { CAB_END, CEILING, DOORS, FLOOR, K, POLES, SEATS, SECTIONS, WHEEL_BOX } from './plan';
import { canvasTexture, FONT } from './signs';
import { steady } from '../shade/cabin';
import { lightRoom } from './roomlight';
import { roomOf, sl18 } from './sl18';

const C = {
  wall: '#d9dbd8', low: '#b9bdbd', kick: '#54595c', rubber: '#24282b', sill: '#8b9093', cove: '#e9eae6', slot: '#9a9d9b', aisle: '#8f9291', mat: '#62676a', yellow: '#f5b51d',
  cloth: '#33425c', thread: '#62799c', shell: '#a37d52', door: '#59656e', pane: '#1b262c', red: '#c8322b', button: '#2d78d6', strap: '#2a2f33', steel: '#a9aeb0', green: '#1d8048',
};
const PANES: Record<number, [number, number][]> = { 0: [[3.92, 5.3], [5.42, 6.8]], 1: [[10.2, 12.116]], 2: [[15.53, 17.02], [17.146, 18.636]] };
const HOLE = 1.27, TOP = 2.48; // metres from the middle to the inner face of the walls, and the height where the ceiling starts to curve

/** One of the sections, as seen from inside. The back half of the tram is the front half turned round. */
function section(i: 0 | 1 | 2): { lit: THREE.BufferGeometry; screens: THREE.BufferGeometry } {
  const m = new Mesher(true), screens = new Mesher(), { from: start, to, centre, bogie } = SECTIONS[i], z = (d: number) => (d - centre) * K;
  woven.add(C.cloth).add(C.thread);
  const from = i ? start : CAB_END + 0.05, doors = DOORS.filter((d) => d.section === i), mid = z((from + to) / 2), long = (to - from) * K;
  // What is left of the walls between the doors.
  const walls: [number, number][] = []; { let a = from; for (const { d, leaf } of doors) { walls.push([a, d - leaf - 0.05]); a = d + leaf + 0.05; } walls.push([a, to]); }
  for (const s of [1, -1]) {
    for (const [a, b] of walls) {
      const l = (b - a) * K, c = z((a + b) / 2);
      m.box(0.05, 0.12, l, C.kick, s * 1.23, FLOOR + 0.06, c).box(0.04, 0.7, l, C.low, s * (HOLE - 0.005), FLOOR + 0.46, c).box(0.06, 0.035, l, C.sill, s * 1.265, 1.215, c);
    }
    m.box(0.19, 0.012, long, C.cove, s * 1.21, TOP + 0.005, mid, 0, 0, s * -0.75);
    for (const [a, b] of PANES[i]) {
      for (const d of [a, b]) m.box(0.035, 1.28, 0.05, C.rubber, s * HOLE, 1.87, z(d));
      m.box(0.035, 0.04, (b - a) * K, C.rubber, s * HOLE, 1.255, z((a + b) / 2));
    }
    for (const { d, leaf } of doors) {
      m.box(0.1, 0.1, leaf * 2 * K + 0.1, C.wall, s * 1.2, 2.5, z(d)).box(0.012, 0.03, leaf * 2 * K, C.yellow, s * 1.146, 2.475, z(d));
      m.box(0.09, 0.006, leaf * 2 * K, C.yellow, s * 1.13, FLOOR + 0.004, z(d));
      for (const e of [-1, 1]) m.box(0.04, 2.1, 0.05, C.rubber, s * 1.265, 1.41, z(d + e * (leaf + 0.03)));
      const post = z(d + (i ? Math.sign(centre - d) : 1) * (leaf + 0.11));
      m.box(0.02, 0.16, 0.085, C.rubber, s * 1.25, 1.5, post).add(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 14), C.green, at(s * 1.238, 1.52, post, 0, 0, Math.PI / 2));
    }
    // The screens on the walls at the ends of the car, and lamps set into the ceiling.
    for (const d of i === 0 ? [6.98] : i === 1 ? [8.16] : []) screens.face(0.56, 0.28, at(s * 1.06, 2.2, z(d), 0, (-s * Math.PI) / 2));
    for (const x of [0.535, 0.705]) m.box(0.014, 0.02, long - 0.2, C.slot, s * x, CEILING - 0.012, mid);
  }
  m.box(0.46, 0.01, long, C.cove, 0, CEILING - 0.005, mid);
  for (let d = from + 0.7; d < to - 0.3; d += 1.1) for (const o of [-0.06, 0, 0.06]) m.box(0.3, 0.004, 0.025, C.slot, 0, CEILING - 0.012, z(d) + o);
  // Dark mats inside the doors, and a darker way along the middle.
  for (const { d, leaf } of doors) m.box(2.16, 0.004, leaf * 2 * K + 0.1, C.mat, 0, FLOOR + 0.002, z(d));
  { let a = from; for (const { d, leaf } of [...doors, { d: to + 0.05, leaf: 0 }]) { const b = d - leaf - 0.05; if (b > a) m.box(0.58, 0.004, (b - a) * K, C.aisle, 0, FLOOR + 0.002, z((a + b) / 2)); a = d + leaf + 0.05; } }
  // A frame where the bellows begin.
  for (const [d, e] of i === 0 ? [[to, -1]] : [[start, 1], [to, -1]]) {
    for (const s of [1, -1]) m.box(0.36, 2.15, 0.05, C.wall, s * 1.12, 1.43, z(d) + e * 0.02).box(0.025, 2.05, 0.07, C.rubber, s * 0.935, 1.38, z(d) + e * 0.02).rod([s * 0.96, 1.0, z(d) + e * 0.1], [s * 0.96, 1.7, z(d) + e * 0.1], 0.014, C.yellow, 6);
    m.box(2.6, 0.17, 0.05, C.wall, 0, 2.475, z(d) + e * 0.02).box(1.9, 0.025, 0.07, C.rubber, 0, 2.39, z(d) + e * 0.02);
  }

  for (const s of SEATS) if (s.section === i) {
    const { x, z: c, facing: f } = s, lean = -f * 0.12;
    m.box(0.41, 0.025, 0.38, C.cloth, x, FLOOR + 0.494, c + f * 0.015).box(0.05, 0.027, 0.38, C.thread, x, FLOOR + 0.494, c + f * 0.015);
    m.box(0.4, 0.52, 0.02, C.cloth, x, FLOOR + 0.8, c - f * 0.183, lean).box(0.05, 0.52, 0.024, C.thread, x, FLOOR + 0.8, c - f * 0.183, lean);
    m.box(0.46, 0.64, 0.014, C.shell, x, FLOOR + 0.78, c - f * 0.257, lean);
    // Something to hold on to at the corner by the aisle.
    const e = x - Math.sign(x) * 0.17, b = c - f * 0.262, h = FLOOR + 1.13;
    m.rod([e, h - 0.07, b], [e, h, b], 0.012, C.yellow, 6).rod([e, h, b], [e + Math.sign(x) * 0.2, h, b], 0.012, C.yellow, 6).rod([e + Math.sign(x) * 0.2, h - 0.07, b], [e + Math.sign(x) * 0.2, h, b], 0.012, C.yellow, 6);
  }
  if (bogie) for (const s of [1, -1]) {
    m.box(WHEEL_BOX.wide + 0.03, 0.025, WHEEL_BOX.long + 0.03, C.shell, s * WHEEL_BOX.x, FLOOR + WHEEL_BOX.high + 0.012, z(centre));
    // Straps, over the seats and out of the way of the aisle.
    for (const d of [-1.1, -0.7, -0.35, 0.35, 0.7, 1.1]) m.box(0.028, 0.13, 0.006, C.strap, s * 0.5, 2.085, z(centre + d)).add(new THREE.TorusGeometry(0.042, 0.008, 7, 24), C.strap, at(s * 0.5, 1.985, z(centre + d)));
  }
  for (const p of POLES) if (p.section === i && Math.abs(p.x) !== 0.3) {
    m.box(0.055, 0.1, 0.055, C.strap, p.x, 1.42, z(p.d)).box(0.034, 0.034, 0.062, C.button, p.x, 1.435, z(p.d));
    if (p.x && p.d !== 2.5) { const s = Math.sign(p.x); m.box(0.3, 0.72, 0.02, C.low, s * 1.12, FLOOR + 0.5, z(p.d)).box(0.3, 0.03, 0.035, C.rubber, s * 1.12, FLOOR + 0.87, z(p.d)); }
  }

  // One more pair of screens, across the car.
  if (i === 1) {
    const c = z(centre);
    m.box(0.62, 0.29, 0.07, C.rubber, 0, 2.41, c);
    for (const f of [1, -1]) screens.face(0.56, 0.25, at(0, 2.41, c + f * 0.037, 0, f > 0 ? 0 : Math.PI));
  }
  if (i === 0) { // the wall of the cab, with its door
    const w = z(CAB_END + 0.06), x = 0.1;
    for (const s of [-1, 1]) m.box(0.05, 2.02, 0.03, C.rubber, x + s * 0.4, FLOOR + 1.01, w);
    m.box(0.85, 0.05, 0.03, C.rubber, x, FLOOR + 2.0, w).box(0.75, 1.95, 0.012, C.door, x, 1.34, w).box(0.5, 0.78, 0.014, C.pane, x, 1.86, w + 0.004);
    for (const o of [-0.11, 0.06]) m.box(0.05, 0.8, 0.002, '#33454f', x + o, 1.85, w + 0.012, 0, 0, -0.3); // what light does on a pane
    m.box(0.03, 0.2, 0.03, C.steel, x + 0.31, 1.32, w + 0.02).box(0.03, 0.02, 0.06, C.steel, x + 0.31, 1.32, w + 0.04);
    m.box(0.5, 0.12, 0.004, C.steel, x, FLOOR + 0.12, w + 0.008);
    for (const s of [-0.62, 0.84]) m.box(0.006, 2.1, 0.006, C.slot, s, 1.42, w - 0.004);
    m.rod([-0.86, FLOOR + 0.32, w + 0.07], [-0.86, FLOOR + 0.72, w + 0.07], 0.065, C.red, 12).rod([-0.86, FLOOR + 0.72, w + 0.07], [-0.86, FLOOR + 0.8, w + 0.07], 0.025, C.rubber, 8).box(0.1, 0.1, 0.006, C.red, -0.86, 1.5, w).box(0.16, 0.11, 0.006, C.green, 0.98, 1.95, w);
    m.box(0.3, 0.42, 0.012, C.sill, -0.86, 1.85, w).box(0.27, 0.39, 0.014, '#f2f3ef', -0.86, 1.85, w).box(0.21, 0.09, 0.016, C.cloth, -0.86, 1.96, w);
    for (let k = 0; k < 4; k++) m.box(0.2 - (k % 2) * 0.05, 0.012, 0.016, C.slot, -0.87 - (k % 2) * 0.02, 1.86 - k * 0.04, w);
  }
  lightRoom(m, roomOf(i));
  return { lit: m.build(), screens: screens.build() };
}
let parts: ReturnType<typeof section>[] | undefined;

/** Which stops come next, on every screen on board. */
export class Display {
  private readonly made = canvasTexture(512, 256);
  readonly texture = this.made.texture;
  private shown = '';

  show(line: string, to: string, trip?: Trip): void {
    const stops = trip?.stops.slice(0, 4).map((s) => ({ name: s.name, min: Math.max(0, Math.round((s.at + Math.max(0, trip.late) - trip.time) / 60)) })) ?? [], key = JSON.stringify([line, to, stops]);
    if (key === this.shown) return;
    this.shown = key;
    const { c, texture } = this.made, text = (t: string, x: number, y: number, size: number, max: number, colour = '#fff', weight = 500, align: CanvasTextAlign = 'left') => { c.font = `${weight} ${size}px ${FONT}`; c.fillStyle = colour; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(t, x, y, max); };
    c.fillStyle = '#10263f'; c.fillRect(0, 0, 512, 256);
    c.fillStyle = '#1d4f86'; c.fillRect(0, 0, 512, 54);
    if (line) { c.fillStyle = '#f2f5f7'; c.beginPath(); c.roundRect(14, 9, 66, 36, 6); c.fill(); text(line, 47, 28, 30, 60, '#10263f', 700, 'center'); }
    text(to, line ? 94 : 16, 28, 28, line ? 400 : 480);
    const [next, ...rest] = stops;
    if (!next) text('Velkommen om bord', 256, 150, 40, 480, '#fff', 600, 'center');
    else { text('Neste stopp', 16, 76, 19, 200, '#9fc4e8'); text(next.name, 16, 109, 44, 480, '#fff', 700); }
    rest.forEach((s, i) => { const y = 160 + i * 35; c.fillStyle = '#63b4ea'; c.beginPath(); c.arc(26, y, 6, 0, 7); c.fill(); text(s.name, 46, y, 26, 360); text(`${s.min} min`, 496, y, 24, 100, '#9fc4e8', 500, 'right'); });
    texture.needsUpdate = true;
  }
}

export class Saloon {
  private readonly made: THREE.Mesh[] = [];
  private readonly display = new Display();

  /** `sections` are the five of the tram to be fitted out. */
  constructor(sections: readonly THREE.Object3D[]) {
    const p = (parts ??= [section(0), section(1), section(2)]), screen = new THREE.MeshBasicMaterial({ map: this.display.texture, toneMapped: false });
    const m = sl18(), rooms = [m.front, m.hung, m.middle];
    sections.forEach((to, i) => {
      const { lit, screens } = p[i > 2 ? 4 - i : i];
      for (const [geo, mat] of [[lit, rooms[i > 2 ? 4 - i : i].room!], [screens, screen]] as const) {
        if (!geo.attributes.position.count) continue;
        const o = new THREE.Mesh(steady(geo, mat), mat);
        if (i > 2) o.rotation.y = Math.PI;
        to.add(o); this.made.push(o);
      }
    });
  }
  set visible(on: boolean) { for (const o of this.made) o.visible = on; }
  show(line: string, to: string, trip?: Trip): void { this.display.show(line, to, trip); }
}
