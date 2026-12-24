/**
 * What the wheels meet, free of Web Audio: where a train's axles are, how loud they roll, when they cry in a curve, and the gaps they knock
 * over at switches. The rolling itself is recorded (shelf.ts), and grows as measured on rails anywhere, by 9 dB for twice the speed.
 */
import type { NetworkData } from '../map';
import { isMX, MX6, SL79, SL95 } from '../sim/drives';
import type { Drive } from '../sim/tram';
import { AXLES as MX_AXLES, AXLES6 as MX6_AXLES } from '../vehicle/mx3000/sound';

/** How far behind the front each axle is, m, and how loud it is heard from the cab. Bogies and wheelbases as in the vehicles' plans. */
type Axles = readonly (readonly [behind: number, level: number])[];
const set = (bogies: number[], half: number): Axles => bogies.flatMap((b) => [b - half, b + half].map((o) => [o, Math.max(0.12, Math.exp(-(o - 4) / 11))] as const));
const SL18_AXLES = set([5.27, 17.083, 28.896], 0.92), SL79_AXLES = set([3.4, 11.1, 18.8], 0.9), SL95_AXLES = set([4.12, 13.975, 19.145, 29], 0.9);
export const axlesOf = (type: Drive): Axles => (type === MX6 ? MX6_AXLES : isMX(type) ? MX_AXLES : type === SL79 ? SL79_AXLES : type === SL95 ? SL95_AXLES : SL18_AXLES);

/** How loud steel rolls on steel, 1 at 50 km/h. Twice the speed is 9 dB more. */
export const rolling = (v: number): number => Math.min(2.6, (Math.abs(v) / 13.9) ** 1.5);
/** How much the wheels cry, 0 to 1, in a curve of so much curvature: tight curves only, on dry rails, and not at a crawl. */
export function crying(curvature: number, v: number, wet: boolean): number {
  const tight = Math.min(1, Math.max(0, (Math.abs(curvature) - 1 / 80) / (1 / 25 - 1 / 80)));
  return wet ? 0 : tight ** 0.7 * Math.min(1, Math.max(0, (Math.abs(v) - 1) / 3));
}

/** What the track lies on, and so how the train sounds: rails in the street, on ballast, on a bridge, or in a tube. */
export type Ground = 'street' | 'ballast' | 'bridge' | 'tunnel';
export function groundOf(e: { tunnel?: boolean; bridge?: boolean; third?: boolean; metro?: boolean } | undefined): Ground { return e?.tunnel ? 'tunnel' : e?.bridge ? 'bridge' : e?.third || e?.metro ? 'ballast' : 'street'; }

/** The switches a train has just run over: the places on its odometer where the rails have a gap, for as long as any of its wheels may still get there. */
export class Switches {
  private readonly ways = new Map<number, number>();
  private last?: { edge: number; way: unknown; s: number };
  private found: number[] = [];
  constructor(private readonly net: NetworkData) { for (const { a, b } of net.edges) for (const n of [a, b]) this.ways.set(n, (this.ways.get(n) ?? 0) + 1); }

  /** Every frame, for the train at `s` along `way`. */
  passed(way: { locate(s: number): { edge: number; dir: 1 | -1; s: number } }, s: number, length: number): readonly number[] {
    const at = way.locate(s), { last } = this, e = this.net.edges[at.edge];
    if (!last || last.way !== way || Math.abs(s - last.s) > 60) this.found = [];
    else if (last.edge !== at.edge && e) {
      const ahead = s >= last.s, a = ahead === (at.dir === 1), node = a ? e.a : e.b, in_ = a ? at.s : e.length - at.s;
      if ((this.ways.get(node) ?? 0) > 2) this.found.push(ahead ? s - in_ : s + in_);
    }
    this.last = { edge: at.edge, way, s };
    if (this.found.length) this.found = this.found.filter((p) => p > s - length - 5 && p < s + length + 5);
    return this.found;
  }
}
