import * as THREE from 'three';
import type { Runner } from '../sim/fleet';
import type { Service } from '../sim/service';
import { TramWreck, type Piece } from './tramwreck';
import { Vehicle } from '../vehicle';
import { kindOf, KINDS, type TramKind } from '../vehicle/kinds';
import { onDuty } from '../vehicle/driver/cast';
import { SIGHT } from '../vehicle/driver';
import type { Seen, Who } from '../vehicle/driver/greet';
import type { TramView } from './traffic/drivers';

const MOST = 14, SEEN = 60, FACES = 120; // trams drawn at once, metres past the fog's end at which one is still drawn, and within which its passengers are

/** A tram as cars and the van see it: places, never the tram itself, so there is nothing they could do to it. */
export function viewOf({ tram, path }: Service): TramView {
  const head = path.pose(tram.s), spots = (from: number, to: number, by: number) => Array.from({ length: Math.max(1, Math.floor((to - from) / by) + 1) }, (_, i) => path.pose(from + i * by));
  return { body: spots(tram.s - tram.type.length + 1.2, tram.s - 1.2, 1.5).reverse(), ahead: spots(tram.s + 2, tram.s + 14 + tram.v * 4, 3), dx: head.dx, dz: head.dz, v: tram.v };
}

/** The player as the other drivers see them: the place of the eyes, which way they face, and what they are in, if anything. */
export interface Player { x: number; y: number; z: number; dx: number; dz: number; kind: Who }

interface Car { /** What its signs say. */ sign?: string; vehicle: Vehicle; runner?: Runner; wreck?: TramWreck }

/** Draws the other trams: a few models that are handed on to whichever are nearest. */
export class Trams {
  readonly group = new THREE.Group();
  private readonly cars: Car[] = [];
  /** A driver rings the bell for the player, so many metres away. */
  onBell: (away: number) => void = () => {};
  /** Who drives which tram, for as long as it runs. */
  private readonly shifts = new WeakMap<Runner, number>();
  private player?: Player;

  /** Makes the first one ahead of time, so that its materials are ready when it is needed. */
  constructor() { this.make(); }

  private make(kind: TramKind = KINDS.sl18): Car {
    const car: Car = { vehicle: new Vehicle({ pose: (s) => car.runner!.service.path.pose(s) }, kind) };
    car.vehicle.group.visible = false;
    this.group.add(car.vehicle.group); this.cars.push(car);
    return car;
  }

  /** Blown up at a place, by something moving at (vx, vz). Says where its sections were. */
  blowUp(runner: Runner, hit: { x: number; z: number; vx: number; vz: number }): { x: number; y: number; z: number }[] {
    const car = this.cars.find((c) => c.runner === runner);
    if (!car) return [0.1, 0.3, 0.5, 0.7, 0.9].map((part) => runner.service.path.pose(runner.service.tram.s - part * runner.service.tram.type.length));
    const at = car.vehicle.lie;
    car.runner = undefined; car.wreck = new TramWreck(at, hit);
    return at;
  }
  /** Forgets what is still in the air. */
  clear(): void { for (const c of this.cars) if (c.wreck) this.sweep(c); }
  private sweep(car: Car): void { car.wreck = undefined; car.vehicle.strew(); car.vehicle.group.visible = false; }

  fly(dt: number, ground: (x: number, z: number, y: number) => number | undefined, onExplode: (p: Piece) => void): void {
    if (dt) for (const c of this.cars) if (c.wreck) { c.wreck.step(dt, ground, onExplode); if (c.wreck.over) this.sweep(c); else c.vehicle.strew(c.wreck.pieces); }
  }

  /** The player waves, or shows the middle finger: the drivers who can see it answer. */
  greet(kind: 'wave' | 'rude', from: THREE.Vector3): void {
    const me = this.player;
    for (const c of this.cars) if (c.runner && c.vehicle.pilot.group.visible) c.vehicle.pilot.greeter.answer(kind, this.seen(c, from, me ? me.dx : 0, me ? me.dz : 0, me?.kind ?? 'foot'));
  }
  /** Somebody as seen from the driver's seat in another tram. */
  private seen({ vehicle: { cab } }: Car, p: { x: number; y: number; z: number }, dx: number, dz: number, kind: Who): Seen {
    AT.set(p.x, p.y, p.z).sub(cab.position).applyQuaternion(TURN.copy(cab.quaternion).invert()).sub(SIGHT);
    const sin = Math.sin(cab.rotation.y), cos = Math.cos(cab.rotation.y);
    EYES.kind = kind; EYES.ahead = -AT.z; EYES.side = AT.x; EYES.up = AT.y; EYES.facing = -dx * sin - dz * cos;
    return EYES;
  }
  private man(car: Car, runner: Runner, dt: number): void {
    const { pilot, doorSide } = car.vehicle, { tram } = runner.service, me = this.player;
    let who = this.shifts.get(runner);
    if (who === undefined) this.shifts.set(runner, who = onDuty(runner.trip.key, (p) => this.cars.some((c) => c.runner && c !== car && this.shifts.get(c.runner) === p)));
    pilot.relieve(who);
    const seen = me && this.seen(car, me, me.dx, me.dz, me.kind);
    pilot.greeter.step(dt, seen, tram.doorsOpen ? doorSide : 0, tram.v);
    if (pilot.greeter.rings && seen) this.onBell(Math.hypot(seen.ahead, seen.side));
    pilot.update(dt, tram.notch, tram.v === 0);
  }

  /** `player` is whoever the other drivers may greet, if they can be seen. */
  update(camera: THREE.Vector3, fog: number, runners: readonly Runner[], dt: number, player?: Player): void {
    this.player = player;
    const near = runners.map((runner) => { const { path, tram } = runner.service, p = path.pose(tram.s - tram.type.length / 2); return { runner, away: Math.hypot(p.x - camera.x, p.z - camera.z) }; })
      .filter((r) => r.away < fog + SEEN).sort((a, b) => a.away - b.away).slice(0, MOST);
    for (const c of this.cars) if (c.runner && !near.some((r) => r.runner === c.runner)) { c.runner = undefined; c.vehicle.group.visible = false; }
    let made = false;
    for (const { runner, away } of near) {
      let car = this.cars.find((c) => c.runner === runner);
      if (!car) {
        const kind = kindOf(runner.service.tram.type);
        car = this.cars.find((c) => !c.runner && !c.wreck && c.vehicle.kind === kind);
        if (!car) { if (made) continue; made = true; car = this.make(kind); } // one a frame
        car.runner = runner;
        car.vehicle.group.visible = true;
      }
      const sign = `${runner.leaving ? '' : runner.trip.line} ${runner.to}`;
      if (car.sign !== sign) { car.sign = sign; car.vehicle.setDestination(runner.leaving ? '' : runner.trip.line, runner.to); }
      const { service } = runner, stop = service.current;
      if (service.tram.doorsOpen && stop) car.vehicle.doorSide = stop.site.side;
      car.vehicle.update(service.tram, service.limit, false, dt);
      car.vehicle.seat(service, away < FACES);
      if (away < FACES) this.man(car, runner, dt); else car.vehicle.vacate();
    }
  }
}

const AT = new THREE.Vector3(), TURN = new THREE.Quaternion(), EYES: Seen = { kind: 'tram', ahead: 0, side: 0, up: 0, facing: 0 };
