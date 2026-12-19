import { frame, type Face, type Opening } from '../../landmarks/builder';
import { grow, PLAIN, walls, type Plan } from '../../jernbanetorget/kit';
import { between, corners, facing, Model, row, type Placed, type Site } from './model';
import { DECAL, PANE } from './textures';

/*
 * The old railway yard by Rådhusplassen. Heights are metres above sea level; the street is at 2.8 by the sea and 8 at the
 * back of the museum. Plans are the OSM outlines turned into each building's frame (S); heights were measured off
 * photographs (P), to about half a metre.
 */

const SLATE = '#eceef0', PODIUM = 13.2, WING = 19.8, HALL = 21.2; // (P); OSM has 14 m over all
/** The National Museum (Kleihues + Schuwerk, 2022) seen from the tram: u runs along Dokkveien from Munkedamsveien to the stop. (S) */
const MUSEUM: Plan = [[0, 0], [127.5, 0], [130.6, 42.6], [81.6, 46], [83.8, 77.2], [84.9, 92.4], [88.6, 92.2], [92.1, 136.2], [84.5, 158.4], [10.5, 135.6], [10.3, 134.2]];
const COURTS: Plan[] = [[[52.2, 146], [61.8, 145.3], [62.3, 150.7], [52.4, 147.6]], [[75.4, 138.3], [84.2, 137.4], [80.4, 149.9], [76.1, 148.4]], [[86.8, 15.4], [114.8, 13.3], [115.7, 26.5], [87.8, 28.6]], [[43.8, 88.4], [52.8, 87.8], [53.7, 101], [44.8, 101.6]]];
/** Offices and library of the museum, and the Light Hall, 130 m long. From aerial photographs. (P) */
const OFFICES: Plan = [[0, 0], [27, 0], [37.2, 126], [9.7, 126]], LIGHT: Plan = [[54.3, 3], [80.6, 2.4], [90.4, 133.5], [64.8, 136]];

export function museum(site: Site): Placed {
  const b = new Model(), f = frame(site.p, 227), [, stop, yard, entry, , , plaza, front, back] = walls(MUSEUM);
  const dark = (x: number, w: number, y0: number, y1: number, depth = 0.45): Opening => ({ x, w, y0, y1, depth, fill: PANE.museum, shade: 0.7 });
  const deep = (x: number, w: number, y0: number, y1: number): Opening => ({ x, w, y0, y1, depth: 1.6, fill: PANE.recess, shade: 0.75 });

  // Along the rails: the office end, four storeys high, then the long podium.
  const office = between(MUSEUM[0], [27, 0]), low = between([27, 0], MUSEUM[1]);
  b.wall('brick', office, 0, 27, 1, WING, SLATE, [...row(2, 22.5, 7, 2.1, 16.2, 17.9, { fill: PANE.ribbon }), ...row(2, 11, 3, 2.1, 12.6, 14.3, { fill: PANE.ribbon }), dark(5.5, 7, 7.3, 10)]);
  b.wall('brick', low, 0, low.len, 1, PODIUM, SLATE, [dark(9.5, 13, 7.6, 10.4), dark(55, 1.3, 4, 7.4), dark(58.5, 1.3, 4, 7.4), dark(71, 2.2, 3.4, 6.2), dark(88, 1.3, 3, 6.4)]);
  for (const [x, w, y0, y1] of [[2, 4.6, 6, 12.4], [23, 2.6, 5.4, 11.6], [32, 2.4, 5, 10.4], [43, 2.2, 4.5, 10.8], [63, 2.4, 3.8, 9.6], [81, 3.4, 3.1, 12.2]]) b.sign(low, x, x + w, y0 - 2, y1, DECAL.ivy, 0.14);
  b.sign(office, 18.6, 22.4, 3.6, 13, DECAL.ivy, 0.14);

  // By the stop: the name, and a deep window under the roof.
  b.wall('brick', stop, 0, stop.len, 1, PODIUM, SLATE, [deep(32, 12.4, 9.2, 12.1)]);
  b.sign(stop, 2.2, 14.2, 10.4, 12.65, DECAL.museum, 0.16);

  // The yard behind the old station, with the main entrance under the Light Hall.
  b.wall('brick', yard, 0, yard.len, 1, PODIUM, SLATE, [dark(24, 19, 3.3, 6.4)]);
  b.wall('brick', entry, 0, entry.len, 1, PODIUM, SLATE, [dark(9, 14.5, 3.3, 7.2, 1), dark(23.5, 11, 8.4, 11.4)]);
  for (const i of [4, 5]) b.wall('brick', walls(MUSEUM)[i], 0, walls(MUSEUM)[i].len, 1, PODIUM, SLATE);
  b.wall('brick', plaza, 0, plaza.len, 1, PODIUM, SLATE, [dark(13, 17, 3.7, 6.6), dark(36, 1.6, 4, 6.7), dark(40, 1.6, 4.1, 6.8)]);
  b.wall('brick', front, 0, front.len, 1, PODIUM, SLATE, [deep(9.2, 13.4, 8.6, 11.8)]);
  b.sign(front, 18.6, 21.6, 9.6, 12.3, DECAL.logo, 0.16);
  b.wall('brick', back, 0, back.len, 1, PODIUM, SLATE, [dark(14, 7, 8, 10.6), dark(44, 1.4, 6.4, 9.4), dark(60, 9, 8.6, 11.2)]);
  b.wall('brick', walls(MUSEUM)[9], 0, walls(MUSEUM)[9].len, 1, PODIUM, SLATE);

  // Offices: rows of windows between narrow piers on Munkedamsveien.
  const [, inside, end, street] = walls(OFFICES), rows = (n: number, levels: number[]) => levels.flatMap((y) => row(3, 121, n, 1.9, y, y + 1.7, { fill: PANE.ribbon, depth: 0.22 }));
  b.wall('brick', { ...street, u: street.u + 0.3 }, 0, street.len, 3, WING, SLATE, rows(44, [9.1, 12.6, 16.2]));
  b.sign({ ...street, u: street.u + 0.3 }, 122, 125.6, 15.4, 18.6, DECAL.logo, 0.16);
  b.panel('brick', walls(MUSEUM)[10], 0, 8.4, 1, PODIUM, 0, SLATE);
  b.wall('brick', inside, 0, inside.len, PODIUM, WING, SLATE, rows(30, [16.2]));
  b.wall('brick', end, 0, end.len, PODIUM, WING, SLATE);

  // Roofs, and the marble and glass of the Light Hall.
  b.deck(MUSEUM, COURTS, PODIUM, '#8d8b84');
  for (const w of [low, ...walls(MUSEUM).slice(1, 10)]) b.slab('stone', w, 0, w.len, PODIUM - 0.02, PODIUM + 0.4, -0.3, 0.04, '#77766f');
  for (const c of COURTS) { const inner = [...c].reverse(); for (const w of walls(inner)) b.panel('brick', w, 0, w.len, 3.4, PODIUM, 0, SLATE, 0.8); b.cap(c, 3.5, '#8b8a85'); }
  b.cap(OFFICES, WING, '#77805a'); b.belt(OFFICES, WING - 0.02, WING + 0.35, 0.04, '#77766f');
  for (const w of walls(LIGHT)) { b.panel('yellow', w, 0, w.len, PODIUM + 0.35, HALL, 0, '#ffffff'); b.panel('stone', w, 0, w.len, PODIUM, PODIUM + 0.35, -0.2, '#4c4e4f'); }
  const [p0, p1, p2, p3] = LIGHT.map(([u, v]) => [u, PODIUM + 0.01, v] as const); b.quad('stone', p3, p2, p1, p0, '#6a6b69', PLAIN); // it reaches out over the entrance
  b.cap(LIGHT, HALL, '#b4b2aa'); b.belt(LIGHT, HALL - 0.1, HALL + 0.12, 0.05, '#d9dad6');

  b.prism(MUSEUM, 1, PODIUM); b.prism(OFFICES, PODIUM, WING); b.prism(LIGHT, PODIUM, HALL);
  return { kit: b, x: f.x, z: f.z, turn: f.turn };
}

const GROUND = 2.9, at = (h: number) => GROUND + h;
const PLASTER = '#fbf0cd', TRIM = '#fff8e2', SOCKEL = '#8d867b', ROOF = '#3f4246';
/** Vestbanestasjonen (Georg Andreas Bull, 1872). u = 0 is the middle of the front towards Rådhusplassen, u grows to the north. (S) */
const WINGS: { wall: [number, number][]; windows: number }[] = [
  { wall: [[-24.8, 21.2], [-11.1, 4.1]], windows: 7 }, { wall: [[11.1, 3.8], [27.2, 16.5]], windows: 7 }, { wall: [[27.2, 16.5], [20.6, 25.3]], windows: 3 },
  { wall: [[19.4, 24.4], [11.1, 34.6]], windows: 4 }, { wall: [[11.2, 39.7], [-9.8, 40]], windows: 6 }, { wall: [[-9.8, 40], [-10, 30.8]], windows: 3 }, { wall: [[-10, 30.8], [-15.4, 26.5]], windows: 2 }, { wall: [[-16.3, 27.7], [-24.8, 21.2]], windows: 3 },
];
const STATION: Plan = [[11.1, 34.6], [11.2, 39.7], [-9.8, 40], [-10, 30.8], [-15.4, 26.5], [-16.3, 27.7], [-24.8, 21.2], [-11.1, 4.1], [11.1, 3.8], [27.2, 16.5], [20.6, 25.3], [19.4, 24.4]];
const EAVES = 9.4;

export function peace(): Placed {
  const b = new Model(), front: Face = { u: -5.97, v: 0, du: 1, dv: 0, len: 11.94 }, m = front.len / 2, flat = (f: Face) => ({ stone: (y0: number, y1: number, out: number, css = TRIM) => b.slab('stone', f, 0, f.len, at(y0), at(y1), 0, out, css) });

  // The wings, two storeys of round-headed windows under a slate roof.
  for (const { wall: [p, q], windows } of WINGS) {
    const f = between(p, q), pad = f.len > 15 ? 1.2 : 0.8;
    b.wall('stone', f, 0, f.len, 1, at(EAVES), PLASTER, [...row(pad, f.len - pad, windows, 1.05, at(1.5), at(4), { fill: PANE.arch, arch: true }), ...row(pad, f.len - pad, windows, 1.05, at(5.8), at(7.9), { fill: PANE.arch, arch: true })]);
    for (let i = 0; i < windows; i++) for (const y of [3.47, 7.37]) b.archivolt('stone', f, pad + ((i + 0.5) * (f.len - 2 * pad)) / windows, at(y), 0.56, 0.2, 0.1, TRIM);
    const s = flat(f); s.stone(0, 0.6, 0.12, SOCKEL); s.stone(4.9, 5.2, 0.14); s.stone(EAVES - 1, EAVES - 0.4, 0.12); s.stone(EAVES - 0.4, EAVES, 0.5);
  }
  for (const f of walls(STATION)) if (f.len < 6) b.wall('stone', f, 0, f.len, 1, at(EAVES), PLASTER);
  const inner: Plan = [[7, 30], [6.5, 34], [-5, 34], [-5.5, 29], [-11, 24.5], [-13.5, 24], [-18.6, 20.6], [-10, 9.5], [9.8, 9], [21, 17.4], [19.6, 20], [16.6, 19.8]];
  b.slope(grow(STATION, 0.5), at(EAVES), inner, at(EAVES + 3.6), ROOF); b.cap(inner, at(EAVES + 3.6), ROOF);

  // Middle of the front: three doors, three pairs of windows in round fields, a gallery and the iron cresting.
  const door = [-3.55, 0, 3.55].map((x) => x + m), open: Opening[] = [];
  for (const x of door) {
    open.push({ x, w: 1.85, y0: at(0.35), y1: at(4.7), depth: 0.7, arch: true, fill: PANE.door });
    for (const d of [-0.64, 0.64]) open.push({ x: x + d, w: 0.92, y0: at(6.1), y1: at(8.75), depth: 0.35, arch: true, fill: PANE.arch });
    b.archivolt('stone', front, x, at(3.78), 0.98, 0.3, 0.14, TRIM);
    b.archivolt('stone', front, x, at(8.5), 1.45, 0.26, 0.2, TRIM);
    for (const d of [-1.58, 1.58]) b.slab('stone', front, x + d - 0.13, x + d + 0.13, at(5.95), at(8.5), 0, 0.2, TRIM);
    b.tube([{ p: [front.u + x, at(6.1), -0.02], r: 0.12 }, { p: [front.u + x, at(8.05), -0.02], r: 0.1 }], '#8b8577', 6);
    if (x === m) b.sign(front, x - 0.55, x + 0.55, at(8.9), at(10), DECAL.medal, 0.1); else b.sign(front, x - 0.5, x + 0.5, at(8.9), at(9.9), DECAL.rose, 0.08);
  }
  const bay = front.len / 16;
  for (let i = 0; i < 16; i++) {
    open.push({ x: (i + 0.5) * bay, w: 0.42, y0: at(11.55), y1: at(12.6), depth: 0.3, arch: true, fill: PANE.slim });
    if (i) b.tube([{ p: [front.u + i * bay, at(11.5), -0.1], r: 0.09 }, { p: [front.u + i * bay, at(12.5), -0.1], r: 0.08 }], '#9c9583', 5);
    b.slab('stone', front, (i + 0.5) * bay - 0.12, (i + 0.5) * bay + 0.12, at(13.05), at(13.35), 0, 0.3, TRIM, 1, false);
  }
  b.wall('stone', front, 0, front.len, 1, at(13.9), PLASTER, open);
  for (const [y0, y1, o] of [[5.6, 5.95, 0.22], [10.95, 11.3, 0.2], [12.85, 13.05, 0.14], [13.35, 13.9, 0.55]]) b.slab('stone', front, 0, front.len, at(y0), at(y1), 0, o, TRIM);
  b.slab('stone', front, 0, front.len, 1, at(0.5), 0, 0.2, SOCKEL);
  for (const d of [-1.78, 1.78]) b.slab('stone', front, m + d - 0.3, m + d + 0.3, at(0.5), at(5.6), 0, 0.28, TRIM);
  b.sign(front, m - 4.5, m + 4.5, at(10.32), at(10.9), DECAL.nobel, 0.05);
  b.box('stone', [-3, -2.2, 3, -0.2], 1, at(0.35), '#9a948a');
  const crest = { ...front, v: -0.3 }; for (let i = 0; i < 5; i++) b.sign(crest, i * 2.388, (i + 1) * 2.388, at(13.9), at(14.65), DECAL.rail, 0);
  b.flat([-6, 0, 6, 12], at(13.85), ROOF);
  for (const [p, q] of [[[-5.35, 12], [-5.35, 0]], [[5.35, 0], [5.35, 12]], [[5.35, 12], [-5.35, 12]]] as Plan[]) { const f = between(p, q); b.panel('stone', f, 0, f.len, at(EAVES), at(13.9), 0, PLASTER, 1, PLAIN); }

  // Two towers, slightly battered, with coupled windows under the cornice.
  for (const s of [-1, 1]) {
    const c = s * 8.75, plan = (r: number) => corners([c - r, 1.35 - r, c + r, 1.35 + r]);
    const base = plan(2.78);
    walls(base).forEach((f, i) => {
      const x = f.len / 2, side = i === 0 || i === (s < 0 ? 3 : 1);
      const arch = (y0: number, y1: number, w: number, d = 0): Opening => ({ x: x + d, w, y0: at(y0), y1: at(y1), depth: 0.35, arch: true, fill: PANE.arch });
      b.wall('stone', f, 0, f.len, 1, at(15.4), PLASTER, [...(side ? [arch(1.6, 4.5, 1.1), arch(6.6, 9.4, 1.2)] : []), arch(11.8, 14.1, 0.72, -0.5), arch(11.8, 14.1, 0.72, 0.5)]);
      if (side) for (const [y, r] of [[3.95, 0.6], [8.8, 0.65]]) b.archivolt('stone', f, x, at(y), r, 0.24, 0.12, TRIM);
      b.archivolt('stone', f, x, at(13.9), 1.02, 0.2, 0.12, TRIM); b.sign(f, x - 0.3, x + 0.3, at(14.2), at(14.8), DECAL.rose, 0.08);
      b.tube([0, 1].map((k) => ({ p: b.at(f, x, at(11.8 + k * 1.9), 0.02), r: 0.1 })), '#8b8577', 5);
      for (const e of [0.42, f.len - 0.42]) if (side) b.slab('stone', f, e - 0.42, e + 0.42, 1, at(15.4), 0, 0.13, TRIM);
      for (let k = 0; k < 9; k++) b.slab('stone', f, 0.3 + k * 0.6, 0.55 + k * 0.6, at(15.75), at(16.15), 0, 0.34, TRIM, 1, false);
    });
    b.belt(base, 1, at(0.6), 0.28, SOCKEL);
    for (const [y0, y1, o] of [[5.6, 5.95, 0.3], [10.9, 11.3, 0.28], [15.4, 15.75, 0.24], [16.15, 16.8, 0.7]]) b.belt(base, at(y0), at(y1), o, TRIM);
    for (const f of walls(base)) b.panel('stone', f, 0, f.len, at(15.4), at(16.2), 0.02, PLASTER, 1, PLAIN);
    b.slope(plan(3.46), at(16.8), plan(0.12), at(18.1), ROOF);
    b.tube([{ p: [c, at(18), 1.35], r: 0.09 }, { p: [c, at(18.6), 1.35], r: 0.17 }, { p: [c, at(19.7), 1.35], r: 0.03 }], '#5d5a50', 6);
    b.prism(base, 1, at(17.5));
  }
  for (const x of [-4.9, 4.9]) { b.post(x, -1.9, 1, at(3.1), 0.06, '#1f2324'); b.box('stone', [x - 0.17, -2.07, x + 0.17, -1.73], at(3.1), at(3.75), '#d8d4c4'); b.slope(corners([x - 0.24, -2.14, x + 0.24, -1.66]), at(3.75), corners([x - 0.03, -1.93, x + 0.03, -1.87]), at(4), '#1f2324'); }
  b.prism(STATION, 1, at(EAVES + 2)); b.prism(corners([-5.35, 0, 5.35, 12]), 1, at(13.9));
  return { kit: b, x: 143.3, z: 766.9, turn: facing(-0.08, -0.997) };
}

/**
 * Terminalbygget at Aker Brygge. It stands on the yard of Akers mekaniske Verksted and was rebuilt in 2014 with a folded
 * glass skin whose upper edge rises and falls: each corner is [u, v, height of the edge, how far the top leans out]. Plan (S), heights (P).
 */
const TERMINAL: [number, number, number, number][] = [[8.3, 1.4, 27.5, 0.3], [25.8, 0.9, 28.2, 0.6], [56, 13.9, 25.2, -1.3], [85.3, 26.4, 26.4, 0.4], [87, 35.8, 25.8, 0.4], [26.6, 46.8, 26.8, -1], [5.8, 50.5, 26.2, 0.8], [0, 18.9, 28.8, 0.6]];

export function terminal(site: Site): Placed {
  const b = new Model(), f = frame(site.p, 45), foot: Plan = TERMINAL.map(([u, v]) => [u, v]);
  const top: Plan = TERMINAL.map(([, , , lean], i) => grow(foot, lean)[i]), n = foot.length, mix = (a: number, c: number, t: number) => a + (c - a) * t;
  const SHOPS = 6.6, FLOORS = 6;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, wall = between(foot[i], foot[j]), bays = Math.max(1, Math.round(wall.len / 2.6));
    // A spot on the folded wall, t along it and h between the street and the upper edge.
    const spot = (t: number, h: number, out = 0): [number, number, number] => {
      const y = mix(SHOPS, mix(TERMINAL[i][2], TERMINAL[j][2], t), h);
      return [mix(mix(foot[i][0], foot[j][0], t), mix(top[i][0], top[j][0], t), h) + wall.dv * out, y, mix(mix(foot[i][1], foot[j][1], t), mix(top[i][1], top[j][1], t), h) - wall.du * out];
    };
    const [u0, v0, u1, v1] = PANE.curtain, [a0, c0, a1, c1] = PANE.base;
    for (let k = 0; k < bays; k++) {
      const s = (k + i) % 4, cu = (q: number) => u0 + ((u1 - u0) * q) / 4;
      for (let fl = 0; fl < FLOORS; fl += 2) b.quad('glass', spot(k / bays, fl / FLOORS), spot((k + 1) / bays, fl / FLOORS), spot((k + 1) / bays, (fl + 2) / FLOORS), spot(k / bays, (fl + 2) / FLOORS), '#ffffff', [cu((s + fl) % 4), v0, cu(((s + fl) % 4) + 1), v1], 0.92 + 0.12 * (((k * 5 + fl + i) % 4) / 3));
      const shop = between(foot[i], foot[j]), x = (k * wall.len) / bays, w = wall.len / bays;
      b.panel('glass', shop, x, x + w, 2.3, SHOPS, -0.5, '#ffffff', 0.95, [a0 + ((a1 - a0) * s) / 4, c0, a0 + ((a1 - a0) * (s + 1)) / 4, c1]);
      b.quad('stone', spot(k / bays, 0, -0.55), spot((k + 1) / bays, 0, -0.55), spot((k + 1) / bays, 0), spot(k / bays, 0), '#2b2e30', PLAIN, 0.8);
      // Glass fins that run on above the roof.
      const fin = (o: number) => [spot(k / bays, 0.02, o), spot(k / bays, 1.04, o)] as const, [p, q] = fin(0), [r, t] = fin(0.36);
      b.quad('stone', p, r, t, q, '#c3ced4', PLAIN); b.quad('stone', r, p, q, t, '#aab7bf', PLAIN);
      if (k % 2 === 0) b.slab('stone', shop, x - 0.22, x + 0.22, 1, SHOPS, -0.5, -0.05, '#3a3f42', 1, false);
    }
    b.panel('stone', { ...wall }, 0, wall.len, 1, 2.35, -0.4, '#55585a', 1, PLAIN);
  }
  // The roof is folded too, with skylights in the middle.
  const roof = grow(top, -0.5), mid: [number, number, number] = [38, 24, 26.6];
  roof.forEach((p, i) => { const j = (i + 1) % n, q = roof[j]; b.quad('top', [p[0], TERMINAL[i][2] - 0.9, p[1]], [q[0], TERMINAL[j][2] - 0.9, q[1]], [mid[0], mid[2], mid[1]], [mid[0], mid[2], mid[1]], '#9fa4a6', PLAIN); });
  const sky = corners([31, 18, 46, 30]); b.belt(sky, 25.4, 27.2, 0, '#c9ced0'); b.quad('glass', [31, 27.2, 18], [46, 27.2, 18], [46, 27.2, 30], [31, 27.2, 30], '#ffffff', PANE.roof);
  b.prism(foot, 1, 26);
  return { kit: b, x: f.x, z: f.z, turn: f.turn };
}
