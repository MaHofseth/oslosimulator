import { describe, expect, it } from 'vitest';
import type { Ground } from '../src/car/physics';
import { Walker } from '../src/car/walker';
import { Walls } from '../src/car/walls';
import { COAST, type Wants } from '../src/ride/physics';
import { REACH, Rider, inside, lies } from '../src/ride/rider';
import type { Stand, Stands } from '../src/ride/stands';
import { past } from '../src/ride/view';
import { BIKES, Drivers, type Thing, type TramView } from '../src/world/traffic/drivers';

const GO: Wants = { ...COAST, go: 1 };
const dice = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** A flat town by the fjord: water east of x = 60, a shop south of z = 40, and whatever is put there. */
function town(o: { people?: number[]; stands?: Stands; height?: Ground['height'] } = {}) {
  const walls = new Walls(), height = o.height ?? ((x: number) => (x > 60 ? 0 : 1)), drivers = new Drivers({ streets: () => [], height: (x, z, y) => height(x, z, y ?? 1), blocked: () => false, bikes: () => o.stands, tracks: [] }, dice(3));
  drivers.walls = walls;
  const ground: Ground = { height, touch: (...a) => walls.touch(...a) }, w = new Walker(ground), heard: string[] = [], said: string[] = [], turns: boolean[] = [];
  const rider = new Rider({ ground, walls, drivers, rails: { cross: () => undefined, away: () => Infinity }, people: (x, z, far, out) => { out.length = 0; for (let i = 0; i < (o.people?.length ?? 0); i += 3) if (Math.hypot(o.people![i] - x, o.people![i + 2] - z) < far) out.push(...o.people!.slice(i, i + 3)); return out; }, room: (_, z) => z > 40 },
    { notice: (t) => said.push(t), bump: () => heard.push('bump'), kerb: () => heard.push('kerb'), rail: () => heard.push('rail'), crash: () => heard.push('crash'), changed: (on) => turns.push(on) });
  w.place(0, 1, 0, 0);
  const far: TramView = { body: [{ x: 4000, y: 1, z: 4000 }], ahead: [], dx: 0, dz: -1, v: 0 };
  const put = (kind: Thing['kind'], x: number, z: number, more: Partial<Thing> = {}) => { drivers.leave({ kind, color: 0.3, x, y: 1, z, yaw: 0, pitch: 0, roll: 0.12, ...more }); return drivers.parked.at(-1)!; };
  const run = (seconds: number, c: Wants = COAST, trams: TramView[] = [], each = () => {}) => { for (let t = 0; t < seconds; t += 1 / 60) { drivers.step(1 / 60, w, far); rider.step(1 / 60, c, w, trams); each(); } };
  return { walls, drivers, rider, w, put, run, heard, said, turns };
}
const tram = (z: number, v: number): TramView => ({ body: Array.from({ length: 22 }, (_, i) => ({ x: -i * 1.5, y: 1, z })), ahead: [], dx: 1, dz: 0, v });

describe('getting on and off', () => {
  it('offers only what is in reach, and leaves it where one gets off, to be taken again', () => {
    const { rider, w, put, run, drivers, turns } = town(), bike = put('bike', 1.2, 0, { color: 0.7, city: true }), away = put('scooter', REACH + 2, 0);
    expect(rider.near(w)).toBe(bike); expect(rider.label(bike)).toContain('city bike');
    expect(rider.mount(w, bike, 'clear')).toBe(true); expect(drivers.parked).toEqual([away]); expect(rider.near(w)).toBeUndefined();
    run(4, GO); expect(w.z).toBeLessThan(-9); expect(w.z).toBe(rider.ride!.z);
    rider.getOff(w); expect(rider.stopping).toBe(true); run(3); // at speed it brakes first
    expect(rider.on).toBe(false); expect(turns).toEqual([true, false]);
    const left = drivers.parked.find((p) => p.kind === 'bike')!;
    expect(left).toMatchObject({ color: 0.7, city: true, keep: true }); expect(lies(left)).toBe(false);
    const d = Math.hypot(left.x - w.x, left.z - w.z); expect(d).toBeGreaterThan(0.5); expect(d).toBeLessThan(REACH); expect(rider.near(w)).toBe(left);
    expect(rider.mount(w, left, 'clear')).toBe(true);
  });
  it('lifts up what lies, says so, and points it where there is room', () => {
    const { rider, w, put, walls } = town(), it = put('scooter', 0.5, 0, { roll: 1.45, y: 1.12 });
    expect(rider.label(it)).toContain('Pick up');
    walls.add('house', -5, -1.2, 5, -1.2, 0, 9); // right ahead
    expect(rider.mount(w, it, 'clear')).toBe(true); expect(rider.ride!.y).toBeCloseTo(1);
    expect(walls.touch(rider.ride!.x + rider.ride!.dx * 0.5, rider.ride!.z + rider.ride!.dz * 0.5, 0.25, 1.5, 2)).toBeUndefined();
  });
  it('goes on if one thinks better of it', () => { const { rider, w, put, run } = town(); rider.mount(w, put('bike', 0, 0.5), 'clear'); run(3, GO); rider.getOff(w); run(0.2, GO); expect(rider.stopping).toBe(false); expect(rider.on).toBe(true); });
  it('ends at once when the player goes elsewhere', () => { const { rider, w, put, run, drivers } = town(); rider.mount(w, put('scooter', 0, 0.5), 'clear'); run(2, GO); rider.end(); expect(rider.on).toBe(false); expect(drivers.parked.length).toBe(1); });
  it('keeps only the last few that were left about', () => { const { put, drivers } = town(); for (let i = 0; i < 9; i++) put('bike', i * 3, 0); expect(drivers.parked.length).toBe(4); expect(drivers.parked[0].x).toBe(15); });
});

describe('what comes in the way', () => {
  it('stops at the fjord and at the shop, and says why', () => {
    for (const [yaw, word] of [[-Math.PI / 2, 'fjord'], [Math.PI, 'shop']] as const) {
      const { rider, w, put, run, said } = town(); w.yaw = yaw; rider.mount(w, put('bike', 0, 0, { yaw }), 'clear'); run(16, GO);
      expect(rider.on).toBe(true); expect(w.x).toBeLessThan(60); expect(w.z).toBeLessThan(40); expect(said.some((s) => s.includes(word)), said.join()).toBe(true); expect(said.length).toBeLessThan(5);
    }
  });
  it('goes round people and never through them', () => {
    const people = [0.1, 1, -20, -0.2, 1, -34, 0, 1, -50], { rider, w, put, run, heard } = town({ people });
    rider.mount(w, put('scooter', 0, 0), 'clear'); let least = Infinity;
    run(30, GO, [], () => { for (let i = 0; i < people.length; i += 3) least = Math.min(least, Math.hypot(people[i] - w.x, people[i + 2] - w.z)); });
    expect(least).toBeGreaterThan(0.45); expect(w.z).toBeLessThan(-60); expect(heard).toEqual([]);
  });
  it('asks them to step aside, further when the bell rings', () => {
    const { rider, w, put, run } = town(); rider.mount(w, put('bike', 0, 0), 'clear'); expect(rider.passing).toEqual([]); run(3, GO);
    const [a] = rider.passing; rider.bell(); const [b] = rider.passing; expect(b.room).toBeGreaterThan(a.room!); expect(b.ahead).toBeGreaterThan(a.ahead!);
  });
  it('lands on its feet after running into a tram, with the bicycle lying near, and the tram as it was', () => {
    for (const v of [0, 9]) {
      const { rider, w, put, run, heard, drivers, turns } = town(), it = put('bike', 0, 0, { color: 0.9 }), t = tram(-22, v), was = JSON.stringify(t);
      rider.mount(w, it, 'clear'); run(5, { ...GO, boost: true }, [t]);
      expect(heard).toContain('crash'); let high = 0; run(6, GO, [t], () => { high = Math.max(high, w.y); });
      expect(JSON.stringify(t)).toBe(was); expect(rider.on).toBe(false); expect(rider.flight).toBeUndefined(); expect(high).toBeGreaterThan(1.5); expect(w.y).toBeCloseTo(1); expect(inside(w.x, 1, w.z, t.body, 1.33)).toBeUndefined(); expect(turns).toEqual([true, false]);
      const left = drivers.parked.find((p) => p.kind === 'bike')!; expect(lies(left)).toBe(true); expect(left.color).toBe(0.9); expect(Math.hypot(left.x - w.x, left.z - w.z)).toBeLessThan(14);
      expect(rider.mount(Object.assign(w, { x: left.x, z: left.z + 1 }), left, 'clear')).toBe(true); // and off again
    }
  });
  it('does not get through the last car of a train of six either', () => {
    const { rider, w, put, run, heard } = town(), t: TramView = { ...tram(-22, 0), body: Array.from({ length: 73 }, (_, i) => ({ x: 100 - i * 1.5, y: 1, z: -22 })) }; let far = 0;
    rider.mount(w, put('bike', 0, 0), 'clear'); run(5, { ...GO, boost: true }, [t], () => { if (rider.on) far = Math.min(far, w.z); });
    expect(heard).toContain('crash'); expect(far).toBeGreaterThan(-22);
  });
  it('is stopped by a parked car, and only a bump if it was slow', () => {
    const { rider, w, put, run, drivers, heard } = town(); drivers.parked.push({ kind: 'car', color: 0, x: 0, y: 1, z: -4, yaw: Math.PI / 2, pitch: 0, roll: 0, group: 1 });
    rider.mount(w, put('scooter', 0, 0), 'clear'); run(2, GO); expect(heard).not.toContain('crash'); expect(heard).toContain('bump'); expect(w.z).toBeGreaterThan(-3.2);
  });
  it('does not fall through a bridge, into the water or into a house when thrown off', () => {
    const { rider, w, put, run, walls } = town({ height: (x, _, y) => (Math.abs(x) < 4 && y > 5 ? 8 : x > 4 ? 0 : 1) }); w.place(0, 8, 0, 0); w.y = 8; walls.add('h', -3, -60, -3, 60, 7, 12);
    rider.mount(w, put('bike', 0, 0, { y: 8 }), 'clear'); run(1, GO); rider.crash(w, { nx: -1, nz: 0 }, 9, 0, 0); run(6); expect(w.y).toBe(8); expect(w.x).toBeGreaterThan(-3);
  });
});

describe('bicycles in their places', () => {
  const stands: Stand[] = [0, 1, 2].map((i) => ({ x: 300, z: i * 3, yaw: 1, c: i / 3, city: i < 1 }));
  it('are there when one comes near, stay the same, and one that was taken stays away', () => {
    const { drivers, w, run } = town({ stands: { racks: [{ x: 300, z: 0, dx: 1, dz: 0 }], bikes: stands } });
    run(1); expect(drivers.parked.length).toBe(0);
    w.x = 300 - BIKES + 10; run(1); expect(drivers.parked.map((p) => p.z)).toEqual([0, 3, 6]); expect(drivers.racks.length).toBe(1);
    drivers.take(drivers.parked[1]); run(2); expect(drivers.parked.length).toBe(2);
    w.x = 0; run(1); expect(drivers.parked.length).toBe(0); w.x = 200; run(1); expect(drivers.parked.map((p) => p.z)).toEqual([0, 6]);
    w.x = -600; run(1); w.x = 200; run(1); expect(drivers.parked.length).toBe(3);
  });
});

describe('the view from behind', () => {
  it('stops short of a tram that stands in the way, and sees past one that does not', () => {
    const tram = (z: number): TramView => ({ body: Array.from({ length: 20 }, (_, i) => ({ x: i * 1.5 - 15, y: 0, z })), ahead: [], dx: 1, dz: 0, v: 0 });
    const way = past([tram(4)], 0, 0, 0, 6);
    expect(way * 6).toBeGreaterThan(2); expect(way * 6).toBeLessThan(2.8);
    expect(past([tram(-4)], 0, 0, 0, 6)).toBe(1);
    expect(past([tram(9)], 0, 0, 0, 6)).toBe(1);
  });
});
