/**
 * What stands on the platforms of stations in the east that were rebuilt or never were like the rest: the grey roofs on arms of steel (VEE in
 * plan.ts), the blue sheds at Brynseng, and the two kinds of lamps with two arms, at the stations where photographs show them. Drawn with the kit of the stops
 * (stops/build.ts): out from the track, up, and along it.
 */
import { ceiling } from '../../decks';
import { bench, Finish, pane, type Site } from '../../stops/build';
import type { Platform } from '../../stops/layout';

/** Lamps: an arm out over the platform and a short one up beside it, where they were rebuilt, and two that bend out to both sides where they were not. */
export const ARMS: ReadonlySet<string> = new Set('Hellerud, Skøyenåsen, Oppsal, Ulsrud, Skullerud, Høyenhall, Manglerud, Ryen, Lambertseter, Risløkka, Linderud, Veitvet, Ammerud'.split(', ')), BENT: ReadonlySet<string> = new Set(['Brynseng', 'Bøler']);

const STEEL = '#747c80', PALE = '#aeb2b1', SHEET = '#8d9496', EDGE = '#4d5559', LIGHT = '#fff3d8', NAVY = '#2a3f6c', BRIGHT = '#3b5a94', FELT = '#4a4d4e';

/** A roof of corrugated metal on arms that branch from a row of posts, higher towards the track; behind it grey panels under a strip of glass. */
export function vee(at: Site): void {
  const { i, s } = at, L = i.along, wall = i.wall!, inn = i.r - i.across / 2, out = i.r + i.across / 2, low = 2.72, high = 3.18, y = (r: number): number => high + ((r - inn) / (out - inn)) * (low - high), post = Math.max(inn + 0.75, wall - 0.75);
  const bays = Math.max(1, Math.round(L / 3.9)), step = (L - 1) / bays, half = L / 2 + 0.12;
  // The roof: a thin sheet with a folded edge, ribbed underneath.
  const n: [number, number, number] = [high - low, out - inn, 0], down: [number, number, number] = [-n[0], -n[1], 0], run = Math.hypot(out - inn, high - low);
  s.flat(i, [inn, high + 0.13, -half], [out, low + 0.13, -half], [out, low + 0.13, half], [inn, high + 0.13, half], n, SHEET, { kind: Finish.ribs, top: 1 }, [[0, 0], [run, 0], [run, L], [0, L]]);
  s.flat(i, [inn, high, -half], [out, low, -half], [out, low, half], [inn, high, half], down, PALE, { kind: Finish.boards }, [[0, 0], [0, run], [L, run], [L, 0]]);
  s.box(i, inn, high + 0.05, 0, 0.05, 0.2, L + 0.26, EDGE, 1); s.box(i, out, low + 0.05, 0, 0.05, 0.2, L + 0.26, EDGE, 1);
  for (const f of [-half, half]) s.beam(i, [inn, high + 0.15], [out, low + 0.15], f, 0.05, [0.2, 0.2], EDGE, 1);
  // Posts, each with an arm to either side, and a beam along on the heads of the arms.
  for (let k = 0; k <= bays; k++) {
    const f = -L / 2 + 0.5 + k * step, a = inn + 0.35, b = out - 0.12;
    s.box(i, post, 1.08, f, 0.17, 2.16, 0.17, STEEL); s.box(i, post, 0.03, f, 0.3, 0.06, 0.3, STEEL);
    s.beam(i, [post, 2.16], [a, y(a) - 0.02], f, 0.12, [0.2, 0.11], STEEL); if (b - post > 0.25) s.beam(i, [post, 2.16], [b, y(b) - 0.02], f, 0.12, [0.2, 0.11], STEEL);
  }
  for (const r of [inn + 0.4, post]) s.box(i, r, y(r) - 0.05, 0, 0.09, 0.09, L - 0.3, STEEL);
  // The back: panels, a strip of glass, and a pane at each end.
  s.box(i, wall, 1.0, 0, 0.07, 1.9, L - 0.6, PALE, 1);
  for (let k = 0; k <= bays * 2; k++) { const f = -L / 2 + 0.3 + (k * (L - 0.6)) / (bays * 2); s.box(i, wall, 1.27, f, 0.1, 2.54, 0.06, STEEL); if (k < bays * 2) pane(at, wall, f + 0.03, wall, f + (L - 0.6) / (bays * 2) - 0.03, 1.98, 2.5, false); }
  s.box(i, wall, 2.53, 0, 0.1, 0.07, L - 0.5, STEEL);
  const deep = Math.min(1.25, wall - inn - 0.9); if (deep > 0.4) for (const f of [-L / 2 + 0.3, L / 2 - 0.3]) { pane(at, wall - 0.05, f, wall - deep, f, 0.18, 2.2); s.box(i, wall - deep, 1.12, f, 0.06, 2.24, 0.06, STEEL); s.box(i, wall - deep / 2, 2.22, f, deep, 0.05, 0.06, STEEL); }
  for (let k = 0; k < bays; k += 2) bench(s, i, wall - 0.42, -L / 2 + 0.5 + (k + 0.5) * step, Math.min(2.4, step - 0.6), STEEL, true);
  for (let k = 0; k < bays; k++) { const r = inn + 0.95; s.box(i, r, y(r) - 0.05, -L / 2 + 0.5 + (k + 0.5) * step, 0.12, 0.05, 1.5, LIGHT); }
}

/** A shed of corrugated metal in blue under a flat roof with a wide edge, open to the track. */
export function blue(at: Site): void {
  const { i, s } = at, L = i.along, wall = i.wall!, inn = i.r - i.across / 2, out = i.r + i.across / 2, H = 2.55, half = L / 2, deep = Math.min(1.7, wall - inn - 0.45);
  s.box(i, i.r, H + 0.2, 0, i.across + 0.1, 0.4, L + 0.5, NAVY); s.box(i, i.r, H + 0.41, 0, i.across + 0.16, 0.05, L + 0.56, BRIGHT); s.box(i, i.r, H + 0.44, 0, i.across - 0.3, 0.03, L + 0.1, FELT, 1);
  s.flat(i, [inn + 0.1, H - 0.004, -half], [out - 0.05, H - 0.004, -half], [out - 0.05, H - 0.004, half], [inn + 0.1, H - 0.004, half], [0, -1, 0], '#d6d9d6', { kind: Finish.boards }, [[0, 0], [0, i.across], [L, i.across], [L, 0]]);
  // The back and the ends, ribbed upright.
  const sheet = (a: [number, number], b: [number, number]): void => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n: [number, number, number] = [(b[1] - a[1]) / l, 0, -(b[0] - a[0]) / l]; for (const k of [-1, 1]) { const v = (p: [number, number], u: number): [number, number, number] => [p[0] + n[0] * 0.035 * k, u, p[1] + n[2] * 0.035 * k]; s.flat(i, v(a, 0.05), v(b, 0.05), v(b, H), v(a, H), [n[0] * k, 0, n[2] * k], BRIGHT, { kind: Finish.ribs }, [[0, 0], [l, 0], [l, H], [0, H]]); } };
  sheet([wall, -half + 0.1], [wall, half - 0.1]); if (deep > 0.4) for (const f of [-half + 0.1, half - 0.1]) { sheet([wall, f], [wall - deep, f]); s.box(i, wall - deep, H / 2, f, 0.09, H, 0.09, NAVY); }
  s.box(i, wall - 0.42, 0.47, 0, 0.42, 0.06, L - 1.6, '#c9ccca', 0.4); for (let f = -half + 1.2; f < half - 0.8; f += 2) s.box(i, wall - 0.4, 0.22, f, 0.3, 0.44, 0.08, NAVY);
  for (let f = -half + 1.4; f < half; f += 3) s.box(i, i.r - 0.2, H - 0.03, f, 0.14, 0.05, 1.2, LIGHT);
}

/** How far the longer arm of a lamp reaches: 2.35 m, or less where the platform is so narrow that its head would hang over the track. */
export const reach = (p: Platform, i: { q: number; r: number }): number => {
  let near = p.runs[0][0]; for (const run of p.runs) for (const s of run) if (Math.abs(s.q - i.q) < Math.abs(near.q - i.q)) near = s;
  return Math.max(0.8, Math.min(2.35, i.r - near.e - 0.4));
};

/** A lamp of one of these stations, if they have some of their own; says whether it drew one. */
export function mast(at: Site): boolean {
  const { i, s, p } = at, name = p.site.name, r = i.r;
  if (ARMS.has(name)) {
    // One arm that rises and one that sinks a little, both out over the platform, with heads like flat lenses; lower under a floor over the platform.
    const lid = ceiling(i.x + i.nx * r, i.z + i.nz * r, i.y + 1.5) ?? Infinity, top = Math.min(4.55, lid - i.y - 0.95), far = reach(p, i); s.post(i, r, 0, top + 0.1, 0.075, STEEL);
    for (const [out, up] of [[far * 0.75, 0.72], [far, -0.1]]) {
      const x = r - out, u = top + up; s.beam(i, [r + 0.05, top + (up > 0 ? 0.05 : -0.05)], [x + 0.3, u], 0, 0.06, [0.13, 0.06], STEEL);
      s.box(i, x, u + 0.03, 0, 0.62, 0.05, 0.36, STEEL, 1); s.box(i, x, u + 0.07, 0, 0.4, 0.05, 0.22, STEEL, 1); s.box(i, x, u - 0.015, 0, 0.5, 0.04, 0.27, LIGHT);
    }
    return true;
  }
  if (!BENT.has(name)) return false;
  const top = 4.7, css = '#a5abab'; s.post(i, r, 0, top - 0.75, 0.06, css);
  for (const k of [-1, 1]) {
    let a: [number, number] = [r, top - 0.75];
    for (const [x, u] of [[0.1, -0.4], [0.34, -0.12], [0.75, 0]]) { const b: [number, number] = [r + x * k, top + u]; s.beam(i, a, b, 0, 0.055, [0.055, 0.055], css); a = b; }
    s.box(i, r + 1 * k, top + 0.02, 0, 0.58, 0.1, 0.24, '#d3d6d4', 1); s.box(i, r + 1.02 * k, top - 0.04, 0, 0.46, 0.03, 0.18, LIGHT);
  }
  return true;
}
