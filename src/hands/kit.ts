/** What one can have in the right hand, on foot and at the controls: what each thing is for, where it stays away, and how it is used up. No graphics here. */
export type ThingId = 'wave' | 'finger' | 'gun' | 'water' | 'cigarette' | 'beer';
export interface Thing { id: ThingId; name: string; /** On the button that uses it. */ use: string; hint: string; /** Needs crosshairs. */ aims: boolean }
/** In the order they lie round the wheel, from the top and clockwise, and on the keys 1 to 6. */
export const THINGS: readonly Thing[] = [
  { id: 'wave', name: 'Wave', use: 'Wave', hint: 'Click or U to wave. Scroll to choose how', aims: false },
  { id: 'finger', name: 'Middle finger', use: 'Wave it', hint: 'Click or U to wave it about', aims: false },
  { id: 'gun', name: 'Gun', use: 'Fire', hint: 'Click or U to fire', aims: true },
  { id: 'water', name: 'Water gun', use: 'Squirt', hint: 'Hold the mouse button or U to squirt', aims: true },
  { id: 'cigarette', name: 'Cigarette', use: 'Take a puff', hint: 'Click or U to take a puff', aims: false },
  { id: 'beer', name: 'Beer', use: 'Take a sip', hint: 'Click or U to take a sip', aims: false },
];
export const thing = (id: ThingId): Thing => THINGS.find((t) => t.id === id)!;

export interface Where { shop: boolean; /** In the saloon. At the controls nothing is refused. */ tram: boolean; /** Records under the arm. */ full?: boolean }
const NO: Record<'shop' | 'tram', Partial<Record<ThingId, string>>> = {
  shop: { gun: 'Not in the shop', water: 'Not in here, please: the records would get wet', cigarette: 'No smoking in the shop' },
  tram: { gun: 'Not in the tram', cigarette: 'No smoking on board', beer: 'No drinking on board' },
};
/** Why something has to stay away here, if it has to. */
export function refuse(id: ThingId, { shop, tram, full }: Where): string | undefined {
  return (shop && NO.shop[id]) || (tram && NO.tram[id]) || (full ? 'Your hands are full of records' : undefined);
}

const SHOT = 0.22; // seconds between shots
/** Seconds of the finger, until another wave may take over from the last, of a puff and of a sip; during `at` of the last two there is smoke or beer going in. */
export const WAVE = 0.7, AGAIN = 0.35, PUFF = { long: 2.7, at: [0.5, 1.15], out: [1.45, 2.45] }, SIP = { long: 1.9, at: [0.6, 1.2] };
const TANK = 6, REFILL = 2.2, TOP_UP = 12; // seconds of water, to fill the empty tank, and to fill it bit by bit while it is not used
const BURNS = 150, DRAW = 0.1; // a cigarette left alone, in seconds, and how much of it goes with a puff
const SIPS = 6;

export type Happens = 'waved' | 'shown' | 'shot' | 'puff' | 'sip' | 'empty' | 'finished' | 'dry';

export class Kit {
  held?: ThingId;
  /** How much there is left of each, 0 to 1. */
  water = 1; cigarette = 1; beer = 1;
  /** Seconds since it was last used. */
  since = Infinity;
  /** Water is coming out. */
  squirting = false;
  /** The tank is being filled, and nothing comes out until it is full. */
  filling = false;

  take(id?: ThingId): void {
    this.held = id; this.since = Infinity; this.squirting = false;
    if (id === 'cigarette') this.cigarette = 1; // the last one was put out
    if (id === 'beer' && this.beer < 0.01) this.beer = 1;
  }

  /** A click. Nothing happens while the hand is still busy. */
  use(): Happens | undefined {
    const { held, since } = this;
    if (held === 'gun' && since >= SHOT) { this.since = 0; return 'shot'; }
    if (held === 'wave' && since >= AGAIN) { this.since = 0; return 'waved'; }
    if (held === 'finger' && since >= WAVE) { this.since = 0; return 'shown'; }
    if (held === 'cigarette' && since >= PUFF.long) { this.since = 0; return 'puff'; }
    if (held === 'beer' && since >= SIP.long) { if (this.beer < 0.01) return 'empty'; this.since = 0; return 'sip'; }
    return undefined;
  }

  /** `holding`: the mouse button or the key is down. */
  step(dt: number, holding: boolean): Happens | undefined {
    const was = this.since;
    this.since += dt;
    /** The share of this step that lies between two moments of the movement. */
    const during = ([a, b]: readonly number[]) => Math.max(0, Math.min(this.since, b) - Math.max(was, a)) / (b - a);
    this.squirting = this.held === 'water' && holding && !this.filling && this.water > 0;
    if (this.squirting) {
      this.water = Math.max(0, this.water - dt / TANK);
      if (!this.water) { this.filling = true; this.squirting = false; return 'dry'; }
    } else if (this.water < 1) {
      this.water = Math.min(1, this.water + dt / (this.filling ? REFILL : TOP_UP));
      if (this.water === 1) this.filling = false;
    }
    if (this.held === 'beer') { this.beer -= during(SIP.at) / SIPS; if (this.beer < 0.01) this.beer = 0; }
    if (this.held === 'cigarette') {
      this.cigarette = Math.max(0, this.cigarette - dt / BURNS - during(PUFF.at) * DRAW);
      if (!this.cigarette && this.since >= PUFF.long) { this.take(); return 'finished'; }
    }
    return undefined;
  }
}
