import { lamps as light } from '../../shade/lamps';
import type { Point } from '../landmarks/builder';
import { PLAIN, area, at, face, walls, type Kit, type Plan } from './kit';
import { ASIDE, DECK, EDGE, FOOT, GARDEN, HEAD, HIGH, LOW, SMALL, STEPS, TOWER, W0, W1 } from './steps';
import { SIGN, WINDOW } from './textures';

const BRICK = '#8d6f62', PAVING = '#a09b92', STEEL = '#a9bfae', BRONZE = '#5b4d40', POST = '#6b6f70', SOIL = '#3a3533';
export { DECK };

/** Clock tower, built in 1987: a granite foot, a glazed steel shaft and four boxes with clocks and louvres. */
export function tower(k: Kit, p: number[], ground: number): Plan {
  // The mapped outline is two of the four boxes of the head, corner to corner. Their sides give the direction.
  const q: Plan = []; for (let i = 0; i < p.length; i += 2) q.push(at(p[i], p[i + 1]));
  const side = q.map((a, i) => face(a, q[(i + 1) % q.length])).filter((f) => Math.abs(f.dv) > Math.abs(f.du)).sort((a, b) => b.len - a.len)[0];
  const s = side.dv > 0 ? -1 : 1, d = [side.du * s, side.dv * s], out = [d[1], -d[0]];
  const span = (e: number[]) => { const t = q.map(([u, v]) => u * e[0] + v * e[1]); return (Math.min(...t) + Math.max(...t)) / 2; };
  const cd = span(d), co = span(out), centre = (a: number, b: number): [number, number] => [(cd + a) * d[0] + (co + b) * out[0], (cd + a) * d[1] + (co + b) * out[1]];
  // Corners north-west, south-west, south-east, north-east; so the faces are west, south, east, north.
  const square = (h: number, a = 0, b = 0): Plan => [centre(a - h, b + h), centre(a + h, b + h), centre(a + h, b - h), centre(a - h, b - h)];
  const foot = ground + 10.4, neck = foot + 20.6, crown = neck + 4, top = crown + 4.7, H = 2.45;

  const base = square(H);
  walls(base).forEach((f, i) => {
    k.panel('stone', f, 0, f.len, ground - 1, foot, 0, BRICK, 1, [0, 0, f.len / 2, 5.6]);
    k.panel('glass', f, 1.1, f.len - 0.5, ground + 4.3, foot - 2.3, 0.04, '#ffffff', 1, WINDOW.shutter);
    k.panel('glass', f, 1.1, f.len - 0.5, ground + (i % 2 ? 2.6 : 0.6), ground + 3.8, 0.04, '#ffffff', 0.9, WINDOW.shutter);
    if (i % 2) k.panel('glass', f, 1.5, f.len - 0.9, ground, ground + 2.5, 0.05, '#ffffff', 1, WINDOW.door);
    k.panel('decal', f, 0.3, f.len - 0.3, foot - 1.7, foot - 0.8, 0.06, '#ffffff', 1, SIGN.tower);
  });
  k.cap(base, foot, BRICK);
  k.belt(base, foot - 0.3, foot, 0.1, BRICK, 0.9);

  const shaft = square(H - 0.25), level = (neck - foot) / 5;
  walls(shaft).forEach((f, i) => {
    const c = f.len / 2;
    k.panel('brick', f, 0, f.len, foot, neck, 0, '#ffffff', 1, PLAIN);
    // Pairs of columns in the middle of each side, carried on through the gap in the head.
    for (const x of [c - 0.32, c + 0.32]) { const [u, , v] = k.at(f, x, 0, 0.05); k.tube([{ p: [u, foot, v], r: 0.15 }, { p: [u, top, v], r: 0.15 }], '#9fc3a4', 6); }
    const [u, , v] = k.at(f, 0, 0, 0); k.tube([{ p: [u, foot, v], r: 0.07 }, { p: [u, neck, v], r: 0.07 }], STEEL, 4);
    for (let j = 0; j < 5; j++) {
      const y = foot + j * level;
      k.rod(k.at(f, 0.1, y, -0.1), k.at(f, f.len - 0.1, y + level, -0.1), 0.045, STEEL);
      k.rod(k.at(f, f.len - 0.1, y, -0.1), k.at(f, 0.1, y + level, -0.1), 0.045, STEEL);
      // Neon tubes around the shaft. By day they are pale with a touch of red.
      for (let t = 0; t < 5; t++) k.rod(k.at(f, -0.25, y + (t + 0.5) * (level / 5), 0.28), k.at(f, f.len + 0.25, y + (t + 0.5) * (level / 5), 0.28), 0.035, t % 2 ? '#d8cdc4' : '#d9705f');
      // The stair inside climbs one side per half floor.
      const a = k.at(f, 0.5, 0, -0.5), b = k.at(f, f.len - 0.5, 0, -0.5), a2 = k.at(f, 0.5, 0, -1.3), b2 = k.at(f, f.len - 0.5, 0, -1.3), y0 = y + (i * level) / 4, y1 = y0 + level / 4;
      k.quad('stone', [a[0], y0, a[2]], [b[0], y1, b[2]], [b2[0], y1, b2[2]], [a2[0], y0, a2[2]], '#8fa6ae', PLAIN, 0.8);
      k.quad('stone', [a[0], y0 - 0.1, a[2]], [b[0], y1 - 0.1, b[2]], [b[0], y1 + 0.35, b[2]], [a[0], y0 + 0.35, a[2]], '#8fa6ae', PLAIN, 0.95);
    }
  });
  for (let j = 1; j <= 5; j++) k.belt(square(H - 0.35), foot + j * level - 0.18, foot + j * level, 0.06, STEEL);

  // Head: four boxes with a gap between them. On every side one box has the clock and the other louvres,
  // so that two clocks meet at the south-west and the north-east corner.
  const size = 1.75, off = 1.95;
  for (const a of [-off, off]) for (const b of [-off, off]) {
    const box = square(size, a, b);
    walls(box).forEach((f, i) => {
      const outer = [b > 0, a > 0, b < 0, a < 0][i], clock = [a > 0, b > 0, a < 0, b < 0][i];
      k.panel('glass', f, 0, f.len, neck, crown, 0, '#ffffff', outer ? 1 : 0.6, WINDOW.louvre);
      if (!outer) return;
      k.bar(f, -0.06, f.len + 0.06, crown - 0.16, crown + 0.06, 0, 0.1, '#3d4a6b');
      k.bar(f, -0.06, f.len + 0.06, neck - 0.14, neck + 0.08, 0, 0.1, '#3d4a6b');
      for (const x of [0, f.len - 0.12]) k.bar(f, x, x + 0.12, neck + 0.08, crown - 0.16, 0, 0.08, '#c7d6c4');
      if (clock) k.panel('decal', f, 0.18, f.len - 0.18, neck + 0.45, neck + 0.45 + f.len - 0.36, 0.09, '#ffffff', 1, SIGN.clock);
    });
    k.cap(box, crown, '#6f7680');
    k.cap([...box].reverse(), neck - 0.02, '#39425c', 0.8, 'stone');
    // Guys from the crown to the outer corners.
    const [cu, cv] = centre(a * 1.8, b * 1.8), [tu, tv] = centre(a * 0.3, b * 0.9);
    k.rod([cu, crown, cv], [tu, top - 0.3, tv], 0.035, '#dfe6de');
  }
  for (const [a, b] of [[1, 0], [0, 1]]) {
    const p0 = centre(a * 2.2, b * 2.2), p1 = centre(-a * 2.2, -b * 2.2);
    for (const y of [top - 0.15, top - 1.1]) k.rod([p0[0], y, p0[1]], [p1[0], y, p1[1]], 0.1, '#d3ddd0');
    k.rod([p0[0], crown + 0.3, p0[1]], [p1[0], top - 1.1, p1[1]], 0.06, '#d3ddd0');
    k.rod([p1[0], crown + 0.3, p1[1]], [p0[0], top - 1.1, p0[1]], 0.06, '#d3ddd0');
    const r0 = centre(a * 7, b * 7), r1 = centre(-a * 7, -b * 7);
    k.rod([r0[0], neck - 0.1, r0[1]], [r1[0], neck - 0.1, r1[1]], 0.05, '#9aa39d');
  }
  const [mu, mv] = centre(0, 0);
  k.tube([{ p: [mu, crown, mv], r: 0.12 }, { p: [mu, top + 2, mv], r: 0.09 }, { p: [mu, top + 6.4, mv], r: 0.03 }], '#dfe6de', 6);
  k.prism(base, ground - 1, foot); k.prism(square(H), foot, neck); k.prism(square(size + off), neck, crown);
  return base;
}

/** Upper level with its granite wall towards the trams, and the two flights of steps. */
export function deck(k: Kit, base: Plan | undefined): void {
  // Steps, from OpenStreetMap: 27 up from the lower square, and a smaller flight at the corner by Byporten. See steps.ts.
  const foot = FOOT.map((p) => at(...p)), head = HEAD.map((p) => at(...p));
  const corner = base?.[0] ?? at(...TOWER), low = LOW.map((p) => at(...p)), high = HIGH.map((p) => at(...p));
  const mix = (a: [number, number], b: [number, number], t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const edge: Plan = [...EDGE.map((p) => at(...p)), corner];
  if (area(edge) < 0) edge.reverse();
  k.cap(edge, DECK, PAVING);
  k.prism(edge, 1, DECK - 1.2); // lower than the paving, so that the van at the head of the steps does not bump into it: the ground there stops whoever comes from below

  /** A thin wall for the camera and for whoever walks or drives: from `a` to `b` in `n` pieces, `top` high at each end. */
  const wall = (a: [number, number], b: [number, number], y0: number, top: [number, number], n = 1, thick = 0.4) => {
    for (let i = 0; i < n; i++) {
      const p = mix(a, b, i / n), q = mix(a, b, (i + 1) / n), f = face(p, q), [u, v] = [f.dv * thick, -f.du * thick];
      k.prism([p, q, [q[0] - u, q[1] - v], [p[0] - u, p[1] - v]], y0, Math.max(top[0] + ((top[1] - top[0]) * i) / n, top[0] + ((top[1] - top[0]) * (i + 1)) / n));
    }
  };
  const masonry = (a: [number, number], b: [number, number], y0: number, parapet: number) => {
    const f = face(a, b);
    k.panel('stone', f, 0, f.len, y0, DECK + parapet, 0, BRICK, 1, [0, y0 / 2, f.len / 2, (DECK + parapet) / 2]);
    if (!parapet) return f;
    k.bar(f, 0, f.len, DECK + parapet - 0.12, DECK + parapet + 0.06, -0.45, 0.08, '#a58d80');
    const back = face(b, a);
    k.panel('stone', back, 0, back.len, DECK, DECK + parapet, 0.4 - 0.8, BRICK, 0.9, [0, 0, back.len / 2, parapet / 2]);
    wall(a, b, DECK - 1.5, [DECK + parapet, DECK + parapet]);
    return f;
  };
  // Towards the trams: the office wall with shuttered windows, seen from the platforms.
  const office = masonry(at(1260.1, 775.2), corner, 2, 1), long = masonry(at(1265.2, 756.9), at(1260.1, 775.2), 2, 1);
  k.bays(long, 1, long.len - 1, 3.7, 5.5, 4, WINDOW.shutter, 0.04);
  k.bays(office, 1, office.len - 0.8, 3.5, 5.4, 3.6, WINDOW.shutter, 0.04);
  masonry(high[0], low[0], 2.5, 0); masonry(at(1284.1, 741.8), high[0], 2.5, 0.9);
  masonry(at(1278.5, 801), at(1286.2, 803), 2, 0.9); masonry(at(1286.2, 803), at(1293.9, 803.6), 2, 0.9);
  wall(low[0], high[0], 1, [SMALL.y0 + 0.4, DECK], 4, -0.4); // the side of the small flight, for those on it

  const flight = (a: [number, number][], b: [number, number][], y0: number, n: number, css: string) => {
    for (let i = 0; i < n; i++) {
      const y = y0 + ((i + 1) * (DECK - y0)) / n, p = a.map((c, j) => mix(c, b[j], i / n)), q = a.map((c, j) => mix(c, b[j], (i + 1) / n)), f = face(p[0], p[1]);
      k.panel('stone', f, 0, f.len, i ? y - (DECK - y0) / n : y0 - 1.5, y, 0, css, 0.72, PLAIN);
      if (i < n - 1) k.quad('top', [p[0][0], y, p[0][1]], [p[1][0], y, p[1][1]], [q[1][0], y, q[1][1]], [q[0][0], y, q[0][1]], '#bba79b', PLAIN, 1);
    }
  };
  // A wall stands between the tower and the steps, so these begin a little further along.
  const a0 = mix(foot[0], foot[1], ASIDE), b0 = mix(head[0], head[1], ASIDE);
  masonry(head[0], b0, 1.5, 0.95);
  flight([a0, foot[1]], [b0, head[1]], STEPS.y0, STEPS.n, '#a88f83');
  flight([low[1], low[0]], [high[1], high[0]], SMALL.y0, SMALL.n, '#a88f83');
  const cheek = (a: [number, number], b: [number, number], y0: number, flip: boolean) => {
    const f = flip ? face(b, a) : face(a, b), [p, q] = flip ? [b, a] : [a, b], h = flip ? [DECK + 0.5, y0 + 0.5] : [y0 + 0.5, DECK + 0.5];
    for (const s of [0, -0.4]) k.quad('stone', k.at(f, 0, y0 - 1.5, s), k.at(f, f.len, y0 - 1.5, s), k.at(f, f.len, h[1], s), k.at(f, 0, h[0], s), BRICK, PLAIN, 0.95);
    k.quad('top', [p[0], h[0], p[1]], [q[0], h[1], q[1]], k.at(f, f.len, h[1], -0.4), k.at(f, 0, h[0], -0.4), '#a58d80', PLAIN);
    wall(p, q, y0 - 1.5, [h[0], h[1]], 6);
  };
  cheek(a0, b0, STEPS.y0, true);
  // Stepped water garden along the east side of the steps.
  const w0 = at(...W0), w1 = at(...W1);
  cheek(foot[1], head[1], STEPS.y0, false);
  for (let i = 0; i < GARDEN.n; i++) {
    const a = mix(foot[1], head[1], i / GARDEN.n), b = mix(w0, w1, i / GARDEN.n), f = face(a, b), y = GARDEN.y0 + (i + 1) * GARDEN.rise, deep = Math.hypot(w1[0] - w0[0], w1[1] - w0[1]) / GARDEN.n;
    k.bar(f, 0.45, f.len, 1.8, y, -deep, 0, '#cfc9bd');
  }
  cheek(w0, w1, 3, false);
  // Handrails on the steps.
  for (const s of [0.36, 0.58, 0.8]) {
    const a = mix(foot[0], foot[1], s), b = mix(head[0], head[1], s), n = 5;
    k.rod([a[0], 3.75, a[1]], [b[0], DECK + 0.95, b[1]], 0.035, '#8b8f91');
    wall(a, b, STEPS.y0 - 1, [3.75, DECK + 0.95], 6, 0.08);
    for (let i = 0; i <= n; i++) { const c = mix(a, b, i / n), y = 2.75 + ((DECK - 2.75) * i) / n; k.rod([c[0], y, c[1]], [c[0], y + 1, c[1]], 0.03, '#8b8f91'); }
  }
}

/** Elena Engelsen's bronze tiger, 4.5 m long, walking south. */
export function tiger(k: Kit, x: number, z: number, ground: number): void {
  const heading = [0.42, -0.907]; // along the front of the old station, as u, v
  const to = (a: number, y: number, s: number): Point => { const [u, v] = at(x, z); return [u + heading[0] * a + heading[1] * s, ground + y, v + heading[1] * a - heading[0] * s]; };
  const turn = Math.atan2(heading[0], heading[1]); // side vector of the rings, level and across the body
  const limb = (css: string, sides: number, ...r: [number, number, number, number, number?][]) => k.tube(r.map(([a, y, s, w, h]) => ({ p: to(a, y, s), r: w, r2: h ?? w })), css, sides, turn);
  // Trunk from rump to neck, with a hanging belly and high shoulders.
  limb(BRONZE, 12, [-1.5, 1.3, 0, 0.06], [-1.42, 1.3, 0, 0.26, 0.3], [-1.15, 1.3, 0, 0.36, 0.43], [-0.75, 1.29, 0, 0.36, 0.42], [-0.3, 1.24, 0, 0.37, 0.43], [0.15, 1.25, 0, 0.38, 0.46], [0.5, 1.32, 0, 0.38, 0.5], [0.8, 1.38, 0, 0.32, 0.42], [1.1, 1.36, 0, 0.26, 0.32], [1.35, 1.33, 0, 0.24, 0.27]);
  // The stripes are cut into the bronze; here they are slightly raised dark hoops.
  for (const [a, y, w, h] of [[-1.2, 1.3, 0.36, 0.43], [-0.93, 1.3, 0.365, 0.43], [-0.62, 1.28, 0.365, 0.425], [-0.33, 1.245, 0.375, 0.435], [-0.05, 1.245, 0.378, 0.45], [0.24, 1.265, 0.385, 0.47], [0.66, 1.35, 0.355, 0.466], [0.95, 1.37, 0.295, 0.375]])
    limb('#31281f', 12, [a - 0.035, y, 0, w + 0.004, h + 0.004], [a, y, 0, w + 0.012, h + 0.012], [a + 0.035, y, 0, w + 0.004, h + 0.004]);
  // Head, carried low, with jaws apart.
  limb(BRONZE, 10, [1.2, 1.34, 0, 0.22, 0.25], [1.38, 1.37, 0, 0.34, 0.35], [1.6, 1.34, 0, 0.32, 0.3], [1.76, 1.28, 0, 0.22, 0.2], [1.98, 1.24, 0, 0.18, 0.14], [2.05, 1.22, 0, 0.1, 0.08]);
  limb('#3d342d', 8, [1.5, 1.14, 0, 0.17, 0.1], [1.75, 1.03, 0, 0.14, 0.07], [1.92, 0.99, 0, 0.08, 0.05]);
  for (const s of [-1, 1]) {
    k.egg(to(1.4, 1.7, 0.23 * s), [0.1, 0.12, 0.06], BRONZE, 0, 6);
    for (const y of [1.14, 1.06]) limb('#cfc5ae', 4, [1.9, y, 0.07 * s, 0.018], [1.91, y + (y > 1.1 ? -0.06 : 0.06), 0.07 * s, 0.006]);
  }
  // Legs in a walk: a = where the paw is, up the leg to shoulder or hip.
  const leg = (hip: number, paw: number, s: number, hind: boolean) => {
    const knee = hind ? hip + 0.16 : (hip + paw) / 2 + 0.04, hock = hind ? paw - 0.16 : paw - 0.03;
    limb(BRONZE, 8, [hip, 1.35, s * 0.2, 0.14, 0.2], [hip + 0.02, 1.08, s * 0.24, 0.17, 0.25], [knee, 0.72, s * 0.24, 0.13, 0.16], [hock, 0.38, s * 0.23, 0.09, 0.1], [hock + 0.04, 0.16, s * 0.23, 0.09, 0.1], [hock + 0.06, 0.0, s * 0.23, 0.12, 0.14]);
    k.egg(to(paw + 0.06, 0.08, s * 0.23), [0.14, 0.1, 0.16], BRONZE, 0, 8);
  };
  leg(0.62, 1.12, 1, false); leg(0.62, 0.3, -1, false); leg(-1.1, -0.72, -1, true); leg(-1.1, -1.5, 1, true);
  limb(BRONZE, 7, [-1.42, 1.42, 0, 0.1], [-1.7, 1.22, 0.02, 0.075], [-1.9, 0.86, 0.06, 0.065], [-2.12, 0.6, 0.1, 0.06], [-2.35, 0.58, 0.12, 0.055], [-2.46, 0.68, 0.12, 0.03]);
  k.prism([[-1.6, 0.4], [-1.6, -0.4], [2, -0.4], [2, 0.4]].map(([a, s]) => { const q = to(a, 0, s); return [q[0], q[2]]; }), ground, ground + 1.7);
}

export interface Spot { x: number; z: number; y: number }
/** Masts, planters, seats and the flagpole. */
export function furniture(k: Kit, masts: Spot[], planters: Spot[], benches: (Spot & { to: [number, number] })[], lamps: Spot[]): void {
  for (const { x, z, y } of masts) {
    const [u, v] = at(x, z);
    k.tube([{ p: [u, y - 0.5, v], r: 0.17 }, { p: [u, y + 13, v], r: 0.1 }], POST, 8);
    const f = { u: u - 1, v: v - 0.15, du: 1, dv: 0, len: 2 };
    k.bar(f, 0.2, 2.6, y + 12.3, y + 12.45, -0.5, 0.2, '#b9bdbd');
    k.bar(f, 0.1, 1.9, y + 9, y + 9.3, -0.4, 0.1, POST);
  }
  for (const { x, z, y } of planters) {
    const [u, v] = at(x, z);
    k.tube([{ p: [u, y - 0.2, v], r: 0.32 }, { p: [u, y + 0.22, v], r: 0.4 }, { p: [u, y + 0.5, v], r: 0.82 }, { p: [u, y + 0.68, v], r: 0.98 }, { p: [u, y + 0.7, v], r: 0.9 }], SOIL, 12);
    k.egg([u, y + 0.7, v], [0.86, 0.3, 0.86], '#7a3347', 0, 8);
  }
  for (const { x, z, y, to } of benches) {
    const f = face(at(x, z), at(...to));
    k.bar(f, 0, f.len, y + 0.36, y + 0.46, 0, 0.5, '#5b4636');
    for (let i = 0; i < 4; i++) { const s = 0.2 + (i * (f.len - 0.5)) / 3; k.bar(f, s, s + 0.1, y - 0.3, y + 0.36, 0.05, 0.45, '#2f3133'); }
  }
  for (const { x, z, y } of lamps) {
    const [u, v] = at(x, z);
    k.post(u, v, y - 0.3, y + 4.4, 0.08, POST);
    k.tube([{ p: [u, y + 4.4, v], r: 0.1 }, { p: [u, y + 4.5, v], r: 0.36 }, { p: [u, y + 4.62, v], r: 0.3 }], '#d9dcda', 8); light.add(x, y + 4.5, z, { reach: 1.2 });
  }
}

export function flagpole(k: Kit, x: number, z: number, y: number): void {
  const [u, v] = at(x, z);
  k.tube([{ p: [u, y, v], r: 0.08 }, { p: [u, y + 11, v], r: 0.04 }], '#e8e8e4', 6);
  for (const s of [1, -1]) { const f = face([u, v], [u + 2, v - 0.8]), g = s > 0 ? f : face([u + 2, v - 0.8], [u, v]); k.panel('decal', g, 0, g.len, y + 9.3, y + 10.9, 0.01, '#ffffff', 1, s > 0 ? SIGN.flag : [SIGN.flag[2], SIGN.flag[1], SIGN.flag[0], SIGN.flag[3]]); }
}

/** Café canopies outside Byporten. */
export function canopies(k: Kit, a: [number, number], b: [number, number], y: number): void {
  const f = face(at(...a), at(...b)), n = Math.floor(f.len / 5);
  for (let i = 0; i < n; i++) {
    const x0 = (i * f.len) / n + 0.15, x1 = ((i + 1) * f.len) / n - 0.15, p = (x: number, h: number, o: number) => k.at(f, x, y + h, o);
    k.quad('top', p(x0, 2.5, 3.6), p(x1, 2.5, 3.6), p(x1, 3.1, 0.6), p(x0, 3.1, 0.6), '#d5c7ad', PLAIN);
    k.panel('stone', f, x0, x1, y + 2.2, y + 2.5, 3.6, '#c9b999', 1, PLAIN);
    for (const x of [x0 + 0.1, x1 - 0.1]) { const q = p(x, 0, 3.5); k.post(q[0], q[2], y, y + 2.5, 0.04, '#4a4a48', 4); }
  }
  k.bar(f, 0, f.len, y, y + 0.75, 3.75, 4.1, '#3f4a3b');
}
