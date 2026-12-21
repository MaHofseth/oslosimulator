import { rgb, type Vec } from '../../mesh';
import { bar, block, flat, lid, on, panes, sides, type Set, type Spot } from './kit';
import { CHURCH } from './plan';

type Ground = (x: number, z: number) => number;
/** Lowest and mean ground under an outline: walls go down to the one, and storeys are counted from the other, as for the map's houses. */
export const footing = (p: readonly Spot[], g: Ground): { foot: number; base: number } => { const h = p.map(([x, z]) => g(x, z)); return { foot: Math.min(...h) - 1, base: h.reduce((a, b) => a + b, 0) / h.length }; };

const CONCRETE = rgb('#c9c7c0'), CONCRETE2 = rgb('#bdbab2'), FIN = rgb('#d6d4cd'), PLINTH = rgb('#8d8b86'), FLAT = rgb('#6f6f6c');
/** Politihuset (1978): a long bent slab of pale concrete, with a band of windows on every floor behind close fins, and a glass ground floor. From photographs on Wikimedia Commons. */
export function* politihuset(to: Set, p: readonly Spot[], h: number, g: Ground): Generator<void> {
  const { foot, base } = footing(p, g), top = base + h, first = base + 4.4, high = 3.25, floors = Math.floor((top - 1 - first) / high), eaves = first + floors * high;
  for (const s of sides(p)) {
    flat(to.wall, s, 0, s.long, foot, base + 0.3, PLINTH);
    if (s.long < 3) { flat(to.wall, s, 0, s.long, base + 0.3, top + 0.4, CONCRETE); continue; }
    panes(to, s, 0.3, s.long - 0.3, base + 0.3, first - 0.5, 3); flat(to.wall, s, 0, s.long, first - 0.5, first, CONCRETE2);
    for (const t of [0, s.long - 0.3]) flat(to.wall, s, t, t + 0.3, base + 0.3, first - 0.5, CONCRETE);
    for (let f = 0; f < floors; f++) { const y = first + f * high; flat(to.wall, s, 0, s.long, y, y + 1.4, f % 2 ? CONCRETE : CONCRETE2); panes(to, s, 0, s.long, y + 1.4, y + high, 1.2); }
    flat(to.wall, s, 0, s.long, eaves, top + 0.4, CONCRETE);
    const n = Math.max(1, Math.round(s.long / 2.4)); for (let k = 0; k <= n; k++) { const t = Math.min(s.long - 0.2, Math.max(0, (s.long * k) / n - 0.1)); bar(to.wall, s, t, t + 0.2, first, eaves, 0.35, FIN); }
    yield;
  }
  lid(to.wall, p, top + 0.4, FLAT);
}

const BRICK = rgb('#8b4636'), BRICK2 = rgb('#7c3e30'), SANDSTONE = rgb('#c4b393'), SLATE = rgb('#4b4d52'), COPPER = rgb('#5e8c78'), DARK = rgb('#2b2e33');
/** Grønland kirke (1869): red brick in round arches, a nave with a roof of slate, and a tower with a tall copper spire to the north. Heights of the tower and spire are guessed from photographs. */
export function* kirke(to: Set, p: readonly Spot[], g: Ground): Generator<void> {
  const { foot, base } = footing(p, g), eaves = base + 13, ridge = eaves + 8, { o, ux, uz, nave, tower } = CHURCH;
  const at = (s: number, d: number, y: number): Vec => [o[0] + ux * s - uz * d, y, o[1] + uz * s + ux * d], inTower = (x: number, z: number): boolean => { const s = (x - o[0]) * ux + (z - o[1]) * uz, d = -(x - o[0]) * uz + (z - o[1]) * ux; return s < tower[1] + 0.3 && d > tower[2] - 0.3 && d < tower[3] + 0.3; };
  for (const s of sides(p)) {
    flat(to.wall, s, 0, s.long, foot, eaves, s.i % 4 ? BRICK : BRICK2); flat(to.wall, s, 0, s.long, eaves - 0.5, eaves, SANDSTONE, 0.12);
    const [mx, , mz] = on(s, s.long / 2, 0); if (s.long < 3.5 || inTower(mx, mz)) continue;
    // One window with a round head in each bay between the buttresses.
    const w = Math.min(1.7, s.long * 0.32), t0 = s.long / 2 - w / 2, t1 = t0 + w, y0 = base + 3, y1 = eaves - 3.2;
    flat(to.wall, s, t0, t1, y0, y1, DARK, 0.03);
    for (let k = 0; k < 4; k++) { const a = (Math.PI * k) / 4, b = (Math.PI * (k + 1)) / 4, c = s.long / 2, r = w / 2; to.wall.quad(on(s, c, y1, 0.03), on(s, c + r * Math.cos(a), y1 + r * Math.sin(a), 0.03), on(s, c + r * Math.cos(b), y1 + r * Math.sin(b), 0.03), on(s, c, y1, 0.03), DARK); }
  }
  lid(to.wall, p, eaves, SLATE); yield;
  // The roof of the nave, with its gables.
  const [s0, s1, d0, d1] = nave, m = (d0 + d1) / 2;
  to.wall.quad(at(s1, d0, eaves), at(s0, d0, eaves), at(s0, m, ridge), at(s1, m, ridge), SLATE); to.wall.quad(at(s0, d1, eaves), at(s1, d1, eaves), at(s1, m, ridge), at(s0, m, ridge), SLATE);
  to.wall.quad(at(s1, d1, eaves), at(s1, d0, eaves), at(s1, m, ridge), at(s1, m, ridge), BRICK); to.wall.quad(at(s0, d0, eaves), at(s0, d1, eaves), at(s0, m, ridge), at(s0, m, ridge), BRICK);
  yield;
  // The tower: brick to the bells, openings for their sound, then the spire and four small ones at its corners.
  const [a0, a1, b0, b1] = [tower[0] - 0.15, tower[1] + 0.15, tower[2] - 0.15, tower[3] + 0.15], body = base + 36, tip = base + 58, cs = (a0 + a1) / 2, cd = (b0 + b1) / 2, half = (a1 - a0) / 2;
  block(to.wall, o, ux, uz, a0, a1, b0, b1, foot, body, BRICK, false);
  block(to.wall, o, ux, uz, a0 - 0.1, a1 + 0.1, b0 - 0.1, b1 + 0.1, body - 0.8, body, SANDSTONE, false);
  const corners = [[a0, b0], [a0, b1], [a1, b1], [a1, b0]] as const, inset = 0.9;
  for (let i = 0; i < 4; i++) {
    const [sa, da] = corners[i], [sb, db] = corners[(i + 1) % 4], k = (v: number, c: number): number => v + Math.sign(c - v) * inset;
    to.wall.quad(at(k(sa, cs), k(da, cd), body), at(k(sb, cs), k(db, cd), body), at(cs, cd, tip), at(cs, cd, tip), COPPER);
    // Two openings for the sound of the bells on each side, a hair outside the brick.
    for (const f of [0.3, 0.7]) { const p = (t: number, y: number): Vec => at(cs + (sa + (sb - sa) * t - cs) * 1.004, cd + (da + (db - da) * t - cd) * 1.004, y), w = 0.6 / (2 * half); to.wall.quad(p(f - w, body - 9), p(f + w, body - 9), p(f + w, body - 2.5), p(f - w, body - 2.5), DARK); }
  }
  lid(to.wall, corners.map(([s, d]): Spot => { const [x, , z] = at(s, d, 0); return [x, z]; }), body, COPPER);
  for (const [sa, da] of corners) { const s = sa + Math.sign(cs - sa) * 0.6, d = da + Math.sign(cd - da) * 0.6; for (let i = 0; i < 4; i++) { const r = 0.55, A = at(s + r * Math.cos((i * Math.PI) / 2), d + r * Math.sin((i * Math.PI) / 2), body), B = at(s + r * Math.cos(((i + 1) * Math.PI) / 2), d + r * Math.sin(((i + 1) * Math.PI) / 2), body); to.wall.quad(B, A, at(s, d, body + 5), at(s, d, body + 5), COPPER); } }
}

const YELLOW = rgb('#c4a675'), YELLOW2 = rgb('#b59767'), GRANITE = rgb('#8e8a83'), BARRED = rgb('#33353a');
/** Botsfengselet (1851), now Oslo fengsel: wings of yellow brick in a fan, with rows of small barred windows. */
export function* fengsel(to: Set, p: readonly Spot[], h: number, g: Ground): Generator<void> {
  const { foot, base } = footing(p, g), top = base + h, high = 3.3, floors = Math.max(1, Math.floor((h - 1.5) / high));
  for (const s of sides(p)) {
    flat(to.wall, s, 0, s.long, foot, base + 1, GRANITE); flat(to.wall, s, 0, s.long, base + 1, top, s.i % 3 ? YELLOW : YELLOW2); flat(to.wall, s, 0, s.long, top - 0.6, top, GRANITE, 0.1);
    if (s.long < 3) continue;
    const n = Math.floor(s.long / 3.4); for (let f = 0; f < floors; f++) for (let k = 0; k < n; k++) { const t = ((k + 0.5) * s.long) / n, y = base + 1.6 + f * high; flat(to.wall, s, t - 0.45, t + 0.45, y, y + 1.5, BARRED, 0.03); }
  }
  yield; lid(to.wall, p, top, SLATE);
}
