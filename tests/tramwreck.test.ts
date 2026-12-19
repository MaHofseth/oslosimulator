import { describe, expect, it } from 'vitest';
import { Car, IDLE } from '../src/car/physics';
import { TRAM, Tram } from '../src/sim/tram';
import type { RailView } from '../src/sim/types';
import { TramWreck } from '../src/world/tramwreck';

describe('a tram blown up', () => {
  it('flies high, comes apart, and every piece explodes once and above the ground', () => {
    const w = new TramWreck([0, 8, 16, 24, 32].map((z) => ({ x: 0, y: 5, z, yaw: 0 })), { x: 0, z: 0, vx: 0, vz: 10 });
    let top = 0, bangs = 0;
    for (let t = 0; t < 5; t += 0.05) { w.step(0.05, () => 5, (p) => { bangs++; expect(p.y).toBeGreaterThanOrEqual(5); }); for (const p of w.pieces) top = Math.max(top, p.y); }
    expect(top).toBeGreaterThan(10); expect(bangs).toBe(5); expect(w.over).toBe(true);
  });
});
describe('the super brake', () => {
  const flat: RailView = { pose: (s) => ({ x: s, y: 0, z: 0, dx: 1, dz: 0 }), height: () => 0, grade: () => 0, curvature: () => 0, limit: () => 50, limitOver: () => 50, nextLimit: () => undefined, end: 1e5 };
  it('stops the tram from 200 km/h within 100 m, in snow too, and wins over the boost', () => {
    for (const weather of ['clear', 'snow'] as const) {
      const t = new Tram(flat, weather); t.s = 100; t.v = TRAM.boostTop; t.setNotch(0); t.boost = t.superbrake = true;
      for (let i = 0; i < 300; i++) t.step(1 / 60);
      expect(t.v).toBe(0); expect(t.s).toBeLessThan(200);
    }
  });
  it('stops the van as well, and does not send it backwards', () => {
    const c = new Car({ height: () => 0, touch: () => undefined }); c.place(0, 0, 0, 0); c.vz = -40;
    let far = 0;
    for (let i = 0; i < 180; i++) { c.step(1 / 60, { ...IDLE, gas: c.along > 0.4 ? -1 : 0, boost: true, handbrake: c.along <= 0.4 }); far = Math.max(far, -c.z); if (c.along <= 0.4) break; }
    expect(far).toBeLessThan(70);
  });
});
