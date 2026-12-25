import type { Point } from '../../landmarks/builder';
import { PLAIN, face, type Plan } from '../../jernbanetorget/kit';
import { Model } from '../stortorvet/kit';
import { CROSSING, VALLEY, YARDS, rising } from './plan';
import { DECAL, WINDOW } from './textures';

const LOG = '#b88a4c', BLACK = '#2a2c2f', SHOE = '#8f979b', FELT = '#5b5d5f', PLANK = '#8d7d68', ASPHALT = '#73716c', CONCRETE = '#9d9a92', SOFFIT = '#3a3936';

/** A roof on logs, `w` along the platform and `d` deep: black beams on thick round posts with steel shoes, a thin roof hung far out to the left, and a raised part over the back that tips the other way. */
interface Logs { w: number; d: number; y: number; high: number; /** Two planks to lean on between the posts at the right end. */ lean?: boolean; /** A closed room of black boards at the left end, this wide. */ room?: number; /** How far in the front posts stand. */ front?: number }

/** The three roofs at Frognerseteren. The one on the valley side is from photographs, the other two are likenesses of it on their own outlines. */
export function valley(): Model {
  const m = new Model(); logs(m, { w: 3.8, d: 4.2, y: 468.68, high: 2.75, lean: true });
  // The yard under it: asphalt out to a curved fence of black slats, on a wall down the slope.
  const p = YARDS.valley;
  ground(m, p, () => VALLEY.ground + 0.01); hold(m, p, 2, 465, 468.69); slats(m, p, 2, 468.69);
  return m;
}
export function hill(): Model {
  const m = new Model(); logs(m, { w: 10, d: 6.2, y: 468.75, high: 3.2, room: 3.6 });
  const p = YARDS.hill;
  ground(m, p, rising);
  // The bank behind is held by a low wall.
  const f = face([14, 8.2], [-3.8, 8.6]); m.slab('stone', f, 0, f.len, 468, 470.15, -0.3, 0, CONCRETE);
  for (const f of [face([14.4, 0], [14, 8.2]), face([-3.8, 8.6], [-4.2, 0.75])]) m.panel('stone', f, 0, f.len, 467, 468.72, 0, CONCRETE, 0.9, PLAIN);
  return m;
}
export function crossing(): Model {
  const m = new Model(); logs(m, { w: 7, d: 4.3, y: 468.66, high: 2.75, lean: true, front: 0.95 });
  const p = YARDS.crossing;
  ground(m, p, () => CROSSING.ground); hold(m, p, 2, 466, 468.68); slats(m, p, 2, 468.68);
  return m;
}

function ground(m: Model, p: Plan, y: (v: number) => number): void {
  // Split where it is widest, in strips from the front to the back, all of them convex.
  const c: Point = [p.reduce((s, q) => s + q[0], 0) / p.length, 0, p.reduce((s, q) => s + q[1], 0) / p.length], mid: Point = [c[0], y(c[2]), c[2]];
  p.forEach((a, i) => { const b = p[(i + 1) % p.length]; m.quad('top', [a[0], y(a[1]), a[1]], [b[0], y(b[1]), b[1]], mid, mid, ASPHALT, PLAIN); });
}
/** The wall under the edge of a yard, from corner `from` on. */
function hold(m: Model, p: Plan, from: number, y0: number, y1: number): void {
  for (let i = from; i < p.length; i++) { const f = face(p[i], p[(i + 1) % p.length]); m.slab('stone', f, -0.03, f.len + 0.03, y0, y1 + 0.02, -0.25, 0.04, CONCRETE); }
}
/** Black upright slats along the edge, seen from both sides. */
function slats(m: Model, p: Plan, from: number, y: number): void {
  for (let i = from; i < p.length; i++) {
    const f = face(p[i], p[(i + 1) % p.length]), n = Math.max(1, Math.round(f.len / 5));
    for (let k = 0; k < n; k++) m.panel('decal', f, (f.len * k) / n, (f.len * (k + 1)) / n, y + 0.04, y + 1.12, -0.06, '#ffffff', 1, [DECAL.slats[0], DECAL.slats[1], DECAL.slats[0] + (DECAL.slats[2] - DECAL.slats[0]) * Math.min(1, f.len / n / 5), DECAL.slats[3]]);
    m.slab('stone', f, 0, f.len, y + 0.95, y + 1.03, -0.16, -0.08, BLACK);
    for (let k = 0, j = Math.ceil(f.len / 2); k <= j; k++) { const x = (f.len * k) / j, at = m.at(f, x, 0, -0.12); m.box('stone', [at[0] - 0.05, at[2] - 0.05, at[0] + 0.05, at[2] + 0.05], y, y + 1.05, BLACK, 0.9); }
  }
}

function logs(m: Model, { w, d, y, high, lean, room = 0, front = 0.45 }: Logs): void {
  const H = y + high, back = d - 0.35, posts = Math.max(lean ? 3 : 2, Math.round((w - room) / 3.2) + 1), us = Array.from({ length: posts }, (_, i) => room + 0.25 + ((w - room - 0.5) * i) / (posts - 1));
  for (const v of [front, back]) {
    us.forEach((u, i) => {
      const dark = i === posts - 2 && lean; // the pair that the planks are fastened to is stained black
      if (dark && posts > 2) m.box('stone', [u - 0.08, v - 0.08, u + 0.08, v + 0.08], y + 0.28, H, BLACK, 1, false); else m.post(u, v, y + 0.3, H, 0.115, LOG, 10);
      m.post(u, v, y, y + 0.34, 0.125, SHOE, 10);
    });
    m.box('stone', [room ? 0 : -0.1, v - 0.07, w + 0.1, v + 0.07], H, H + 0.26, BLACK);
  }
  // Rafters across, their ends showing.
  for (let u = -0.5, n = Math.ceil((w + 1.1) / 0.9), k = 0; k <= n; k++) { const x = u + ((w + 1.1) * k) / n; m.box('stone', [x - 0.04, -0.3, x + 0.04, d + 0.35], H + 0.26, H + 0.4, SOFFIT); }
  // The lower roof rises a little towards the platform, the upper one the other way.
  const plate = (u0: number, u1: number, v0: number, v1: number, a: number, b: number, t: number): void => {
    m.quad('top', [u0, a + t, v0], [u1, a + t, v0], [u1, b + t, v1], [u0, b + t, v1], FELT, PLAIN); m.quad('stone', [u0, b, v1], [u1, b, v1], [u1, a, v0], [u0, a, v0], SOFFIT, PLAIN, 0.9);
    m.quad('stone', [u0, a, v0], [u1, a, v0], [u1, a + t, v0], [u0, a + t, v0], BLACK, PLAIN); m.quad('stone', [u1, b, v1], [u0, b, v1], [u0, b + t, v1], [u1, b + t, v1], BLACK, PLAIN);
    m.quad('stone', [u0, b, v1], [u0, a, v0], [u0, a + t, v0], [u0, b + t, v1], BLACK, PLAIN); m.quad('stone', [u1, a, v0], [u1, b, v1], [u1, b + t, v1], [u1, a + t, v0], BLACK, PLAIN);
  };
  plate(-1.15, w + 0.55, -0.55, d + 0.45, H + 0.46, H + 0.4, 0.13);
  plate(-0.35, w + 0.95, d * 0.34, d + 0.65, H + 0.6, H + 0.92, 0.14);
  for (let k = 0, n = Math.round(w / 1.3); k <= n; k++) { const u = 0.1 + ((w + 0.3) * k) / n; m.quad('stone', [u, H + 0.53, d * 0.4], [u, H + 0.53, d], [u, H + 0.86, d], [u, H + 0.62, d * 0.4], BLACK, PLAIN); m.quad('stone', [u, H + 0.53, d], [u, H + 0.53, d * 0.4], [u, H + 0.62, d * 0.4], [u, H + 0.86, d], BLACK, PLAIN); }
  if (lean) { const a = us[posts - 2], b = us[posts - 1]; for (const h of [0.92, 1.72]) { m.box('stone', [a, back - 0.06, b, back + 0.03], y + h, y + h + 0.13, PLANK); m.box('stone', [a, front - 0.03, b, front + 0.02], y + h - 0.02, y + h + 0.11, PLANK, h > 1 ? 1 : 0.95); } }
  if (!room) return;
  const p: Plan = [[0, front - 0.1], [room, front - 0.1], [room, back + 0.1], [0, back + 0.1]];
  p.forEach((a, i) => { const f = face(a, p[(i + 1) % 4]); m.panel('brick', f, 0, f.len, y - 0.3, H + 0.3, 0, '#3b3b3c'); });
  const f = face(p[0], p[1]); m.panel('glass', f, 0.5, 1.5, y + 0.02, y + 2.1, 0.03, '#ffffff', 1, WINDOW.door); m.panel('glass', f, 2, 3.2, y + 0.95, y + 2, 0.03, '#ffffff', 1, WINDOW.ash);
  m.box('stone', [room + 0.35, back - 0.55, w - 0.5, back - 0.15], y + 0.42, y + 0.48, PLANK); for (const u of [room + 0.7, w - 0.9]) m.box('stone', [u - 0.05, back - 0.5, u + 0.05, back - 0.2], y, y + 0.42, BLACK);
  m.block([0, front, room, back], y - 1, H);
}
