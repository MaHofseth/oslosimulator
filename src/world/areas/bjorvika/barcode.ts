import { Plot, Tower, mix, noise, type Kit, type Spot } from './kit';
import { NAME } from './surfaces';

/**
 * Barcode, the row of narrow blocks between Dronning Eufemias gate and the railway. Plans are OSM footprints, heights are
 * OSM's checked against photographs from across the fjord; divisions and openings were read off photographs, to a metre or two.
 */
export type Corners = readonly [sw: Spot, se: Spot, ne: Spot, nw: Spot];
const STOREY = 3.65;
const GLASS = '#ffffff', STEEL = '#b9bfc3', DARK = '#2a2f34';

/** Plant on a roof, so that the skyline is not cut with a knife. */
export function plant(t: Tower, s0: number, s1: number, t0: number, t1: number, y: number, h: number, css = '#70757a'): void {
  t.box(s0, s1, t0, t1, y, y + h, 'plain', css);
  for (let i = 0; i < 3; i++) t.box(s0 + 1 + i * 2.2, s0 + 2.4 + i * 2.2, t0 + 0.8, t0 + 2.2, y + h, y + h + 0.9, 'plain', '#9aa0a3');
}

/** Dronning Eufemias gate 8, built for PwC: a glass box with a five-storey gate right through it. a-lab, 2008. */
export function deg8(kit: Kit, corners: Corners): void {
  const t = new Tower(kit, new Plot(...corners), 4), { length: L, width: W } = t.plot, y0 = 4.6, top = y0 + STOREY * 12 + 0.6, gate = [17, 32] as const, under = y0 + STOREY * 4;
  const big = under + STOREY * 3;
  for (const side of ['W', 'E'] as const) {
    const on = side === 'W' ? 0 : W, k = side === 'W' ? 1 : -1;
    t.wall(side, on, 0, gate[0], 2.5, top, 'bands', GLASS, { shift: [0, -0.6] });
    t.wall(side, on, gate[1], L, 2.5, top, 'bands', GLASS, { shift: [0, -0.6] });
    t.wall(side, on, gate[0], gate[1], big, top, 'bands', GLASS, { shift: [0, -0.6] });
    // One smooth sheet above the gate, and a window three storeys high further in.
    t.wall(side, on + k * 0.25, gate[0], gate[1], under, big, 'curtain', '#cfe6ea', { wide: 1.4 });
    t.wall(side, on - k * 0.06, 49, 57, y0 + STOREY * 8 + 0.1, y0 + STOREY * 11, 'curtain', '#d8f2ee', { wide: 0.9 });
    t.box(gate[0] - 0.12, gate[0], on - 0.12, on + 0.12, under, big, 'plain', STEEL, { roof: ['plain', STEEL] });
  }
  t.wall('S', 0, 0, W, 2.5, top, 'bands', GLASS, { shift: [0, -0.6], wide: W / 10.8 });
  t.wall('N', L, 0, W, 2.5, top, 'bands', GLASS, { shift: [0, -0.6] });
  for (const [side, s] of [['N', gate[0]], ['S', gate[1]]] as const) t.wall(side, s, 0, W, 2.5, under, 'office', '#8d8f92', { k: 0.6 });
  // The ceiling of the gate is striped in greens and blues, and a round steel lobby stands under it.
  for (let i = 0; i < 12; i++) t.under(gate[0] + (i * 15) / 12, gate[0] + ((i + 1) * 15) / 12, 0.25, W - 0.25, under, 'plain', ['#6f8f2e', '#2f6f8c', '#8fae3a', '#24506e', '#4c7d3a'][i % 5], 0.8);
  const c = t.plot.at(24.5, W / 2, 0);
  kit.rod([c[0], 3.5, c[2]], [c[0], 10, c[2]], 3.4, '#a7b0b5', 20);
  t.plinth(0, gate[0], 0, W, y0 + 0.5, '#3a4046'); t.plinth(gate[1], L, 0, W, y0 + 0.9, '#3a4046');
  t.wall('S', -0.1, 1, W - 1, 3.6, y0 + STOREY, 'shop', GLASS, { shift: [0, 0.4] });
  t.box(-2, 0, 2, W - 2, y0 + STOREY, y0 + STOREY + 0.3, 'plain', STEEL, { under: true, roof: ['plain', STEEL] });
  t.roof(0, L, 0, W, top, 'felt');
  t.box(0, L, 0, 0.3, top, top + 0.9, 'plain', DARK); t.box(0, L, W - 0.3, W, top, top + 0.9, 'plain', DARK);
  t.box(0, 0.3, 0.3, W - 0.3, top, top + 0.9, 'plain', DARK); t.box(L - 0.3, L, 0.3, W - 0.3, top, top + 0.9, 'plain', DARK);
  plant(t, 22, 52, 5, W - 5, top, 2.6);
  t.name(NAME.foyen, 'N', L, W - 2, top - 2.6, 6.4, 2.1);
  t.name(NAME.foyen, 'W', 0, 9, top - 2.6, 6.4, 2.1);
  t.bulk(top);
}

/** KLP: a white stone slab and a dark glass slab side by side, each low where the other is high. SJ arkitekter, 2010. */
export function klp(kit: Kit, corners: Corners): void {
  const t = new Tower(kit, new Plot(...corners), 4), { length: L, width: W } = t.plot, a = 20.2, b = 22.8, y0 = 5, lift = { shift: [0, -1] as const };
  const low = y0 + STOREY * 7 + 1, high = y0 + STOREY * 16 + 1.2;
  const white = (s0: number, s1: number, lo: number, hi: number, sides: string, under = false) => t.box(s0, s1, 0, a, lo, hi, 'slots', GLASS, { sides, roof: ['plain', '#b9b8b2'], style: lift, under });
  white(0, 25, 2.5, low, 'SWNE');
  white(50, L, 2.5, high, 'SWNE');
  // The five top storeys of the tower reach out over the glass link.
  white(38, 50, y0 + STOREY * 11, high, 'SWE', true);
  t.box(25, 50, 1.2, a - 0.4, 2.5, y0 + STOREY * 5, 'curtain', '#c8d8dc', { sides: 'WE' });
  const tower = y0 + STOREY * 18, rear = y0 + STOREY * 10;
  t.box(0, 33, b, W, 2.5, tower, 'panes', GLASS, { style: lift });
  t.box(33, L, b, W, 2.5, rear, 'panes', '#c2ccd2', { sides: 'WEN', style: lift });
  t.wall('S', 2.2, a, b, 2.5, low + 12, 'curtain', '#8fa0a8', { k: 0.7 });
  t.wall('N', L - 2.2, a, b, 2.5, rear, 'curtain', '#8fa0a8', { k: 0.7 });
  t.roof(2.2, L - 2.2, a, b, rear - 1);
  // Balconies climb the corner and the street front.
  const balcony = (side: 'S' | 'W', x: number, w: number, f: number) => {
    const y = y0 + f * STOREY - 0.15, [s0, s1, t0, t1] = side === 'S' ? [-1.5, 0, x, x + w] : [x, x + w, b - 1.4, b];
    t.box(s0, s1, t0, t1, y, y + 0.22, 'plain', '#4a5258', { under: true, roof: ['plain', '#8b8f91'] });
    if (side === 'S') t.wall('S', s0, t0, t1, y + 0.2, y + 1.25, 'plain', '#b7ccd3', { part: 'clear' }); else t.wall('W', t0, s0, s1, y + 0.2, y + 1.25, 'plain', '#b7ccd3', { part: 'clear' });
    t.wall(side, side === 'S' ? -0.02 : b - 0.02, x, x + w, y + 0.2, y + 2.8, 'curtain', '#56636a');
  };
  for (let f = 13; f < 18; f++) { balcony('S', b, 4.6, f); balcony('W', 0, 3.4, f); }
  for (let f = 4; f < 15; f++) balcony('S', W - 4.2, 2.8, f);
  for (let f = 9; f < 17; f++) balcony('W', 25, 3.2, f);
  t.plinth(0, 25, 0, a, 5.1, '#d9d6cf'); t.plinth(50, L, 0, a, 5.7, '#d9d6cf'); t.plinth(0, L, b, W, 5.4, '#2c3439');
  // Street level: slim windows, the way in through the middle, shops in the dark half.
  t.wall('S', -0.1, 8, 17.6, 3.6, 9.8, 'shop', GLASS, { shift: [0, 0.4] });
  t.wall('S', -0.1, b + 0.4, W - 0.4, 3.6, 8.4, 'shop', GLASS, { shift: [0, 0.4] });
  t.box(-1.6, 0, 8, 17.6, 9.8, 10, 'plain', '#dfdcd4', { under: true });
  plant(t, 8, 24, b + 4, W - 3, tower, 3.2, '#39424a'); plant(t, 56, 68, 5, 15, high, 2.4);
  for (const x of [4, 6, 8]) { const p = t.plot.at(5, x, low); kit.rod(p, [p[0], low + 7, p[2]], 0.05, '#e7e8e8', 4); }
  t.name(NAME.klp, 'S', 0, 0.9, low - 2.7, 3.6, 1.8); t.name(NAME.klp, 'N', L, a - 1, high - 2.9, 4.4, 2.2); t.name(NAME.klp, 'W', 0, 4.2, low - 2.7, 3.6, 1.8);
  t.bulk(low, 0, 48); t.bulk(high, 48, L);
}

/** Deloitte: a white lace-cut block on legs at the street, rising behind glass to a tall white north end. Snøhetta, 2013. */
export function deloitte(kit: Kit, corners: Corners): void {
  const t = new Tower(kit, new Plot(...corners), 4), { length: L, width: W } = t.plot, foot = 10.8, front = 47.5, wide = { wide: W / 16.6, shift: [0, -foot + 4] as const };
  // Everything is one profile from south to north; the white skin covers both ends and the glass shows between them.
  const roof = [[0, front], [23, front], [23, 45.5], [36, 55.5], [48, 62.5], [60, 65.5], [L, 67.5]] as const;
  for (const side of ['W', 'E'] as const) {
    const on = side === 'W' ? 0 : W, inner = side === 'W' ? 0.7 : W - 0.7;
    t.wall(side, on, 0, 23, foot, front, 'lace', GLASS, wide);
    // West: glass as far as the end tower. East: only a slanting cleft of it.
    const edge: [number, number][] = side === 'W' ? [[59, 2.5], [59, 65.2]] : [[35, 2.5], [25.5, 47.4]], top = roof.filter(([s]) => s > edge[1][0]);
    t.shape(side, inner, [[23, 2.5], [60, 2.5], [60, 65.5], [48, 62.5], [36, 55.5], [23, 45.5]], 'panes', '#aab8be');
    t.shape(side, on, [edge[0], [L, 2.5], ...[...top].reverse(), edge[1]], 'lace', GLASS, wide);
    // White edge of the roof over the glass.
    t.shape(side, on, [[23, 43.5], [36, 53.5], [48, 60.6], [60, 63.8], [60, 65.5], [48, 62.5], [36, 55.5], [23, 45.5]], 'plain', '#eff1ef');
  }
  t.wall('S', 0, 0, W, foot, front, 'lace', GLASS, wide);
  t.wall('N', L, 0, W, 2.5, 67.5, 'lace', GLASS, wide);
  t.wall('N', 23, 0, W, 45.5, front, 'plain', '#eff1ef');
  for (let i = 1; i < roof.length; i++) { const [[s0, y0], [s1, y1]] = [roof[i - 1], roof[i]]; if (s1 > s0) kit.face('plain', [t.plot.at(s0, 0, y0), t.plot.at(s0, W, y0), t.plot.at(s1, W, y1), t.plot.at(s1, 0, y1)], [0, 1, 0], '#e8eae8', { part: 'top' }); }
  // Strips of window in the sloping white roof.
  for (const [a, b] of [[25, 28], [30.5, 33.5], [36.5, 39], [41.5, 44]]) { const y = (s: number) => (s < 36 ? mix(45.5, 55.5, (s - 23) / 13) : mix(55.5, 62.5, (s - 36) / 12)) + 0.06; kit.face('plain', [t.plot.at(a, 1.2, y(a)), t.plot.at(a, W - 1.2, y(a)), t.plot.at(b, W - 1.2, y(b)), t.plot.at(b, 1.2, y(b))], [0, 1, 0], '#39434a'); }
  // Two open storeys on columns, a glass hall set back behind them.
  t.under(0, 23, 0, W, foot, 'plain', '#d9dcda', 0.75);
  t.box(5.5, 59, 1.4, W - 1.4, 2.5, foot, 'curtain', '#b9cbd0', { sides: 'SWE' });
  t.wall('S', 5.45, 3, W - 3, 3.6, 8, 'shop', GLASS, { shift: [0, 0.4] });
  for (const s of [1.2, 11.5, 21]) for (const x of [0.9, W - 0.9]) { const p = t.plot.at(s, x, 3), q = t.plot.at(s, x, foot); kit.rod(p, q, 0.38, '#c9cdcd', 10); }
  t.name(NAME.deloitte, 'S', 0, 0.8, front - 2.9, 7.6, 1.9);
  t.bulk(front, 0, 46); t.bulk(62, 46, L);
}

/** Dronning Eufemias gate 16, Visma's house: three dark dashed towers on tall steel columns. Dark Arkitekter, 2012. */
export function deg16(kit: Kit, corners: Corners): void {
  const t = new Tower(kit, new Plot(...corners), 4), { length: L, width: W } = t.plot, foot = 12;
  const parts = [{ s0: 0, s1: 36, t0: 0, top: foot + STOREY * 16 }, { s0: 39, s1: 60, t0: 3.4, top: foot + STOREY * 14 }, { s0: 63, s1: L, t0: 0, top: foot + STOREY * 10.5 }];
  parts.forEach(({ s0, s1, t0, top }, i) => {
    t.box(s0, s1, t0, W, foot, top, 'dashes', GLASS, { under: true, style: { shift: [i * 5.3, 0], wide: i ? 1 : W / 16 } });
    t.box(s0 + 1.8, s1 - (i === 2 ? 0.6 : 0), t0 + 1.6, W - 1.6, 2.5, foot, 'curtain', '#c4d8da', { style: { wide: 1.2 } });
    for (let s = s0 + 0.6; s < s1; s += 5.6) for (const x of [t0 + 0.5, W - 0.5]) kit.rod(t.plot.at(s, x, 3), t.plot.at(s, x, foot), 0.32, '#c3c8ca', 8);
    plant(t, s0 + 8, s1 - 5, t0 + 4, W - 4, top, 2.4, '#2d3237');
    if (i) t.box(parts[i - 1].s1, s0, 4.4, W - 1.2, 2.5, top - 3, 'curtain', '#9fb6bd', { sides: 'WE' });
  });
  for (const x of [W / 3, (W * 2) / 3]) kit.rod(t.plot.at(0.6, x, 3), t.plot.at(0.6, x, foot), 0.32, '#c3c8ca', 8);
  t.wall('S', 1.74, 3, W - 3, 3.4, 8, 'shop', GLASS, { shift: [0, 0.6] });
  t.name(NAME.visma, 'S', 0, W - 8.6, parts[0].top - 4.2, 7.2, 2.4); t.name(NAME.visma, 'W', 0, 8.6, parts[0].top - 4.2, 7.2, 2.4);
  t.bulk(parts[0].top, 0, 36); t.bulk(parts[1].top, 36, L);
}

/** Flats by MAD arkitekter, 2013: grey metal with orange wood in the balconies, hardly eleven metres wide. */
export function mad(kit: Kit, corners: Corners): void {
  const t = new Tower(kit, new Plot(...corners), 4), { length: L, width: W } = t.plot, floor = 3.05, y0 = 8.6, top = y0 + floor * 15;
  const lift = { shift: [0, 4 - y0] as const };
  t.box(0, L, 0, W, y0, top, 'loggias', GLASS, { sides: 'WE', roof: ['felt', '#e2e2e2'], style: lift });
  // Ends: a stack of balconies and a stack of closed cassettes that change places from floor to floor.
  for (const side of ['S', 'N'] as const) {
    const on = side === 'S' ? 0 : L, k = side === 'S' ? 1 : -1;
    for (let f = 0; f < 15; f++) {
      const y = y0 + f * floor, w = 4.2 + Math.floor(noise(f + (k > 0 ? 3 : 9)) * 3) * 0.8, x0 = f % 5 === 3 ? W - w - 1.4 : 1.3 + Math.floor(noise(f * 3.1) * 2) * 0.8;
      t.wall(side, on, 0, x0, y, y + floor, 'plain', f % 2 ? '#c6cacd' : '#bcc1c4'); t.wall(side, on, x0 + w, W, y, y + floor, 'plain', f % 2 ? '#bcc1c4' : '#c9cdd0');
      t.wall(side, on, x0, x0 + w, y, y + 0.35, 'plain', '#c9cdd0');
      t.wall(side, on + k * 1.5, x0, x0 + w, y + 0.35, y + floor, 'curtain', '#8d9aa0', { k: 0.7 });
      t.wall(side, on + k * 1.45, x0 + w * 0.62, x0 + w, y + 0.35, y + floor, 'plain', '#6a402b', { k: 0.8 });
      t.wall(side, on, x0, x0 + w, y + 0.35, y + 1.4, 'plain', '#b7ccd3', { part: 'clear' });
      t.under(Math.min(on, on + k * 1.5), Math.max(on, on + k * 1.5), x0, x0 + w, y + floor, 'plain', '#6a4a36', 0.6);
      t.roof(Math.min(on, on + k * 1.5), Math.max(on, on + k * 1.5), x0, x0 + w, y + 0.35, 'plain', '#8a8d90', { part: 'wall' });
      t.roof(Math.min(on, on + k * 1.5), Math.max(on, on + k * 1.5), x0, x0 + w, y + 0.35, 'plain', '#8a8d90');
      for (const [q, way] of [[x0, 'E'], [x0 + w, 'W']] as const) t.wall(way, q, Math.min(on, on + k * 1.5), Math.max(on, on + k * 1.5), y + 0.35, y + floor, 'plain', '#70767a', { k: 0.75 });
    }
  }
  t.box(1, L - 1, 0.8, W - 0.8, 2, y0, 'curtain', '#bcc6ca', { sides: 'NWE' });
  t.wall('S', 1, 0.8, W - 0.8, 2, y0, 'shop', GLASS, { shift: [0, 0.8] });
  t.under(0, L, 0, W, y0, 'plain', '#8a8e91', 0.7);
  for (const s of [0.5, 12, 24, 36]) for (const x of [0.4, W - 0.4]) kit.rod(t.plot.at(s, x, 2), t.plot.at(s, x, y0), 0.25, '#8f9598', 6);
  for (const [s0, s1] of [[14, 26], [44, 58], [72, 80]]) t.box(s0, s1, 2, W - 2, top, top + 3, 'loggias', GLASS, { roof: ['felt', '#e2e2e2'] });
  t.bulk(top);
}

/** DNB west by Dark Arkitekter, 2012: black panels climbing north to a peak, and a glass stair of terraces towards the street. */
export function dnbWest(kit: Kit, corners: Corners): void {
  const t = new Tower(kit, new Plot(...corners), 4), { length: L, width: W } = t.plot, steps = 11, run = 4.9, rise = 4.15, first = 10.5;
  const stair: [number, number][] = [[0, 2.5]];
  for (let i = 0; i < steps; i++) { const y = first + i * rise; stair.push([i * run, y]); stair.push([(i + 1) * run, y]); }
  const peak = first + (steps - 1) * rise + 4, end = steps * run;
  // Below this line the sides are black, above it glass.
  const seam: [number, number][] = [[9, 2.5], [end + 4, peak - 2.5]];
  for (const side of ['W', 'E'] as const) {
    const on = side === 'W' ? 0 : W, k = side === 'W' ? -1 : 1;
    t.shape(side, on, [...stair, [end, peak - 4], seam[1], seam[0]], 'curtain', '#9fc3dc', { wide: 1.2 });
    t.shape(side, on, [seam[0], [L, 2.5], [L, peak], [end + 4, peak - 2.5]], 'pixels');
    // The seam stands out as a raked beam of blue glass.
    const q = (s: number, y: number, o: number) => t.plot.at(s, on + k * o, y);
    for (const [lo, hi] of [[-0.5, 1.3]]) {
      kit.face('curtain', [q(9, 2.5 + lo, 0.5), q(end + 4, peak - 2.5 + lo, 0.5), q(end + 4, peak - 2.5 + hi, 0.5), q(9, 2.5 + hi, 0.5)], t.plot.out(side), '#6f9cc9');
      kit.face('plain', [q(9, 2.5 + hi, 0.5), q(end + 4, peak - 2.5 + hi, 0.5), q(end + 4, peak - 2.5 + hi, 0), q(9, 2.5 + hi, 0)], [0, 1, 0], '#3f5d7c');
      kit.face('plain', [q(9, 2.5 + lo, 0.5), q(end + 4, peak - 2.5 + lo, 0.5), q(end + 4, peak - 2.5 + lo, 0), q(9, 2.5 + lo, 0)], [0, -1, 0], '#20303f');
    }
    // Panels that stand proud of the black skin.
    for (let i = 0; i < 46; i++) {
      const s = 26 + noise(i + on) * (L - 30), y = 5 + noise(i * 2.7 + on) * 48, w = 0.9 + Math.floor(noise(i * 1.3) * 3) * 0.9;
      if (y > ((s - 9) / (end - 5)) * (peak - 5) - 3 || y > peak - 5) continue;
      const [a, b] = side === 'W' ? [-0.22, 0] : [W, W + 0.22];
      t.box(s, s + w, a, b, y, y + 1.1, 'plain', noise(i) > 0.5 ? '#33373d' : '#1b1e22', { sides: `NS${side}`, roof: ['plain', '#3a3f45'] });
    }
  }
  for (let i = 0; i < steps; i++) {
    const s = i * run, y = first + i * rise;
    t.wall('S', s, 0, W, i ? y - rise : 2.5, y, 'curtain', '#c3dae6', { wide: W / 9.6 / 1.5, shift: [0, i ? -0.1 - ((y - 4) % STOREY) : 0] });
    t.roof(s, s + run, 0, W, y, 'plain', '#a9b0b2');
    t.wall('S', s + 0.05, 0, W, y, y + 1.1, 'plain', '#bdd2da', { part: 'clear' });
    t.box(s - 0.12, s, 0, W, y - 0.35, y, 'plain', '#59636b', { under: true, roof: ['plain', '#59636b'] });
  }
  t.wall('S', end, 0, W, peak - 4, peak - 2, 'curtain', '#c3dae6');
  kit.face('felt', [t.plot.at(end, 0, peak - 2.4), t.plot.at(end, W, peak - 2.4), t.plot.at(L, W, peak), t.plot.at(L, 0, peak)], [0, 1, 0], '#ffffff', { part: 'top' });
  t.wall('N', L, 0, W, 2.5, peak, 'pixels');
  // Lookout at the top corner.
  t.box(L - 7, L + 0.6, W - 5.4, W + 0.5, peak - 1.4, peak + 4, 'curtain', '#8fc2ee', { under: true });
  t.box(62, 72, 4, W - 6, peak, peak + 2.4, 'plain', '#c2a878');
  t.wall('S', -0.05, 0.5, W - 0.5, 3, 8.2, 'shop', GLASS, { shift: [0, 1] });
  t.bulk(26, 0, 22); t.bulk(45, 22, 45); t.bulk(peak, 45, L);
}

/** Oslo Atrium, 2003, by Niels Torp: wings of pale stone around a high glass hall that faces the trams. OSM way 108228376. */
export function atrium(kit: Kit, p: readonly Spot[]): void {
  const sw = p[1], se = p[18], front = new Plot(sw, se, [se[0] + 25, se[1] - 55], [sw[0] + 25, sw[1] - 55]), t = new Tower(kit, front, 3.6), W = front.width, top = 3.6 + 3.75 * 7 + 1;
  const back: Spot[] = [p[25], p[26]], q = (s: number, x: number): Spot => { const a = front.at(s, x, 0); return [a[0], a[2]]; };
  const plan = [q(5.6, 0), q(5.6, W), ...back], keep = [false, true, true, true], cuts = [0, 0.065, 0.215, 0.245, 0.765, 0.795, 0.93, 1].map((k) => k * W);
  kit.ring('office', plan, 2, top, GLASS, {}, (i) => keep[i]);
  kit.lid('felt', plan, top);
  cuts.slice(1).forEach((x1, i) => {
    const x0 = cuts[i];
    if (i === 3) return;
    const glass = i === 1 || i === 5, s = glass ? 1.2 : 0;
    if (glass) t.wall('S', s, x0, x1, 2, top, 'hall', GLASS, { wide: (x1 - x0) / 9 });
    else t.box(s, 5.8, x0, x1, 2, top + (i === 0 || i === 6 ? 0.8 : 0), 'cassette', '#e2dccd', { sides: 'SEW', roof: ['plain', '#b9b6ac'] });
    if (glass) t.roof(s, 5.6, x0, x1, top, 'plain', '#8f9699');
  });
  // The hall: five tall bays between paired white fins, under a thin eave.
  const a = cuts[3], b = cuts[4], n = 5, w = (b - a) / n;
  t.wall('S', 5.6, a, b, 2, top, 'hall', '#dfe8ea', { wide: w / 9 });
  for (let i = 0; i <= n; i++) for (const d of [-0.42, 0.18]) t.box(3, 5.6, a + i * w + d, a + i * w + d + 0.24, 2, top + 0.2, 'plain', '#e1e4e4', { sides: 'SEW', roof: ['plain', '#e1e4e4'] });
  t.box(2.6, 6, a, b, top + 0.2, top + 0.65, 'plain', '#cfd3d4', { under: true, roof: ['plain', '#c4c8c9'] });
  t.wall('S', 5.55, a + w * 2, a + w * 3, 3, 7, 'shop', GLASS, { shift: [0, 0.4] });
  t.box(1.8, 5.6, a + w * 2, a + w * 3, 7, 7.25, 'plain', '#cfd3d4', { under: true });
  // Glass roof of the atrium and the lift heads.
  t.box(14, 46, 24, 46, top, top + 3.4, 'curtain', '#cfe0e4', { roof: ['curtain', '#a9bcc4'] });
  for (const x of [8, W - 16]) t.box(12, 26, x, x + 8, top, top + 2.6, 'plain', '#9a9e9f');
  kit.bulk(plan, 1, top);
}
