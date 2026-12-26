/**
 * Getting on what stands about town, riding it, and getting off again, or being thrown off without a scratch. The walker of car/walker.ts
 * stays the player all the time and is carried along here, so that everybody else knows where they are. No graphics here.
 */
import { KERBS } from '../car/ground';
import type { Contact, Ground } from '../car/physics';
import { WALK, type Walker } from '../car/walker';
import type { Walls } from '../car/walls';
import type { Weather } from '../sim/tram';
import type { Passing } from '../world/areas/karljohansgate/crowd';
import type { Drivers, Met, Spot, Thing, TramView } from '../world/traffic/drivers';
import { BODY, COAST, MAKES, Ride, type Make, type Rails, type Wants } from './physics';

/** What a ride needs to know of the town. */
export interface Town {
  ground: Pick<Ground, 'height'>; walls: Pick<Walls, 'touch' | 'clear'>; rails: Pick<Rails, 'cross' | 'away'>;
  drivers: Pick<Drivers, 'nearest' | 'take' | 'leave' | 'toss' | 'meet' | 'knock'>;
  /** Everybody on foot near a place: x, y and z of each. */
  people(x: number, z: number, far: number, out: number[]): number[];
  /** Rooms where one goes on foot. */
  room(x: number, z: number): boolean;
  /** Old cobbles and gravel, 0 to 1. Between the rails it is known to be rough. */
  rough?(x: number, z: number): number;
}
export interface Told {
  notice(text: string, tone: 'info' | 'bad' | 'good'): void;
  bump(speed: number): void; kerb(height: number): void; rail(how: number): void; crash(speed: number): void;
  /** On a ride, off it, or on their own feet again after a fall. */
  changed(on: boolean): void;
}

export const REACH = 1.9; // metres to what one can take
const SLOW = 1.3; // m/s at which one can step off
const HARD = 3.4; // m/s: driven into something faster than this, one goes over the bar
const HALF_TRAM = 1.33, CHUTE = 0.6, SHORE = 0.25;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const NAME: Record<Make, string> = { bike: 'bicycle', scooter: 'scooter' };
export const lies = (t: Thing): boolean => Math.abs(t.roll) > 1;

export interface Flight { vx: number; vy: number; vz: number; age: number; floor: number }

export class Rider {
  ride?: Ride;
  /** What is ridden: its colour goes along. */
  thing?: Thing;
  flight?: Flight;
  /** Seconds since getting on. */
  since = 0;
  /** Was asked to stop and get off. */
  stopping = false;
  /** Seconds left of people minding the bell. */
  private rung = 0;
  private readonly told = new Map<string, number>(); private time = 0;
  private readonly crowd: number[] = [];
  private readonly rolling: Ground;

  constructor(private readonly town: Town, private readonly host: Told) {
    this.rolling = {
      height: (x, z, y) => (town.room(x, z) ? undefined : town.ground.height(x, z, y)),
      touch: (x, z, r, low, high) => town.walls.touch(x, z, r, low, high), // the edges of platforms, too: people stand there
    };
  }

  get on(): boolean { return !!this.ride; }
  /** On a ride, or thrown off and not yet down. */
  get busy(): boolean { return !!(this.ride ?? this.flight); }
  /** What can be taken from here. */
  near(w: Pick<Walker, 'x' | 'y' | 'z'>): Thing | undefined { return this.on || this.flight ? undefined : this.town.drivers.nearest(w.x, w.y, w.z, REACH); }
  label(t: Thing): string { return t.kind === 'scooter' ? (lies(t) ? 'Pick up the scooter and ride it' : 'Ride the scooter') : lies(t) ? 'Pick up the bicycle and ride it' : t.city ? 'Take a city bike' : 'Borrow the bicycle'; }

  /** Gets on, pointing where there is room: out of its dock, and the way the player looks, if that will do. */
  mount(w: Walker, what: Thing, weather: Weather): boolean {
    const { town, host } = this, make = what.kind as Make, ride = new Ride(make, this.rolling, town.rails, weather), y = town.ground.height(what.x, what.z, what.y) ?? what.y;
    let best: { x: number; z: number; yaw: number } | undefined, least = Infinity;
    for (const back of [0, 0.5, 0.9, 1.3]) for (let i = 0; i < 16; i++) {
      const x = what.x + Math.sin(what.yaw) * back, z = what.z + Math.cos(what.yaw) * back, yaw = w.yaw + (i * Math.PI) / 8;
      const cost = Math.abs(wrap(yaw - w.yaw)) + back * 0.5 + (town.rails.away(x, z) < 2 ? 0.6 : 0);
      if (cost >= least || !ride.free(x, z, yaw, y)) continue;
      const met = town.drivers.meet({ x, y, z, dx: -Math.sin(yaw), dz: -Math.cos(yaw) }, [MAKES[make].front, MAKES[make].rear], BODY.r);
      if (met && met.what !== what) continue;
      least = cost; best = { x, z, yaw };
    }
    if (!best) { host.notice(`There is no room to ride that ${NAME[make]} here`, 'bad'); return false; }
    town.drivers.take(what);
    ride.place(best.x, y, best.z, best.yaw);
    ride.onBump = (speed) => { host.bump(speed); this.ask(w); };
    ride.onKerb = (h) => host.kerb(h); ride.onRail = (how) => host.rail(how);
    this.ride = ride; this.thing = { ...what, pitch: 0, roll: 0 }; this.since = 0; this.stopping = false;
    this.carry(w);
    host.changed(true);
    return true;
  }

  /** Once in a while only. */
  private say(text: string, tone: 'info' | 'bad' = 'info', every = 9): void { if (this.time - (this.told.get(text) ?? -Infinity) < every) return; this.told.set(text, this.time); this.host.notice(text, tone); }
  /** Why it goes no further here. */
  private ask(w: Walker): void {
    const { ride, town } = this;
    if (!ride) return;
    for (const f of [0.9, 1.3]) {
      const x = ride.x + ride.dx * f, z = ride.z + ride.dz * f, h = town.ground.height(x, z, ride.y);
      if (town.room(x, z)) return this.say('No riding in the shop: get off with E');
      if (h !== undefined && h < SHORE) return this.say('That is the fjord. Better turn round');
      if (town.walls.touch(x, z, BODY.r, w.y + BODY.knee, w.y + 1, (o: unknown) => o !== KERBS)) return this.say('People wait on the platform: get off with E to walk there');
    }
  }
  bell(): void { this.rung = 2.5; }
  /** For people in the street, to step aside. */
  get passing(): Passing[] { const { ride } = this; return ride && ride.speed > 0.4 ? [{ x: ride.x, z: ride.z, dx: ride.dx * Math.sign(ride.v), dz: ride.dz * Math.sign(ride.v), back: 1, ahead: 2.5 + ride.speed * (this.rung > 0 ? 2.4 : 1.3), room: this.rung > 0 ? 1.7 : 1.15 }] : []; }

  private carry(w: Walker): void { const r = this.ride!; w.x = r.x; w.y = r.y; w.z = r.z; }

  /** One step of at most 0.05 s. `trams` are all that could be met, one's own among them. */
  step(dt: number, c: Readonly<Wants>, w: Walker, trams: readonly TramView[]): void {
    this.time += dt; this.rung -= dt;
    if (this.flight) return this.fly(dt, w, trams);
    const { ride, town } = this;
    if (!ride) return;
    this.since += dt;
    if (c.go > 0 || c.boost) this.stopping = false;
    const yaw = ride.yaw;
    ride.rough = Math.max(town.rails.away(ride.x, ride.z) < 1.5 ? 0.7 : 0, town.rough?.(ride.x, ride.z) ?? 0);
    this.mind(ride, dt);
    ride.step(dt, this.stopping ? { go: 0, turn: c.turn, brake: true, boost: false } : c);
    w.yaw += wrap(ride.yaw - yaw); // the eyes go along round bends
    if (this.since > 1) for (let i = 0; i < 3; i++) { const met = town.drivers.meet(ride, at(ride.make), BODY.r); if (!met || this.touched(met, w)) break; }
    if (this.ride) this.trams(ride, w, trams);
    if (!this.ride) return;
    this.carry(w);
    if (this.stopping && ride.speed < SLOW) this.off(w);
  }

  /** People are never hit: it slows down behind them and goes round. */
  private mind(ride: Ride, dt: number): void {
    const way = Math.sign(ride.v) || 1, dx = ride.dx * way, dz = ride.dz * way, list = this.town.people(ride.x, ride.z, 4 + ride.speed * 1.6, this.crowd);
    for (let i = 0; i < list.length; i += 3) {
      if (Math.abs(list[i + 1] - ride.y) > 1) continue;
      const ox = list[i] - ride.x, oz = list[i + 2] - ride.z, f = ox * dx + oz * dz, across = ox * dz - oz * dx, d = Math.hypot(ox, oz);
      if (f > 0 && Math.abs(across) < 0.6 && f < 1.6 + ride.speed * 1.2) ride.ease(Math.max(1.7, (f - 0.5) * 1.7), dt * way);
      // A little to the side, as one would go: past their shoulder. The walls are looked at right after.
      const by = (across > 0 ? 1 : -1) * Math.max(d < 0.85 ? (0.85 - d) * Math.min(1, dt * 12) : 0, f > 0 && f < 1.2 + ride.speed * 0.7 && Math.abs(across) < 0.75 ? dt * Math.min(1.1, ride.speed * 0.4) : 0);
      ride.x -= dz * by; ride.z += dx * by;
    }
  }

  /** Into a car, somebody else who rides, or something that stands about. True when that was the end of the ride. */
  private touched(met: Met, w: Walker): boolean {
    const ride = this.ride!, light = met.what.kind === 'bike' || met.what.kind === 'scooter', v = ride.speed, { vx, vz } = ride, hard = ride.shove(met, met.at, met.vx, met.vz);
    if (hard > HARD + (light ? 1.5 : 0) && (!light || met.moves)) { this.crash(w, met, hard, met.vx, met.vz); this.town.drivers.knock(met.what, 0, 0); return true; }
    if (hard > 0.8) this.host.bump(hard);
    if (hard > 2 || (met.moves && hard > 0.4)) { this.town.drivers.knock(met.what, vx * 0.5, vz * 0.5); if (light && !met.moves) ride.v = Math.sign(ride.v) * v * 0.6; }
    return false;
  }

  private trams(ride: Ride, w: Walker, trams: readonly TramView[]): void {
    for (const { body, dx, dz, v } of trams) {
      if (!body.some((p) => Math.hypot(p.x - ride.x, p.z - ride.z) < 14)) continue; // six cars are 109 m, with up to 18 m between the points
      let deep: Contact | undefined, where = 0;
      for (const f of at(ride.make)) { const hit = inside(ride.x + ride.dx * f, ride.y, ride.z + ride.dz * f, body, HALF_TRAM + BODY.r); if (hit && hit.depth > (deep?.depth ?? 0)) { deep = hit; where = f; } }
      if (!deep) continue;
      const hard = ride.shove(deep, where, dx * v, dz * v);
      if (hard > HARD || Math.abs(v) > 2.5 && hard > 1) { this.crash(w, deep, Math.max(hard, 5), dx * v * 0.5, dz * v * 0.5); if (body.length > 2) this.say('A tram does not give way. Bicycles have to', 'bad', 4); return; }
      if (hard > 0.8) { this.host.bump(hard); if (Math.abs(v) < 0.3 && body.length > 2) this.say('No riding on the tram: get off with E to get in'); }
    }
  }

  /** Over the bar: the ride tumbles away, and whoever was on it comes down under a parachute. */
  crash(w: Walker, { nx, nz }: Pick<Contact, 'nx' | 'nz'>, hard: number, vx: number, vz: number): void {
    const { ride, thing } = this;
    if (!ride || !thing) return;
    const push = 2 + Math.min(4, hard * 0.4);
    this.town.drivers.toss({ ...thing, keep: true, x: ride.x, y: ride.y + 0.15, z: ride.z, yaw: ride.yaw, pitch: ride.pitch, roll: -ride.lean }, nx * push + vx * 0.4 - nz * 1.5, 3.2 + Math.min(2.5, hard * 0.25), nz * push + vz * 0.4 + nx * 1.5);
    this.carry(w);
    this.flight = { vx: nx * 2.6 + nz * 1.2 + vx * 0.25, vz: nz * 2.6 - nx * 1.2 + vz * 0.25, vy: 7.5, age: 0, floor: ride.y };
    this.ride = this.thing = undefined; this.stopping = false;
    this.host.crash(hard);
  }
  private fly(dt: number, w: Walker, trams: readonly TramView[]): void {
    const f = this.flight!, { town } = this;
    f.age += dt; f.vy -= 9.81 * dt;
    if (f.age > CHUTE) { f.vy = Math.max(f.vy, -2.4); const k = Math.exp(-dt * 0.9); f.vx *= k; f.vz *= k; }
    const x = w.x + f.vx * dt, z = w.z + f.vz * dt, h = town.ground.height(x, z, f.floor);
    const wall = town.walls.touch(x, z, WALK.r, w.y + 0.4, w.y + 1.8, KERBS);
    const tram = trams.map(({ body }) => inside(x, f.floor, z, body, HALF_TRAM + WALK.r + 0.1)).find(Boolean);
    if (h === undefined || h < SHORE || town.room(x, z)) { f.vx *= -0.3; f.vz *= -0.3; } // not into the fjord, and not through a house
    else if (wall ?? tram) { const { nx, nz, depth } = (wall ?? tram)!, into = f.vx * nx + f.vz * nz; w.x += nx * Math.min(0.25, depth); w.z += nz * Math.min(0.25, depth); if (into < 0) { f.vx -= nx * into * 1.2; f.vz -= nz * into * 1.2; } } else { w.x = x; w.z = z; f.floor = h; }
    w.y += f.vy * dt;
    if (f.vy < 0 && w.y <= f.floor) { const { yaw, pitch } = w; w.place(w.x, f.floor, w.z, yaw); w.pitch = pitch; this.flight = undefined; this.host.changed(false); }
  }

  /** E: at once if it is slow enough, or else it brakes first. */
  getOff(w: Walker): void { const { ride } = this; if (!ride) return; if (ride.speed > SLOW) this.stopping = true; else this.off(w); }

  /** Beside it, to the left if there is room. It stays on its stand. */
  private off(w: Walker): void {
    const ride = this.ride!, { x, y, z, dx, dz } = ride, { yaw, pitch } = w;
    this.put();
    for (const [side, back] of [[-0.7, 0], [0.7, 0], [-0.6, 0.6], [0.6, 0.6], [0, 1.2], [-1.1, 0], [1.1, 0], [0, 0]]) {
      const px = x - dz * side - dx * back, pz = z + dx * side - dz * back;
      if ((side || back) && (!w.free(px, pz, y) || this.town.walls.clear(x, z, px, pz, y + 1) < 1)) continue;
      w.place(px, y, pz, yaw); w.pitch = pitch; break;
    }
    this.host.changed(false);
  }
  private put(): void {
    const { ride, thing, town } = this;
    if (!ride || !thing) return;
    town.drivers.leave({ ...thing, x: ride.x, y: ride.y, z: ride.z, yaw: ride.yaw, pitch: ride.pitch, roll: 0.12 });
    if (town.rails.away(ride.x, ride.z) < 1.9) this.say('That is on the rails: a tram may come');
    this.ride = this.thing = undefined; this.stopping = false;
  }
  /** At once, wherever it is, as the player goes somewhere else. */
  end(): void { this.put(); this.flight = undefined; }
}

/** The wheels and the middle. */
const AT: Record<Make, readonly number[]> = { bike: [MAKES.bike.front, 0, MAKES.bike.rear], scooter: [MAKES.scooter.front, 0, MAKES.scooter.rear] };
const at = (make: Make) => AT[make];
/** How deep a place is inside something as long as a tram, `room` metres to each side of its middle. */
export function inside(x: number, y: number, z: number, body: readonly Readonly<Spot>[], room: number): Contact | undefined {
  let best: Contact | undefined;
  for (let i = 1; i < body.length; i++) {
    const a = body[i - 1], b = body[i];
    if (Math.abs(a.y - y) > 3) continue;
    const ux = b.x - a.x, uz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz || 1))), ox = x - a.x - ux * t, oz = z - a.z - uz * t, d = Math.hypot(ox, oz), depth = room - d;
    if (depth > (best?.depth ?? 0)) best = d > 1e-3 ? { nx: ox / d, nz: oz / d, depth } : { nx: -uz, nz: ux, depth };
  }
  return best;
}
export { COAST };
