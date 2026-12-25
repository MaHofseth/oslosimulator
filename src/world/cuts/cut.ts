import type { Walls } from '../../car/walls';
import { Deck, deckHeight, out, type DeckPlan, type Rail, type Station } from '../decks';

/**
 * What lies below the ground at junctions: lines with a floor of their own, open to the sky between walls or covered as tunnels. Between the
 * walls the floor takes the place of the land on top (site.ts, ../land.ts), and model.ts draws walls, tunnels and portals.
 */
export interface CutPlan {
  name: string;
  /** The floor along the middle. For the tram it is the height of the rails. */
  line: DeckPlan['line']; half: DeckPlan['half'];
  /** Where it is a tunnel, metres along, how wide that is to each side, and how high. */
  covered: readonly (readonly [number, number])[]; inner: number; clear: number;
  /** What its floor is painted as; `plain` is like the land around, with the streets and tracks of the map on it. */
  kind: 'tram' | 'road' | 'path' | 'rail' | 'plain';
  /** The land at its open ends begins at the height of its floor, whatever was surveyed just inside: for streets and tracks that run on out of it. */
  meets?: boolean;
  /** Stretches [side, from, to] where a bridge begins on top of the wall, so that nothing stands up there. */
  flush?: readonly (readonly [side: -1 | 1, from: number, to: number])[];
  /** Stretches where there is no wall on a side, as the land beside it is about as low, or another cutting goes on there. */
  none?: readonly (readonly [side: -1 | 1, from: number, to: number])[];
  /** Where it goes on past the end of its line as tubes that others draw: from where to where to the side each of them lies. The wall there is open for them. */
  on?: readonly (readonly [from: number, to: number])[];
  /** Where the tracks in it lie at different heights: how much higher than the line the floor is in the middle `s` metres along, and how much it climbs a metre to the right. */
  lean?: (s: number) => readonly [up: number, slope: number];
  /** How high what closes its ends may stand at a place, where a track runs through: the trains go close over it. */
  low?: (x: number, z: number) => number;
  /** What stands on top of the walls (bars). */
  rail?: Rail;
  /** For a road: the middle of its carriageways, and half their width between the white lines (5.75 and 3.6 m), and how many lanes each has (2). `wall` is half the thickness of a wall between them in the tunnel. */
  lanes?: readonly [middle: number, half: number, many?: number]; wall?: number;
}
export class Cut {
  readonly deck: Deck;
  /** Stretches open to the sky and covered ones, in order. */
  readonly parts: readonly { from: number; to: number; open: boolean; stations: readonly Station[] }[];
  readonly plan: CutPlan;
  /** A tunnel that goes on past the end of the line ends there. */
  constructor(given: CutPlan) {
    const deck = this.deck = new Deck({ name: given.name, line: given.line, half: given.half, beam: 0 }), plan = this.plan = { ...given, covered: given.covered.map(([a, b]) => [a, Math.min(b, deck.length)] as const) }, ends = [0, ...plan.covered.flat(), deck.length], parts: { from: number; to: number; open: boolean; stations: Station[] }[] = [];
    for (let i = 1; i < ends.length; i++) if (ends[i] - ends[i - 1] > 0.05) {
      const [from, to] = [ends[i - 1], ends[i]], here = (q: Station): boolean => q.s > from + 0.4 && q.s < to - 0.4;
      // Railings end exactly where a bridge begins, so there is a place at both its sides, and one between them.
      // CLEAN2: and a wall begins and ends exactly where it should, not at the nearest place, which left gaps beside it.
      const marks = [...(plan.flush ?? []).flatMap(([, a, b]) => [a, (a + b) / 2, b]), ...(plan.none ?? []).flatMap(([, a, b]) => [a, b])].filter((s, i, all) => s < deck.length && !deck.stations.some((q) => Math.abs(q.s - s) < 0.05) && all.findIndex((t) => Math.abs(t - s) < 0.05) === i).map((s) => deck.at(s));
      const between = [...deck.stations, ...marks].filter(here).sort((a, b) => a.s - b.s);
      parts.push({ from, to, open: i % 2 === 1, stations: [deck.at(from), ...between, deck.at(to)] });
    }
    this.parts = parts;
  }
  /** How much higher than the middle of the line the floor lies, `side` metres off it. */
  lean(s: number, side: number): number { const l = this.plan.lean?.(s); return l ? l[0] + l[1] * side : 0; }
  covers(s: number): boolean { return this.plan.covered.some(([a, b]) => s > a && s < b); }
  /** Whether a bridge begins on top of its wall there. */
  flush(side: number, s: number): boolean { return !!this.plan.flush?.some(([o, a, b]) => o === side && s > a && s < b); }
  /** Whether a road lies on top of its wall there, on any bridge: beside its own there may be more, each with a cutting that runs on under the others (Stordamveien). `top` is the land above. */
  carries(side: number, s: number, top: (x: number, z: number, y: number) => number): boolean {
    if (this.flush(side, s)) return true;
    const q = this.deck.at(s), [x, , z] = out(q, side * ((side < 0 ? q.l : q.r) + 0.2)); const y = Math.max(q.y, top(x, z, q.y)); return deckHeight(x, z, y) !== undefined || deckHeight(x, z, y + 1.1) !== undefined; // nor one that a railing would come up through
  }
  /** The road of a bridge that lies over the mouth of a tunnel there, at its lowest, if there is one: nothing of the mouth stands up through it. `top` is the land above. */
  roofed(s: number, top: (x: number, z: number, y: number) => number): number | undefined {
    const q = this.deck.at(s), on = [-q.l, -q.l / 2, 0, q.r / 2, q.r].flatMap((o) => { const [x, , z] = out(q, o); return deckHeight(x, z, Math.max(q.y + this.plan.clear, top(x, z, q.y))) ?? []; });
    return on.length ? Math.min(...on) : undefined;
  }
  /** Whether there is a wall on that side there. */
  walled(side: number, s: number): boolean { return !this.plan.none?.some(([o, a, b]) => o === side && s > a && s < b); }
  /** The walls for the van and the walker to bump into, and the railings on top of them. `top` is the land above. */
  walls(to: Walls, owner: unknown, top: (x: number, z: number, y: number) => number): void {
    const line = (a: Station, b: Station, l: number, r: number, high: number): void => { const [ax, , az] = out(a, l), [bx, , bz] = out(b, r); to.add(owner, ax, az, bx, bz, Math.min(a.y, b.y) - 0.5, high); };
    for (const { open, stations: l } of this.parts) for (let i = 1; i < l.length; i++) for (const side of [-1, 1]) {
      const a = l[i - 1], b = l[i], w = (q: Station): number => side * (open ? (side < 0 ? q.l : q.r) : this.plan.inner);
      if (!open) { line(a, b, w(a), w(b), Math.min(a.y, b.y) + this.plan.clear); continue; }
      if (!this.walled(side, (a.s + b.s) / 2)) continue;
      const up = Math.max(...[a, b].map((q) => { const [x, , z] = out(q, w(q)); return top(x, z, q.y); }));
      if (up - Math.min(a.y, b.y) <= 1.2) continue;
      // Under a bridge the wall ends below its road, which may lie lower than the land at its sides (the metro's own at Forskningsparken).
      const at = [0.25, 0.5, 0.75].map((t) => a.s + (b.s - a.s) * t), on = at.flatMap((s) => { const q = this.deck.at(s), [x, , z] = out(q, w(q)); return deckHeight(x, z, up) ?? []; });
      line(a, b, w(a), w(b), on.length || at.some((s) => this.carries(side, s, top)) ? Math.min(up, ...on) - 0.5 : up + 1.1);
    }
    const { wall } = this.plan;
    if (wall) for (const { open, stations: l } of this.parts) if (!open) for (let i = 1; i < l.length; i++) for (const o of [-wall, wall]) line(l[i - 1], l[i], o, o, l[i].y + this.plan.clear);
    // Beside and over the mouths of the tunnels.
    for (const s of this.plan.covered.flat()) {
      const q = this.deck.at(s), [x, , z] = out(q, 0), road = this.roofed(s, top), high = road === undefined ? top(x, z, q.y) + 1.1 : road - 0.1, { inner, clear } = this.plan;
      if (q.l > inner + 0.1) { line(q, q, -q.l, -inner, high); line(q, q, inner, q.r, high); }
      const [ax, , az] = out(q, -inner), [bx, , bz] = out(q, inner); to.add(owner, ax, az, bx, bz, q.y + clear, high);
    }
  }
}

