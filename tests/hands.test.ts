import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Kit, PUFF, refuse, SIP, THINGS, WAVE, type ThingId } from '../src/hands/kit';
import { meeting, type Town } from '../src/hands/meet';
import { FALL, land, SPEED, type Landing } from '../src/hands/spray';
import { PARTS, placeAt } from '../src/hands/wheel';
import * as THREE from 'three';
import type { NetworkData } from '../src/map';
import { about, close, crowds, rude, step, uniforms, wet } from '../src/world/stops/manners';
import { Traffic } from '../src/world/traffic';

const street = { shop: false, tram: false };
const pass = (kit: Kit, seconds: number, holding = false) => { for (let t = 0; t < seconds - 1e-9; t += 0.02) kit.step(0.02, holding); };

describe('the wheel', () => {
  it('has the five things the player asked for, from the top and clockwise', () => {
    expect(THINGS.map((t) => t.id)).toEqual(['finger', 'gun', 'water', 'cigarette', 'beer']);
    THINGS.forEach((_, i) => { const a = (i / PARTS) * Math.PI * 2; expect(placeAt(Math.sin(a) * 80, -Math.cos(a) * 80, 30)).toBe(i); });
  });
  it('changes halfway between two places, and has empty hands in the middle', () => {
    const at = (degrees: number, r = 80) => placeAt(Math.sin((degrees * Math.PI) / 180) * r, -Math.cos((degrees * Math.PI) / 180) * r, 30);
    expect([at(-35), at(35), at(37), at(107), at(109), at(181), at(253), at(323), at(325)]).toEqual([0, 0, 1, 1, 2, 3, 4, 4, 0]);
    expect(at(90, 29)).toBe('middle'); expect(placeAt(0, 0, 30)).toBe('middle'); expect(at(90, 5000)).toBe(1);
  });
});

describe('what is refused where', () => {
  const none = (where: Parameters<typeof refuse>[1]) => THINGS.filter((t) => refuse(t.id, where)).map((t) => t.id);
  it('is nothing in the street', () => { expect(none(street)).toEqual([]); });
  it('is guns, water and smoke in the shop', () => { expect(none({ shop: true, tram: false })).toEqual(['gun', 'water', 'cigarette']); });
  it('is guns, smoke and beer in the tram', () => { expect(none({ shop: false, tram: true })).toEqual(['gun', 'cigarette', 'beer']); });
  it('is everything with records under the arm', () => { expect(none({ shop: true, tram: false, full: true })).toHaveLength(5); });
});

describe('using what is in the hand', () => {
  const holding = (id: ThingId) => { const kit = new Kit(); kit.take(id); return kit; };
  it('fires the gun no faster than before', () => {
    const kit = holding('gun');
    expect(kit.use()).toBe('shot'); expect(kit.use()).toBeUndefined();
    kit.step(0.21, false); expect(kit.use()).toBeUndefined(); kit.step(0.02, false); expect(kit.use()).toBe('shot');
  });
  it('goes off with the gun, and with nothing else', () => {
    for (const { id } of THINGS) { const kit = holding(id); let shots = 0; for (let i = 0; i < 300; i++) { if (kit.use() === 'shot') shots++; kit.step(0.05, true); } if (id === 'gun') expect(shots).toBeGreaterThan(10); else expect(shots).toBe(0); }
    expect(new Kit().use()).toBeUndefined();
  });
  it('waves once at a time', () => { const kit = holding('finger'); expect(kit.use()).toBe('shown'); expect(kit.use()).toBeUndefined(); pass(kit, WAVE + 0.02); expect(kit.use()).toBe('shown'); });

  it('squirts while held, runs dry, and works again when the tank is full', () => {
    const kit = holding('water');
    pass(kit, 1); expect(kit.squirting).toBe(false);
    pass(kit, 3, true); expect(kit.squirting).toBe(true); expect(kit.water).toBeCloseTo(0.5, 1);
    let dry = 0; for (let t = 0; t < 4 && !dry; t += 0.02) if (kit.step(0.02, true) === 'dry') dry = t;
    expect(dry).toBeGreaterThan(2.5); expect(kit.squirting).toBe(false); expect(kit.filling).toBe(true);
    pass(kit, 1, true); expect(kit.squirting).toBe(false);
    pass(kit, 1.3, false); expect(kit.water).toBe(1); pass(kit, 0.1, true); expect(kit.squirting).toBe(true);
  });
  it('fills up by itself, also when put away', () => { const kit = holding('water'); pass(kit, 3, true); kit.take(); pass(kit, 7); expect(kit.water).toBe(1); });

  it('empties the beer in six sips, and a new one is full', () => {
    const kit = holding('beer');
    for (let i = 1; i <= 6; i++) { expect(kit.use()).toBe('sip'); expect(kit.use()).toBeUndefined(); pass(kit, SIP.long + 0.04); expect(kit.beer).toBeCloseTo(1 - i / 6, 2); }
    expect(kit.beer).toBe(0); expect(kit.use()).toBe('empty');
    kit.take('beer'); expect(kit.beer).toBe(1);
  });
  it('keeps a beer that is put away half full', () => { const kit = holding('beer'); kit.use(); pass(kit, 2); const left = kit.beer; kit.take(); pass(kit, 5); kit.take('beer'); expect(kit.beer).toBe(left); });

  it('burns the cigarette down, faster with every puff, until it is put out', () => {
    const kit = holding('cigarette');
    pass(kit, 15); expect(kit.cigarette).toBeCloseTo(0.9, 2);
    expect(kit.use()).toBe('puff'); pass(kit, PUFF.long + 0.02); expect(kit.cigarette).toBeLessThan(0.79);
    let done: unknown; for (let t = 0; t < 140 && !done; t += 0.05) done = kit.step(0.05, false);
    expect(done).toBe('finished'); expect(kit.held).toBeUndefined();
    kit.take('cigarette'); expect(kit.cigarette).toBe(1);
  });
});

describe('water', () => {
  const eyes = { x: 0, y: 1.5, z: 0 }, ahead = { x: 0, y: 0, z: -SPEED }, spot = (): Landing => ({ x: 0, y: 0, z: 0, time: 0 });
  const town = (more: Partial<Town> = {}): Town => ({ feet: { x: 0, y: 0, z: 0 }, height: () => 0, clear: () => 1, car: (_a, _b, far) => far, trams: [], people: [], ...more });
  it('falls in an arc, and lands where gravity says', () => {
    const at = land(eyes, ahead, meeting(town()), spot()), t = Math.sqrt((2 * 1.5) / FALL);
    expect(at.what).toBe('ground'); expect(at.time).toBeCloseTo(t, 1); expect(at.y).toBeCloseTo(0, 1); expect(at.z).toBeCloseTo(-SPEED * t, 0);
    const up = land(eyes, { x: 0, y: SPEED * Math.SQRT1_2, z: -SPEED * Math.SQRT1_2 }, meeting(town()), spot());
    expect(up.z).toBeLessThan(at.z - 4); expect(up.z).toBeGreaterThan(-12);
  });
  it('stops at walls, cars, trams and people, whichever comes first', () => {
    const wall = { clear: (_ax: number, az: number, _bx: number, bz: number) => (az > -3 && bz <= -3 ? (az + 3) / (az - bz) : 1) };
    const at = land(eyes, ahead, meeting(town(wall)), spot()); expect(at.what).toBe('wall'); expect(at.z).toBeCloseTo(-3, 1);
    const who = land(eyes, ahead, meeting(town({ ...wall, people: [5, 0, -2, 0.1, 0, -2] })), spot()); expect(who.what).toBe('person'); expect(who.z).toBeCloseTo(-2, 0);
    expect(land(eyes, ahead, meeting(town({ people: [1, 0, -2] })), spot()).what).toBe('ground');
    expect(land(eyes, ahead, meeting(town({ car: (a, _d, far) => Math.min(far, Math.max(0, a.z + 4)) })), spot()).what).toBe('car');
    expect(land(eyes, ahead, meeting(town({ trams: [{ body: [{ x: -10, y: 0, z: -4 }, { x: 10, y: 0, z: -4 }] }] })), spot()).z).toBeCloseTo(-2.65, 0);
  });
  it('stays in the tram it is used in', () => {
    const roof = { covers: (_x: number, _y: number, z: number) => z > -2 }, at = land(eyes, ahead, meeting(town({ roof, height: () => undefined })), spot());
    expect(at.what).toBe('wall'); expect(at.z).toBeGreaterThan(-2.4);
    expect(land(eyes, { x: 0, y: -3, z: -2 }, meeting(town({ roof, height: () => undefined })), spot()).what).toBe('ground');
  });
  it('makes a car wet and does nothing else to it', () => {
    const { drivers } = new Traffic(JSON.parse(readFileSync('public/map/network.json', 'utf8')) as NetworkData, { height: () => 0, streets: () => [] });
    drivers.parked.push({ kind: 'car', color: 0.5, x: 0, y: 0, z: -5, yaw: 0, pitch: 0, roll: 0, group: 0 } as never, { kind: 'car', color: 0.5, x: 20, y: 0, z: -5, yaw: 0, pitch: 0, roll: 0, group: 0 } as never);
    const meet = meeting(town({ car: (a, d, far) => drivers.meets(a, d, far).far }));
    for (let i = 0; i < 2000; i++) { const at = land(eyes, ahead, meet, spot()); expect(at.what).toBe('car'); drivers.soak(at); }
    const [hit, other] = drivers.parked;
    expect([hit.wet, hit.shot, other.wet]).toEqual([1, undefined, undefined]);
    expect([drivers.parked.length, drivers.wrecks.length, drivers.riders.length]).toEqual([2, 0, 0]);
  });
  it('never reaches the code that blows cars up', () => {
    for (const file of ['index', 'meet', 'spray', 'kit', 'props']) expect(readFileSync(`src/hands/${file}.ts`, 'utf8')).not.toMatch(/\.(shoot|explode|wreck|disaster|burst)\(/);
  });
});

describe('people nearby', () => {
  const crowd = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(), 4), put = (i: number, x: number, z: number) => crowd.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, z));
  it('are found where they stand, and only when they are there', () => {
    put(0, 1, 0); put(1, 3, 0); put(2, 50, 0); put(3, 0.2, 0); crowd.count = 3; crowds.add(crowd); crowd.position.set(100, 5, 0); crowd.updateMatrixWorld();
    expect(close(101.3, 5, 0, 0.5)).toMatchObject({ x: 101, y: 5, z: 0 }); expect(close(100.2, 5, 0, 0.5)).toBeUndefined(); expect(close(101, 12, 0, 0.5)).toBeUndefined();
    expect(about(100, 0, 10, [])).toEqual([101, 5, 0, 103, 5, 0]);
    crowd.visible = false; expect(about(100, 0, 10, [])).toEqual([]); crowd.visible = true;
  });
  it('hop once when they get wet, and come down again', () => {
    let high = 0, jumps = 0, up = false;
    for (let t = 0; t < 3; t += 0.02) { wet(101, 5, 0); step(0.02); const w = Math.max(...uniforms.uHop.value.map((v) => v.w)); high = Math.max(high, w); if (w > 0 && !up) jumps++; up = w > 0; }
    expect(high).toBeGreaterThan(0.1); expect(high).toBeLessThan(0.25); expect(jumps).toBeLessThanOrEqual(4);
    for (let t = 0; t < 1; t += 0.02) step(0.02);
    expect(uniforms.uHop.value.every((v) => v.w === 0)).toBe(true);
  });
  it('look for a while at somebody rude, and then go on', () => {
    rude(100, 5, 2); for (let t = 0; t < 1; t += 0.02) step(0.02); expect(uniforms.uStare.value.w).toBe(1);
    for (let t = 0; t < 4; t += 0.02) step(0.02); expect(uniforms.uStare.value.w).toBe(0);
    crowds.delete(crowd);
  });
});
