import * as THREE from 'three';
import { WALK, type Walker } from '../car/walker';
import type { Notice } from '../sim/service';
import type { BigDipper } from '../world/areas/bigdipper';
import { STAFF_DOOR, toMap, toPlace, type RecordInfo } from '../world/areas/bigdipper/place';
import { LINES, type LineId } from './lines';
import { ARMFUL, kr, Sale } from './sale';

const REACH = 2.1, TALK = 3.4; // metres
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
  /** Records in the hand, the bag, held in front of the eyes. */
  readonly hands = new THREE.Group();
  /** In the shop, or in its doorway. */
  inside = false;
  private readonly held: { mesh: THREE.Mesh; age: number }[] = [];
  private readonly bag = bag();
  private been = 0;
  private quiet = 0;
  private lines = 0;
  private slot?: number;
  /** Seconds until the boss has got over the shock and says something, and how often he has been caught. */
  private shock = 0;
  private caught = 0;

  constructor(private readonly place: BigDipper, private readonly host: VisitHost) {
    this.hands.visible = false;
    this.hands.add(this.bag);
  }

  private say(line: LineId): void {
    if (this.quiet > 0) return;
    this.quiet = 3;
    this.place.clerk.talk(LINES[line][0].length * 0.062);
    this.host.say(line, LINES[line][1]);
  }

  /** What a ray meets that is close enough to use. */
  aim(ray: THREE.Raycaster): Offer | undefined {
    if (!this.inside) return undefined;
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

  /** At the counter: first she adds up, then one pays. */
  counter(): Offer {
    const { sale } = this;
    if (sale.rung) return { key: 'pay', label: `Pay ${kr(sale.total)} by card`, use: () => this.pay() };
    if (sale.hand.length) return { key: 'ring', label: `Hand over ${count(sale.hand.length)}, ${kr(sale.total)}`, use: () => this.ring() };
    return { key: 'talk', label: 'Say hello', use: () => { this.place.clerk.wave(); this.say(this.lines++ % 2 ? 'hello' : 'browse'); } };
  }
  /** Close enough to the counter to use it without pointing. */
  atCounter(w: Walker): boolean { const { u, v } = toPlace(w.x, w.z); return this.inside && v > 10.4 && v < 12.2 && u > 4.6; }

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
    clerk.ring(0.6 + n * 0.35);
    for (let i = 0; i < n; i++) setTimeout(() => { if (sale.rung) this.host.sound('scan'); }, 500 + i * 350);
    this.say('ring');
  }
  private pay(): void {
    const { shop, clerk } = this.place, cost = this.sale.total, n = this.sale.pay();
    this.host.sound('paid');
    this.host.notice({ text: `Paid ${kr(cost)} for ${count(n)}`, tone: 'good' });
    shop.onCounter([]);
    this.clear();
    clerk.wave();
    this.quiet = 0;
    this.say('thanks');
  }

  private near(far: number): boolean { return this.away < far; }
  private away = Infinity;

  /** Every step of somebody on foot, after they have moved. */
  step(dt: number, w: Walker): void {
    const { u, v } = toPlace(w.x, w.z), { clerk } = this.place, was = this.inside, room = this.place.floor(w.x, w.z) !== undefined;
    this.quiet -= dt;
    if (this.shock > 0 && (this.shock -= dt) <= 0) {
      const line: LineId = this.caught++ % 2 ? 'boss2' : 'boss1';
      this.quiet = 6;
      this.place.boss.talk(LINES[line][0].length * 0.075);
      this.host.say(line, LINES[line][1]);
    }
    // It falls shut behind whoever walks away.
    if (this.place.staff && Math.hypot(u - (STAFF_DOOR[0] + STAFF_DOOR[1]) / 2, v - 17) > 7) this.staffDoor(false);
    this.away = Math.hypot(u - 6.5, v - 13.4);
    // Nobody leaves with records they have not paid for.
    if (was && this.sale.hand.length && v < 0.3) {
      const back = toMap(Math.min(7, Math.max(6.15, u)), 0.3);
      w.x = back.x; w.z = back.z;
      if (this.quiet <= 0) { this.host.sound('alarm'); this.host.notice({ text: 'Pay at the till first, or put the records back with R', tone: 'bad' }); this.say('wait'); }
    }
    this.inside = room && (v > 0.25 || was);
    if (this.inside && !was) { this.been++; clerk.wave(); this.say(this.been > 1 ? 'again' : 'hello'); }
    if (!this.inside && was) { this.point(); if (this.sale.bought.length) { this.quiet = 0; this.say('bye'); } }
    const eyes = this.inside || (room && v > -2) ? at.set(u, w.y + WALK.eye - this.place.group.position.y, -v) : undefined;
    clerk.look(eyes); this.place.boss.look(eyes);
  }

  /** Back to the van in one go, by fast travel or to the menu: what has not been paid for stays in the shop. */
  leave(): void {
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
    this.bag.visible = this.sale.bought.length > 0;
    this.bag.position.set(-0.27, -0.27 + sway, -0.5);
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
