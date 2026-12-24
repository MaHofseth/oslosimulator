import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { nameOf, typeOf, VEHICLES } from '../src/livery';
import { Vehicle } from '../src/vehicle';
import { drawnAs, KINDS } from '../src/vehicle/kinds';
import { frames, lay } from '../src/vehicle/plan';
import { voiceOf } from '../src/vehicle/voice';
import { MX3000 } from '../src/sim/drives';
import { Service } from '../src/sim/service';
import { Tram } from '../src/sim/tram';
import type { Mode, Pose, RailView } from '../src/sim/types';
import { toyNetwork } from './sim-shared';
import { DESK } from '../src/vehicle/mx3000/desk';
import { CENTRE, MASK, NOSE, SCREEN, SIDE } from '../src/vehicle/mx3000/nose';
import { HALF } from '../src/vehicle/mx3000/plan';
import { BACK, light } from '../src/vehicle/mx3000/layout';
import { past } from '../src/vehicle/old/shell';

const mx = KINDS.mx3000;
const flat: RailView = { pose: (s) => ({ x: 0, y: 0, z: -s, dx: 0, dz: -1 }), height: () => 0, grade: () => 0, curvature: () => 0, limit: () => 99, limitOver: () => 99, nextLimit: () => undefined, end: 1e9 };
const run = (t: Tram, until: () => boolean, max = 300) => { let s = 0; for (; !until() && s < max; s += 1 / 60) t.step(1 / 60); return s; };

describe('the MX3000', () => {
  beforeAll(() => {
    const pen: object = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => pen), set: () => true });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen, width: 1, height: 1 }) });
  });
  afterAll(() => vi.unstubAllGlobals());
  it('is on the start menu in Ruter\'s paint only (the user took the white Original away), with nothing said under its name (the user took the note away)', () => {
    const v = VEHICLES.find((e) => e.id === 'mx3000')!;
    expect(v.skins.map((s) => s.id)).toEqual(['mx3000']); expect(nameOf('mx3000')).toBe('MX3000');
    expect(typeOf('mx3000')).toBe('mx3000'); expect(drawnAs('mx3000')).toBe(mx);
    expect(v.note).toBeUndefined();
    expect(mx.arm).toBeUndefined(); // it takes its power from a third rail
  });

  it('is a box: upright sides up to a tight roof edge, and a front flat across with tight corners, upright but for a slight lean back', () => {
    for (const [y, w] of SIDE) { if (y > 1.1 && y < 3.37) expect(w, `${y}`).toBeGreaterThan(0.99); if (w < 0.85 && y > 1) expect(y).toBeGreaterThan(3.6); }
    const at = (s: number, y: number) => NOSE.skin(s, y);
    expect(at(1.2, 2).z - at(0, 2).z).toBeLessThan(0.03); // flat across
    expect(at(NOSE.round(0.4), 2).x).toBeCloseTo(HALF, 2); // round the corner within 0.4 m
    expect(at(0, MASK.y[1]).z - at(0, MASK.y[0]).z).toBeLessThan(0.2);
    // The three windows in the mask, and the cab's openings are the same ones.
    expect(DESK.panes.slice(0, 3).map((p) => p.y[1])).toEqual([CENTRE.y[1], SCREEN.y[1], SCREEN.y[1]]);
    for (const { s, y } of DESK.panes.slice(0, 3)) { expect(Math.max(...s.map(Math.abs))).toBeLessThan(MASK.s); expect(y[0]).toBeGreaterThan(MASK.y[0]); expect(y[1]).toBeLessThan(MASK.y[1]); }
  });

  it('pulls away, keeps to 70 km/h and stops as the real one does, and harder in an emergency', () => {
    const t = new Tram(flat, 'clear', mx.drive); t.passengers = 120; t.setNotch(5);
    const to50 = run(t, () => t.kmh >= 50); expect(to50).toBeGreaterThan(10); expect(to50).toBeLessThan(18); // about 1.2 m/s² at first, less as it gets faster
    run(t, () => false, 60); expect(t.kmh).toBeGreaterThan(67); expect(t.kmh).toBeLessThan(72);
    const from = t.s, v = t.v; t.setNotch(-5); run(t, () => t.v === 0);
    expect(t.s - from).toBeGreaterThan((v * v) / (2 * 1.35)); expect(t.s - from).toBeLessThan((v * v) / (2 * 1.0)); // service brake about 1.2 m/s²
    t.setNotch(5); run(t, () => t.kmh >= 50); const there = t.s, w = t.v; t.emergency = true; run(t, () => t.v === 0);
    expect(t.s - there).toBeLessThan((w * w) / (2 * 1.5));
    expect([MX3000.emptyMass, MX3000.length, MX3000.capacity]).toEqual([98_000, 54.34, 493]);
  });

  it('changes ends where it stands, and is then driven from the cab at the other end, laid just as before', () => {
    const FREE: Mode = { kind: 'free', depot: 'holtet' }, service = new Service(toyNetwork(), FREE, 'clear', () => 0.5, mx.drive), { tram, path } = service;
    tram.s = 300; path.advance(tram.s);
    const front = path.pose(300), rear = path.pose(300 - mx.plan.length);
    expect(service.changeEnds()).toBe(true);
    const now = path.pose(tram.s), tail = path.pose(tram.s - mx.plan.length);
    expect(Math.hypot(now.x - rear.x, now.z - rear.z)).toBeLessThan(1e-6); expect(Math.hypot(tail.x - front.x, tail.z - front.z)).toBeLessThan(1e-6);
    // The same three cars on the same rails, each now looking the other way; the driver sits in the other cab, looking out ahead.
    const a = new Vehicle({ pose: (b) => ({ x: 0, y: 0, z: -b, dx: 0, dz: -1 }) }, mx), b = new Vehicle({ pose: (q) => ({ x: 0, y: 0, z: q - 100, dx: 0, dz: 1 }) }, mx);
    const ta = new Tram(flat, 'clear', mx.drive), tb = new Tram(flat, 'clear', mx.drive); ta.s = 100; tb.s = 54.34; tb.rear = true;
    a.update(ta, 50, true, 0.02); b.update(tb, 50, true, 0.02);
    expect(b.rear).toBe(false);
    a.lie.forEach((f, i) => { const g = b.lie[2 - i]; expect(g.z).toBeCloseTo(f.z, 6); expect(Math.cos(g.yaw - f.yaw)).toBeCloseTo(-1, 6); });
    const eye = new THREE.Vector3(), ahead = new THREE.Vector3();
    b.cab.updateMatrixWorld(true); b.cab.getWorldPosition(eye); b.cab.getWorldDirection(ahead).negate();
    expect(eye.z).toBeCloseTo(-100 + mx.plan.length - mx.plan.eye[1], 5); expect(ahead.z).toBeCloseTo(1, 5);
  });

  it('swings out in the tightest bend no more than the shape of its cars makes it, about a metre more than an SL18', () => {
    // Its cars are 18 m long on bogies 12.6 m apart, made for curves of 100 m and more: in one of 18 m its middles hang in and its
    // ends out. What any rigid box of that size would do is the bound, and the SL18 is said beside it.
    const R = 18, pose = (b: number): Pose => ({ x: R * Math.cos(b / R), y: 0, z: R * Math.sin(b / R), dx: Math.sin(b / R), dz: -Math.cos(b / R) });
    const swing = ({ plan, model }: typeof mx) => {
      const lies = frames(plan); lay(pose, lies, plan); let out = 0, inward = 0;
      model().parts.forEach((p, i) => {
        const a = p.paint.attributes.position, f = lies[i], sin = Math.sin(f.yaw), cos = Math.cos(f.yaw), t = p.turned ? -1 : 1;
        for (let j = 0; j < a.count; j++) { const x = a.getX(j) * t, z = a.getZ(j) * t; if (Math.abs(x) > plan.half + 0.01) continue; const r = Math.hypot(f.x + cos * x + sin * z, f.z - sin * x + cos * z) - R; out = Math.max(out, r); inward = Math.min(inward, r); }
      });
      return [out, -inward];
    };
    const [out, inward] = swing(mx), [out18, in18] = swing(KINDS.sl18), half = mx.plan.half, a = 6.3, l = (mx.plan.sections[0].to - mx.plan.sections[0].from) / 2, c = Math.sqrt(R * R - a * a);
    if (process.env.SIM_REPORT) console.log('MX3000', out.toFixed(2), inward.toFixed(2), 'SL18', out18.toFixed(2), in18.toFixed(2));
    expect(inward).toBeLessThan(R - c + half + 0.05); expect(out).toBeLessThan(Math.hypot(c + half, l) - R + 0.05);
    expect(Math.max(out, inward) - Math.max(out18, in18)).toBeLessThan(1.15);
  });

  it('has a cab laid out as the real one: a screen console to the right, two monitors high in the corner, a joystick at the left hand', () => {
    const eye = new THREE.Vector3(0, 2.2, 0), place = (m: THREE.Matrix4) => new THREE.Vector3().setFromMatrixPosition(m), facing = (m: THREE.Matrix4) => new THREE.Vector3(0, 0, 1).transformDirection(m);
    // The big screen is on the right console's face, turned to the driver; the speed is on it, not on a speedometer of its own.
    const screen = DESK.added!, at = place(screen.m);
    expect(at.x).toBeGreaterThan(0.3); expect(screen.w).toBeGreaterThan(0.22); expect(DESK.screen).toBeDefined(); expect(DESK.gauges.some((g) => g.show === 'speed')).toBe(false);
    expect(facing(screen.m).dot(eye.clone().sub(at).normalize())).toBeGreaterThan(0.7);
    // Two monitors one above the other, high to the front right, turned to the seat, and inside the body.
    const [top, low] = DESK.monitors!.map((s) => place(s.m));
    expect(top.y - low.y).toBeGreaterThan(DESK.monitors![0].h); expect(top.distanceTo(low)).toBeLessThan(0.3);
    for (const s of DESK.monitors!) { const p = place(s.m); expect(p.x).toBeGreaterThan(0.9); expect(p.y).toBeGreaterThan(2.3); expect(p.z).toBeLessThan(-0.5); expect(past(DESK, p)).toBeLessThan(0); expect(facing(s.m).dot(eye.clone().sub(p).normalize())).toBeGreaterThan(0.8); }
    // The joystick stands at the left of the seat, the box of buttons at its right; the lamps and buttons are round.
    expect(DESK.grip).toBe(true); expect(DESK.pivot.x).toBeLessThan(-0.25); expect(DESK.pivot.x).toBeGreaterThan(-0.5); expect(place(DESK.faces.box.m).x).toBeGreaterThan(0.25);
    expect(DESK.items.filter((k) => k.kind !== 'switch' && k.id !== 'boost').every((k) => k.round)).toBe(true);
    // The same controls as before, by the same names, so that everything works as it did.
    const ids = new Set(DESK.items.map((k) => k.id));
    for (const id of ['dead', 'tcu', 'brake', 'pointsLit', 'high', 'traction', 'stop', 'doorsLit', 'sos', 'lights', 'saloon', 'wiper', 'washer', 'defrost', 'fan', 'light', 'test', 'power', 'shutdown', 'key', 'hazard', 'doorsLeft', 'doorsOpen', 'blind', 'dim', 'doorsRight', 'doorsClose', 'door1', 'horn', 'bell', 'bellFast', 'flash', 'sand', 'pa', 'outside', 'radio', 'intercom', 'steps', 'park', 'auto', 'sound', 'boost']) expect(ids.has(id), id).toBe(true);
  });

  it('has a cab lit by the scene and shaded: darker low down, at the back and in the corners, with only screens and lamps glowing', () => {
    const up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(1, 0, 0), at = (x: number, y: number, z: number, n = side) => light(new THREE.Vector3(x, y, z), n);
    expect(at(-1.45, 1.2, BACK - 0.05)).toBeLessThan(at(-1.45, 2.6, -0.8) * 0.5); // low in a back corner, and high by the windscreen
    expect(at(0, 1.13, 0.6, up)).toBeLessThan(at(0, 1.13, -0.2, up)); // the floor under the seat's back
    expect(at(-1.0, 1.13, -0.6, up)).toBeLessThan(at(0, 1.13, -0.6, up)); // beside the left console
    // The shell's colours change across the floor, and its material and the desk's are lit, with less of the sun as under a roof.
    const m = mx.model(), trim = m.trim, pos = trim.attributes.position, col = trim.attributes.color, floor: number[] = [];
    for (let i = 0; i < pos.count; i++) if (Math.abs(pos.getY(i) - 1.12) < 0.002 && Math.abs(pos.getX(i)) < 1.4) floor.push(col.getX(i));
    expect(Math.min(...floor) / Math.max(...floor)).toBeLessThan(0.6);
    expect(m.material.trim).toBeInstanceOf(THREE.MeshStandardMaterial); expect(m.material.trim.customProgramCacheKey()).toMatch(/indoors/);
    const desk = mx.desk!(new THREE.MeshBasicMaterial()) as unknown as { materials: Record<string, THREE.Material> };
    for (const k of ['knobs', 'faces'] as const) { expect(desk.materials[k]).toBeInstanceOf(THREE.MeshStandardMaterial); expect(desk.materials[k].customProgramCacheKey()).toMatch(/indoors/); }
  });

  it('has a horn on the button of the bell, and sings as its inverters do', () => {
    const v = voiceOf(mx.drive);
    expect(v.horn).toHaveLength(2); expect(v.horn![0]).toBeGreaterThan(v.horn![1]);
    // The strongest tone: steady while it pulls away, then lower, and climbing with the speed.
    const best = (at: number) => [...v.tones(at, 1)].sort((a, b) => b[1] - a[1])[0][0], [slow, mid, top] = [0.5, 8, 19].map(best);
    expect(slow).toBeCloseTo(1100, 0); expect(best(4)).toBe(slow); expect(mid).toBeLessThan(slow); expect(top).toBeGreaterThan(mid * 2);
    expect(v.rest.level).toBeGreaterThan(0); // the fans run also when it stands
  });
});
