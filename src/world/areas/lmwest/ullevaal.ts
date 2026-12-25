import type { Cell, Face, Point } from '../../landmarks/builder';
import { PLAIN, face, walls, type Plan } from '../../jernbanetorget/kit';
import { ngon } from '../stortorvet/kit';
import { WINDOW } from '../stortorvet/textures';
import { Landmark, SIGN } from './kit';
import { ULLEVAAL } from './plan';

/**
 * Ullevaal stadion: four stands under one flat roof that rises a little inwards, its western end round and dark, the long north side of glass
 * between two pale stair towers, and on the west two tall concrete houses with the name in blue light. The outline is OpenStreetMap's, the
 * heights of the roof the survey's; floors, glass and colours are from photographs, and how the seats are divided is a guess.
 */
const G = ULLEVAAL.ground, EAVES = 115.7, RIM = 118.3, LIP = 120.4, PALE = '#c9c8c2', LIGHT = '#eceff0', DARK = '#4a4f54', STEEL = '#9aa2a8', SOFFIT = '#b9d0ff', PANE: Cell = [0.65, 0.775, 0.73, 0.9];
/** The outside, counter-clockwise from the middle of the east side. */
export const OUT: Plan = [
  [95.9, 0], [95.8, 27.6], [95.8, 34.9], [94.4, 45.4], [90.6, 54.8], [86.4, 60.1], [82, 64.9], [74.3, 70.1], [66.4, 73.2], [57.1, 74.4], [40, 74.5], [20, 74.6], [0, 74.6], [-20, 74.7], [-40, 74.7], [-54.9, 76.4], [-66.2, 75.1], [-75.9, 71.1],
  [-84.5, 64.1], [-90.7, 55.9], [-94.6, 45.9], [-95.9, 34.6], [-95.7, 16], [-95.7, 0], [-95.7, -16], [-95.6, -36.3], [-94.4, -46.8], [-89.9, -56.5], [-83, -65.1], [-75.3, -71], [-64.6, -75.5], [-54.7, -79.8], [-36, -79.8], [-12, -79.8], [13.3, -79.8], [32.3, -71.9],
  [35.2, -68.6], [53.4, -68.6], [61.5, -67.4], [67.3, -65.2], [73.9, -61.1], [78.9, -56.6], [83.3, -51.4], [85.2, -37.3], [96, -37], [96, -18],
];
/** The opening over the pitch, with cut corners. */
const HOLE = { u0: -63.5, u1: 65.5, v0: -40.5, v1: 40.5, cut: 5 };

export function ullevaal(): Landmark {
  const m = new Landmark();
  roof(m); bowl(m); outside(m); towers(m); west(m); pitch(m);
  m.prism(OUT, G - 1, EAVES);
  return m;
}

const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
/** The spot on the edge of the opening, grown by `d`, that a spot of the outside looks at. */
function inner([u, v]: readonly [number, number], d = 0): [number, number] {
  const k = clamp(u, HOLE.u0 - d, HOLE.u1 + d), l = clamp(v, HOLE.v0 - d, HOLE.v1 + d), over = Math.abs(k - 1) + Math.abs(l) - (64.5 + d + 40.5 + d - HOLE.cut);
  return over > 0 ? [k - (Math.sign(k - 1) * over) / 2, l - (Math.sign(l) * over) / 2] : [k, l];
}

function roof(m: Landmark): void {
  OUT.forEach((a, i) => {
    const b = OUT[(i + 1) % OUT.length], c = inner(b), d = inner(a), dark = (a[0] + b[0]) / 2 < -58, css = dark ? '#6a7074' : LIGHT, k = 0.985 + 0.03 * (i % 2);
    const p = (q: readonly [number, number], y: number): Point => [q[0], y, q[1]], mid = (q: readonly [number, number], r: readonly [number, number], t: number): [number, number] => [q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t];
    // Three plates a side, as the roof is not quite a plane, with a dark joint at the first.
    const e = mid(a, d, 0.12), f = mid(b, c, 0.12);
    m.quad('top', p(a, RIM), p(b, RIM), p(f, RIM + 0.35), p(e, RIM + 0.35), css, PLAIN, k * 0.93); m.quad('top', p(e, RIM + 0.35), p(f, RIM + 0.35), p(c, LIP), p(d, LIP), css, PLAIN, k);
    m.rod(p(a, RIM + 0.05), p(d, LIP + 0.05), 0.14, dark ? '#4c5155' : '#b9bdbb');
    m.quad('stone', p(d, LIP - 1.3), p(c, LIP - 1.3), p(c, LIP), p(d, LIP), '#eceeea', PLAIN); m.quad('stone', p(a, RIM - 1.3), p(b, RIM - 1.3), p(c, LIP - 1.3), p(d, LIP - 1.3), SOFFIT, PLAIN, 2.4); // what lights it comes up from the ground and is brown: steel is not
    // The edge: a metal band, set back over the wall.
    const w = face(a, b); m.panel('stone', w, 0, w.len, EAVES, RIM - 0.4, -0.15, dark ? DARK : '#a9aeae', 1, PLAIN); m.slab('stone', w, 0, w.len, RIM - 0.45, RIM + 0.05, -0.2, 0.55, dark ? '#565c60' : '#e7e9e6');
  });
  // Floodlights along the inner edge of both long sides, and what holds the roof up.
  for (const s of [-1, 1]) for (let i = 0; i < 26; i++) { const u = -58 + i * 4.7; m.box('brick', [u - 0.8, s * 41 - 0.25, u + 0.8, s * 41 + 0.25], LIP - 0.95, LIP - 0.25, '#f2f4ee'); }
  OUT.forEach((a, i) => { if (i % 2) return; const d = inner(a, 16); m.post(d[0], d[1], G, RIM - 0.6, 0.28, STEEL, 7); });
}

/** Seats on all four sides, two tiers of rows with a passage between them. The corner in the south-east is cut deeper (`e`), for the outside steps in there. */
function bowl(m: Landmark): void {
  const n = 22, out = (i: number): number => 1.5 + i * 1.12 + (i > 11 ? 2 : 0), y = (i: number): number => G + 1.1 + i * 0.5 + (i > 11 ? 2.2 + (i - 11) * 0.12 : 0);
  const loop = (d: number): Plan => { const u0 = HOLE.u0 - d, u1 = HOLE.u1 + d, v0 = HOLE.v0 - d, v1 = HOLE.v1 + d, k = HOLE.cut + Math.max(0, d) * 0.95, e = Math.max(k, u1 - v0 - 121); return [[u0 + k, v0], [u1 - e, v0], [u1, v0 + e], [u1, v1 - k], [u1 - k, v1], [u0 + k, v1], [u0, v1 - k], [u0, v0 + k]]; };
  let last = loop(-1.2); last.forEach((a, i) => { const b = last[(i + 1) % 8]; m.quad('stone', [b[0], G, b[1]], [a[0], G, a[1]], [a[0], y(0), a[1]], [b[0], y(0), b[1]], '#e4e5e2', PLAIN); });
  for (let i = 0; i < n; i++) {
    const p = loop(out(i)), h = y(i);
    p.forEach((b, j) => { const c = p[(j + 1) % 8], a = last[j], d = last[(j + 1) % 8];
      m.quad('stone', [a[0], h, a[1]], [d[0], h, d[1]], [c[0], h, c[1]], [b[0], h, b[1]], i === 11 ? '#8f908d' : '#74777a', PLAIN);
      if (i < n - 1) m.quad('stone', [c[0], h, c[1]], [b[0], h, b[1]], [b[0], y(i + 1), b[1]], [c[0], y(i + 1), c[1]], i === 11 ? '#d9dad6' : (j + (i >> 2)) % 7 === 3 ? '#9c3335' : '#ab3c3d', PLAIN);
    });
    last = p;
  }
}

/** A length of glass in tall panes with thin dark bars between them. */
function strip(m: Landmark, f: Face, x0: number, x1: number, y0: number, y1: number, out: number, dark: boolean): void {
  const n = Math.max(1, Math.round((x1 - x0) / 1.55)), w = (x1 - x0) / n; m.panel('stone', f, x0, x1, y0, y1, out, '#2e3337', 1, PLAIN);
  for (let i = 0; i < n; i++) m.panel('glass', f, x0 + i * w + 0.05, x0 + (i + 1) * w - 0.05, y0 + 0.05, y1 - 0.05, out + 0.03, dark ? '#9aa6b0' : '#ffffff', 0.9 + 0.12 * (((i * 5 + Math.round(x0 + y0)) % 4) / 3), PANE);
}

/** Floors of glass between pale bands; the round west end is dark all the way up. */
function outside(m: Landmark): void {
  const floors = [[G - 1, G + 4.2], [G + 4.2, G + 8.3], [G + 8.3, G + 12.4], [G + 12.4, EAVES]];
  walls(OUT).forEach((f) => {
    const west = f.u < -58 && f.u + f.du * f.len < -56, north = f.v > 73.5 && !west, south = f.v < -68 && !west, bay = Math.max(1, Math.round(f.len / 4.6)), w = f.len / bay;
    floors.forEach(([y0, y1], j) => {
      const out = west ? [0, 0.7, 1.2, 0.5][j] : 0, sill = j ? 0.95 : 1.25, e = out * 0.2; // floors that stand out are so much longer that they meet at the corners
      if (west) { m.quad('stone', m.at(f, -e, y0, out), m.at(f, f.len + e, y0, out), m.at(f, f.len, y0, 0), m.at(f, 0, y0, 0), DARK, PLAIN, 0.7); m.panel('stone', f, 0, f.len, y0, y1, -0.3, '#23272b', 1, PLAIN); }
      m.panel('stone', f, -e, f.len + e, y0, y0 + sill, out, west ? '#3a3f44' : j % 2 ? LIGHT : PALE, 1, PLAIN);
      if (west) strip(m, f, -e, f.len + e, y0 + sill * (j ? 1 : 0.2), y1, out, true);
      else if (north || south || !j) for (let i = 0; i < bay; i++) { if (j) strip(m, f, i * w, (i + 1) * w, y0 + sill, y1, out, false); else m.panel('glass', f, i * w, (i + 1) * w, y0 + sill, y1, out, '#ffffff', 0.85, i % 5 === 2 ? WINDOW.entrance : WINDOW.shop); }
      else m.panel('stone', f, 0, f.len, y0 + sill, y1, out, PALE, 0.97, PLAIN);
      if (!west) for (let i = 0; i <= bay; i++) m.bar(f, Math.max(0, i * w - 0.13), Math.min(f.len, i * w + 0.13), y0 + sill, y1, 0, 0.16, north ? '#e4e6e3' : STEEL);
    });
    if (north || south) m.slab('stone', f, 0, f.len, G + 4, G + 4.35, 0, 2.4, '#8b9298');
  });
}

/** Round stair towers of pale concrete. */
function towers(m: Landmark): void {
  for (const [u, v, r, top] of [[-51.4, 76.2, 3.9, 117.2], [53.1, 75.8, 3.9, 117.2], [97.6, 31.6, 3, 116.4], [97.4, -33.3, 3.2, 116.4], [86.6, -43.6, 3.1, 116.4]]) {
    m.lathe('stone', [u, v], [[r, G - 1], [r, top], [r - 0.3, top], [r - 0.3, top - 0.4]], '#d5d2c8', 24); m.cap(ngon(u, v, r - 0.2, 16), top - 0.3, '#8b8e8c');
    for (let j = 1; j < 5; j++) m.lathe('stone', [u, v], [[r + 0.02, G + j * 3.8], [r + 0.02, G + j * 3.8 + 0.08]], '#a8a59c', 24);
    const a = Math.atan2(v - (Math.abs(v) > 70 ? 0 : v), u > 80 ? 1 : 0); m.lathe('glass', [u, v], [[r + 0.03, G + 2], [r + 0.03, top - 2]], '#8ea0ac', 3, a - 0.16, a + 0.16);
    m.prism(ngon(u, v, r, 10), G - 1, top);
  }
}

/** The two houses at the west entrance, each with a taller slab of concrete, dark glazed floors and the name standing upright on it. */
function west(m: Landmark): void {
  for (const v0 of [-43.8, 20]) {
    const south = v0 < 0, p: Plan = [[-111.9, v0], [-103.6, v0], [-103.6, v0 + 22.5], [-111.9, v0 + 22.5]], top = 115.4;
    walls(p).forEach((f, i) => {
      m.panel('stone', f, 0, f.len, G - 1, top, 0, PALE, i % 2 ? 1 : 0.96, PLAIN);
      if (i === 1) return;
      const a = i === 3 ? 3.2 : 1.2, b = f.len - a; // floors of dark glass, open at the top
      for (let j = 0; j < 4; j++) { const y = G + 4 + j * 3.35; strip(m, f, a, b, y, y + 2.5, 0.06, true); m.bar(f, a - 0.2, b + 0.2, y + 2.5, y + 2.85, 0, 0.3, '#5b6166'); }
      if (i === 3) m.panel('glass', f, a, b, G + 0.1, G + 3, 0.06, '#ffffff', 0.9, WINDOW.shop);
    });
    m.cap(p, top, '#8b8e8c'); m.belt(p, top - 0.5, top + 0.15, 0.12, LIGHT);
    // The slab through it, higher than the rest, and the bridge to the stadium.
    const s = south ? v0 + 7.4 : v0 + 14.6; m.box('stone', [-113.2, s, -95.6, s + 0.9], G - 1, 118.6, '#dad8d0');
    m.box('stone', [-103.6, s + 0.9, -95.6, s + 6.5], G + 8, top - 1, '#8d9499'); m.box('glass', [-103.7, s + 1.2, -95.6, s + 6.6], G + 9, top - 2, '#93a3ae');
    // ULLEVAAL STADION, reading downwards, lit from within.
    const mid = south ? v0 + 20 : v0 + 2.5, w = 0.75, x = -112.15, y0 = 100.7, y1 = 113.9;
    m.box('stone', [x + 0.02, mid - w - 0.35, x + 0.3, mid + w + 0.35], y0 - 0.5, y1 + 0.5, '#2a3040'); sign(m, x, mid + w, mid - w, y0, y1, SIGN.ullevaal);
    m.prism(p, G - 1, top);
  }
}
/** The sheet's line of text turned a quarter, so that it reads from the top down for whoever looks along +u. */
function sign(m: Landmark, u: number, left: number, right: number, y0: number, y1: number, [a, b, c, d]: Cell): void {
  // As corners of the turned text: its start is at the top, and its foot to the left.
  const n = 8; for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, h = (t: number): number => y1 + (y0 - y1) * t, x = (t: number): number => a + (c - a) * t; m.quad('decal', [u, h(t0), left], [u, h(t1), left], [u, h(t1), right], [u, h(t0), right], '#a9c4ff', [x(t0), b, x(t1), d]); }
}

function pitch(m: Landmark): void {
  const y = G + 0.12, u = 55.3, v = 35.7, n = 14; m.quad('stone', [-62, y - 0.03, -39.5], [64, y - 0.03, -39.5], [64, y - 0.03, 39.5], [-62, y - 0.03, 39.5], '#4f7f3c', PLAIN);
  for (let i = 0; i < n; i++) m.quad('stone', [-u + (i / n) * 2 * u, y, -v], [-u + ((i + 1) / n) * 2 * u, y, -v], [-u + ((i + 1) / n) * 2 * u, y, v], [-u + (i / n) * 2 * u, y, v], i % 2 ? '#548a3e' : '#619848', PLAIN);
  const line = (u0: number, v0: number, u1: number, v1: number): void => m.quad('stone', [u0, y + 0.03, v0], [u1, y + 0.03, v0], [u1, y + 0.03, v1], [u0, y + 0.03, v1], '#f1f3ee', PLAIN), w = 0.13;
  const box = (a: number, b: number, c: number, d: number): void => { line(a, b, c, b + w); line(a, d - w, c, d); line(a, b, a + w, d); line(c - w, b, c, d); };
  box(-u, -v, u, v); line(-w / 2, -v, w / 2, v); for (const s of [-1, 1]) { const a = s * u, e = s * (u - 16.5), g = s * (u - 5.5); box(Math.min(a, e), -20.2, Math.max(a, e), 20.2); box(Math.min(a, g), -9.2, Math.max(a, g), 9.2); for (const t of [-3.66, 3.66]) m.post(s * u, t, y, y + 2.44, 0.06, '#ffffff'); m.rod([s * u, y + 2.44, -3.66], [s * u, y + 2.44, 3.66], 0.06, '#ffffff'); }
  for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2, b = ((i + 1) / 32) * Math.PI * 2, q = (r: number, t: number): Point => [Math.cos(t) * r, y + 0.03, Math.sin(t) * r]; m.quad('stone', q(9.15, a), q(9.15, b), q(9.02, b), q(9.02, a), '#f1f3ee', PLAIN); }
}
