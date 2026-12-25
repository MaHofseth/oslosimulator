import { BRICKWORK, FLOORS, NINETIES } from './streetfront';

/**
 * Pictures of more kinds of ordinary house fronts, as extra layers of the façade texture in materials.ts. Like the first ones each is four
 * bays wide and one floor high, 256 pixels a bay; white takes the colour of the house, `WHITE` stays white on every house, and only panes may be bluish.
 */
const WHITE = '#d8ffd8'; // greenish here, so that the material can tell it from the wall
type Ctx = CanvasRenderingContext2D;

/** Kinds of fronts a house in the map may ask for (`f` in src/map.ts). `bay` and `floor` are in metres, `layer` counts as in buildings.ts, and `tone` is how light the walls are painted, so that mouldings can be lighter. */
export const FRONTS: Record<number, { layer: number; bay: number; floor: number; tone: number; shop: number; /** Other pictures for the ground floor and the one above it. */ foot?: number; first?: number }> = {
  1: { layer: 5, bay: 3, floor: 2.95, tone: 1, shop: 3.9 }, // brick or plaster of the 1930s to the 1950s
  2: { layer: 6, bay: 3.2, floor: 3.5, tone: 1, shop: 3.9 }, // long bands of windows
  3: { layer: 7, bay: 3.8, floor: 4.1, tone: 1, shop: 4.2 }, // factory
  4: { layer: 8, bay: 2.6, floor: 3.6, tone: 0.84, shop: 4.4 }, // apartment house of about 1890
  5: { layer: 9, bay: 2.8, floor: 2.9, tone: 0.9, shop: 3.4 }, // boards
  6: { layer: 10, bay: 3, floor: 3, tone: 1, shop: 3.8 }, // of our own time
  7: { layer: 5, bay: 2.7, floor: 4.1, tone: 1, shop: 4.2 }, // school, with the windows of 1 but higher
  8: { layer: 7, bay: 4.6, floor: 9, tone: 1, shop: 9 }, // church, with the windows of 3
  9: NINETIES, // plastered apartment house of the 1880s and 1890s, whose floors differ
  10: BRICKWORK, // the same in brick
  11: { layer: 5, bay: 2.9, floor: 3.45, tone: 1, shop: 3.9 }, // the same from its yard, and houses that stand in one
  12: { layer: 15, bay: 3.2, floor: 3.9, tone: 0.84, shop: 4.4 }, // commercial house of stone, about 1900 to 1930
  13: { layer: 16, bay: 2.4, floor: 3.4, tone: 1, shop: 3.9 }, // office with a grid of concrete or stone, 1950s to 1970s
  14: { layer: 18, bay: 2.6, floor: 3.3, tone: 0.9, shop: 3.5 }, // low plastered house of before 1850, with small panes
  15: { layer: 17, bay: 3, floor: 3.6, tone: 1, shop: 3.9 }, // glass all over
};

/** Those of the pictures that are lit like offices in the evening, besides 6 and 7. */
export const WORK: readonly [number, number] = [15, 17];

function pane(c: Ctx, x: number, y: number, w: number, h: number, shade: number): void {
  const g = c.createLinearGradient(x, y, x + w * 0.4, y + h);
  g.addColorStop(0, ['#8fa5b2', '#748893', '#a3b4bd', '#687a85'][shade % 4]); g.addColorStop(1, '#3d4a53');
  c.fillStyle = g; c.fillRect(x, y, w, h);
}
const box = (c: Ctx, css: string, x: number, y: number, w: number, h: number): void => { c.fillStyle = css; c.fillRect(x, y, w, h); };
/** Window with its frame, `parts` lights side by side. */
function sash(c: Ctx, x: number, y: number, w: number, h: number, parts: number, shade: number, frame = WHITE, line = 7): void {
  box(c, 'rgba(0,0,0,.2)', x - 2, y + h, w + 4, 7); box(c, frame, x, y, w, h);
  const each = (w - line * (parts + 1)) / parts; for (let i = 0; i < parts; i++) pane(c, x + line + i * (each + line), y + line, each, h - line * 2, shade + i);
}
/** Courses of brick, too fine to be seen except from the pavement. */
function courses(c: Ctx, i: number): void { for (let k = 0; k < 43; k++) { box(c, 'rgba(0,0,0,.08)', 0, k * 6 + 2, 256, 1); for (let x = (k % 2) * 16 - (i % 2) * 6; x < 256; x += 32) box(c, 'rgba(0,0,0,.05)', x, k * 6 + 3, 2, 5); } }

export const PICTURES: ((c: Ctx, i: number) => void)[] = [
  (c, i) => { courses(c, i); if (i % 2) sash(c, 78, 58, 100, 116, 2, i); else sash(c, 42, 58, 172, 116, 3, i); box(c, 'rgba(0,0,0,.05)', 0, 250, 256, 6); },
  (c, i) => { courses(c, i); box(c, 'rgba(0,0,0,.22)', 0, 186, 256, 7); box(c, WHITE, 0, 62, 256, 124); pane(c, 0, 68, 122, 112, i); pane(c, 128, 68, 122, 112, i + 1); },
  (c, i) => { // windows with round heads and many small panes between piers
    courses(c, i); box(c, 'rgba(0,0,0,.14)', 0, 0, 6, 256); box(c, 'rgba(0,0,0,.14)', 0, 6, 256, 5);
    c.save(); c.beginPath(); c.moveTo(44, 214); c.lineTo(44, 84); c.quadraticCurveTo(128, 16, 212, 84); c.lineTo(212, 214); c.closePath(); c.fillStyle = 'rgba(0,0,0,.28)'; c.fill(); c.clip(); pane(c, 50, 40, 156, 168, i);
    for (let x = 50; x <= 206; x += 39) box(c, '#565d5f', x - 2, 30, 5, 180); for (let y = 72; y < 214; y += 34) box(c, '#565d5f', 48, y, 160, 4); c.restore(); box(c, 'rgba(0,0,0,.2)', 40, 212, 176, 7);
  },
  (c, i) => { // mouldings stand out lighter from the wall
    box(c, '#d6d6d6', 0, 0, 256, 256); box(c, '#fff', 0, 238, 256, 12); box(c, 'rgba(0,0,0,.16)', 0, 250, 256, 4);
    box(c, '#fff', 60, 44, 136, 190); box(c, 'rgba(0,0,0,.16)', 50, 40, 156, 5); box(c, '#fff', 48, 22, 160, 18); box(c, '#fff', 52, 222, 152, 12); box(c, 'rgba(0,0,0,.16)', 52, 234, 152, 4);
    if (!(i % 2)) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(48, 24); c.lineTo(128, 0); c.lineTo(208, 24); c.fill(); }
    box(c, WHITE, 76, 54, 104, 166); pane(c, 83, 61, 40, 44, i); pane(c, 133, 61, 40, 44, i + 1); pane(c, 83, 113, 40, 100, i + 2); pane(c, 133, 113, 40, 100, i + 3);
  },
  (c, i) => { // boards lying on each other
    box(c, '#e6e6e6', 0, 0, 256, 256); for (let y = 8; y < 256; y += 13) box(c, 'rgba(0,0,0,.13)', 0, y, 256, 2);
    if (i === 3) return; box(c, WHITE, 66, 50, 124, 150); box(c, 'rgba(0,0,0,.18)', 60, 200, 136, 6); pane(c, 80, 64, 44, 122, i); pane(c, 132, 64, 44, 122, i + 1); box(c, WHITE, 78, 100, 100, 6);
  },
  (c, i) => { courses(c, i); const x = [34, 120, 62, 24][i], w = [92, 92, 150, 110][i]; box(c, '#4a4d50', x - 5, 28, w + 10, 200); pane(c, x, 33, w, 190, i); box(c, '#4a4d50', x + w * 0.6, 33, 6, 190); if (i % 3 === 0) box(c, '#8d8d8b', x + w * 0.64, 33, w * 0.36, 190); },
  ...FLOORS, // plaster and brick of the 1880s and 1890s
  (c, i) => { // piers of cut stone from floor to floor, and between them wide windows over a panel
    box(c, '#d6d6d6', 0, 0, 256, 256); for (const x of [0, 218]) { box(c, '#f2f2f2', x, 0, 38, 256); box(c, 'rgba(0,0,0,.2)', x + 36, 0, 4, 256); for (let y = 20; y < 256; y += 43) box(c, 'rgba(0,0,0,.13)', x, y, 38, 2); } box(c, 'rgba(0,0,0,.24)', 214, 0, 4, 256);
    sash(c, 50, 36, 156, 150, 3, i, WHITE, 8); box(c, WHITE, 52, 80, 152, 7); box(c, 'rgba(0,0,0,.26)', 42, 28, 172, 7); box(c, '#fff', 44, 186, 168, 9); box(c, 'rgba(0,0,0,.24)', 44, 195, 168, 4);
    box(c, 'rgba(0,0,0,.1)', 58, 206, 140, 40); box(c, '#e6e6e6', 63, 210, 130, 32); if (i % 2) { c.fillStyle = 'rgba(0,0,0,.14)'; c.beginPath(); c.arc(128, 226, 11, 0, 7); c.fill(); }
  },
  (c, i) => { // a grid in relief, whose panes lie deep
    box(c, '#efefef', 0, 0, 256, 256); box(c, 'rgba(0,0,0,.36)', 24, 26, 208, 208); pane(c, 34, 44, 188, 128, i); box(c, '#5d6163', 34, 172, 188, 5); box(c, '#5d6163', 34, 44, 188, 4); box(c, '#5d6163', i % 2 ? 98 : 150, 44, 6, 130); box(c, 'rgba(255,255,255,.42)', 34, 178, 188, 52);
    box(c, '#fff', 0, 234, 256, 5); box(c, 'rgba(0,0,0,.12)', 0, 252, 256, 4); box(c, 'rgba(0,0,0,.1)', 0, 0, 3, 256); if (i === 2) box(c, 'rgba(236,240,230,.75)', 158, 48, 62, 60); // a blind
  },
  (c, i) => { // panes from slab to slab
    pane(c, 0, 0, 256, 196, i); pane(c, 128, 0, 128, 196, i + 1); box(c, '#8c8c8c', 0, 196, 256, 60); box(c, 'rgba(0,0,0,.25)', 0, 196, 256, 4); for (const x of [0, 125]) { box(c, '#d2d2d2', x, 0, 6, 256); box(c, 'rgba(0,0,0,.4)', x + 6, 0, 3, 256); } box(c, '#d2d2d2', 0, 40, 256, 4); if (i === 1) box(c, 'rgba(230,234,224,.6)', 8, 44, 116, 54);
  },
  (c, i) => { // smooth plaster round small panes
    box(c, '#e6e6e6', 0, 0, 256, 256); box(c, '#f8f8f8', 66, 40, 124, 156); box(c, 'rgba(0,0,0,.2)', 60, 196, 136, 6); box(c, '#fff', 58, 187, 140, 9); box(c, WHITE, 78, 52, 100, 134);
    for (const x of [84, 131]) for (const y of [58, 101, 144]) pane(c, x, y, 41, 37, i + y); box(c, 'rgba(0,0,0,.05)', 0, 252, 256, 4);
  },
];
