import { eaves, house, type House, type Setting } from '../karljohansgate/houses';
import { PLAIN, Town, box4, facing, grow, wallAt, walls, type Place, type Plan } from './kit';
import { DECAL, PANE } from './textures';

const HOTEL = 5042466, SCHOOL = 301901698, INN = 13920123, STRIPES = 671603525, GREY = 116408554, CORNER = 116316726;
/** Every wall that does not stand against another house looks at a street here. */
export const ALL_ROUND: Setting = { street: () => true };

/** Town houses round the square, after photographs; the grey and the yellow one are only seen in part there. */
const HOUSES: Record<number, House> = {
  [INN]: { id: INN, floors: 4, css: '#e9e7e0', trim: '#f6f4ee', storey: 3.6, shop: 4.6, pane: 'dark', front: '#d6d3ca', band: '#c9c6bd', show: ['cafe', 'slab', 'dim'], bay: 2.5 },
  [STRIPES]: { id: STRIPES, floors: 4, css: '#e0917a', trim: '#e6cf95', wall: 'brick', storey: 3.7, shop: 4.6, pane: 'white', front: '#7c3a33', band: '#d9b964', show: ['cafe'], bay: 2.5, slate: '#55504c', dormer: 2, rise: 3 },
  [GREY]: { id: GREY, floors: 4, css: '#a5a59f', trim: '#c4c3bb', storey: 3.5, pane: 'white', band: '#3c4042', show: ['dim', 'cafe', 'fashion', 'slab'], bay: 2.7, slate: '#4a4d50', dormer: 2, rise: 2.8 },
  [CORNER]: { id: CORNER, floors: 4, css: '#dcb765', trim: '#f0e6cc', storey: 3.6, pane: 'cross', front: '#b9a98a', band: '#4a3d30', show: ['cafe', 'fashion'], bay: 2.6, slate: '#54504d', dormer: 2, rise: 3 },
};

/** The tower stands square to Holbergs gate: two halves side by side with a dark gap, the eastern one a little further north. */
const EAST: readonly [number, number] = [0.998, -0.0636], TOWER: readonly Plan[] = [box4(331.6, 10.2, EAST, 17.4, 26), box4(350, 7.2, EAST, 17.4, 26)];
const ROOF = 31, TOP = 87;

/**
 * Holbergs plass: Hotel Scandinavia (Jan Lunding, 1975), 22 floors and 67 m of bronze-dark glass on a wide base, Pilestredet 35 with the
 * university college, and the older houses round the triangle of tracks.
 */
export const HOLBERGS: Place = {
  name: 'Holbergs plass', at: [358, -40], r: 130, tall: { [HOTEL]: 11, [SCHOOL]: 25, [INN]: eaves(HOUSES[INN]), [STRIPES]: eaves(HOUSES[STRIPES]), [GREY]: eaves(HOUSES[GREY]), [CORNER]: eaves(HOUSES[CORNER]) },
  *big(s) {
    // The base of the hotel: brown tiles, two rows of windows over them, and a dark band that leans out over the pavement.
    const b = new Town(), p = s.plan(HOTEL);
    for (const f of walls(p)) {
      const low = Math.min(s.y(f.u, -f.v), s.y(f.u + f.du * f.len, -f.v - f.dv * f.len)) - 0.6, n = Math.ceil((23.4 - low) / 3.6);
      for (let i = 0; i < n; i++) b.bays(f, 0, f.len, Math.max(low, 23.4 - 3.6 * (i + 1)), 23.4 - 3.6 * i, 3.6, PANE.tile);
      b.bar(f, 0, f.len, 23.4, 23.65, 0, 0.12, '#2c2a29');
      for (let j = 0; j < 2; j++) b.bays(f, 0, f.len, 23.65 + j * 2.35, 26 + j * 2.35, 2.6, PANE.podium);
      const o = walls(grow(p, 1.1)).find((w) => Math.abs(w.du - f.du) + Math.abs(w.dv - f.dv) < 1e-6 && Math.hypot(w.u - f.u, w.v - f.v) < 6) ?? f, m = Math.max(1, Math.round(f.len / 5));
      for (let i = 0; i < m; i++) b.quad('glass', b.at(f, (f.len * i) / m, 28.4), b.at(f, (f.len * (i + 1)) / m, 28.4), b.at(o, (o.len * (i + 1)) / m, 30.4), b.at(o, (o.len * i) / m, 30.4), '#ffffff', PANE.bronze, 1);
      yield;
    }
    const edge = grow(p, 1.1); for (const f of walls(edge)) b.panel('stone', f, 0, f.len, 30.4, 30.95, 0, '#3a3735', 1, PLAIN);
    b.cap(edge, 30.95, '#6a675f');
    // Bushes along the edge of the roof, and the round canopy over the stairs on the side of the tram.
    const side = wallAt(p, 358, -28), far = wallAt(p, 361.7, 33);
    for (let i = 0; i < 26; i++) { const f = i < 13 ? side : far, q = b.at(f, 1.5 + (i % 13) * ((f.len - 3) / 12), 31.1, -0.6); b.egg(q, [1.2, 0.5 + (i % 3) * 0.15, 0.6], ['#4d6a3c', '#5d7a44', '#6b7f4a'][i % 3], i, 6); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI, c = ((i + 1) / 6) * Math.PI, e = (t: number, o: number): readonly [number, number, number] => b.at(far, 16 - Math.cos(t) * 2, 20.4 + Math.sin(t) * 1.4, o); b.quad('glass', e(a, 1.5), e(c, 1.5), e(c, 0), e(a, 0), '#ffffff', PANE.bronze, 1.3); b.shape('stone', far, [[16 - Math.cos(a) * 2, 20.4 + Math.sin(a) * 1.4], [16, 20.4], [16 - Math.cos(c) * 2, 20.4 + Math.sin(c) * 1.4]], 1.5, '#2b2928'); }
    b.panel('glass', far, 14.2, 17.8, s.y(362, 22), 20.4, 0.06, '#ffffff', 1, PANE.shop);
    yield;
    // The tower. Every floor is a ribbon of pale windows; the two topmost are blank.
    TOWER.forEach((t, i) => {
      const up = TOP - (i ? 0 : 1.2), storey = 2.95, n = Math.floor((up - 7 - ROOF) / storey);
      for (const f of walls(t)) {
        for (let j = 0; j < n; j++) b.bays(f, 0.9, f.len - 0.9, ROOF + j * storey, ROOF + (j + 1) * storey, 7, PANE.hotel);
        for (const x of [0, f.len - 0.9]) b.panel('glass', f, x, x + 0.9, ROOF, up, 0.02, '#ffffff', 0.8, PANE.black);
        b.bays(f, 0.9, f.len - 0.9, ROOF + n * storey, up, 8, PANE.crown);
        for (const x of [f.len * 0.33, f.len * 0.67]) b.bar(f, x - 0.1, x + 0.1, ROOF, up, 0, 0.12, '#232122');
      }
      b.cap(t, up - 0.3, '#4c4a48'); b.belt(t, up - 0.25, up + 0.1, 0.1, '#242324');
    });
    b.mass(box4(341, 9, EAST, 3, 22), ROOF - 0.5, TOP - 3, '#141314', 'stone'); b.mass(box4(343, 9, EAST, 12, 9), TOP - 2, TOP + 2.2, '#3a3838');
    for (const [t, z] of [[TOWER[1], -1], [TOWER[0], 1]] as const) { const f = facing(t, 0, z); b.word(f, 'SCANDINAVIA', f.len / 2, TOP - 5.4, 2.1, '#f4f6f7', 0.14); }
    yield b;

    // Pilestredet 35: columns and shop windows below, a grid of glass and grey metal above, the middle of the long side in pale stone.
    const c = new Town(), q = s.plan(SCHOOL), g = Math.max(...q.map(([u, v]) => s.y(u, -v))), inner = grow(q, -2.2), base = g + 4.4, top = base + 16.8;
    walls(inner).forEach((f) => { c.panel('stone', f, 0, f.len, g - 3, g + 0.1, 0, '#4a4d4c', 1, PLAIN); c.bays(f, 0, f.len, g + 0.1, base, 6.4, PANE.hall); });
    c.soffit(q, base - 0.02, '#8f9592');
    for (const f of walls(q)) {
      const stone = f.len > 30 && Math.hypot(f.u + (f.du * f.len) / 2 - 387, f.v + (f.dv * f.len) / 2 - 121) < 12, n = Math.round(f.len / 5.6);
      for (let i = 0; i <= n && f.len > 4; i++) { const [u, , v] = c.at(f, 0.45 + (i * (f.len - 0.9)) / Math.max(1, n), 0, -0.45); c.post(u, v, g - 3, base, 0.3, '#d5d7d2', 10); }
      if (stone) {
        for (let j = 0; j < 4; j++) c.bays(f, 0.3, f.len - 0.3, base + 0.4 + j * 4.1, base + 4.5 + j * 4.1, 4.2, PANE.framed);
        c.bar(f, 0, f.len, base, base + 0.4, -0.1, 0.18, '#cfcabd'); for (const x of [0, f.len - 0.4]) c.bar(f, x, x + 0.4, base, top, -0.1, 0.18, '#cfcabd');
        for (let i = 1; i < 9; i++) c.bar(f, (f.len * i) / 9 - 0.16, (f.len * i) / 9 + 0.16, base + 0.4, top, 0, 0.14, '#d6d1c5');
      } else for (let j = 0; j < 4; j++) { c.bays(f, 0, f.len, base + j * 4.2, base + (j + 1) * 4.2, 4, PANE.curtain); if (f.len > 4) c.bar(f, 0, f.len, base + (j + 1) * 4.2 - 1, base + (j + 1) * 4.2 - 0.9, 0.05, 0.5, '#9aa4a1'); }
      yield;
    }
    c.belt(q, top - 0.15, top + 0.3, 0.15, '#8b9593'); c.cap(q, top + 0.1, '#77766f');
    const up = grow(q, -3); for (const f of walls(up)) c.bays(f, 0, f.len, top, top + 3.4, 5, PANE.curtain, 0, 0.9);
    c.plate(grow(q, -2.2), top + 3.4, top + 3.75, '#6b7472', '#a9b0ad');
    c.word(wallAt(q, 371.3, -76), 'OSLOMET', 6, base + 0.2, 0.9, '#f5f6f4', 0.56);
    yield c;

    for (const id of [INN, STRIPES, GREY, CORNER]) {
      const h = HOUSES[id], d = new Town('plaster', false, true), at = house(d, h, s.raw(id), s.y, s.others(id), ALL_ROUND); yield;
      const body = s.plan(id);
      if (id === INN) inn(d, body, at); else if (id === STRIPES) stripes(d, body, at);
      yield d;
    }
  },
  *small({ y }) {
    const b = new Town('plaster', true);
    // The island between street and tracks: green containers for glass and paper, a litter bin and a lamp.
    for (const [x, z, css] of [[346.2, -81, '#1f4a3c'], [346.8, -78.4, '#1f4a3c'], [347.2, -75.8, '#2a5a48']] as const) { const p = box4(x, z, [0.2, 0.98], 1.9, 1.5), g = y(x, z); b.mass(p, g - 0.1, g + 1.75, css); b.mass(grow(p, 0.06), g + 1.75, g + 1.95, '#16352b'); for (const f of walls(p)) if (f.len > 1.7) for (const t of [0.5, 1.4]) b.panel('stone', f, t - 0.16, t + 0.16, g + 1.2, g + 1.5, 0.02, '#0f1412', 1, PLAIN); b.prism(p, g, g + 1.95); }
    b.lamp(344.9, -84.6, y(344.9, -84.6), 7, 1, 0.3);
    // Tables outside the restaurant, well clear of the street.
    for (let i = 0; i < 4; i++) { const x = 338.9 + i * 0.55, z = -70 - i * 3.1, g = y(x, z); b.lathe('stone', [x, -z], [[0.25, g], [0.04, g + 0.06], [0.04, g + 0.7]], '#2c2f30', 8); b.lathe('stone', [x, -z], [[0.42, g + 0.7], [0.42, g + 0.74], [0, g + 0.74]], '#8a5a3c', 10); for (const t of [-0.75, 0.75]) b.mass(box4(x, z + t, [1, 0], 0.42, 0.42), g, g + 0.45, '#3a3d3e'); }
    yield b;
  },
};

type Levels = { base: number; top: number };
/** The white hotel: the middle of its front stands out under a low gable, with balconies of iron. */
function inn(b: Town, p: Plan, { base, top }: Levels): void {
  const f = wallAt(p, 359.3, -118.7), m = f.len / 2;
  b.pediment('yellow', f, 0, f.len, top + 0.1, 2.2, 1.6, '#e9e7e0', '#f6f4ee'); b.ridge(f, 9, top + 0.15, 2.2, 0, '#6b6f70', '#e9e7e0', 0.1);
  for (const x of [m - 3, m, m + 3]) for (const j of [0, 1]) { const y = base + 0.2 + j * 3.6; b.bar(f, x - 1.05, x + 1.05, y - 0.12, y, 0, 0.9, '#b9b7af'); iron(b, f, x - 1.05, x + 1.05, y, 0.88); }
  b.word(f, 'HOTELL', m, base - 0.85, 0.5, '#3a3d3e', 0.16);
  for (const [x, z] of [[346.5, -122.5], [371.8, -125.8]]) { const w = wallAt(p, x, z); for (const j of [0, 1, 2]) { const y = base + 0.2 + j * 3.6, c = w.len / 2; b.bar(w, c - 1.5, c + 1.5, y - 0.12, y, 0, 0.9, '#b9b7af'); iron(b, w, c - 1.5, c + 1.5, y, 0.88); } }
}
/** Railing round three sides of a balcony. */
export function iron(b: Town, f: ReturnType<typeof wallAt>, x0: number, x1: number, y: number, out: number, cell = DECAL.rail): void {
  b.panel('decal', f, x0, x1, y, y + 0.95, out, '#ffffff', 1, cell);
  for (const x of [x0, x1]) b.quad('decal', b.at(f, x, y, 0), b.at(f, x, y, out), b.at(f, x, y + 0.95, out), b.at(f, x, y + 0.95, 0), '#ffffff', [cell[0], cell[1], cell[0] + (cell[2] - cell[0]) / 2, cell[3]]);
}
/** Holbergs plass 4: red brick with bands of yellow between the windows, and the name over the first floor. */
function stripes(b: Town, p: Plan, { base, top }: Levels): void {
  const f = wallAt(p, 338, -75), g = wallAt(p, 324, -69);
  for (const w of [f, g]) for (let y = base + 0.5; y < top - 0.6; y += 0.62) if ((y - base) % 3.7 > 2.4 || (y - base) % 3.7 < 0.7) b.panel('stone', w, 0, w.len, y, y + 0.24, 0.02, '#e3c777', 1, PLAIN);
  b.word(f, 'HOLBERGS PLASS 4', f.len / 2, base - 0.82, 0.42, '#5b2a22', 0.16); b.word(g, 'RESTAURANT', g.len / 2, base - 0.82, 0.46, '#5b2a22', 0.16);
}

