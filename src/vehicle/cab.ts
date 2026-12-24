/**
 * The working controls in the cab of the tram being driven: buttons that can be clicked, lamps that mean what they mean
 * on the real tram, and the screens. Shapes are in cab/model.ts, places and names in cab/layout.ts.
 */
import * as THREE from 'three';
import { dark, duskOn, indoors } from '../shade/dark';
import type { Tram } from '../sim/tram';
import { canvasTexture } from './signs';
import { LET, sl18 } from './sl18';
import { Glass } from './cab/glass';
import { CONTROLS, FACES, LIVE, PAGE, SLOW, spot, uv, type CabControl, type Control } from './cab/layout';
import { LEVER, ZONES, blindGeometry, blocked, cabDetail, cabGlass } from './cab/model';
import { PRINTED, capRect, paintPage } from './cab/print';
import { danger, paintLive, paintSlow, shut, slowKey, type Extras, type Shown } from './cab/screens';

export type { CabControl };
export type { Shown, Trip } from './cab/screens';
/** How far from the middle of a button a click still counts. Half way to its neighbour. */
const REACH = 0.0188;
const BLINK = 0.36;

export class CabControls {
  readonly group = new THREE.Group();
  /** Switches. Headlights: 0 off, 1 low, 2 high. Indicators: -1 left, 1 right. */
  private readonly set = { lights: 1, turn: 0, hazard: false, light: false, fan: false, defrost: false, saloon: 1, dim: 0, blind: false, override: false, frontLeft: false, frontRight: false, heater: false, stopView: false, call: false };
  private readonly page = canvasTexture(...PAGE);
  private readonly live = canvasTexture(...LIVE);
  private readonly slow = canvasTexture(...SLOW);
  private readonly parts = cabDetail();
  private readonly glass = new Glass();
  private readonly cloth: THREE.Mesh;
  private readonly materials: { knobs: THREE.MeshStandardMaterial; faces: THREE.MeshStandardMaterial; live: THREE.MeshBasicMaterial; slow: THREE.MeshBasicMaterial };
  private readonly frames = CONTROLS.map((k) => spot(FACES[k.face], k.u, k.v).invert());
  private readonly boxes = ZONES.map(({ m, half }) => ({ back: m.clone().invert(), box: new THREE.Box3(half.clone().negate(), half) }));
  /** Ids held down, by the action that did it; the control last picked; and the one under the pointer. */
  private readonly down = new Map<string, string>();
  private picked?: { id: string; action: string };
  private over?: string;
  /** What each part shows now, so that only changes are written: how far in, turned or let down, whether lit, how bright. */
  private readonly at = new Map<string, number>();
  private readonly lit = new Map<string, boolean>();
  private readonly bright = new Map<string, number>();
  private clock = 0;
  /** Seconds left of raising the pantograph again after the green button. */
  private raising = 0;
  private liveKey = '';
  private slowKey = '';
  readonly tells = true;

  constructor(mirror: THREE.Material) {
    paintPage(this.page.c);
    const { envMap } = sl18().material.paint, { knobs, caps, faces, live, slow, mirror: pictures, head } = this.parts;
    this.materials = {
      knobs: indoors(duskOn(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, envMap, envMapIntensity: 0.35 })), ...LET, cabGlass()),
      faces: indoors(duskOn(new THREE.MeshStandardMaterial({ map: this.page.texture, roughness: 0.6, envMap, envMapIntensity: 0.18 })), ...LET, cabGlass()),
      live: new THREE.MeshBasicMaterial({ map: this.live.texture, toneMapped: false, fog: false }),
      slow: new THREE.MeshBasicMaterial({ map: this.slow.texture, toneMapped: false, fog: false }),
    };
    const add = (g: THREE.BufferGeometry, m: THREE.Material, order = 0) => { const o = new THREE.Mesh(g, m); o.renderOrder = order; this.group.add(o); return o; };
    add(knobs.geometry, this.materials.knobs); add(faces, this.materials.faces);
    add(caps.geometry, new THREE.MeshBasicMaterial({ map: this.page.texture, vertexColors: true, toneMapped: false, fog: false }));
    add(live, this.materials.live); add(slow, this.materials.slow); add(pictures, mirror);
    add(head, new THREE.MeshBasicMaterial({ map: this.live.texture, toneMapped: false, fog: false, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }), 4);
    this.cloth = add(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, transparent: true, opacity: 0.7 }), 5);
    this.cloth.visible = false;
    this.group.add(this.glass.group);
  }

  /** Headlights, and which indicators are alight just now: -1 left, 1 right, 2 both, 0 none. */
  get beam(): number { return this.down.has('cab:flash') ? 2 : this.set.lights; }
  get turning(): number { return this.blink && (this.set.hazard ? 2 : this.set.turn); }
  private get blink(): number { return this.clock % (2 * BLINK) < BLINK ? 1 : 0; }

  // --- the pointer ---

  /** The control under a ray in the world, if nothing solid is in the way. */
  pick(world: THREE.Ray): CabControl | undefined {
    this.group.updateWorldMatrix(true, false);
    const ray = world.clone().applyMatrix4(new THREE.Matrix4().copy(this.group.matrixWorld).invert()), wall = blocked(ray) + 0.02, r = new THREE.Ray(), p = new THREE.Vector3();
    let best = 1, found: { id: string; action: string; label: string; hold?: boolean } | undefined;
    this.boxes.forEach(({ back, box }, i) => {
      r.copy(ray);
      if (ZONES[i].action === 'notch') r.applyMatrix4(move.copy(LEVER).multiply(tilt.makeRotationX(-(this.at.get('lever') ?? 0))).multiply(frame.copy(LEVER).invert())); // it moves
      r.applyMatrix4(back);
      if (!r.intersectBox(box, p) || p.distanceTo(r.origin) > wall) return;
      // The controller stands up in front of what lies beside it, so it is always the one taken.
      const miss = ZONES[i].action === 'notch' ? 0 : Math.hypot(p.x / box.max.x, p.y / box.max.y) / 1.5;
      if (miss < best) { best = miss; found = { id: `zone${i}`, ...pickOf(ZONES[i]) }; }
    });
    CONTROLS.forEach((k, i) => {
      r.copy(ray).applyMatrix4(this.frames[i]);
      if (r.origin.z <= 0 || r.direction.z >= 0) return;
      const limit = k.big ? 0.026 : REACH;
      for (const z of k.kind === 'stick' || k.kind === 'knob' ? [0.004, 0.022, 0.04] : [0.004]) {
        if (z > 0.03 && k.kind === 'knob') continue;
        const t = (z - r.origin.z) / r.direction.z; r.at(t, p);
        const miss = Math.hypot(p.x, p.y) / limit;
        if (miss < best && t < wall) { best = miss; found = { id: k.id, ...side(k, p) }; }
      }
    });
    this.picked = found && { id: found.id, action: found.action };
    return found && { action: found.action, label: found.label, ...(found.hold && { hold: true }) };
  }

  /** Which of the buttons for an action: the one last pointed at, or else the first there is. */
  private idOf(action: string): string | undefined {
    return this.picked?.action === action ? this.picked.id : CONTROLS.find((k) => k.action === action)?.id;
  }

  hover(action: string | undefined): void { this.over = action && this.idOf(action); }

  press(action: string | undefined, down: boolean): void {
    if (action === undefined) { this.down.clear(); return; }
    if (!down) { this.down.delete(action); return; }
    if (this.down.has(action)) return;
    this.down.set(action, this.idOf(action) ?? '');
    const s = this.set, name = action.slice(4);
    if (!action.startsWith('cab:')) return;
    if (name === 'lights') s.lights = (s.lights + 1) % 3;
    else if (name === 'saloon') { s.saloon = (s.saloon + 1) % 3; sl18().material.lit.color.setScalar([0.4, 1, 1.15][s.saloon]); }
    else if (name === 'dim') s.dim = (s.dim + 1) % 4;
    else if (name === 'wiper') this.glass.mode = (this.glass.mode + 1) % 4;
    else if (name === 'washer') this.glass.wash();
    else if (name === 'turn:left' || name === 'turn:right') { const to = name === 'turn:left' ? -1 : 1; s.turn = s.turn === to ? 0 : to; this.clock = 0; }
    else if (name === 'power') this.raising = 3;
    else if (name === 'view') s.stopView = !s.stopView;
    else if (name in s) { const k = name as 'hazard'; s[k] = !s[k]; if (k === 'hazard') this.clock = 0; }
    this.glass.heated = s.defrost || s.fan;
  }

  // --- every frame ---

  /** All that goes on while nobody is in the cab to look. */
  tick(dt: number): void { this.clock += dt; this.raising = Math.max(0, this.raising - dt); }

  update(tram: Tram, shown: Shown, stopRequest: boolean, dt: number): void {
    const s = this.set, held = new Set(this.down.values()), test = this.down.has('cab:test'), { knobs, caps } = this.parts, closed = shut(tram);
    this.tick(dt);
    this.glass.update(tram.weather, dt);

    // Lamps, as in the real cab.
    const fast = this.clock % 0.5 < 0.25, releasing = tram.doorsOpen && (tram.doors ?? 1) < 1 ? fast : tram.doorsOpen, stopped = danger(tram);
    const on: Record<string, boolean> = {
      frontLeft: s.frontLeft, frontRight: s.frontRight, fan: s.fan, light: !s.light, power: this.raising > 0 ? fast : true, defrost: s.defrost,
      tcu: tram.slipping && fast, traction: closed && !stopped, brake: (tram.holding ?? tram.v === 0) || tram.notch < 0 || stopped, stop: stopRequest && closed,
      hazard: s.hazard && !!this.blink, washer: held.has('washer'), override: s.override, pointsLeft: !!shown.points && !shown.points.locked && (shown.points.right || fast), pointsRight: !!shown.points && !shown.points.locked && (!shown.points.right || fast),
      pa: held.has('pa'), radio: held.has('radio'), horn: held.has('horn'), boost: tram.boost, doorsLeft: shown.doorSide < 0 && releasing, doorsRight: shown.doorSide > 0 && releasing,
      doorsOpen: tram.doorsOpen, doorsClose: closed, flash: held.has('flash'), sand: !!tram.sanding,
    };
    const day = { clear: 0.82, rain: 0.68, snow: 0.76 }[tram.weather];
    PRINTED.forEach((k, i) => {
      const glow = test || !!on[k.id];
      if (this.lit.get(k.id) !== glow) {
        const [a, , , b] = uv(capRect(i, false), PAGE), [c, , , d] = uv(capRect(i, true), PAGE);
        this.lit.set(k.id, glow); caps.print(k.id, glow ? c - a : 0, glow ? d - b : 0);
      }
      this.shine(caps, k.id, glow || this.over === k.id ? 1 : day);
      if (k.kind === 'cap' && this.ease(k.id, held.has(k.id) || (k.id === 'light' && s.light) || (k.id === 'hazard' && s.hazard) ? 1 : 0, dt * 18)) caps.place(k.id, move.makeTranslation(0, 0, -0.0034 * this.at.get(k.id)!));
    });

    // Switches and levers.
    const turns: Record<string, number> = {
      blind: held.has('blind') ? (s.blind ? -0.8 : 0.8) : 0, saloon: [-0.8, 0, 0.8][s.saloon], dim: 2 - s.dim * 1.2, side: shown.doorSide > 0 ? 0 : -0.7, lights: [0, 0.82, 1.47][s.lights],
      wiper: [0, 0.8, 1.57, 2.36][this.glass.mode], key: 1.57, direction: 0, heater: 0,
    };
    for (const k of CONTROLS) if (k.kind === 'knob') {
      if (this.ease(k.id, turns[k.id], dt * 14)) knobs.place(k.id, move.makeRotationZ(-this.at.get(k.id)!));
      this.shine(knobs, k.id, this.over === k.id ? 2.4 : 1);
    }
    if (this.ease('turn', s.turn, dt * 14)) knobs.place('turn', move.makeRotationY(this.at.get('turn')! * 0.42));
    if (this.ease('bell', this.down.has('bell:fast') ? 1 : held.has('bell') ? -1 : 0, dt * 18)) knobs.place('bell', move.makeRotationX(this.at.get('bell')! * 0.4));
    for (const id of ['turn', 'bell']) this.shine(knobs, id, this.over === id ? 2.4 : 1);
    if (this.ease('lever', tram.farebrems ? 0.95 : tram.notch * -0.14, dt * 14)) knobs.place('lever', move.makeRotationX(this.at.get('lever')!));
    if (this.ease('stop', tram.emergency ? 1 : 0, dt * 20)) knobs.place('stop', move.makeTranslation(0, 0, -0.013 * this.at.get('stop')!));
    ZONES.forEach((z, i) => { if (z.action === 'notch') this.shine(knobs, 'lever', this.over === `zone${i}` ? 1.8 : 1); if (z.action === 'Space') this.shine(knobs, 'stop', this.over === `zone${i}` ? 1.35 : 1); });
    this.shine(knobs, 'lamp', s.light ? 1.6 : 0.7);
    if (this.ease('cloth', s.blind ? 1 : 0, dt * 2.2)) {
      const t = this.at.get('cloth')!; this.cloth.visible = t > 0.02;
      if (this.cloth.visible) { this.cloth.geometry.dispose(); this.cloth.geometry = blindGeometry(t); }
    }
    // The ceiling light warms the whole cab; without it the light is what the weather gives.
    const lamp = s.light ? 1.5 : 1;
    for (const m of [this.materials.knobs, this.materials.faces, sl18().material.trim]) m.color.setRGB(lamp, lamp * (s.light ? 0.97 : 1), lamp * (s.light ? 0.91 : 1));
    const bright = [1, 0.75, 0.5, 0.3][s.dim]; this.materials.live.color.setScalar(bright * (1 - 0.25 * dark.value)); this.materials.slow.color.setScalar(bright * (1 - 0.5 * dark.value)); // no glare at night

    // Screens, only when something on them has changed.
    const extras: Extras = { stopView: s.stopView, high: this.beam === 2, indicator: s.hazard ? 2 : s.turn, blink: !!this.blink, pantograph: !this.raising, talking: held.has('radio') };
    const { points } = shown, key = [Math.round(tram.kmh), Math.round(tram.s / 10), Math.round(tram.effort * 8), tram.notch, tram.emergency, tram.farebrems, tram.slipping, tram.sanding, tram.doorsOpen, Math.round((tram.doors ?? 0) * 8), tram.passengers,
      shown.limit, shown.road, shown.doorSide, shown.line, shown.text, points?.right, points?.locked, shown.trip?.stops[0]?.name, s.stopView, extras.high, extras.indicator, extras.indicator && extras.blink, extras.pantograph, Math.floor(Date.now() / 60000)].join('|');
    if (key !== this.liveKey) { this.liveKey = key; paintLive(this.live.c, tram, shown, extras); this.live.texture.needsUpdate = true; }
    const slow = slowKey(tram, shown, extras);
    if (slow !== this.slowKey) { this.slowKey = slow; paintSlow(this.slow.c, tram, shown, extras); this.slow.texture.needsUpdate = true; }
  }

  /** Moves a value towards its goal; false once it rests there. */
  private ease(id: string, goal: number, by: number): boolean {
    const now = this.at.get(id);
    if (now === goal) return false;
    const next = now === undefined || Math.abs(goal - now) < 0.004 ? goal : now + (goal - now) * Math.min(1, by);
    this.at.set(id, next);
    return true;
  }
  private shine(rig: { colour(id: string, k: number): void }, id: string, k: number): void {
    if (this.bright.get(id) !== k) { this.bright.set(id, k); rig.colour(id, k); }
  }
}

const move = new THREE.Matrix4(), tilt = new THREE.Matrix4(), frame = new THREE.Matrix4();
const pickOf = ({ action, label, hold }: CabControl) => ({ action, label, hold });
/** Levers do one thing each way: the indicators sideways, the bell forward and back. */
function side(k: Control, p: THREE.Vector3): CabControl {
  if (k.id === 'turn') return p.x < 0 ? { action: 'cab:turn:left', label: 'Retningslys: indicators left' } : { action: 'cab:turn:right', label: 'Retningslys: indicators right' };
  if (k.id === 'bell' && p.y < -0.002) return { action: 'bell:fast', label: 'Varselbjelle: bell, quick strokes' };
  return pickOf(k);
}
