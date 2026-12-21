import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Aboard } from '../src/car/aboard';
import { Walker } from '../src/car/walker';
import { Vehicle } from '../src/vehicle';
import { Desk } from '../src/vehicle/old/controls';
import { drawnAs, KINDS } from '../src/vehicle/kinds';
import { widthAt } from '../src/vehicle/old/body';
import { SHUNT_DESK, SHUNT_DESK_FIRST } from '../src/vehicle/sl79/rear';
import { NOSE, ROWS } from '../src/vehicle/sl79/nose';
import { CEILING, FLOOR, LENGTH, SECTIONS, sideAt } from '../src/vehicle/sl79/plan';
import { SHUNTING, Tram } from '../src/sim/tram';
import type { Pose, RailView } from '../src/sim/types';

/** Straight and level, the odometer running towards -z; or the same track the other way round, as after changing ends. */
const P = (s: number, way = 1): Pose => ({ x: 0, y: 0, z: -s * way, dx: 0, dz: -way });
const flat: RailView = { pose: (s) => P(s), height: () => 0, grade: () => 0, curvature: () => 0, limit: () => 99, limitOver: () => 99, nextLimit: () => undefined, end: 1e9 };
const sl79 = KINDS.sl79;
type Parts = { knobs: { geometry: THREE.BufferGeometry }; caps: { geometry: THREE.BufferGeometry }; faces: THREE.BufferGeometry };
/** What a desk keeps to itself. */
const open = (d: unknown) => d as { parts: Parts; frames: THREE.Matrix4[]; zones: { action: string; m: THREE.Matrix4 }[]; plan: { items: { action: string }[] }; pick(r: THREE.Ray): { action: string } | undefined };

describe('the SL79 driven from the back', () => {
  beforeAll(() => {
    const pen: object = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => pen), set: () => true });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen, width: 1, height: 1 }) });
  });
  afterAll(() => vi.unstubAllGlobals());

  it('stays where it stands when the ends are changed, and puts the driver at the desk at the back, looking out of the rear window', () => {
    let way = 1, K = 0;
    const v = new Vehicle({ pose: (s) => (way > 0 ? P(s) : P(K - s)) }, sl79), tram = new Tram(flat, 'clear', sl79.drive), eye = new THREE.Vector3(), ahead = new THREE.Vector3();
    tram.s = 100;
    v.update(tram, 50, true, 0.02);
    const before = v.lie, look = () => { v.cab.updateMatrixWorld(true); v.cab.getWorldPosition(eye); v.cab.getWorldDirection(ahead).negate(); };
    look();
    expect(eye.x).toBeCloseTo(sl79.plan.eye[0], 5); expect(eye.z).toBeCloseTo(-(100 - sl79.plan.eye[1]), 5); expect(ahead.z).toBeCloseTo(-1, 5);
    // What changing ends does on the track: the odometer runs the other way, and the front of the tram is what was its rear.
    way = -1; K = 100 - LENGTH + 50; tram.s = 50; tram.rear = true;
    v.update(tram, 50, true, 0.02);
    expect(v.rear).toBe(true);
    v.lie.forEach((f, i) => { expect(f.x).toBeCloseTo(before[i].x, 6); expect(f.z).toBeCloseTo(before[i].z, 6); expect(Math.cos(f.yaw - before[i].yaw)).toBeCloseTo(1, 6); });
    look();
    const [x, d] = sl79.plan.shunt!;
    expect(eye.x).toBeCloseTo(x, 5); expect(eye.z).toBeCloseTo(-(100 - d), 5); expect(ahead.z).toBeCloseTo(1, 5); // to the right of the middle, seen from the front, and facing back
    expect(d).toBeGreaterThan(SECTIONS[1].from); expect(LENGTH - d).toBeGreaterThan(0.9); expect(Math.abs(x)).toBeLessThan(sideAt(LENGTH - d) - 0.3);
    expect(v.beam).toBe(0); // there are no headlights at this end
    // And back to the front cab.
    way = 1; tram.s = 100; tram.rear = false;
    v.update(tram, 50, true, 0.02); look();
    expect(eye.z).toBeCloseTo(-(100 - sl79.plan.eye[1]), 5); expect(ahead.z).toBeCloseTo(-1, 5);
  });

  it('is never laid the other way round for a tram with cabs at both ends', () => {
    for (const k of [KINDS.sl18, KINDS.sl95]) {
      const v = new Vehicle({ pose: (s) => P(s) }, k), tram = new Tram(flat, 'clear', k.drive);
      tram.s = 80; tram.rear = true; v.update(tram, 50, false, 0.02);
      expect(v.rear).toBe(false); expect(v.behind(3)).toBe(3);
    }
  });

  it('only shunts from there: power takes it no faster than walking pace and a little, and the brake stops it', () => {
    const t = new Tram(flat, 'clear', sl79.drive);
    t.rear = true; t.setNotch(5);
    for (let i = 0; i < 60 * 40; i++) t.step(1 / 60);
    expect(t.kmh).toBeGreaterThan(13); expect(t.kmh).toBeLessThan(SHUNTING * 3.6 + 2.5); // cut 1 km/h above, and it takes a moment to let go
    t.setNotch(-5); for (let i = 0; i < 60 * 10; i++) t.step(1 / 60);
    expect(t.v).toBe(0);
    t.park(0); expect(t.rear).toBe(false); // put somewhere else, it is driven from the front again
  });

  it.each([['now', SHUNT_DESK], ['in 1982', SHUNT_DESK_FIRST]] as const)('has a desk %s whose every control can be pointed at from where one stands, the controller among them', (_, plan) => {
    const desk = open(new Desk(plan, new THREE.MeshBasicMaterial()));
    const eye = new THREE.Vector3(0, 2.2, 0), at = (m: THREE.Matrix4) => new THREE.Vector3().setFromMatrixPosition(m), pick = (to: THREE.Vector3) => desk.pick(new THREE.Ray(eye, to.sub(eye).normalize()))?.action;
    const wrong = [...desk.plan.items.map((c, i) => [c.action, pick(at(desk.frames[i].clone().invert()))]), ...desk.zones.map((z) => [z.action, pick(at(z.m))])].filter(([a, b]) => a !== b);
    expect(wrong).toEqual([]);
    const actions = new Set(desk.zones.map((z) => z.action).concat(desk.plan.items.map((c) => c.action)));
    for (const a of ['notch', 'Space', 'KeyX', 'KeyR', 'KeyB', 'horn', 'cab:hazard', 'cab:turn:left', 'cab:turn:right', 'doors:open', 'doors:close', 'doors:left']) expect(actions.has(a), a).toBe(true);
  });

  it('has its desk inside the rear section, clear of its sides, its end, the floor and the ceiling', () => {
    const desk = open(sl79.shunt!(new THREE.MeshBasicMaterial())), [ex, ed] = SHUNT_DESK.eye, out: string[] = [], v = new THREE.Vector3();
    /** How far back from the end the skin is at this height and so far out from the middle. */
    const end = (x: number, y: number) => { for (let s = 0; s < 1.2; s += 0.005) { const p = NOSE.skin(s, y); if (p.x >= x) return p.z; } return Infinity; };
    for (const g of [desk.parts.knobs.geometry, desk.parts.caps.geometry, desk.parts.faces]) {
      const a = g.attributes.position;
      for (let i = 0; i < a.count; i++) {
        v.fromBufferAttribute(a, i);
        const x = Math.abs(v.x + ex), back = v.z + ed, y = v.y; // as seen from the rear end
        if (y > CEILING - 0.05) continue; // the lamp over the desk
        if (LENGTH - back < SECTIONS[1].from + 1 || y < FLOOR - 0.01) out.push(`not in the rear section ${v.toArray()}`);
        if (x > sideAt(back) * widthAt(ROWS, Math.min(3, Math.max(0.3, y))) - 0.04) out.push(`through the side ${v.toArray()}`);
        if (back < end(x, y) + 0.03) out.push(`through the end ${v.toArray()}`);
      }
    }
    expect(out.slice(0, 5)).toEqual([]);
  });

  it('takes one from the desk at the back into the saloon, and back to it', () => {
    const tram = new Aboard(sl79.plan), w = new Walker({ height: () => 1.98, touch: () => undefined });
    w.tram = tram;
    tram.stand((b) => P(100 - (LENGTH - b)), 1, 0);
    tram.rise(w, true);
    expect(tram.inside).toBe(true); expect(tram.back).toBeCloseTo(sl79.plan.shunt![1], 6);
    expect(tram.atCab(w, true)).toBe(false); // looking into the saloon
    w.yaw += Math.PI; expect(tram.atCab(w, true)).toBe(true); expect(tram.atCab(w)).toBe(false);
  });

  it('is the same desk for the first coat, and for the Christmas tram', () => {
    expect(drawnAs('original79').plan.shunt).toEqual(sl79.plan.shunt); expect(drawnAs('original79').shunt).toBeDefined(); expect(drawnAs('christmas79').shunt).toBeDefined();
  });
});
