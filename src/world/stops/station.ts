/**
 * The metro's stations in the open that no area models by hand: what stands on their platforms, and how one gets up on them. Where the
 * roofs and the ways in are is OpenStreetMap's (stations.ts); the rest follows from the
 * platform. Plain numbers, no graphics: stationwork.ts draws it, steps.ts has the flights to walk on.
 */
import type { NetworkData } from '../../map';
import { lay, type Flight, type Spot2 } from '../steps';
import type { Frame, Platform, Section } from './layout';
import { DEEP, HIGH, ROOFS, TIGHT, WAYS } from './stations';
import { BLUE, VEE, roofed } from '../areas/steast/plan';

/** How the roofs over the platforms look: `slab` of the 1950s to 70s in the east, `timber` along Holmenkollbanen, `glass` where they are rebuilt, `open` the same on posts alone, over an island one crosses under it, and `wing`, `brick`, `tilt` and `own` those of areas/stwest, the last drawn there altogether; `vee` and `blue` are of a few stations in the east (areas/steast/canopy.ts). */
export type Style = 'slab' | 'timber' | 'glass' | 'open' | 'wing' | 'brick' | 'tilt' | 'own' | 'arch' | 'lath' | 'vee' | 'blue';
const TIMBER = new Set('Frøen, Vinderen, Steinerud, Gaustad, Ris, Gråkammen, Gulleråsen, Slemdal, Vettakollen, Skådalen, Midtstuen, Besserud, Voksenlia, Skogen, Lillevann, Voksenkollen, Frognerseteren'.split(', '));
/** The line to Frognerseteren above Majorstuen: black boards with the name, how high one is and where the train goes. */
export const uphill = (name: string): boolean => TIMBER.has(name) || name === 'Holmenkollen';
const ROUND = new Set(['Avløs', 'Blindern', 'Ullevål stadion', 'Kringsjå', 'Sognsvann', 'Makrellbekken', 'Hovseter', 'Eiksmarka', 'Østerås']);
/** Where one platform has no roof, though the station has one. */
export const bare = (name: string): boolean => name === 'Østerås';
/** Lamps with round shades: up there, and at the stations with photographs that show them. */
export const shades = (name: string): boolean => uphill(name) || ROUND.has(name);
const SLAB = new Set(('Hasle, Økern, Risløkka, Vollebekk, Linderud, Veitvet, Rødtvet, Kalbakken, Ammerud, Grorud, Rommen, Brynseng, Høyenhall, Manglerud, Ryen, Brattlikollen, Karlsrud, Lambertseter, Munkelia, '
  + 'Bergkrystallen, Hellerud, Godlia, Skøyenåsen, Oppsal, Ulsrud, Bøler, Bogerud, Skullerud, Haugerud').split(', '));
const WEST: Record<string, Style> = { Holmenkollen: 'wing', Frognerseteren: 'own', Blindern: 'brick', Kringsjå: 'brick', Sognsvann: 'brick', 'Ullevål stadion': 'arch', Eiksmarka: 'tilt', Makrellbekken: 'own', Hovseter: 'tilt', Østerås: 'tilt', Kolsås: 'lath' };
export const styleOf = (name: string): Style => (name === 'Bekkestua' ? 'open' : WEST[name] ?? (VEE.has(name) ? 'vee' : BLUE.has(name) ? 'blue' : TIMBER.has(name) ? 'timber' : SLAB.has(name) ? 'slab' : 'glass'));

/**
 * A way on to a platform. At an end (-1 the rear, 1 the front) it is a ramp that goes on along the track; along the back (0) an opening in the
 * fence at `q`, with steps down where the land is `fall` metres lower. `r0` to `r1` is its width at an end; `long` how far it reaches.
 */
export interface Way { end: -1 | 0 | 1; q: number; wide: number; fall: number; long: number; r0: number; r1: number }

/** Ramps fall one in eight, and go on a little under the land. */
const GRADE = 8, SUNK = 0.35;
/** A tread, and a riser. */
export const TREAD = 0.3, RISER = 0.165;

/** A platform's own axes for a place on the map: q along it and r out from the track, with its nearest section. */
export function onto(p: Pick<Platform, 'runs'>, x: number, z: number): { q: number; r: number; s: Section; past: number } {
  let best: { q: number; r: number; s: Section; past: number; d: number } | undefined;
  const all = p.runs.flat(), last = all.length - 1;
  all.forEach((s, i) => {
    const ox = x - s.x, oz = z - s.z, a = ox * s.tx + oz * s.tz, r = ox * s.nx + oz * s.nz, d = Math.abs(a);
    if (!best || d < best.d) best = { q: s.q + a, r, s, d, past: i === 0 && a < 0 ? a : i === last && a > 0 ? a : 0 };
  });
  return best!;
}

/** Roofs mapped over a platform, as stretches of it: from and to. */
export function roofsOf(p: Platform): [number, number][] {
  const out: [number, number][] = [], L = p.length; if (roofed(p.site.name, p.runs[0][0])) return out; // its own, a building
  for (const [x, z, long] of ROOFS[p.site.name] ?? []) {
    const o = onto(p, x, z); if (Math.abs(o.past) > 2 || o.r < o.s.e - 0.6 || o.r > o.s.w + 1.6) continue;
    const a = Math.max(0.6, o.q - long / 2), b = Math.min(L - 0.6, o.q + long / 2);
    if (b - a >= 2.5 && out.every(([c, d]) => b < c - 0.5 || a > d + 0.5)) out.push([a, b]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

/** The ways on to a platform. `clear(end, r0, r1, long)` says whether there is room for a ramp past an end. */
export function waysOf(p: Platform, clear: (end: -1 | 1, r0: number, r1: number, long: number) => boolean): Way[] {
  const out: Way[] = [], all = p.runs.flat(), first = all[0], last = all[all.length - 1];
  if (roofed(p.site.name, first)) return [{ end: 0, q: p.length / 2, wide: p.length, fall: 0, long: 0, r0: first.w, r1: first.w }]; // level with the road behind it, all along
  const ramp = (end: -1 | 1, fall: number): boolean => {
    if (out.some((w) => w.end === end)) return true;
    const s = end < 0 ? first : last, drop = Math.max(s.h, Math.min(2.4, fall)) + SUNK;
    for (const grade of [GRADE, GRADE * 0.6, TREAD / RISER]) for (const wide of [2.6, 1.9, 1.3]) {
      const r1 = s.w - 0.08, r0 = Math.max(s.e + 0.45, r1 - wide), long = drop * grade;
      if (r1 - r0 < 1 || !clear(end, r0, r1, long)) continue;
      out.push({ end, q: end < 0 ? first.q : last.q, wide: r1 - r0, fall: drop, long, r0, r1 }); return true;
    }
    return false;
  };
  for (const [x, z, fall] of WAYS[p.site.name] ?? []) {
    const o = onto(p, x, z), end = o.q < first.q + 4 ? -1 : o.q > last.q - 4 ? 1 : 0;
    if (Math.abs(o.past) > 6 || o.r < o.s.e - 1 || o.r > o.s.w + 3.5) continue;
    if (end && o.r < o.s.w + 0.7 && ramp(end, fall)) continue;
    // Along the back, not at the very end of it, nor two beside each other.
    const q = Math.max(first.q + 2, Math.min(last.q - 2, o.q));
    if (o.r < o.s.w - 1.2 || out.some((w) => !w.end && Math.abs(w.q - q) < 4)) continue;
    const down = fall > 0.3 ? Math.min(4, fall) + SUNK : 0;
    out.push({ end: 0, q, wide: 2.2, fall: down, long: down ? Math.ceil(down / RISER) * TREAD : 0, r0: o.s.w, r1: o.s.w });
  }
  // Somebody must be able to get there: where the map shows no way, by an end.
  if (!out.length && !ramp(-1, 1)) ramp(1, 1);
  return out;
}

/** The track's frame past the ends of a platform, straight on. */
export function past(p: Pick<Platform, 'runs'>, end: -1 | 1, by: number): Frame & { h: number } {
  const run = end < 0 ? p.runs[0] : p.runs[p.runs.length - 1], a = end < 0 ? run[0] : run[run.length - 1];
  return { ...a, x: a.x + a.tx * by * end, z: a.z + a.tz * by * end };
}

/** What one walks up on: the ramps as many low steps, the steps as they are. */
export function flights(p: Platform): Flight[] {
  const all = p.runs.flat(), at = (f: Frame, r: number, q = 0): Spot2 => [f.x + f.nx * r + f.tx * q, f.z + f.nz * r + f.tz * q];
  return (p.ways ?? []).flatMap((w): Flight[] => {
    if (w.end) {
      const a = past(p, w.end, 0), b = past(p, w.end, w.long), y1 = a.y + a.h;
      return [{ foot: [at(b, w.r0), at(b, w.r1)], head: [at(a, w.r0), at(a, w.r1)], y0: y1 - w.fall, y1, n: Math.max(4, Math.round(w.fall / (w.long / w.fall < 3 ? RISER : 0.05))) }];
    }
    if (!w.fall) return [];
    const s = all.reduce((m, o) => (Math.abs(o.q - w.q) < Math.abs(m.q - w.q) ? o : m)), q = w.q - s.q, y1 = s.y + s.h, h = w.wide / 2;
    return [{ foot: [at(s, s.w + w.long, q - h), at(s, s.w + w.long, q + h)], head: [at(s, s.w, q - h), at(s, s.w, q + h)], y0: y1 - w.fall, y1, n: Math.ceil(w.fall / RISER) }];
  });
}

/** Lets people walk up on the platforms of a network (steps.ts). The game and the worker that plants the trees both do. */
export function climb(platforms: readonly Platform[]): void { for (const p of platforms) if (p.ways && !p.twin) lay(flights(p)); }

/** The same for two of the tram's, whose backs lie along the kerb of a street that stands higher: x, z and the width there. */
const KERBS: typeof TIGHT = {
  Furulund: [[-4329.1, -211.9, 3.8], [-4330.3, -211, 3.8], [-4331.6, -210.2, 3.8], [-4332.8, -209.3, 3.9], [-4334, -208.5, 3.9], [-4335.2, -207.7, 4], [-4336.4, -206.8, 4], [-4337.6, -206, 4.1]],
  Øraker: [[-5505.2, -747.9, 4.8], [-5504.7, -746.5, 4.7], [-5504.3, -745.1, 4.5], [-5503.8, -743.7, 4.4], [-5503.4, -742.3, 4.3], [-5503, -740.9, 4.2], [-5502.5, -739.5, 4.1], [-5502.1, -738.1, 4]],
};
/** Draws in the back of a platform where the map has a road's carriageway on it, and ends it where one crosses the track there. */
export function narrow(name: string, sections: readonly Section[], metro: boolean): void {
  const l = metro ? TIGHT[name] : KERBS[name]; if (!l) return;
  for (const s of sections) for (const [x, z, w] of l) if (Math.hypot(s.x - x, s.z - z) < 1) s.w = Math.min(s.w, w ? Math.max(w, s.e + 1.6) : s.e);
}

/** How far down the walls of a platform reach under the rails at each of its sections: to the land, where it falls away. */
export function footings(name: string, sections: readonly Section[]): void {
  const at = (s: Section, x: number, z: number): number => Math.hypot(s.x + s.nx * s.w - x, s.z + s.nz * s.w - z);
  for (const s of sections) {
    for (const [x, z, d] of DEEP[name] ?? []) if (at(s, x, z) < 5) s.d = Math.max(s.d ?? 0, d);
    // And how high a wall behind it must stand, where a road runs above: of the two nearest places, so that its top is even.
    let far = 0, sum = 0; for (const [x, z, u] of HIGH[name] ?? []) { const w = Math.max(0, 1 - at(s, x, z) / 4.6); far += w; sum += w * u; }
    if (far) s.up = sum / far;
  }
}

/** Whether a platform is an open one of the metro that is furnished here. */
export const open = (net: NetworkData, p: Platform): boolean => !!p.metro && !p.deep && !p.site.own && !net.edges[p.site.edge].tunnel;
