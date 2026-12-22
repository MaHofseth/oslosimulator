import { faces, type Face, type Point, type Rect } from '../../landmarks/builder';
import { DECAL, GLASS } from './textures';
import { Works, face, rect, type Hole, type Plan } from './kit';

/**
 * Nasjonalgalleriet (Heinrich Ernst and Adolf Schirmer, 1881, wings 1907 and 1924). v = 0 is the front towards
 * Universitetsgata, u = 85 the end towards Kristian Augusts gate, where the trams pass. Plan from OSM. Heights were
 * measured off photographs taken square on from both streets, to about a third of a metre.
 */
const G = 10.8, DEEP = 7.5;              // the street climbs from 9.9 at u = 0 to 11.6 at u = 85
const PLINTH = G + 3.3, LOW = [G + 4.5, G + 7.9], STRING = G + 9.5, HIGH = [G + 11.4, G + 14.9], FRIEZE = G + 16.9, ATTIC = G + 23.2;
const BODY: Rect = [0.95, 2, 83.95, 30.7], ENDS: Rect = [0, 8.6, 84.95, 24.1], SIDES: Rect = [27, 1, 58, 31.8], CENTRE: Rect = [34.75, 0, 50.15, 32.75];
/** The whole outline in order, for mouldings that follow every break in the walls. */
const OUTLINE: Plan = [[CENTRE[0], 0], [CENTRE[2], 0], [CENTRE[2], 1], [58, 1], [58, 2], [83.95, 2], [83.95, 8.6], [84.95, 8.6], [84.95, 24.1], [83.95, 24.1], [83.95, 30.7], [58, 30.7], [58, 31.8], [CENTRE[2], 31.8], [CENTRE[2], 32.75], [CENTRE[0], 32.75], [CENTRE[0], 31.8], [27, 31.8], [27, 30.7], [0.95, 30.7], [0.95, 24.1], [0, 24.1], [0, 8.6], [0.95, 8.6], [0.95, 2], [27, 2], [27, 1], [CENTRE[0], 1]];

const BRICK = '#fdeadb', STONE = '#bfb7a7', DARK = '#7a7167', GRANITE = '#b39c8a', GILT = '#ffdc9c', GILT2 = '#f3c67a', FELT = '#5a5c5e', BRONZE = '#4c5a52';

export function nasjonalgalleriet(): Works {
  const b = new Works();
  OUTLINE.forEach((a, i) => {
    const f = face(a, OUTLINE[(i + 1) % OUTLINE.length]);
    walls(b, f, Math.abs(f.dv) > 0.5 ? (f.len > 10 ? 'end' : 'plain') : f.len > 20 ? 'wing' : f.len > 10 ? 'centre' : f.len > 2 ? 'side' : 'plain', f.du > 0);
  });
  // Mouldings: two dark courses between the storeys, and the gilt cornice that carries the building.
  b.belt(OUTLINE, PLINTH - 0.25, PLINTH + 0.1, 0.22, DARK); b.belt(OUTLINE, PLINTH + 0.1, PLINTH + 0.4, 0.14, GRANITE);
  b.belt(OUTLINE, STRING - 0.35, STRING + 0.1, 0.24, DARK); b.belt(OUTLINE, STRING + 1.2, STRING + 1.42, 0.12, DARK);
  b.belt(OUTLINE, FRIEZE - 0.3, FRIEZE, 0.2, GILT2);
  const top = b.cornice(OUTLINE, FRIEZE + 1.5, [[0.3, 0.35], [0.55, 0.75], [0.35, 1], [0.35, 1.2]], GILT);
  for (const r of [BODY, SIDES, CENTRE, ENDS]) b.flat(r, top - 0.02, FELT);
  b.hip([BODY[0] + 3, 6, CENTRE[0] - 2, 27], top, top + 1.8, '#707a7f'); b.hip([CENTRE[2] + 2, 6, BODY[2] - 3, 27], top, top + 1.8, '#707a7f');
  for (const [u, v] of [[3, 26], [6, 5], [80, 25]]) { b.box('brick', [u - 0.7, v - 0.7, u + 0.7, v + 0.7], top, top + 1.9, BRICK, 1, false); b.box('stone', [u - 0.85, v - 0.85, u + 0.85, v + 0.85], top + 1.9, top + 2.15, GRANITE); }
  attic(b, top);
  stairs(b);
  for (const r of [BODY, SIDES, CENTRE, ENDS]) b.block(r, DEEP, top);
  return b;
}

function walls(b: Works, f: Face, kind: 'wing' | 'centre' | 'side' | 'end' | 'plain', front: boolean): void {
  const holes: Hole[] = [], base: Hole[] = [], m = f.len / 2;
  const tall = (x: number, [y0, y1]: number[], w = 1.95): void => {
    const o: Hole = { x, w, y0, y1, depth: 0.35, rise: w / 2, fill: GLASS.gallery };
    holes.push(o);
    // Rough voussoirs around the head on stone imposts, and a panel with a rosette under the sill.
    b.hood('stone', f, o, 0.42, 0.1, STONE);
    for (const s of [-1, 1]) b.slab('stone', f, x + s * (w / 2 + 0.24) - 0.3, x + s * (w / 2 + 0.24) + 0.3, y1 - w / 2 - 0.35, y1 - w / 2, 0, 0.14, STONE, 0.9);
    b.slab('stone', f, x - w / 2 - 0.25, x + w / 2 + 0.25, y0 - 0.18, y0, 0, 0.2, STONE);
    b.panel('decal', f, x - w / 2 - 0.1, x + w / 2 + 0.1, y0 - 0.85, y0 - 0.18, 0.04, '#ffffff', 1, DECAL.rosette);
  };
  const cellar = (x: number): void => { base.push({ x, w: 1.5, y0: G + 1.3, y1: G + 2.5, depth: 0.25, fill: GLASS.grate }); };
  const ring = (x: number): void => { b.panel('decal', f, x - 1.05, x + 1.05, G + 12.2, G + 14.3, 0.05, '#ffffff', 1, DECAL.ring); };
  if (kind === 'wing') for (let i = 0; i < 5; i++) { const x = m + (i - 2) * 5.1; tall(x, LOW); tall(x, HIGH); cellar(x); }
  if (kind === 'centre') for (const d of [-4.15, 0, 4.15]) {
    tall(m + d, HIGH);
    if (d || !front) { tall(m + d, LOW); cellar(m + d); } else door(b, f, m, holes);
  }
  if (kind === 'side') { tall(m, LOW); ring(m); cellar(m); }
  if (kind === 'end') {
    for (const d of [-4.6, 0, 4.6]) { tall(m + d, LOW); cellar(m + d); }
    b.trim(f, { x: m, w: 10.4, y0: HIGH[0] + 0.3, y1: HIGH[1] - 0.1, depth: 0 }, 0.3, DARK); b.panel('brick', f, m - 5.2, m + 5.2, HIGH[0] + 0.3, HIGH[1] - 0.1, 0.02, BRICK, 0.84);
  }
  b.pierce('stone', f, 0, f.len, DEEP, PLINTH, GRANITE, base);
  b.pierce('brick', f, 0, f.len, PLINTH, FRIEZE + 1.5, BRICK, holes);
  b.strip(f, 0, f.len, FRIEZE, FRIEZE + 1.5, 0.03, DECAL.gilt, 5.5);
  if (f.len < 2) return;
  for (const x of kind === 'centre' ? [0.12, f.len - 0.12] : []) b.post(...spot(b, f, x, 0.12), G, FRIEZE, 0.06, '#4a3d35', 5);
}
const spot = (b: Works, f: Face, x: number, out: number): [number, number] => { const p = b.at(f, x, 0, out); return [p[0], p[2]]; };

/** The main door in a dark portal with a round head and a keystone. */
function door(b: Works, f: Face, m: number, holes: Hole[]): void {
  const o: Hole = { x: m, w: 2, y0: PLINTH + 0.1, y1: G + 8, depth: 0.7, rise: 1, fill: GLASS.oak, shade: 0.6 };
  holes.push(o);
  b.hood('stone', f, { ...o, w: 2.1, y1: o.y1 + 0.05, rise: 1.05 }, 0.75, 0.4, DARK, PLINTH + 0.1, 1.05);
  b.hood('stone', f, { ...o, w: 3.4, y1: o.y1 + 0.75, rise: 1.7 }, 0.2, 0.55, DARK);
  b.slab('stone', f, m - 0.3, m + 0.3, o.y1 - 0.15, o.y1 + 1.1, 0.3, 0.65, DARK);
  for (const s of [-1, 1]) { b.slab('stone', f, m + s * 1.45 - 0.5, m + s * 1.45 + 0.5, o.y1 - 1.4, o.y1 - 1, 0, 0.55, DARK); b.slab('stone', f, m + s * 1.45 - 0.55, m + s * 1.45 + 0.55, PLINTH + 0.1, PLINTH + 0.9, 0, 0.55, DARK); }
}

/** The raised middle with its row of small gilt arches, and a winged beast on each corner. */
function attic(b: Works, y: number): void {
  const r: Rect = [CENTRE[0] + 0.6, 0.9, CENTRE[2] - 0.6, CENTRE[3] - 0.9];
  for (const [i, f] of faces(r).entries()) {
    const holes: Hole[] = i % 2 ? [] : Array.from({ length: 7 }, (_, k) => ({ x: f.len / 2 + (k - 3) * 1.3, w: 1, y0: y + 0.75, y1: y + 2, depth: 0.22, rise: 0.5, fill: 'yellow' as const }));
    b.pierce('brick', f, 0, f.len, y, ATTIC, BRICK, holes);
    for (const o of holes) { b.hood('stone', f, o, 0.14, 0.06, GILT); b.panel('stone', f, o.x - 0.5, o.x + 0.5, o.y0, o.y1, -0.2, GILT2, 1, [0.3, 0.4, 0.3, 0.4]); }
  }
  const top = b.cornice(rect(r), ATTIC, [[0.25, 0.25], [0.3, 0.55], [0.3, 0.8]], GILT);
  b.flat(r, top - 0.02, FELT);
  for (const u of [r[0] + 0.9, r[2] - 0.9]) for (const [v, way] of [[r[1] + 0.8, -1], [r[3] - 0.8, 1]] as const) beast(b, [u, top, v], way, u < 42 ? -1 : 1);
  b.block(r, y, top);
}

/** Griffin sitting up on a block, wings spread back. */
function beast(b: Works, [u, y, v]: Point, way: number, out: number): void {
  const css = '#b9bbb2';
  b.box('stone', [u - 0.75, v - 0.55, u + 0.75, v + 0.55], y, y + 0.3, DARK);
  b.egg([u - out * 0.3, y + 0.75, v], [0.5, 0.42, 0.34], css, 0, 8);
  b.tube([{ p: [u - out * 0.1, y + 0.8, v], r: 0.32 }, { p: [u + out * 0.28, y + 1.35, v], r: 0.26 }, { p: [u + out * 0.35, y + 1.75, v], r: 0.16 }], css, 7);
  b.egg([u + out * 0.45, y + 1.9, v], [0.26, 0.17, 0.15], css, 0, 6);
  for (const s of [-1, 1]) {
    b.tube([{ p: [u + out * 0.35, y + 1.2, v + s * 0.16], r: 0.09 }, { p: [u + out * 0.5, y + 0.3, v + s * 0.18], r: 0.07 }], css, 5);
    for (let i = 0; i < 3; i++) b.tube([{ p: [u, y + 1.25, v + s * 0.2], r: 0.12 }, { p: [u - out * (0.4 + i * 0.2), y + 1.9 - i * 0.1, v + s * 0.4], r: 0.16, r2: 0.05 }, { p: [u - out * (0.7 + i * 0.28), y + 2.35 - i * 0.35, v + s * 0.45 + way * 0.05], r: 0.05, r2: 0.02 }], css, 5);
  }
}

/** Terrace in front of the door with a flight of stairs along the wall on each side, and rose bushes on it towards the street. */
function stairs(b: Works): void {
  const m = (CENTRE[0] + CENTRE[2]) / 2, deep = -3.5, wide = 3.9, ground = (s: number) => G + (s < 0 ? -0.1 : 0.35), css = '#8f7b6c';
  b.box('stone', [m - wide, deep, m + wide, 0], DEEP, PLINTH, css);
  b.box('stone', [m - wide, deep, m + wide, deep + 0.5], PLINTH, PLINTH + 0.75, css, 1, false);
  b.box('stone', [m - wide - 0.1, deep - 0.12, m + wide + 0.1, deep + 0.62], PLINTH + 0.75, PLINTH + 1, DARK);
  for (const u of [m - wide - 0.2, m + wide - 0.7]) { b.box('stone', [u, deep - 0.2, u + 0.9, deep + 0.75], PLINTH, PLINTH + 1.15, css, 1, false); b.box('stone', [u - 0.1, deep - 0.3, u + 1, deep + 0.85], PLINTH + 1.15, PLINTH + 1.4, DARK); }
  const face0: Face = { u: 0, v: deep, du: 1, dv: 0, len: 85 };
  b.panel('stone', face0, m - 0.9, m + 0.9, G + 0.3, PLINTH - 0.4, 0.04, '#8a4a2c'); // rusted gate under the terrace
  b.flights.push({ foot: [[m - wide, PLINTH, deep + 0.5], [m + wide, PLINTH, deep + 0.5]], head: [[m - wide, PLINTH, 0], [m + wide, PLINTH, 0]], n: 1 }); // the terrace, to stand on
  for (const s of [-1, 1]) {
    const y0 = ground(s), n = 17, run = 5.4;
    b.flights.push({ foot: [[m + s * (wide + run), y0, deep + 0.9], [m + s * (wide + run), y0, -0.3]], head: [[m + s * wide, y0 + (n * (PLINTH - y0)) / (n + 1), deep + 0.9], [m + s * wide, y0 + (n * (PLINTH - y0)) / (n + 1), -0.3]], n });
    for (let i = 0; i < n; i++) {
      const a = m + s * (wide + (run * i) / n), z = m + s * (wide + (run * (i + 1)) / n), h = PLINTH - ((PLINTH - y0) * (i + 1)) / (n + 1);
      b.box('stone', [Math.min(a, z), deep + 0.9, Math.max(a, z), -0.3], y0 - 1.5, h, css, 0.95, false);
    }
    // Cheek wall towards the street, stepping down with big blocks, and a thin rail along the wall.
    for (let i = 0; i < 3; i++) { const a = m + s * (wide + 0.5 + i * 1.75), z = a + s * 1.75, h = PLINTH + 0.2 - i * 0.95; b.box('stone', [Math.min(a, z), deep, Math.max(a, z), deep + 0.9], y0 - 1.5, h, css, 1, false); b.box('stone', [Math.min(a, z) - 0.06, deep - 0.1, Math.max(a, z) + 0.06, deep + 1], h, h + 0.2, DARK); }
    b.tube([{ p: [m + s * (wide + 0.2), PLINTH + 0.95, -0.55], r: 0.03 }, { p: [m + s * (wide + run), y0 + 1, -0.55], r: 0.03 }], '#2b2a29', 4);
    for (let i = 0; i < 11; i++) { const u = m + s * (1.6 + i * 0.8 + (i % 3) * 0.15), y = y0 + 0.35 + (i % 2) * 0.45; b.egg([u, y, deep - 0.75], [0.65, 0.75 - i * 0.03, 0.5], i % 3 ? '#4d6b36' : '#587a3e', i, 6); if (i % 2) b.egg([u + 0.2, y + 0.45, deep - 1.1], [0.12, 0.1, 0.1], '#f3e9ea', 0, 4); }
    b.block([Math.min(m, m + s * 9.3), deep, Math.max(m, m + s * 9.3), 0], DEEP, PLINTH - 1);
  }
  // Lawn with a low stone edge along each wing, and the bronzes that stand there.
  for (const [a, z, y] of [[3, 28, 10.05], [62, 82, 11.4]]) { b.box('stone', [a, -1.9, z, 0.9], y - 1.5, y + 0.12, '#6c8a48', 1, false); for (let i = 0; i < Math.floor((z - a) / 1.1); i++) b.egg([a + 0.8 + i * 1.1, y + 0.3, -0.2 + (i % 2) * 0.5], [0.6, 0.45, 0.55], i % 3 ? '#4d6b36' : '#5d7d42', i, 6); }
  bronze(b, 6.5, -2.4, 10.05); bronze(b, 18, -2.4, 10.3);
}

function bronze(b: Works, u: number, v: number, y: number): void {
  b.box('stone', [u - 0.6, v - 0.6, u + 0.6, v + 0.6], y - 0.8, y + 0.75, GRANITE);
  b.tube([{ p: [u - 0.1, y + 0.75, v], r: 0.28, r2: 0.22 }, { p: [u, y + 1.5, v], r: 0.24, r2: 0.2 }, { p: [u + 0.04, y + 2.05, v], r: 0.27, r2: 0.17 }, { p: [u + 0.06, y + 2.25, v], r: 0.08 }], BRONZE, 7);
  b.egg([u + 0.08, y + 2.4, v - 0.03], [0.12, 0.15, 0.13], BRONZE, 0, 6);
  for (const s of [-1, 1]) b.tube([{ p: [u + s * 0.24, y + 2, v], r: 0.08 }, { p: [u + s * 0.33, y + 1.65, v - 0.12], r: 0.07 }, { p: [u + s * 0.05, y + 1.75, v - 0.3], r: 0.05 }], BRONZE, 5);
}
