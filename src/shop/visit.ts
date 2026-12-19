import * as THREE from 'three';
import { WALK, type Walker } from '../car/walker';
import type { Notice } from '../sim/service';
import type { BigDipper } from '../world/areas/bigdipper';
import { indoors } from '../world/areas/bigdipper/bouquet';
import { BUCKET, STAFF_DOOR, toMap, toPlace, type RecordInfo } from '../world/areas/bigdipper/place';
import { Flowers } from './flowers';
import { LINES, type LineId } from './lines';
import { ARMFUL, kr, Sale } from './sale';

const REACH = 2.1, TALK = 3.4, STOOP = 1.6, HAND_OVER = 2.5; // metres
/** Something in reach that can be used. */
export interface Offer { key: string; label: string; use(): void }
export interface VisitHost {
  notice(n: Notice): void;
  /** Plays a recording of the assistant, and shows what it means. */
  say(line: LineId, meaning: string): void;
  sound(what: 'pick' | 'scan' | 'paid' | 'alarm' | 'hinge'): void;
}

/** The player's time in Big Dipper: looking through records, and paying for them. */
export class Visit {
  readonly sale = new Sale();
  readonly flowers = new Flowers();
  /** Records in the hand, the bag and the flowers, held in front of the eyes. */
  readonly hands = new THREE.Group();
  /** In the shop, or in its doorway. */
  inside = false;
  private readonly held: { mesh: THREE.Mesh; age: number }[] = [];
  private readonly bag = bag();
  private readonly bouquet: THREE.Mesh;
  /** 0 to 1 as the flowers come up into view. */
  private shown = 0;
  /** Seconds until they can be put back: a second click just after taking them is not meant for that. */
  private keep = 0;
  private been = 0;
  private quiet = 0;
  private lines = 0;
  private slot?: number;
  /** Seconds until the boss has got over the shock and says something, and how often he has been caught. */
  private shock = 0;
  private caught = 0;

  constructor(private readonly place: BigDipper, private readonly host: VisitHost) {
    this.hands.visible = false;
    this.bouquet = new THREE.Mesh(place.bucket.flowers.geometry, indoors());
    this.bouquet.renderOrder = 2; this.bouquet.visible = false;
    this.hands.add(this.bag, this.bouquet);
    place.deserted = (away) => this.restock(away);
  }

  /** Not while she is busy with flowers, unless it is about them or about business. */
  private say(line: LineId, now = false): void {
    if (this.quiet > 0 || (this.place.clerk.busy && !now)) return;
    this.quiet = 3;
    this.place.clerk.talk(0.3 + LINES[line][0].length * 0.045 + (LINES[line][0].match(/[.!?]/g) ?? []).length * 0.5);
    this.host.say(line, LINES[line][1]);
  }

  /** What a ray meets that is close enough to use. */
  aim(ray: THREE.Raycaster): Offer | undefined {
    if (!this.inside) {
      if (this.out > 6) return undefined;
      ray.near = 0; ray.far = TALK;
      const there = ray.intersectObject(this.place.bucket.hit, false).length > 0;
      ray.far = Infinity;
      return there ? this.bucket() ?? (this.flowers.at === 'hand' && this.keep <= 0 ? { key: 'flowers', label: 'Put the flowers back', use: () => this.returnFlowers() } : undefined) : undefined;
    }
    const { shop, clerk, till } = this.place;
    ray.near = 0; ray.far = TALK;
    const [hit] = ray.intersectObjects([shop.sleeves, clerk.body, till, shop.staff], true);
    ray.far = Infinity;
    if (!hit) return undefined;
    if (hit.object === shop.staff) return { key: 'staff', label: this.place.staff ? 'Close the door' : 'Open the door (kun ansatte)', use: () => this.staffDoor(!this.place.staff) };
    if (hit.object !== shop.sleeves) return this.counter();
    if (hit.distance > REACH || hit.faceIndex == null) return undefined;
    const slot = shop.slotOf(hit.faceIndex), r = shop.recordAt(slot);
    return r && { key: `slot:${slot}`, label: `${r.artist} – ${r.title} (${r.year}), ${kr(r.price)}`, use: () => this.pick(slot) };
  }
  /** Staff only, but it is not locked. The boss is in there with his dram. */
  private staffDoor(open: boolean): void {
    if (this.place.staff === open) return;
    this.place.staff = open;
    this.host.sound('hinge');
    this.shock = open ? 1.6 : 0;
    if (open) this.place.boss.caught();
  }
  /** Shows what the player is about to take. */
  point(to?: Offer): void {
    const slot = to?.key.startsWith('slot:') ? Number(to.key.slice(5)) : undefined;
    if (slot === this.slot) return;
    this.slot = slot;
    this.place.shop.highlight(slot);
  }

  /** The flowers outside, while there are any. */
  private bucket(): Offer | undefined { return this.flowers.at === 'bucket' ? { key: 'flowers', label: 'Pick up the flowers', use: () => this.takeFlowers() } : undefined; }
  private takeFlowers(): void {
    if (!this.flowers.take()) return;
    this.place.bucket.flowers.visible = false; this.shown = 0; this.keep = 1.5;
    this.host.sound('pick');
    this.host.notice({ text: 'A lovely bouquet. Who could it be for?', tone: 'info' });
  }
  private returnFlowers(): void { if (this.flowers.putBack()) { this.place.bucket.flowers.visible = true; this.host.sound('pick'); } }
  private giveFlowers(): void {
    const { clerk } = this.place, again = this.flowers.given > 0;
    if (!this.flowers.give()) return;
    this.hands.updateMatrixWorld(true);
    this.host.sound('pick');
    clerk.give(this.bouquet, (what) => { this.quiet = 0; this.say(what === 'thanks' ? 'blush' : again ? 'more' : 'flowers', true); });
  }

  /** At the counter: flowers first. Then she adds up, then one pays. */
  counter(): Offer | undefined {
    const { sale } = this;
    if (this.flowers.at === 'hand' && this.away < HAND_OVER) return { key: 'give', label: 'Give her the flowers', use: () => this.giveFlowers() };
    if (sale.rung) return { key: 'pay', label: `Pay ${kr(sale.total)} by card`, use: () => this.pay() };
    if (sale.hand.length) return { key: 'ring', label: `Hand over ${count(sale.hand.length)}, ${kr(sale.total)}`, use: () => this.ring() };
    if (this.place.clerk.busy) return undefined; // she has something nicer to see to
    return { key: 'talk', label: 'Say hello', use: () => { this.place.clerk.wave(); this.say(this.lines++ % 2 ? 'hello' : 'browse'); } };
  }
  /** What is close enough to use without pointing: the counter, or the flowers outside. */
  nearby(w: Walker): Offer | undefined {
    const { u, v } = toPlace(w.x, w.z);
    if (this.inside) return v > 10.4 && v < 12.2 && u > 4.6 ? this.counter() : undefined;
    return this.out < STOOP ? this.bucket() : undefined;
  }

  private pick(slot: number): void {
    const { shop } = this.place, was = this.sale.rung;
    if (this.sale.hand.length >= ARMFUL) return this.host.notice({ text: `You can't carry more than ${ARMFUL}. Pay at the till, or put some back with R`, tone: 'info' });
    const r = shop.take(slot);
    if (!r) return;
    this.sale.pick(r);
    if (was) shop.onCounter([]);
    this.host.sound('pick');
    this.hold(r);
    if (this.sale.hand.length === 2 && this.near(6)) this.say('taste');
  }
  putBack(): void {
    if (this.sale.rung) this.place.shop.onCounter([]);
    const r = this.sale.putBack();
    if (!r) return this.host.notice({ text: 'You have no records to put back', tone: 'info' });
    this.hands.remove(this.held.pop()!.mesh);
    for (const h of this.held) h.mesh.visible = true;
    this.host.sound('pick');
    this.host.notice({ text: `Put back ${r.artist} – ${r.title}`, tone: 'info' });
  }

  private ring(): void {
    const { shop, clerk } = this.place, { sale } = this, n = sale.hand.length;
    sale.ring();
    shop.onCounter(sale.hand.map((r) => r.id));
    for (const h of this.held) h.mesh.visible = false;
    const wait = clerk.finish(); // her hands are full of flowers
    if (wait) this.quiet = 0;
    clerk.ring(0.6 + n * 0.35);
    for (let i = 0; i < n; i++) setTimeout(() => { if (sale.rung) this.host.sound('scan'); }, (wait + 0.5 + i * 0.35) * 1000);
    this.say('ring', true);
  }
  private pay(): void {
    const { shop, clerk } = this.place, cost = this.sale.total, n = this.sale.pay();
    this.host.sound('paid');
    this.host.notice({ text: `Paid ${kr(cost)} for ${count(n)}`, tone: 'good' });
    shop.onCounter([]);
    this.clear();
    clerk.wave();
    this.quiet = 0;
    this.say('thanks', true);
  }

  private near(far: number): boolean { return this.away < far; }
  /** Metres from the assistant, and from the bucket. */
  private away = Infinity;
  private out = Infinity;

  /** Every step of somebody on foot, after they have moved. */
  step(dt: number, w: Walker): void {
    const { u, v } = toPlace(w.x, w.z), { clerk } = this.place, was = this.inside, room = this.place.floor(w.x, w.z) !== undefined;
    this.quiet -= dt; this.keep -= dt;
    if (this.shock > 0 && (this.shock -= dt) <= 0) {
      const line: LineId = this.caught++ % 2 ? 'boss2' : 'boss1';
      this.quiet = 6;
      this.place.boss.talk(LINES[line][0].length * 0.075);
      this.host.say(line, LINES[line][1]);
    }
    // It falls shut behind whoever walks away.
    if (this.place.staff && Math.hypot(u - (STAFF_DOOR[0] + STAFF_DOOR[1]) / 2, v - 17) > 7) this.staffDoor(false);
    this.away = Math.hypot(u - 6.5, v - 13.4);
    this.out = Math.abs(w.y - this.place.group.position.y - BUCKET.y) < 2 ? Math.hypot(u - BUCKET.u, v - BUCKET.v) : 99;
    // Nobody leaves with records they have not paid for.
    if (was && this.sale.hand.length && v < 0.3) {
      const back = toMap(Math.min(7, Math.max(6.15, u)), 0.3);
      w.x = back.x; w.z = back.z;
      if (this.quiet <= 0) { this.host.sound('alarm'); this.host.notice({ text: 'Pay at the till first, or put the records back with R', tone: 'bad' }); this.say('wait', true); }
    }
    this.inside = room && (v > 0.25 || was);
    if (this.inside && !was) { this.been++; clerk.wave(); this.say(this.been > 1 ? 'again' : 'hello'); }
    if (!this.inside && was) { this.point(); if (this.sale.bought.length) { this.quiet = 0; this.say('bye'); } }
    const eyes = this.inside || (room && v > -2) ? at.set(u, w.y + WALK.eye - this.place.group.position.y, -v) : undefined;
    clerk.look(eyes); this.place.boss.look(eyes);
  }

  /** A new bouquet once the player has gone some way off. The last one has made room in the vase by then. */
  private restock(away: number): void { if (this.flowers.step(away)) { this.place.clerk.settle(); this.place.clerk.tidy(); this.place.bucket.flowers.visible = true; } }

  /** Back to the van in one go, by fast travel or to the menu: what has not been paid for stays in the shop, and flowers nobody got go back in the bucket. */
  leave(): void {
    if (this.flowers.putBack()) this.place.bucket.flowers.visible = true;
    this.place.clerk.settle();
    if (this.sale.hand.length) this.place.shop.onCounter([]);
    this.sale.drop(); this.clear(); this.point();
    this.inside = false; this.hands.visible = false;
    this.place.clerk.look(); this.place.boss.look();
    this.place.staff = false; this.shock = 0;
  }

  private hold(r: RecordInfo): void { const mesh = this.place.shop.sleeve(r.id); mesh.renderOrder = 2; this.held.push({ mesh, age: 0 }); this.hands.add(mesh); }
  private clear(): void { for (const { mesh } of this.held) this.hands.remove(mesh); this.held.length = 0; }

  /** Puts the hands before the camera. The newest record is held up to be looked at, then joins the others under the arm. */
  carry(dt: number, camera: THREE.Camera, w: Walker): void {
    this.hands.visible = true;
    this.hands.position.copy(camera.position); this.hands.quaternion.copy(camera.quaternion);
    const sway = Math.sin(w.walked * 4.2) * 0.006, n = this.held.length;
    this.held.forEach((h, i) => {
      h.age += dt;
      const t = Math.min(1, Math.max(0, (h.age - 1.3) / 0.5)), k = t * t * (3 - 2 * t), rise = Math.min(1, h.age / 0.25), back = n - 1 - i;
      h.mesh.position.set(0.02 + 0.2 * k - back * 0.012 * k, -0.02 - 0.16 * k - (1 - rise) * 0.2 + sway + back * 0.012 * k, -0.46 + 0.04 * k - back * 0.008);
      h.mesh.rotation.set(-0.1 - 0.12 * k, -0.1 - 0.35 * k, -0.07 * k + back * 0.03 * k);
      h.mesh.scale.setScalar(0.92 - 0.32 * k);
    });
    const flowers = this.bouquet.visible = this.flowers.at === 'hand';
    this.shown = flowers ? Math.min(1, this.shown + dt / 0.5) : 0;
    const up = this.shown * (2 - this.shown);
    this.bouquet.position.set(-0.2, -0.36 - (1 - up) * 0.3 - sway, -0.5); this.bouquet.rotation.set(-0.12, 0.35, 0.16 + sway * 1.5); this.bouquet.scale.setScalar(0.8);
    this.bag.visible = this.sale.bought.length > 0;
    this.bag.position.set(flowers ? -0.4 : -0.27, (flowers ? -0.33 : -0.27) + sway, flowers ? -0.56 : -0.5);
  }
}
const at = new THREE.Vector3(), count = (n: number) => (n === 1 ? '1 record' : `${n} records`);

/** The shop's paper bag, with seven stars on it. */
function bag(): THREE.Mesh {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, stars = [[40, 60], [88, 74], [122, 98], [160, 116], [170, 160], [222, 158], [226, 108]];
  c.width = c.height = 256;
  g.fillStyle = '#1d3b33'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = g.fillStyle = '#f3efe2'; g.lineWidth = 3; g.beginPath(); stars.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.lineTo(160, 116); g.stroke();
  for (const [x, y] of stars) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
  g.font = '900 34px "Avenir Next", Futura, sans-serif'; g.textAlign = 'center'; g.fillText('big dipper', 128, 222);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.04).rotateY(0.35), new THREE.MeshBasicMaterial({ map }));
  mesh.renderOrder = 2;
  return mesh;
}
