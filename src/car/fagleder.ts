import type { NetworkData } from '../map';
import { besideStreet, nearestStreet, railsNear, type Spot } from '../sim/travel';
import type { Weather } from '../sim/tram';
import { streetHeight } from '../world/decks';
import type { TramView, VanView } from '../world/traffic/drivers';
import { HALF_TRAM, type Around, type City } from './around';
import type { CityGround } from './ground';
import type { Walker } from './walker';
import { CarModel } from './model';
import { Car, HULL, type Controls } from './physics';

const WET = 0.25; // below this the fjord begins
const OFF_RAILS = HALF_TRAM + HULL.r + 0.2; // metres from the middle of a track for a tram to get by

/** The fagleder's van in the city: what it bumps into, how it gets back on the road, and how it looks. */
export class Fagleder implements VanView {
  readonly car: Car;
  readonly model: CarModel;
  readonly ground: CityGround;
  beacon = false;
  horn = false;
  onNotice: (text: string, tone: 'bad' | 'info') => void = () => {};
  onBump: (speed: number) => void = () => {};
  private quiet = 0;
  private told = 0;
  private swim = 0;

  constructor(private readonly net: NetworkData, private readonly city: City, private readonly around: Around, screen: HTMLCanvasElement) {
    this.ground = around.ground;
    this.car = new Car(this.ground);
    this.car.onBump = (speed) => { if (speed > 1.2 && this.quiet <= 0) { this.quiet = 0.25; this.onBump(speed); } };
    this.model = new CarModel(screen);
    this.model.group.visible = false;
  }

  get x() { return this.car.x; } get y() { return this.car.y; } get z() { return this.car.z; }
  get dx() { return this.car.dx; } get dz() { return this.car.dz; }
  get vx() { return this.car.vx; } get vz() { return this.car.vz; }
  shove: Car['shove'] = (...hit) => this.car.shove(...hit);

  setWeather(w: Weather): void { this.car.weather = w; }

  /** Puts the van down at rest by the side of a street near a place, out of the way of trams. The city must be loaded there. */
  park(to: Spot): void {
    this.around.gather(to, 'now');
    const rails = railsNear(this.net.edges, to), at = besideStreet((x, z) => this.city.streets(x, z), to, ({ x, z, dx, dz }) => HULL.at.some((f) => {
      const px = x + dx * f, pz = z + dz * f, y = this.level(px, pz, { dx, dz });
      return y === undefined || rails.some((r) => Math.hypot(r.x - px, r.z - pz) < OFF_RAILS) || !!this.ground.touch(px, pz, HULL.r + 0.15, y + 0.4, y + 2);
    }), (at) => this.level(at.x, at.z, at));
    if (!at) return this.recover(to);
    this.stand(at.x, at.z, at);
  }
  /** Back on the very nearest street, whatever runs there, or on the tracks if there is none. */
  recover(to: Spot = this): void {
    this.around.gather(to, 'now');
    const at = nearestStreet((x, z) => (this.city.roads ? this.city.roads(x, z) : this.city.streets(x, z)), to, (at) => this.level(at.x, at.z, at)) ?? this.track(to);
    // Along the street until nothing is in the way.
    const clear = (x: number, z: number, y: number) => HULL.at.every((f) => !this.ground.touch(x + at.dx * f, z + at.dz * f, HULL.r + 0.15, y + 0.4, y + 2));
    let { x, z } = at;
    for (const d of [0, 4, -4, 8, -8, 13, -13, 19, -19]) {
      const px = at.x + at.dx * d, pz = at.z + at.dz * d, y = this.level(px, pz, at);
      if (y !== undefined && clear(px, pz, y)) { x = px; z = pz; break; }
    }
    this.stand(x, z, at);
  }
  private stand(x: number, z: number, { dx, dz }: Spot): void {
    this.car.place(x, this.level(x, z, { dx, dz }) ?? 0, z, Math.atan2(-dx, -dz));
    this.swim = 0;
  }
  /** Of the street that runs that way there, be it on a bridge. */
  private level(x: number, z: number, { dx, dz }: { dx: number; dz: number }): number | undefined { const h = this.city.height(x, z); return h === undefined ? h : streetHeight(x, z, dx, dz) ?? h; }

  private track({ x, z, dx, dz }: Spot): Spot {
    let best = Infinity, out: Spot = { x, z, dx, dz };
    for (const e of this.net.edges) if (!e.tunnel && !e.bridge) for (let i = 0; i + 3 < e.p.length; i += 4) {
      const d = Math.hypot(e.p[i] - x, e.p[i + 1] - z);
      if (d >= best) continue;
      best = d;
      const ux = e.p[i + 2] - e.p[i], uz = e.p[i + 3] - e.p[i + 1], l = Math.hypot(ux, uz) || 1, k = ux * dx + uz * dz < 0 ? -1 : 1;
      out = { x: e.p[i], z: e.p[i + 1], dx: (ux / l) * k, dz: (uz / l) * k };
    }
    return out;
  }

  step(dt: number, c: Readonly<Controls>, ...trams: TramView[]): void {
    this.quiet -= dt; this.told -= dt;
    if (!this.out) this.around.gather(this.car, dt);
    this.car.step(dt, c);
    for (const tram of trams) this.dodge(tram);
    this.swim = this.car.y < WET ? this.swim + dt : 0;
    if (this.swim > 0.8) { this.recover(); this.onNotice('The fjord is no place for a van. Back on the street', 'info'); }
  }

  /** The driver is out on foot, and the city's walls are kept ready around them instead. */
  out = false;
  /** Beside the van, on the driver's side if there is room: somewhere to stand, looking the way the van does. */
  alight(w: Walker): boolean {
    const { x, y, z, dx, dz, yaw } = this.car;
    const ways = [[-1.5, -0.4], [1.5, -0.4], [-1.5, -2], [1.5, -2], [-1.5, 1.5], [1.5, 1.5], [0, -3.4], [0, 3.4]].map(([side, along]) => ({ from: { x, y, z }, to: { x: x - dz * side + dx * along, y, z: z + dx * side + dz * along } }));
    return this.out = this.around.alight(w, ways, yaw);
  }

  /** A tram moves for nobody, so all of the blow is the van's. */
  private dodge(tram: TramView): void {
    const { car } = this;
    let hard = 0;
    for (const p of tram.body) {
      if (Math.abs(p.x - car.x) > 5 || Math.abs(p.z - car.z) > 5 || Math.abs(p.y - car.y) > 3) continue;
      for (const f of HULL.at) {
        const ox = car.x + car.dx * f - p.x, oz = car.z + car.dz * f - p.z, d = Math.hypot(ox, oz) || 1e-3, depth = HALF_TRAM + HULL.r - d;
        if (depth > 0) hard = Math.max(hard, car.shove({ nx: ox / d, nz: oz / d, depth }, f, tram.dx * tram.v, tram.dz * tram.v));
      }
    }
    if (hard < 2) return;
    if (hard > 7) { car.vy = Math.min(6, hard * 0.35); car.airborne = true; }
    if (this.told <= 0) { this.told = 6; this.onNotice('Hit by a tram. Trams always win', 'bad'); }
  }

  near(to: { x: number; z: number } = this.car): { name: string; away: number } { return this.around.near(to); }
}
