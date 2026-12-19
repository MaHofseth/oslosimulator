import * as THREE from 'three';
import * as A from './atlas';
import { EDGE, hash, random, surface, type Frame, type Item, type Platform } from './layout';
import { floor, railing, SHORT, type Design, type Floor } from './special';

type V = [number, number, number];
/** How a surface is drawn: plain, slabs, kerb stones, tactile studs, asphalt, tactile ribs, boards, roof tiles; in glass also striped coloured panes and the light they let through. */
export const enum Finish { plain, slabs, kerb, tactile, tinted, cast, asphalt, ribs, boards, tiles }
interface Surf { kind?: Finish; /** How much snow and rain reach it, 0 to 1. */ top?: number }

const rgb = (() => { const known = new Map<string, V>(); return (hex: string): V => { let v = known.get(hex); if (!v) { const c = new THREE.Color(hex); known.set(hex, v = [c.r, c.g, c.b]); } return v; }; })();

/** Collects quads for one mesh. Positions are relative to `origin` to keep them precise. */
export class Builder {
  readonly pos: number[] = []; readonly nor: number[] = []; readonly col: number[] = []; readonly surf: number[] = []; readonly idx: number[] = [];
  constructor(readonly origin: V) {}

  /** A quad with corners in order around it; `n` is the side it is seen from. */
  quad(a: V, b: V, c: V, d: V, n: V, color: string, s: Surf = {}, uv?: [number, number][]): void {
    const start = this.pos.length / 3, o = this.origin, k = rgb(color);
    [a, b, c, d].forEach((v, i) => {
      this.pos.push(v[0] - o[0], v[1] - o[1], v[2] - o[2]); this.nor.push(...n); this.col.push(...k);
      this.surf.push(uv ? uv[i][0] : v[0] - o[0], uv ? uv[i][1] : v[2] - o[2], s.kind ?? Finish.plain, s.top ?? 0);
    });
    const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2];
    const facing = (y1 * z2 - z1 * y2) * n[0] + (z1 * x2 - x1 * z2) * n[1] + (x1 * y2 - y1 * x2) * n[2];
    if (facing >= 0) this.idx.push(start, start + 1, start + 2, start, start + 2, start + 3);
    else this.idx.push(start, start + 2, start + 1, start, start + 3, start + 2);
  }

  /** A box in platform axes: `r` outward, `u` up, `f` along travel. The underside is skipped when it rests on the ground. */
  box(p: Frame, r: number, u: number, f: number, dr: number, du: number, df: number, color: string, top = 0): void {
    const at = (a: number, b: number, c: number): V => place(p, r + (a * dr) / 2, u + (b * du) / 2, f + (c * df) / 2);
    const n: V = [p.nx, 0, p.nz], t: V = [p.tx, 0, p.tz], neg = (v: V): V => [-v[0], -v[1], -v[2]];
    this.quad(at(1, -1, -1), at(1, -1, 1), at(1, 1, 1), at(1, 1, -1), n, color);
    this.quad(at(-1, -1, -1), at(-1, -1, 1), at(-1, 1, 1), at(-1, 1, -1), neg(n), color);
    this.quad(at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1), t, color);
    this.quad(at(-1, -1, -1), at(1, -1, -1), at(1, 1, -1), at(-1, 1, -1), neg(t), color);
    this.quad(at(-1, 1, -1), at(1, 1, -1), at(1, 1, 1), at(-1, 1, 1), [0, 1, 0], color, { top });
    if (u - du / 2 > 0.05) this.quad(at(-1, -1, -1), at(1, -1, -1), at(1, -1, 1), at(-1, -1, 1), [0, -1, 0], color);
  }

  post(p: Frame, r: number, f: number, height: number, radius: number, color: string, base = 0, sides = 8): void {
    const ring = (i: number, u: number, k = radius): V => place(p, r + Math.cos((i / sides) * 6.2832) * k, u, f + Math.sin((i / sides) * 6.2832) * k);
    for (let i = 0; i < sides; i++) {
      const a = ((i + 0.5) / sides) * 6.2832, c = Math.cos(a), s = Math.sin(a);
      this.quad(ring(i, base), ring(i + 1, base), ring(i + 1, base + height), ring(i, base + height), [p.nx * c + p.tx * s, 0, p.nz * c + p.tz * s], color);
      if (i % 2 === 0) this.quad(ring(i, base + height), ring(i + 1, base + height), ring(i + 2, base + height), place(p, r, base + height, f), [0, 1, 0], color, { top: 1 });
    }
  }

  /** A quad in platform axes: corners and the side it is seen from as [outward, up, along]. */
  flat(p: Frame, a: V, b: V, c: V, d: V, n: V, color: string, s: Surf = {}, uv?: [number, number][]): void {
    const l = Math.hypot(...n), w: V = [(p.nx * n[0] + p.tx * n[2]) / l, n[1] / l, (p.nz * n[0] + p.tz * n[2]) / l];
    this.quad(place(p, ...a), place(p, ...b), place(p, ...c), place(p, ...d), w, color, s, uv);
  }

  /** A beam across the platform, level or sloping, from one [outward, up] to another. `deep` is its height at each end, below the line. */
  beam(p: Frame, a: [number, number], b: [number, number], f: number, wide: number, deep: [number, number], color: string, top = 0): void {
    const at = (end: typeof a, down: number, side: number): V => [end[0], end[1] - down, f + (side * wide) / 2], slope = b[1] - a[1], run = b[0] - a[0], sign = Math.sign(run) || 1;
    for (const side of [-1, 1]) this.flat(p, at(a, 0, side), at(b, 0, side), at(b, deep[1], side), at(a, deep[0], side), [0, 0, side], color);
    this.flat(p, at(a, 0, -1), at(b, 0, -1), at(b, 0, 1), at(a, 0, 1), [-slope * sign, Math.abs(run), 0], color, { top });
    this.flat(p, at(a, deep[0], -1), at(b, deep[1], -1), at(b, deep[1], 1), at(a, deep[0], 1), [slope * sign, -Math.abs(run) - 1e-3, 0], color);
    for (const [end, d, n] of [[a, deep[0], -sign], [b, deep[1], sign]] as const) this.flat(p, at(end, 0, -1), at(end, 0, 1), at(end, d, 1), at(end, d, -1), [n, 0, 0], color);
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('surf', new THREE.Float32BufferAttribute(this.surf, 4));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

/** Collects sign faces, which take their picture from the atlas. */
export class Faces {
  private pos: number[] = []; private nor: number[] = []; private uv: number[] = []; private due: number[] = []; private idx: number[] = [];
  constructor(readonly origin: V, private readonly atlas: A.Atlas) {}

  /** `at` is the middle, `n` the way it faces. `due` is minutes to departure at time zero and the interval, for the minute cells. */
  face(at: V, n: [number, number], w: number, h: number, rect: A.Rect, due: [number, number] = [-1, 1]): void {
    const start = this.pos.length / 3, o = this.origin, rx = n[1], rz = -n[0]; // right, as the reader sees it
    for (const [i, j] of [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]]) {
      this.pos.push(at[0] + rx * w * i - o[0], at[1] + h * j - o[1], at[2] + rz * w * i - o[2]);
      this.nor.push(n[0], 0, n[1]);
      this.uv.push((rect.x + rect.w * (i + 0.5)) / this.atlas.width, rect.y + rect.h * (0.5 - j)); // v is scaled once the atlas height is known
      this.due.push(...due);
    }
    this.idx.push(start, start + 3, start + 2, start, start + 2, start + 1);
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    for (let i = 1; i < this.uv.length; i += 2) this.uv[i] /= this.atlas.height;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('due', new THREE.Float32BufferAttribute(this.due, 2));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

export interface Area { solid: Builder; glass: Builder; faces: Faces }

const place = (p: Frame, r: number, u: number, f: number): V => [p.x + p.nx * r + p.tx * f, p.y + u, p.z + p.nz * r + p.tz * f];
const STEEL = '#4a5156', GREY = '#9aa0a3', WOOD = '#b98c55', GLASS = '#bcd3d8', FROST = '#dfe9e8', GREEN = '#2f4a43';

/** What a shelter or a sign is drawn with: across the platform, along it and to both readers. */
interface Site { p: Platform; i: Item; s: Builder; g: Builder; faces: Faces; atlas: A.Atlas;
  /** A sign that faces along the track: 1 for people looking against the traffic, -1 for an arriving driver. */
  front(r: number, u: number, f: number, w: number, h: number, rect: A.Rect, way: 1 | -1): void;
  /** A sign that faces the track (-1) or away from it (1). */
  side(r: number, u: number, f: number, w: number, h: number, rect: A.Rect, way: 1 | -1): void }

export function buildPlatform(p: Platform, a: Area, atlas: A.Atlas): void {
  const ground = floor(p.site.name), rail = railing(p.site.name);
  slab(p, a.solid, ground);
  if (p.design) climbers(p, p.design, a.solid); else if (rail) fence(p, rail, a.solid);
  for (const i of p.items) {
    const s = a.solid, r = i.r, at: Site = { p, i, s, g: a.glass, faces: a.faces, atlas,
      front: (r, u, f, w, h, rect, way) => a.faces.face(place(i, r, u, f), [i.tx * way, i.tz * way], w, h, rect),
      side: (r, u, f, w, h, rect, way) => a.faces.face(place(i, r, u, f), [i.nx * way, i.nz * way], w, h, rect) };
    switch (i.kind) {
      case 'shelter': if (p.design) glassShelter(p, p.design, i, a, atlas); else BUILD[p.look](at); break;
      case 'portal':
        if (p.design) for (const [x, u, dx, du] of [[r + i.across / 2 - 0.1, 1.6, 0.18, 3.2], [r, 3.28, i.across, 0.18]]) s.box(i, x, u, 0, dx, du, 0.16, p.design.steel, 1);
        break;
      case 'column': {
        const black = p.look === 'modern', h = black ? 2.9 : 2.65;
        s.box(i, r, h / 2 + 0.04, 0, 0.56, h, 0.18, black ? '#15171a' : '#8d979e', 1); s.box(i, r, 0.05, 0, 0.7, 0.1, 0.36, '#9d9a93', 0.6);
        for (const way of [-1, 1] as const) {
          if (black) { at.front(r, h / 2 + 0.06, 0.1 * way, 0.5, h - 0.12, A.totem(atlas, p.site.name, p.calls, p.letter ?? 'A'), way); continue; }
          at.front(r, 2.39, 0.1 * way, 0.52, 0.5, A.head(atlas, p.site.name, p.calls), way); at.front(r, p.letter ? 0.91 : 1.4, 0.1 * way, 0.5, 1.45, A.post(atlas, p.calls), way);
          if (p.letter) at.front(r, 1.88, 0.1 * way, 0.5, 0.5, A.letter(atlas, p.letter), way);
        }
        break;
      }
      case 'pole':
        s.post(i, r, 0, 2.85, 0.035, GREY);
        roadSign(at, r, 2.2, 0);
        break;
      case 'marker': {
        // The rulebook asks for one yellow stripe across the kerb, or a white sign with a red frame. The stripe is out of sight from the cab at the end, so here are both.
        const { e } = surface(p, i.q), w = ground.kerbWidth;
        s.flat(i, [e - 0.004, 0.006, -0.1], [e - 0.004, 0.006, 0.1], [e + w, 0.006, 0.1], [e + w, 0.006, -0.1], [0, 1, 0], '#f2c21a', { top: 0.3 });
        s.flat(i, [e - 0.006, 0.006, -0.1], [e - 0.006, 0.006, 0.1], [e - 0.006, -0.16, 0.1], [e - 0.006, -0.16, -0.1], [-1, 0, 0], '#f2c21a');
        s.post(i, r, 0.02, 2.0, 0.025, GREY);
        s.box(i, r, 1.78, 0, 0.35, 0.5, 0.02, GREY); at.front(r, 1.78, -0.03, 0.34, 0.49, A.marker(atlas), -1);
        if (SHORT.some(([stop, to]) => stop === p.site.name && (!to || p.calls.some((c) => c.to === to)))) { s.box(i, r, 1.42, 0, 0.36, 0.16, 0.02, GREY); at.front(r, 1.42, -0.03, 0.35, 0.147, A.shut(atlas), -1); }
        break;
      }
      case 'display': {
        const u = 2.75, back = r + i.across / 2 - 0.05;
        s.post(i, back, 0, u + 0.3, 0.05, GREEN);
        board(a.faces, at, r, u, 0, i.across);
        break;
      }
      case 'bin': {
        const color = p.look === 'steel' || p.look === 'wing' || p.look === 'pillar' ? '#8f9597' : p.design || p.look === 'modern' ? '#33383b' : GREEN;
        s.post(i, r, 0, 0.8, 0.2, color, 0.08, 12); s.post(i, r, 0, 0.1, 0.205, STEEL, 0.88, 12); s.post(i, r, 0, 0.08, 0.15, STEEL, 0, 8); s.box(i, r - 0.2, 0.78, 0, 0.03, 0.12, 0.22, '#14181a');
        break;
      }
      case 'lamp': {
        const top = p.design?.lamp ?? 5, color = p.design ? STEEL : GREY;
        s.post(i, r, 0, top, p.design ? 0.08 : 0.055, color); s.box(i, r - 0.35, top, 0, 0.8, 0.06, 0.07, color, 1); s.box(i, r - 0.75, top - 0.02, 0, 0.45, 0.08, 0.2, color, 1); s.box(i, r - 0.75, top - 0.07, 0, 0.36, 0.02, 0.14, '#fff6dc');
        break;
      }
      case 'bench': bench(s, i, r, 0, i.along); break;
      case 'advert': {
        s.box(i, r, 1.1, 0, 1.26, 1.95, 0.18, '#cfd3d4', 1); for (const x of [-0.45, 0.45]) s.box(i, r + x, 0.07, 0, 0.1, 0.14, 0.14, STEEL);
        for (const way of [-1, 1] as const) at.front(r, 1.12, 0.1 * way, 1.1, 1.72, poster(p, atlas, way), way);
        break;
      }
    }
  }
}

const poster = (p: Platform, atlas: A.Atlas, way: number): A.Rect => A.poster(atlas, (hash(p.site.name) + p.site.id + (way > 0 ? 1 : 0)) % 3);
/** The blue tram sign, 0.6 m square, seen from both ways along the track. `u` is its lower edge. */
function roadSign(at: Site, r: number, u: number, f: number, size = 0.6): void {
  at.s.box(at.i, r, u + size / 2, f, size + 0.02, size + 0.02, 0.07, '#1d44a0', 1);
  for (const way of [-1, 1] as const) at.front(r, u + size / 2, f + 0.05 * way, size, size, A.sign(at.atlas), way);
}
/** Two rows of the next departures in amber, seen from both ways along the track. `r` and `u` are its middle. */
function board(faces: Faces, { p, i, s, atlas }: Site, r: number, u: number, f: number, w: number): void {
  const h = (w * 2 * A.ROW) / 422, left = (w * 330) / 422, right = w - left, seed = hash(p.site.name + p.site.dir + p.site.id);
  // Where more lines call than fit, the platforms differ in which ones come first.
  const from = p.calls.length > A.ROWS ? p.site.id % p.calls.length : 0, calls = Array.from({ length: Math.min(A.ROWS, p.calls.length) }, (_, k) => p.calls[(from + k) % p.calls.length]);
  s.box(i, r, u, f, w + 0.08, h + 0.08, 0.14, '#1a1d1f', 1);
  for (const way of [-1, 1]) {
    const n: [number, number] = [i.tx * way, i.tz * way], flip = Math.sign(n[1] * i.nx - n[0] * i.nz), z = f + 0.095 * way; // the reader's right hand is +r or -r
    faces.face(place(i, r - (flip * right) / 2, u, z), n, left, h, A.board(atlas, calls));
    for (let k = 0; k < A.ROWS; k++) {
      const strip = A.minutes(atlas), cell = k < calls.length ? { ...strip, h: A.MINUTE_STEP } : A.blank(atlas);
      faces.face(place(i, r + (flip * left) / 2, u + h / 2 - (h * (k + 0.5)) / A.ROWS, z), n, right, h / A.ROWS, cell, k < calls.length ? [1 + ((seed >> (k * 3)) % 4) + k * 2.7, p.calls.length > 2 ? 10 : 12] : [-1, 1]);
    }
  }
}

/** The raised platform: kerb, tactile strip, paving and a slim outer kerb, all following the curve of the track. */
function slab(p: Platform, b: Builder, g: Floor): void {
  const paved = g.slabs ? Finish.slabs : Finish.asphalt, warn = { studs: Finish.tactile, ribs: Finish.ribs, line: Finish.plain }[g.warn];
  for (const run of p.runs) for (let i = 1; i < run.length; i++) {
    const a = run[i - 1], c = run[i];
    const P = (s: typeof a, r: number, u: number): V => place(s, r, u, 0);
    const strip = (from: (s: typeof a) => number, to: (s: typeof a) => number, color: string, kind: Finish, top: number) => b.quad(
      P(a, from(a), a.h), P(c, from(c), c.h), P(c, to(c), c.h), P(a, to(a), a.h), [0, 1, 0], color, { kind, top },
      [[a.q, from(a) - a.e], [c.q, from(c) - c.e], [c.q, to(c) - c.e], [a.q, to(a) - a.e]]);
    const roomy = Math.min(a.w - a.e, c.w - c.e) > 1.25, k = roomy ? g.kerbWidth : 0.18, t0 = k + (roomy ? g.gap : 0), t1 = roomy ? t0 + g.width : t0;
    const back = (s: typeof a) => s.w - (roomy ? 0.14 : 0.05);
    strip((s) => s.e, (s) => s.e + k, g.kerb, Finish.kerb, 0.55);
    if (roomy) {
      if (g.gap) strip((s) => s.e + k, (s) => s.e + t0, g.paving, paved, 0.55);
      strip((s) => s.e + t0, (s) => s.e + t1, g.strip, warn, 0.4);
    }
    strip((s) => s.e + t1, back, g.paving, paved, 0.75);
    strip(back, (s) => s.w, '#b7b3aa', Finish.kerb, 0.8);
    b.quad(P(a, a.e, -0.3), P(c, c.e, -0.3), P(c, c.e, c.h), P(a, a.e, a.h), [-a.nx, 0, -a.nz], '#aaa69d', { kind: Finish.kerb }, [[a.q, 0], [c.q, 0], [c.q, 0.5], [a.q, 0.5]]);
    b.quad(P(a, a.w, -0.5), P(c, c.w, -0.5), P(c, c.w, c.h), P(a, a.w, a.h), [a.nx, 0, a.nz], '#a09c94');
  }
  for (const run of p.runs) for (const [s, d] of [[run[0], -1], [run[run.length - 1], 1]] as const)
    b.quad(place(s, s.e, -0.5, 0), place(s, s.w, -0.5, 0), place(s, s.w, s.h, 0), place(s, s.e, s.h, 0), [s.tx * d, 0, s.tz * d], '#a09c94');
  // A guiding strip leads from the back of the platform to the first door, with a patch of studs where it meets the edge.
  const m = p.items.find((i) => i.kind === 'marker'), q = p.marker - 3.1, e = surface(p, q), x = (g.warn === 'line' ? g.kerbWidth : g.kerbWidth + g.gap + g.width);
  if (!m || e.w - e.e < 1.9) return;
  const s = p.runs.flat().reduce((n, o) => (Math.abs(o.q - q) < Math.abs(n.q - q) ? o : n)), color = g.slabs ? '#55585b' : g.strip === '#e2b422' ? '#c9c6be' : g.strip, r0 = e.e + x, r1 = e.w - 0.35, f = q - s.q, lie = (from: number, to: number, half: number, kind: Finish, turn: boolean) => {
    const uv = (r: number, z: number): [number, number] => (turn ? [r, z] : [z, r]);
    b.flat({ ...s, y: s.y + e.h + 0.004 }, [from, 0, f - half], [from, 0, f + half], [to, 0, f + half], [to, 0, f - half], [0, 1, 0], color, { kind, top: 0.4 }, [uv(from, -half), uv(from, half), uv(to, half), uv(to, -half)]);
  };
  lie(r0, r0 + 0.5, 0.45, Finish.tactile, false);
  if (r1 - r0 > 0.8) lie(r0 + 0.5, r1, 0.17, Finish.ribs, true);
}

function bench(s: Builder, p: Frame, r: number, f: number, along: number, color = WOOD, backrest = false): void {
  for (const k of [-0.15, 0, 0.15]) s.box(p, r + k, 0.46, f, 0.13, 0.04, along, color, 0.5);
  if (backrest) for (const u of [0.68, 0.82]) s.box(p, r + 0.24, u, f, 0.03, 0.1, along, color);
  for (const k of [-along / 2 + 0.3, along / 2 - 0.3]) { s.box(p, r + 0.1, 0.22, f + k, 0.12, 0.44, 0.09, GREY); s.box(p, r, 0.42, f + k, 0.42, 0.04, 0.06, GREY); if (backrest) s.box(p, r + 0.22, 0.65, f + k, 0.03, 0.46, 0.05, GREY); }
}

/** Posts and three tubes along the back edge, as at stops beside a road. */
function fence(p: Platform, color: string, s: Builder): void {
  for (const run of p.runs) for (let i = 1; i < run.length; i++) {
    const a = run[i - 1], b = run[i];
    if (a.q < 1.8 || b.q > p.length - 1.8) continue;
    const { f, l } = along(a, b, 0.07), last = i === run.length - 1 || run[i + 1].q > p.length - 1.8;
    for (const u of [0.38, 0.72, 1.06]) s.box(f, 0, u, 0, 0.045, 0.045, l, color, 0.6);
    for (const end of last ? [-l / 2, l / 2] : [-l / 2]) s.box(f, 0, 0.55, end, 0.07, 1.1, 0.07, color, 0.6);
  }
}
/** The frame and length of a straight piece along the back edge, `inset` metres in from it. */
function along(a: Platform['runs'][0][0], b: Platform['runs'][0][0], inset: number): { f: Frame; l: number } {
  const ra = a.w - inset, rb = b.w - inset, ax = a.x + a.nx * ra, az = a.z + a.nz * ra, bx = b.x + b.nx * rb, bz = b.z + b.nz * rb, l = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / l, tz = (bz - az) / l;
  const side = Math.sign(a.nx * -tz + a.nz * tx);
  return { l, f: { x: (ax + bx) / 2, y: (a.y + a.h + b.y + b.h) / 2, z: (az + bz) / 2, tx, tz, nx: -tz * side, nz: tx * side } };
}

/** Where the sun stands in the game (see src/main.ts), as the way a shadow falls per metre of height. */
const SHADOW = { x: 90 / 140, z: -120 / 140 };

/** Bjørvika's shelter: a long wall and a rising roof of striped coloured glass, carried by light posts on the platform side. */
function glassShelter(p: Platform, d: Design, i: Item, a: Area, atlas: A.Atlas): void {
  const s = a.solid, L = i.along, wall = i.r + i.across / 2 - 0.06, front = i.r - i.across / 2, low = 2.78, high = 3.05, posts = wall - 0.16, n: V = [-i.nx, 0, -i.nz];
  const pane = (r0: number, u0: number, r1: number, u1: number, half: number, up: V, v: number, top: number) => a.glass.quad(
    place(i, r0, u0, -half), place(i, r0, u0, half), place(i, r1, u1, half), place(i, r1, u1, -half), up, d.glass, { kind: Finish.tinted, top }, [[0, 0], [2 * half, 0], [2 * half, v], [0, v]]);
  pane(wall, 0.12, wall, low, L / 2, n, low - 0.12, 0);
  pane(wall + 0.06, low + 0.1, front, high + 0.1, L / 2 + 0.12, [0, 1, 0], wall - front, 1);
  const bays = Math.round(L / d.bay);
  for (let k = 0; k <= bays; k++) s.box(i, posts, low / 2, -L / 2 + 0.08 + ((L - 0.16) * k) / bays, 0.14, low, 0.12, d.steel);
  s.box(i, posts, low - 0.02, 0, 0.12, 0.1, L, d.steel);
  // Ribs under the roof, following its slope. They glow with the glass, so that the stop shows from afar also in the shade.
  const rib: Surf = { kind: Finish.tinted, top: 2 };
  for (let k = 0; k <= bays * 2; k++) {
    const f = -L / 2 + (L * k) / (bays * 2), at = (r: number, u: number, side: number) => place(i, r, u, f + side * 0.03), deep = 0.12;
    for (const side of [-1, 1]) a.glass.quad(at(wall, low - deep, side), at(front, high - deep + 0.06, side), at(front, high + 0.08, side), at(wall, low + 0.08, side), [i.tx * side, 0, i.tz * side], d.ribs, rib);
    a.glass.quad(at(wall, low - deep, -1), at(wall, low - deep, 1), at(front, high - deep + 0.06, 1), at(front, high - deep + 0.06, -1), [0, -1, 0], d.ribs, rib);
    a.glass.quad(at(front, high - deep + 0.06, -1), at(front, high - deep + 0.06, 1), at(front, high + 0.08, 1), at(front, high + 0.08, -1), n, d.ribs, rib);
  }
  // Name plates at both ends, maps and timetables in a row, and wooden seats.
  for (const f of [-L / 2 + 1.5, L / 2 - 1.5]) { s.box(i, posts - 0.1, 2.2, f, 0.05, 0.34, 1.4, '#26292b', 0); a.faces.face(place(i, posts - 0.145, 2.2, f), [-i.nx, -i.nz], 1.36, 0.297, A.darkPlate(atlas, p.site.name)); }
  const table = A.timetable(atlas, p.calls), art = p.site.id % 3;
  [table, A.poster(atlas, art), table].forEach((face, k) => {
    const f = 1 + k * 0.98;
    s.box(i, posts - 0.1, 1.4, f, 0.05, 1.22, 0.86, STEEL); a.faces.face(place(i, posts - 0.145, 1.4, f), [-i.nx, -i.nz], k === 1 ? 0.74 : 0.8, 1.1, face);
  });
  for (const f of [-3.7, -1.5]) {
    for (const k of [-0.13, 0, 0.13]) s.box(i, posts - 0.42 + k, 0.46, f, 0.11, 0.04, 1.5, WOOD, 0.4);
    for (const u of [0.66, 0.8]) s.box(i, posts - 0.16, u, f, 0.04, 0.1, 1.5, WOOD);
    for (const k of [-0.78, 0, 0.78]) { s.box(i, posts - 0.4, 0.22, f + k, 0.06, 0.44, 0.05, d.steel); s.box(i, posts - 0.4, 0.66, f + k, 0.4, 0.04, 0.05, d.steel); }
  }
  // The sun shines through the wall onto the platform, if it stands on the street side. Only as far as the platform reaches.
  const dr = SHADOW.x * i.nx + SHADOW.z * i.nz, df = SHADOW.x * i.tx + SHADOW.z * i.tz, height = Math.min(low, (posts - EDGE - 0.1) / Math.max(1e-3, -dr));
  if (dr < -0.1) a.glass.quad(place(i, wall, 0.02, -L / 2), place(i, wall, 0.02, L / 2), place(i, wall + dr * height, 0.02, L / 2 + df * height), place(i, wall + dr * height, 0.02, -L / 2 + df * height),
    [0, 1, 0], d.glass, { kind: Finish.cast }, [[0, 0], [L, 0], [L, height], [0, height]]);
}

/** Tubes along the street side with climbing plants, and wires between the portals for them to grow on. */
function climbers(p: Platform, d: Design, s: Builder): void {
  const main = p.items.find((i) => i.kind === 'shelter'), leaves = ['#58743a', '#6e7c3c', '#86502f', '#973c2c'], grow = random(p.site.id + 5);
  /** A cluster of leaves, each facing away from the middle. */
  const bush = (f: Frame, r: number, u: number, along: number, size: number) => {
    for (let k = 0; k < 14; k++) {
      const turn = grow() * 6.283, rise = grow() * 1.6 - 0.6, flat = Math.cos(rise), n: V = [Math.cos(turn) * flat, Math.sin(rise), Math.sin(turn) * flat], c = leaves[Math.floor(grow() * leaves.length)];
      const mid = place(f, r, u, along).map((v, j) => v + n[j] * size * (0.5 + grow() * 0.6)) as V, h = 0.045 + grow() * 0.035, tip = (a: number, b: number): V => {
        // Two directions across the leaf: level, and up its face.
        const x = -Math.sin(turn), z = Math.cos(turn), ux = -Math.cos(turn) * Math.sin(rise), uz = -Math.sin(turn) * Math.sin(rise);
        return [mid[0] + (x * a + ux * b) * h, mid[1] + flat * b * h, mid[2] + (z * a + uz * b) * h];
      };
      s.quad(tip(0, -1.3), tip(1, 0), tip(0, 1.3), tip(-1, 0), n, c, { top: 0.75 });
    }
  };
  for (const run of p.runs) for (let i = 1; i < run.length; i++) {
    const a = run[i - 1], b = run[i], q = (a.q + b.q) / 2;
    if (a.q < 1.8 || b.q > p.length - 1.8 || (main && Math.abs(q - main.q) < main.along / 2 + 0.5)) continue;
    const { f, l } = along(a, b, 0.08);
    for (const u of [0.3, 0.6, 0.9]) s.box(f, 0, u, 0, 0.035, 0.035, l, d.steel, 0.6);
    s.box(f, 0, 0.47, -l / 2, 0.06, 0.94, 0.06, d.steel, 0.6);
    for (let k = 0; k < 10; k++) bush(f, (grow() - 0.5) * 0.12, 0.12 + grow() * 0.75, (grow() - 0.5) * l, 0.12 + grow() * 0.14);
  }
  const portals = p.items.filter((i) => i.kind === 'portal').sort((a, b) => a.q - b.q);
  portals.forEach((i, k) => {
    const back = i.r + i.across / 2 - 0.1;
    for (let u = 0.3; u < 3.1; u += 0.22) if (grow() < 0.8) bush(i, back + (grow() - 0.5) * 0.16, u, (grow() - 0.5) * 0.26, 0.09 + grow() * 0.1);
    const next = portals[k + 1];
    if (!next || next.q - i.q > d.portals + 0.2) return;
    for (const [r, u] of [[0, 1.4], [0, 2], [0, 2.6], [-0.5, 3.3], [-1, 3.3], [-1.5, 3.3]]) if (-r < i.across - 0.1) s.box(i, back + r, u, d.portals / 2, 0.016, 0.016, d.portals, '#7c8284');
  });
}

const BUILD: Record<Platform['look'], (at: Site) => void> = { steel, wing, dark: (at) => older(at, '#3d454c', '#d9b62a', WOOD), blue: (at) => older(at, '#2453a6', '#2453a6', '#4fae86'), pillar, modern, hut, shed };

/** A clear pane from [outward, along] to another, between two heights, with the white band that keeps people from walking into it. */
function pane({ i, g }: Site, r0: number, f0: number, r1: number, f1: number, low: number, high: number, band = true, color = GLASS): void {
  const n: V = [Math.abs(f1 - f0) > Math.abs(r1 - r0) ? -1 : 0, 0, Math.abs(f1 - f0) > Math.abs(r1 - r0) ? 0 : -1];
  g.flat(i, [r0, low, f0], [r1, low, f1], [r1, high, f1], [r0, high, f0], n, color);
  if (band && low < 1.3 && high > 1.5) g.flat(i, [r0, 1.42, f0], [r1, 1.42, f1], [r1, 1.48, f1], [r0, 1.48, f0], n, '#ffffff', { top: -1 });
}
/** A poster case across the platform, with a poster on both sides. Narrow ones are left as glass. */
function advert(at: Site, wall: number, f: number, w: number): void {
  if (w < 0.75) { pane(at, wall, f, wall - w, f, 0.25, 2.2); at.s.box(at.i, wall - w, 1.15, f, 0.06, 2.3, 0.06, GREY); return; }
  const mid = wall - w / 2;
  at.s.box(at.i, mid, 1.2, f, w, 1.86, 0.14, '#80888c', 0); for (const x of [0.06, w - 0.06]) at.s.box(at.i, wall - x, 0.14, f, 0.08, 0.28, 0.1, STEEL);
  for (const way of [-1, 1] as const) at.front(mid, 1.2, f + 0.09 * way, w - 0.1, 1.72, poster(at.p, at.atlas, way), way);
}

/** A grey portal stands along the platform; the glass roof hangs below its beam on tubes and thin rods. */
function steel(at: Site): void {
  const { p, i, s, g, atlas } = at, L = i.along, wall = i.wall!, ends = i.ends!, out = i.r + i.across / 2, inn = i.r - i.across / 2, beam = Math.max(inn + 0.5, wall - 0.3), end = L / 2 - 0.1, H = 2.98;
  s.box(i, beam, H / 2, -end, 0.3, H, 0.16, GREY, 1);
  s.box(i, beam - 0.08, H / 2, end, 0.62, H, 0.18, GREY, 1);
  s.box(i, beam, H - 0.11, 0, 0.16, 0.22, L - 0.3, GREY, 1);
  s.box(i, beam, 2.47, 0, 0.42, 0.06, L - 0.3, '#b9bdbe');
  // The roof rises a little towards the track. It is frosted glass, so that light comes through, and snow lies on it.
  const roof = (r: number): number => 2.56 + (0.1 * (out - r)) / i.across;
  g.flat(i, [out, roof(out), -L / 2 - 0.15], [out, roof(out), L / 2 + 0.15], [inn, roof(inn), L / 2 + 0.15], [inn, roof(inn), -L / 2 - 0.15], [0, 1, 0], FROST, { top: 1 });
  for (const r of [out, inn]) s.box(i, r, roof(r), 0, 0.025, 0.03, L + 0.3, '#c9dad6', 1);
  for (let k = 0; k < 4; k++) {
    const f = -L / 2 + 0.55 + (k * (L - 1.1)) / 3;
    s.beam(i, [out - 0.1, roof(out) + 0.14], [inn + 0.25, roof(inn) + 0.12], f, 0.055, [0.055, 0.055], '#c3c8ca', 1);
    for (const r of [out - 0.2, inn + 0.4]) s.box(i, r, roof(r) + 0.05, f, 0.03, 0.1, 0.03, '#c3c8ca');
    s.beam(i, [beam, H - 0.03], [inn + 0.3, roof(inn) + 0.14], f + 0.12, 0.022, [0.022, 0.022], '#c3c8ca');
  }
  // Back wall, poster at the end the tram comes from, name under the roof, plan of the area, seats.
  for (const k of [-1 / 6, 1 / 6, 0.47]) s.box(i, wall, 1.22, L * k, 0.05, 2.44, 0.05, GREY);
  for (const [a, b] of [[-L / 2 + 0.2, -L / 6], [-L / 6, L / 6], [L / 6, L * 0.47]]) pane(at, wall, a + 0.04, wall, b - 0.04, 0.3, 2.35);
  advert(at, wall - 0.02, -L / 2 + 0.28, ends);
  const face = A.post(atlas, p.calls);
  for (const way of [-1, 1] as const) at.front(beam - 0.08, 1.62, end + 0.1 * way, 0.5, 1.45, face, way);
  const name = A.plate(atlas, p.site.name);
  s.box(i, wall - 0.06, 2.23, -0.1, 0.04, 0.3, 1.86, '#1d44a0');
  at.side(wall - 0.09, 2.23, -0.1, 1.82, 0.286, name, -1); at.side(wall - 0.03, 2.23, -0.1, 1.82, 0.286, name, 1);
  at.side(wall - 0.03, 1.5, -L / 6 - 0.55, 0.8, 1.13, A.plan(atlas), -1);
  bench(s, i, wall - 0.4, 0.5, 2.6, '#d0a768', true);
  roadSign(at, beam, H + 0.01, end);
  if (p.letter) { s.box(i, beam + 0.64, H + 0.3, end, 0.6, 0.6, 0.06, '#d8dbda', 1); for (const way of [-1, 1] as const) at.front(beam + 0.64, H + 0.3, end + 0.05 * way, 0.58, 0.58, A.letter(atlas, p.letter), way); }
  const w = Math.min(1.25, wall - inn - 0.15);
  if (w > 0.8 && (p.big || p.site.id % 3 < 2)) board(at.faces, at, wall - 0.05 - w / 2, 2.3, -L / 2 + 0.55, w);
}

/** Round columns carry a white roof on ribs that widen towards them. It rises towards the track. */
function wing(at: Site): void {
  const { p, i, s, g, atlas } = at, L = i.along, wall = i.wall!, out = i.r + i.across / 2, inn = i.r - i.across / 2, blue = '#7d8894', bays = 4, step = (L - 0.9) / bays, low = 2.66, high = 3.08, line = (r: number) => low + ((high - low) * (out - r)) / i.across, lip = Math.min(0.5, i.across * 0.25);
  const deck = (r0: number, r1: number, n: V, u: number, b: Builder, color: string, sf: Surf) => b.flat(i, [r0, line(r0) + u, -L / 2], [r0, line(r0) + u, L / 2], [r1, line(r1) + u, L / 2], [r1, line(r1) + u, -L / 2], n, color, sf);
  deck(out, inn + lip, [0, 1, 0], 0.05, s, '#c6cbcb', { top: 1 }); deck(out, inn + lip, [0, -1, 0], 0, s, '#ffffff', {});
  deck(inn + lip, inn, [0, 1, 0], 0.03, g, FROST, { top: 1 });
  for (const f of [-1, 1]) s.flat(i, [out, line(out), (f * L) / 2], [out, line(out) + 0.05, (f * L) / 2], [inn + lip, line(inn + lip) + 0.05, (f * L) / 2], [inn + lip, line(inn + lip), (f * L) / 2], [0, 0, f], '#b5bbbc');
  for (const r of [out, inn]) s.box(i, r, line(r) + 0.02, 0, 0.04, 0.09, L, '#aeb5b7', 1);
  for (let k = 0; k <= bays * 2; k++) {
    const f = -L / 2 + 0.25 + (k * (L - 0.5)) / (bays * 2);
    s.beam(i, [wall, line(wall)], [inn + 0.05, line(inn)], f, 0.05, [0.24, 0.05], '#b9bfc0'); s.beam(i, [wall, line(wall)], [out, line(out)], f, 0.05, [0.24, 0.08], '#b9bfc0');
  }
  s.box(i, wall, 2.43, 0, 0.14, 0.14, L - 0.4, '#a3aaad');
  for (let k = 0; k <= bays; k++) s.post(i, wall, -L / 2 + 0.45 + k * step, 2.5, 0.095, blue, 0, 10);
  // Between the columns: blue panels with the name and a map, glass, and a poster.
  const back = wall + 0.1, mid = (k: number) => -L / 2 + 0.45 + (k + 0.5) * step, info = A.info(atlas, p.site.name);
  for (const k of [0, 3]) { s.box(i, back, 1.2, mid(k), 0.07, 1.9, step - 0.1, '#33497a', 0.5); at.side(back - 0.05, 1.24, mid(k), 0.82, 1.78, info, -1); }
  at.side(back + 0.05, 1.24, mid(0), 0.82, 1.78, info, 1); at.side(back + 0.05, 1.24, mid(3), 1.1, 1.65, poster(p, atlas, 1), 1);
  for (const k of [1, 2]) pane(at, back, mid(k) - step / 2 + 0.08, back, mid(k) + step / 2 - 0.08, 0.3, 2.2);
  bench(s, i, wall - 0.38, 0, step * 2 - 0.3, '#8a6a45', true);
  const name = A.plate(atlas, p.site.name);
  s.box(i, wall - 0.11, 2.2, 0, 0.03, 0.27, 1.66, '#1d44a0'); at.side(wall - 0.14, 2.2, 0, 1.62, 0.255, name, -1); at.side(back + 0.05, 2.2, 0, 1.62, 0.255, name, 1);
  const w = Math.min(1.3, wall - inn - 0.35);
  if (w > 0.7) for (const f of [-L / 2 + 0.5, L / 2 - 0.5]) { board(at.faces, at, wall - 0.12 - w / 2, 2.52, f, w); if (!p.big) break; }
  roadSign(at, wall, line(wall) + 0.06, -L / 2 + 0.45);
}

/** The shelter of the nineties: a frame with cut corners, glass over a steel foot, slim posts at the front. */
function older(at: Site, frame: string, posts: string, seat: string): void {
  const { p, i, s, g, atlas } = at, L = i.along, wall = i.wall!, ends = i.ends!, inn = i.r - i.across / 2, cut = Math.min(0.4, ends * 0.4), face = wall - ends;
  // Back, cut corner and roof in one fold; the roof leans out over the front.
  const fold: [number, number][] = [[wall, 2.02], [wall - cut, 2.36], [face, 2.42], [inn, 2.36]], blue = frame === '#2453a6' ? '#2453a6' : '#1f3f86';
  for (let k = 1; k < fold.length; k++) {
    const [a, b] = [fold[k - 1], fold[k]], n: V = [a[1] - b[1] > 0 ? -0.1 : b[1] - a[1], Math.max(0.2, a[0] - b[0]), 0];
    s.flat(i, [a[0], a[1] + 0.04, -L / 2], [a[0], a[1] + 0.04, L / 2], [b[0], b[1] + 0.04, L / 2], [b[0], b[1] + 0.04, -L / 2], n, k === 1 ? frame : '#59636b', { top: 1 });
    s.flat(i, [a[0], a[1], -L / 2], [a[0], a[1], L / 2], [b[0], b[1], L / 2], [b[0], b[1], -L / 2], [-n[0], -n[1], 0], '#aab3b8');
    for (const f of [-L / 2, 0, L / 2]) s.beam(i, [a[0], a[1] + 0.03], [b[0], b[1] + 0.03], f, 0.07, [0.1, 0.1], frame);
  }
  for (const f of [-L / 2, -L / 6, L / 6, L / 2]) s.box(i, wall, 1.03, f, 0.08, 2.06, 0.07, frame);
  s.box(i, wall, 0.42, 0, 0.05, 0.62, L, frame); s.box(i, wall, 1.88, 0, 0.06, 0.28, L, blue);
  for (const f of [-L / 3, 0, L / 3]) pane(at, wall, f - L / 6 + 0.05, wall, f + L / 6 - 0.05, 0.74, 1.74, false);
  for (const f of [-1, 1]) {
    const z = (f * L) / 2;
    s.box(i, face, 1.2, z, 0.045, 2.4, 0.045, posts); s.box(i, wall - ends / 2, 0.2, z, ends, 0.08, 0.05, frame);
    pane(at, wall, z, face, z, 0.26, 2.0, false); g.flat(i, [wall - 0.02, 2.0, z], [face, 2.0, z], [face, 2.36, z], [wall - cut, 2.34, z], [0, 0, f], GLASS);
  }
  // The name runs along the roof edge and on the back wall.
  const name = A.plate(atlas, p.site.name), w = Math.min(1.7, L * 0.45);
  s.box(i, inn, 2.37, 0, 0.05, 0.28, L + 0.1, blue, 1); at.side(inn - 0.04, 2.37, -L / 2 + w / 2 + 0.2, w, w * 0.157, name, -1);
  at.side(wall - 0.05, 1.88, L / 2 - w / 2 - 0.2, w * 0.9, w * 0.141, name, -1);
  at.side(wall - 0.05, 1.22, -L / 3, 0.72, 1.02, A.plan(atlas), -1);
  bench(s, i, wall - 0.36, L / 6, (L * 2) / 3 - 0.35, seat, seat === WOOD);
  roadSign(at, wall - ends / 2, 2.46, L / 2 - 0.1, 0.5);
}

/** A flat white roof on one post and a tall pillar with the stop's name and times. */
function pillar(at: Site): void {
  const { p, i, s, atlas } = at, L = i.along, wall = i.wall!, out = i.r + i.across / 2, inn = i.r - i.across / 2, white = '#dde1e1', name = A.plate(atlas, p.site.name);
  s.box(i, (out + inn) / 2, 2.5, 0, i.across, 0.13, L, white, 1); s.box(i, (out + inn) / 2, 2.42, 0, i.across - 0.3, 0.04, L - 0.3, '#ffffff');
  s.box(i, wall - 0.12, 1.22, -L / 2 + 0.1, 0.22, 2.44, 0.14, white);
  s.box(i, wall - 0.3, 1.42, L / 2 + 0.02, 0.62, 2.84, 0.24, white, 1);
  for (const way of [-1, 1] as const) { at.front(wall - 0.3, 2.44, L / 2 + 0.02 + 0.14 * way, 0.54, 0.724, A.cap(atlas, p.site.name, p.calls), way); at.front(wall - 0.3, 1.28, L / 2 + 0.02 + 0.14 * way, 0.52, 1.5, A.post(atlas, p.calls), way); }
  for (const k of [-0.25, 0.25]) s.box(i, wall, 1.2, L * k, 0.05, 2.4, 0.05, GREY);
  for (const [a, b] of [[-L / 2 + 0.2, -L / 4], [-L / 4, L / 4], [L / 4, L / 2 - 0.12]]) pane(at, wall, a + 0.04, wall, b - 0.04, 0.35, 2.05);
  s.box(i, wall - 0.06, 2.2, -0.3, 0.04, 0.3, 1.86, '#1d44a0'); at.side(wall - 0.09, 2.2, -0.3, 1.82, 0.286, name, -1); at.side(wall - 0.03, 2.2, -0.3, 1.82, 0.286, name, 1);
  bench(s, i, wall - 0.4, -0.2, 2.7, '#d0a768', true);
}

/** Pale posts, frosted glass, lit posters and a light roof that tips up towards the track. */
function modern(at: Site): void {
  const { p, i, s, g, atlas } = at, L = i.along, wall = i.wall!, ends = i.ends!, out = i.r + i.across / 2, inn = i.r - i.across / 2, pale = '#b4b8b7', line = (r: number) => 2.55 + (0.22 * (out - r)) / i.across;
  s.flat(i, [out, line(out) + 0.09, -L / 2], [out, line(out) + 0.09, L / 2], [inn, line(inn) + 0.05, L / 2], [inn, line(inn) + 0.05, -L / 2], [0, 1, 0], '#c9cdcc', { top: 1 });
  s.flat(i, [out, line(out), -L / 2], [out, line(out), L / 2], [inn, line(inn), L / 2], [inn, line(inn), -L / 2], [0, -1, 0], '#ffffff');
  for (const f of [-L / 2, -L / 6, L / 6, L / 2]) { s.beam(i, [out, line(out) + 0.09], [inn, line(inn) + 0.05], f, 0.06, [0.2, 0.07], pale, 1); s.box(i, wall, 1.27, f * 0.98, 0.16, 2.54, 0.16, pale); }
  for (const r of [out, inn]) s.box(i, r, line(r) + 0.04, 0, 0.04, 0.1, L, pale, 1);
  const third = L / 3 - 0.2;
  for (const f of [-L / 3, L / 3]) {
    s.box(i, wall, 0.95, f, 0.12, 1.3, third, '#26292c');
    for (const way of [-1, 1] as const) at.side(wall + 0.08 * way, 0.95, f, third - 0.1, 1.2, f < 0 ? poster(p, atlas, way) : A.plan(atlas), way);
    g.flat(i, [wall, 1.64, f - third / 2], [wall, 1.64, f + third / 2], [wall, 2.5, f + third / 2], [wall, 2.5, f - third / 2], [-1, 0, 0], FROST, { top: -2 });
  }
  pane(at, wall, -third / 2, wall, third / 2, 0.3, 1.72);
  s.box(i, wall, 1.95, 0, 0.1, 0.4, third, '#26292c'); for (const way of [-1, 1] as const) at.side(wall + 0.07 * way, 1.95, 0, third - 0.1, 0.33, A.darkPlate(atlas, p.site.name), way);
  for (const f of [-1, 1]) g.flat(i, [wall, 0.3, (f * L) / 2], [wall - ends, 0.3, (f * L) / 2], [wall - ends, 2.3, (f * L) / 2], [wall, 2.3, (f * L) / 2], [0, 0, f], FROST, { top: -2 });
  bench(s, i, wall - 0.42, 0, third + 0.5, '#c79b5e', true);
  const w = Math.min(1.3, wall - inn - 0.3);
  if (w > 0.7) board(at.faces, at, wall - 0.12 - w / 2, 2.36, L / 2 - 0.5, w);
}

const RED = '#8a5244', OCHRE = '#c98d33', TILE = '#3b3735';
/** A wall of upright boards, `t` thick, between two [outward, along] corners that differ in one of them only. */
function boards({ i, s }: Site, r0: number, r1: number, f0: number, f1: number, low: number, high: number, color = RED): void {
  for (const way of [-1, 1]) {
    const uv: [number, number][] = [[r0 + f0, low], [r1 + f1, low], [r1 + f1, high], [r0 + f0, high]], o = 0.04 * way, across = r0 === r1;
    const at = (r: number, u: number, f: number): V => (across ? [r + o, u, f] : [r, u, f + o]);
    s.flat(i, at(r0, low, f0), at(r1, low, f1), at(r1, high, f1), at(r0, high, f0), across ? [way, 0, 0] : [0, 0, way], color, { kind: Finish.boards }, uv);
  }
}
/** Ochre frame with six small panes. */
function casement({ i, s }: Site, r: number, u: number, f: number, along: boolean, way: number): void {
  const bar = (x: number, v: number, w: number, h: number) => s.box(i, along ? r + x : r, u + v, along ? f : f + x, along ? w : 0.05, h, along ? 0.05 : w, OCHRE), z = 0.035 * way;
  s.flat(i, along ? [r - 0.42, u - 0.24, f + z] : [r + z, u - 0.24, f - 0.42], along ? [r + 0.42, u - 0.24, f + z] : [r + z, u - 0.24, f + 0.42], along ? [r + 0.42, u + 0.24, f + z] : [r + z, u + 0.24, f + 0.42], along ? [r - 0.42, u + 0.24, f + z] : [r + z, u + 0.24, f - 0.42], along ? [0, 0, way] : [way, 0, 0], '#2a3134');
  for (const v of [-0.26, 0, 0.26]) bar(0, v, 0.94, v ? 0.07 : 0.03);
  for (const x of [-0.45, -0.15, 0.15, 0.45]) bar(x, 0, Math.abs(x) > 0.4 ? 0.07 : 0.03, 0.56);
}

/** Red waiting hut with a tiled gable roof and ochre boards, open towards the track. */
function hut(at: Site): void {
  const { p, i, s, atlas } = at, L = i.along, wall = i.wall!, face = wall - i.ends!, out = i.r + i.across / 2, inn = i.r - i.across / 2, mid = (out + inn) / 2, eave = 2.12, top = 3.1, half = L / 2, over = 0.35;
  s.box(i, (wall + face) / 2, -0.17, 0, i.ends! + 0.2, 0.36, L + 0.2, '#9d9a93', 0.5);
  boards(at, wall, wall, -half, half, 0, eave + 0.1); boards(at, face, face, half - 1.5, half, 0, eave);
  const slope = (r: number) => top - (Math.abs(r - mid) * (top - eave)) / (i.across / 2);
  for (const f of [-half, half]) {
    boards(at, wall, face, f, f, 0, eave);
    for (const way of [-1, 1]) s.flat(i, [wall, eave, f + 0.04 * way], [face, eave, f + 0.04 * way], [face, slope(face) - 0.02, f + 0.04 * way], [mid, top - 0.02, f + 0.04 * way], [0, 0, way], RED, { kind: Finish.boards }, [[wall, eave], [face, eave], [face, 2.3], [mid, top]]),
      s.flat(i, [wall, eave, f + 0.04 * way], [wall, slope(wall) - 0.02, f + 0.04 * way], [mid, top - 0.02, f + 0.04 * way], [mid, eave, f + 0.04 * way], [0, 0, way], RED, { kind: Finish.boards }, [[wall, eave], [wall, 2.3], [mid, top], [mid, eave]]);
  }
  for (const [a, b] of [[mid, inn], [mid, out]]) {
    const n: V = [(b - mid > 0 ? 1 : -1) * (top - eave), i.across / 2, 0], l = Math.hypot(b - a, top - eave);
    s.flat(i, [a, top + 0.06, -half - over], [a, top + 0.06, half + over], [b, eave + 0.02, half + over], [b, eave + 0.02, -half - over], n, TILE, { kind: Finish.tiles, top: 1 }, [[-half, 0], [half, 0], [half, l], [-half, l]]);
    s.flat(i, [a, top, -half - over], [a, top, half + over], [b, eave - 0.04, half + over], [b, eave - 0.04, -half - over], [-n[0], -n[1], 0], '#6b4a30');
    for (const f of [-half - over, half + over]) s.beam(i, [a, top + 0.08], [b, eave + 0.04], f, 0.05, [0.17, 0.17], OCHRE, 1);
    s.box(i, b, eave - 0.02, 0, 0.04, 0.13, L + 2 * over, OCHRE, 1);
  }
  s.box(i, face, eave - 0.07, 0, 0.12, 0.16, L, RED); for (const f of [-half + 0.05, half - 1.5]) s.box(i, face, eave / 2, f, 0.12, eave, 0.12, RED);
  casement(at, face, 1.45, half - 0.75, false, -1); casement(at, mid, 1.5, -half, true, -1); casement(at, mid, 1.5, half, true, 1);
  bench(s, i, wall - 0.4, -0.6, L - 1.9, '#a35a3c');
  at.side(wall - 0.06, 1.35, -0.9, 0.75, 1.05, A.plan(atlas), -1);
  s.box(i, face - 0.08, eave - 0.27, -0.6, 0.03, 0.25, 1.5, '#1d44a0'); at.side(face - 0.11, eave - 0.27, -0.6, 1.46, 0.23, A.plate(atlas, p.site.name), -1);
  roadSign(at, face + 0.3, eave - 0.52, -half - 0.1, 0.5);
}

/** Brick-red shelter with a lean-to roof on square posts, one end closed. */
function shed(at: Site): void {
  const { p, i, s, atlas } = at, L = i.along, wall = i.wall!, face = wall - i.ends!, out = i.r + i.across / 2, inn = i.r - i.across / 2, half = L / 2, brick = '#8e5143', line = (r: number) => 2.3 + (0.45 * (out - r)) / i.across;
  s.box(i, (wall + face) / 2, -0.17, 0, i.ends! + 0.2, 0.36, L + 0.2, '#9d9a93', 0.5);
  boards(at, wall, wall, -half, half, 0, line(wall), brick);
  for (const f of [-half, -half + 1.3, half]) for (const way of [-1, 1]) s.flat(i, [wall, 0, f + 0.05 * way], [face, 0, f + 0.05 * way], [face, line(face), f + 0.05 * way], [wall, line(wall), f + 0.05 * way], [0, 0, way], brick, { kind: Finish.boards }, [[wall, 0], [face, 0], [face, 2.6], [wall, 2.4]]);
  boards(at, face, face, -half, -half + 1.3, 0, line(face), brick); s.box(i, face - 0.05, 1.05, -half + 0.65, 0.05, 2.0, 0.85, '#2b4f93');
  for (const f of [-half + 2.6, half - 1.3, half - 0.1]) s.box(i, face, line(face) / 2, f, 0.2, line(face), 0.2, brick);
  s.flat(i, [out, line(out) + 0.22, -half - 0.2], [out, line(out) + 0.22, half + 0.2], [inn, line(inn) + 0.22, half + 0.2], [inn, line(inn) + 0.22, -half - 0.2], [0, 1, 0], '#4a4643', { top: 1 });
  s.flat(i, [out, line(out), -half - 0.2], [out, line(out), half + 0.2], [inn, line(inn), half + 0.2], [inn, line(inn), -half - 0.2], [0, -1, 0], '#77483c');
  for (const f of [-half - 0.2, half + 0.2]) s.beam(i, [out, line(out) + 0.24], [inn, line(inn) + 0.24], f, 0.05, [0.26, 0.26], '#995a4a', 1);
  for (const r of [out, inn]) s.box(i, r, line(r) + 0.11, 0, 0.05, 0.26, L + 0.4, '#995a4a', 1);
  bench(s, i, wall - 0.4, 0.75, L - 2, '#a35a3c', true);
  s.box(i, inn - 0.03, line(inn) + 0.1, 0.6, 0.03, 0.27, 1.7, '#1d44a0'); at.side(inn - 0.06, line(inn) + 0.1, 0.6, 1.66, 0.25, A.plate(atlas, p.site.name), -1);
  roadSign(at, (wall + inn) / 2, line((wall + inn) / 2) + 0.2, 0.2, 0.5);
}
