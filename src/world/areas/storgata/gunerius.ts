import { PLAIN, type Works } from '../karljohan/kit';
import { GLASS } from '../karljohansgate/textures';
import { P, front, looks, mass, pole, sheet, sides, sign, type Build, type Side } from './kit';

const SLATE = '#74809a', DARK = '#2b3035', YELLOW = '#b79b2f', BLUE = '#2a3a8c', OLIVE = '#9b9b50', GREY = '#8b8d8b';

/** The block by Brugata: the office tower at Storgata 32 (1971) over the shops, and the low olive-green halls behind it to Stenersgata. Looks are those of 2024. */
export const gunerius: Build = function* ({ b, y, outline }) {
  const g = 5.7, shop = g + 4.3, first = g + 9.2, storey = 3.25;
  const tower = P([1409.8, 461.5], [1389.6, 473.9], [1389.2, 482.2], [1392, 483.3], [1391.6, 487.6], [1395.3, 494], [1420, 479.5], [1417.1, 467.5], [1417.2, 464.5]);
  const under = P([1411.6, 464.4], [1391.5, 476.8], [1391, 482.6], [1392.4, 483.6], [1392.2, 487.6], [1395.3, 494], [1420, 479.5], [1417, 467.5], [1416.6, 466]);
  const street = (s: Side): boolean => looks(s, -0.52, -0.85, 0.6) || looks(s, -1, 0, 0.7);
  for (const s of sides(under)) if (street(s) && s.f.len > 3) { front(b, y, s, shop, { front: DARK, band: YELLOW, show: ['fashion', 'jewels', 'fashion', 'bags'] }); b.bar(s.f, 0.1, s.f.len - 0.1, shop - 0.62, shop - 0.4, 0.1, 0.14, BLUE); } else b.panel('stone', s.f, 0, s.f.len, g - 2, shop, 0, DARK, 1, PLAIN);
  b.cap(tower, shop, '#4c5054', 0.9, 'stone'); // the ceiling over the pavement
  const face = sides(tower).find((s) => looks(s, -0.52, -0.85, 0.97))!.f;
  for (const x of [0.5, 7.2, 14.6, face.len - 0.5]) b.bar(face, x - 0.45, x + 0.45, g - 1.5, shop, -0.95, -0.05, '#3b4043');
  // The floor with the name: black along Storgata, with glass round the corner to Lybekkergata.
  const wrap = (s: Side, y0: number, floors: number): void => { sheet(b, 'ribbon', s.f, 0, s.f.len, y0, y0 + floors * storey, floors, 0.9); };
  for (const s of sides(tower)) b.panel('stone', s.f, 0, s.f.len, shop, first, 0, SLATE, 1, PLAIN);
  b.bar(face, 1.6, face.len - 3.8, shop + 0.5, first - 1.1, 0, 0.16, '#1f2427');
  sheet(b, 'podium', face, face.len - 3.4, face.len, shop + 1.1, first - 1, 1, 1.7, 0.05);
  for (const s of sides(tower)) if (looks(s, -1, 0, 0.9) && s.f.len > 7) sheet(b, 'podium', s.f, 0, s.f.len, shop + 1.1, first - 1, 1, 2, 0.05);
  sign(b, 'gunerius', face, (face.len - 2.2) / 2, shop + 0.75, 2.5, 0.24);
  yield;
  mass(b, tower, first + 7 * storey, GREY, (s) => wrap(s, first, 7));
  const top = P([1406.8, 463.4], [1389.7, 474], [1389.3, 482.1], [1392.1, 483.2], [1391.7, 487.5], [1395.4, 493.8], [1413, 483.5]), roof = first + 8 * storey;
  mass(b, top, roof + 0.7, GREY, (s) => { wrap(s, roof - storey, 1); b.panel('stone', s.f, 0, s.f.len, roof, roof + 0.7, 0, SLATE, 1, PLAIN); });
  for (let k = 0; k <= 7; k++) b.belt(tower, first + k * storey - (k ? 0.75 : 0.1), first + k * storey + (k < 7 ? 0.75 : 0.3), 0.14, SLATE);
  b.belt(top, roof - 0.55, roof + 0.72, 0.14, SLATE);
  const west = sides(top).find((s) => looks(s, -1, 0, 0.97) && s.f.len > 6)!.f;
  sign(b, 'gunerius', west, west.len / 2, roof + 1, 1.7, -0.2);
  for (const x of [0.4, west.len / 2, west.len - 0.4]) { const [u, , v] = b.at(west, x, 0, -0.35); b.post(u, v, roof + 0.2, roof + 2.4, 0.05, '#777c80', 4); }
  for (const [x, z] of [[1393, 474], [1399, 470.4], [1405, 466.8]] as const) pole(b, x, z, roof, roof + 8);
  yield;

  // Along Brugata: shops and two floors in the same bands (guessed from its neighbours).
  const wing = P([1419.9, 468.7], [1422.8, 467], [1453.7, 479.4], [1449.2, 490.8], [1445.5, 499.7], [1442.2, 498.1], [1436.1, 511.7], [1429.6, 517], [1426.5, 515.1], [1414.9, 521.5], [1404.1, 502.2], [1400.8, 503.9], [1395.3, 494], [1420, 479.5]), eaves = shop + 7;
  mass(b, wing, eaves, GREY, (s) => {
    const open = looks(s, 0.37, -0.93, 0.8) || looks(s, 0.93, 0.37, 0.8);
    if (open && s.f.len > 4) front(b, y, s, shop, { front: DARK, band: YELLOW, show: ['cafe', 'fashion', 'dim'] }); else b.panel('stone', s.f, 0, s.f.len, g - 2, shop, 0, SLATE, 1, PLAIN);
    sheet(b, 'ribbon', s.f, 0, s.f.len, shop, eaves, 2, 0.95);
  });
  for (const t of [shop, shop + 3.5, eaves]) b.belt(wing, t - 0.5, t + 0.6, 0.14, SLATE);
  // The cut corner by Lybekkergata, with yellow windows and the name on its roof.
  const corner = outline(1040907172), lid = shop + 5;
  mass(b, corner, lid, GREY, (s) => {
    const open = s.nx < -0.3 && s.f.len > 4;
    if (open) front(b, y, s, shop - 0.5, { front: DARK, band: YELLOW, show: ['cafe', 'dim'] }); else b.panel('stone', s.f, 0, s.f.len, g - 2, shop - 0.5, 0, DARK, 1, PLAIN);
    b.panel('stone', s.f, 0, s.f.len, shop - 0.5, lid, 0, SLATE, 1, PLAIN);
    if (open) { const n = Math.round(s.f.len / 1.5), w = (s.f.len - 0.6) / n; for (let i = 0; i < n; i++) b.bar(s.f, 0.3 + i * w + 0.06, 0.3 + (i + 1) * w - 0.06, shop + 0.9, shop + 3.4, 0, 0.05, '#e2b52c'); }
  });
  const sea = sides(corner).find((s) => s.nx < -0.9)!; sign(b, 'gunerius', sea.f, sea.f.len / 2, lid + 0.2, 1.6, -0.3);
  yield;

  // An old warehouse between, rendered grey, with a stepped gable.
  const store = P([1412.4, 517.1], [1404.1, 502.2], [1391.2, 509], [1384.8, 512.3], [1394.8, 531.9], [1405.3, 526.6]), high = g + 16;
  mass(b, store, high, '#777a7a', (s) => {
    const open = s.nx < -0.7;
    if (open) front(b, y, s, shop, { front: '#8d8b86', band: DARK, show: ['dim', 'cafe'] }); else b.panel('stone', s.f, 0, s.f.len, 2, shop, 0, '#b5b2aa', 1, PLAIN);
    b.panel('stone', s.f, 0, s.f.len, shop, high, 0, '#b5b2aa', 1, PLAIN);
    if (open) for (let k = 0; k < 3; k++) b.bays(s.f, 1, s.f.len - 1, shop + 1 + k * 3.8, shop + 3.2 + k * 3.8, 2.8, GLASS.ribbon, 0.04);
    else if (s.f.len > 10) for (let i = 0; i < 3; i++) b.bar(s.f, s.f.len * (0.12 + i * 0.28), s.f.len * (0.32 + i * 0.28), high, high + 0.8 + (i % 2) * 0.8, -0.4, 0, '#b5b2aa');
  });
  mass(b, outline(1040907123), 12.4, '#7d8284', (s) => {
    if (s.nx < -0.7 && s.f.len > 8) front(b, y, s, 8.8, { front: DARK, band: BLUE, show: ['dim'] }); else b.panel('stone', s.f, 0, s.f.len, 2, 8.8, 0, '#4d5f84', 1, PLAIN);
    b.panel('stone', s.f, 0, s.f.len, 8.8, 12.4, 0, '#4d5f84', 1, PLAIN);
  });
  yield;
  hall(b, outline(1040907157), y);
};

/** One floor of shops behind a high olive parapet, with the entrance in the corner of Lybekkergata and Stenersgata under the blue pyramid. */
function hall(b: Works, p: ReturnType<typeof P>, y: (x: number, z: number) => number): void {
  const base = 8.5, top = 10.6, at = { x: 1425.5, z: 565.6 };
  const here = (s: Side): boolean => Math.hypot(s.x - at.x, s.z - at.z) < 5;
  mass(b, p, top, '#8d918f', (s) => {
    const open = s.nz > 0.6 || (s.nx < -0.7 && s.x < 1420) || s.nx > 0.9;
    if (here(s)) return;
    if (open && s.f.len > 4) front(b, y, s, base, { front: DARK, band: '#54698f', show: ['fashion', 'dim', 'bags', 'cafe'], id: Math.round(s.x) }); else b.panel('stone', s.f, 0, s.f.len, 2, base, 0, '#54698f', 1, PLAIN);
    b.panel('stone', s.f, 0, s.f.len, base, top, 0, OLIVE, 1, PLAIN);
    if (open) for (let x = 9; x < s.f.len - 4; x += 12) { const q = b.at(s.f, x, 0, 0.25); pole(b, q[0], -q[2], base, top + 5); }
  }, OLIVE);
  b.belt(p, base - 0.2, base + 0.35, 0.16, '#54698f', 1, (f) => !here(sides(p).find((s) => Math.hypot(s.f.u - f.u, s.f.v - f.v) < 0.1) ?? { f, x: 0, z: 0, nx: 0, nz: 0 }));
  const gate = sides(P([1419.3, 563.4], [1432.8, 568], [1434, 564], [1420.6, 559.4])).find((s) => s.nz > 0.9)!.f, l = gate.len, head = 8.1, crown = 13.6;
  b.bar(gate, -0.3, l + 0.3, head, crown, -0.6, 0.25, OLIVE); b.bar(gate, 1.2, l - 1.2, head - 0.1, head + 0.5, 0.25, 0.7, YELLOW);
  for (const [a, c] of [[0, 3.1], [l - 3.1, l]]) { b.bar(gate, a, c, 2, head, -1.8, 0, '#3f9fae'); b.panel('glass', gate, a + 0.7, c - 0.7, 5.2, 7.4, 0.04, '#ffffff', 1, GLASS.fashion); }
  b.panel('stone', gate, 3.1, l - 3.1, 7.1, head, -1.2, '#2f8291', 1, PLAIN); b.bays(gate, 3.1, l - 3.1, 4, 7.1, 2.2, GLASS.door, -1.2);
  sign(b, 'gunerius', gate, l / 2, head + 0.75, 1.5, 0.34); sign(b, 'pyramid', gate, l / 2, head + 2, 3.2, 0.34);
  for (const x of [0.2, l - 0.2]) { const q = b.at(gate, x, 0, 0.4); pole(b, q[0], -q[2], head, crown + 5); }
}
