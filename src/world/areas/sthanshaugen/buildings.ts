import { rgb, type RGB } from '../../mesh';
import { footing } from '../gronland/buildings';
import { bar, block, flat, lid, on, panes, sides, type Set, type Side, type Spot } from '../gronland/kit';
import { lathe } from '../youngstorget/kit';
import { at, drum, four, frame, local, out, roof, spire, spot, type Frame, type Ground } from './kit';

const DARK = rgb('#2b2e33'), SLATE = rgb('#47494e'), COPPER = rgb('#5e8c78'), GRANITE = rgb('#8a8780');

/** A window with a round head: a pane up to where the arch begins, and a fan of four over it, `out` metres off the wall. */
export function arch(to: Set, s: Side, t: number, w: number, y0: number, y1: number, glass = true, o = 0.03): void {
  const r = w / 2, top = y1 - r, m = glass ? to.glass : to.wall, c: RGB = glass ? rgb('#3f5262') : DARK;
  if (glass) panes(to, s, t - r, t + r, y0, top, w, o); else flat(m, s, t - r, t + r, y0, top, c, o);
  for (let k = 0; k < 4; k++) { const a = (Math.PI * k) / 4, b = (Math.PI * (k + 1)) / 4; m.quad(on(s, t, top, o), on(s, t + r * Math.cos(a), top + r * Math.sin(a), o), on(s, t + r * Math.cos(b), top + r * Math.sin(b), o), on(s, t, top, o), c); }
}
/** Windows in a row along a side, `w` wide, at least `gap` apart, kept `margin` from its ends. */
export function row(s: Side, w: number, gap: number, margin = 1): number[] {
  const n = Math.floor((s.long - 2 * margin + gap) / (w + gap)); if (n < 1) return [];
  return Array.from({ length: n }, (_, k) => s.long / 2 + (k - (n - 1) / 2) * (w + gap));
}
/** Where the middle of a side lies in a house's frame. */
const middle = (f: Frame, s: Side): [number, number] => local(f, [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2]);

const OCHRE = rgb('#d6bd8a'), OCHRE2 = rgb('#cbb17d'), TRIM = rgb('#ece5d6'), HELM = rgb('#3e4246');
/**
 * Tårnhuset (1875), the keeper's house of the reservoir on the top of the hill: two storeys of pale plaster under a hipped roof, and a
 * tower of four storeys at its north-east end with a balcony round its cornice, 14 m up, an eight-sided helm, and a mast on which the
 * keeper hung shapes for the weather of the day. Its colours are a guess from photographs.
 */
export function* tarnhuset(to: Set, p: readonly Spot[], g: Ground): Generator<void> {
  const { foot, base } = footing(p, g), f = frame(p), eaves = base + 8, T = [1, 6.4, 2.6, 8] as const, tower = base + 14;
  for (const s of sides(p)) {
    flat(to.wall, s, 0, s.long, foot, base + 0.6, GRANITE); flat(to.wall, s, 0, s.long, base + 0.6, eaves, s.i % 2 ? OCHRE : OCHRE2);
    flat(to.wall, s, 0, s.long, base + 4.1, base + 4.35, TRIM, 0.06); flat(to.wall, s, 0, s.long, eaves - 0.45, eaves, TRIM, 0.12);
    const [ms] = middle(f, s); if (s.long < 2.4 || ms < T[1] - 0.5) continue; // where the tower stands in front
    for (const t of row(s, 1, 1.5, 0.8)) for (const y of [base + 1.4, base + 5.1]) { flat(to.wall, s, t - 0.62, t + 0.62, y - 0.15, y + 2.15, TRIM, 0.015); panes(to, s, t - 0.5, t + 0.5, y, y + 2, 0.5, 0.03); }
  }
  lid(to.wall, p, eaves, SLATE); yield;
  roof(to.wall, f, T[1] - 0.5, f.long, 0, f.wide, eaves, 3.2, SLATE, { eave: 0.5 });
  // The tower, its windows on each face, the balcony and the helm.
  block(to.wall, f.o, f.ux, f.uz, T[0], T[1], T[2], T[3], foot, tower, OCHRE, false);
  for (const s of four(f, T[0], T[1], T[2], T[3])) {
    flat(to.wall, s, 0, s.long, eaves - 0.45, eaves, TRIM, 0.08); flat(to.wall, s, 0, s.long, tower - 0.5, tower, TRIM, 0.12);
    for (const y of [base + 1.4, base + 5.1, base + 8.9, base + 11.6]) { flat(to.wall, s, s.long / 2 - 0.55, s.long / 2 + 0.55, y - 0.12, y + 1.75, TRIM, 0.015); arch(to, s, s.long / 2, 0.86, y, y + 1.65, true, 0.03); }
    for (const t of [0, s.long - 0.35]) bar(to.wall, s, t, t + 0.35, base + 0.6, tower, 0.06, TRIM); // the corners
  }
  yield;
  const e = 0.7, [s0, s1, d0, d1] = [T[0] - e, T[1] + e, T[2] - e, T[3] + e];
  block(to.wall, f.o, f.ux, f.uz, s0, s1, d0, d1, tower, tower + 0.22, TRIM);
  for (const s of four(f, s0, s1, d0, d1)) { flat(to.wall, s, 0, s.long, tower + 1.05, tower + 1.12, HELM, 0); for (let t = 0; t <= s.long + 0.01; t += s.long / 6) { const [x, , z] = on(s, t, 0); to.wall.post(x, tower + 0.22, z, 0.03, 0.9, HELM, 4); } }
  const [cx, cz] = spot(f, (T[0] + T[1]) / 2, (T[2] + T[3]) / 2), r = (T[1] - T[0]) / 2 + 0.1, turn = Math.atan2(f.uz, f.ux) + Math.PI / 8;
  drum(to.wall, cx, cz, r * 0.82, tower + 0.22, tower + 1.4, OCHRE, 8, turn); spire(to.wall, cx, cz, r * 0.95, tower + 1.4, tower + 6.6, HELM, 8, turn);
  to.wall.post(cx, tower + 6.3, cz, 0.07, 4, HELM, 5); to.wall.box(cx, tower + 9.2, cz, f.ux, f.uz, 0.08, 0.08, 2.2, HELM);
  for (const [y, w] of [[tower + 8.2, 0.7], [tower + 9.6, 0.55]] as const) to.wall.box(cx + f.ux * 0.9, y, cz + f.uz * 0.9, f.ux, f.uz, 0.06, w, w, DARK); // a square and a triangle, more or less: the weather
}

const YELLOW = rgb('#d8c69a'), YELLOW2 = rgb('#cdb98b'), WHITE = rgb('#eee9dc');
/**
 * The synagogue in Bergstien (1920): a hall of pale plaster with tall windows with round heads, its gable to Bergstien with a round window
 * high in it, and a lower rounded end to the east. The shape is the map's; the rest is from photographs.
 */
export function* synagoge(to: Set, p: readonly Spot[], g: Ground): Generator<void> {
  const { foot, base } = footing(p, g), f = frame(p), H = [0, 22.6, 0, 10.4] as const, eaves = base + 10.5, low = base + 7.5;
  for (const s of sides(p)) {
    const [ms, md] = middle(f, s), high = ms > H[1] || md > H[3] + 0.1 ? low : eaves;
    flat(to.wall, s, 0, s.long, foot, base + 0.8, GRANITE); flat(to.wall, s, 0, s.long, base + 0.8, high, s.i % 2 ? YELLOW : YELLOW2); flat(to.wall, s, 0, s.long, high - 0.6, high, WHITE, 0.14);
    if (s.long < 2.5) continue;
    for (const t of row(s, 1.4, 1.6, 0.9)) { flat(to.wall, s, t - 0.85, t + 0.85, base + 1.6, high - 1.4, WHITE, 0.015); arch(to, s, t, 1.4, base + 1.8, high - 1.6); }
  }
  lid(to.wall, p, low, SLATE); yield;
  // The hall stands over the lower parts to the south and east; its wall over them has windows high up.
  const [, , south, end] = four(f, ...H);
  flat(to.wall, south, 0, south.long, low - 0.3, eaves, YELLOW); flat(to.wall, south, 0, south.long, eaves - 0.6, eaves, WHITE, 0.14);
  for (const t of row(south, 1.2, 2, 1)) arch(to, south, t, 1.2, low + 0.4, eaves - 0.9);
  roof(to.wall, f, H[0], H[1], H[2], H[3], eaves, 4, SLATE, { gable: YELLOW, eave: 0.2 });
  // The round window in the gable to Bergstien, and the cornice across its foot.
  const c = end.long / 2, y = eaves + 1.6;
  for (let k = 0; k < 12; k++) { const a = (Math.PI * 2 * k) / 12, b = (Math.PI * 2 * (k + 1)) / 12; to.glass.quad(on(end, c, y, 0.4), on(end, c + Math.cos(a) * 0.95, y + Math.sin(a) * 0.95, 0.4), on(end, c + Math.cos(b) * 0.95, y + Math.sin(b) * 0.95, 0.4), on(end, c, y, 0.4), rgb('#56697a')); }
  flat(to.wall, end, 0, end.long, eaves - 0.1, eaves + 0.25, WHITE, 0.4);
}

const BRICK = rgb('#8c4c3b'), BRICK2 = rgb('#7f4433'), SANDSTONE = rgb('#c9b89a');
/**
 * Markus kirke (1927), in the row of houses along Ullevålsveien: a church of brick with its tower flush in its front to the street and a
 * copper helm on it, a low eight-sided belfry towards Schwensens gate, and a lower wing to the south. Heights are guessed from photographs.
 */
export function* markus(to: Set, p: readonly Spot[], g: Ground): Generator<void> {
  const { foot, base } = footing(p, g), f = frame(p), main = (s: number, d: number): boolean => s > 6.8 && s < 33.5 && d > 5.8, eaves = base + 12, low = base + 7;
  for (const s of sides(p)) {
    const [ms, md] = middle(f, s), high = main(ms, md) ? eaves : low;
    flat(to.wall, s, 0, s.long, foot, base + 0.7, GRANITE); flat(to.wall, s, 0, s.long, base + 0.7, high, s.i % 3 ? BRICK : BRICK2); flat(to.wall, s, 0, s.long, high - 0.4, high, SANDSTONE, 0.1);
    if (s.long < 3) continue;
    for (const t of row(s, 1.5, 2.2, 1.2)) arch(to, s, t, 1.5, base + (high === eaves ? 3.5 : 1.8), high - 1.3);
  }
  lid(to.wall, p, low, SLATE); yield;
  roof(to.wall, f, 7, 33.3, 6, 22.8, eaves, 6.5, SLATE, { gable: BRICK, across: true, eave: 0.3 });
  // The tower to Ullevålsveien.
  const T = [17, 23, 16.6, 23.1] as const, top = base + 27;
  block(to.wall, f.o, f.ux, f.uz, T[0], T[1], T[2], T[3], foot, top, BRICK, false);
  for (const s of four(f, T[0], T[1], T[2], T[3])) {
    for (const y of [eaves + 2, top - 0.5]) flat(to.wall, s, 0, s.long, y - 0.4, y, SANDSTONE, 0.1);
    for (const t of [s.long / 2 - 0.8, s.long / 2 + 0.8]) arch(to, s, t, 1, top - 6, top - 1.5, false);
  }
  const door = four(f, T[0], T[1], T[2], T[3]).find((s) => { const [ms, md] = middle(f, s); return md > T[3] - 0.1 && ms > T[0]; });
  if (door) { flat(to.wall, door, door.long / 2 - 1.3, door.long / 2 + 1.3, base, base + 4, SANDSTONE, 0.04); arch(to, door, door.long / 2, 1.8, base + 0.05, base + 3.6, false, 0.06); }
  yield;
  const [cx, cz] = spot(f, (T[0] + T[1]) / 2, (T[2] + T[3]) / 2), turn = Math.atan2(f.uz, f.ux) + Math.PI / 4;
  block(to.wall, f.o, f.ux, f.uz, T[0] - 0.2, T[1] + 0.2, T[2] - 0.2, T[3] + 0.2, top - 0.1, top + 0.3, SANDSTONE);
  // The helm: a copper bell, a lantern, and a spike.
  lathe(to.wall, cx, cz, [[3.5, top + 0.3], [3.1, top + 1.6], [2.1, top + 3.2], [1, top + 4], [0.8, top + 4.2]], COPPER, 8, turn - Math.PI / 8);
  lathe(to.wall, cx, cz, [[0.75, top + 4.2], [0.75, top + 5.6], [1, top + 5.8], [0.4, top + 6.6], [0.12, top + 7], [0.05, top + 11]], COPPER, 8, turn - Math.PI / 8);
  // The low belfry by Schwensens gate.
  const [bx, bz] = spot(f, 34.2, 2.9), btop = base + 10;
  drum(to.wall, bx, bz, 3, foot, btop, BRICK2, 8, turn); drum(to.wall, bx, bz, 3.1, btop - 0.4, btop, SANDSTONE, 8, turn); spire(to.wall, bx, bz, 3.2, btop, btop + 7, COPPER, 8, turn);
  for (let k = 0; k < 8; k += 2) { const a = turn + Math.PI / 8 + (k / 8) * Math.PI * 2, x = bx + Math.cos(a) * 3.02, z = bz + Math.sin(a) * 3.02; to.wall.box(x, btop - 3.2, z, -Math.sin(a), Math.cos(a), 0.06, 1.8, 0.7, DARK); }
}

const LIME = rgb('#9c968a'), LIME2 = rgb('#8d887d'), LIME3 = rgb('#a7a194');
/**
 * Gamle Aker kirke (about 1080), the oldest building of Oslo still in use: a basilica of grey limestone, a high nave with low aisles
 * either side, a short choir and a round apse to the east, and the tower of 1861 over the crossing with a low pyramid roof. Heights
 * are guessed from photographs; the plan is the map's.
 */
export function* aker(to: Set, p: readonly Spot[], g: Ground): Generator<void> {
  const { foot, base } = footing(p, g), f = frame(p), choir = 33.4, aisle = base + 6, nave = [0, 27, 5, 14.1] as const, high = base + 11.5;
  for (const s of sides(p)) {
    const [ms] = middle(f, s), top = ms > choir ? base + 8 : aisle;
    flat(to.wall, s, 0, s.long, foot, top, s.i % 3 ? LIME : LIME2); flat(to.wall, s, 0, s.long, top - 0.35, top, LIME3, 0.08);
    if (s.long < 3) continue;
    for (const t of row(s, 0.9, 3.4, 1.5)) arch(to, s, t, 0.9, base + 2.2, base + 4.4, false);
  }
  lid(to.wall, p, aisle, SLATE); yield;
  // The nave over the aisles, with small windows high up, and its roof.
  block(to.wall, f.o, f.ux, f.uz, nave[0], nave[1], nave[2], nave[3], aisle - 1, high, LIME, false);
  for (const s of four(f, ...nave)) { const [, md] = middle(f, s); if (md > nave[2] + 0.5 && md < nave[3] - 0.5) continue; for (const t of row(s, 0.8, 3.2, 1.2)) arch(to, s, t, 0.8, high - 3.3, high - 1.3, false); }
  roof(to.wall, f, nave[0], nave[1], nave[2], nave[3], high, 5, SLATE, { gable: LIME, eave: 0.3 });
  // Lean-to roofs over the aisles, from their walls up to the nave.
  for (const [a, b] of [[0, nave[2]], [f.wide, nave[3]]] as const) out(to.wall, at(f, -0.3, a, aisle), at(f, nave[1], a, aisle), at(f, nave[1], b, aisle + 1.8), at(f, -0.3, b, aisle + 1.8), at(f, 10, (a + b) / 2, aisle - 3), SLATE);
  yield;
  // The choir and its apse.
  const c = [choir, 36.9, 4.7, 14.2] as const, ch = base + 8;
  roof(to.wall, f, c[0], c[1], c[2], c[3], ch, 3.5, SLATE, { gable: LIME, eave: 0.25 });
  const [ax, az] = spot(f, c[1], (c[2] + c[3]) / 2), r = (c[3] - c[2]) / 2, turn = Math.atan2(f.uz, f.ux) - Math.PI / 2;
  spire(to.wall, ax, az, r + 0.25, ch, ch + 3.2, SLATE, 12, turn, 0, 6);
  // The tower over the crossing: limestone to the bells, two openings on each side for their sound, and its roof.
  const T = [26.6, 34.4, 5.2, 14] as const, top = base + 21;
  block(to.wall, f.o, f.ux, f.uz, T[0], T[1], T[2], T[3], aisle - 1, top, LIME2, false);
  for (const s of four(f, ...T)) {
    flat(to.wall, s, 0, s.long, top - 0.5, top, LIME3, 0.1);
    for (const t of [s.long / 2 - 1.1, s.long / 2 + 1.1]) arch(to, s, t, 0.9, top - 5.2, top - 1.6, false);
    arch(to, s, s.long / 2, 0.7, high + 1.2, high + 3, false);
  }
  const [tx, tz] = spot(f, (T[0] + T[1]) / 2, (T[2] + T[3]) / 2), half = Math.hypot(T[1] - T[0], T[3] - T[2]) / 2 + 0.4, corner = Math.atan2(T[3] - T[2], T[1] - T[0]);
  spire(to.wall, tx, tz, half, top, top + 8.5, SLATE, 4, Math.atan2(f.uz, f.ux) + corner);
  to.wall.post(tx, top + 8.3, tz, 0.05, 2, DARK, 4);
}
/** How high each house stands over its ground, for its walls to bump into: all of it but spires. */
export const TALL = { tarnhuset: 14.5, synagoge: 11, markus: 27, aker: 21 } as const;
export type House = keyof typeof TALL;
export const draw = (h: House): ((to: Set, p: readonly Spot[], g: Ground) => Generator<void>) => ({ tarnhuset, synagoge, markus, aker })[h];
