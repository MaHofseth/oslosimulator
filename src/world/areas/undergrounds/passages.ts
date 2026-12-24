/** Draws the ways that laid.ts lays: floors, steps, escalators, walls, ceilings and lamps, and the edge of the cut in the street. What each looks like comes from the station. */
import { rgb, type RGB, type Vec } from '../../mesh';
import { across, along, corners, lip, minus, opens, rise, skyward, slope, type Laid, type Piece, type Point, type Strip } from './laid';
import { BLACK, GRANITE, STEEL, WHITE, band, downlight, escalators, glow, railing, roundel, sheet, tubes, toward, go, type Rooms } from './parts';
import { SPAN } from './pictures';

/** A piece of wall to draw, seen from inside: its feet and tops, and how far along the strip it lies. `strip` is missing behind a platform. */
export type Dress = (r: Rooms, p: Piece, strip: Strip) => void;
export interface Style {
  wall: Dress; floor?: RGB;
  /** `vault` is a low arch over the walls, `rise` high, of folded metal; `deck` flat and folded; `flat` painted. `none`: drawn elsewhere. */
  roof: 'flat' | 'deck' | 'vault' | 'none'; rise?: number; ceil?: RGB; ribs?: RGB;
  lamps: 'tubes' | 'spots' | 'none'; /** Rows of lamps across. */ rows?: number;
  /** Legs where nothing is drawn over people's heads. */ bare?: readonly number[];
  /** Escalators side by side. */ belts?: number;
}
const vec = (p: Point, up = 0): Vec => [p.x, p.y + up, p.z];
const dim = (c: RGB, k: number): RGB => c.map((v) => Math.min(255, v * k)) as unknown as RGB;

/** Stone slabs on a level or sloping piece of floor, laid the same way everywhere, so that pieces fit. */
export function paved(r: Rooms, q: readonly Point[], col: RGB, up = 0): void {
  const first = r.slab.count, s = SPAN.slab;
  for (const p of q) r.slab.vertex(p.x, p.y + up, p.z, 0, 1, 0, col, 255, p.x / s, p.z / s);
  for (let i = 2; i < q.length; i++) r.slab.idx.push(first, first + i - 1, first + i);
}

export function strips(r: Rooms, u: Laid, style: (s: Strip) => Style): void {
  for (const s of u.strips) {
    const look = style(s), stone = look.floor ?? rgb('#8d8c88'), sky = skyward(s) ? along(s, opens(s)) : undefined, half = s.wide / 2;
    let from = 0;
    s.legs.forEach((l, i) => {
      const q = corners(s, i), before = u.strips.slice(0, s.index), up = l.b.y - l.a.y;
      if (l.kind === 'walk' || l.kind === 'ramp') {
        let bits: Point[][] = [[...q]];
        if (l.kind === 'walk') for (const o of before) o.legs.forEach((m, j) => { if (m.kind === 'walk' && Math.abs(m.a.y - l.a.y) < 0.06) bits = bits.flatMap((b) => minus(b, corners(o, j))); });
        for (const b of bits) paved(r, b, stone);
      } else {
        const lift = l.kind === 'escalator', col = lift ? rgb('#5d6367') : stone, lead = lift ? rgb('#c9b25a') : dim(stone, 1.35), m = lift ? r.steel : r.wall, w = lift ? half - 0.1 : half;
        for (let k = 0; k < l.n; k++) {
          const t0 = k / l.n, t1 = (k + 1) / l.n, y = rise(l, (t0 + t1) / 2), low = y - Math.abs(up) / l.n, a = across(s, i, t0, w), b = across(s, i, t0, -w), c = across(s, i, t1, -w), d = across(s, i, t1, w), [e, f] = up > 0 ? [a, b] : [d, c];
          if (lift) m.quad([a.x, y, a.z], [b.x, y, b.z], [c.x, y, c.z], [d.x, y, d.z], col); else paved(r, [{ ...a, y }, { ...b, y }, { ...c, y }, { ...d, y }], stone);
          m.quad([e.x, low, e.z], [f.x, low, f.z], [f.x, y, f.z], [e.x, y, e.z], dim(col, 0.62));
          // The front of each tread, light on stairs and yellow on escalators.
          const g = (l.kind === 'stairs' ? 0.045 : 0.035) / l.l * (up > 0 ? 1 : -1), v = up > 0 ? t0 : t1, a2 = across(s, i, v, w), b2 = across(s, i, v, -w), c2 = across(s, i, v + g, -w), d2 = across(s, i, v + g, w);
          m.quad([a2.x, y + 0.004, a2.z], [b2.x, y + 0.004, b2.z], [c2.x, y + 0.004, c2.z], [d2.x, y + 0.004, d2.z], lead);
        }
        if (lift) { const [foot, head] = up > 0 ? [l.a, l.b] : [l.b, l.a]; escalators(r, foot, head, foot.y, head.y, s.wide - 0.1, look.belts ?? 3); }
        else for (const o of [half - 0.07, 0.07 - half]) { const a = across(s, i, 0, o), b = across(s, i, 1, o); r.steel.quad([a.x, a.y + 0.9, a.z], [b.x, b.y + 0.9, b.z], [b.x, b.y + 0.96, b.z], [a.x, a.y + 0.96, a.z], STEEL); band(r.steel, a, b, a.y + 0.96, b.y + 0.96, 0.05, STEEL); }
      }
      // Overhead, as far as it is not open to the sky.
      const t1 = !sky || i < sky.leg ? 1 : i > sky.leg ? 0 : sky.t;
      if (t1 > 0 && look.roof !== 'none' && !look.bare?.includes(i)) {
        const c = look.ceil ?? rgb('#b9bbb8'), top = (t: number, o: number, more = 0): Point => { const p = across(s, i, t, o); return { ...p, y: p.y + s.high + more }; };
        if (look.roof === 'vault') {
          const n = 10, arc = (j: number): [number, number] => { const a = (j / n) * 2 - 1; return [a * half, (look.rise ?? 1.2) * Math.sqrt(Math.max(0, 1 - a * a))]; }, m = Math.max(1, Math.round(l.l / 2.4));
          for (let j = 0; j < n; j++) { const [o0, h0] = arc(j), [o1, h1] = arc(j + 1); sheet(r, 'deck', vec(top(0, o0, h0)), vec(top(t1, o0, h0)), vec(top(t1, o1, h1)), vec(top(0, o1, h1)), c, [from, j, from + l.l * t1, j + 1]); if (look.ribs) for (let k = 0; k <= m; k++) { const t = ((k + 0.5) / (m + 1)) * t1, d = 0.12 / l.l, a = top(t - d, o0, h0 - 0.05), b = top(t + d, o0, h0 - 0.05), e = top(t + d, o1, h1 - 0.05), f = top(t - d, o1, h1 - 0.05); r.steel.quad(vec(a, -0.1), vec(b, -0.1), vec(e, -0.1), vec(f, -0.1), look.ribs); r.steel.quad(vec(a, -0.1), vec(f, -0.1), vec(f, 0.06), vec(a, 0.06), look.ribs); r.steel.quad(vec(b, -0.1), vec(e, -0.1), vec(e, 0.06), vec(b, 0.06), look.ribs); } }
          for (const [t, end] of [[0, i === 0], [t1, i === s.legs.length - 1]] as const) if (end) for (let j = 0; j < n; j++) { const [o0, h0] = arc(j), [o1, h1] = arc(j + 1); r.wall.quad(vec(top(t, o0)), vec(top(t, o1)), vec(top(t, o1, h1)), vec(top(t, o0, h0)), c); }
        } else {
          let bits: Point[][] = [[top(0, half), top(0, -half), top(t1, -half), top(t1, half)]];
          if (l.kind === 'walk') for (const o of before) o.legs.forEach((m, j) => { if (m.kind === 'walk' && Math.abs(m.a.y - l.a.y) < 0.3) bits = bits.flatMap((b) => minus(b, corners(o, j))); });
          const f = toward(l.a, l.b), first = l.a;
          for (const b of bits) {
            const out = look.roof === 'deck' ? r.deck : r.lit, n0 = out.count;
            for (const p of b) { const x = (p.x - first.x) * f.x + (p.z - first.z) * f.z; out.vertex(p.x, p.y, p.z, 0, -1, 0, c, 255, x / SPAN.deck, 0); }
            for (let k = 2; k < b.length; k++) out.idx.push(n0, n0 + k - 1, n0 + k);
          }
          if (look.ribs) for (let k = 0, m = Math.max(1, Math.round((l.l * t1) / 2.4)); k < m; k++) { const t = ((k + 0.5) / m) * t1, a = top(t, half, -0.09), b = top(t, -half, -0.09); band(r.steel, a, b, a.y, b.y, 0.16, look.ribs); for (const e of [-0.08, 0.08]) { const g = e / l.l, c0 = top(t + g, half, -0.09), d0 = top(t + g, -half, -0.09); r.steel.quad(vec(c0), vec(d0), vec(d0, 0.1), vec(c0, 0.1), look.ribs); } }
        }
        const rows = look.rows ?? 1, high = s.high + (look.roof === 'vault' ? (look.rise ?? 1.2) * 0.75 : 0) - 0.1;
        for (let j = 0; j < rows; j++) {
          const o = rows === 1 ? 0 : ((j + 0.5) / rows - 0.5) * s.wide * 0.86, a = across(s, i, 0.02, o), b = across(s, i, 0.98 * t1, o), len = l.l * t1; if (len < 0.8) continue;
          if (look.lamps === 'tubes') tubes(r, a, b, a.y + high, b.y + high, { gap: 0.9 });
          else if (look.lamps === 'spots') { const m = Math.max(1, Math.round(len / 1.8)); for (let k = 0; k < m; k++) { const p = across(s, i, ((k + 0.5) / m) * t1, o); downlight(r, p, p.y + high + 0.09); } }
        }
        if (look.lamps !== 'none') for (let k = 0, m = Math.max(1, Math.round((l.l * t1) / 9)); k < m; k++) { const t = ((k + 0.5) / m) * t1, p = across(s, i, t, 0); glow(p, slope(l, t) + 2.4, 0.75, 1.25); }
      }
      from += l.l;
    });
    if (s.mouth?.kind === 'open') edge(r, s);
  }
  for (const p of u.walls) {
    const s = u.strips[p.of], cut = skyward(s) ? opens(s) : Infinity;
    if (!p.side || p.s[1] <= cut) { style(s).wall(r, p, s); continue; }
    // Under the open sky the walls go up to the street.
    const t = Math.max(0, Math.min(1, (cut - p.s[0]) / (p.s[1] - p.s[0]))), m: Point = { x: p.a.x + (p.b.x - p.a.x) * t, z: p.a.z + (p.b.z - p.a.z) * t, y: p.a.y + (p.b.y - p.a.y) * t };
    if (t > 0.001) style(s).wall(r, { ...p, b: m, s: [p.s[0], cut] }, s);
    const from = Math.max(cut, p.s[0]); r.wall.quad(vec(m), vec(p.b), [p.b.x, lip(s, p.s[1]) + 0.1, p.b.z], [m.x, lip(s, from) + 0.1, m.z], GRANITE);
  }
}

/** The rim of a cut in the street: a granite coping on three sides with a railing on it, the face over the way in, and the round T by the top of the stairs. */
function edge(r: Rooms, s: Strip): void {
  const d0 = opens(s), { leg, t } = along(s, d0), over = 0.15, half = s.wide / 2 + over, top = 0.14, a = across(s, leg, t, half), b = across(s, leg, t, -half), y0 = lip(s, d0) + top;
  const face0 = across(s, leg, t, s.wide / 2), face1 = across(s, leg, t, -s.wide / 2); r.wall.quad([face0.x, face0.y + s.high, face0.z], [face1.x, face1.y + s.high, face1.z], [face1.x, y0, face1.z], [face0.x, y0, face0.z], GRANITE);
  const sides = [half, -half].map((o) => { const out: Point[] = []; let d = d0 - s.legs.slice(0, leg).reduce((n, l) => n + l.l, 0); const p0 = across(s, leg, t, o); out.push({ ...p0, y: lip(s, d0) + top }); let at = d0 - d; for (let i = leg; i < s.legs.length; i++) { at += s.legs[i].l; const p = across(s, i, 1, o); out.push({ ...p, y: lip(s, at) + top }); } d = 0; return out; });
  const back = toward(across(s, leg, 0, 0), across(s, leg, 1, 0));
  const lines = [...sides, [{ ...go(a, back, -over), y: y0 }, { ...go(b, back, -over), y: y0 }]];
  for (const line of lines) for (let i = 1; i < line.length; i++) {
    const p = line[i - 1], q = line[i], f = toward(p, q), w = 0.17, c = (e: Point, o: number, up: number): Vec => [e.x - f.z * o, e.y + up, e.z + f.x * o];
    r.stone.quad(c(p, w, 0), c(q, w, 0), c(q, -w, 0), c(p, -w, 0), GRANITE); for (const o of [w, -w]) r.stone.quad(c(p, o, -0.5), c(q, o, -0.5), c(q, o, 0), c(p, o, 0), GRANITE);
    r.stone.quad(c(q, w, -0.5), c(q, -w, -0.5), c(q, -w, 0), c(q, w, 0), GRANITE);
  }
  // Stop the railings short of the last step.
  railing(r.metal, [sides[0][sides[0].length - 1], ...sides[0].slice(0, -1).reverse(), ...sides[1]].map((p) => ({ ...p })), 0.95, 4);
  const n = s.legs.length, end = across(s, n - 1, 1, half + 0.45), f = toward(across(s, n - 1, 0, 0), across(s, n - 1, 1, 0)); roundel(r, end, s.mouth!.street - 0.1, f);
}

/** Walls in upright folded panels with a zigzag along them: `field`, `other` for the zigzag, and `foot` for the plain part below. A panel is 0.6 m. */
export const folded = (field: RGB, other: RGB, foot: RGB, up: [number, number] = [0.95, 1.95]): Dress => (r, p) => {
  const l = Math.hypot(p.b.x - p.a.x, p.b.z - p.a.z); if (l < 0.02) return;
  const f = toward(p.a, p.b), n = { x: -f.z * (p.side || 1), z: f.x * (p.side || 1) }, m = Math.max(1, Math.round(l / 0.6));
  // Left of the way up is (dz, -dx), so inwards from the left wall is (-dz, dx).
  const at = (t: number, h: number, out = 0): Vec => [p.a.x + (p.b.x - p.a.x) * t + n.x * out, p.a.y + (p.b.y - p.a.y) * t + h, p.a.z + (p.b.z - p.a.z) * t + n.z * out];
  for (let i = 0; i < m; i++) {
    const t0 = i / m, t1 = (i + 1) / m, h0 = p.ha + (p.hb - p.ha) * t0, h1 = p.ha + (p.hb - p.ha) * t1, k = Math.round((p.s[0] + (p.s[1] - p.s[0]) * t0) / 0.6) % 2 ? 1 : 0.86, low = p.lintel ? 0 : Math.min(up[0] - 0.25, h0, h1);
    if (low) r.wall.quad(at(t0, 0), at(t1, 0), at(t1, low), at(t0, low), dim(foot, k));
    r.wall.quad(at(t0, low), at(t1, low), at(t1, Math.max(low, h1)), at(t0, Math.max(low, h0)), dim(field, k));
    if (p.lintel || Math.min(h0, h1) < up[1] + 0.1) continue;
    const mid = (up[0] + up[1]) / 2, tall = 0.42, [y0, y1] = k === 1 ? [up[0], mid] : [mid, up[0]];
    r.wall.quad(at(t0, y0, 0.012), at(t1, y1, 0.012), at(t1, y1 + tall, 0.012), at(t0, y0 + tall, 0.012), dim(other, k));
  }
};
/** Plain walls of one colour, with a darker skirting. */
export const plain = (col: RGB, foot: RGB = dim(col, 0.6)): Dress => (r, p) => {
  const low = p.lintel ? 0 : 0.16; if (low) r.wall.quad(vec(p.a), vec(p.b), vec(p.b, low), vec(p.a, low), foot);
  r.wall.quad(vec(p.a, low), vec(p.b, low), vec(p.b, p.hb), vec(p.a, p.ha), col);
};
/** Glazed tiles from floor to ceiling, with a dark skirting. */
export const glazed = (col: RGB = WHITE): Dress => (r, p) => {
  const l = Math.hypot(p.b.x - p.a.x, p.b.z - p.a.z), low = p.lintel ? 0 : 0.15; if (l < 0.01) return;
  if (low) r.wall.quad(vec(p.a), vec(p.b), vec(p.b, low), vec(p.a, low), BLACK);
  // Straight courses on the level; on a slope they follow it.
  sheet(r, 'tile', vec(p.a, low), vec(p.b, low), vec(p.b, p.hb), vec(p.a, p.ha), col, [p.s[0], low, p.s[0] + l, p.ha]);
};
