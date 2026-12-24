import { rgb, type Mesher, type Vec } from '../../mesh';
import { bar, block, dice, flat, on, panes, type Set, type Side } from '../gronland/kit';
import { arch, row } from '../sthanshaugen/buildings';
import { at, drum, four, out, roof, side, spire, spot, type Frame, type Ground } from '../sthanshaugen/kit';
import { lathe } from '../youngstorget/kit';
import { CHAPEL, HALL, KIOSKS, NEW, OLD, PLANS, TOWER, U } from './plan';
import type { Spot } from '../gronland/kit';

const GRANITE = rgb('#b4b1aa'), GRANITE2 = rgb('#a29f99'), PALE = rgb('#cbc7bd'), SLATE = rgb('#62666c'), DOOR = rgb('#6b3b23'), RED = rgb('#7c2f26'), IRON = rgb('#2c2f32'), PLASTER = rgb('#bdb49e'), PLASTER2 = rgb('#b3aa95'), IVY = rgb('#4f7638'), IVY2 = rgb('#7a5a3a');
const axes = (o: Spot): Frame => ({ o, ux: U[0], uz: U[1] });
/** The ground under a house: the lowest spot by its walls, and the height its floor is built on. */
const base = (o: Spot, g: Ground): { foot: number; y: number } => { const h = PLANS.find((p) => p.at === o)!.p.map(([u, v]) => g(...spot(axes(o), u, v))); return { foot: Math.min(...h) - 0.5, y: h.reduce((a, b) => a + b, 0) / h.length }; };
/** The gable over the box between s0 and s1 at d, facing +v or -v: the wall under a roof whose ridge runs along v, with its verge raised over the slates. */
function gable(to: Set, f: Frame, s0: number, s1: number, d: number, y: number, rise: number, c: readonly [number, number, number], way: 1 | -1, thick = 0.5): void {
  const m = (s0 + s1) / 2, P = (s: number, e: number, h: number): Vec => at(f, s, e, h), b = d - way * thick;
  out(to.wall, P(s0, d, y), P(s1, d, y), P(m, d, y + rise), P(m, d, y + rise), P(m, b, y), c); out(to.wall, P(s0, b, y), P(s1, b, y), P(m, b, y + rise), P(m, b, y + rise), P(m, d, y), c);
  for (const s of [s0, s1]) { out(to.wall, P(s, d, y), P(s, b, y), P(m, b, y + rise), P(m, d, y + rise), P(m, d, y - 9), PALE);
    const w = Math.sign(m - s) * 0.32, o = d + way * 0.05; out(to.wall, P(s, o, y), P(s + w * 1.6, o, y), P(m, o, y + rise - 0.5), P(m, o, y + rise), P(m, b, y), PALE); } // the coping, seen from the front
}
/** A round window of `n` panes in the side s, its middle t metres along it. */
const rose = (to: Set, s: Side, t: number, y: number, r: number, o = 0.05, n = 10): void => { for (let k = 0; k < n; k++) { const a = (Math.PI * 2 * k) / n, b = (Math.PI * 2 * (k + 1)) / n; to.wall.quad(on(s, t, y, o - 0.02), on(s, t + Math.cos(a) * r * 1.2, y + Math.sin(a) * r * 1.2, o - 0.02), on(s, t + Math.cos(b) * r * 1.2, y + Math.sin(b) * r * 1.2, o - 0.02), on(s, t, y, o - 0.02), PALE); to.glass.quad(on(s, t, y, o), on(s, t + Math.cos(a) * r, y + Math.sin(a) * r, o), on(s, t + Math.cos(b) * r, y + Math.sin(b) * r, o), on(s, t, y, o), rgb('#56697a')); } };

/**
 * The chapel in the middle (1902, Alfred Christian Dahl): granite under steep slate, its front to the forecourt with a great round-headed window, a porch
 * with a wooden door, two slender turrets with pointed tops, and low wings to both sides. Its plan is the map's and its heights the laser's.
 */
function* chapel(to: Set, g: Ground): Generator<void> {
  const f = axes(CHAPEL), { foot, y } = base(CHAPEL, g), eaves = y + 9.2, wing = y + 4.5;
  for (const [s0, s1, d0, d1] of [[-20.1, -5.3, -7.5, 3.1], [6.4, 15.4, -7.2, 3.3]] as const) {
    for (const s of four(f, s0, s1, d0, d1)) {
      flat(to.wall, s, 0, s.long, foot, y + 0.7, GRANITE2); flat(to.wall, s, 0, s.long, y + 0.7, wing, GRANITE); flat(to.wall, s, 0, s.long, wing - 0.3, wing, PALE, 0.08);
      for (const t of row(s, 0.7, 1.7, 1.2)) { flat(to.wall, s, t - 0.5, t + 0.5, y + 1.4, y + 3.5, PALE, 0.02); arch(to, s, t, 0.7, y + 1.55, y + 3.35, true, 0.04); }
    }
    roof(to.wall, f, s0, s1, d0, d1, wing, 3.6, SLATE, { gable: GRANITE, eave: 0.25 }); yield;
  }
  // The nave.
  for (const s of four(f, -5.3, 6.4, -10.4, 9.6)) {
    flat(to.wall, s, 0, s.long, foot, y + 0.9, GRANITE2); flat(to.wall, s, 0, s.long, y + 0.9, eaves, GRANITE); if (s.i % 2) continue;
  }
  for (const s of [side(f, [-5.3, -10.4], [-5.3, 9.6], 0, 0), side(f, [6.4, -10.4], [6.4, 9.6], 0, 0)]) for (const t of [2, 6, 10, 14, 17.6]) { flat(to.wall, s, t - 0.75, t + 0.75, wing + 0.6 + 2.2, eaves - 0.4, PALE, 0.02); arch(to, s, t, 1, wing + 3, eaves - 0.6, true, 0.04); }
  roof(to.wall, f, -5.3, 6.4, -10, 9.2, eaves, 6.1, SLATE, { gable: GRANITE, across: true, eave: 0.2 });
  gable(to, f, -5.7, 6.8, 9.75, eaves - 0.2, 6.75, GRANITE, 1); gable(to, f, -5.7, 6.8, -10.55, eaves - 0.2, 6.75, GRANITE, -1); yield;
  const front = side(f, [-5.3, 9.75], [6.4, 9.75], 0.5, 0), c = front.long / 2;
  // Its window: three lights under one round head, in a frame of paler stone.
  for (const [w, lift, m] of [[5.3, 0.25, to.wall], [4.6, 0, to.wall]] as const) { const r = w / 2, top = y + 9.2; for (let k = 0; k < 10; k++) { const a = (Math.PI * k) / 10, b = (Math.PI * (k + 1)) / 10; m.quad(on(front, c, top, 0.04 + (5.3 - w) * 0.03), on(front, c + r * Math.cos(a), top + r * Math.sin(a), 0.04 + (5.3 - w) * 0.03), on(front, c + r * Math.cos(b), top + r * Math.sin(b), 0.04 + (5.3 - w) * 0.03), on(front, c, top, 0.04 + (5.3 - w) * 0.03), w > 5 ? PALE : GRANITE2); } flat(m, front, c - r, c + r, y + 6.4 - lift, top, w > 5 ? PALE : GRANITE2, 0.04 + (5.3 - w) * 0.03); }
  for (const [t, w, h] of [[-1.45, 1.15, 10.2], [0, 1.35, 11], [1.45, 1.15, 10.2]]) arch(to, front, c + t, w, y + 6.6, y + h, true, 0.09);
  // The porch with its door, and a lamp on either side of it.
  for (const s of four(f, -2.4, 3.3, 9.6, 12)) flat(to.wall, s, 0, s.long, foot, y + 3.6, GRANITE);
  roof(to.wall, f, -2.4, 3.3, 9.6, 11.8, y + 3.6, 2.9, SLATE, { gable: GRANITE, across: true, eave: 0.15 }); gable(to, f, -2.7, 3.6, 12.1, y + 3.5, 3.3, GRANITE, 1, 0.4);
  const porch = side(f, [-2.4, 12.1], [3.3, 12.1], 0.5, 0), d = porch.long / 2, door = (w: number, h: number, c0: typeof DOOR, o: number): void => { const r = w / 2; flat(to.wall, porch, d - r, d + r, y, y + h - r, c0, o); for (let k = 0; k < 8; k++) { const a = (Math.PI * k) / 8, b = (Math.PI * (k + 1)) / 8; to.wall.quad(on(porch, d, y + h - r, o), on(porch, d + r * Math.cos(a), y + h - r + r * Math.sin(a), o), on(porch, d + r * Math.cos(b), y + h - r + r * Math.sin(b), o), on(porch, d, y + h - r, o), c0); } };
  door(3.5, 3.9, PALE, 0.03); door(2.7, 3.45, DOOR, 0.06); flat(to.wall, porch, d - 0.03, d + 0.03, y, y + 3.4, IRON, 0.08); for (const h of [0.6, 1.9]) flat(to.wall, porch, d - 1.3, d + 1.3, y + h, y + h + 0.08, IRON, 0.075); yield;
  // The turrets at the corners of the front, and the low rooms behind them.
  for (const s of [-5.3, 6.4]) { const [x, z] = spot(f, s, 9.5); drum(to.wall, x, z, 0.95, foot, y + 11.4, GRANITE); drum(to.wall, x, z, 1.12, y + 10.9, y + 11.4, PALE); for (let k = 0; k < 8; k += 1) { const a = (k / 8) * Math.PI * 2; to.wall.box(x + Math.cos(a) * 0.86, y + 11.4, z + Math.sin(a) * 0.86, -Math.sin(a), Math.cos(a), 0.18, 1.2, 0.2, PALE); } drum(to.wall, x, z, 0.62, y + 11.4, y + 12.6, IRON); spire(to.wall, x, z, 1.1, y + 12.6, y + 15.4, GRANITE2); }
  for (const [s0, s1, d0, d1] of [[-8.9, -5.3, 3.1, 5.8], [6.4, 10.1, 3.3, 6]] as const) { for (const s of four(f, s0, s1, d0, d1)) { flat(to.wall, s, 0, s.long, foot, y + 3.4, GRANITE); if (s.long > 3) arch(to, s, s.long / 2, 0.7, y + 1.3, y + 2.7, true, 0.04); } roof(to.wall, f, s0, s1, d0, d1, y + 3.4, 1.4, SLATE, { eave: 0.15 }); }
  for (const s of four(f, -2.4, 3.6, -13.2, -10.4)) { flat(to.wall, s, 0, s.long, foot, y + 6.5, GRANITE); if (s.long > 5) for (const t of row(s, 0.9, 0.9)) arch(to, s, t, 0.9, y + 2.4, y + 5.4, true, 0.04); } roof(to.wall, f, -2.4, 3.6, -13.2, -10.4, y + 6.5, 2, SLATE, { eave: 0.2 }); yield;
  // The bell tower east of it: four posts of granite, open under a pointed roof, with the bell between them.
  const t = axes(TOWER), b = base(TOWER, g);
  block(to.wall, t.o, t.ux, t.uz, -2.1, 2.1, -2.1, 2.1, b.foot, b.y + 2.6, GRANITE2);
  for (const u of [-1.7, 1.7]) for (const v of [-1.7, 1.7]) block(to.wall, t.o, t.ux, t.uz, u - 0.35, u + 0.35, v - 0.35, v + 0.35, b.y + 2.6, b.y + 5.8, GRANITE);
  block(to.wall, t.o, t.ux, t.uz, -2.2, 2.2, -2.2, 2.2, b.y + 5.8, b.y + 6.2, PALE); roof(to.wall, t, -2.2, 2.2, -2.2, 2.2, b.y + 6.2, 3.4, SLATE, { eave: 0.35 });
  lathe(to.wall, ...t.o, [[0.55, b.y + 3.9], [0.4, b.y + 4.5], [0.3, b.y + 5], [0, b.y + 5.1]], rgb('#4e4a34'), 8);
}

/**
 * The crematorium by the railway, now used for ceremonies only: the round chapel (1909, Oscar Hoff) under a pointed roof with its two stair turrets, the
 * chimney behind it, the tall chapel from the 1930s with ivy on the gable that is seen from the platform at Borgen, and the hall beside them.
 */
function* crematorium(to: Set, ivy: Mesher, g: Ground): Generator<void> {
  const f = axes(OLD), { foot, y } = base(OLD, g), [cx, cz] = spot(f, 0.6, 0), N = 20;
  drum(to.wall, cx, cz, 7, foot, y + 0.8, GRANITE2, N, 0); drum(to.wall, cx, cz, 6.9, y + 0.8, y + 8.6, PLASTER, N, 0); drum(to.wall, cx, cz, 7.15, y + 8.2, y + 8.7, PALE, N, 0); spire(to.wall, cx, cz, 7.6, y + 8.6, y + 14, SLATE, N, 0);
  for (let k = 0; k < N; k += 2) { const a = ((k + 0.5) / N) * Math.PI * 2, r = 6.9 * Math.cos(Math.PI / N) + 0.05, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, tx = -Math.sin(a), tz = Math.cos(a); for (const w of [0.32]) out(to.glass, [x - tx * w, y + 5.6, z - tz * w], [x + tx * w, y + 5.6, z + tz * w], [x + tx * w, y + 7.7, z + tz * w], [x - tx * w, y + 7.7, z - tz * w], [cx, y + 6, cz], rgb(k % 4 ? '#465a6b' : '#5e7283')); }
  yield;
  // The porch, the turrets for the stairs with their small wings, and the way over to the new chapel.
  for (const s of four(f, -8.6, -5.4, -3.6, 2.2)) { flat(to.wall, s, 0, s.long, foot, y + 4, PLASTER2); if (s.long > 5) { flat(to.wall, s, s.long / 2 - 1.2, s.long / 2 + 1.2, y, y + 2.9, PALE, 0.02); flat(to.wall, s, s.long / 2 - 1, s.long / 2 + 1, y, y + 2.7, RED, 0.04); } } roof(to.wall, f, -8.6, -5, -3.6, 2.2, y + 4, 1.9, SLATE, { gable: PLASTER, eave: 0.25 });
  for (const v of [-9.6, 8.6]) {
    const [x, z] = spot(f, 0, v), s0 = v < 0 ? -9.6 : 5.5, s1 = v < 0 ? -5.5 : 8.6;
    drum(to.wall, x, z, 2.1, foot, y + 7.4, PLASTER, 12, 0); spire(to.wall, x, z, 2.45, y + 7.4, y + 10.6, SLATE, 12, 0);
    for (const s of four(f, -2.2, 2.2, s0, s1)) { flat(to.wall, s, 0, s.long, foot, y + 6, PLASTER2); if (s.long > 4.2) flat(to.glass, s, s.long / 2 - 0.3, s.long / 2 + 0.3, y + 2.4, y + 4.4, rgb('#465a6b'), 0.03); } roof(to.wall, f, -2.2, 2.2, s0, s1, y + 6, 2.2, SLATE, { across: true, gable: PLASTER, eave: 0.2 });
  }
  for (const s of four(f, 6, 13.6, -4, 5.4)) { flat(to.wall, s, 0, s.long, foot, y + 7, PLASTER2); for (const t of row(s, 0.8, 1.6, 1)) flat(to.glass, s, t - 0.4, t + 0.4, y + 2, y + 4.2, rgb('#3f5262'), 0.03); } roof(to.wall, f, 6, 13.6, -4, 5.4, y + 7, 1.8, SLATE, { eave: 0.2 });
  const [hx, hz] = spot(f, 8, 2.4); lathe(to.wall, hx, hz, [[1.25, y + 6], [0.95, y + 15.6], [1.12, y + 15.7], [1.12, y + 16.3], [0.7, y + 16.3]], rgb('#b9b2a2'), 8); yield;

  // The new chapel: a tall box of dark brick and granite under a flat-pitched roof, tall windows on its long sides, and an aisle.
  const n = axes(NEW), b = base(NEW, g), top = b.y + 14.2;
  for (const s of four(n, -11.4, 15.2, -9, 12.4)) {
    flat(to.wall, s, 0, s.long, b.foot, b.y + 1, GRANITE2); flat(to.wall, s, 0, s.long, b.y + 1, top + (s.i % 2 ? 0.3 : 0), PLASTER2); if (s.i % 2 === 0) flat(to.wall, s, 0, s.long, top - 0.4, top, PALE, 0.1);
    if (s.i % 2 === 0) for (const t of row(s, 1.3, 2.2, 2)) flat(to.glass, s, t - 0.65, t + 0.65, b.y + (s.i ? 5 : 8.4), b.y + 12.6, rgb(Math.round(t) % 3 ? '#3f5262' : '#56697a'), 0.03);
  }
  roof(to.wall, n, -11.4, 15.2, -9, 12.4, top, 4, SLATE, { gable: PLASTER2, eave: 0.3 });
  for (const s of four(n, -11.4, 11.7, -13, -9)) { flat(to.wall, s, 0, s.long, b.foot, b.y + 6.4, PLASTER); if (s.i === 0) for (const t of row(s, 0.9, 2.6, 1.5)) flat(to.glass, s, t - 0.45, t + 0.45, b.y + 2.2, b.y + 4.6, rgb('#465a6b'), 0.03); } roof(to.wall, n, -11.4, 11.7, -13, -8.8, b.y + 6.4, 1.2, SLATE, { eave: 0.2 }); yield;
  // The gable to the railway: its round window, a small one high up, and ivy that leaves both free.
  const end = side(n, [15.25, -9], [15.25, 12.4], 0, 1.7), mid = end.long / 2; rose(to, end, mid, b.y + 9.2, 1.7, 0.12); flat(to.glass, end, mid - 0.45, mid + 0.45, top + 1, top + 2.2, rgb('#465a6b'), 0.35);
  const L = 30, H = 24;
  for (let i = 0; i < L; i++) for (let j = 0; j < H; j++) {
    const t = ((i + 0.5) / L) * end.long, h = b.y + 0.2 + j * 0.74, under = top + 3.7 * (1 - Math.abs(t - mid) / mid) - 0.5, r = dice(i, j * 5 + 2);
    if (h + 0.74 > under || Math.hypot(t - mid, h + 0.37 - b.y - 9.2) < 2.4 || (Math.abs(t - mid) < 1.1 && h > top - 0.2) || dice(Math.floor(i / 2), Math.floor(j / 3)) > 1.5 - j / H - Math.abs(t - mid) / mid * 0.3) continue;
    const w = end.long / L / 2 + 0.06, o = 0.32 + r * 0.14; flat(ivy, end, t - w, t + w, h, h + 0.8, r > 0.4 ? IVY : r > 0.14 ? rgb('#5b8240') : IVY2, o);
  }
  yield;
  // The hall with its round end.
  const h = axes(HALL), q = base(HALL, g), low = q.y + 5.6;
  for (const s of four(h, -4, 21.1, -4.8, 5.4)) { if (s.i === 3) continue; flat(to.wall, s, 0, s.long, q.foot, low, PLASTER); flat(to.wall, s, 0, s.long, low - 0.3, low, PALE, 0.08); for (const t of row(s, 0.9, 2, 1.4)) panes(to, s, t - 0.45, t + 0.45, q.y + 1.6, q.y + 4, 0.45, 0.03); }
  const [ax, az] = spot(h, -4, 0.3), turn = Math.atan2(h.uz, h.ux) + Math.PI / 2; drum(to.wall, ax, az, 5.1, q.foot, low, PLASTER, 16, turn, 0, 8); spire(to.wall, ax, az, 5.5, low, q.y + 8.4, SLATE, 16, turn, 0, 8);
  roof(to.wall, h, -4, 21.1, -4.8, 5.4, low, 2.8, SLATE, { gable: PLASTER, eave: 0.35 });
  for (const k of KIOSKS) { const e = axes(k), w = base(k, g); for (const s of four(e, -4.4, 4.4, -3.2, 3.2)) { flat(to.wall, s, 0, s.long, w.foot, w.y + 3.4, PLASTER2); if (s.i === 2) { bar(to.wall, s, s.long / 2 - 0.7, s.long / 2 + 0.7, w.y, w.y + 2.3, 0.05, RED); } else panes(to, s, s.long / 2 - 0.8, s.long / 2 + 0.8, w.y + 1.1, w.y + 2.3, 0.8, 0.03); } roof(to.wall, e, -4.4, 4.4, -3.2, 3.2, w.y + 3.4, 2.8, SLATE, { eave: 0.5 }); }
}
/** The houses of the cemetery, and in `ivy` what grows on one of them. */
export function* chapels(to: Set, ivy: Mesher, g: Ground): Generator<void> { yield* chapel(to, g); yield; yield* crematorium(to, ivy, g); }
