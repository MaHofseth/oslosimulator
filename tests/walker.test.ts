import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Aboard } from '../src/car/aboard';
import { HALF_TRAM } from '../src/car/around';
import { CityGround } from '../src/car/ground';
import type { Ground } from '../src/car/physics';
import { Walls } from '../src/car/walls';
import { Footing, WALK, Walker } from '../src/car/walker';
import type { NetworkData } from '../src/map';
import { ARMFUL, Sale } from '../src/shop/sale';
import { Network } from '../src/sim/network';
import { Service } from '../src/sim/service';
import { DOORS } from '../src/vehicle/plan';
import { CLERK, DOOR, FURNITURE, ORIGIN, PAVEMENT, ROOM, toMap, toPlace } from '../src/world/areas/bigdipper/place';
import { layout } from '../src/world/stops/layout';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const go = { ahead: 1, side: 0, run: false }, run = { ...go, run: true };
const walk = (w: Walker, c = go, seconds = 3, dt = 0.05) => { for (let t = 0; t < seconds; t += dt) w.step(dt, c); return w; };
const on = (walls: Walls, height: Ground['height'] = () => 1): Ground => ({ height, touch: (...a) => walls.touch(...a) });

describe('on foot', () => {
  it('walks the way it looks, runs faster, and stops', () => {
    const w = new Walker(on(new Walls())); w.place(0, 1, 0, 0);
    walk(w);
    expect(w.z).toBeLessThan(-WALK.speed * 2.5); expect(Math.abs(w.x)).toBeLessThan(1e-6);
    const z = w.z; walk(w, run); expect(z - w.z).toBeGreaterThan(WALK.run * 2.5);
    walk(w, { ...go, ahead: 0 }, 1); expect(w.speed).toBe(0);
    w.place(0, 1, 0, 0); walk(w, { ahead: 0, side: 1, run: false }); expect(w.x).toBeGreaterThan(4); // to the right is east when looking north
  });
  it('never gets through a wall, at any angle, even running with a slow computer', () => {
    for (let i = 0; i < 32; i++) {
      const walls = new Walls(); for (const [a, b, c, d] of [[-9, -5, 9, -5], [9, -5, 9, 9], [9, 9, -9, 9], [-9, 9, -9, -5]]) walls.add('w', a, b, c, d, 0, 4);
      const w = new Walker(on(walls)); w.place(0, 1, 0, (i / 32) * Math.PI * 2);
      walk(w, run, 8, 0.1);
      expect(Math.abs(w.x)).toBeLessThan(9); expect(w.z).toBeGreaterThan(-5); expect(w.z).toBeLessThan(9);
    }
  });
  it('cannot press itself into the side of the van anywhere along it', () => {
    const van = { x: 0, z: 0, dx: 0, dz: -1 }, w = new Walker(on(new Walls()));
    for (let z = -1.4; z <= 1.4; z += 0.2) {
      w.place(3, 1, z, Math.PI / 2);
      for (let t = 0; t < 3; t += 0.05) { w.step(0.05, run); w.avoid(van, 1.48, 1.25); }
      expect(w.x).toBeGreaterThan(1.24);
    }
  });
  it('goes through the door of Big Dipper, along its aisles and to the till, but not into the furniture', () => {
    const walls = new Walls(), wall = (a: number, b: number, c: number, d: number) => { const p = toMap(a, b), q = toMap(c, d); walls.add('shop', p.x, p.z, q.x, q.z, 10, 20); };
    wall(0, 0, DOOR[0], 0); wall(DOOR[1], 0, 9.25, 0); wall(ROOM.u0, 0, ROOM.u0, ROOM.v1); wall(ROOM.u1, 0, ROOM.u1, ROOM.v1); wall(ROOM.u0, ROOM.v1, ROOM.u1, ROOM.v1);
    for (const [a, b, c, d] of Object.values(FURNITURE)) { wall(a, b, c, b); wall(c, b, c, d); wall(c, d, a, d); wall(a, d, a, b); }
    const floor = (x: number, z: number) => { const { u, v } = toPlace(x, z); return v > -0.05 && u > 0 && u < 9.25 && v < 17.2 ? ORIGIN.y : undefined; };
    const w = new Walker(new Footing({ height: () => ORIGIN.y + PAVEMENT, walls } as unknown as CityGround, [], [floor]));
    const to = (u: number, v: number) => { const p = toMap(u, v); for (let t = 0; t < 12 && Math.hypot(p.x - w.x, p.z - w.z) > 0.15; t += 0.05) { w.yaw = Math.atan2(w.x - p.x, w.z - p.z); w.step(0.05, go); } const at = toPlace(w.x, w.z); expect([at.u, at.v].map((n) => Math.round(n * 2) / 2)).toEqual([u, v]); };
    const start = toMap(6.5, -3); w.place(start.x, ORIGIN.y + PAVEMENT, start.z, 0);
    to(6.5, 1.5); expect(w.y).toBeCloseTo(ORIGIN.y, 1);
    for (const [u, v] of [[7.5, 2.5], [7.5, 11], [6.5, 11], [4.5, 11], [4.5, 3], [2, 3], [2, 13], [4, 13.5], [4, 16], [4, 13.5], [4.5, 11], [7.5, 11], [7.5, 2.5], [6.5, 1.5], [6.5, -2]]) to(u, v);
    for (const [a, b, c, d] of Object.values(FURNITURE)) expect(CLERK.u > a && CLERK.u < c && CLERK.v > b && CLERK.v < d).toBe(false);
  });
  it('stands on platforms, which stop the van', () => {
    const platforms = layout(net), p = platforms.find((q) => q.site.name === 'Jernbanetorget')!, s = p.runs[0][Math.floor(p.runs[0].length / 2)], r = s.e + 0.7;
    const city = new CityGround(net, platforms, () => s.y - 0.05), x = s.x + s.nx * r, z = s.z + s.nz * r;
    expect(new Footing(city, platforms).height(x, z, s.y)).toBeCloseTo(s.y + s.h, 1);
    expect(city.touch(s.x + s.nx * s.e, s.z + s.nz * s.e, 0.3, s.y, s.y + 0.5)).toBeDefined();
    const w = new Walker(new Footing(city, platforms)); w.place(s.x, s.y, s.z, Math.atan2(-s.nx, -s.nz));
    walk(w, go, 1); expect(w.y).toBeCloseTo(s.y + s.h, 1);
  });
});

describe('getting out of the tram', () => {
  it('goes by every door at every stop of every line, onto the platform and back in', () => {
    const platforms = layout(net), network = new Network(net), bad: string[] = [];
    let rail = 0, shut = 0, doors = 0;
    const city = new CityGround(net, platforms, () => rail - 0.05), footing = new Footing(city, platforms);
    for (const { id } of net.lines) for (const dir of [0, 1] as const) {
      const { path, route } = new Service(network, { kind: 'line', line: id, dir });
      for (const r of route) {
        const tram = new Aboard(), w = new Walker(footing), { side, name } = r.site;
        w.tram = tram;
        tram.stand((back) => path.pose(r.s - back), side, 1);
        DOORS.forEach(({ d }, index) => {
          doors++; rail = path.pose(r.s - d).y;
          tram.climb(w, { index, side, away: 0 });
          const floor = w.y, from = { x: w.x, z: w.z };
          w.yaw += Math.PI;
          for (let t = 0; t < 1.6 && tram.inside; t += 0.05) w.step(0.05, go);
          if (tram.inside) { shut++; return; } // something on the platform is right outside that door
          walk(w, { ...go, ahead: 0 }, 0.6);
          const off = Math.hypot(w.x - from.x, w.z - from.z) + 0.7;
          if (off < HALF_TRAM + WALK.r || Math.abs(w.y - floor) > 0.6) bad.push(`${id} ${name}, door ${index}: ${off.toFixed(2)} m out, ${(w.y - floor).toFixed(2)} m up`);
          w.yaw += Math.PI;
          walk(w, go, 1.6);
          if (!tram.inside) bad.push(`${id} ${name}, door ${index}: no way back`);
        });
      }
    }
    expect(bad).toEqual([]);
    expect(shut / doors).toBeLessThan(0.02);
  }, 30_000);
});

describe('buying records', () => {
  const record = (id: number, price: number) => ({ id, price, artist: 'A', title: 'B', year: 1980, genre: 'Jazz' });
  it('adds up, takes payment once, and starts again when something changes', () => {
    const s = new Sale();
    expect([s.ring(), s.rung, s.pay()]).toEqual([0, false, 0]);
    s.pick(record(1, 199)); s.pick(record(2, 249));
    expect([s.pay(), s.ring()]).toEqual([0, 448]);
    s.pick(record(3, 149)); expect(s.rung).toBe(false);
    expect(s.putBack()?.id).toBe(3);
    s.ring(); expect([s.pay(), s.spent, s.bought.length, s.hand.length, s.pay()]).toEqual([2, 448, 2, 0, 0]);
  });
  it('is limited to what one can carry', () => {
    const s = new Sale(); for (let i = 0; i < ARMFUL; i++) expect(s.pick(record(i, 99))).toBe(true);
    expect(s.pick(record(99, 99))).toBe(false); s.drop(); expect([s.hand.length, s.total]).toEqual([0, 0]);
  });
});
