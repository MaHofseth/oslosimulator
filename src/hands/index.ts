/** Whatever the player has in the right hand, on foot or at the controls: how it is held, what a click does with it, and the wheel it is picked from. */
import * as THREE from 'three';
import type { Notice } from '../sim/service';
import type { Passing } from '../world/areas/karljohansgate/crowd';
import { about, close, kind, rude, step as mind, wet } from '../world/stops/manners';
import { hand, Moving, pistolGrip } from './hand';
import { AGAIN, Kit, PUFF, refuse, SIP, thing, WAVE, type ThingId, type Where } from './kit';
import { meeting, type Town } from './meet';
import { Cigarette, Glass, Pistol, Soaker } from './props';
import { Spray } from './spray';
import { facing, Motion, Waves } from './waves';
import { Wheel } from './wheel';

export type Noise = 'squirt' | 'splash' | 'sip' | 'lighter' | 'puff' | 'pour';
export interface HandsHost {
  notice(n: Notice): void;
  sound(what: Noise): void;
  /** The gun goes off. What it hits is up to the traffic. */
  fire(): void;
  /** Something is taken in the hand, or nothing. */
  changed(id?: ThingId): void;
  /** The player waves, or does something rude: for the drivers of other trams. */
  greet(kind: 'wave' | 'rude'): void;
  /** The name of the wave that was picked, to be shown for a moment. */
  named(name: string): void;
  where(): Where;
  /** What the water can meet, apart from people. */
  town(): Omit<Town, 'people'>;
  /** Water lands on a car here. */
  soak(at: { x: number; y: number; z: number }): void;
}

const FLASH = 0.05; // seconds of light at the muzzle
/** A direction as the player sees it, as the hand sees it. */
const inHand = (q: THREE.Quaternion, x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize().applyQuaternion(q.clone().invert()).toArray();
const ease = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/** Up from 0 to 1 between a and b, and down again between c and d. */
const bump = (t: number, a: number, b: number, c: number, d: number) => ease((t - a) / (b - a)) * (1 - ease((t - c) / (d - c)));

const FINGER = facing([0.04, 1, -0.12], [-0.22, 0.12, 1]);
const SMOKE = { rest: facing([-0.55, 0.62, -0.5], [-0.5, -0.5, 0.35]), lips: facing([-0.62, 0.22, -0.75], [-0.6, -0.3, 0.73]) };
const GLASS = facing([-0.42, 0.03, -0.9], [-0.9, 0, 0.42]);
/** Where the cigarette sits between the fingers, and which way it points. */
const STUB = { at: new THREE.Vector3(-0.0195, -0.0245, -0.1365), way: new THREE.Vector3(-0.1, 0.66, -0.75).normalize() };
/** Where each of them is held before the eyes, in metres. A tall phone screen is narrower, so there it is further in. */
const CARRY: Record<ThingId, [x: number, y: number, z: number]> = { wave: [0.2, -0.235, -0.46], finger: [0.13, -0.175, -0.44], gun: [0.13, -0.13, -0.42], water: [0.13, -0.13, -0.44], cigarette: [0.2, -0.22, -0.42], beer: [0.15, -0.23, -0.46] };
/** The same in the driver's seat: further out and up, clear of the instruments, the signals and most of the mirror. */
const SEAT: typeof CARRY = { wave: [0.395, -0.215, -0.47], finger: [0.37, -0.09, -0.46], gun: [0.34, -0.045, -0.44], water: [0.34, -0.045, -0.46], cigarette: [0.36, -0.1, -0.44], beer: [0.37, -0.115, -0.48] };
const SUNK = 0.11; // metres a hand with nothing to do lies lower there, so that the mirror can be seen
const VIEW = Math.tan((31 * Math.PI) / 180); // the picture all this is arranged in, on foot
const HOLD = 0.65, NEXT = 0.95; // seconds the button is held until it goes through the waves, and for each of them
const JUMP = 90; // m/s: faster than anything drives, so it was put down somewhere else
/** How the one who holds it moves about: the way walked, or in a seat; and whether they look with their own eyes. */
export interface Holder { walked: number; seat: boolean; eyes: boolean }

export class Hands {
  readonly group = new THREE.Group();
  readonly kit = new Kit();
  readonly wheel: Wheel;
  readonly spray: Spray;
  private readonly arms: Record<ThingId, THREE.Group>;
  private readonly pistol = new Pistol(); private readonly soaker = new Soaker(); private readonly cigarette = new Cigarette(); private readonly glass = new Glass();
  /** What is seen. It goes down before the next thing comes up. */
  private shown?: ThingId;
  private raised = 0;
  /** How far down a hand lies that has nothing to do, 0 to 1. */
  private sunk = 1;
  private time = 0; private noise = 0; private wisp = 0; private breath = 0;
  private readonly crowd: number[] = [];
  private jet?: Passing;
  readonly waves = new Waves();
  private readonly motion = new Motion(); private readonly moving = new Moving(this.motion);
  /** A wave in between, with something else in the hand or nothing: that comes back afterwards. */
  private lent = false;
  /** Seconds that the button for waving has been down. */
  private down = 0;
  /** How fast the vehicle goes one sits in, and how that pushes the hand about. */
  private readonly carry = new THREE.Vector3(); private readonly last = new THREE.Vector3(); private riding = false;
  private readonly push = new THREE.Vector3();

  constructor(private readonly host: HandsHost) {
    this.wheel = new Wheel((id) => this.take(id), (id) => refuse(id, host.where()));
    this.spray = new Spray((x, y, z, n) => {
      const { height, feet, roof } = host.town(), h = (ox: number, oz: number) => (roof ? y : height(x + ox, z + oz, feet.y) ?? y);
      n.set(h(-0.3, 0) - h(0.3, 0), 0.6, h(0, -0.3) - h(0, 0.3));
      if (n.x * n.x + n.z * n.z > 0.09) n.set(0, 1, 0); // over an edge
      n.normalize();
    });
    const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), grip = pistolGrip();
    const arm = (geo: THREE.BufferGeometry, ...things: THREE.Object3D[]) => { const g = new THREE.Group(), m = new THREE.Mesh(geo, skin); g.add(m, ...things); g.visible = false; g.matrixAutoUpdate = false; this.group.add(g); return Object.assign(g, { hand: m }); };
    const finger = arm(hand({ fingers: [[78, 102, 62], [4, 7, 5], [76, 104, 62], [74, 102, 60]], thumb: [[-0.046, -0.024, -0.05], [-0.0415, -0.052, -0.071], [-0.0135, -0.063, -0.083]], arm: inHand(FINGER, 0.3, -0.86, 0.3) }));
    finger.hand.quaternion.copy(FINGER);
    const smoker = arm(hand({ fingers: [[24, 34, 16, 2], [27, 36, 18, -5], [52, 62, 34, -4], [60, 66, 36, -7]], thumb: [[-0.045, -0.018, -0.048], [-0.0495, -0.033, -0.078], [-0.033, -0.043, -0.1]], arm: inHand(SMOKE.rest, 0.62, -0.6, 0.45) }), this.cigarette.group);
    this.cigarette.group.position.copy(STUB.at).addScaledVector(STUB.way, -0.024); this.cigarette.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), STUB.way);
    const drinker = arm(hand({ fingers: [[34, 46, 36, 5], [35, 46, 36, 1], [36, 47, 37, -3], [38, 50, 38, -7]], thumb: [[-0.041, -0.024, -0.026], [-0.044, -0.053, -0.0225], [-0.038, -0.081, -0.034]], arm: inHand(GLASS, 0.62, -0.5, 0.62) }), this.glass.group);
    drinker.hand.quaternion.copy(GLASS); drinker.hand.position.set(0, 0.056, 0).sub(new THREE.Vector3(0.004, -0.049, -0.066).applyQuaternion(GLASS));
    const waver = arm(this.moving.geometry); waver.hand.frustumCulled = false;
    this.arms = { wave: waver, finger, gun: arm(grip, this.pistol.group), water: arm(grip, this.soaker.group), cigarette: smoker, beer: drinker };
    this.cigarette.update(1, 0, 0); this.glass.update(1, 0);
    this.group.add(this.spray.group);
  }

  get held(): ThingId | undefined { return this.kit.held; }

  /** Opens the wheel, or closes it. `byKey` while Q is down. */
  toggle(byKey = false, driving = false): void { if (this.wheel.open) this.wheel.close(); else this.wheel.show(this.held, byKey, driving); }

  /** Takes something in the hand. The same once more puts it away, but for an empty glass, which is filled. */
  take(id?: ThingId): void {
    const { kit, host } = this, was = kit.held;
    if (id) {
      const no = refuse(id, host.where());
      if (no) return host.notice({ text: no, tone: 'info' });
      if (id === was && !(id === 'beer' && kit.beer < 0.01)) id = undefined;
    }
    if (!id && !was) return;
    kit.take(id); host.changed(id); this.lent = false;
    if (id !== 'wave') this.waves.chosen = undefined;
    if (!id) return;
    if (id === was) this.raised = 0; // a full glass comes up
    if (id === 'cigarette') host.sound('lighter');
    if (id === 'beer') host.sound('pour');
    const { hint, use } = thing(id), touch = matchMedia('(pointer: coarse)').matches;
    host.notice({ text: touch ? `Tap “${use}”${id === 'water' ? ' and hold it' : ''}` : `${hint}. Q for something else`, tone: 'info' });
  }
  /** Everything away at once, when leaving for somewhere else. */
  drop(): void { if (this.kit.held) { this.kit.take(); this.host.changed(); } this.settle(); this.waves.chosen = undefined; }
  /** The player is somewhere else at once, with the same thing in the hand. */
  settle(): void { this.wheel.close(); this.raised = 0; this.shown = undefined; this.jet = undefined; this.lent = this.riding = false; this.down = 0; this.waves.t = Infinity; this.motion.rest(); this.carry.set(0, 0, 0); this.spray.clear(); for (const a of Object.values(this.arms)) a.visible = false; }

  /** A click, or the key for it. */
  use(): void {
    if (this.wheel.open) return;
    if (this.lent && this.held !== 'wave') { this.waves.t = Infinity; return; } // first it has to come back
    const { host } = this, did = this.kit.use();
    if (did === 'shot') host.fire();
    if (did === 'waved') this.greet();
    if (did === 'shown') { const { feet } = host.town(); rude(feet.x, feet.y, feet.z); host.greet('rude'); }
    if (did === 'puff') host.sound('puff');
    if (did === 'sip') host.sound('sip');
    if (did === 'empty') host.notice({ text: 'The glass is empty. Q, and take a new one', tone: 'info' });
  }

  /** A wave at once, whatever is in the hand. */
  wave(): void {
    const { host, kit } = this;
    if (host.where().full) return host.notice({ text: refuse('wave', host.where())!, tone: 'info' });
    if (this.waves.busy && this.waves.t < AGAIN) return;
    if (kit.held === 'wave') kit.since = 0; else this.lent = true;
    this.greet();
  }
  /** There is a hand up that can wave. */
  get waving(): boolean { return this.held === 'wave' || this.lent; }
  private greet(): void { const { feet } = this.host.town(); this.down = 0; this.waves.start(); kind(feet.x, feet.y, feet.z); this.host.greet('wave'); }
  /** Picks the next wave, or the one before, and shows it. Says whether there was a hand for it. */
  turn(by: number): boolean {
    if (!this.waving) return false;
    if (this.waves.turn(by)) { const { feet } = this.host.town(); kind(feet.x, feet.y, feet.z); this.host.greet('wave'); }
    this.host.named(this.waves.name);
    return true;
  }

  /** Every step of the game. `holding`: the mouse button or the key is down, and `waving`: the one for a quick wave is. */
  step(dt: number, holding: boolean, waving = false): void {
    const { kit, host } = this, no = kit.held && refuse(kit.held, host.where());
    if (no) { kit.take(); host.changed(); host.notice({ text: no, tone: 'info' }); }
    const what = kit.step(dt, holding && !this.wheel.open && !this.lent);
    // Held down, it goes through all of them, and keeps the one at which it is let go.
    if (waving || (holding && kit.held === 'wave')) {
      const was = this.down;
      this.down += dt;
      if (was < HOLD && this.down >= HOLD) { this.waves.keep(); host.named(this.waves.name); } else if (this.down >= HOLD + NEXT) { this.down -= NEXT; this.turn(1); }
    } else this.down = 0;
    if (what === 'finished') { host.changed(); host.notice({ text: 'That one is finished', tone: 'info' }); }
    if (what === 'dry') host.notice({ text: 'Empty. Filling up…', tone: 'info' });
  }

  /** How the vehicle goes, by how the eyes of whoever sits in it move: the hand is pushed about, and smoke and water go along. */
  private ride(dt: number, camera: THREE.Camera, on: boolean): void {
    const { carry, last, push } = this;
    if (dt > 0) {
      V.copy(camera.position).sub(last).divideScalar(dt);
      const jumped = !on || !this.riding || V.length() > JUMP;
      W.copy(V).sub(carry).divideScalar(dt); // how hard it pulls
      if (jumped) carry.set(0, 0, 0); else carry.copy(V);
      if (jumped || W.length() > 60) W.set(0, 0, 0); else W.clampLength(0, 8).applyQuaternion(Q.copy(camera.quaternion).invert());
      push.lerp(W.multiplyScalar(-0.0035), Math.min(1, dt * 4.5));
      last.copy(camera.position); this.riding = on;
    }
  }

  /** Every frame: holds it before the camera, and lets water and smoke go their way. */
  update(dt: number, camera: THREE.PerspectiveCamera, { walked, seat, eyes }: Holder): void {
    const { kit, arms, waves, push } = this, t = kit.since;
    this.time += dt;
    this.ride(dt, camera, seat && eyes);
    if (!eyes) this.spray.air();
    waves.step(dt);
    // The hand is put away only when it is back where it rests.
    if (this.lent && !waves.busy && !this.down) this.lent = false;
    const want = this.lent ? 'wave' : kit.held, quick = this.lent || (this.shown === 'wave' && want !== 'wave');
    if (want !== this.shown && this.raised <= 0) { this.shown = want; if (want === 'wave') { this.motion.rest(); this.sunk = 1; } }
    this.raised = Math.max(0, Math.min(1, this.raised + (want && want === this.shown ? dt : -dt) * (this.shown === 'gun' ? 5 : quick ? 7 : 3.6)));
    const { shown } = this;
    for (const id in arms) arms[id as ThingId].visible = eyes && id === shown && this.raised > 0;
    this.group.visible = true;
    if (shown && this.raised > 0) {
      // Everything is stretched by as much as the view is wider than on foot, so that a hand looks the same in all of them.
      const { elements } = camera.projectionMatrix, wide = 1 / (elements[5] * VIEW), narrow = elements[0] * wide, tall = narrow > 2.4;
      const arm = arms[shown], [x0, low0, z0] = (seat ? SEAT : CARRY)[shown], x = x0 * Math.min(1, (seat ? 0.94 : 1.77) / narrow), y0 = low0 + (tall ? (seat ? 0.02 : shown !== 'gun' ? 0.06 : 0) : 0), // clear of the buttons there
        low = shown === 'gun' ? 1 - this.raised : 1 - ease(this.raised);
      const bob = Math.sin(walked * 4.2) * 0.005, sway = Math.cos(walked * 2.1) * 0.004 + push.x, rest = Math.sin(this.time * 1.4) * 0.0012 + push.y + (seat ? Math.sin(this.time * 23) * Math.sin(this.time * 5.3) * Math.min(1, this.carry.length() / 14) * 0.0011 : 0);
      Q.set(0, 0, 0, 1);
      if (shown === 'wave') {
        const { motion } = this;
        motion.step(dt, waves); this.moving.shape(motion);
        this.sunk += ((waves.busy && waves.left > 0.45 ? 0 : 1) - this.sunk) * (1 - Math.exp(-dt * 9));
        P.set(x + sway, y0 + bob + rest - low * 0.34 - (seat ? this.sunk * SUNK : 0), z0).add(motion.at); Q.copy(motion.turn);
      } else if (shown === 'gun') {
        const kick = Math.exp(-t * 14);
        P.set(x, y0 + bob - low * 0.25, z0 + kick * 0.05); E.set(kick * 0.28 - low * 0.8, 0.07, 0);
        this.pistol.flash.visible = t < FLASH; this.pistol.flash.rotation.z = walked * 50 + t * 90;
      } else if (shown === 'water') {
        const on = kit.squirting ? 1 : 0, shake = on * Math.sin(this.time * 70) * 0.0007, fill = kit.filling ? Math.sin(this.time * 17) * 0.06 : 0;
        P.set(x + sway, y0 + bob + rest + shake - low * 0.25, z0 + on * 0.008); E.set(-low * 0.8, 0.07, fill);
        this.soaker.update(kit.water, kit.squirting);
      } else if (shown === 'finger') {
        const f = t < WAVE ? Math.sin((t / WAVE) * Math.PI) : 0, wag = f && Math.sin(t * 27) * f;
        P.set(x + sway + wag * 0.012, y0 + bob + rest + f * 0.035 - low * 0.34, z0 - f * 0.035); E.set(-low * 0.7 - f * 0.1, 0, wag * 0.07 - 0.05);
      } else if (shown === 'beer') {
        const k = t < SIP.long ? bump(t, 0, SIP.at[0], SIP.at[1], SIP.long) : 0, tilt = k * Glass.lean(kit.beer);
        E.set(tilt, 0, sway * 4 * (1 - k)); Q.setFromEuler(E);
        P.set(x + sway, y0 + bob + rest - low * 0.36, z0).lerp(V.set(0, -0.095, -0.2).sub(W.set(0, 0.148, 0.041).applyQuaternion(Q)), k);
        this.glass.update(kit.beer, tilt);
      } else {
        const k = t < PUFF.long ? bump(t, 0, PUFF.at[0], PUFF.at[1], PUFF.at[1] + 0.55) : 0, pull = t < PUFF.long ? bump(t, PUFF.at[0] - 0.1, PUFF.at[0] + 0.15, PUFF.at[1] - 0.1, PUFF.at[1] + 0.1) : 0;
        Q.slerpQuaternions(SMOKE.rest, SMOKE.lips, k);
        // To the lips with the end of the filter, not with the hand.
        P.set(x + sway, y0 + bob + rest - low * 0.3, z0).lerp(V.set(0.004, -0.095, -0.2).sub(W.copy(this.cigarette.group.position).applyQuaternion(Q)), k);
        this.cigarette.update(kit.cigarette, pull, this.time);
      }
      if (shown !== 'wave' && shown !== 'cigarette' && shown !== 'beer') Q.setFromEuler(E);
      P.z += push.z;
      // It would fill a tall phone screen, so there it is smaller where the way ahead matters.
      const size = tall ? (seat ? 0.68 : shown === 'wave' ? 0.8 : 1) : 1;
      Q.premultiply(R.setFromAxisAngle(Z, -push.x * 2.2));
      M.compose(camera.position, camera.quaternion, W.set(wide, wide, 1)); arm.matrix.compose(P, Q, V.set(size, size, size)).premultiply(M); arm.matrixWorldNeedsUpdate = true;
      if (dt > 0 && eyes) this.emit(dt, camera, shown);
    }
    if (!kit.squirting) this.jet = undefined;
    mind(dt);
    this.spray.update(dt, camera, this.carry);
  }

  private emit(dt: number, camera: THREE.Camera, shown: ThingId): void {
    const { kit, spray, host } = this, t = kit.since;
    if (shown === 'cigarette') {
      this.arms.cigarette.updateMatrixWorld(true);
      for (this.wisp += dt * 11; this.wisp >= 1; this.wisp--) spray.puff(this.cigarette.tip.getWorldPosition(V), around(0.012), 0.11, around(0.012), 1.5, 0.004, 0.035, 0.34);
      if (t > PUFF.out[0] && t < PUFF.out[1]) for (this.breath += dt * 34; this.breath >= 1; this.breath--) {
        const { x, y, z } = camera.getWorldDirection(W), v = 1.5 + Math.random() * 1.1;
        V.set(0, -0.07, -0.2).applyQuaternion(camera.quaternion).add(camera.position);
        spray.puff(V, x * v + around(0.22), y * v - 0.15 + around(0.14), z * v + around(0.22), 1.6 + Math.random() * 1.4, 0.015, 0.2 + Math.random() * 0.2, 0.14);
      }
    }
    if (!kit.squirting || shown !== 'water' || this.raised < 0.8) return;
    if ((this.noise -= dt) <= 0) { this.noise = 0.085; host.sound('squirt'); if (spray.target.what && Math.random() < 0.5) host.sound('splash'); }
    this.arms.water.updateMatrixWorld(true);
    const town = host.town(), { carry } = this, from = this.soaker.nozzle.getWorldPosition(V), dir = camera.getWorldDirection(W);
    // Straight ahead from the eyes a few metres out, so that it goes where the crosshairs are, and a little up.
    dir.multiplyScalar(7).add(camera.position).sub(from).normalize(); dir.y += 0.1; dir.normalize();
    const hit = spray.squirt(dt, from, dir, meeting({ ...town, people: about(from.x, from.z, 13 + carry.length() * 1.5, this.crowd) }), carry);
    const flat = Math.hypot(dir.x, dir.z) || 1;
    this.jet = { x: hit.x, z: hit.z, dx: dir.x / flat, dz: dir.z / flat, back: 0.6, ahead: 0.8, room: 1.1 };
    if (hit.what === 'person') { const who = close(hit.x, hit.y, hit.z, 0.6); if (who) wet(who.x, who.y, who.z); }
    if (hit.what === 'car') host.soak(hit);
  }
  /** What people in the street step away from. */
  get wetting(): readonly Passing[] { return this.jet ? [this.jet] : []; }
}
const around = (v: number) => (Math.random() - 0.5) * 2 * v;
const P = new THREE.Vector3(), V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), E = new THREE.Euler(), M = new THREE.Matrix4(), Z = new THREE.Vector3(0, 0, 1);
