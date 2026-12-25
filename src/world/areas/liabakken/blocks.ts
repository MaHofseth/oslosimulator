import { rgb, type RGB, type Vec } from '../../mesh';
import { PANES, bar, dice, flat, lid, on, prism, sides, type Set, type Side, type Spot } from '../gronland/kit';
import { DEEP, STOREY, onMap, type Block } from './plan';

const CONCRETE = rgb('#d0cabc'), UNDER = rgb('#a8a294'), PLANTER = rgb('#a68b71'), PLANTER2 = rgb('#93795f'), SOIL = rgb('#4b5a33'), BOX = rgb('#927f71'), BOX2 = rgb('#84725f'), FLOOR = rgb('#8f8b83'), ROOF = rgb('#59595b'), EDGE = rgb('#4a4543'),
  WALL = rgb('#d9d2c2'), FRAME = rgb('#e8e6df'), GREY = rgb('#74797c'), DOOR = rgb('#7a4a33'), BOARDS = rgb('#6b5647'), CLOTH = [rgb('#e3d8bd'), rgb('#d9cfc0'), rgb('#c9a06a'), rgb('#a9b0a4')];
/** The ends: brown boards in the north, pale panels in the south, and the screens at the ends of the terraces. */
const LOOKS = { north: { end: rgb('#a58570'), end2: rgb('#9d7d69'), screen: rgb('#7d6c61') }, south: { end: rgb('#dcd8cc'), end2: rgb('#d3cfc2'), screen: rgb('#483a33') } };
type Look = (typeof LOOKS)['north'];
type UV = readonly [u: number, v: number];

/** An outline without what lies below `least` along one of its axes, or with `sign` -1 above. */
export function cut(p: readonly UV[], axis: 0 | 1, least: number, sign: 1 | -1 = 1): UV[] {
  const out: UV[] = [], far = (q: UV): number => (q[axis] - least) * sign;
  p.forEach((a, i) => { const b = p[(i + 1) % p.length], s = far(a), t = far(b); if (s >= 0) out.push(a); if (s >= 0 !== t >= 0) { const k = s / (s - t); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); } });
  return out;
}
/** The parts of a block between the steps of its roof, with their outlines, in metres along and up the hill. */
export function parts(b: Block): { from: number; to: number; top: number; p: UV[] }[] {
  const p = Array.from({ length: b.p.length / 2 }, (_, i): UV => [b.p[2 * i], b.p[2 * i + 1]]);
  return b.tops.flatMap(([a, c, top]) => { const q = cut(cut(p, 0, a), 0, c, -1); return q.length < 3 ? [] : [{ from: Math.max(a, Math.min(...q.map((v) => v[0]))), to: Math.min(c, Math.max(...q.map((v) => v[0]))), top, p: q }]; });
}
const onto = (b: Block, p: readonly UV[]): Spot[] => p.map(([u, v]) => onMap(b, u, v));

/** A window with a pale frame. */
function pane(to: Set, s: Side, t: number, w: number, y0: number, y1: number, k: number): void { flat(to.wall, s, t - w / 2 - 0.08, t + w / 2 + 0.08, y0 - 0.08, y1 + 0.08, FRAME, 0.03); flat(to.glass, s, t - w / 2, t + w / 2, y0, y1, PANES[(dice(k, y0) < 0.45 ? 2 : 0) + (k & 1)], 0.05); }

/** The terraces of one storey: rounded troughs of concrete at their edge, walls between the flats, and glass at the back. `s` is the line of the edge. */
function terraces(to: Set, s: Side, y: number, bays: number, look: Look, last: boolean, first: boolean, n: number): void {
  const w = s.long / bays, p = (t: number, h: number, o = 0): Vec => on(s, t, h, o), q = (t0: number, t1: number, [o0, h0]: readonly number[], [o1, h1]: readonly number[], c: RGB): void => to.wall.quad(p(t0, y + h0, o0), p(t1, y + h0, o0), p(t1, y + h1, o1), p(t0, y + h1, o1), c);
  flat(to.wall, s, 0, s.long, y - 0.28, y + 0.12, CONCRETE, 0.02); q(0, s.long, [0, 0.02], [-DEEP, 0.02], FLOOR); to.wall.quad(p(0, y - 0.28, -DEEP), p(s.long, y - 0.28, -DEEP), p(s.long, y - 0.28), p(0, y - 0.28), UNDER);
  flat(to.wall, s, 0, s.long, y, y + STOREY - 0.28, WALL, -DEEP);
  const PROFILE = [[0.04, 0.12], [0.34, 0.26], [0.46, 0.55], [0.36, 0.86], [0.08, 1]] as const;
  for (let k = 0; k < bays; k++) {
    const a = k * w + (k ? 0.55 : 0.1), b = (k + 1) * w - (k < bays - 1 ? 0.55 : 0.1), r = dice(n * 7 + k, y);
    for (let i = 0; i < 4; i++) q(a, b, PROFILE[i], PROFILE[i + 1], i % 3 ? PLANTER : PLANTER2); q(a, b, [0.08, 1], [-0.4, 0.96], r < 0.6 ? SOIL : PLANTER2); to.wall.quad(p(b, y, -0.4), p(a, y, -0.4), p(a, y + 0.96, -0.4), p(b, y + 0.96, -0.4), PLANTER2);
    for (const [t, dir] of [[a, 1], [b, -1]]) { const c = p(t, y + 0.5, 0); for (let i = 0; i < 4; i++) { const f = p(t, y + PROFILE[i][1], PROFILE[i][0]), g = p(t, y + PROFILE[i + 1][1], PROFILE[i + 1][0]); if (dir > 0) to.wall.quad(c, f, g, g, PLANTER2); else to.wall.quad(c, g, f, f, PLANTER2); } }
    const c = (a + b) / 2; for (const [t0, t1, e] of [[a + 0.35, c - 0.3, 0], [c + 0.1, b - 0.5, 1]]) { flat(to.wall, s, t0 - 0.07, t1 + 0.07, y + 0.08, y + 2.2, FRAME, 0.03 - DEEP); const m = (t0 + t1) / 2, tone = PANES[(r < 0.45 ? 2 : 0) + e]; flat(to.glass, s, t0, m - 0.03, y + 0.15, y + 2.13, tone, 0.05 - DEEP); flat(to.glass, s, m + 0.03, t1, y + 0.15, y + 2.13, tone, 0.05 - DEEP); }
    if (!first && dice(k + 5, n * 3 + y) < 0.4) { const css = CLOTH[Math.floor(dice(n, k * 5 + y) * 4)], o = -0.55, h = y + STOREY - 0.35; to.wall.quad(p(a, h - 0.45, o), p(b, h - 0.45, o), p(b, h, -DEEP), p(a, h, -DEEP), css); to.wall.quad(p(b, h - 0.45, o), p(a, h - 0.45, o), p(a, h, -DEEP), p(b, h, -DEEP), css); flat(to.wall, s, a, b, h - 0.65, h - 0.45, css, o); } // a sunblind
  }
  const wall = { ...s, a: [s.a[0] - s.nx * DEEP, s.a[1] - s.nz * DEEP], b: [s.b[0] - s.nx * DEEP, s.b[1] - s.nz * DEEP] } as Side;
  for (let k = 1; k < bays; k++) bar(to.wall, wall, k * w - 0.55, k * w + 0.55, y - 0.28, y + (last ? 1.6 : STOREY - 0.28), DEEP + 0.12, k % 2 ? BOX : BOX2);
  for (const t of [0, s.long - 0.1]) bar(to.wall, wall, t, t + 0.1, y - 0.28, y + 1.75, DEEP + 0.35, look.screen);
}

/** One of the blocks. `walls` gets what one bumps into. */
export function* block(to: Set, b: Block, walls: number[]): Generator<void> {
  const look = b.at[1] < -5440 ? LOOKS.north : LOOKS.south, v0 = Math.min(...b.p.filter((_, i) => i % 2)), all = parts(b), tallest = Math.max(...all.map((q) => q.top)), long = all.reduce((a, q) => a + q.to - q.from, 0);
  let n = 0, stair = 0;
  for (const q of all) {
    const under = b.low - 2.5;
    if (q.top < tallest - 6) { const p = onto(b, q.p); for (const s of sides(p)) flat(to.wall, s, 0, s.long, under, q.top, CONCRETE); lid(to.wall, p, q.top, ROOF); prism(walls, p, under, q.top); continue; } // a low part that the cars stand in
    const edge = (k: number): number => v0 + (b.floors - k) * b.back, lowest = q.top - 0.35 - STOREY * b.floors, wide = cut(cut(q.p, 1, v0 + 1), 1, v0 + DEEP, -1), u0 = Math.min(...wide.map((v) => v[0])), u1 = Math.max(...wide.map((v) => v[0])), bays = Math.max(1, Math.round((u1 - u0) / 7.3)), ends = [all[0] === q, all.at(-1) === q];
    /** The line across the block at `v`, seen from the valley. */
    const line = (v: number): Side => { const l = sides(onto(b, [[u0, v], [u1, v], [u1, v + 5], [u0, v + 5]])); return l.find((s) => s.nx * b.up[0] + s.nz * b.up[1] < -0.9)!; };
    for (let k = 1; k <= b.floors; k++) {
      const y = q.top - 0.35 - STOREY * k, bottom = k === b.floors ? under : y - 0.28, glass = edge(k) + DEEP, p = onto(b, cut(q.p, 1, glass)); n++;
      terraces(to, line(edge(k)), y, bays, look, k === 1, k === 1, n);
      for (const s of sides(p)) {
        const front = s.nx * b.up[0] + s.nz * b.up[1], along = s.nx * b.up[1] - s.nz * b.up[0], top = y + STOREY;
        if (front < -0.9 && s.long > 8) { if (k === b.floors) flat(to.wall, s, 0, s.long, bottom, y, b.id === 166685715 ? BOARDS : CONCRETE); continue; } // the terraces have the wall there
        if (front > 0.9) { // up the hill
          flat(to.wall, s, 0, s.long, bottom, top, s.long < 5 ? GREY : k % 2 ? look.end : look.end2); if (y < b.high - 1.6) continue; const door = y < b.high + STOREY - 1.6;
          if (s.long < 5 && s.long > 1.8) { entrance(to, s, s.long / 2, y, door, k); continue; }
          if (s.long < 8) { if (s.long > 2.5) pane(to, s, s.long / 2, 1.2, y + 0.9, y + 2.1, k + n); continue; }
          const doors = b.stairs === 1 ? 0 : Math.max(1, Math.round((b.stairs * (q.to - q.from)) / long)), m = Math.round(s.long / 3.4), w = s.long / m;
          const at = Array.from({ length: doors }, (_, i) => Math.floor(((i + 0.5) * m) / doors));
          for (let i = 0; i < m; i++) { if (at.includes(i)) { entrance(to, s, (i + 0.5) * w, y, door, k); if (door) stair++; } else pane(to, s, (i + 0.5) * w, i % 3 ? 1.5 : 0.9, y + 0.9, y + 2.1, i + n * 5); }
          continue;
        }
        const step = Math.abs(along) > 0.9 && !ends[along > 0 ? 1 : 0], bay = Math.abs(along) <= 0.9 || s.long < 4;
        flat(to.wall, s, 0, s.long, bottom, top, bay ? GREY : k % 2 ? look.end : look.end2); if (step) continue;
        if (bay) { if (s.long > 1.6) pane(to, s, s.long / 2, Math.min(1.5, s.long - 0.7), y + 0.7, y + 2.2, k); }
        else for (const f of s.long > 14 ? [0.3, 0.52, 0.85] : [0.35, 0.75]) pane(to, s, s.long * f, 0.8, y + 1, y + 2.1, k * 3 + Math.round(f * 10));
      }
      yield;
    }
    // The roof with its dark edge, out over the top terraces, and what stands on it.
    const r = onto(b, cut(q.p, 1, edge(1) + 0.5)); lid(to.wall, r, q.top, ROOF); lid(to.wall, r, q.top - 0.35, UNDER, true); for (const s of sides(r)) flat(to.wall, s, 0, s.long, q.top - 0.4, q.top + 0.08, EDGE, 0.04);
    for (let i = 0; i < Math.max(1, Math.round((q.to - q.from) / 15)); i++) { const c = q.from + ((i + 0.5) * (q.to - q.from)) / Math.max(1, Math.round((q.to - q.from) / 15)), o = onto(b, [[c - 1.3, 1], [c + 1.3, 1], [c + 1.3, 3.4], [c - 1.3, 3.4]]); for (const s of sides(o)) flat(to.wall, s, 0, s.long, q.top, q.top + 0.7, GREY); lid(to.wall, o, q.top + 0.7, ROOF); }
    // Brackets of concrete carry the lowest terraces out over the slope.
    const f = line(edge(b.floors)), g = b.low - 1;
    if (lowest - b.low > 0.8) for (let k = 0; k <= bays; k++) {
      const t = Math.min(f.long - 0.3, (k * f.long) / bays), z = lowest - 0.28, foot = Math.max(g, z - 4.2), pt = (x: number, h: number, o: number): Vec => on(f, x, h, o);
      to.wall.quad(pt(t, foot, -DEEP), pt(t + 0.3, foot, -DEEP), pt(t + 0.3, z, 0), pt(t, z, 0), CONCRETE); to.wall.quad(pt(t, z, -DEEP), pt(t, foot, -DEEP), pt(t, z, 0), pt(t, z, 0), WALL); to.wall.quad(pt(t + 0.3, foot, -DEEP), pt(t + 0.3, z, -DEEP), pt(t + 0.3, z, 0), pt(t + 0.3, z, 0), UNDER);
    }
    const solid = onto(b, cut(q.p, 1, edge(b.floors) + DEEP)); prism(walls, solid, under, q.top); prism(walls, onto(b, [[u0, v0], [u1, v0], [u1, v0 + DEEP], [u0, v0 + DEEP]]), lowest - 0.3, lowest + 1);
    yield;
  }
}

/** A stair: a strip of glass up the house, and at its foot a door under a small roof. */
function entrance(to: Set, s: Side, t: number, y: number, door: boolean, k: number): void {
  flat(to.wall, s, t - 1.15, t + 1.15, y, y + STOREY, GREY, 0.02);
  if (!door) { flat(to.glass, s, t - 0.85, t + 0.85, y + 0.35, y + STOREY - 0.2, PANES[2 + (k & 1)], 0.05); return; }
  flat(to.wall, s, t - 0.95, t + 0.1, y + 0.05, y + 2.15, DOOR, 0.05); flat(to.glass, s, t + 0.2, t + 0.95, y + 0.15, y + 2.15, PANES[2], 0.05); flat(to.glass, s, t - 0.75, t - 0.15, y + 0.9, y + 1.95, PANES[3], 0.07);
  bar(to.wall, s, t - 1.5, t + 1.5, y + 2.35, y + 2.55, 1.5, CONCRETE); to.wall.quad(on(s, t - 1.5, y + 2.35), on(s, t + 1.5, y + 2.35), on(s, t + 1.5, y + 2.35, 1.5), on(s, t - 1.5, y + 2.35, 1.5), UNDER);
}
