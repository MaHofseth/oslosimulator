/**
 * What a house has at street level, piece by piece (`s` in src/map.ts): shops with a board and an awning, doors and gateways, all a hand's
 * breadth in front of the wall, so that the wall behind may have any picture. Their pictures are further layers of the façade texture in
 * materials.ts, after the roofs, together with those for the plastered and the brick houses of the 1880s and 1890s.
 */
import { rgb, type Mesher, type RGB, type Vec } from '../mesh';

type Ctx = CanvasRenderingContext2D;
/** The first layer in here, counted as in buildings.ts, and those lit like shops in the evening. */
export const STREET = 24, /** The picture whose lowest fifth is a foot of grey stone on every house. */ STONED = 11, LIT: readonly [number, number] = [24, 27];
/** The last picture of all: a row of garage doors, four to a picture. */
export const GARAGES = 30, GARAGE = 2.6;
const FOOT = 11, FIRST = 12, UPPER = 13, BRICK = 14, DOORS = 24, SHOPS = 25, SIGNS = 28, PLAIN = 3, TOP = 4;
/** Kinds of fronts whose floors differ, see FRONTS in fronts.ts: the picture of the ground floor and of the one above it. */
export const NINETIES = { layer: UPPER, foot: FOOT, first: FIRST, bay: 2.6, floor: 3.45, tone: 0.84, shop: 4.1 }, BRICKWORK = { layer: BRICK, bay: 2.6, floor: 3.45, tone: 1, shop: 4.1 };

const WHITE = '#d8ffd8'; // greenish, so that the material can tell it from the wall
const box = (c: Ctx, css: string, x: number, y: number, w: number, h: number): void => { c.fillStyle = css; c.fillRect(x, y, w, h); };
function pane(c: Ctx, x: number, y: number, w: number, h: number, shade: number): void {
  const g = c.createLinearGradient(x, y, x + w * 0.4, y + h); g.addColorStop(0, ['#8fa5b2', '#748893', '#a3b4bd', '#687a85'][shade % 4]); g.addColorStop(1, '#3d4a53'); c.fillStyle = g; c.fillRect(x, y, w, h);
}
/** An old window: two leaves with lights over them. */
function sash(c: Ctx, x: number, y: number, w: number, h: number, shade: number): void {
  box(c, 'rgba(0,0,0,.28)', x - 2, y - 2, w + 4, h + 4); box(c, WHITE, x, y, w, h);
  const top = h * 0.27, half = (w - 18) / 2; for (const k of [0, 1]) { pane(c, x + 6 + k * (half + 6), y + 6, half, top - 6, shade + k); pane(c, x + 6 + k * (half + 6), y + top + 5, half, h - top - 11, shade + k + 1); }
  if (shade % 4 === 2) { box(c, 'rgba(240,255,240,.8)', x + 6, y + top + 5, 13, h - top - 11); box(c, 'rgba(240,255,240,.8)', x + w - 19, y + top + 5, 13, h - top - 11); } // curtains
}
function arch(c: Ctx, css: string, x: number, y: number, w: number, rise: number, thick: number): void { c.strokeStyle = css; c.lineWidth = thick; c.beginPath(); c.moveTo(x, y + rise); c.quadraticCurveTo(x + w / 2, y - rise, x + w, y + rise); c.stroke(); }
function courses(c: Ctx, i: number): void { for (let k = 0; k < 43; k++) { box(c, 'rgba(0,0,0,.09)', 0, k * 6 + 2, 256, 1); for (let x = (k % 2) * 16 - (i % 2) * 6; x < 256; x += 32) box(c, 'rgba(0,0,0,.06)', x, k * 6 + 3, 2, 5); } }

/** Made-up names and plain words for what is sold; the first half is written light on a dark board, the rest dark on a light one. */
export const SIGNS_OF: readonly string[] = [
  'KAFÉ LIND', 'Bønner & Brød', 'SALONG SAKS', 'Loppe & Lin', 'BOK & BLAD', 'Bar Tolv', 'HAGEN', 'Tråd & Nål', 'KJØKKENET', 'Mathjørnet', 'Pizzeria Fjell', 'Sykkelsmia', 'PLATESPILLEREN', 'Løkka Optikk', 'Ølbua', 'Nudelhuset',
  'Bakeri', 'Frisør', 'Blomster', 'Vintage', 'KAFFE', 'Galleri Nord', 'TANNLEGE', 'Leker', 'Skredder', 'Gullsmed', 'Grønt & Frukt', 'Barberstua', 'Hudpleie', 'Interiør', 'Matkroken', 'Klær & Sko',
];
const LIGHT = 16, FACES = ['800 34px Helvetica, Arial, sans-serif', 'bold 36px Georgia, "Times New Roman", serif', '600 34px "Gill Sans", "Trebuchet MS", sans-serif', 'italic bold 36px Georgia, serif'];
/** What shop windows show, as they are in karljohansgate/textures.ts, four to a layer. */
export const WARES = ['cafe', 'deli', 'modes', 'books', 'bistro', 'blooms', 'gifts', 'fashion', 'greens', 'optic', 'shoes', 'dim'] as const;

/** The floors of those fronts, for PICTURES in fronts.ts. */
export const FLOORS: ((c: Ctx, i: number) => void)[] = [
  (c, i) => { // ground floor: plaster cut like ashlar, and a foot of stone with the windows of the cellar
    box(c, '#d6d6d6', 0, 0, 256, 256); for (let y = 12; y < 206; y += 27) { box(c, 'rgba(0,0,0,.2)', 0, y, 256, 3); box(c, 'rgba(255,255,255,.5)', 0, y + 3, 256, 2); }
    box(c, '#fff', 0, 0, 256, 11); box(c, 'rgba(0,0,0,.2)', 0, 11, 256, 4);
    for (let k = 0; k < 7; k++) { c.save(); c.translate(128, 66); c.rotate((k - 3) * 0.2); box(c, k === 3 ? '#fff' : '#e9e9e9', -10, k === 3 ? -44 : -38, 20, 30); box(c, 'rgba(0,0,0,.18)', 10, -38, 2, 30); c.restore(); } // stones over the window
    sash(c, 76, 58, 104, 118, i); box(c, '#fff', 66, 176, 124, 9); box(c, 'rgba(0,0,0,.2)', 66, 185, 124, 4);
    box(c, '#a5a29b', 0, 208, 256, 48); box(c, '#c9c6be', 0, 204, 256, 7); for (let k = 0; k < 90; k++) box(c, k % 2 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.08)', (k * 73) % 250, 212 + ((k * 31) % 40), 7, 3); if (i % 2) { box(c, '#2b2d2f', 92, 219, 72, 24); for (let k = 0; k < 6; k++) box(c, '#6a6a66', 98 + k * 12, 219, 2, 24); }
  },
  (c, i) => { // the best floor: a gable or a shelf on brackets over each window, and a panel under it
    box(c, '#d6d6d6', 0, 0, 256, 256); box(c, '#fff', 0, 243, 256, 9); box(c, 'rgba(0,0,0,.18)', 0, 252, 256, 4);
    box(c, '#fff', 60, 46, 136, 152); if (i % 2) { box(c, '#fff', 46, 18, 164, 13); box(c, 'rgba(0,0,0,.24)', 46, 31, 164, 5); box(c, '#efefef', 60, 36, 136, 12); for (const x of [48, 192]) { box(c, '#fff', x, 34, 16, 26); box(c, 'rgba(0,0,0,.2)', x, 60, 16, 3); } }
    else { c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.moveTo(42, 38); c.lineTo(128, 6); c.lineTo(214, 38); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(42, 32); c.lineTo(128, 0); c.lineTo(214, 32); c.fill(); c.fillStyle = '#dedede'; c.beginPath(); c.moveTo(76, 26); c.lineTo(128, 8); c.lineTo(180, 26); c.fill(); }
    sash(c, 74, 52, 108, 138, i + 1); box(c, '#fff', 54, 192, 148, 11); box(c, 'rgba(0,0,0,.22)', 54, 203, 148, 4); box(c, '#ededed', 66, 211, 124, 25); for (let k = 0; k < 8; k++) box(c, 'rgba(0,0,0,.14)', 74 + k * 14, 214, 6, 19);
  },
  (c, i) => { // the floors above it, plainer
    box(c, '#d6d6d6', 0, 0, 256, 256); box(c, 'rgba(255,255,255,.7)', 0, 244, 256, 6); box(c, 'rgba(0,0,0,.14)', 0, 250, 256, 3);
    box(c, '#f4f4f4', 62, 38, 132, 154); box(c, '#fff', 54, 28, 148, 10); box(c, 'rgba(0,0,0,.2)', 54, 38, 148, 3); box(c, '#fff', 116, 30, 24, 18);
    sash(c, 75, 48, 106, 138, i); box(c, '#fff', 56, 188, 144, 9); box(c, 'rgba(0,0,0,.2)', 56, 197, 144, 4);
  },
  (c, i) => { // brick with arches over the windows and bands of plaster
    courses(c, i); box(c, WHITE, 0, 244, 256, 8); box(c, 'rgba(0,0,0,.2)', 0, 252, 256, 3); box(c, WHITE, 0, 46, 44, 6); box(c, WHITE, 212, 46, 44, 6);
    sash(c, 73, 50, 110, 142, i); box(c, '#fff', 66, 34, 124, 20); arch(c, 'rgba(0,0,0,.3)', 64, 44, 128, 10, 24); for (let k = 0; k < 13; k++) box(c, 'rgba(0,0,0,.2)', 66 + k * 10, 26, 2, 24); box(c, WHITE, 116, 22, 24, 28); box(c, WHITE, 60, 192, 136, 9); box(c, 'rgba(0,0,0,.24)', 60, 201, 136, 4);
  },
];

/** Doors, shop windows and names; `wares` draws the window with that name into the square of 256 pixels at the origin. */
export const pictures = (wares: (c: Ctx, name: (typeof WARES)[number]) => void): ((c: Ctx, i: number) => void)[] => [
  (c, i) => { // a house door, a gate, the way into a yard, and the door of a shop
    if (i === 0) { box(c, '#8a8a8a', 0, 0, 256, 256); pane(c, 20, 10, 216, 56, 1); box(c, '#fff', 14, 66, 228, 10); for (const x of [14, 132]) { box(c, '#f0f0f0', x, 78, 110, 178); pane(c, x + 22, 92, 66, 76, x); box(c, 'rgba(0,0,0,.28)', x + 18, 184, 74, 56); box(c, '#fff', x + 22, 188, 66, 48); } box(c, '#d9b45a', 112, 162, 8, 22); }
    else if (i === 1) { box(c, '#777', 0, 0, 256, 256); for (const x of [6, 131]) { box(c, '#eee', x, 8, 119, 248); for (let k = 0; k < 7; k++) box(c, 'rgba(0,0,0,.22)', x + 8 + k * 16, 70, 3, 180); pane(c, x + 14, 16, 91, 42, x); box(c, 'rgba(0,0,0,.35)', x + 4, 62, 111, 5); box(c, 'rgba(0,0,0,.35)', x + 4, 158, 111, 5); } box(c, '#333', 118, 150, 20, 26); }
    else if (i === 2) { // plastered walls in the shade, and the light of the yard at the end
      box(c, '#4b4742', 0, 0, 256, 256); c.fillStyle = '#5b564f'; c.beginPath(); c.moveTo(0, 0); c.lineTo(84, 70); c.lineTo(84, 196); c.lineTo(0, 256); c.fill(); c.fillStyle = '#3c3935'; c.beginPath(); c.moveTo(256, 0); c.lineTo(172, 70); c.lineTo(172, 196); c.lineTo(256, 256); c.fill();
      c.fillStyle = '#6a655c'; c.beginPath(); c.moveTo(0, 256); c.lineTo(84, 196); c.lineTo(172, 196); c.lineTo(256, 256); c.fill(); box(c, '#cfcab6', 84, 70, 88, 126); box(c, '#6f8a4e', 84, 128, 88, 68); box(c, '#b9b19c', 100, 150, 56, 46); box(c, '#8d6f52', 84, 92, 30, 60); box(c, '#565049', 84, 66, 88, 8); }
    else { box(c, '#fff', 0, 0, 256, 256); pane(c, 18, 14, 220, 44, 2); pane(c, 18, 72, 220, 172, 3); box(c, '#fff', 196, 120, 8, 74); box(c, 'rgba(0,0,0,.5)', 204, 120, 3, 74); box(c, 'rgba(255,240,205,.7)', 40, 104, 54, 40); }
  },
  ...[0, 1, 2].map((k) => (c: Ctx, i: number): void => wares(c, WARES[k * 4 + i])),
  ...[0, 1].map((k) => (c: Ctx, i: number): void => { // four names under each other
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let r = 0; r < 4; r++) { const n = k * 16 + i * 4 + r, text = SIGNS_OF[n]; c.fillStyle = n < LIGHT ? WHITE : '#262626'; c.font = FACES[(n * 7) % 4]; const w = c.measureText(text).width; c.save(); c.translate(128, r * 64 + 33); c.scale(Math.min(1, 236 / w), 1); c.fillText(text, 0, 0); c.restore(); }
  }),
];

/** Kinds of pieces: a shop, a door, a gate, the open way into a yard, and the door of a garage. */
export const PIECE = { shop: 1, door: 2, gate: 3, yard: 4, garage: 5 } as const;
export type Piece = [kind: number, x0: number, z0: number, x1: number, z1: number, css: string, wares?: number, sign?: number, cloth?: string];

/** Draws one piece. `height` is the ground, `wall` the colour of the house there. */
export function streetfront(out: Mesher, [kind, x0, z0, x1, z1, css, wares = 0, sign = -1, cloth]: Piece, height: (x: number, z: number) => number, wall: RGB): void {
  // From left to right as one sees it from the street.
  const l = Math.hypot(x1 - x0, z1 - z0); if (l < 0.8) return;
  const ux = (x0 - x1) / l, uz = (z0 - z1) / l, nx = -uz, nz = ux, at = (s: number, y: number, o: number): Vec => [x1 + ux * s + nx * o, y, z1 + uz * s + nz * o];
  const ends = [height(x0 + nx * 0.4, z0 + nz * 0.4), height(x1 + nx * 0.4, z1 + nz * 0.4)], foot = Math.min(...ends) - 0.2, g = Math.max(...ends), paint = rgb(css), dark = rgb(css, 0.62), white: RGB = [255, 255, 255];
  const sheet = (s0: number, s1: number, a: number, b: number, o: number, c: RGB, layer = PLAIN, uv?: readonly [number, number, number, number]): void => out.quad(at(s0, a, o), at(s1, a, o), at(s1, b, o), at(s0, b, o), c, layer, uv);
  const flat = (s0: number, s1: number, y: number, o0: number, o1: number, c: RGB, up = true): void => (up ? out.quad(at(s0, y, o1), at(s1, y, o1), at(s1, y, o0), at(s0, y, o0), c, TOP) : out.quad(at(s0, y, o0), at(s1, y, o0), at(s1, y, o1), at(s0, y, o1), c, PLAIN));
  const side = (s: number, a: number, b: number, o0: number, o1: number, c: RGB, left: boolean): void => (left ? out.quad(at(s, a, o0), at(s, a, o1), at(s, b, o1), at(s, b, o0), c, PLAIN) : out.quad(at(s, a, o1), at(s, a, o0), at(s, b, o0), at(s, b, o1), c, PLAIN));
  const post = (s0: number, s1: number, a: number, b: number, o: number, c: RGB): void => { sheet(s0, s1, a, b, o, c); side(s0, a, b, 0, o, c, true); side(s1, a, b, 0, o, c, false); };
  const cell = (layer: number, i: number): [number, readonly [number, number, number, number]] => [layer + (i >> 2), [(i % 4) / 4 + 0.002, 0.004, (i % 4) / 4 + 0.248, 0.996]];

  if (kind === PIECE.garage) {
    const w = Math.min(l - 0.24, 2.5), a = (l - w) / 2, c = (l + w) / 2, h = g + 2.05; sheet(a - 0.1, c + 0.1, foot, h + 0.1, 0.02, rgb('#d9d6cc')); sheet(a, c, foot, h, 0.04, paint);
    for (let k = 1; k < 4; k++) sheet(a, c, g + (k * 2.05) / 4 - 0.02, g + (k * 2.05) / 4 + 0.02, 0.05, dark); return;
  }
  if (kind !== PIECE.shop) {
    const w = Math.min(l - 0.3, kind === PIECE.door ? 1.5 : 2.7), a = (l - w) / 2, c = (l + w) / 2, h = g + (kind === PIECE.door ? 2.95 : 3.2), e0 = Math.max(0, a - 0.32), e1 = Math.min(l, c + 0.32);
    sheet(0, l, foot, h + 0.45, 0.02, wall); // over the windows of the wall's picture
    sheet(a, c, foot, h, 0.035, kind === PIECE.yard ? white : paint, ...cell(DOORS, kind === PIECE.door ? 0 : kind === PIECE.gate ? 1 : 2));
    const trim = rgb('#d9d4c8'); post(Math.max(0, a - 0.2), a, foot, h, 0.13, trim); post(c, Math.min(l, c + 0.2), foot, h, 0.13, trim);
    sheet(e0, e1, h, h + 0.3, 0.2, trim); flat(e0, e1, h, 0, 0.2, dark, false); flat(e0, e1, h + 0.3, 0, 0.2, trim); side(e0, h, h + 0.3, 0, 0.2, trim, true); side(e1, h, h + 0.3, 0, 0.2, trim, false);
    if (kind === PIECE.door) { sheet(a - 0.1, c + 0.1, foot, g + 0.14, 0.38, rgb('#a9a59d')); flat(a - 0.1, c + 0.1, g + 0.14, 0, 0.38, rgb('#b4b0a8')); side(a - 0.1, foot, g + 0.14, 0, 0.38, rgb('#8f8b84'), true); side(c + 0.1, foot, g + 0.14, 0, 0.38, rgb('#8f8b84'), false); }
    return;
  }
  const n = Math.max(1, Math.round(l / 2.6)), pitch = l / n, half = 0.17, D = 0.2, sill = g + 0.48, head = g + 2.95, top = g + 3.72, door = n < 2 ? -1 : (wares + Math.round(x0)) % n;
  for (let i = 0; i <= n; i++) { const s = i * pitch; post(Math.max(0, s - half), Math.min(l, s + half), foot, head, D, paint); }
  for (let i = 0; i < n; i++) {
    const a = i * pitch + half, c = (i + 1) * pitch - half, open = i === door || n === 1, m = n === 1 ? Math.min(c, a + 0.95) : c;
    if (open) sheet(a, m, foot, head, 0.03, paint, ...cell(DOORS, 3));
    if (open && m >= c) continue;
    const from = open ? m : a; sheet(from, c, foot, sill, D - 0.05, dark); flat(from, c, sill, 0, D - 0.05, paint); sheet(from, c, sill, head, 0.035, white, ...cell(SHOPS, (wares + (i % 3 === 2 ? 11 - wares : 0)) % 12));
  }
  const board = sign >= LIGHT ? rgb('#e9e4d6') : paint; sheet(0, l, head, top, D + 0.06, board); flat(0, l, head, 0, D + 0.06, dark, false); flat(0, l, top, 0, D + 0.12, paint); side(0, head, top, 0, D + 0.06, board, true); side(l, head, top, 0, D + 0.06, board, false); sheet(0, l, top - 0.1, top, D + 0.12, paint);
  if (sign >= 0) { const w = Math.min(l - 0.3, 2.5), high = w / 4, y = (head + top - 0.1) / 2, k = sign % 16; sheet((l - w) / 2, (l + w) / 2, y - high / 2, y + high / 2, D + 0.075, board, SIGNS + (sign >> 4), [(k >> 2) / 4 + 0.004, 1 - ((k % 4) + 0.96) / 4, (k >> 2) / 4 + 0.246, 1 - ((k % 4) + 0.04) / 4]); }
  if (!cloth) return;
  const c = rgb(cloth), under = rgb(cloth, 0.5), y1 = head + 0.02, y0 = y1 - 0.62, o = 1.25; // out over the pavement, with a hanging edge
  out.quad(at(0.05, y0, o), at(l - 0.05, y0, o), at(l - 0.05, y1, D + 0.07), at(0.05, y1, D + 0.07), c, PLAIN); out.quad(at(0.05, y1 - 0.03, D + 0.07), at(l - 0.05, y1 - 0.03, D + 0.07), at(l - 0.05, y0 - 0.03, o), at(0.05, y0 - 0.03, o), under, PLAIN);
  sheet(0.05, l - 0.05, y0 - 0.22, y0, o + 0.01, c); out.quad(at(l - 0.05, y0 - 0.22, o), at(0.05, y0 - 0.22, o), at(0.05, y0, o), at(l - 0.05, y0, o), under, PLAIN);
}

/** Doors of garages that fold up, in a wall of the house's colour: most are white, some as dark as the wall. */
export function garages(c: Ctx, i: number): void {
  box(c, '#e6e6e6', 0, 0, 256, 256); box(c, 'rgba(0,0,0,.3)', 17, 40, 222, 216); box(c, i === 2 ? '#9a9a9a' : WHITE, 22, 46, 212, 210);
  for (let y = 46; y < 250; y += 52) { box(c, 'rgba(0,0,0,.42)', 22, y + 49, 212, 4); for (const x of [30, 82, 134, 186]) { box(c, 'rgba(0,0,0,.2)', x, y + 10, 42, 3); box(c, 'rgba(0,0,0,.2)', x, y + 10, 3, 30); } }
  box(c, '#4a4d50', 116, 196, 24, 6); box(c, 'rgba(0,0,0,.4)', 17, 250, 222, 6);
}
