import { grow } from '../../jernbanetorget/kit';
import type { Face } from '../../landmarks/builder';
import { PLAIN } from '../karljohan/kit';
import { P, front, looks, mass, pole, ribs, sheet, shrub, sides, sign, type Build, type Side } from './kit';

const G = 4.1, SHOP = G + 4.5, DECK = G + 8.4, PALE = '#c9bfb0', BRICK = '#b5968c', BRONZE = '#a5814d', ROOF = '#75706a', LAWN = '#6b7f48';

/** Clarion Hotel The Hub (1951, rebuilt 2019): the old high-rise of red brick behind a pale grid, two floors of glass round the whole block with a garden on top, and the new parts in bronze towards Skippergata and Nygata. */
export const hub: Build = function* ({ b, y, outline }) {
  const whole = outline(1040907181);
  for (const s of sides(whole)) {
    const { f } = s;
    if (f.len > 3.2) front(b, y, s, SHOP, { front: '#b3a898', band: '#3a342d', show: ['cafe', 'dim', 'cafe', 'cafe'], id: Math.round(s.x) }); else b.panel('stone', f, 0, f.len, 2, SHOP, 0, '#b3a898', 1, PLAIN);
    if (f.len > 1.5) sheet(b, 'podium', f, 0, f.len, SHOP, DECK, 1, 1.9); else b.panel('stone', f, 0, f.len, SHOP, DECK, 0, '#4a4d50', 1, PLAIN);
  }
  b.belt(whole, SHOP - 0.1, SHOP + 0.3, 0.9, PALE); b.belt(whole, DECK - 0.2, DECK + 0.45, 0.35, PALE); b.cap(grow(whole, 0.3), DECK + 0.1, LAWN);
  for (const [x, z] of [[1228, 671.5], [1233, 673.5], [1238, 675.3], [1244, 674.5], [1249, 676], [1223.5, 676], [1271.5, 649.5], [1235, 645], [1240, 632], [1247, 615]] as const) shrub(b, x, z, DECK + 0.1, 2.4);
  yield;

  const old = P([1258.7, 672.9], [1264.4, 658.3], [1269.9, 656.9], [1278.2, 634.6], [1250, 623.6], [1232.6, 663.2]), n = 11, storey = 3.1, top = DECK + n * storey;
  const grid = (f: Face, x0: number, x1: number): void => { sheet(b, 'grid', f, x0, x1, DECK, top, n, 3.5); ribs(b, f, x0, x1, DECK, top + 0.2, 3.5, 0.32, 0.28, PALE); };
  /** At the two ends towards the square: bare brick with the name on it, then balconies, then windows. */
  const corner = (f: Face): void => {
    b.panel('brick', f, 0, 3.6, DECK, top, 0, BRICK); for (let k = 0; k <= n; k += 1) b.bar(f, 0, 3.6, DECK + k * storey - 0.14, DECK + k * storey + 0.14, 0, 0.1, PALE);
    b.bar(f, 1, 2.6, top - 28.5, top - 3.4, 0.1, 0.2, '#5e3a30'); sign(b, 'upright', f, 1.8, top - 28.3, 24.7, 0.32);
    b.panel('brick', f, 3.6, 6.8, DECK, top, -0.1, BRICK, 0.72);
    for (let k = 0; k < n; k++) { const t = DECK + k * storey; b.bar(f, 3.7, 6.7, t - 0.12, t + 0.12, -0.1, 1, PALE); b.bar(f, 3.7, 6.7, t + 0.95, t + 1.05, 0.9, 1, PALE); for (let i = 0; i < 6; i++) b.bar(f, 3.8 + i * 0.55, 3.95 + i * 0.55, t + 0.1, t + 1, 0.92, 0.98, PALE); sheet(b, 'podium', f, 4.2, 6.2, t + 0.15, t + 2.5, 1, 1, 0.02); }
    grid(f, 6.8, f.len);
  };
  const south = (s: Side): boolean => looks(s, -0.35, 0.93, 0.96) && s.f.len > 20, east = (s: Side): boolean => looks(s, 0.93, 0.36, 0.96) && s.f.len < 20;
  mass(b, old, top, ROOF, (s) => { if (south(s) || east(s)) corner(s.f); else if (s.f.len < 7) { b.panel('brick', s.f, 0, s.f.len, DECK, top, 0, BRICK); } else grid(s.f, 0, s.f.len); }, PALE);
  b.belt(old, top - 0.2, top + 0.6, 0.3, PALE);
  const attic = grow(old, -2.2); mass(b, attic, top + 3.4, ROOF, (s) => sheet(b, 'podium', s.f, 0, s.f.len, top - 0.5, top + 3.4, 1, 1.9), PALE); b.belt(attic, top + 3.1, top + 3.6, 0.9, PALE); b.cap(grow(attic, 0.85), top + 3.55, LAWN);
  for (const x of [1242, 1247, 1252]) pole(b, x, 662.5 + (x - 1242) * 0.37, top + 3, top + 12);
  yield;

  // The corner house on Skippergata, and the bronze that rises out of it.
  const house = P([1205.2, 670.2], [1220.5, 676], [1226.5, 660], [1211.2, 654.2]), roof = DECK + 5 * 3.3;
  mass(b, house, roof, LAWN, (s) => { sheet(b, 'grid', s.f, 0, s.f.len, DECK, roof, 5, 3.8); ribs(b, s.f, 0, s.f.len, DECK, roof + 0.2, 3.8, 0.3, 0.24, PALE); }, PALE); b.belt(house, roof - 0.15, roof + 0.4, 0.25, PALE);
  const bronze = (p: ReturnType<typeof P>, y0: number, floors: number, h = 3.3): void => {
    const t = y0 + floors * h; mass(b, p, t, ROOF, (s) => { sheet(b, 'fins', s.f, 0, s.f.len, y0, t, floors, 1.75); ribs(b, s.f, 0, s.f.len, y0, t, 1.75, 0.12, 0.32, BRONZE, 2); }, BRONZE);
    for (let k = 0; k <= floors; k += 1) b.belt(p, y0 + k * h - 0.1, y0 + k * h + 0.1, k === floors ? 0.36 : 0.2, BRONZE);
  };
  bronze(P([1206.9, 666.3], [1220.4, 671.5], [1231.4, 642.4], [1217.9, 637.2]), DECK, 13);
  bronze(P([1217.7, 637.6], [1229.7, 605.8], [1243, 610.8], [1231, 642.6]), DECK, 9);
  yield;
  const dark = P([1277.6, 634], [1275.4, 630.3], [1264, 637], [1266, 641]); mass(b, dark, DECK + 28, ROOF, (s) => b.panel('stone', s.f, 0, s.f.len, DECK, DECK + 28, 0, '#3d342b', 1, PLAIN));
  const wing = P([1276.2, 631.6], [1256, 597.6], [1244.7, 604.3], [1264.9, 638.3]); bronze(wing, DECK, 8, 3.3);
  const way = sides(whole).find((s) => looks(s, 0.86, -0.51, 0.97) && s.f.len > 10)!.f; sign(b, 'hub', way, way.len / 2, SHOP + 0.35, 0.6, 1);
};
