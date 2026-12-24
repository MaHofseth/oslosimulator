/** Has the loudspeakers say what they should, when they should: the wording and the moments are in calls.ts. No sound and no graphics of its own. */
import type { NetworkData, StopSite } from '../map';
import type { Message } from '../sound/speaker';
import { CROWDED, due, nextStop, SPREAD, thisIs, wideGaps } from './calls';
import { isMX } from './drives';
import type { Runner } from './fleet';
import type { Service } from './service';
import { TRAM } from './tram';

/** The trains and the new trams speak to the platform too; the older trams have no loudspeakers outside. */
const speaksOut = (s: Service): boolean => isMX(s.tram.type) || s.tram.type === TRAM;
/** Others are heard from this far, m; and at Majorstuen they are told to spread out this often, s, within so many metres of the platform's middle. */
const NEAR = 30, OFTEN = 150, ABOUT = 60;

export class Caller {
  /** The stop last called, by id. */
  private told = -1;
  private readonly gaps: ReadonlySet<number>;
  private readonly crowded: { x: number; z: number }[];
  private readonly open = new WeakMap<Service, boolean>();
  private spreadAt = 0;
  constructor(private readonly net: NetworkData, private readonly say: (m: Message) => unknown) {
    this.gaps = wideGaps(net);
    this.crowded = net.stops.filter((s) => s.name === CROWDED && net.edges[s.edge].third).map((s) => { const { p } = net.edges[s.edge], i = Math.floor(((s.from + s.to) / 2 / net.edges[s.edge].length) * (p.length / 2 - 1)) * 2; return { x: p[i], z: p[i + 1] }; });
  }

  /** A shift begins, or the train has been moved: where it stands already is not called. */
  begin(service: Service): void { this.told = service.atStop ? service.current!.site.id : -1; }
  /** Every step of the game: calls the next stop when it is time, once. */
  step(service: Service): void {
    const stop = service.current, { tram } = service;
    if (!stop || this.told === stop.site.id || tram.doorsOpen || !due(service.toStop, tram.v, this.metro(service, stop.site))) return;
    this.next(service);
  }
  /** The next stop, now: also when the driver asks for it with the button on the desk. */
  next(service: Service): void {
    const site = service.current?.site;
    if (!site) return;
    const metro = this.metro(service, site), id = this.told = site.id;
    this.say({ where: 'inside', chime: true, pieces: nextStop(site.name, { last: this.last(service), metro, gap: metro && this.gaps.has(id) }), still: () => service.current?.site.id === id && service.toStop > 0 });
  }
  /** Our own doors open at a stop: the platform hears which line this is. */
  doors(service: Service, open: boolean): void {
    const { mode } = service;
    if (!open || mode.kind !== 'line' || !service.atStop || this.last(service) || !speaksOut(service)) return;
    const to = this.net.lines.find((l) => l.id === mode.line)?.dirs[mode.dir].to;
    if (to) this.say({ where: 'platform', pieces: thisIs(mode.line, to), still: () => service.tram.doorsOpen });
  }
  /** Another train or tram, every frame it is about; `away` from an ear outside, m. */
  other({ service, trip, to, leaving }: Runner, away: () => number): void {
    const { doorsOpen } = service.tram, was = this.open.get(service);
    this.open.set(service, doorsOpen);
    if (was !== false || !doorsOpen || leaving || this.last(service) || !speaksOut(service) || away() > NEAR) return;
    this.say({ where: 'platform', pieces: thisIs(trip.line, to), away, still: () => service.tram.doorsOpen });
  }
  /** Somebody stands about at a place, at such a time in seconds. */
  stand(x: number, z: number, now: number): void {
    if (now < this.spreadAt) return;
    const near = () => Math.min(...this.crowded.map((c) => Math.hypot(c.x - x, c.z - z)));
    if (near() > ABOUT) return;
    this.spreadAt = now + OFTEN; this.say({ where: 'platform', chime: true, pieces: SPREAD, away: () => 0 });
  }

  private metro(service: Service, site: StopSite): boolean { return isMX(service.tram.type) && !!this.net.edges[site.edge].third; }
  private last(service: Service): boolean { return !!service.current && service.route.at(-1)?.site.id === service.current.site.id; }
}
