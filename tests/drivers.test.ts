import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CAST, onDuty } from '../src/vehicle/driver/cast';
import { Driver } from '../src/vehicle/driver';
import { FACES } from '../src/vehicle/cab/layout';
import { BONE, HAND, PLACE, POINT2, bones, making } from '../src/vehicle/driver/figure';
import { Greeter, type Act, type Seen, type Who } from '../src/vehicle/driver/greet';

const dice = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const HELLO: Act[] = ['raise', 'fingers', 'nod', 'eager', 'busy'], DT = 1 / 30;
const ahead = (x: number, o: Partial<Seen> = {}): Seen => ({ kind: 'tram', ahead: x, side: -3.4, up: 0, facing: -1, ...o });
const driver = (seed: number) => new Greeter(CAST[seed % CAST.length], dice(seed * 7919 + 1));

/** A player who comes from `from` metres ahead at `v`, until well past. Where each greeting began, and what it was. */
function pass(g: Greeter, v: number, o: Partial<Seen> = {}, from = 150, to = -40, own = 8) {
  const began: { act: Act; ahead: number; t: number; hand: number }[] = [];
  let last: Act | undefined;
  for (let x = from, t = 0; v > 0 ? x > to : x < to; x -= v * DT, t += DT) {
    g.step(DT, ahead(x, o), 0, own);
    if (g.act && !last) began.push({ act: g.act, ahead: x, t, hand: g.hand });
    last = g.act;
  }
  return began;
}

describe('drivers of other trams', () => {
  it('greet once per meeting, some two to three seconds before they are side by side', () => {
    for (const v of [8, 14, 20, 25]) for (let seed = 1; seed < 40; seed++) {
      const began = pass(driver(seed), v);
      expect(began).toHaveLength(1);
      expect(HELLO).toContain(began[0].act);
      expect(began[0].ahead / v).toBeGreaterThan(1.9); expect(began[0].ahead / v).toBeLessThan(3);
    }
  });
  it('have the hand up while the player is 10 to 25 m away, or at a walking pace until they have passed', () => {
    for (const v of [3, 6, 10, 16, 22]) for (let seed = 1; seed < 30; seed++) {
      const g = driver(seed);
      let up = false;
      for (let x = 120; x > 0; x -= v * DT) { g.step(DT, ahead(x), 0, v / 2); if (g.act && g.t > 0.45 && g.t < g.long - 0.5 && x > 8 && x < 26) up = true; if (g.act === 'busy') up = true; }
      expect(up, `${v} m/s, ${seed}`).toBe(true);
    }
  });
  it('differ from one another, keep to a habit of their own, and are busy now and then', () => {
    const all = new Map<Act, number>(), one = new Map<Act, number>(), g = driver(3);
    for (let seed = 1; seed < 200; seed++) { const [b] = pass(driver(seed), 12); all.set(b.act, (all.get(b.act) ?? 0) + 1); }
    for (const a of HELLO) expect(all.get(a) ?? 0, a).toBeGreaterThan(4);
    for (let i = 0; i < 60; i++) { const [b] = pass(g, 12); one.set(b.act, (one.get(b.act) ?? 0) + 1); }
    expect(one.get(CAST[3].habit)!).toBeGreaterThan(30);
    expect(one.size).toBeGreaterThan(2);
  });
  it('do not wave through their back, nor at a tram on their own track', () => {
    for (let seed = 1; seed < 30; seed++) {
      expect(pass(driver(seed), -5, { side: 0, facing: 1 }, 12, 90)).toHaveLength(0); // it drives away ahead
      expect(pass(driver(seed), 5, { side: 0.3, facing: 1 }, 90, 34)).toHaveLength(0); // they catch up with it
      expect(pass(driver(seed), 5, { side: 0.2, facing: 1 }, -34, -90)).toHaveLength(0); // it follows them
      expect(pass(driver(seed), 12, { side: -40 })).toHaveLength(0); // another street
    }
    expect(driver(1).answer('wave', ahead(-20))).toBe(false);
    expect(driver(1).answer('wave', ahead(34, { side: 0, facing: 1 }))).toBe(false);
  });
  it('greet a tram that overtakes or is overtaken when it is beside them, with the hand on that side', () => {
    for (const v of [-4, 4]) for (const side of [-3.4, 3.4]) {
      const began = pass(driver(5), v, { side, facing: 1 }, v > 0 ? 60 : -60, v > 0 ? -60 : 60);
      expect(began).toHaveLength(1);
      expect(Math.abs(began[0].ahead)).toBeLessThan(5.1);
      expect(began[0].hand).toBe(Math.sign(side));
    }
  });
  it('take a moment when both stand at a stop, and do it once', () => {
    const g = driver(8);
    let n = 0, first = 0, last: Act | undefined;
    for (let t = 0; t < 60; t += DT) { g.step(DT, ahead(5), 1, 0); if (g.act && !last) { n++; first ||= t; } last = g.act; }
    expect(n).toBe(1); expect(first).toBeGreaterThan(0.4); expect(first).toBeLessThan(4);
  });
  it('greet the van and people on foot more seldom', () => {
    const share = (kind: Who, v: number) => { let n = 0; for (let seed = 1; seed <= 300; seed++) n += pass(driver(seed), v, { kind }, 60, -20, 4).length; return n / 300; };
    expect(share('tram', 8)).toBe(1);
    for (const kind of ['van', 'foot'] as const) { expect(share(kind, 5)).toBeGreaterThan(0.2); expect(share(kind, 5)).toBeLessThan(0.55); }
  });
  it('answer a wave soon and gladly, but not while the hand still rests', () => {
    const g = driver(2);
    g.step(DT, ahead(50, { side: -20 }), 0, 0); g.step(DT, ahead(50, { side: -20 }), 0, 0);
    expect(g.answer('wave', ahead(50, { side: -20 }))).toBe(true);
    expect(g.greeting).toBe(true); expect(g.joy).toBe(1); expect(g.t).toBeGreaterThan(-0.5);
    while (g.act) g.step(DT, ahead(50, { side: -20 }), 0, 0);
    g.answer('wave', ahead(50, { side: -20 })); expect(g.act).toBeUndefined();
    for (let t = 0; t < 6; t += DT) g.step(DT, ahead(50, { side: -20 }), 0, 0);
    g.answer('wave', ahead(50, { side: -20 })); expect(g.greeting).toBe(true);
    expect(driver(2).answer('wave', ahead(70))).toBe(false);
  });
  it('never answer rudeness with anything rude', () => {
    const seen = new Set<Act>();
    for (let seed = 1; seed < 60; seed++) { const g = driver(seed); g.answer('rude', ahead(20)); seen.add(g.act!); expect(g.greeting).toBe(false); }
    expect([...seen].sort()).toEqual(['brows', 'shake', 'surprise']);
    const g = driver(4); g.answer('wave', ahead(20)); g.answer('rude', ahead(18)); expect(g.greeting).toBe(false); // the hand comes down
  });
  it('look at whoever they greet, and else mostly ahead; at an open door towards the platform', () => {
    const g = driver(6);
    let on = 0, all = 0;
    for (let x = 60; x > 3; x -= 10 * DT) { g.step(DT, ahead(x), 0, 8); if (g.act && g.t > 0.1) expect(g.yaw).toBeCloseTo(Math.atan2(-3.4, x), 5); }
    for (let t = 0; t < 120; t += DT) { g.step(DT, undefined, 0, 8); all++; if (Math.abs(g.yaw) < 0.15) on++; }
    expect(on / all).toBeGreaterThan(0.6);
    let door = 0; for (let t = 0; t < 120; t += DT) { g.step(DT, undefined, 1, 0); if (g.yaw > 0.5) door += DT; }
    expect(door).toBeGreaterThan(40);
  });
  it('are the same on the same shift, and nobody drives two trams at once', () => {
    expect(onDuty('17/0/12', () => false)).toBe(onDuty('17/0/12', () => false));
    const out = new Set<number>();
    for (let i = 0; i < 14; i++) out.add(onDuty(`12/1/${i}`, (p) => out.has(p)));
    expect(out.size).toBe(14);
  });
  it('are whole: every corner follows bones that exist, and fits in the cab', () => {
    const { all } = bones(), p = new THREE.Vector3(), frame = new THREE.Matrix4().makeRotationY(Math.PI).setPosition(PLACE).invert();
    // The radio by the side window stands further out than the driver ever reaches; that it is inside the cab's wall is in sl18desk.test.ts.
    const { m, w, h } = FACES.radio, face = frame.clone().multiply(m).invert(), q = new THREE.Vector3();
    const radio = (p: THREE.Vector3): boolean => { q.copy(p).applyMatrix4(face); return Math.abs(q.x) < w / 2 && Math.abs(q.y) < h / 2 && Math.abs(q.z) < 0.01; };
    for (const who of CAST) {
      const steps = making(who); let s = steps.next(); while (!s.done) s = steps.next();
      const g = s.value, { position, skinIndex, skinWeight } = g.attributes;
      expect(g.index!.count / 3).toBeLessThan(12000);
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i);
        if (!(Number.isFinite(p.x + p.y + p.z) && (Math.abs(p.x) < 0.95 || radio(p)) && p.y > 0.9 && p.y < 2.56 && skinIndex.getX(i) < all.length && skinIndex.getY(i) < all.length && Math.abs(skinWeight.getX(i) + skinWeight.getY(i) - 1) < 1e-5)) throw new Error(`${who.hair} ${i} ${p.toArray()}`);
      }
      g.dispose();
    }
  });
  it('wave without a hand through the desk, the glass, the ceiling or their own head', () => {
    const p = new THREE.Vector3(), head = new THREE.Vector3(), hand = new THREE.Vector3();
    for (const [i, who] of CAST.entries()) for (const act of ['raise', 'fingers', 'nod', 'eager'] as const) for (const side of [1, -1] as const) for (const yaw of [0, 0.2, 0.6, 1.2, 1.6]) {
      const d = new Driver(), { all } = d as unknown as { all: THREE.Bone[] };
      d.relieve(i); const g = d.greeter; let up = 0;
      for (let k = 0; k < 400 && !d.group.visible; k++) { const t = performance.now(); while (performance.now() - t < 5.2); d.update(DT, 0, false); }
      g.act = act; g.hand = side; g.yaw = side * yaw; g.long = 3; g.joy = 1; // the hand on the player's side
      for (g.t = 0; g.t < 3; g.t += 2 * DT) {
        d.update(2 * DT, 2, false);
        all[BONE.head].localToWorld(head.set(0, 0.12, 0.01)); const arm = BONE.arm[side > 0 ? 0 : 1];
        for (const [bone, down] of [[HAND, 0], [HAND, -0.06], [POINT2, -0.035]]) {
          all[arm + bone].localToWorld(p.set(0, down, 0)); const at = `${who.hair} ${act} ${side} ${yaw} ${g.t.toFixed(2)} ${p.toArray().map((v) => v.toFixed(2))}`;
          if (Math.abs(p.x) > 0.8 || p.y > 2.6 || p.y < 1.62 || p.z > 0.75 || p.z < -0.3 || p.distanceTo(head) < 0.15) throw new Error(at);
        }
        up = Math.max(up, all[arm + HAND].getWorldPosition(hand).y);
      }
      expect(up).toBeGreaterThan(1.97);
      d.relieve(0);
    }
  });
});
