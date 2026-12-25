/** Something for a fagleder to look after: one tram in service near the car, driven by the autopilot. */
import type { NetworkData } from '../map';
import { autopilot, type Traffic } from '../sim/autopilot';
import type { Network } from '../sim/network';
import { Service } from '../sim/service';
import type { Drive, Weather } from '../sim/tram';

type Trip = { line: string; dir: 0 | 1 };
interface Course extends Trip { /** s, x, z every few metres. */ at: number[] }

const NEAR = 450, LEAD = 330, LOST = 1200, TURNAROUND = 30; // metres, and seconds at the end of the line

export class Company {
  service: Service;
  private readonly courses: Course[];
  private rest = 0;
  /** How far away the tram may be before another takes its place: more where no line runs near by, as at most of the metro's stations. */
  private lost = LOST;

  /** `runs` tells the lines that trams are out on from those that are closed. */
  constructor(private readonly network: Network, at: { x: number; z: number }, private readonly weather: Weather, private readonly random: () => number = Math.random, runs: (line: string) => boolean = () => true, private readonly type?: Drive) {
    this.courses = network.data.lines.filter((l) => runs(l.id)).flatMap((l) => l.dirs.map((d, dir) => ({ line: l.id, dir: dir as 0 | 1, at: course(network.data, d.path) })));
    this.service = this.send(at);
  }

  get trip(): Trip & { to: string } {
    const { mode } = this.service;
    if (mode.kind !== 'line') throw new Error('The tram has left its line');
    return { line: mode.line, dir: mode.dir, to: this.network.data.lines.find((l) => l.id === mode.line)!.dirs[mode.dir].to };
  }

  /** How far the middle of the tram is from a place. */
  away(p: { x: number; z: number }): number { const m = this.service.path.pose(this.service.tram.s - this.service.tram.type.length / 2); return Math.hypot(m.x - p.x, m.z - p.z); }

  /** Drives the tram. Returns true when another one has taken its place. */
  step(dt: number, at: { x: number; z: number }, traffic?: Traffic): boolean {
    const { service } = this, away = this.away(at);
    if (!service.finished) { autopilot(service, traffic); service.step(dt); }
    this.rest = service.finished ? this.rest + dt : 0;
    if (away > this.lost) this.service = this.send(at);
    else if (this.rest > TURNAROUND) { const t = this.trip; this.service = this.start({ line: t.line, dir: t.dir ? 0 : 1 }, 0); this.service.toggleDoors(); }
    return this.service !== service;
  }

  /** A tram on its way past, out of sight for now if the line allows. */
  private send(p: { x: number; z: number }): Service {
    const passing = this.courses.map((c) => {
      let best = Infinity, s = 0;
      for (let i = 0; i < c.at.length; i += 3) { const d = Math.hypot(c.at[i + 1] - p.x, c.at[i + 2] - p.z); if (d < best) { best = d; s = c.at[i]; } }
      return { c, best, s, left: c.at[c.at.length - 3] - s };
    }).sort((a, b) => a.best - b.best);
    this.lost = LOST + (passing[0].best > NEAR ? passing[0].best : 0);
    const good = passing.filter((q) => q.best < Math.max(NEAR, passing[0].best + 100) && q.left > 400), pool = good.length ? good : passing;
    const { c, s } = pool[Math.floor(this.random() * Math.min(pool.length, 6))];
    return this.start(c, s - LEAD);
  }

  private start({ line, dir }: Trip, s: number): Service {
    const service = new Service(this.network, { kind: 'line', line, dir }, this.weather, this.random, this.type), { route, tram } = service;
    service.timetable = []; // nobody asks whether it is late, and working one out takes a while
    if (s > route[0].s + 60) {
      const path = this.network.data.lines.find((l) => l.id === line)!.dirs[dir].path;
      service.next = Math.min(route.length - 1, route.findIndex((r) => r.s > s + 15));
      if (service.next < 0) service.next = route.length - 1;
      service.relocate(path[0], Math.min(s, route[service.next].s - 5), path);
    }
    tram.passengers = 20 + Math.floor(this.random() * 60);
    return service;
  }
}

function course(net: NetworkData, path: { edge: number; dir: 1 | -1 }[]): number[] {
  const out: number[] = [];
  let from = 0;
  for (const { edge, dir } of path) {
    const { p, length } = net.edges[edge], n = p.length / 2 - 1;
    for (let i = 0; i <= n; i += 10) { const k = (dir === 1 ? i : n - i) * 2; out.push(from + (length * i) / n, p[k], p[k + 1]); }
    from += length;
  }
  return out;
}
