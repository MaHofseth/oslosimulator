import { Finish, along, bench, pane, type Builder, type Site } from '../../stops/build';
import type { Platform } from '../../stops/layout';
import { onto } from '../../stops/station';
import { GATES } from './cutting';
import { CROSSING, HILL, STATION_HOUSE, TERRACE, VALLEY, YARD, edgeAt, onMap } from './plan';

/** What Holmenkollen, Frognerseteren, Blindern and Eiksmarka have along and over their own platforms, in the platforms' axes: r out from the track, u up from the floor, f along. */
type Kind = 'fence' | 'cast' | 'ribs' | 'railed' | 'lined' | 'low' | 'slats' | 'bars' | 'panels' | 'none';
const BLACK = '#1d1f21', STEEL = '#2f3438', CAST = '#aaa69c', COPING = '#bdb9af', GLASS = '#a9cdd0', POST = '#8e969a', LIT = '#fff6dc', TEAL = '#3f726e', BRICK = '#95452f', WOOD = '#7a4a2e', RUST = '#7c4034';

/** What stands along the back of a platform at `q`, where it is not the usual fence. */
export function backs(p: Platform): ((q: number) => Kind) | undefined {
  const q = (s: typeof TERRACE, u: number, v: number): number => onto(p, ...onMap(s, u, v)).q, north = p.runs[0][0].nz < 0, between = (a: number, b: number) => (at: number): boolean => at > Math.min(a, b) && at < Math.max(a, b);
  if (p.site.name === 'Holmenkollen') {
    if (north) { const yard = q(TERRACE, YARD, edgeAt(YARD)); return (at) => (at < yard ? 'cast' : 'none'); } // a wall against the bank, then the paved yard below the terrace
    const house = between(q(STATION_HOUSE, 0, 0), q(STATION_HOUSE, 10.3, 0)); return (at) => (house(at) ? 'none' : at > p.length - 38 ? 'cast' : 'fence');
  }
  if (p.site.name === 'Frognerseteren') {
    if (!north) { const yard = between(q(VALLEY, -6.2, 0), q(VALLEY, 14.2, 0)); return (at) => (yard(at) ? 'none' : 'slats'); }
    const yard = between(q(HILL, -4.2, 0), q(HILL, 14.4, 0)), other = between(q(CROSSING, -0.6, 2.1), q(CROSSING, 10.5, 2.5)); return (at) => (yard(at) || other(at) ? 'none' : 'fence');
  }
  if (p.site.name === 'Eiksmarka') { const k = p.runs[0][0].nx > 0 ? 0 : 1; return (at) => (k === 0 || at > GATES[k][0] ? 'none' : 'fence'); } // walls of its own (eiksmarka.ts)
  if (p.site.name === 'Blindern') { // green steel: sheets along the half towards the city, upright bars along the other
    const all = p.runs.flat(), city = all[all.length - 1].z > all[0].z, roof = p.items.find((i) => i.kind === 'shelter'), half = roof?.q ?? p.length / 2, off = roof ? roof.along / 2 - 0.4 : 0;
    return (at) => (Math.abs(at - half) < off ? 'none' : at > half === city ? 'panels' : 'bars');
  }
  if (p.site.name === 'Kringsjå' || p.site.name === 'Sognsvann') { const roof = p.items.find((i) => i.kind === 'shelter'); return (at) => (roof && Math.abs(at - roof.q) < roof.along / 2 - 0.4 ? 'none' : 'bars'); } // upright bars of green steel all along
  if (p.site.name === 'Ullevål stadion') { const all = p.runs.flat(), stadium = all[0].nz < 0; return (at) => (stadium || at < p.length / 2 ? 'cast' : 'railed'); } // both lie in a cutting; the street above the second one has a railing
  if (p.site.name === 'Makrellbekken') return () => 'ribs';
  if (p.site.name === 'Hovseter') { // the walls of its cutting (metro/cutting.ts) stand half a metre behind: lined with ribbed concrete, but where the land comes down to the second platform
    const street = p.runs[0][0].nz < 0; return (at) => (street || at < 32 || at > 69 ? 'lined' : at < 42 ? 'low' : 'fence');
  }
  return undefined;
}

/** Walls of concrete cast against boards, some with upright ribs or a fence on top, and fences of green steel or black slats, with openings at the ways in. */
export function walls(p: Platform, s: Builder, kind: (q: number) => Kind): void {
  const gate = (q: number): boolean => p.ways!.some((w) => !w.end && Math.abs(q - w.q) < w.wide / 2 + 0.05);
  for (const run of p.runs) for (let k = 1; k < run.length; k++) {
    const a = run[k - 1], b = run[k], { f, l } = along(a, b, 0.06), n = 3, what = Array.from({ length: n }, (_, i): Kind => { const q = a.q + ((b.q - a.q) * (i + 0.5)) / n; const k = kind(q); return gate(q) && k !== 'lined' ? 'none' : k; });
    for (let i = 0; i < n; i++) {
      const w = what[i]; if (w === 'none' || w === 'fence') continue;
      let j = i; while (j < n - 1 && what[j + 1] === w) j++;
      const f0 = -l / 2 + (l * i) / n, f1 = -l / 2 + (l * (j + 1)) / n, m = (f0 + f1) / 2, d = f1 - f0 + 0.02; i = j;
      if (w === 'lined' || w === 'low') {
        const top = w === 'lined' ? 3.5 : 2.4, c = (a.q + b.q) / 2, along = (o: number): [number, number] => [a.q + l / 2 + o, 0];
        s.flat(f, [0, -1.2, f0], [0, -1.2, f1], [0, top, f1], [0, top, f0], [-1, 0, 0], CAST, { kind: Finish.boards }, [along(f0), along(f1), [along(f1)[0], top + 1.2], [along(f0)[0], top + 1.2]]);
        for (let o = Math.ceil((c + f0) / 0.62); o * 0.62 < c + f1; o++) s.box(f, -0.03, top / 2, o * 0.62 - c, 0.06, top, 0.13, '#b7b3aa');
        s.box(f, 0.3, top + 0.04, m, 0.7, 0.08, d, COPING, 1);
      } else if (w === 'cast' || w === 'ribs' || w === 'railed') {
        s.box(f, 0.1, 0.35, m, 0.26, 3.7, d, CAST);
        if (w === 'ribs') { const c = (a.q + b.q) / 2; for (let o = Math.ceil((c + f0) / 0.9); o * 0.9 < c + f1; o++) if (o % 6) s.box(f, -0.06, 1.15 + (o % 2) * 0.12, o * 0.9 - c, 0.08, 1.3, 0.12, '#c2beb4'); } // upright ribs, in groups
        if (w !== 'cast') { // a fence on top
          s.box(f, 0.1, 3.2, m, 0.05, 0.05, d, BLACK); s.box(f, 0.1, 2.36, m, 0.04, 0.05, d, BLACK); for (let x = f0 + 0.07; x < f1; x += 0.14) s.box(f, 0.1, 2.78, x, 0.02, 0.84, 0.02, BLACK);
        }
        for (const side of [-1, 1]) s.flat(f, [0.1 + side * 0.135, -1.5, f0], [0.1 + side * 0.135, -1.5, f1], [0.1 + side * 0.135, 2.2, f1], [0.1 + side * 0.135, 2.2, f0], [side, 0, 0], CAST, { kind: Finish.boards }, [[a.q + f0, 0], [a.q + f1, 0], [a.q + f1, 3.7], [a.q + f0, 3.7]]);
        s.box(f, 0.1, 2.23, m, 0.32, 0.07, d, COPING, 1);
      } else if (w === 'panels' || w === 'bars') {
        s.box(f, 0.02, 1.12, m, 0.05, 0.05, d, TEAL, 0.6); s.box(f, 0.02, 0.14, m, 0.04, 0.05, d, TEAL);
        if (w === 'panels') { s.box(f, 0.03, 0.63, m, 0.025, 0.94, d, '#5b8c86'); for (let x = f0 + 0.15; x < f1; x += 0.4) s.box(f, 0.01, 0.63, x, 0.02, 0.92, 0.05, TEAL); }
        else for (let x = f0 + 0.08; x < f1; x += 0.19) s.box(f, 0.02, 0.62, x, 0.018, 0.96, 0.018, TEAL);
        for (const x of [f0, f1]) s.box(f, 0.02, 0.6, x, 0.07, 1.2, 0.07, TEAL);
      } else {
        s.box(f, 0.05, 0.52, m, 0.03, 0.96, d, '#1b1d1f'); s.box(f, 0.02, 1.08, m, 0.09, 0.07, d, '#26282b', 0.8);
        for (let x = f0 + 0.1; x < f1; x += 0.22) s.box(f, 0.01, 0.54, x, 0.03, 1, 0.14, '#33363a');
      }
    }
  }
}

/** Holmenkollen's roof towards the city's side: sheets of glass on dark ribs that reach out over the platform from a row of posts, with glass behind where one does not walk through. */
export function wing(at: Site): void {
  const { i, s, g, p } = at, L = i.along, wall = i.wall!, out = i.r + i.across / 2, inn = i.r - i.across / 2 - 0.3, ribs = Math.max(2, Math.round(L / 2.1)), step = (L - 0.2) / ribs, line = (r: number): number => 2.95 + ((out - r) / (out - inn)) * 0.38;
  for (let k = 0; k <= ribs; k++) {
    const f = -L / 2 + 0.1 + k * step;
    s.beam(i, [out - 0.05, line(out)], [inn + 0.1, line(inn)], f, 0.07, [0.34, 0.1], STEEL);
    if (k % 2 === 0) { s.post(i, wall - 0.28, f, line(wall) - 0.2, 0.075, STEEL); s.box(i, wall - 0.28, 0.02, f, 0.3, 0.04, 0.3, STEEL); s.beam(i, [wall - 0.3, 2.2], [wall - 1.35, line(wall - 1.35) - 0.2], f, 0.05, [0.09, 0.09], STEEL); }
    if (k < ribs) {
      const r0 = inn, r1 = out + 0.05;
      g.flat(i, [r0, line(r0) + 0.05, f + 0.03], [r1, line(r1) + 0.05, f + 0.03], [r1, line(r1) + 0.05, f + step - 0.03], [r0, line(r0) + 0.05, f + step - 0.03], [0.1, 1, 0], GLASS);
      s.box(i, i.r - 0.3, line(i.r - 0.3) - 0.2, f + step / 2, 0.12, 0.05, step - 0.5, LIT);
      const q = i.q + f + step / 2;
      if (!p.ways!.some((w) => !w.end && Math.abs(w.q - q) < w.wide / 2 + step / 2)) { pane(at, wall, f + 0.05, wall, f + step - 0.05, 0.12, 2.35); s.box(i, wall, 2.38, f + step / 2, 0.05, 0.05, step, STEEL); s.box(i, wall, 1.2, f, 0.05, 2.4, 0.05, STEEL); if (k % 4 === 1) bench(s, i, wall - 0.65, f + step / 2, 1.7); }
    }
  }
  for (const r of [inn + 0.35, (inn + out) / 2, out - 0.4]) s.box(i, r, line(r) + 0.01, 0, 0.07, 0.07, L, STEEL);
  s.box(i, inn, line(inn) + 0.03, 0, 0.05, 0.12, L, STEEL);
}

/** The colours of the brick shelters of Sognsvannsbanen: the roof from above, its underside and rim, the end walls, and the wall behind the benches with its joints. */
interface Paint { top: string; under: string; rim: string; end: string; joint: string; back: string; seam: string }
const PALE: Paint = { top: '#8f9597', under: '#c3c8c8', rim: '#46555a', end: BRICK, joint: '#b98d78', back: WOOD, seam: '#5d3720' }, DARK: Paint = { ...PALE, top: '#6f7577', under: '#5b4a3e', rim: '#2f3437', end: '#74402f', joint: '#94654f' };
const PAINT: Record<string, Paint> = { Kringsjå: { ...DARK, back: '#6d3b2c', seam: '#8a5a46' }, Sognsvann: { ...DARK, back: '#4d7a62', seam: '#3a5f4c' } };

/** Roofs at Blindern, Kringsjå and Sognsvann: thin and flat, between two short walls of brick, with boards and benches at the back and posts of green steel. */
export function bricked({ i, s, p }: Site): void {
  const L = i.along, wall = i.wall!, out = i.r + i.across / 2, inn = i.r - i.across / 2, H = 2.55, half = L / 2, deep = Math.min(1.7, wall - inn - 0.7), c = PAINT[p.site.name] ?? PALE;
  s.box(i, i.r - 0.05, H + 0.17, 0, i.across + 0.2, 0.05, L + 0.7, c.top, 1); s.box(i, i.r - 0.05, H + 0.07, 0, i.across + 0.1, 0.14, L + 0.6, c.under);
  for (const r of [inn - 0.13, out + 0.03]) s.box(i, r, H + 0.09, 0, 0.05, 0.2, L + 0.7, c.rim); for (const f of [-1, 1]) s.box(i, i.r - 0.05, H + 0.09, f * (half + 0.33), i.across + 0.2, 0.2, 0.05, c.rim);
  for (const f of [-1, 1]) {
    s.box(i, wall - deep / 2, H / 2, f * (half - 0.3), deep, H, 0.24, c.end); for (let u = 0.3; u < H; u += 0.3) s.box(i, wall - deep / 2, u, f * (half - 0.3), deep + 0.012, 0.014, 0.252, c.joint);
    s.box(i, wall - deep - 0.06, H / 2, f * (half - 0.3), 0.1, H, 0.1, TEAL); s.box(i, inn + 0.3, H / 2, f * (half - 0.3), 0.1, H, 0.1, TEAL); s.beam(i, [out - 0.1, H], [inn + 0.1, H], f * (half - 0.3), 0.08, [0.14, 0.14], TEAL);
  }
  s.box(i, inn + 0.3, H - 0.07, 0, 0.08, 0.14, L - 0.6, TEAL);
  s.box(i, wall, 1.2, 0, 0.09, 2.3, L - 0.8, c.back); for (let f = -half + 0.7; f < half - 0.5; f += 0.6) s.box(i, wall - 0.05, 1.2, f, 0.02, 2.28, 0.03, c.seam);
  const seat = Math.min(3, L * 0.36); for (const f of [-1, 1]) bench(s, i, wall - 0.4, f * (L / 4), seat, '#a9713f', true);
  s.box(i, wall - 0.08, 1.45, 0, 0.05, 1.3, 1, c === PALE ? '#2d3f58' : '#2b4f9a'); // the case with the map
  for (const f of [-L / 4, L / 4]) s.box(i, i.r, H - 0.02, f, 0.14, 0.05, 1.2, LIT);
}

/** Ullevål stadion's roofs: vaults of grey-blue sheets along the platform, on beams of red-brown steel over two pairs of dark posts, with a bench between them. */
export function arched({ i, s }: Site): void {
  const L = i.along, out = i.r + i.across / 2, inn = i.r - i.across / 2 - 0.1, mid = (out + inn) / 2, half = (out - inn) / 2, low = 2.62, rise = 0.66, R = (half * half + rise * rise) / (2 * rise), n = 10, wide = Math.asin(half / R);
  const at = (k: number, d: number): [number, number] => { const a = wide * ((2 * k) / n - 1); return [mid + Math.sin(a) * (R + d), low + rise - R + Math.cos(a) * (R + d)]; };
  for (let k = 0; k < n; k++) {
    const a = wide * ((2 * k + 1) / n - 1), up: [number, number, number] = [Math.sin(a), Math.cos(a), 0];
    for (const [d, side] of [[0.05, 1], [0, -1]] as const) { const [p, q] = [at(k, d), at(k + 1, d)]; s.flat(i, [...p, -L / 2], [...q, -L / 2], [...q, L / 2], [...p, L / 2], [up[0] * side, up[1] * side, 0], side > 0 ? '#93a5b0' : '#74858f', { top: side > 0 ? 1 : 0 }); }
    for (let f = -L / 2; f < L / 2 + 0.01; f += L / Math.round(L / 0.62)) { const edge = Math.abs(f) > L / 2 - 0.05; s.beam(i, at(k, edge ? 0.07 : 0.075), at(k + 1, edge ? 0.07 : 0.075), f, edge ? 0.07 : 0.03, edge ? [0.16, 0.16] : [0.03, 0.03], edge ? '#4b585f' : '#7f929d'); }
  }
  for (const r of [inn, out]) s.box(i, r, low + 0.02, 0, 0.06, 0.12, L, '#4b585f');
  for (const f of [-L / 2 + 1.1, L / 2 - 1.1]) {
    s.box(i, mid, low - 0.06, f, half * 2 - 0.5, 0.24, 0.12, '#5e2d2a'); for (const r of [mid + 0.28, mid - 0.28]) s.box(i, r, low / 2, f, 0.16, low, 0.16, '#26292c');
    for (const side of [-1, 1]) s.beam(i, [mid + side * 0.3, low + 0.02], [mid + side * (half - 0.35), low + 0.22], f, 0.08, [0.1, 0.1], '#5e2d2a');
  }
  s.box(i, mid, low - 0.05, 0, 0.12, 0.2, L - 0.6, '#26292c'); bench(s, i, mid - 0.7, 0, Math.min(3, L - 2.8)); s.box(i, mid, low - 0.2, 0, 0.14, 0.05, 1.2, LIT);
}

/** Kolsås: one long flat roof of timber laths over the island, on a row of dark steel posts along its middle. Each platform has its half of it. */
export function lathed({ i, s }: Site): void {
  const L = i.along + 0.38, out = i.wall! + 0.32, inn = i.r - i.across / 2 - 0.1, H = 3.05, n = Math.round(L / 0.3), PINE = '#b27a45', IRON = '#2b3136';
  s.box(i, (inn + out) / 2, H + 0.3, 0, out - inn, 0.12, L, '#767c7f', 1); s.box(i, inn, H + 0.26, 0, 0.12, 0.22, L, IRON);
  s.flat(i, [inn, H + 0.06, -L / 2], [out, H + 0.06, -L / 2], [out, H + 0.06, L / 2], [inn, H + 0.06, L / 2], [0, -1, 0], PINE, { kind: Finish.boards }, [[0, 0], [out - inn, 0], [out - inn, L], [0, L]]);
  for (let r = inn + 0.35; r < out - 0.3; r += 0.42) s.box(i, r, H + 0.02, 0, 0.05, 0.09, L, '#8f5d31');
  for (let k = 0; k < n; k++) s.box(i, inn + 0.02, H - 0.02, -L / 2 + ((k + 0.5) * L) / n, 0.05, 0.42, 0.12, k % 3 ? PINE : '#a56c39');
  for (const f of [-L / 4, L / 4]) { s.box(i, out - 0.1, H / 2, f, 0.2, H, 0.3, IRON); s.beam(i, [out, H], [inn + 0.5, H], f, 0.16, [0.3, 0.16], IRON); }
  s.box(i, out - 0.09, H - 0.1, 0, 0.18, 0.3, L, IRON); s.box(i, i.r - 0.2, H - 0.04, 0, 0.14, 0.05, 1.2, LIT); bench(s, i, out - 0.55, 0, 2.4);
}

/** Roofs of Røabanen's outer stations: a thin sheet that rises towards the track on brackets of red-brown steel over two rows of black posts, with glass behind (Eiksmarka) or short walls of red-brown boards with benches (Hovseter, Østerås). */
export function tilted(at: Site): void {
  const { i, s } = at, glass = at.p.site.name === 'Eiksmarka', L = i.along, wall = i.wall!, out = i.r + i.across / 2, inn = i.r - i.across / 2, low = 2.45, high = 3.05, n = Math.max(2, Math.round(L / 3)), step = (L - 1) / n, line = (r: number): number => low + ((out - r) / (out - inn)) * (high - low);
  const top = (d: number): [number, number, number][] => [[out + 0.1, line(out) + d, -L / 2], [out + 0.1, line(out) + d, L / 2], [inn - 0.1, line(inn) + d, L / 2], [inn - 0.1, line(inn) + d, -L / 2]], up = top(0.12), under = top(0.02), rise = (high - low) / (out - inn);
  s.flat(i, up[0], up[1], up[2], up[3], [rise, 1, 0], glass ? '#9ba1a4' : '#7f909a', { top: 1 }); s.flat(i, under[0], under[1], under[2], under[3], [-rise, -1, 0], '#8b5a48', { kind: Finish.boards }, [[0, 0], [0, L], [out - inn, L], [out - inn, 0]]);
  s.box(i, inn - 0.1, line(inn) + 0.06, 0, 0.05, 0.16, L, RUST); s.box(i, out + 0.1, line(out) + 0.06, 0, 0.05, 0.16, L, RUST); for (const f of [-L / 2, L / 2]) s.beam(i, [out + 0.1, line(out) + 0.13], [inn - 0.1, line(inn) + 0.13], f, 0.05, [0.15, 0.15], RUST);
  for (let k = 0; k <= n; k++) {
    const f = -L / 2 + 0.5 + k * step; s.beam(i, [out - 0.1, line(out)], [inn + 0.1, line(inn)], f, 0.09, [0.34, 0.1], RUST);
    for (const r of [wall, wall - 0.85]) s.box(i, r, (line(r) - 0.2) / 2, f, 0.09, line(r) - 0.2, 0.09, '#24272a');
    if (!glass && k < n && k % 2 === 0) {
      s.box(i, wall, 1.05, f + step / 2, 0.08, 1.9, step - 0.12, '#7d3a2c'); for (let x = 0.2; x < step - 0.1; x += 0.24) s.box(i, wall - 0.045, 1.05, f + x, 0.02, 1.88, 0.03, '#5e2a20');
      for (const x of [0.06, step - 0.06]) s.box(i, wall - 0.4, 1.05, f + x, 0.8, 1.9, 0.07, '#7d3a2c'); bench(s, i, wall - 0.42, f + step / 2, step - 0.4);
    }
    if (glass && k < n) { pane(at, wall, f + 0.06, wall, f + step - 0.06, 0.15, 2.1); s.box(i, wall, 2.13, f + step / 2, 0.05, 0.06, step, '#24272a'); if (k % 2 === 0) bench(s, i, wall - 0.42, f + step / 2, Math.min(2.2, step - 0.5)); }
  }
  s.box(i, wall - 0.42, 1.1, L / 2 - 0.42, 0.75, 1.9, 0.12, '#2b5ba8'); // the blue board at the end
}

/** Lamps of the line up to Frognerseteren: a slim grey mast with a round shade on an arm, and at Holmenkollen on two. */
export function lamp({ i, s, p }: Site): void {
  const two = p.site.name === 'Holmenkollen', top = two ? 5.6 : 4.9;
  s.post(i, i.r, 0, top, 0.06, POST); s.box(i, i.r, 0.03, 0, 0.3, 0.06, 0.3, POST);
  for (const [dr, df] of two ? [[-1.5, 1.1], [-1.2, -1.5]] : [[-0.95, 0]]) {
    // The arm, straight out to the shade and a little up: its four sides, as it may lie at a slant to the platform.
    const l = Math.hypot(dr, df), nr = -df / l, nf = dr / l, w = 0.026, at = (t: number, side: number, up: number): [number, number, number] => [i.r + dr * t + nr * w * side, top - 0.06 + 0.16 * t + up * w, df * t + nf * w * side];
    for (const o of [-1, 1]) { s.flat(i, at(0, o, -1), at(1, o, -1), at(1, o, 1), at(0, o, 1), [nr * o, 0, nf * o], POST); s.flat(i, at(0, -1, o), at(1, -1, o), at(1, 1, o), at(0, 1, o), [0, o, 0], POST, { top: o > 0 ? 1 : 0.7 }); }
    const r = i.r + dr, u = top + 0.12, ring = (k: number, h: number, q: number): [number, number, number] => [r + Math.cos((k / 10) * Math.PI * 2) * q, h, df + Math.sin((k / 10) * Math.PI * 2) * q];
    for (let k = 0; k < 10; k++) { const a = ((k + 0.5) / 10) * Math.PI * 2; s.flat(i, ring(k, u - 0.06, 0.29), ring(k + 1, u - 0.06, 0.29), ring(k + 1, u + 0.1, 0.17), ring(k, u + 0.1, 0.17), [Math.cos(a), 0.8, Math.sin(a)], POST, { top: 0.7 }); s.flat(i, ring(k, u + 0.1, 0.17), ring(k + 1, u + 0.1, 0.17), [r, u + 0.16, df], [r, u + 0.16, df], [0, 1, 0], POST, { top: 1 }); s.flat(i, ring(k, u - 0.06, 0.29), ring(k + 1, u - 0.06, 0.29), [r, u - 0.06, df], [r, u - 0.06, df], [0, -1, 0], LIT); }
  }
}
