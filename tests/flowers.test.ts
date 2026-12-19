/** The flowers outside Big Dipper, and giving them to the assistant. The canvas is a stand-in: nothing is drawn here. */
import * as THREE from 'three';
import { existsSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { WALK } from '../src/car/walker';
import { LINES, lineFile } from '../src/shop/lines';
import { Visit, type Offer } from '../src/shop/visit';
import type { BigDipper } from '../src/world/areas/bigdipper';
import { Bucket, bouquet } from '../src/world/areas/bigdipper/bouquet';
import { Clerk } from '../src/world/areas/bigdipper/clerk';
import { BUCKET, CLERK, DOOR, FURNITURE, ORIGIN, PORCH, toMap, VASE, WINDOW } from '../src/world/areas/bigdipper/place';
import { RECORDS } from '../src/world/areas/bigdipper/records';

/** A 2D context that swallows whatever is asked of it. */
const ink: any = new Proxy(() => ink, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : ink), set: () => true, apply: () => ink });
let blossoms: THREE.BufferGeometry;
beforeAll(() => { (globalThis as any).document = { createElement: () => ({ getContext: () => ink }) }; blossoms = bouquet(); });

const at = (u: number, v: number, y = 0): any => ({ ...toMap(u, v), y: ORIGIN.y + y, walked: 0 });
/** In front of the bucket, and at the till. */
const OUTSIDE = at(4.6, -1.3, -0.14), TILL = at(6.4, 11.8);
function shop() {
  const clerk = new Clerk(blossoms), bucket = new Bucket(blossoms), group = new THREE.Group(), heard: string[] = [];
  group.position.set(ORIGIN.x, ORIGIN.y, ORIGIN.z); group.add(clerk.group, bucket.group);
  let room = false;
  const place = { group, clerk, bucket, staff: false, till: new THREE.Object3D(), boss: { look() {} }, floor: () => (room ? ORIGIN.y : undefined), shop: { onCounter() {}, highlight() {}, take: (i: number) => RECORDS[i], recordAt: (i: number) => RECORDS[i], sleeve: () => new THREE.Mesh() } } as unknown as BigDipper;
  const visit = new Visit(place, { notice() {}, say: (line) => heard.push(line), sound() {} });
  const go = (w: any) => { room = w === TILL; visit.step(0.1, w); clerk.update(0.1); return visit.nearby(w) as Offer | undefined; };
  const wait = (s: number) => { for (let i = 0; i < s * 20; i++) { visit.step(0.05, TILL); clerk.update(0.05); } };
  return { visit, clerk, bucket, place, heard, go, wait };
}

describe('the flowers outside Big Dipper', () => {
  it('stand clear of the window, the door and the wall', () => {
    expect(BUCKET.u - 0.21).toBeGreaterThan(WINDOW[1]); expect(BUCKET.u + 0.21).toBeLessThan(PORCH[0]); expect(BUCKET.u + 0.21).toBeLessThan(DOOR[0] - 0.4);
    expect(BUCKET.v + 0.17).toBeLessThan(0);
    const [u0, v0, u1, v1, h] = FURNITURE.counter;
    expect(VASE.u - 0.05).toBeGreaterThan(u0); expect(VASE.u).toBeLessThan(u1); expect(VASE.v - 0.05).toBeGreaterThan(v0); expect(VASE.v + 0.05).toBeLessThan(v1); expect(VASE.y).toBe(h);
  });
  it('are picked up by whoever stands by them, and can be put back by pointing', () => {
    const { visit, bucket, go } = shop();
    expect(go(at(4.6, -4))).toBeUndefined();
    const o = go(OUTSIDE)!;
    expect(o.label).toBe('Pick up the flowers');
    o.use();
    expect(visit.flowers.at).toBe('hand'); expect(bucket.flowers.visible).toBe(false); expect(go(OUTSIDE)).toBeUndefined();
    bucket.group.parent!.updateMatrixWorld(true);
    const eye = new THREE.Vector3(OUTSIDE.x, OUTSIDE.y + WALK.eye, OUTSIDE.z), to = bucket.hit.getWorldPosition(new THREE.Vector3());
    const ray = new THREE.Raycaster(eye, to.sub(eye).normalize());
    expect(visit.aim(ray)).toBeUndefined(); // a double click keeps them
    for (let i = 0; i < 16; i++) go(OUTSIDE);
    const back = visit.aim(ray)!;
    expect(back.label).toBe('Put the flowers back'); back.use();
    expect(visit.flowers.at).toBe('bucket'); expect(bucket.flowers.visible).toBe(true);
  });
  it('are given before anything is paid for, and again once there are new ones', () => {
    const { visit, clerk, bucket, place, heard, go, wait } = shop();
    go(OUTSIDE)!.use(); go(TILL);
    (visit as any).pick(3);
    const o = go(TILL)!;
    expect(o.key).toBe('give'); o.use();
    expect(clerk.busy).toBe(true); expect(go(TILL)!.key).toBe('ring');
    wait(14);
    expect(clerk.busy).toBe(false); expect(heard).toEqual(['hello', 'flowers', 'blush']);
    expect(clerk.flowers.position.x + CLERK.u).toBeCloseTo(VASE.u); expect(clerk.older.visible).toBe(false);
    go(OUTSIDE); place.deserted!(20); expect(bucket.flowers.visible).toBe(false);
    place.deserted!(60); expect(bucket.flowers.visible).toBe(true); expect(clerk.flowers.visible).toBe(false); expect(clerk.older.visible).toBe(true);
    go(OUTSIDE)!.use(); go(TILL)!.use(); wait(3);
    expect(heard.at(-1)).toBe('more'); expect(clerk.flowers.visible && clerk.older.visible).toBe(true);
  });
  it('go back in the bucket with whoever leaves in a hurry, and into the vase if she has them', () => {
    const { visit, clerk, bucket, go } = shop();
    go(OUTSIDE)!.use(); go(TILL); visit.leave();
    expect(visit.flowers.at).toBe('bucket'); expect(bucket.flowers.visible).toBe(true);
    go(OUTSIDE)!.use(); go(TILL)!.use(); visit.leave();
    expect(clerk.busy).toBe(false); expect(clerk.flowers.position.x + CLERK.u).toBeCloseTo(VASE.u); expect(visit.flowers.at).toBe('given');
  });
  it('are put away quickly when there are records to ring up', () => {
    for (const after of [0.4, 4, 7]) {
      const { visit, clerk, heard, go, wait } = shop();
      go(OUTSIDE)!.use(); go(TILL); (visit as any).pick(3); go(TILL)!.use(); wait(after);
      go(TILL)!.use(); wait(3);
      expect(clerk.busy).toBe(false); expect(heard).toContain('ring'); expect(go(TILL)!.key).toBe('pay');
    }
  });
  it('have their lines recorded', () => { for (const id of Object.keys(LINES)) expect(existsSync(`public/voice/${lineFile(id)}`), id).toBe(true); });
});

describe('the assistant with flowers in her hands', () => {
  it('keeps hands, stems and petals out of the counter, and nothing jumps', () => {
    const { clerk } = shop(), from = new THREE.Object3D(), bones = (clerk as any).bones as THREE.Bone[], v = new THREE.Vector3(), w = new THREE.Vector3(), was = new THREE.Vector3(), faults: string[] = [];
    clerk.group.parent!.updateMatrixWorld(true);
    from.position.copy(clerk.group.localToWorld(new THREE.Vector3(0, 1.25, 1.7))); clerk.give(from);
    const p = blossoms.getAttribute('position'), [, , , v1, top] = FURNITURE.counter, inCounter = (q: THREE.Vector3) => { clerk.group.worldToLocal(q); return q.y < top - 0.004 && CLERK.v - q.z < v1; };
    for (let t = 0; clerk.busy; t += 1 / 60) {
      clerk.update(1 / 60); clerk.group.updateMatrixWorld(true);
      for (const i of [6, 7, 10, 11]) if (inCounter(bones[i].getWorldPosition(v))) faults.push(`bone ${i} at ${t.toFixed(2)}`);
      if (t > 1.4) for (let i = 0; i < p.count; i += 29) if (inCounter(v.fromBufferAttribute(p, i).applyMatrix4(clerk.flowers.matrixWorld))) { faults.push(`flowers at ${t.toFixed(2)}`); break; }
      w.copy(clerk.flowers.position); const speed = w.distanceTo(was) * 60; if (t > 0 && speed > 2.5) faults.push(`speed ${speed.toFixed(1)} at ${t.toFixed(2)}`); was.copy(w);
    }
    expect(faults).toEqual([]);
  });
});
