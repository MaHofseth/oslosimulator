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

const mx = KINDS.mx3000;
const flat: RailView = { pose: (s) => ({ x: 0, y: 0, z: -s, dx: 0, dz: -1 }), height: () => 0, grade: () => 0, curvature: () => 0, limit: () => 99, limitOver: () => 99, nextLimit: () => undefined, end: 1e9 };
const run = (t: Tram, until: () => boolean, max = 300) => { let s = 0; for (; !until() && s < max; s += 1 / 60) t.step(1 / 60); return s; };

describe('the MX3000', () => {
  beforeAll(() => {
    const pen: object = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => pen), set: () => true });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen, width: 1, height: 1 }) });
  });
  afterAll(() => vi.unstubAllGlobals());
  it('is on the start menu, in one paint, with a word on why it is odd here', () => {
    const v = VEHICLES.find((e) => e.id === 'mx3000')!;
    expect(v.skins.map((s) => s.id)).toEqual(['mx3000']); expect(nameOf('mx3000')).toBe('MX3000');
    expect(typeOf('mx3000')).toBe('mx3000'); expect(drawnAs('mx3000')).toBe(mx);
    expect(v.note!.length).toBeLessThan(70); expect(v.note).toMatch(/pantograph/);
    expect(mx.arm).toBeUndefined(); // it takes its power from a third rail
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

  it('has a horn on the button of the bell, and whines as an IGBT inverter does', () => {
    const v = voiceOf(mx.drive);
    expect(v.horn).toHaveLength(2); expect(v.horn![0]).toBeGreaterThan(v.horn![1]);
    const [slow] = v.whine!(0.5, 1), [mid] = v.whine!(8, 1), [top] = v.whine!(19, 1); expect(mid).toBeGreaterThan(slow * 0.6); expect(top).toBeGreaterThan(mid);
    expect(v.growl!(0, 0)[1]).toBeGreaterThan(0); // the fans run also when it stands
  });
});
