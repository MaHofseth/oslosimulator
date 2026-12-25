import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Flesh } from '../src/hands/flesh';
import { Moving } from '../src/hands/hand';
import { AGAIN, Kit, PUFF, refuse, SIP, THINGS, WAVE, type ThingId } from '../src/hands/kit';
import { meeting, type Town } from '../src/hands/meet';
import { FALL, land, SPEED, Spray, type Landing } from '../src/hands/spray';
import { ARM, BENDS, FINGERS, joints, Motion, SIZE, Waves, WAVES } from '../src/hands/waves';
import { PARTS, placeAt, pressed } from '../src/hands/wheel';
import * as THREE from 'three';
import type { NetworkData } from '../src/map';
import { about, close, crowds, kind, rude, step, uniforms, wet } from '../src/world/stops/manners';
import { Traffic } from '../src/world/traffic';

const street = { shop: false, tram: false };
const pass = (kit: Kit, seconds: number, holding = false) => { for (let t = 0; t < seconds - 1e-9; t += 0.02) kit.step(0.02, holding); };

describe('the wheel', () => {
  it('has the six things the player asked for, the wave first, from the top and clockwise', () => {
    expect(THINGS.map((t) => t.id)).toEqual(['wave', 'finger', 'gun', 'water', 'cigarette', 'beer']);
    THINGS.forEach((_, i) => { const a = (i / PARTS) * Math.PI * 2; expect(placeAt(Math.sin(a) * 80, -Math.cos(a) * 80, 30)).toBe(i); });
  });
  it('changes halfway between two places, and has empty hands in the middle', () => {
    const at = (degrees: number, r = 80) => placeAt(Math.sin((degrees * Math.PI) / 180) * r, -Math.cos((degrees * Math.PI) / 180) * r, 30);
    expect([at(-29), at(29), at(31), at(89), at(91), at(181), at(241), at(329), at(331)]).toEqual([0, 0, 1, 1, 2, 3, 4, 5, 0]);
    expect(at(90, 29)).toBe('middle'); expect(placeAt(0, 0, 30)).toBe('middle'); expect(at(80, 5000)).toBe(1);
  });
});

describe('what is refused where', () => {
  const none = (where: Parameters<typeof refuse>[1]) => THINGS.filter((t) => refuse(t.id, where)).map((t) => t.id);
  it('is nothing in the street', () => { expect(none(street)).toEqual([]); });
  it('is guns, water and smoke in the shop', () => { expect(none({ shop: true, tram: false })).toEqual(['gun', 'water', 'cigarette']); });
  it('is guns, smoke and beer in the tram', () => { expect(none({ shop: false, tram: true })).toEqual(['gun', 'cigarette', 'beer']); });
  it('is everything with records under the arm', () => { expect(none({ shop: true, tram: false, full: true })).toHaveLength(6); });
});

describe('at the controls', () => {
  const main = readFileSync('src/main.ts', 'utf8');
  it('is refused nothing, unlike in the saloon and the shop', () => { for (const { id } of THINGS) expect(refuse(id, { shop: false, tram: false, full: false })).toBeUndefined(); for (const where of [{ shop: true, tram: false }, { shop: false, tram: true }]) expect(refuse('wave', where)).toBeUndefined(); });
  it('leaves power, brakes, steering, points, bell and the rest to the vehicle while the wheel is open', () => {
    for (const code of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyX', 'KeyB', 'KeyH', 'KeyZ', 'KeyO', 'KeyL', 'KeyT', 'KeyM', 'ShiftLeft', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) expect(pressed(code, true), code).toBeUndefined();
    for (const code of ['KeyV', 'KeyG', 'KeyP']) expect(pressed(code, true)).toBe('leave');
    expect([1, 6, 0, 7].map((n) => pressed(`Digit${n}`, true))).toEqual([0, 5, 'middle', 'none']); expect(pressed('Numpad2', true)).toBe(1);
    expect([pressed('Enter', true), pressed('KeyQ', true), pressed('Tab', true), pressed('Tab', true, true)]).toEqual(['choose', 'close', 'on', 'back']);
    expect([pressed('Space', false), pressed('ArrowRight', false), pressed('ArrowUp', false), pressed('KeyW', false)]).toEqual(['choose', 'on', 'back', undefined]);
  });
  it('has keys of its own that mean nothing else, in every seat and on foot', () => {
    const tables = ['handKeys', 'keys', 'carKeys', 'looseKeys', 'footKeys'].map((name) => { const at = main.search(new RegExp(`const ${name}: .*? = \\{`)); return { name, text: main.slice(at, name === 'handKeys' ? main.indexOf('\n', at) : main.indexOf('\n  };', at)) }; });
    for (const { name, text } of tables) { expect(text.length, name).toBeGreaterThan(80); for (const key of ['KeyQ', 'KeyU', 'KeyY']) expect(text.split(`${key}:`).length - 1, `${name} ${key}`).toBe(name === 'handKeys' ? 1 : 0); if (name !== 'handKeys') expect(text).toContain('...handKeys'); }
    for (const name of ['STROLL', 'DRIVE']) { const held = new RegExp(new RegExp(`${name} = /(.+?)/[,;]`).exec(main)![1]); for (const key of ['KeyQ', 'KeyU', 'KeyY']) expect(held.test(key), `${name} ${key}`).toBe(false); }
    expect(readFileSync('src/vehicle/cab/layout.ts', 'utf8')).not.toMatch(/'Key[QEUY]'/);
  });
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

  it('waves again and again, also before the last one is over', () => { const kit = holding('wave'); let n = 0; for (let t = 0; t < 2; t += 0.02) { if (kit.use() === 'waved') n++; kit.step(0.02, true); } expect(n).toBe(Math.ceil(2 / (AGAIN + 0.01))); });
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
  it('goes along with the vehicle it comes out of', () => {
    const spray = new Spray(), from = new THREE.Vector3(0, 2, 0), dir = new THREE.Vector3(0, 0, -1), still = { ...spray.squirt(0.01, from, dir, meeting(town())) }, at = spray.squirt(0.01, from, dir, meeting(town()), { x: 0, y: 0, z: -20 });
    expect(at.what).toBe('ground'); expect(at.z - still.z).toBeCloseTo(-20 * at.time, 1); expect(at.time).toBeCloseTo(still.time, 3);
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
    for (const file of ['index', 'meet', 'spray', 'kit', 'props', 'waves']) expect(readFileSync(`src/hands/${file}.ts`, 'utf8')).not.toMatch(/\.(shoot|explode|wreck|disaster|burst)\(/);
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
    kind(100, 5, 2); expect(uniforms.uKind.value).toBe(1); for (let t = 0; t < 1; t += 0.02) step(0.02); expect(uniforms.uStare.value.w).toBe(1);
    for (let t = 0; t < 3; t += 0.02) step(0.02); expect(uniforms.uStare.value.w).toBe(0);
    rude(100, 5, 2); expect(uniforms.uKind.value).toBe(0); for (let t = 0; t < 1; t += 0.02) step(0.02); expect(uniforms.uStare.value.w).toBe(1);
    for (let t = 0; t < 4; t += 0.02) step(0.02); expect(uniforms.uStare.value.w).toBe(0);
    crowds.delete(crowd);
  });
});

describe('waving', () => {
  const pose = new Float64Array(SIZE), bones = new Float64Array(63), at = (i: number) => new THREE.Vector3(bones[i * 3], bones[i * 3 + 1], bones[i * 3 + 2]);
  /** How close two bones come. */
  const apart = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => { let best = Infinity; const l = new THREE.Line3(c, d), p = new THREE.Vector3(), q = new THREE.Vector3(); for (let k = 0; k <= 12; k++) { p.lerpVectors(a, b, k / 12); best = Math.min(best, l.closestPointToPoint(p, true, q).distanceTo(p)); } return best; };
  const THICK = [...FINGERS.map((f) => f[2]), 0.0095];
  function sound(p: ArrayLike<number>, why: string): void {
    for (let i = 0; i < 4; i++) { const [k, m, e, aside] = [0, 1, 2, 3].map((c) => p[BENDS + i * 4 + c]); expect(k > -32 && k < 98 && m > -14 && m < 112 && e > -12 && e < 72 && Math.abs(aside) < 24, `${why}: finger ${i} ${k} ${m} ${e} ${aside}`).toBe(true); }
    joints(p, bones);
    for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) for (let a = 0; a < 3; a++) for (let b = j === 4 ? 1 : 0; b < 3; b++) {
      if (a === 0 && b === 0 && j < 4) continue; // where they leave the hand they touch
      const room = apart(at(i * 4 + a), at(i * 4 + a + 1), at(j * 4 + b), at(j * 4 + b + 1));
      expect(room, `${why}: ${i}.${a} and ${j}.${b}`).toBeGreaterThan((THICK[i] + THICK[j]) * 0.7);
    }
  }
  const back = new THREE.Vector3(), elbow = new THREE.Vector3();
  /** How far the wrist is bent, in degrees. */
  const wrist = (m: Motion) => back.set(0, 0, 1).applyQuaternion(m.turn).angleTo(elbow.set(m.pose[ARM], m.pose[ARM + 1], m.pose[ARM + 2])) * 57.3;

  it('has many ways, all with names, each from rest and back to it in 1 to 2.5 seconds', () => {
    expect(WAVES.length).toBeGreaterThanOrEqual(10); expect(new Set(WAVES.map((w) => w.name)).size).toBe(WAVES.length);
    const rest = new Float64Array(SIZE); WAVES[0].at(0, rest);
    for (const w of WAVES) { expect(w.long).toBeGreaterThanOrEqual(1); expect(w.long).toBeLessThanOrEqual(2.5); for (const t of [0, w.long]) { w.at(t, pose); pose.forEach((v, i) => expect(v, w.name).toBeCloseTo(rest[i], 6)); } }
  });
  it('keeps joints within what they can do, and fingers out of each other, at every moment', () => {
    WAVES.forEach((w, i) => {
      const motion = new Motion(), waves = new Waves(); waves.chosen = i; waves.start();
      const was = new THREE.Vector3(), q = new THREE.Quaternion();
      for (let t = 0; t < w.long + 0.5; t += 1 / 60) {
        was.copy(motion.at); q.copy(motion.turn); waves.step(1 / 60); motion.step(1 / 60, waves);
        sound(motion.pose, `${w.name} at ${t.toFixed(2)}`);
        expect(wrist(motion), `${w.name} at ${t.toFixed(2)}`).toBeLessThan(60);
        expect(was.distanceTo(motion.at), w.name).toBeLessThan(0.035); expect(q.angleTo(motion.turn), w.name).toBeLessThan(0.36); // nothing jumps
      }
      expect(motion.at.length(), w.name).toBeLessThan(0.002);
    });
  });
  it('goes over from one to another without a jump', () => {
    const motion = new Motion(), waves = new Waves(), was = new THREE.Vector3(), q = new THREE.Quaternion();
    for (let n = 0; n < 60; n++) { waves.start(); for (let t = 0; t < 0.2 + (n % 7) * 0.2; t += 1 / 60) { was.copy(motion.at); q.copy(motion.turn); waves.step(1 / 60); motion.step(1 / 60, waves); expect(was.distanceTo(motion.at)).toBeLessThan(0.075); expect(q.angleTo(motion.turn)).toBeLessThan(0.6); } }
  });
  it('never plays one twice in a row, and all of them before long', () => {
    const waves = new Waves(); let last = -1; const seen = new Set<number>();
    for (let n = 0; n < 500; n++) { waves.start(); expect(waves.now).not.toBe(last); last = waves.now; if (n < WAVES.length) seen.add(last); }
    expect(seen.size).toBe(WAVES.length);
  });
  it('lets one be picked, and goes back to all of them', () => {
    const waves = new Waves(); expect(waves.turn(1)).toBe(true); expect(waves.name).toBe(WAVES[0].name);
    for (let n = 0; n < 3; n++) { waves.start(); expect(waves.now).toBe(0); }
    expect(waves.turn(-1)).toBe(false); expect(waves.chosen).toBeUndefined(); waves.turn(-1); expect(waves.chosen).toBe(WAVES.length - 1);
    waves.turn(1); waves.start(); waves.keep(); expect(waves.name).toBe(WAVES[waves.now].name);
  });
});

describe('the skin of the hand', () => {
  const size = Flesh.size(), index = Flesh.index;
  it('is closed: every edge has a bit of skin on either side, but for the nails and the end up the sleeve', () => {
    const sides = new Map<string, number>(), motion = new Motion(), { geometry } = new Moving(motion), z = geometry.attributes.position, nails = size - 5 * 7 * 9;
    for (let t = 0; t < index.length; t += 3) for (let k = 0; k < 3; k++) { const a = index[t + k], b = index[t + ((k + 1) % 3)], key = a < b ? `${a} ${b}` : `${b} ${a}`; sides.set(key, (sides.get(key) ?? 0) + 1); }
    let open = 0;
    for (const [key, n] of sides) { const [a, b] = key.split(' ').map(Number); if (a >= nails || b >= nails) continue; if (n !== 2 && Math.hypot(z.getX(a), z.getY(a), z.getZ(a)) < 0.035) open++; }
    expect(open).toBe(0);
  });
  it('neither tears nor is drawn out in any wave, and reaches the tip of every finger', () => {
    const at = new Float64Array(63);
    WAVES.forEach((w, i) => {
      const motion = new Motion(), waves = new Waves(), moving = new Moving(motion), pos = moving.geometry.attributes.position, nor = moving.geometry.attributes.normal;
      waves.chosen = i; waves.start();
      for (let t = 0, n = 0; t < w.long; t += 1 / 60, n++) {
        waves.step(1 / 60); motion.step(1 / 60, waves);
        if (n % 12) continue;
        moving.shape(motion);
        let long = 0, bad = 0;
        for (let e = 0; e < index.length; e += 3) long = Math.max(long, Math.hypot(pos.getX(index[e]) - pos.getX(index[e + 1]), pos.getY(index[e]) - pos.getY(index[e + 1]), pos.getZ(index[e]) - pos.getZ(index[e + 1])));
        for (let v = 0; v < size; v++) { const l = Math.hypot(nor.getX(v), nor.getY(v), nor.getZ(v)); if (!(Math.abs(l - 1) < 0.01) || !Number.isFinite(pos.getX(v) + pos.getY(v) + pos.getZ(v))) bad++; }
        expect(bad, w.name).toBe(0); expect(long, w.name).toBeLessThan(0.02);
        joints(motion.pose, at);
        for (let f = 0; f < 5; f++) { const o = (f * 4 + 3) * 3; let near = 1; for (let v = 0; v < size; v++) near = Math.min(near, Math.hypot(pos.getX(v) - at[o], pos.getY(v) - at[o + 1], pos.getZ(v) - at[o + 2])); expect(near, `${w.name}, finger ${f}`).toBeLessThan(0.006); }
      }
    });
  });
});
