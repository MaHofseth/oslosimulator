import { grow } from '../../jernbanetorget/kit';
import { drum, type Face } from '../../landmarks/builder';
import { PLAIN, type Plan, type Works } from '../karljohan/kit';
import { P, front, looks, mass, ribs, sheet, sides, sign, type Build, type Side } from './kit';
import { part, type Skin } from './textures';

const G = 4, SHOP = G + 4.6, DECK = G + 9.2, STOREY = 3.6, PALE = '#aab3bc', STONE = '#8c8f92', ROOF = '#83888b', METAL = '#8b9196';

/** Oslo City (1988), five buildings in one round a glazed street, as it looked before its front was rebuilt in 2025: blue glass in pale frames over an arcade, towers of grey tiles, and a dark bronze part with a round corner towards the square. */
export const osloCity: Build = function* ({ b, y, outline }) {
  const whole = P([1302.3, 645.9], [1334.2, 631.7], [1342.9, 627.8], [1369.2, 616.2], [1378, 612.2], [1404.6, 600.8], [1414.2, 606.6], [1429.4, 666], [1429.5, 687], [1416, 693.1], [1366, 687.4], [1361, 686.8], [1335, 684.1], [1331.6, 681.8], [1328.8, 678.6], [1326.2, 675], [1325, 671.3], [1331.5, 667.6], [1328.2, 659.6], [1317.7, 664.2], [1307.2, 655.8]);
  const bronze = (s: Side): boolean => s.x < 1361 && s.z > 668.5 && !looks(s, -0.5, -0.86, 0.9);
  for (const s of sides(grow(whole, -1.7))) if (s.f.len > 3) front(b, y, s, SHOP, { front: STONE, band: '#33383c', show: ['fashion', 'dim', 'bags', 'cafe', 'fashion', 'jewels'], id: Math.round(s.z) }); else b.panel('stone', s.f, 0, s.f.len, 2, SHOP, 0, STONE, 1, PLAIN);
  b.cap(whole, SHOP, '#5c6165', 0.9, 'stone');
  for (const s of sides(whole)) {
    if (bronze(s)) sheet(b, 'bronzed', s.f, 0, s.f.len, SHOP, DECK, 1, 3); else if (s.f.len > 3) sheet(b, 'poster', s.f, 0, s.f.len, SHOP + 0.3, DECK - 0.3, 1, 2.2); else b.panel('stone', s.f, 0, s.f.len, SHOP, DECK, 0, STONE, 1, PLAIN);
    const n = Math.max(1, Math.round(s.f.len / 6));
    if (s.f.len > 5) for (let i = 0; i <= n; i++) if (i % n === 0 || s.z > 606) { // the way in at the north corner has no pier before it
      const x = Math.max(0.35, Math.min(s.f.len - 0.35, (s.f.len * i) / n)); b.bar(s.f, x - 0.35, x + 0.35, 2.5, bronze(s) ? SHOP : DECK, -0.6, 0.1, STONE); }
  }
  b.belt(whole, SHOP - 0.25, SHOP + 0.4, 0.14, STONE); b.belt(whole, DECK - 0.35, DECK + 0.25, 0.14, STONE);
  b.cap(whole, DECK, ROOF);
  yield;

  const glass = (floors: number, y0 = DECK) => (s: Side): void => {
    const out = s.f.len > 1.8, t = y0 + floors * STOREY;
    if (!out) { b.panel('stone', s.f, 0, s.f.len, y0, t, 0, '#4d5a68', 1, PLAIN); return; }
    sheet(b, 'city', s.f, 0, s.f.len, y0, t, floors, 2.9); ribs(b, s.f, 0, s.f.len, y0, t, 2.9, 0.12, 0.16, PALE);
  };
  const block = (p: Plan, floors: number, y0 = DECK): number => { const t = y0 + floors * STOREY; mass(b, p, t, ROOF, glass(floors, y0), PALE); b.belt(p, t - 0.15, t + 0.15, 0.2, PALE); return t; };
  /** Top floor of grey metal, standing back from the glass. */
  const attic = (p: Plan, y0: number, h: number, back = -1.6): void => { const q = grow(p, back); mass(b, q, y0 + h, ROOF, (s) => sheet(b, 'metal', s.f, 0, s.f.len, y0 - 0.6, y0 + h, 1, 2.6), METAL); };
  const tiled = (p: Plan, y0: number, y1: number): void => mass(b, p, y1, ROOF, (s) => sheet(b, 'tile', s.f, 0, s.f.len, y0, y1, Math.round((y1 - y0) / 1.8), 1.8), '#a9adad');

  const west = P([1302.3, 645.9], [1336, 631], [1341.2, 642.8], [1307.2, 655.8]); attic(west, block(west, 8), 2.6);
  const tower = P([1307.2, 655.8], [1317.7, 664.2], [1328.2, 659.6], [1321, 643.2], [1306.5, 649.6]), peak = G + 44.4;
  mass(b, tower, peak, ROOF, (s) => {
    if (!looks(s, -0.62, 0.78, 0.9)) { sheet(b, 'tile', s.f, 0, s.f.len, DECK, peak, 19, 1.8); return; }
    const l = s.f.len; sheet(b, 'city', s.f, 0, l * 0.42, DECK, peak, 10, 2.6); sheet(b, 'tile', s.f, l * 0.42, l, DECK, peak, 19, 1.8);
    b.bar(s.f, l * 0.53, l * 0.87, DECK + 1, peak - 4.5, 0, 0.12, '#b4b8ba'); b.panel('yellow', s.f, l * 0.54, l * 0.86, DECK + 1.1, DECK + 1.1 + (peak - DECK - 5.7) / 2, 0.15, '#ffffff', 1, plates()); b.panel('yellow', s.f, l * 0.54, l * 0.86, DECK + 1.1 + (peak - DECK - 5.7) / 2, peak - 4.6, 0.15, '#ffffff', 1, plates());
    b.bar(s.f, l * 0.5 - 5.6, l * 0.5 + 5.6, peak - 0.2, peak + 2.3, -0.5, -0.1, '#8d1f26'); sign(b, 'osloCity', s.f, l / 2, peak - 0.2, 2.5, 0);
  });
  yield;
  // The glazed street behind the entrance, and the round screen of steel in front of it.
  const arcade = P([1328.2, 659.6], [1331.5, 667.6], [1345, 662], [1341.7, 654]);
  mass(b, arcade, G + 27, ROOF, (s) => { if (s.nx < -0.8) sheet(b, 'podium', s.f, 0, s.f.len, DECK, G + 27, 5, 1.5); else b.panel('stone', s.f, 0, s.f.len, DECK, G + 27, 0, METAL, 1, PLAIN); });
  const screen = drum(1328.3, -667.3, 7.6, -Math.PI * 1.1, -Math.PI * 0.62);
  for (let i = 0; i < 8; i++) b.panel('yellow', screen, (screen.len * i) / 8, (screen.len * (i + 1)) / 8, G + 4.1, G + 9.6, 0, '#ffffff', 1, steel());
  for (const x of [0.1, 0.37, 0.63, 0.9]) { const q = b.at(screen, screen.len * x, 0, -0.5); b.post(q[0], q[2], 2.5, G + 4.4, 0.2, '#9da3a6', 8); }
  b.lathe('top', [1328.3, -667.3], [[7.6, G + 9.6], [0.1, G + 9.75]], METAL, 12, screen.round!.a0, screen.round!.a0 + screen.len / 7.6);
  b.lathe('stone', [1328.3, -667.3], [[7.6, G + 4.1], [0.1, G + 4.05]], '#6c7275', 12, screen.round!.a0, screen.round!.a0 + screen.len / 7.6);

  const round = P([1331.5, 667.6], [1325, 671.3], [1326.2, 675], [1328.8, 678.6], [1331.6, 681.8], [1335, 684.1], [1361, 686.8], [1361.5, 668]), lid = DECK + 6 * 3.4;
  mass(b, round, lid, ROOF, (s) => { sheet(b, 'bronzed', s.f, 0, s.f.len, DECK, lid, 6, 3); ribs(b, s.f, 0, s.f.len, DECK, lid, 3, 0.2, 0.18, '#7d756e'); }, '#6a635d');
  for (let k = 0; k <= 6; k++) b.belt(round, DECK + k * 3.4 - 0.2, DECK + k * 3.4 + 0.15, 0.24, '#78716a');
  const crown = grow(round, -1.5); mass(b, crown, lid + 6.2, ROOF, (s) => sheet(b, 'city', s.f, 0, s.f.len, lid - 0.5, lid + 5.6, 2, 2.6), METAL); b.belt(crown, lid + 5.5, lid + 6.3, 0.3, METAL);
  yield;

  const south = P([1361.7, 683], [1366, 687.4], [1411.5, 692.6], [1416, 693.1], [1429.5, 687], [1427, 677], [1414, 674], [1363, 668]); attic(south, block(south, 6), 3.4);
  tiled(P([1418, 662], [1429.2, 665.2], [1430.6, 676.6], [1420, 679]), DECK, G + 36);
  // Towards Stenersgata's tunnel the glass stands in teeth over the pavement.
  const teeth = P([1428.5, 666.2], [1429.6, 665.8], [1426.7, 659.1], [1427.9, 658.7], [1425.1, 652], [1426.3, 651.4], [1423.4, 644.9], [1424.6, 644.3], [1421.7, 637.7], [1422.9, 637.2], [1420.1, 630.5], [1421.3, 630], [1418.4, 623.5], [1419.6, 622.9], [1416.8, 616.2], [1403, 619], [1414, 668]);
  block(teeth, 6); attic(P([1427, 665], [1415.5, 617], [1404, 620], [1415, 667]), DECK + 6 * STOREY, 3.4);
  yield;
  const corner = P([1404.6, 600.8], [1414.4, 606.4], [1416.8, 616.2], [1405.5, 619], [1399.5, 603]), height = G + 41; tiled(corner, DECK, height);
  mass(b, P([1404, 608], [1412, 608], [1413, 616], [1406, 618]), height + 4, ROOF, (s) => sheet(b, 'metal', s.f, 0, s.f.len, height - 4, height + 4, 1, 2.6), METAL);
  const east: Face = sides(corner).find((s) => s.nx > 0.9)!.f, north = sides(corner).find((s) => looks(s, 0.5, -0.86, 0.95))!.f;
  sign(b, 'osloCity', east, 5, DECK + 0.8, 1.5, 0.2); b.panel('yellow', north, 2, 5.4, DECK + 1, DECK + 11, 0.12, '#ffffff', 1, plates());
  b.bar(north, 1.5, north.len - 1.5, G + 4.1, G + 4.5, 0, 1.3, '#b9b7b1'); // the canopy over the way in from Brugata
  const n1 = P([1378, 612.2], [1399.5, 603], [1405.5, 617], [1384, 626.2]); attic(n1, block(n1, 4), 7, -4);
  const n2 = P([1336, 631], [1342.9, 627.8], [1369.2, 616.2], [1374.6, 628.6], [1341.4, 643]); attic(n2, block(n2, 5), 7, -3.5);
  // What lies between them, with a glass roof on it.
  const heart = P([1341, 642], [1404, 617], [1415, 640], [1419, 664], [1413, 676], [1362, 670], [1333, 662]), low = G + 23;
  mass(b, heart, low, ROOF, (s) => b.panel('stone', s.f, 0, s.f.len, DECK, low, 0, METAL, 1, PLAIN));
  const ridge: Face = { u: 1348, v: -652, du: 0.95, dv: 0.312, len: 52 };
  for (const s of [-1, 1]) b.quad('yellow', ...([[0, s * 7, 0], [52, s * 7, 0], [52, 0, 3.4], [0, 0, 3.4]].map(([x, o, h]) => b.at(ridge, x, low - 0.3 + h, o)) as [never, never, never, never]), '#ffffff', roofing());

  // The way down to the car park in Stenersgata: low walls under a roof of glass that slopes with the ramp.
  const ramp = sides(outline(310669560)), long = ramp.filter((s) => s.f.len > 20), up = (f: Face, x: number): number => { const q = b.at(f, x, 0); return G + 1.4 + (2.6 * (q[0] - 1338.8)) / 35.5; };
  for (const { f } of long) { b.quad('stone', b.at(f, 0, 2.5), b.at(f, f.len, 2.5), b.at(f, f.len, up(f, f.len) - 0.9), b.at(f, 0, up(f, 0) - 0.9), STONE, PLAIN); b.rake('stone', f, [0, up(f, 0) - 0.25], [f.len, up(f, f.len) - 0.25], 0.3, -0.2, 0.1, '#e4e6e6'); ribsAt(b, f, up); }
  const [a, c] = long.map((s) => s.f); b.quad('yellow', b.at(a, 0, up(a, 0)), b.at(a, a.len, up(a, a.len)), b.at(c, 0, up(c, 0)), b.at(c, c.len, up(c, c.len)), '#ffffff', roofing());
  const mouth = ramp.find((s) => s.nx > 0.8)!.f; sign(b, 'parking', mouth, mouth.len / 2, G + 3, 0.8, 0.15);
};
const plates = () => partOf('plates'), steel = () => partOf('steel'), roofing = () => partOf('roof');
const partOf = (s: Skin) => part(s, 0, 1, 0, 1);
function ribsAt(b: Works, f: Face, up: (f: Face, x: number) => number): void { for (let x = 0.2; x < f.len; x += 2.4) b.bar(f, x, x + 0.14, 3, up(f, x) - 0.2, -0.1, 0.02, '#d4d8d8'); }
