import * as THREE from 'three';
import type { Runner } from '../sim/fleet';
import type { Service } from '../sim/service';
import { TRAM } from '../sim/tram';
import { TramWreck, type Piece } from './tramwreck';
import { Vehicle } from '../vehicle';
import type { TramView } from './traffic/drivers';

const MOST = 14, SEEN = 60, FACES = 120; // trams drawn at once, metres past the fog's end at which one is still drawn, and within which its passengers are

/** A tram as cars and the van see it: places, never the tram itself, so there is nothing they could do to it. */
export function viewOf({ tram, path }: Service): TramView {
  const head = path.pose(tram.s), spots = (from: number, to: number, by: number) => Array.from({ length: Math.max(1, Math.floor((to - from) / by) + 1) }, (_, i) => path.pose(from + i * by));
  return { body: spots(tram.s - TRAM.length + 1.2, tram.s - 1.2, 1.5).reverse(), ahead: spots(tram.s + 2, tram.s + 14 + tram.v * 4, 3), dx: head.dx, dz: head.dz, v: tram.v };
}

interface Car { vehicle: Vehicle; runner?: Runner; wreck?: TramWreck }

/** Draws the other trams: a few models that are handed on to whichever are nearest. */
export class Trams {
  readonly group = new THREE.Group();
  private readonly cars: Car[] = [];

  /** Makes the first one ahead of time, so that its materials are ready when it is needed. */
  constructor() { this.make(); }

  private make(): Car {
    const car: Car = { vehicle: new Vehicle({ pose: (s) => car.runner!.service.path.pose(s) }) };
    car.vehicle.group.visible = false;
    this.group.add(car.vehicle.group); this.cars.push(car);
    return car;
  }

  /** Blown up at a place, by something moving at (vx, vz). Says where its sections were. */
  blowUp(runner: Runner, hit: { x: number; z: number; vx: number; vz: number }): { x: number; y: number; z: number }[] {
    const car = this.cars.find((c) => c.runner === runner);
    if (!car) return [0.1, 0.3, 0.5, 0.7, 0.9].map((part) => runner.service.path.pose(runner.service.tram.s - part * TRAM.length));
    const at = car.vehicle.lie;
    car.runner = undefined; car.wreck = new TramWreck(at, hit);
    return at;
  }
  /** Forgets what is still in the air. */
  clear(): void { for (const c of this.cars) if (c.wreck) this.sweep(c); }
  private sweep(car: Car): void { car.wreck = undefined; car.vehicle.strew(); car.vehicle.group.visible = false; }

  fly(dt: number, ground: (x: number, z: number) => number | undefined, onExplode: (p: Piece) => void): void {
    if (dt) for (const c of this.cars) if (c.wreck) { c.wreck.step(dt, ground, onExplode); if (c.wreck.over) this.sweep(c); else c.vehicle.strew(c.wreck.pieces); }
  }

  update(camera: THREE.Vector3, fog: number, runners: readonly Runner[], dt: number): void {
    const near = runners.map((runner) => { const { path, tram } = runner.service, p = path.pose(tram.s - TRAM.length / 2); return { runner, away: Math.hypot(p.x - camera.x, p.z - camera.z) }; })
      .filter((r) => r.away < fog + SEEN).sort((a, b) => a.away - b.away).slice(0, MOST);
    for (const c of this.cars) if (c.runner && !near.some((r) => r.runner === c.runner)) { c.runner = undefined; c.vehicle.group.visible = false; }
    let made = false;
    for (const { runner, away } of near) {
      let car = this.cars.find((c) => c.runner === runner);
      if (!car) {
        car = this.cars.find((c) => !c.runner && !c.wreck);
        if (!car) { if (made) continue; made = true; car = this.make(); } // one a frame
        car.runner = runner;
        car.vehicle.group.visible = true;
        car.vehicle.setDestination(runner.trip.line, runner.to);
      }
      const { service } = runner, stop = service.current;
      if (service.tram.doorsOpen && stop) car.vehicle.doorSide = stop.site.side;
      car.vehicle.update(service.tram, service.limit, false, dt);
      car.vehicle.seat(service, away < FACES);
    }
  }
}
