/**
 * The hotel Amerikalinjen, once the head office of Den norske Amerikalinje, on the south side of Jernbanetorget: grey granite
 * below with three floors of red between giant pilasters, one red floor over the main cornice, a stone balustrade, an attic
 * with green panels in the foot of a steep roof of red tiles. Cut corners with bay windows, and the door in the middle of
 * the long front under the name. Drawn with the square's kit, so it shares its materials.
 */
import type { Face } from '../landmarks/builder';
import { PLAIN, area, at, face, grow, walls, type Kit, type Plan } from '../jernbanetorget/kit';
import { SIGN, WINDOW } from '../jernbanetorget/textures';
import { GROUND, LEVELS, OUTLINE } from './amerikalinjen/plan';

const GRANITE = '#c2bfb7', DARK = '#9a978f', RED = '#b8513f', TILE = '#e07a4a', COPPER = '#5f8a72', IRON = '#2c2b2a';
/** Granite in courses: the stone texture at its own size. */
const course = (f: Face, y0: number, y1: number): [number, number, number, number] => [0, y0 / 4, f.len / 4, y1 / 4];

export function amerikalinjen(k: Kit): void {
  const g = GROUND, o: Plan = OUTLINE.map(([x, z]) => at(x, z));
  if (area(o) < 0) o.reverse();
  const shops = g + LEVELS.shops, order = g + LEVELS.order, red = g + LEVELS.red, attic = g + LEVELS.attic, ridge = g + LEVELS.ridge;
  // Faces run with the inside on their left, so a face whose `du` is negative looks north.
  const faces = walls(o), long = faces.filter((f) => f.du < -0.5).reduce((a, b) => (b.len > a.len ? b : a)); // the front on the square
  const cut = (f: Face) => f.len < 9; // the corners cut at an angle
  const back = (f: Face) => f.du > 0.6; // towards the yards behind, to the south

  for (const f of faces) {
    const n = Math.max(1, Math.round(f.len / 3.15)), w = f.len / n, plain = back(f);
    // Shops: granite piers, dark glass between, and the door with a sculpture on a column to each side.
    k.panel('stone', f, 0, f.len, g - 1, g + 0.5, 0.05, DARK, 1, course(f, g - 1, g + 0.5));
    for (let i = 0; i < n; i++) {
      const x0 = i * w, x1 = x0 + w, x = (x0 + x1) / 2, door = f === long && i === Math.floor(n / 2);
      if (door) {
        k.arch(f, x0, x1, g - 1, shops, { x, w: 2.4, sill: g, spring: g + 2.9, cell: WINDOW.door, rich: true }, GRANITE);
        for (const s of [x0 - 0.1, x1 + 0.1]) { const [u, , v] = k.at(f, s, 0, 0.45); k.tube([{ p: [u, g, v], r: 0.24 }, { p: [u, g + 3.1, v], r: 0.2 }], GRANITE, 8); k.egg([u, g + 3.65, v], [0.28, 0.55, 0.24], '#55524b', 0, 7); }
        continue;
      }
      k.panel('stone', f, x0, x0 + 0.55, g + 0.5, shops, 0, GRANITE, 1, course(f, g, shops));
      k.panel('stone', f, x1 - 0.55, x1, g + 0.5, shops, 0, GRANITE, 1, course(f, g, shops));
      k.panel('stone', f, x0 + 0.55, x1 - 0.55, shops - 0.7, shops, 0, GRANITE, 1, PLAIN);
      k.panel('glass', f, x0 + 0.55, x1 - 0.55, g + 0.5, shops - 0.7, -0.2, '#ffffff', plain ? 0.7 : 0.95, plain ? WINDOW.shutter : WINDOW.dining);
    }
    if (f === long) k.panel('decal', f, f.len / 2 - 5.2, f.len / 2 + 5.2, shops + 0.02, shops + 0.62, 0.32, '#ffffff', 1, SIGN.amerika);

    // Three floors behind giant pilasters: red between them, windows in grey frames.
    const storey = (order - shops - 0.5) / 3;
    for (let i = 0; i < n; i++) {
      const x0 = i * w, x1 = x0 + w, x = (x0 + x1) / 2;
      k.bar(f, x0, x0 + 0.62, shops + 0.5, order, 0, plain ? 0.05 : 0.22, GRANITE, 1, course(f, shops, order));
      k.panel('stone', f, x0 + 0.62, x1, shops + 0.5, order, 0, plain ? '#9a5146' : RED, 1, PLAIN);
      for (let j = 0; j < 3; j++) {
        const y = shops + 0.5 + j * storey, sill = y + 0.75, top = y + storey - 0.55;
        if (cut(f) && j < 2) continue; // the bay window
        k.panel('glass', f, x - 0.82 + 0.31, x + 0.82 + 0.31, sill, top, 0.02, '#ffffff', 0.95, WINDOW.arch);
        if (plain) continue;
        k.bar(f, x - 0.95 + 0.31, x + 0.95 + 0.31, sill - 0.14, sill, 0, 0.1, GRANITE);
        k.bar(f, x - 0.95 + 0.31, x + 0.95 + 0.31, top, top + (j ? 0.18 : 0.34), 0, j ? 0.08 : 0.16, GRANITE);
      }
    }
    if (n > 0) k.bar(f, f.len - 0.62, f.len, shops + 0.5, order, 0, plain ? 0.05 : 0.22, GRANITE, 1, course(f, shops, order));
    if (cut(f)) {
      // A bay of glass and stone on two floors, with an iron balcony on it.
      const x0 = 0.9, x1 = f.len - 0.9, y0 = shops + 0.5, y1 = y0 + storey * 2, d = 0.75;
      const side = (a: number, b: number) => face([k.at(f, a, 0, d)[0], k.at(f, a, 0, d)[2]], [k.at(f, b, 0, d)[0], k.at(f, b, 0, d)[2]]);
      const front = side(x0, x1);
      k.bar(f, x0, x1, y0, y1, 0, d, GRANITE, 0.98, PLAIN);
      for (let j = 0; j < 2; j++) k.panel('glass', front, 0.35, front.len - 0.35, y0 + j * storey + 0.6, y0 + (j + 1) * storey - 0.4, 0.02, '#ffffff', 0.95, WINDOW.hotel);
      k.bar(f, x0 - 0.1, x1 + 0.1, y1, y1 + 0.18, 0, d + 0.1, GRANITE);
      for (let i = 0; i <= 8; i++) { const [u, , v] = k.at(f, x0 + ((x1 - x0) * i) / 8, 0, d); k.rod([u, y1 + 0.18, v], [u, y1 + 1.1, v], 0.02, IRON); }
      k.rod(k.at(f, x0, y1 + 1.1, d), k.at(f, x1, y1 + 1.1, d), 0.035, IRON);
    }
  }
  k.belt(o, shops, shops + 0.5, 0.3, GRANITE, 1);
  k.belt(o, order, order + 0.75, 0.45, GRANITE, 1);

  // The red floor over the cornice, and a balustrade of stone round the roof.
  for (const f of faces) {
    const n = Math.max(1, Math.round(f.len / 3.15)), w = f.len / n;
    k.panel('stone', f, 0, f.len, order + 0.75, red, 0, back(f) ? '#9a5146' : RED, 1, PLAIN);
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * w, sill = order + 1.4, top = red - 0.5;
      k.panel('glass', f, x - 0.75, x + 0.75, sill, top, 0.02, '#ffffff', 0.95, WINDOW.arch);
      if (!back(f)) for (const [a, b] of [[x - 0.95, x - 0.75], [x + 0.75, x + 0.95]]) k.bar(f, a, b, sill - 0.1, top + 0.1, 0, 0.08, GRANITE);
    }
    const posts = Math.max(2, Math.round(f.len / 0.5));
    if (!back(f)) for (let i = 1; i < posts; i++) { const s = (i * f.len) / posts; k.bar(f, s - 0.07, s + 0.07, red + 0.35, red + 1.05, -0.3, -0.16, GRANITE, 0.96); }
  }
  k.belt(o, red, red + 0.35, 0.3, GRANITE, 1);
  k.belt(grow(o, -0.33), red + 1.05, red + 1.25, 0.2, GRANITE, 1.02); // the rail on the balusters

  // The attic stands back behind the balustrade, in the foot of the roof: small windows between green panels.
  const inner = grow(o, -0.9), roofed = grow(o, -0.5);
  for (const f of walls(inner)) {
    const n = Math.max(1, Math.round(f.len / 1.6)), w = f.len / n;
    k.panel('stone', f, 0, f.len, red + 0.35, attic, 0, '#93493c', 1, PLAIN);
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * w;
      if (i % 2) k.panel('stone', f, x - 0.55, x + 0.55, red + 0.9, attic - 0.5, 0.06, COPPER, 1, PLAIN);
      else k.panel('glass', f, x - 0.45, x + 0.45, red + 1.1, attic - 0.6, 0.02, '#ffffff', 0.9, WINDOW.hotel);
    }
  }
  // The roof: hipped, steep, of red tiles, with a short flat top that nobody sees.
  const top = grow(roofed, -6.2), flat = area(top) > 0;
  roofed.forEach((a, i) => {
    const b = roofed[(i + 1) % roofed.length], c = top[(i + 1) % top.length], d = top[i];
    k.quad('top', [a[0], attic, a[1]], [b[0], attic, b[1]], [c[0], ridge, c[1]], [d[0], ridge, d[1]], TILE, PLAIN, 0.92 + 0.08 * Math.abs(walls(roofed)[i].du));
  });
  if (flat) k.cap(top, ridge, TILE, 0.9);
  k.belt(roofed, attic - 0.2, attic, 0.25, GRANITE, 0.95);
  // Chimneys of brick with caps of copper.
  for (const [x, z] of [[1199, 862], [1214, 869], [1219, 877], [1196, 876], [1205, 880]]) {
    const [u, v] = at(x, z), f = { u: u - 0.45, v: v - 0.45, du: 1, dv: 0, len: 0.9 };
    k.bar(f, 0, 0.9, ridge - 3, ridge + 1.4, -0.9, 0, '#a5523f'); k.bar(f, -0.1, 1, ridge + 1.4, ridge + 1.65, -1, 0.1, COPPER);
  }
  k.prism(o, g - 1, red + 1.25);
  k.prism(inner, red + 1.25, attic);
}
