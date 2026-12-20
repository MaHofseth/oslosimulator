import type { Brush, P, Side, Spot } from './brush';
import { at, on, ring, side, sides } from './brush';
import { rgb, type Vec } from '../mesh';
import type { Model } from './models';

/**
 * What stands a little off the lines and is known by everybody there: Ullern kirke, whose tower shows over the trees, and the shopping
 * centre CC Vest with the offices over it, down the street from the level crossing at Lilleaker. Then two walls of granite by line 17. Outlines are the map's, heights Kartverket's
 * (dtm1 and dom1, December 2026), shapes and colours after photographs. Heights are metres over the ground at one spot.
 */
const PLAIN = 3, ROOF = 4, WHITE = '#efeeea', SLATE = '#6c6d70', GREEN = '#5f9480', BROWN = '#8a7a68';
const rect = (x0: number, z0: number, x1: number, z1: number): P[] => ring([[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as Spot[]);

/** A window or a door with a round head. */
function arch(b: Brush, s: Side, t: number, wide: number, y0: number, y1: number, css?: string, o = 0.06): void {
  const r = wide / 2, y = y1 - r, N = 4; if (css) b.flat(s, t - r, t + r, y0, y, css, o); else b.glass(s, t - r, t + r, y0, y, 1, 1, '#ffffff', o);
  const c = rgb(css ?? '#52606a'), p = (k: number): Vec => on(s, t - Math.cos((k / N) * Math.PI) * r, y + Math.sin((k / N) * Math.PI) * r, o);
  for (let k = 0; k < N; k += 2) b.out.quad(on(s, t, y, o), p(k + 2), p(k + 1), p(k), c, PLAIN);
}
/** Walls under a saddle roof, its ridge along the east-west or the north-south of the map. The gables stand a little over the roof. */
function nave(b: Brush, [x0, z0, x1, z1]: readonly [number, number, number, number], foot: number, eaves: number, ridge: number, east: boolean, roof = SLATE): P[] {
  const p = rect(x0, z0, x1, z1), c = rgb(WHITE), r = rgb(roof); b.bare(p, foot, eaves, WHITE);
  for (const s of sides(p)) if ((Math.abs(s.nx) > 0.5) === east) { b.out.quad(on(s, 0, eaves), on(s, s.long, eaves), on(s, s.long / 2, ridge + 0.5), on(s, s.long / 2, ridge + 0.5), c, PLAIN); for (const k of [-1, 1]) { const a = on(s, k < 0 ? 0 : s.long, eaves, 0.1), d = on(s, s.long / 2, ridge + 0.5, 0.1), e = on(s, k < 0 ? 0 : s.long, eaves, -0.35), f = on(s, s.long / 2, ridge + 0.5, -0.35); if (k < 0) b.out.quad(a, d, f, e, r, ROOF); else b.out.quad(d, a, e, f, r, ROOF); } }
  else { const out = 0.3, drop = ((ridge - eaves) * out) / ((east ? z1 - z0 : x1 - x0) / 2), mid = -(east ? z1 - z0 : x1 - x0) / 2; b.out.quad(on(s, 0, eaves - drop, out), on(s, s.long, eaves - drop, out), on(s, s.long, ridge, mid), on(s, 0, ridge, mid), r, ROOF); }
  return p;
}
const towards = (p: readonly P[], nx: number, nz: number): Side => sides(p).reduce((a, s) => (s.nx * nx + s.nz * nz > a.nx * nx + a.nz * nz ? s : a));

/** Ullern kirke by Harald Bødtker, 1903: a white cross with a broad square tower in its middle, under a tall green pyramid of copper. */
const church: Model = {
  ways: [92720810], make(b) {
    const y = b.ground(-4100, -780), low = y - 4, W = [-1, 0] as const, E = [1, 0] as const, N = [0, -1] as const, S = [0, 1] as const, plan: readonly (readonly [number, number, number, number, number])[] = [[-4115.2, -810.5, -4107.5, -807.3, 8.4], [-4115.4, -793.2, -4107.8, -789.9, 8.4], [-4092.9, -812.4, -4085.5, -806.8, 5], [-4092.9, -793.8, -4085.9, -787.4, 5]];
    const west = nave(b, [-4116.2, -807.5, -4104, -793], low, y + 10.5, y + 16, true), porch = nave(b, [-4121.3, -805.2, -4116.2, -795.6], low, y + 8.6, y + 12.2, true);
    const north = nave(b, [-4107.5, -813, -4092.8, -803], low, y + 11, y + 16.2, false), south = nave(b, [-4107.8, -797, -4092.8, -787], low, y + 11, y + 16.2, false);
    nave(b, [-4095, -807, -4088, -793.6], low, y + 10.5, y + 15.6, true);
    // The lower corners, and the round east end.
    for (const [x0, z0, x1, z1, h] of plan) { const p = rect(x0, z0, x1, z1); b.bare(p, low, y + h, WHITE); b.slab(p, y + h, y + h + 0.3, 0.2, SLATE); for (const s of sides(p)) if (s.long > 3 && s.nx * (x0 < -4100 ? -1 : 1) + Math.abs(s.nz) > 0.5) arch(b, s, s.long / 2, 1, y + h * 0.35, y + h * 0.8); }
    const apse = Array.from({ length: 9 }, (_, i): Spot => { const a = ((i / 8) - 0.5) * Math.PI; return [-4088 + Math.cos(a) * 5.3, -799.8 + Math.sin(a) * 5.3]; }), round = ring(apse); b.bare(round, low, y + 10, WHITE);
    for (const s of sides(round)) if (s.nx > -0.5) b.out.quad(on(s, 0, y + 9.9, 0.3), on(s, s.long, y + 9.9, 0.3), [-4088, y + 13, -799.8], [-4088, y + 13, -799.8], rgb(SLATE), ROOF);
    // The tower: three windows on every side, a stepped moulding under the eaves, and a cross on its roof.
    const tower = rect(-4106.4, -806.4, -4093.2, -793.8), top = y + 25; b.bare(tower, y + 11, top, WHITE); b.slab(tower, top - 1.3, top - 0.8, 0.15, WHITE); b.slab(tower, top - 0.5, top, 0.4, WHITE); b.slab(tower, y + 17.6, y + 18, 0.2, BROWN);
    b.spire(tower, top, 10.5, GREEN, 0.6); b.post(-4099.8, top + 10.2, -800.1, 0.09, 4, '#4a4f4c', 6); b.box(-4099.8, top + 12.9, -800.1, { ux: 1, uz: 0 }, 1.3, 0.16, 0.16, '#4a4f4c');
    for (const s of sides(tower)) for (const t of [-3.3, 0, 3.3]) { arch(b, s, s.long / 2 + t, 1.7, y + 18.2, y + 22.6); b.bar(s, s.long / 2 + t - 1.1, s.long / 2 + t + 1.1, y + 17.9, y + 18.2, 0.22, BROWN); }
    // Three tall windows in the arms, the middle one highest, and small ones under them.
    for (const s of [towards(north, ...N), towards(south, ...S)]) { for (const [t, h] of [[-2.7, 0], [0, 1], [2.7, 0]]) arch(b, s, s.long / 2 + t, 1.9, y + 4.6, y + 9.6 + h); b.bar(s, s.long / 2 - 4, s.long / 2 + 4, y + 4.2, y + 4.6, 0.2, BROWN); for (const t of [-3, -1, 1, 3]) arch(b, s, s.long / 2 + t, 0.8, y + 1.4, y + 2.6); }
    for (const p of [west, porch]) for (const d of [-1, 1]) { const s = towards(p, 0, d); for (const t of p === west ? [0.25, 0.6] : [0.5]) arch(b, s, s.long * t, 1.1, y + 4, y + 6.6); }
    const front = towards(porch, ...W); arch(b, front, front.long / 2, 4.4, y, y + 7.4, '#d9d3c6', 0.05); arch(b, front, front.long / 2, 2.6, y, y + 4.6, '#5a3d2c', 0.1); for (const t of [1.3, front.long - 1.3]) arch(b, front, t, 0.9, y + 3.4, y + 5.4);
    b.box(-4121, y + 12.6, -800.4, { ux: 1, uz: 0 }, 0.18, 1.6, 0.18, '#4a4f4c'); b.box(-4121, y + 13.4, -800.4, { ux: 0, uz: 1 }, 0.9, 0.18, 0.18, '#4a4f4c');
    const back = towards(round, ...E); arch(b, back, back.long / 2, 1, y + 4, y + 7.6);
  },
};

/** CC Vest, built from 1989 on: long and low, clad in grey metal over shop windows, with blue offices on its north end and a forecourt under a white roof like a V. */
const mall: Model = {
  ways: [1559924298], make(b, p) {
    const y = b.ground(-5108, 20), low = Math.min(...p.map((q) => b.ground(q.x, q.y))) - 1, METAL = '#b9bdbe', top = y + 5.2;
    // The north-east corner is the open forecourt, so the house itself stops behind it.
    const keep = p.filter((q) => !(q.x > -5176 && q.y < -4)), c = keep.findIndex((q) => Math.hypot(q.x + 5132.3, q.y + 5.7) < 0.1); if (c >= 0) keep.splice(c, 1);
    const body = ring([...keep.filter((q) => q.y > -5 || q.x < -5176)].map((q): Spot => [q.x, q.y]));
    for (const s of sides(body)) {
      if (s.long < 0.1) continue; const street = s.nx > 0.3 || s.nz < -0.5; b.flat(s, 0, s.long, low, y - 3.2, '#8b8d8d');
      if (street && s.long > 6) { b.glass(s, 0, s.long, y - 3.2, y + 0.9, Math.max(1, Math.round(s.long / 3)), 1, '#ffffff', 0); b.flat(s, 0, s.long, y + 0.9, top, METAL); for (let t = 6; t < s.long - 1; t += 6) b.bar(s, t - 0.12, t + 0.12, y - 3.2, top, 0.12, '#dfe1e0'); b.bar(s, 0, s.long, y + 0.8, y + 1.2, 0.25, '#e8e9e7'); }
      else b.flat(s, 0, s.long, y - 3.2, top, METAL);
    }
    b.lid(body, top - 0.5, '#85878a'); b.slab(rect(-5196, 60, -5150, 64), top - 0.5, top + 1.6, 0, '#a9adaf'); b.slab(rect(-5186, 96, -5140, 100), top - 0.5, top + 1.6, 0, '#a9adaf');
    // Seven floors of offices behind blue glass.
    const tower = ring([[-5221.4, -6.9], [-5192.3, -17.2], [-5182, 12], [-5211.1, 22.3]]); b.wrap(tower, top - 0.6, y + 19, 4, 2, '#8ea6ba'); b.slab(tower, y + 19, y + 19.4, 0.3, '#dfe3e5'); b.bare(tower, low, top - 0.6, '#a9b3bb');
    const upper = ring([[-5217, -5], [-5194, -13], [-5186, 10], [-5209, 18]]); b.wrap(upper, y + 19.4, y + 22.4, 1, 2, '#7d95aa'); b.lid(upper, y + 22.4, '#85878a');
    // The forecourt: white walls, a glass front between them, and the roof of two wings that slope down to one post.
    const wall = ring([[-5177, -13], [-5166, -17], [-5160, 0], [-5171, 4]]), shop = ring([[-5147, -2], [-5136, -6], [-5133, 3], [-5144, 7]]); for (const q of [wall, shop]) { b.bare(q, low, y + 5.6, '#f1f1ee'); b.lid(q, y + 5.6, '#9a9c9d'); }
    const front = side(at(-5160, 0), at(-5147, -2)); b.glass(front, 0, front.long, y - 1.4, y + 5, 6, 2, '#ffffff', 0);
    const wing = (a: Spot, d: Spot, up: number, e: Spot, f: Spot, down: number): void => { const A: [number, number, number] = [a[0], y + up, a[1]], D: [number, number, number] = [d[0], y + up, d[1]], F: [number, number, number] = [f[0], y + down, f[1]], G: [number, number, number] = [e[0], y + down, e[1]], u = (q: [number, number, number], k: number): [number, number, number] => [q[0], q[1] + k, q[2]];
      b.out.quad(A, D, F, G, rgb('#cfd6d9'), ROOF); b.out.quad(G, F, D, A, rgb('#eceeec'), PLAIN); for (const [m, n] of [[A, G], [D, F], [A, D]]) { b.out.quad(u(m, -0.45), u(n, -0.45), u(n, 0.15), u(m, 0.15), rgb('#f3f4f2'), PLAIN); b.out.quad(u(n, -0.45), u(m, -0.45), u(m, 0.15), u(n, 0.15), rgb('#f3f4f2'), PLAIN); } };
    wing([-5168, -27], [-5160, -3], 7, [-5153, -31.5], [-5147, -4], 3); wing([-5134, -10], [-5141, -34.5], 6, [-5147, -4], [-5153, -31.5], 3);
    for (const [x, z, h] of [[-5151.5, -27, 3], [-5148, -8, 3], [-5166, -25, 6.6], [-5140.5, -32, 5.6]]) { const g = b.ground(x, z) - 0.5; b.post(x, g, z, 0.28, Math.max(0.5, y + h - g), '#f3f4f2'); }
    // The main way in on the east side: a round roof on posts, and the red sign.
    const way = sides(body).filter((s) => s.nx > 0.4 && Math.abs(s.a.y - 122) < 12).reduce((a, s) => (Math.abs(s.a.y - 122) < Math.abs(a.a.y - 122) ? s : a)), [x, , z] = on(way, way.long / 2, 0), g = b.ground(x + 6, z + 2), N = 12;
    const roof = ring(Array.from({ length: N }, (_, i): Spot => [x + 1 + Math.cos((i / N) * Math.PI * 2) * 9, z + Math.sin((i / N) * Math.PI * 2) * 9])); b.slab(roof, g + 4, g + 4.6, 0, '#7d8588'); for (const k of [0, 2, 10]) { const q = roof[k], u = b.ground(q.x, q.y); b.post(q.x - 0.4, u - 0.4, q.y, 0.16, g + 4.4 - u, '#7e8486', 6); }
    const plate = side(at(x + 9, z + 4), at(x + 9, z - 4)), s = plate.nx > 0 ? plate : side(plate.b, plate.a); b.bar(s, 0, s.long, g + 4.4, g + 6.6, 0.12, '#c8202e', -0.12); b.word('CC VEST', s, s.long / 2, g + 4.9, 1.15, '#ffffff', 0.16);
  },
};

/**
 * A garden in front of a house of Trondheimsveien, held above the pavement by a wall of rough granite. The survey has the step in the ground, and the
 * stone was seen on photographs. `face` is the foot of the wall with the height of the step, `back` how far east the house stands there.
 */
const STONE = ['#9f9d98', '#918f8b', '#a8a6a1', '#96948f', '#888682'].map((c) => rgb(c));
const garden = (face: readonly (readonly [x: number, z: number, up: number])[], back: (z: number) => number): Model => ({
  at: [face[0][0], (face[0][1] + face.at(-1)![1]) / 2], make(b) {
    const q = face.map(([x, z, up]) => { const y = b.ground(x - 1.5, z); return { x, z, y, top: y + up, X: back(z) }; }), c = rgb('#8fa05f'), cap = rgb('#b5b0a6');
    for (let i = 1; i < q.length; i++) {
      const m = q[i], n = q[i - 1], s = side(at(m.x, m.z), at(n.x, n.z)), w = s.nx < 0 ? { l: m, r: n, s } : { l: n, r: m, s: side(at(n.x, n.z), at(m.x, m.z)) }, rows = Math.max(2, Math.round((m.top - m.y) / 0.6)), many = Math.max(2, Math.round(s.long / 1.3));
      const y = (t: number, k: number): number => { const foot = w.l.y + (w.r.y - w.l.y) * t - (k ? 0 : 0.6), top = w.l.top + (w.r.top - w.l.top) * t; return foot + (top - foot) * (k / rows); };
      for (let k = 0; k < rows; k++) for (let j = 0; j < many; j++) { const u = j / many, v = (j + 1) / many, css = STONE[(j * 3 + k * 7 + i * 5 + ((j * k) % 3)) % 5]; b.out.quad(on(w.s, u * s.long, y(u, k)), on(w.s, v * s.long, y(v, k)), on(w.s, v * s.long, y(v, k + 1)), on(w.s, u * s.long, y(u, k + 1)), css, PLAIN); }
      const l = w.s, t = l.long; b.out.quad(on(l, 0, w.l.top, 0.08), on(l, t, w.r.top, 0.08), on(l, t, w.r.top, -0.4), on(l, 0, w.l.top, -0.4), cap, ROOF); b.out.quad(on(l, 0, w.l.top - 0.02, -0.4), on(l, t, w.r.top - 0.02, -0.4), [w.r.X + 0.3, w.r.top - 0.02, w.r.z], [w.l.X + 0.3, w.l.top - 0.02, w.l.z], c, ROOF);
    }
    for (const [e, way] of [[q[0], -1], [q.at(-1)!, 1]] as const) { const s = way < 0 ? side(at(e.X + 0.3, e.z), at(e.x, e.z)) : side(at(e.x, e.z), at(e.X + 0.3, e.z)), o = s.nz * way > 0 ? s : side(s.b, s.a); b.flat(o, 0, o.long, e.y - 0.6, e.top, STONE[1]); }
  },
});
const rosenhoff = garden([[2819.8, -1326, 0.9], [2819, -1318, 1.1], [2818.4, -1310, 1.5], [2817.4, -1300, 2.2], [2816.4, -1288, 2.8], [2815.6, -1276, 3.2], [2815, -1270.2, 3.4]], (z) => (z > -1275.5 ? 2816.4 : 2817.6 + (-1275.4 - z) * 0.0946));
const sinsenbyen = garden([[2835.5, -1552, 0.9], [2834.8, -1543, 1.4], [2834, -1534, 1.7], [2833.4, -1522, 2.2], [2833, -1514, 2.4], [2833, -1508.4, 2.2]], (z) => (z > -1513.6 ? 2834.5 : 2835.5 + (-1513.6 - z) * 0.075));
export const BESIDE: readonly Model[] = [church, mall, rosenhoff, sinsenbyen];
