import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ARCH, AXLES, BOTTOM, FRONT, HUB, REAR, WELL, WHEEL, shell, side, surround } from '../src/car/body';
import { bases } from '../src/car/bases';
import { Company } from '../src/car/company';
import { CityGround } from '../src/car/ground';
import { CAR, Car, HULL, IDLE, type Contact, type Controls, type Ground } from '../src/car/physics';
import { Walls } from '../src/car/walls';
import type { NetworkData } from '../src/map';
import { Network } from '../src/sim/network';
import type { Weather } from '../src/sim/tram';
import { Traffic } from '../src/world/traffic';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8')), network = new Network(net);
const flat: Ground = { height: () => 0, touch: () => undefined };
const GAS: Controls = { ...IDLE, gas: 1 }, BRAKE: Controls = { ...IDLE, gas: -1 }, BOOST: Controls = { ...GAS, boost: true };
const WEATHERS: Weather[] = ['clear', 'rain', 'snow'];
function run(car: Car, c: Controls, seconds: number, each: () => void = () => {}): Car { for (let t = 0; t < seconds; t += 0.05) { car.step(0.05, c); each(); } return car; }
const fresh = (ground: Ground = flat, w: Weather = 'clear') => { const c = new Car(ground, w); c.place(0, 0, 0, 0); return c; };

describe('van', () => {
  it('gets going, keeps to its top speed, and stands still when left alone', () => {
    const car = run(fresh(), GAS, 6);
    expect(car.kmh).toBeGreaterThan(70);
    expect(car.z).toBeLessThan(-40); // yaw 0 is north
    expect(Math.abs(car.x)).toBeLessThan(1e-6);
    expect(run(car, GAS, 90).speed).toBeLessThanOrEqual(CAR.top + 0.2);
    const rest = run(fresh(), IDLE, 5);
    expect([rest.x, rest.z, rest.speed].map(Math.abs)).toEqual([0, 0, 0]);
  });

  it('brakes to a stop and then reverses, no faster than it should', () => {
    const car = run(fresh(), GAS, 5);
    run(car, BRAKE, 12);
    expect(car.along).toBeLessThan(-3);
    expect(car.along).toBeGreaterThanOrEqual(-CAR.reverse - 0.2);
  });

  it('needs more road to stop in rain, and more still in snow', () => {
    const stop = WEATHERS.map((w) => {
      const car = fresh(flat, w);
      car.vz = -20;
      for (let i = 0; i < 2000 && car.along > 0.3; i++) car.step(0.02, BRAKE);
      return -car.z;
    });
    expect(stop[0]).toBeLessThan(30);
    expect(stop[1]).toBeGreaterThan(stop[0] * 1.2);
    expect(stop[2]).toBeGreaterThan(stop[1] * 1.5);
  });

  it('turns the way it is steered, and wider on snow', () => {
    const turned = WEATHERS.map((w) => { const car = fresh(flat, w); car.vz = -14; run(car, { ...GAS, turn: 1 }, 1.5); return car; });
    for (const c of turned) { expect(c.yaw).toBeLessThan(0); expect(c.x).toBeGreaterThan(0); }
    expect(Math.abs(turned[0].yaw)).toBeGreaterThan(Math.abs(turned[2].yaw) * 1.5);
  });

  it('slides on the handbrake and can be caught again', () => {
    const car = fresh(); car.vz = -18;
    let slid = 0;
    run(car, { ...IDLE, turn: 1, handbrake: true }, 1, () => { slid = Math.max(slid, car.slide); });
    expect(slid).toBeGreaterThan(0.3);
    run(car, GAS, 2);
    expect(car.slide).toBeLessThan(0.1);
  });

  it('boosts past its own top speed, but not without end', () => {
    const car = run(fresh(), BOOST, 20);
    expect(car.speed).toBeGreaterThan(CAR.top + 5);
    expect(car.speed).toBeLessThan(CAR.boostTop + 1);
  });

  it('drives past 200 km/h by itself, and well past it on boost', () => {
    expect(run(fresh(), GAS, 60).kmh).toBeGreaterThan(210);
    expect(run(fresh(), { ...GAS, boost: true }, 20).kmh).toBeGreaterThan(330);
  });

  it('stops on the handbrake alone from high speed, and the harder the faster it goes', () => {
    const slowing = (v: number, weather: 'clear' | 'snow' = 'clear') => { const car = fresh(undefined, weather); car.vz = -v; run(car, { ...IDLE, handbrake: true }, 0.25); return (v - car.speed) / 0.25; };
    expect(slowing(60)).toBeGreaterThan(slowing(10) * 1.8);
    expect(slowing(60)).toBeGreaterThan(15);
    expect(slowing(60, 'snow')).toBeGreaterThan(6);
  });

  it('holds the road at any speed on the steering alone, and throws its tail out on the handbrake', () => {
    for (const v of [20, 40, 60, 90]) {
      const car = fresh(); car.vz = -v; run(car, { ...GAS, turn: 1 }, 1); expect(car.slide, `${v} m/s`).toBeLessThan(0.35);
      const thrown = fresh(); thrown.vz = -v; run(thrown, { ...IDLE, handbrake: true, turn: 1 }, 0.8); expect(thrown.slide, `${v} m/s on the handbrake`).toBeGreaterThan(0.6);
      run(thrown, GAS, 1.5); expect(thrown.slide, 'caught again').toBeLessThan(0.1);
    }
  });

  it('lies on the slope it drives on', () => {
    const hill: Ground = { height: (_, z) => -z * 0.1, touch: () => undefined }, car = run(fresh(hill), GAS, 3);
    expect(car.pitch).toBeCloseTo(Math.atan(0.1), 1);
    expect(car.y).toBeCloseTo(-car.z * 0.1, 0);
  });
});

describe('walls', () => {
  const inWall = (g: Ground, car: Car) => Math.max(0, ...HULL.at.map((f) => g.touch(car.x + car.dx * f, car.z + car.dz * f, HULL.r, 0.4, 2)?.depth ?? 0));
  const box = (walls: Walls, m: number[]) => walls.addShape('box', // a box with a floor and a roof, 10 x 4 x 10
    [-5, 0, -5, 5, 0, -5, 5, 0, 5, -5, 0, 5, -5, 4, -5, 5, 4, -5, 5, 4, 5, -5, 4, 5],
    [0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7], m);
  const at = (x: number, y: number, z: number) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];

  it('takes the upright sides of a shape and forgets them again', () => {
    const walls = new Walls();
    box(walls, at(100, 0, 100));
    const hit = walls.touch(100, 94.5, 1, 0.4, 2) as Contact;
    expect(hit.depth).toBeCloseTo(0.5);
    expect(hit.nz).toBeCloseTo(-1);
    expect(walls.touch(100, 100, 1, 0.4, 2)).toBeUndefined(); // no wall in the middle
    expect(walls.touch(100, 94.5, 1, 5, 7)).toBeUndefined(); // over the roof
    expect(walls.clear(100, 80, 100, 100, 1)).toBeCloseTo(0.75);
    walls.remove('box');
    expect(walls.has('box')).toBe(false);
    expect(walls.touch(100, 94.5, 1, 0.4, 2)).toBeUndefined();
  });

  it('never lets the van through, at any angle, even on boost', () => {
    for (let i = 0; i < 24; i++) {
      const walls = new Walls(), g: Ground = { height: () => 0, touch: (...a) => walls.touch(...a) }, car = new Car(g), a = (i / 24) * Math.PI * 2;
      box(walls, at(0, 0, 0));
      car.place(Math.sin(a) * 45, 0, Math.cos(a) * 45, a); // aimed at the middle
      let bumped = 0;
      car.onBump = (v) => { bumped = Math.max(bumped, v); };
      for (let t = 0; t < 8; t += 0.1) {
        car.step(0.1, BOOST);
        expect(Math.max(Math.abs(car.x), Math.abs(car.z))).toBeGreaterThan(5);
        expect(inWall(g, car)).toBeLessThan(0.6);
      }
      expect(bumped).toBeGreaterThan(10);
    }
  });

  it('is stopped by the trunk of a tree', () => {
    const walls = new Walls(), g: Ground = { height: () => 0, touch: (...a) => walls.touch(...a) };
    walls.addPost('tree', 0, -20, 0, 3);
    expect(run(fresh(g), GAS, 6).z).toBeGreaterThan(-18);
  });
});

describe('ground', () => {
  it('carries the van on a bridge, and lets it pass below', () => {
    const e = net.edges.filter((x) => x.bridge).sort((a, b) => b.length - a.length)[0], i = e.y.length >> 1;
    const x = e.p[i * 2], z = e.p[i * 2 + 1], deck = e.y[i], g = new CityGround(net, [], () => deck - 6);
    expect(g.height(x, z, deck)).toBeCloseTo(deck, 0);
    expect(g.height(x, z, deck - 6)).toBeCloseTo(deck - 6);
  });
  it('is closed where the city has not been loaded', () => expect(new CityGround(net, [], () => undefined).height(0, 0, 0)).toBeUndefined());
  it('offers three places to start', () => {
    expect(bases(net).map((b) => b.id).sort()).toEqual(['grefsen', 'holtet', 'jernbanetorget']);
    for (const b of bases(net)) expect(Number.isFinite(b.x + b.z)).toBe(true);
  });
});

describe('the tram to look after', () => {
  it('starts near the van, drives itself, and is replaced when left far behind', () => {
    const [here] = bases(net);
    for (let k = 0; k < 8; k++) {
      let n = k;
      const company = new Company(network, here, 'clear', () => ((n = (n * 16807 + 11) % 2147483647) / 2147483647));
      expect(company.away(here)).toBeLessThan(900);
      const { service } = company, from = service.tram.s;
      for (let t = 0; t < 60; t += 0.1) if (company.step(0.1, { x: service.path.pose(service.tram.s).x, z: service.path.pose(service.tram.s).z })) break;
      expect(company.service).toBe(service);
      expect(service.tram.s).toBeGreaterThan(from + 50);
      const far = bases(net).find((b) => b.id === 'holtet')!;
      for (let i = 0; i < 3; i++) company.step(0.1, far);
      expect(company.away(far)).toBeLessThan(900);
    }
  });
});

describe('other traffic', () => {
  it('brakes for a van in its way, and a hard blow wrecks a car', () => {
    const { drivers } = new Traffic(net, { height: () => 0, streets: () => [] }), eye = { x: 5000, y: 0, z: 5000 }, tram = { body: [{ x: 9000, y: 0, z: 9000 }], ahead: [], dx: 1, dz: 0, v: 0 };
    const car = new Car(flat);
    const put = () => drivers.movers.push({ kind: 'car', color: 0.5, x: 5000, y: 0, z: 5000, yaw: 0, pitch: 0, roll: 0, street: { w: 7, p: [5000, 5000, 5000, 4800] }, seg: 0, t: 0, dir: 1, side: 0, ex: 0, ez: 0, rx: 5000, rz: 5000, hx: 0, hz: -1, v: 9, cruise: 9, careful: false, stuck: 0 } as never);
    const view = Object.assign(car, { beacon: false });
    car.place(5000, 0, 4970, 0);
    drivers.step(0.02, eye, tram, view);
    put();
    for (let t = 0; t < 4; t += 0.05) drivers.step(0.05, eye, tram, view);
    expect(drivers.wrecks.length).toBe(0);
    expect(drivers.movers[0].z).toBeGreaterThan(4970 + 3);
    expect(drivers.movers[0].v).toBeLessThan(1.5);
    const [m] = drivers.movers;
    car.place(m.x, 0, m.z + 4.3, 0);
    car.vz = -30;
    for (let i = 0; i < 10 && !drivers.wrecks.length; i++) { car.step(0.02, IDLE); drivers.step(0.02, eye, tram, view); }
    expect(drivers.wrecks.length).toBe(1);
  });

  it('sends the rider of a scooter off under a parachute', () => {
    const { drivers } = new Traffic(net, { height: () => 0, streets: () => [] }), eye = { x: 5000, y: 0, z: 5000 }, tram = { body: [{ x: 9000, y: 0, z: 9000 }], ahead: [], dx: 1, dz: 0, v: 0 };
    const view = Object.assign(new Car(flat), { beacon: false });
    view.place(5000, 0, 5003, 0);
    drivers.step(0.02, eye, tram, view);
    drivers.movers.push({ kind: 'scooter', color: 0.5, x: 5000, y: 0, z: 5000, yaw: 0, pitch: 0, roll: 0, street: { w: 7, p: [5000, 5000, 5000, 4900] }, seg: 0, t: 0, dir: 1, side: 0, ex: 0, ez: 0, rx: 5000, rz: 5000, hx: 0, hz: -1, v: 0, cruise: 0, careful: false, stuck: 0 } as never);
    view.vz = -10;
    for (let i = 0; i < 20 && !drivers.riders.length; i++) { view.step(0.02, GAS); drivers.step(0.02, eye, tram, view); }
    expect(drivers.riders.length).toBe(1);
    for (let t = 0; t < 40 && drivers.riders.some((r) => !r.landed); t += 0.05) { drivers.step(0.05, eye, tram, view); for (const r of drivers.riders) expect(Number.isFinite(r.age)).toBe(true); }
    expect(drivers.riders.every((r) => r.landed)).toBe(true);
  });
});

describe('bodywork', () => {
  const corners = (g: { getAttribute(n: string): { array: ArrayLike<number> } }) => {
    const a = g.getAttribute('position').array, out: number[][][] = [];
    for (let i = 0; i < a.length; i += 9) out.push([0, 3, 6].map((k) => [a[i + k], a[i + k + 1], a[i + k + 2]]));
    return out;
  };
  const open = [...corners(shell(FRONT, REAR, false, true)), ...corners(surround())];

  it('turns the front wheels inside their openings, at full lock either way', () => {
    for (const axle of AXLES) for (const s of [1, -1]) for (const steer of axle < 0 ? [-CAR.lock, 0, CAR.lock] : [0]) {
      const cx = s * (side(axle, 0.5) - 0.095), c = Math.cos(-steer), n = Math.sin(-steer);
      let far = 0, inner = Infinity;
      for (let k = 0; k < 48; k++) for (const w of [-0.11, 0.11]) {
        const a = (k / 48) * Math.PI * 2, y = WHEEL + WHEEL * Math.sin(a), d = WHEEL * Math.cos(a), x = cx + w * c + d * n, z = axle - w * n + d * c;
        if (y > BOTTOM) far = Math.max(far, Math.hypot(z - axle, y - HUB)); // below the body it may stand where it likes
        inner = Math.min(inner, s * x);
      }
      expect(far).toBeLessThan(ARCH - 0.08); // room for the body to lean on its springs
      expect(inner).toBeGreaterThan(side(axle, 0.6) - WELL + 0.05);
    }
  });

  it('has no bodywork across an opening', () => {
    const into = (p: number[], q: number[], axle: number) => { // how close a side of a triangle comes to the hub, seen from the side
      const dz = q[2] - p[2], dy = q[1] - p[1], t = Math.max(0, Math.min(1, ((axle - p[2]) * dz + (HUB - p[1]) * dy) / (dz * dz + dy * dy || 1)));
      return Math.hypot(p[2] + dz * t - axle, p[1] + dy * t - HUB);
    };
    let near = 0;
    const across: string[] = [];
    for (const t of open) if (t.every((p) => Math.abs(p[0]) > 0.3)) for (const axle of AXLES) {
      const d = Math.min(into(t[0], t[1], axle), into(t[1], t[2], axle), into(t[2], t[0], axle));
      const cross = (a: number[], b: number[]) => (b[2] - a[2]) * (HUB - a[1]) - (b[1] - a[1]) * (axle - a[2]), k = [cross(t[0], t[1]), cross(t[1], t[2]), cross(t[2], t[0])];
      // The hub is under no triangle, and no side of one comes closer to it than the circle through the opening's corners.
      if (k.every((v) => v > 0) || k.every((v) => v < 0) || d < ARCH - 0.002) across.push(`${d.toFixed(4)} ${JSON.stringify(t.map((p) => p.map((v) => +v.toFixed(3))))}`);
      if (d < ARCH + 0.01) near++;
    }
    expect(across).toEqual([]);
    expect(near).toBeGreaterThan(4 * 30); // and the opening is round
  });

  it('closes the bodywork round each opening without a gap', () => {
    const loose = (tris: number[][][]) => {
      const key = (p: number[]) => p.map((v) => Math.round(v * 1e4)).join(), count = new Map<string, number>();
      for (const t of tris) for (let i = 0; i < 3; i++) { const e = [key(t[i]), key(t[(i + 1) % 3])].sort().join('|'); count.set(e, (count.get(e) ?? 0) + 1); }
      return [...count].filter(([, n]) => n === 1).map(([e]) => e);
    };
    const before = new Set(loose(corners(shell()))), on = (k: string) => {
      const [x, y, z] = k.split(',').map((v) => Number(v) / 1e4);
      return Math.abs(x) > 0.3 && AXLES.some((a) => Math.abs(Math.hypot(z - a, y - HUB) - ARCH) < 1e-3);
    };
    const left = loose(open).filter((e) => !before.has(e) && !e.split('|').every(on) && !e.split('|').every((k) => Math.abs(Number(k.split(',')[1]) / 1e4 - BOTTOM) < 1e-3)); // the circle, or the bottom of the body
    expect(left).toEqual([]);
  });
});
