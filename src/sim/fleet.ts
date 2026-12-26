/**
 * The other trams in town, after the real timetable (tools/timetable.mjs). No graphics here.
 * Far away a tram is only where the timetable says. Near the player it is a Service of its own, driven by the
 * autopilot: it keeps its stops, its signals and its distance, and may run late.
 */
import { autopilot, type Traffic } from './autopilot';
import { otherStarts } from './berths';
import { metroBlocks } from './metroblocks';
import type { Network } from './network';
import { Service, type Aspect } from './service';
import { TRAM, type Drive, type Weather } from './tram';
import type { StopSite } from '../map';

/** Minutes. A run is a set of running times, starting at stop `from` of the line; a trip is a departure and its run. */
interface Dir { runs: { from: number; t: number[] }[]; trips: [start: number, run: number][] }
/** An ordinary weekday, a Saturday and a Sunday. Trips after midnight belong to the day before, from minute 1440 on. */
export interface Timetable { days: Record<string, Dir[]>[] }

interface Trip { key: string; line: string; dir: 0 | 1; from: number; /** Seconds of the day at each stop from `from` on. */ at: number[] }
/** A line as laid out: where its stops are, and a place every few metres. */
interface Course { stops: number[]; step: number; xz: Float64Array }
export interface Runner {
  readonly trip: Trip; readonly service: Service;
  /** Where its line leads, as on its signs. */ to: string;
  /** Its trip is over and it drives on, out of service, until nobody sees it any more. */ leaving?: boolean;
  /** Seconds since it reached the end of its trip. */ over: number;
  /** Seconds held up by another tram, at a standstill. */ stuck: number;
  traffic: Traffic; look: number;
}
interface Eye { x: number; z: number; /** Whether somebody looking from there would notice a tram come or go. */ sees?: (x: number, z: number) => boolean }
/** Places along a tram, front first, and along the track it is about to take. Triples of x, y, z. */
interface Shape { service: Service; body: number[]; ahead: number[]; x: number; z: number }

/** Two tracks so close for a while that only one tram fits: like single track, it is for one at a time. */
interface Narrow { sides: { edge: number; from: number; to: number }[]; holder?: Service; /** Where on its odometer the holder is out again. */ until: number }

const NEAR = 1000, GONE = 1300; // metres: where a tram becomes real, and stops being so
const EARLY = 75, DWELL = 18, LINGER = 25; // seconds before departure at the first stop, at a stop, and after the last
const STEP = 2.5, GAP = 3, TOUCH = 2.1, CROSS = 1.9; // metres: between places looked at, kept to the next tram, and from middle to middle where trams would meet
const BEHIND = 90; // seconds after another tram has left a stop until the next can be done there
const CLEAR = 14; // metres before a place where tracks meet that a tram must stop to leave room for another
const TURN = 1200; // seconds before its next trip back that one may turn into it already
const THINK = 0.2, REDRAW = 0.1, JAM = 60; // seconds: between looks ahead, between notes of where everybody is, and until a jam is cleared

export class Fleet {
  readonly runners: Runner[] = [];
  /** Seconds of the timetable's day, which may go on past midnight. */
  clock = 0;
  /** Times for a line that has no timetable, as `begin` was given them but with room for the trams ahead. */
  planned?: number[];
  /** What the player does instead, as a trip's key. */
  private own = '';
  private trips: Trip[] = [];
  private day = -1;
  private readonly courses = new Map<string, Course>();
  private scan = 0;
  private last?: { x: number; z: number };
  private readonly finished = new Set<string>();
  private shapes: Shape[] = [];
  private readonly narrows: Narrow[];
  private look = 0;
  private drawn = 0;
  /** Whoever is in the way of the tram `room` was last asked about. */
  private by?: Service;
  /** Those in front of the player, and in front of them. They do not wait for their timetable, so that nobody has to stand behind them for it. */
  private pressed: Service[] = [];

  constructor(private readonly network: Network, private readonly table: Timetable, private readonly random: () => number = Math.random, private readonly near = NEAR) { this.narrows = narrows(network); }

  /**
   * A new shift at a certain time. Whoever drives a line gets the nearest departure from stop `from` of it, and the clock is
   * set by that. At night, when hardly any tram is out, it is noon instead. Returns the departure, in seconds of the day, or
   * nothing for a line that has none: that one starts within a quarter of an hour, where `times` (seconds from the start to
   * each of its stops) fit best between the other trams, and `planned` says when it can be where.
   */
  begin(now: { day: number; seconds: number }, line?: { line: string; dir: 0 | 1; from?: number }, times: number[] = []): number | undefined {
    this.clear();
    this.load(now.day);
    this.clock = now.seconds;
    if (this.trips.filter((t) => t.at[0] <= this.clock && t.at[t.at.length - 1] >= this.clock).length < 8) this.clock = 12 * 3600 + (this.clock % 3600);
    this.own = ''; this.planned = undefined;
    if (!line) return undefined;
    const { from = 0 } = line, leaves = (t: Trip) => t.at[from - t.from], off = (t: Trip) => Math.abs(leaves(t) - this.clock);
    const mine = this.trips.filter((t) => t.line === line.line && t.dir === line.dir && t.from <= from && from < t.from + t.at.length - 1);
    if (!mine.length) { this.clock += this.fit(line.line, line.dir, from, times); return undefined; }
    const trip = mine.reduce((a, b) => (off(b) < off(a) ? b : a));
    this.own = trip.key;
    this.clock = leaves(trip) - DWELL;
    return leaves(trip);
  }
  /**
   * For a line without a timetable. The others keep to the real one, which is slower than the player's, so whoever comes along is
   * soon behind somebody. Tries every half minute to start, and keeps the one held up least, with what is left of it in `planned`.
   */
  private fit(line: string, dir: 0 | 1, from: number, times: number[]): number {
    const { lines } = this.network.data, sites = lines.find((l) => l.id === line)!.dirs[dir].stops.slice(from), calls = new Map<number, { t: Trip; at: number }[]>(sites.map((s) => [s, []]));
    for (const t of this.trips) { const { stops } = lines.find((l) => l.id === t.line)!.dirs[t.dir]; t.at.forEach((at, i) => calls.get(stops[t.from + i])?.push({ t, at })); }
    let best = Infinity, wait = 0;
    for (let w = 0; w < 900; w += 30) {
      const plan: number[] = []; let held = 0, first = new Set<Trip>();
      times.forEach((t, i) => {
        const now = this.clock + w + t + held, before = new Set<Trip>();
        let free = now;
        for (const c of calls.get(sites[i]) ?? []) if (first.has(c.t) || c.at < now) { before.add(c.t); free = Math.max(free, c.at + BEHIND); }
        held += free - now; first = before;
        plan.push(t + held);
      });
      if (held < best) { best = held; wait = w; this.planned = plan; }
    }
    return wait;
  }
  /** Whether a line has trams of its own in the timetable. Without a timetable nobody knows, so they all do. */
  runs(line: string): boolean { const has = this.table.days.some((d) => Object.keys(d).length); return !has || this.table.days.some((d) => d[line]?.some((dir) => dir.trips.length)); }
  clear(): void { this.runners.length = 0; this.shapes.length = 0; this.pressed = []; this.finished.clear(); for (const n of this.narrows) n.holder = undefined; this.scan = 0; this.last = undefined; }

  /** `me` is the tram that is not the fleet's own: the player's, or the one the fagleder looks after. */
  step(dt: number, me: Service, eye: Eye): void {
    this.clock += dt;
    const jumped = !this.last || Math.hypot(eye.x - this.last.x, eye.z - this.last.z) > 200;
    this.last = { x: eye.x, z: eye.z };
    if (jumped || !this.shapes.length || (this.drawn -= dt) <= 0) { this.drawn = REDRAW; this.shapes = [shape(me), ...this.runners.map((r) => shape(r.service))]; }
    if (jumped) this.makeRoom(me);
    for (const n of this.narrows) if (n.holder && (n.holder.loose || n.holder.tram.s > n.until || !this.shapes.some((o) => o.service === n.holder))) n.holder = undefined;
    if ((this.look -= dt) <= 0) { this.look = THINK; if (me.tram.v > 0 && !me.loose) this.room(me); this.pressed = me.loose ? [] : this.queue(me); } // the first so that the player gets the narrow places too
    this.scan -= dt;
    if (jumped || this.scan <= 0) { this.scan = 1; this.muster(me, eye, jumped); }

    metroBlocks(this.network).watch([me, ...this.runners.map((r) => r.service)]);
    for (const r of this.runners) {
      const { service: s, trip } = r, { tram } = s, i = s.next - trip.from;
      if (!r.leaving && (r.over || (tram.doorsOpen && i >= trip.at.length - 1))) { r.over += dt; tram.moveDoors(dt); continue; }
      r.look -= dt;
      if (r.look <= 0) {
        r.look = THINK;
        const room = this.room(s);
        r.traffic = { room, wait: (this.clock < trip.at[i] - 4 && !this.pressed.includes(s)) || room < 3 };
      } else if (r.traffic.room < Infinity) r.traffic.room -= tram.v * dt;
      r.stuck = tram.v === 0 && (!tram.doorsOpen || r.service.boarding <= 0) && r.traffic.room < 3 ? r.stuck + dt : 0;
      autopilot(s, r.traffic);
      s.step(dt);
    }
  }

  /** What the player's own autopilot should know. */
  ahead(service: Service): Traffic { return { room: this.room(service), wait: false }; }

  /** The tram that another one's front has run into, if any. Off the rails any part of it counts. */
  hit(service: Service): Runner | undefined {
    const f = service.path.pose(service.tram.s), mine = service.loose && { body: bodyOf(service) };
    return this.runners.find((r) => {
      const { tram, path } = r.service, { length } = tram.type, m = path.pose(tram.s - length / 2);
      if (mine) return Math.hypot(m.x - f.x, m.z - f.z) < length + service.tram.type.length && clash(mine, { body: bodyOf(r.service) }, 2.2);
      return Math.hypot(m.x - f.x, m.z - f.z) < length && apart(bodyOf(r.service), f.x, f.y, f.z) < 1.7;
    });
  }

  /** Gone for good, and out of everybody's way at once. */
  remove(runner: Runner): void {
    this.runners.splice(this.runners.indexOf(runner), 1);
    this.shapes = this.shapes.filter((s) => s.service !== runner.service);
    this.finished.add(runner.trip.key);
  }

  /** What a signal shows to the tram that has called it. */
  aspect(index: number): Aspect | undefined {
    for (const r of this.runners) { const a = r.service.calledAspect(index); if (a) return a; }
    return undefined;
  }

  // ---------- the timetable ----------

  private load(day: number): void {
    if (this.day === day) return;
    this.day = day; this.trips = [];
    for (const [line, dirs] of Object.entries(this.table.days[day])) dirs.forEach(({ runs, trips }, dir) => {
      const times = runs.map(({ t }) => spread(t.map((m) => m * 60)));
      trips.forEach(([start, run], n) => this.trips.push({ key: `${line}/${dir}/${n}`, line, dir: dir as 0 | 1, from: runs[run].from, at: times[run].map((t) => start * 60 + t) }));
    });
  }

  private course(line: string, dir: 0 | 1): Course {
    const key = `${line}/${dir}`;
    let c = this.courses.get(key);
    if (!c) {
      const { route, path } = new Service(this.network, { kind: 'line', line, dir }), step = 10, n = Math.ceil(path.end / step) + 1, xz = new Float64Array(n * 2);
      for (let i = 0; i < n; i++) { const p = path.pose(Math.min(path.end, i * step)); xz[i * 2] = p.x; xz[i * 2 + 1] = p.z; }
      this.courses.set(key, c = { stops: route.map((r) => r.s), step, xz });
    }
    return c;
  }

  /** Where a trip is now by the timetable: the front on the line, and the stop it is at or heads for. */
  private due({ line, dir, from, at }: Trip): { s: number; next: number; x: number; z: number } | undefined {
    const { clock } = this;
    if (clock < at[0] - EARLY || clock > at[at.length - 1] + LINGER) return undefined;
    const { stops, step, xz } = this.course(line, dir);
    let i = 0;
    while (i < at.length - 1 && clock > at[i]) i++;
    let s = stops[from + i];
    if (i) { const a = at[i - 1], b = Math.max(a + 5, at[i] - DWELL), f = Math.min(1, (clock - a) / (b - a)); s = stops[from + i - 1] + (s - stops[from + i - 1]) * f; }
    const k = Math.min(xz.length / 2 - 1, Math.round(s / step)) * 2;
    return { s, next: from + i, x: xz[k], z: xz[k + 1] };
  }

  /** Who is near enough to be real, and who no longer is. */
  private muster(me: Service, eye: Eye, jumped: boolean): void {
    const { runners } = this, away = (x: number, z: number) => Math.hypot(x - eye.x, z - eye.z), seen = (x: number, z: number) => !jumped && away(x, z) < 450 && (eye.sees?.(x, z) ?? true);
    for (let i = runners.length - 1; i >= 0; i--) {
      const next = runners[i].over > LINGER && (!runners[i].leaving || this.round(runners[i])) ? this.back(runners[i]) : undefined;
      if (next) { this.turn(runners[i], next); continue; }
      const r = runners[i], { tram, path } = r.service, p = path.pose(tram.s - tram.type.length / 2), far = away(p.x, p.z), due = r.over ? undefined : this.due(r.trip);
      const unseen = !seen(p.x, p.z), done = r.over > LINGER && unseen, jam = r.stuck > JAM && (unseen || r.stuck > JAM * 3) && this.behindFleet(r, me);
      // Before the eyes of the player nobody vanishes: one at the end of its trip drives on, and one that stands nose to nose with the player, or with one that has turned round already, goes back.
      if (!unseen && !jam) {
        const front = r.stuck > JAM / 3 ? this.queue(r.service)[0] : undefined;
        if (front && (front === me ? me.tram.v === 0 && this.pressed[0] === r.service : runners.some((o) => o.leaving && o.service === front) && this.queue(front)[0] === r.service)) { this.retire(r); if (r.service.changeEnds()) r.service.ownTrack(); r.stuck = 0; }
        else if (r.over > LINGER && !r.leaving) this.retire(r);
      }
      if (done || jam || (far > this.near * (GONE / NEAR) && !(due && away(due.x, due.z) < this.near))) { runners.splice(i, 1); if (done || jam) this.finished.add(r.trip.key); }
    }
    for (const trip of this.trips) {
      if (trip.key === this.own || this.clock < trip.at[0] - EARLY || this.clock > trip.at[trip.at.length - 1]) continue;
      if (this.finished.has(trip.key) || runners.some((r) => r.trip === trip)) continue;
      if (!trip.from && runners.some((r) => r.leaving && r.trip.line === trip.line && r.trip.dir !== trip.dir && this.turning(r.trip) && this.back(r) === trip)) continue; // it is on its way round for it
      const due = this.due(trip);
      if (due && away(due.x, due.z) < this.near) this.send(trip, due);
    }
  }
  /** The track beyond the last stop of a trip on which it changes ends, if it has one that leads back to where the other way begins (Frognerseteren). */
  private turning({ line, dir }: Trip): boolean {
    const key = `${line}/${dir}`, known = this.tails.get(key);
    if (known !== undefined) return known;
    const { network } = this, { stops } = network.data, { dirs } = network.data.lines.find((l) => l.id === line)!, last = stops[dirs[dir].stops.at(-1)!], first = dirs[1 - dir] && stops[dirs[1 - dir].stops[0]];
    const [tail, ...more] = network.exits(last), is = !!tail && !more.length && !!first && first.edge !== last.edge && !network.exits(tail).length
      && network.exits({ edge: tail.edge, dir: -tail.dir as 1 | -1 }).some((l) => l.edge === first.edge && l.dir === first.dir);
    this.tails.set(key, is);
    return is;
  }
  private readonly tails = new Map<string, boolean>();
  /** It has been there, and stands where the other way begins. */
  private round({ trip, service: { tram, path } }: Runner): boolean {
    if (tram.v > 0 || !tram.doorsOpen || !this.turning(trip)) return false;
    const { lines, stops } = this.network.data;
    return path.locate(tram.s).edge === stops[lines.find((l) => l.id === trip.line)!.dirs[1 - trip.dir].stops[0]].edge;
  }
  /** Where it leaves from on its next trip back. */
  private onward({ trip: { line, dir }, service, leaving }: Runner): StopSite | undefined {
    const { lines, stops } = this.network.data;
    return leaving ? stops[lines.find((l) => l.id === line)!.dirs[1 - dir].stops[0]] : this.leaving(line, 1 - dir, service.route.at(-1)!.site.edge);
  }
  /** The next trip back, for one that has come in on the track it leaves by (Sognsvann), as nobody else can leave from there while it stands there, or has come round to it. */
  private back(r: Runner): Trip | undefined {
    const { trip: { line, dir, from, at } } = r, { dirs } = this.network.data.lines.find((l) => l.id === line)!;
    if (!dirs[1 - dir] || from + at.length < dirs[dir].stops.length || !this.onward(r)) return undefined;
    const open = this.trips.filter((t) => t.line === line && t.dir !== dir && !t.from && t.at[0] > this.clock && t.at[0] < this.clock + TURN && t.key !== this.own && !this.finished.has(t.key) && !this.runners.some((o) => o.trip === t));
    return open.length ? open.reduce((a, b) => (b.at[0] < a.at[0] ? b : a)) : undefined;
  }
  /** The platform a way of a line begins at on a certain track, where trains come in on the track they leave by; at the buffers it may be either of two (berths.ts). */
  private leaving(line: string, dir: number, edge: number): StopSite | undefined {
    const { lines, stops } = this.network.data, way = lines.find((l) => l.id === line)!.dirs[dir];
    return [way, ...otherStarts(this.network, way)].map((w) => stops[w.stops[0]]).find((s) => s.edge === edge);
  }
  /** It becomes that trip where it stands, driven from its other end, with the doors open until it leaves. */
  private turn(r: Runner, next: Trip): void {
    const { tram, path } = r.service, tail = path.locate(tram.s - tram.type.length), s = this.course(next.line, next.dir).stops[0], stop = this.onward(r)!;
    this.remove(r);
    // By the buffers at Bekkestua a short tram is some metres short of the marker it leaves from: it stays where it is.
    const past = tail.edge === stop.edge ? (tail.s - stop.s) * stop.dir : 0, open = tram.doorsOpen, buffers = !this.network.exits({ edge: stop.edge, dir: -stop.dir as 1 | -1 }).length;
    this.send(next, { s, next: 0 }, stop, Math.max(buffers ? -16 : -2, Math.min(2, past)));
    const on = this.runners.at(-1);
    if (on?.trip !== next) return;
    on.service.tram.passengers = 0;
    if (open && !on.service.tram.doorsOpen) on.service.toggleDoors();
  }
  private retire(r: Runner): void {
    const { service: s, trip } = r;
    if (r.leaving) return;
    r.leaving = true; r.over = LINGER + 1; r.to = 'Ikke i trafikk'; r.traffic = { room: 0, wait: true }; r.look = 0;
    this.finished.add(trip.key);
    s.finished = false;
    if (s.tram.doorsOpen) s.toggleDoors();
    s.leaveLine();
  }
  /** Held up by one of ours, and not by the player, for whom everybody waits. */
  private behindFleet(r: Runner, me: Service): boolean { return this.room(r.service, me) < 3; }

  /** `at` is the platform it leaves from, if not the line's first, and `past` how far from its marker it stands there. */
  private send(trip: Trip, { s, next }: { s: number; next: number }, at?: StopSite, past = 0): void {
    const { line, dir } = trip, { stops } = this.network.data, d = this.network.data.lines.find((l) => l.id === line)!.dirs[dir];
    const start = at && stops.indexOf(at), service = new Service(this.network, { kind: 'line', line, dir, ...(start !== undefined && start !== d.stops[0] && { berth: start }) }, this.weather, this.random, this.drive(trip)), { route } = service, way = service.path.laidOut;
    if (at) s = Math.max(service.tram.type.length + 1, route[0].s + past);
    service.timetable = []; // nobody asks whether it is late, and working one out takes a while
    service.time = this.shapes[0].service.time; // signals keep time by it
    const first = next === trip.from;
    if (first && !at) s = Math.max(s, route[trip.from].s); // six cars stand a little further on at some platforms
    for (let back = 0; back <= (first ? 0 : 240); back += 12) {
      const front = s - back;
      if (front < route[0].s && !at) return;
      service.next = at ? 0 : Math.max(trip.from, route.findIndex((r) => r.s > front - 2));
      service.relocate(way[0], front, way);
      const mine = shape(service);
      if (!at && !metroBlocks(this.network).mayAppear(service)) continue; // among the points at Jar or Bekkestua, or in somebody's way there
      if (this.shapes.some((o) => Math.hypot(o.x - mine.x, o.z - mine.z) < 120 && clash(mine, o))) continue; // somebody stands there: wait behind them
      service.tram.passengers = 15 + Math.floor(this.random() * 70);
      const last = this.network.data.stops[d.stops[trip.from + trip.at.length - 1]].name;
      this.runners.push({ trip, service, to: last, over: 0, stuck: 0, traffic: { room: Infinity, wait: false }, look: 0 });
      this.shapes.push(mine);
      return;
    }
    // Somebody stands where it leaves from: it leaves from the other track, if there is one at the buffers there.
    if (first && !at) for (const w of otherStarts(this.network, d)) { const site = stops[w.stops[0]]; if (!this.shapes.some((o) => o.service.path.locate(o.service.tram.s).edge === site.edge)) return this.send(trip, { s, next }, site); }
  }
  weather: Weather = 'clear';
  /** The type of tram a trip runs with: SL18s, unless somebody chose an older one (vehicle/kinds.ts). */
  drive: (trip: Trip) => Drive = () => TRAM;

  /** The player has arrived from elsewhere: whoever stood there is gone, and the narrow places it held where it was are free. */
  makeRoom(me: Service): void {
    for (const n of this.narrows) if (n.holder === me) n.holder = undefined;
    const mine = shape(me);
    for (let i = this.runners.length - 1; i >= 0; i--) if (clash(mine, shape(this.runners[i].service))) this.runners.splice(i, 1);
    this.shapes = [mine, ...this.runners.map((r) => shape(r.service))];
  }

  // ---------- keeping clear of each other ----------

  /** Who stands before a tram, who before that one, and so on. */
  private queue(service: Service): Service[] {
    const out: Service[] = [];
    for (let s = service; out.length < 6; s = this.by!) { this.room(s, undefined, true); if (!this.by || this.by === service || out.includes(this.by)) break; out.push(this.by); }
    return out;
  }
  /** Metres a tram may go on before it has to stand still for another one. Takes the narrow places ahead for it, unless this is `only` a question. */
  private room(service: Service, not?: Service, only = false): number {
    this.by = undefined;
    const { tram, path } = service, reach = Math.min(160, (tram.v * tram.v) / 1.5 + 30), front = path.pose(tram.s);
    const others = this.shapes.filter((o) => o.service !== service && o.service !== not && Math.hypot(o.x - front.x, o.z - front.z) < reach + 60);
    const tight = this.narrows.filter((n) => n.holder !== service);
    if (!others.length && !tight.length) return Infinity;
    for (let d = 0; d <= reach && tram.s + d <= path.end + 1; d += STEP) {
      const p = path.pose(tram.s + d);
      if (tight.length) {
        const { edge, s } = path.locate(tram.s + d), n = tight.find((t) => t.sides.some((k) => k.edge === edge && s >= k.from && s <= k.to));
        if (n && d > 0) {
          if (n.holder || (!only && (tram.doorsOpen || (service.current && service.toStop < d && service.toStop > -2)))) { this.by = n.holder; return Math.max(0, d - CLEAR); } // room to slide a little in snow
          const side = n.sides.find((k) => k.edge === edge)!;
          if (!only) { n.holder = service; n.until = tram.s + d + side.to - side.from + tram.type.length + 4; }
          tight.splice(tight.indexOf(n), 1);
        }
      }
      for (const o of others) {
        if (apart(o.body, p.x, p.y, p.z) < TOUCH) { this.by = o.service; return Math.max(0, d - GAP - 1.3); }
        // Both want the same bit of track. Whoever could no longer stop clear of it goes first, then whoever is nearer, and the player before the others.
        for (let i = 0; i < o.ahead.length; i += 3) {
          if (Math.hypot(o.ahead[i] - p.x, o.ahead[i + 2] - p.z) > CROSS || Math.abs(o.ahead[i + 1] - p.y) > 3) continue;
          const theirs = (i / 3) * STEP - (o === this.shapes[0] ? 15 : 0), mine = d - (service === this.shapes[0].service ? 15 : 0);
          const first = mine < CLEAR !== theirs < CLEAR ? theirs < CLEAR : theirs < mine || (theirs === mine && this.rank(o.service) < this.rank(service));
          if (first) { this.by = o.service; return Math.max(0, d - CLEAR); }
          break;
        }
      }
    }
    return Infinity;
  }
  private rank(s: Service): number { return this.runners.findIndex((r) => r.service === s); }
}

/** Places where the tracks of two lines, or both directions of one, nearly lie on top of each other without meeting at points. */
function narrows({ data: { edges, lines } }: Network): Narrow[] {
  const used = [...new Set(lines.flatMap((l) => l.dirs.flatMap((d) => d.path.map((k) => k.edge))))], cells = new Map<string, [edge: number, i: number][]>(), out: Narrow[] = [];
  const cell = (x: number, z: number) => `${Math.floor(x / 5)}_${Math.floor(z / 5)}`;
  for (const e of used) for (let i = 0; i < edges[e].p.length; i += 2) { const k = cell(edges[e].p[i], edges[e].p[i + 1]), l = cells.get(k); if (l) l.push([e, i]); else cells.set(k, [[e, i]]); }
  const spans = new Map<string, [from: number, to: number]>();
  for (const e of used) {
    const a = edges[e];
    for (let i = 0; i < a.p.length; i += 2) for (const dx of [-5, 0, 5]) for (const dz of [-5, 0, 5]) for (const [o, j] of cells.get(cell(a.p[i] + dx, a.p[i + 1] + dz)) ?? []) {
      const b = edges[o], n = a.p.length / 2 - 1;
      if (o === e || [b.a, b.b].some((k) => k === a.a || k === a.b) || Math.hypot(b.p[j] - a.p[i], b.p[j + 1] - a.p[i + 1]) > 2.7 || Math.abs(b.y[j / 2] - a.y[i / 2]) > 3) continue;
      const s = (i / 2 / n) * a.length, key = `${e}_${o}`, span = spans.get(key);
      spans.set(key, span ? [Math.min(span[0], s), Math.max(span[1], s)] : [s, s]);
    }
  }
  for (const [key, [from, to]] of spans) {
    const [e, o] = key.split('_').map(Number), other = spans.get(`${o}_${e}`);
    if (e < o && other && to - from > 15) out.push({ sides: [{ edge: e, from: from - 2, to: to + 2 }, { edge: o, from: other[0] - 2, to: other[1] + 2 }], until: 0 });
  }
  return out;
}

function bodyOf({ tram, path }: Service): number[] {
  const out: number[] = [];
  for (let i = 0; i <= 10; i++) { const p = path.pose(tram.s - 1.2 - (i / 10) * (tram.type.length - 2.4)); out.push(p.x, p.y, p.z); }
  return out;
}
function shape(service: Service): Shape {
  const { tram, path } = service, body = bodyOf(service), ahead: number[] = [];
  // With its doors open it wants nothing yet.
  let want = tram.doorsOpen ? 0 : (tram.v * tram.v) / 1.8 + 8;
  if (service.current) want = Math.min(want, Math.max(0, service.toStop) + 1);
  const signal = service.nextSignal;
  if (signal && signal.aspect !== 'go') want = Math.min(want, Math.max(0, signal.s - tram.s));
  for (let d = 0; d < want; d += STEP) { const p = path.pose(tram.s + d); ahead.push(p.x, p.y, p.z); }
  return { service, body, ahead, x: body[15], z: body[17] };
}
/** From a place to the middle line of a tram; never mind what passes over or under. */
function apart(body: number[], x: number, y: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i + 5 < body.length; i += 3) {
    if (Math.abs(body[i + 1] - y) > 3) continue;
    const dx = body[i + 3] - body[i], dz = body[i + 5] - body[i + 2], t = Math.max(0, Math.min(1, ((x - body[i]) * dx + (z - body[i + 2]) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(body[i] + dx * t - x, body[i + 2] + dz * t - z));
  }
  return best;
}
export function clash(a: Pick<Shape, 'body'>, b: Pick<Shape, 'body'>, within = TOUCH): boolean {
  for (let i = 0; i < a.body.length; i += 3) if (apart(b.body, a.body[i], a.body[i + 1], a.body[i + 2]) < within) return true;
  return false;
}
export const shapeOf = shape;

/** The timetable only knows whole minutes. Stops in the same minute get their share of it. */
function spread(t: number[]): number[] {
  const out = [...t];
  for (let i = 0; i < t.length;) {
    let n = 1;
    while (i + n < t.length && t[i + n] === t[i]) n++;
    const room = Math.min(60, (t[i + n] ?? t[i] + 60) - t[i]);
    for (let k = 1; k < n; k++) out[i + k] = t[i] + (room * k) / n;
    i += n;
  }
  return out;
}

/** What day and time it is in Oslo, as timetables count: the night belongs to the day before. */
export function inOslo(date: Date): { day: number; seconds: number } {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Oslo', weekday: 'short', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(date).map((p) => [p.type, p.value]));
  let week = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday), seconds = Number(parts.hour) * 3600 + Number(parts.minute) * 60 + Number(parts.second);
  if (seconds < 4 * 3600) { seconds += 86400; week = (week + 6) % 7; }
  return { day: week === 0 ? 2 : week === 6 ? 1 : 0, seconds };
}
