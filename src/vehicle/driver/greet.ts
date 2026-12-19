/**
 * What goes on in the head of another tram's driver: where they look, and whether, when and how they greet the player.
 * No graphics here. Places are seen from the driver's eyes: metres ahead, to the right, and up.
 */
export type Who = 'tram' | 'van' | 'foot';
export interface Seen {
  kind: Who; ahead: number; side: number; up: number;
  /** 1 when the player faces the same way as the driver, -1 when they face each other. */ facing: number;
}
/** The ways to say hello, and what they do when somebody is rude. `busy` is a nod without a hand. */
export type Act = 'raise' | 'fingers' | 'nod' | 'eager' | 'busy' | 'shake' | 'brows' | 'surprise';
/** Somebody's own way of greeting, and whether the hand nearest to whoever comes does it, or always the right one. */
export interface Manner { habit: Act; near: boolean }

const WAVES: Act[] = ['raise', 'fingers', 'nod', 'eager'], LONG: Record<Act, number> = { raise: 2.7, fingers: 2.1, nod: 2.1, eager: 3.2, busy: 1.2, shake: 2.2, brows: 1.9, surprise: 2 };
/** Seconds before they are side by side that a greeting starts, the metres it may start within, and how far aside somebody may be. */
const LEAD = 2.6, FIRST = 17, LAST = 60, BEST = 12, WIDE = { tram: 14, van: 11, foot: 9 };
/** How many of them greet at all. People in the street should not have every tram waving at them. */
const CHANCE = { tram: 1, van: 0.4, foot: 0.3 }, BUSY = 0.09, FLASH = 0.06, RING = 0.05;
/** How far off a wave or something rude is answered, and for how long after a greeting the hand rests. */
const ANSWERS = 60, RESTS = 5;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export class Greeter {
  /** What they are doing, how long they have been at it (below 0: just about to), and how long it takes. */
  act?: Act; t = 0; long = 0;
  /** Which hand: 1 the right one, -1 the left. */ hand: 1 | -1 = 1;
  /** 0 is friendly, 1 delighted. */ joy = 0;
  /** Where they look: radians to the right and up. */ yaw = 0; pitch = 0;
  /** The headlights flash. */ flash = false;
  private ring = false;
  private blinks = false;
  private met = false;
  private since = Infinity;
  private glance = 0;
  private wait = 1;
  private patience = -1;
  private closing = 0;
  private was?: number;
  private steady = 0;

  constructor(private readonly manner: Manner, private readonly random: () => number = Math.random) {}

  get greeting(): boolean { return !!this.act && WAVES.includes(this.act); }
  /** Whether the bell is to be rung now. Says so once. */
  get rings(): boolean { const r = this.ring && this.t >= 0.15; if (r) this.ring = false; return r; }

  /** One frame. `me` is the player, if there is anybody to greet; `doors` is the side they are open on (1 right), and `v` the tram's own speed. */
  step(dt: number, me?: Seen, doors = 0, v = 0): void {
    if (!dt) return;
    this.since += dt;
    if (this.act && (this.t += dt) >= this.long) { this.act = undefined; this.blinks = this.ring = false; this.since = 0; this.wait = 0; }
    this.flash = this.blinks && ((this.t > 0.05 && this.t < 0.25) || (this.t > 0.42 && this.t < 0.66));
    this.measure(dt, me);
    if (me) this.meet(dt, me, v);
    // Whoever is greeted is looked at, from a moment before the hand goes up.
    if (me && this.act && inSight(me, 0.45)) this.face(me);
    else if ((this.wait -= dt) <= 0) this.idle(doors, v);
  }

  /** The player does something from where they are. Says whether the driver has seen it. */
  answer(kind: 'wave' | 'rude', me: Seen): boolean {
    if (Math.hypot(me.ahead, me.side) > ANSWERS || !this.sees(me)) return false;
    this.met = true;
    if (kind === 'rude') {
      if (this.act && !this.greeting && this.act !== 'busy') return true;
      const r = this.random();
      this.start(r < 0.4 ? 'shake' : r < 0.7 ? 'brows' : 'surprise', me, 0.2 + this.random() * 0.3, 0);
    } else if (this.greeting) { // already at it: all the more so
      this.joy = 1; this.long = Math.max(this.long, Math.min(this.t + 1.8, 5));
    } else if (!this.act && this.since > RESTS) this.start(this.manner.habit === 'eager' || this.random() < 0.45 ? 'eager' : this.random() < 0.6 ? 'raise' : this.manner.habit, me, 0.15 + this.random() * 0.25, 1);
    return true;
  }

  // --- the meeting ---

  /** How fast the player comes nearer along the driver's way, evened out. */
  private measure(dt: number, me?: Seen): void {
    if (!me) { this.was = undefined; this.steady = 0; this.met = false; this.patience = -1; return; }
    const v = this.was === undefined ? 0 : (this.was - me.ahead) / dt;
    if (this.was === undefined || Math.abs(v) > 70) { this.closing = 0; this.steady = 0; } // just come, or moved by magic
    else { this.closing = this.steady ? this.closing + (v - this.closing) * Math.min(1, dt * 5) : v; this.steady += dt; }
    this.was = me.ahead;
    const away = Math.hypot(me.ahead, me.side);
    if (away > 110 || (away > 45 && this.since > 30 && !this.act)) { this.met = false; this.patience = -1; }
  }

  private meet(dt: number, me: Seen, v: number): void {
    if (this.met || this.act || this.steady < 0.1 || !this.sees(me) || Math.abs(me.side) > WIDE[me.kind]) return;
    const { closing } = this, away = Math.hypot(me.ahead, me.side), alongside = me.kind !== 'foot' && me.facing > 0.2;
    let now: boolean;
    if (me.kind === 'foot') now = v < 7 && away < 13 && (v < 0.5 ? this.waited(dt) : me.ahead < clamp(v * LEAD, 5, 12));
    else if (alongside) now = Math.abs(me.side) < 7 && (Math.abs(closing) > 1 || this.waited(dt));
    else if (closing > 1) now = me.ahead < clamp(closing * LEAD, FIRST, LAST);
    else now = away < FIRST && this.waited(dt);
    if (!now) return;
    this.met = true;
    if (this.random() >= CHANCE[me.kind]) return;
    const r = this.random(), act = r < BUSY ? 'busy' : r < 0.66 ? this.manner.habit : WAVES[Math.floor(this.random() * WAVES.length)];
    this.start(act, me, 0, act === 'eager' ? 0.6 : this.random() * 0.4);
    if (closing > 1 && !alongside && me.kind !== 'foot') {
      // At its best when they are BEST metres apart, or a good second; at a walking pace it lasts until they have passed, within reason.
      this.t = -Math.max(0, (me.ahead - Math.max(BEST, closing * 1.15)) / closing - this.long / 2);
      if (act !== 'busy') this.long = clamp((me.ahead + 1) / closing + this.t, this.long, this.long + 1.2);
    }
    const s = this.random();
    if (act !== 'busy' && me.kind !== 'foot') { this.blinks = s < FLASH && me.kind === 'tram' && !alongside; this.ring = s >= FLASH && s < FLASH + RING; }
  }
  /** Standing still there is no hurry: it takes a moment to notice each other. */
  private waited(dt: number): boolean {
    if (this.patience < 0) this.patience = 0.5 + this.random() * 2;
    return (this.patience -= dt) <= 0 && (this.patience = 0) === 0;
  }
  /** Nobody sees through their own back, nor the driver of a tram on the same track, who looks the other way. */
  private sees(me: Seen): boolean {
    if (me.kind === 'foot' || me.facing <= 0.2) return inSight(me, 0.1);
    return Math.abs(me.side) > 2 && me.ahead > -5 && me.ahead < 3.5;
  }
  private start(act: Act, me: Seen, delay: number, joy: number): void {
    this.act = act; this.t = -delay; this.long = LONG[act]; this.joy = joy; this.blinks = this.ring = false;
    const near = me.side < 0 ? -1 : 1, beside = Math.abs(me.side) > Math.abs(me.ahead) * 0.8;
    // Two fingers are lifted from the controller, which is on the left.
    this.hand = act === 'fingers' && !(beside && near > 0) ? -1 : beside || this.manner.near ? near : 1;
  }

  // --- the eyes ---

  private face(me: Seen): void {
    this.yaw = clamp(Math.atan2(me.side, me.ahead), -1.75, 1.75);
    this.pitch = clamp(Math.atan2(me.up, Math.max(1, Math.hypot(me.ahead, me.side))), -0.6, 0.5);
    this.wait = 0.5;
  }
  /** The way ahead, and between times the mirrors (a screen low on the right), the sides and the desk; at a stop mostly whoever gets on. */
  private idle(doors: number, v: number): void {
    const r = this.random(), q = this.random();
    this.glance++;
    if (this.glance % 2 && !(doors && r < 0.6)) { this.yaw = (q - 0.5) * 0.16; this.pitch = -0.04; this.wait = v > 1 ? 2 + r * 4 : 1.2 + r * 2.5; return; }
    this.wait = 0.6 + q * (doors ? 2 : 0.9);
    if (doors && r < 0.7) { this.yaw = doors * (r < 0.45 ? 1.15 + q * 0.25 : 0.62); this.pitch = r < 0.45 ? -0.12 : -0.42; }
    else if (r < 0.45) { this.yaw = 0.6; this.pitch = -0.42; }
    else if (r < 0.85) { this.yaw = (q < 0.5 ? -1 : 1) * (0.45 + r * 0.4); this.pitch = -0.03; }
    else { this.yaw = -0.1; this.pitch = -0.4; }
  }
}
/** In front, or at most `back` radians or so behind the shoulder. */
const inSight = (me: Seen, back: number): boolean => me.ahead > -back * Math.abs(me.side);
