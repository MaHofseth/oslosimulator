import type { EdgeData, Link, NetworkData, StopSite } from '../../map';
import { off, plan, spot, type House, type Plan, type Wall } from './ekeberg';
import { DESIGNS, LETTERED, look, SHELTERED, WALLS, SHELTERS, type Design, type Look } from './special';

/**
 * Where everything on a platform goes. Plain numbers, no three.js, so the tests can check the real map.
 *
 * Platform coordinates: `q` runs along the platform in the direction of travel from its rear end,
 * `r` runs sideways from the track centreline towards the platform.
 */

/** Distance from the track centreline to the platform edge on straight track. In curves the edge moves out with the tram's body. */
export const EDGE = 1.45;
/** Platform edges stay this far from the body of a passing tram, and everything else this far. Open doors take 0.075. */
export const EDGE_GAP = 0.11, GAP = 0.16;
/** Platform height above rail. */
export const RISE = 0.28;
/** On the metro, platforms are as high as the trains' floors, and their edges further out, as the trains are wider. They have no ramps. */
export const METRO = { rise: 1.0, edge: 1.62 };
/** Furniture and other tracks' platforms keep this far from every track centreline. */
export const CLEAR = 1.5;
const RAMP = 1.8;

export interface Frame {
  x: number; y: number; z: number;
  /** Sideways, from the track towards the platform. */
  nx: number; nz: number;
  /** Direction of travel. */
  tx: number; tz: number;
}
export interface Section extends Frame {
  q: number;
  /** Inner and outer edge, metres from the centreline. */
  e: number; w: number;
  /** Surface height above rail. */
  h: number;
}
export interface Item extends Frame {
  /** `column` is the slim stop post with name, lines and timetable, `pole` the blue road sign on its own post, `advert` a poster stand, `house` a wooden house beside the platform. */
  kind: 'shelter' | 'house' | 'column' | 'pole' | 'display' | 'bin' | 'lamp' | 'marker' | 'bench' | 'advert' | 'portal';
  q: number; r: number;
  /** Size across the platform and along it. Signs are `across` wide. */
  across: number; along: number;
  /** Shelters: where the back wall stands, and how far the end walls reach from it. */
  wall?: number; ends?: number;
  /** Wooden houses, and where their walls are. */
  house?: House & { crew?: true }; plan?: Plan;
  /** What people cannot walk through, if it is more than the back wall, and a level floor to walk on: from and to, across and along. */
  walls?: Wall[]; floor?: Wall;
}
export interface Slot { x: number; y: number; z: number; yaw: number; q: number; r: number; sheltered: boolean }
export interface Call { line: string; to: string }
export interface Platform {
  site: StopSite;
  length: number;
  /** Where the front of the tram stands. */
  marker: number;
  /** A gap in the list means that the platform is interrupted there, because another track crosses it. */
  runs: Section[][];
  items: Item[];
  slots: Slot[];
  calls: Call[];
  big: boolean;
  /** The kind of shelter, shared by all platforms of a stop but for those in ekeberg.ts. */
  look: Look;
  letter?: string;
  /** Set for a stop with its own look. */
  design?: Design;
  /** Set for the metro's platforms underground, which nothing up in the street need make room for. */
  deep?: boolean;
  /** Set for all the metro's platforms: long and high, with more people along them. */
  metro?: boolean;
}

const BIG = /^(Majorstuen|Jernbanetorget|Storo|Nationaltheatret|Stortorvet|Aker brygge|Stortinget|Tinghuset|Grefsen stasjon|Bjørvika|Kirkeristen|Olaf Ryes plass|Ljabru|Rikshospitalet|Skøyen)\b/i;

export const hash = (text: string): number => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); return h >>> 0; };
export function random(seed: number): () => number {
  let a = (seed * 2654435761 + 1013904223) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Half the width of the tram's first section at a distance from the middle of its bogie. The nose is 5.27 m ahead of it. */
const PLAN: [number, number][] = [[2.93, 1.325], [3.94, 1.2], [4.58, 1.03], [4.85, 0.94], [5.05, 0.8], [5.2, 0.58]], NOSE = 5.27;
function halfWidth(u: number): number {
  if (u <= PLAN[0][0]) return PLAN[0][1];
  for (let i = 1; i < PLAN.length; i++) if (u <= PLAN[i][0]) { const [a, w] = PLAN[i - 1], [b, v] = PLAN[i]; return w + ((v - w) * (u - a)) / (b - a); }
  return PLAN[PLAN.length - 1][1];
}

interface Segment { edge: number; s: number; ax: number; az: number; /** Unit direction and length. */ ux: number; uz: number; l: number }
/** A place for the middle of a bogie, with the way the section on it points. Curvature is positive towards (-uz, ux). */
interface Body { x: number; z: number; y: number; ux: number; uz: number; k: number }
const WHEELBASE = 0.92;

/** The tracks near a point, and the room that trams on them need. */
export class Nearby {
  constructor(readonly segments: Segment[], private readonly bodies: Body[]) {}

  each(x: number, z: number, see: (distance: number, segment: Segment, t: number) => void): void {
    for (const g of this.segments) {
      const dx = x - g.ax, dz = z - g.az, t = Math.max(0, Math.min(g.l, dx * g.ux + dz * g.uz));
      see(Math.hypot(dx - g.ux * t, dz - g.uz * t), g, t);
    }
  }
  /** Distance to the nearest centreline, or 99 if none is close. */
  distance(x: number, z: number): number { let best = 99; this.each(x, z, (d) => { if (d < best) best = d; }); return best; }

  /**
   * Distance to the body of a tram passing on any track, wherever it stands; 0 or less means that it hits. A rigid section
   * sits square on its bogie, so in a curve its ends swing out, and the sections hung between two bogies cut the corner.
   */
  gap(x: number, z: number): number {
    let best = 99;
    for (const g of this.bodies) {
      const dx = x - g.x, dz = z - g.z;
      if (dx * dx + dz * dz > 64) continue;
      const u = Math.abs(dx * g.ux + dz * g.uz), side = dz * g.ux - dx * g.uz;
      if (u > NOSE + best) continue;
      const cut = side * g.k > 0 && u < 3 ? 4 * Math.abs(g.k) : 0, v = Math.abs(side) - cut;
      const d = u <= NOSE ? v - halfWidth(u) : Math.hypot(u - NOSE, Math.max(0, v - 0.5));
      if (d < best) best = d;
    }
    return best;
  }
  /** How tightly the tracks within `by` metres turn at most, in 1/m. */
  turn(x: number, z: number, by: number): number { let k = 0; for (const b of this.bodies) if (Math.hypot(b.x - x, b.z - z) < by) k = Math.max(k, Math.abs(b.k)); return k; }
}

/** Finds tracks anywhere on the network. Tracks well above or below are ignored. */
export class Tracks {
  private cells = new Map<number, Segment[]>();
  private bodies = new Map<number, Body[]>();
  private static readonly SIZE = 8;

  constructor(private readonly edges: EdgeData[]) {
    edges.forEach((e, edge) => {
      const n = e.y.length, p = e.p;
      for (let i = 0; i + 1 < n; i++) {
        const ax = p[i * 2], az = p[i * 2 + 1], x = p[i * 2 + 2] - ax, z = p[i * 2 + 3] - az, l = Math.hypot(x, z) || 1;
        this.put(this.cells, ax + x / 2, az + z / 2, { edge, s: (i * e.length) / (n - 1), ax, az, ux: x / l, uz: z / l, l });
      }
      const at = (s: number): [number, number, number] => { const k = (Math.max(0, Math.min(e.length, s)) / e.length) * (n - 1), i = Math.min(n - 2, Math.floor(k)), f = k - i; return [p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * f, p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * f, e.y[i]]; };
      const steps = Math.max(1, Math.ceil(e.length)), all: Body[] = [];
      for (let i = 0; i <= steps; i++) {
        const s = (i * e.length) / steps, a = at(s - WHEELBASE), b = at(s + WHEELBASE), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        all.push({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, y: a[2], ux: (b[0] - a[0]) / l, uz: (b[1] - a[1]) / l, k: 0 });
      }
      all.forEach((b, i) => {
        const a = all[Math.max(0, i - 2)], c = all[Math.min(steps, i + 2)], l = Math.hypot(c.x - a.x, c.z - a.z);
        b.k = l ? Math.asin(Math.max(-1, Math.min(1, a.ux * c.uz - a.uz * c.ux))) / l : 0;
        this.put(this.bodies, b.x, b.z, b);
      });
    });
  }

  private put<T>(cells: Map<number, T[]>, x: number, z: number, item: T): void {
    const key = this.key(Math.floor(x / Tracks.SIZE), Math.floor(z / Tracks.SIZE)), list = cells.get(key);
    if (list) list.push(item); else cells.set(key, [item]);
  }
  private key(i: number, j: number): number { return (i + 32768) * 65536 + j + 32768; }

  near(x: number, z: number, y: number, reach = 8): Nearby {
    const S = Tracks.SIZE, out: Segment[] = [], bodies: Body[] = [];
    for (let i = Math.floor((x - reach - 1) / S); i <= Math.floor((x + reach + 1) / S); i++) for (let j = Math.floor((z - reach - 1) / S); j <= Math.floor((z + reach + 1) / S); j++) {
      const key = this.key(i, j);
      for (const b of this.bodies.get(key) ?? []) if (Math.abs(b.y - y) < 3.5) bodies.push(b);
      for (const g of this.cells.get(key) ?? []) {
        const e = this.edges[g.edge];
        if (Math.abs(e.y[Math.round((g.s / e.length) * (e.y.length - 1))] - y) < 3.5) out.push(g);
      }
    }
    return new Nearby(out, bodies);
  }
}

/** The centreline beside a platform, as a frame per distance travelled. */
function frame(e: EdgeData, dir: 1 | -1, side: 1 | -1, s: number): Frame {
  const n = e.y.length, at = Math.max(0, Math.min(n - 1, (s / e.length) * (n - 1)));
  const i = Math.min(n - 2, Math.floor(at)), f = at - i, p = e.p;
  const tangent = (k: number): [number, number] => {
    const a = Math.max(0, k - 1) * 2, b = Math.min(n - 1, k + 1) * 2;
    const dx = p[b] - p[a], dz = p[b + 1] - p[a + 1], l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l];
  };
  const [ax, az] = tangent(i), [bx, bz] = tangent(i + 1);
  let tx = (ax + (bx - ax) * f) * dir, tz = (az + (bz - az) * f) * dir;
  const l = Math.hypot(tx, tz) || 1;
  tx /= l; tz /= l;
  return {
    x: p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * f, z: p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * f, y: e.y[i] + (e.y[i + 1] - e.y[i]) * f,
    nx: -tz * side, nz: tx * side, tx, tz,
  };
}

/** Outer side of a mapped platform, seen from the track along the section's sideways ray. */
function outlineWidth(ring: number[], f: Frame): number | undefined {
  const hits: number[] = [], n = ring.length;
  if (n < 8 || Math.hypot(ring[0] - ring[n - 2], ring[1] - ring[n - 1]) > 0.5) return undefined; // an open line has no width
  for (let i = 0; i + 3 < n; i += 2) {
    const ax = ring[i] - f.x, az = ring[i + 1] - f.z, bx = ring[i + 2] - f.x, bz = ring[i + 3] - f.z;
    const ta = ax * f.tx + az * f.tz, tb = bx * f.tx + bz * f.tz;
    if (ta > 0 === tb > 0) continue;
    const k = ta / (ta - tb);
    hits.push((ax + (bx - ax) * k) * f.nx + (az + (bz - az) * k) * f.nz);
  }
  hits.sort((a, b) => a - b);
  for (let i = 1; i < hits.length; i += 2) if (hits[i] > EDGE + 0.6 && hits[i - 1] < 5) return Math.min(hits[i], 12); // hits come in pairs: in, out
  return undefined;
}

export function layout(net: NetworkData): Platform[] {
  const tracks = new Tracks(net.edges);
  const ends = new Map<number, Piece[]>();
  const spans = net.stops.map((site) => ({ site, pieces: pieces(net.edges, site) }));
  for (const { pieces } of spans) for (const p of pieces) { if (!ends.has(p.edge)) ends.set(p.edge, []); ends.get(p.edge)!.push(p); }
  const calls = destinations(net);
  const named = new Map<string, StopSite[]>();
  for (const s of net.stops) named.set(s.name, [...(named.get(s.name) ?? []), s]);

  return spans.map(({ site, pieces }) => {
    const length = pieces.reduce((n, p) => n + p.to - p.from, 0), own = pieces[pieces.length - 1];
    const at = (q: number): Frame => along(net.edges, pieces, q);
    const marker = length - Math.max(0, Math.min(own.to - own.from, site.dir === 1 ? own.to - site.s : site.s - own.from));
    const family = named.get(site.name)!, lines = new Set(family.flatMap((f) => f.lines)), metro = !!net.edges[site.edge].third;
    const big = BIG.test(site.name) || family.length > 4 || lines.size > 3;

    /** The inner edge at a section, and how far the platform can reach from there: up to its neighbours. */
    const reach = (f: Frame, want: number): [number, number] => {
      const near = tracks.near(f.x + f.nx * 4, f.z + f.nz * 4, f.y, 12);
      let e = metro ? METRO.edge : EDGE;
      while (e < 4 && near.gap(f.x + f.nx * e, f.z + f.nz * e) < EDGE_GAP) e += 0.03;
      let r = e;
      for (; r <= want + 1e-6; r += 0.1) {
        const x = f.x + f.nx * r, z = f.z + f.nz * r;
        let ok = r === e || near.gap(x, z) >= GAP;
        near.each(x, z, (d, g, t) => {
          if (d < (r < EDGE + 0.05 ? EDGE - 0.03 : Math.min(r - 0.03, CLEAR))) ok = false;
          // Two platforms back to back meet half way and make one island.
          else if (ok && d < r - 0.06 && pieces.every((p) => p.edge !== g.edge)) for (const o of ends.get(g.edge) ?? []) {
            const s = g.s + t;
            if (s < o.from - 1 || s > o.to + 1) continue;
            const h = frame(net.edges[g.edge], o.dir, o.side, s);
            if ((x - h.x) * h.nx + (z - h.z) * h.nz > 0) ok = false;
          }
        });
        if (!ok) break;
      }
      return [e, r - 0.1];
    };

    const count = Math.max(2, Math.ceil(length / 1.5));
    const fallback = big ? 4.9 : 4.1;
    const frames = Array.from({ length: count + 1 }, (_, i) => ({ ...at((length * i) / count), q: (length * i) / count }));
    const raw = frames.map((f) => (site.outline ? outlineWidth(site.outline, f) : undefined));
    const known = raw.filter((v): v is number => v !== undefined && v > 2.2).sort((a, b) => a - b);
    const wall = WALLS[site.name] ?? Infinity, typical = Math.max(3.1, Math.min(7.5, wall, known.length > count * 0.3 ? known[known.length >> 1] : fallback));
    const wish = raw.map((v) => Math.max(typical - 1, Math.min(typical + 1, v ?? typical)));
    const limit = frames.map((f) => reach(f, Math.min(wall, typical + 1)));
    const sections: Section[] = frames.map((f, i) => {
      let w = 0;
      for (let k = -2; k <= 2; k++) w += wish[Math.max(0, Math.min(count, i + k))] / 5;
      // The neighbours' limits count too, so that the straight line between sections stays clear as well.
      const a = limit[Math.max(0, i - 1)], b = limit[Math.min(count, i + 1)], room = Math.min(limit[i][1], a[1], b[1]), e = Math.max(limit[i][0], a[0], b[0]);
      const ramp = metro ? 1 : Math.min(1, f.q / RAMP, (length - f.q) / RAMP);
      return { ...f, e, w: Math.min(Math.max(w, e + 1.2), room), h: metro ? METRO.rise : 0.04 + (RISE - 0.04) * ramp };
    });
    // Paved up to the front of a house that stands further back.
    const row = spot(site.name, calls[site.id] ?? []);
    if (row?.house) {
      const { face, half } = plan(row.house), middle = marker - row.house.back;
      sections.forEach((s, i) => { if (Math.abs(s.q - middle) < half + 0.9) s.w = Math.max(s.w, Math.min(face + 0.12, reach(frames[i], face + 0.2)[1])); });
    }
    const runs: Section[][] = [];
    let run: Section[] = [];
    for (const s of sections) {
      if (s.w >= s.e + 0.25) { run.push(s); continue; }
      if (run.length > 1) runs.push(run);
      run = [];
    }
    if (run.length > 1) runs.push(run);

    const platform: Platform = { site, length, marker, runs, items: [], slots: [], calls: calls[site.id] ?? [], big, look: row?.look ?? look(site.name), letter: LETTERED.has(site.name) ? 'ABCDEF'[family.indexOf(site)] : undefined, design: DESIGNS[site.name], deep: (metro && net.edges[site.edge].tunnel) || undefined, metro: metro || undefined };
    furnish(platform, tracks, at);
    platform.slots = standing(platform, at);
    return platform;
  });
}

/** A stretch of one edge with a platform beside it. */
interface Piece { edge: number; dir: 1 | -1; side: 1 | -1; from: number; to: number }

function along(edges: EdgeData[], pieces: Piece[], q: number): Frame {
  let i = 0;
  while (i < pieces.length - 1 && q > pieces[i].to - pieces[i].from) { q -= pieces[i].to - pieces[i].from; i++; }
  const p = pieces[i];
  return frame(edges[p.edge], p.dir, p.side, p.dir === 1 ? p.from + q : p.to - q);
}

/**
 * The map cuts platforms off where their edge ends. Here they continue along the track behind, as far as the mapped
 * outline goes, or to a useful length. The last piece is the stop's own edge.
 */
function pieces(edges: EdgeData[], site: StopSite): Piece[] {
  const { dir, side } = site, USEFUL = 24, FULL = 36, own = { edge: site.edge, dir, side, from: site.from, to: site.to }, out: Piece[] = [own];
  let length = own.to - own.from;
  const e = edges[site.edge], more = Math.min(Math.max(0, USEFUL - length), dir === 1 ? own.from : e.length - own.to);
  if (dir === 1) own.from -= more; else own.to += more;
  length += more;
  while (length < FULL) {
    const last = out[0], here = edges[last.edge], rear = last.dir === 1 ? last.from : here.length - last.to;
    if (rear > 0.6) break;
    const f = frame(here, last.dir, side, last.dir === 1 ? 0 : here.length);
    const behind = (last.dir === 1 ? here.next.a : here.next.b).map((l) => ({ edge: l.edge, dir: -l.dir as 1 | -1, f: frame(edges[l.edge], -l.dir as 1 | -1, side, l.dir === 1 ? 0 : edges[l.edge].length) }))
      .filter((l) => !out.some((p) => p.edge === l.edge)).sort((a, b) => b.f.tx * f.tx + b.f.tz * f.tz - a.f.tx * f.tx - a.f.tz * f.tz)[0];
    if (!behind) break;
    if (last.dir === 1) last.from = 0; else last.to = here.length;
    const next = edges[behind.edge];
    let add = 0;
    while (add < next.length && length + add < FULL) {
      const s = Math.min(next.length, add + 1.5), g = frame(next, behind.dir, side, behind.dir === 1 ? next.length - s : s);
      if (length + s > USEFUL && !(site.outline && outlineWidth(site.outline, g))) break;
      add = s;
    }
    if (add < 1) break;
    out.unshift({ edge: behind.edge, dir: behind.dir, side, from: behind.dir === 1 ? next.length - add : 0, to: behind.dir === 1 ? next.length : add });
    length += add;
    if (add < next.length) break;
  }
  return out;
}

/** Inner and outer edge and height at a place on the platform; `w` is 0 off its ends and in gaps. */
export function surface(p: Platform, q: number): { e: number; w: number; h: number } {
  for (const run of p.runs) for (let i = 1; i < run.length; i++) {
    const a = run[i - 1], b = run[i];
    if (q < a.q || q > b.q) continue;
    const f = (q - a.q) / (b.q - a.q);
    return { e: a.e + (b.e - a.e) * f, w: a.w + (b.w - a.w) * f, h: a.h + (b.h - a.h) * f };
  }
  return { e: EDGE, w: 0, h: 0 };
}

/** The height of whatever platform lies at a place on the map, for people who walk along the street and over it. */
export function top(list: readonly Platform[], x: number, z: number): number | undefined {
  for (const { runs } of list) for (const run of runs) for (let i = 1; i < run.length; i++) {
    const a = run[i - 1], b = run[i], q = (x - a.x) * a.tx + (z - a.z) * a.tz, r = (x - a.x) * a.nx + (z - a.z) * a.nz, f = q / (b.q - a.q);
    if (f >= 0 && f <= 1 && r >= a.e + (b.e - a.e) * f && r <= a.w + (b.w - a.w) * f) return a.y + (b.y - a.y) * f + a.h + (b.h - a.h) * f;
  }
  return undefined;
}

/** The part of an item that stands on the ground: a portal's beam is overhead. */
const foot = (o: Item): Item => (o.kind === 'portal' ? { ...o, r: o.r + o.across / 2 - 0.1, across: 0.2 } : o);

function furnish(p: Platform, tracks: Tracks, at: (q: number) => Frame): void {
  const narrowest = (q: number, half: number): number => Math.min(...[-1, -0.5, 0, 0.5, 1].map((k) => surface(p, q + k * half).w));
  /** The innermost line that is on the platform all the way. */
  const inner = (q: number, half: number): number => Math.max(...[-1, -0.5, 0, 0.5, 1].map((k) => surface(p, q + k * half).e));
  const free = (q: number, r: number, along: number, across: number, gap = 0.15): boolean => p.items.map(foot).every((o) => o.kind === 'marker'
    || // nothing stands before the open front of a house
     Math.abs(o.q - q) > (o.along + along) / 2 + gap || (!o.house && Math.abs(o.r - r) > (o.across + across) / 2 + gap));
  /** Clear of every track, all over. */
  const clear = (f: Frame, r: number, across: number, along: number): boolean => {
    const near = tracks.near(f.x + f.nx * r, f.z + f.nz * r, f.y, 10);
    return [-0.5, 0, 0.5].every((i) => [-0.5, -0.25, 0, 0.25, 0.5].every((j) => {
      const a = r + across * i, b = along * j, x = f.x + f.nx * a + f.tx * b, z = f.z + f.nz * a + f.tz * b;
      return near.distance(x, z) >= CLEAR && near.gap(x, z) >= GAP;
    }));
  };
  /** Adds an item if its whole footprint is on the platform and clear of every track. `behind` lets it stand partly behind the platform. */
  const put = (kind: Item['kind'], q: number, r: number, across: number, along: number, behind = false, more: Partial<Item> = {}): boolean => {
    const f = at(q);
    if (!clear(f, r, across, along) || (!behind && r + across / 2 > narrowest(q, along / 2) + 0.02)) return false;
    p.items.push({ kind, ...f, y: f.y + surface(p, q).h, q, r, across, along, ...more });
    return true;
  };
  const first = (qs: number[], place: (q: number) => boolean): boolean => qs.some(place);
  const steps = (from: number, to: number, by = 0.5): number[] => Array.from({ length: Math.max(0, Math.floor((to - from) / by) + 1) }, (_, i) => from + i * by);
  const L = p.length, rear = RAMP + 0.3, fore = Math.min(L - 0.3, Math.max(p.marker, RAMP)), row = spot(p.site.name, p.calls);

  // The stopping marker stands exactly at s, a little further back only where a merging track leaves no room for it.
  for (const q of [p.marker, ...steps(0.5, p.marker).reverse()]) {
    const { e, w, h } = surface(p, q), f = at(q), near = tracks.near(f.x + f.nx * e, f.z + f.nz * e, f.y, 10);
    const r = [0.22, 0.3, 0.4, 0.5, 0.7, 1, 1.3].map((o) => e + o).find((o) => o < (w || e) + 0.5 && [-0.18, 0, 0.18].every((d) => near.gap(f.x + f.nx * (o + d), f.z + f.nz * (o + d)) >= EDGE_GAP));
    if (!r) continue;
    p.items.push({ kind: 'marker', ...f, y: f.y + h, q, r, across: 0.36, along: 0.06 });
    break;
  }

  // Shelters: from a few metres behind the marker and back. The roof shrinks to what the platform has room for.
  const { design } = p;
  if (design) {
    const half = design.length / 2, middle = Math.max(rear + half, Math.min(L / 2, fore - 2 - half));
    const roof = (q: number, along: number): [r: number, across: number] => { const e = inner(q, along / 2 + 0.2), w = narrowest(q, along / 2 + 0.2) - 0.1, d = Math.min(design.roof, w - e - 0.15); return [w - d / 2, d]; };
    first(steps(0, 6).flatMap((d) => [middle + d, middle - d]), (q) => put('shelter', q, ...roof(q, design.length), design.length));
    const s = p.items.find((i) => i.kind === 'shelter');
    if (s) for (const dir of [-1, 1]) for (let q = s.q + dir * (half + 1.6); q > rear && q < fore - 0.6; q += dir * design.portals) put('portal', q, ...roof(q, 0.2), 0.2);
  } else if (row) {
    const { house, also, look: kind, back = 0 } = row;
    /** The floor is level, as high as the platform at its upper end. */
    const build = (kind: 'shelter' | 'house', h: NonNullable<Item['house']>): void => {
      const q = p.marker - h.back, m = at(p.marker), f = q > L ? { ...m, x: m.x - m.tx * h.back, z: m.z - m.tz * h.back, y: at(q).y } : at(q);
      const [out] = steps(h.out, h.out + 2, 0.1).filter((r) => clear(f, r, h.deep, h.long));
      if (out === undefined) return;
      const at0 = { ...h, out }, pl = plan(at0), y = Math.max(...steps(q - pl.half, q + pl.half, 0.4).map((c) => { const s = surface(p, c); return at(c).y + (s.w > pl.face - 0.3 ? s.h : 0.1); })) + 0.015;
      p.items.push({ kind, ...f, y, q, r: out, across: h.deep, along: h.long, wall: pl.wall, house: at0, plan: pl, walls: pl.walls, floor: [pl.face, -pl.half, pl.wall, pl.half] });
    };
    if (house) build('shelter', house);
    else if (kind) first([0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 3, -3, 4, -4].map((d) => p.marker - back + d), (q) => {
      const size = SHELTERS[kind], long = row.along ?? size.along, e = inner(q, long / 2 + 0.2), w = narrowest(q, long / 2 + 0.2), roof = row.roof ?? size.roof;
      if (kind === 'shed') { // leave a way past in front, and stand behind the platform if need be
        const wall = Math.max(e + 1.6, w - size.roof) + size.roof - size.behind, post = wall - size.ends, half = long / 2 - 0.2, room = half - 1.25;
        return put('shelter', q, wall + size.behind - size.roof / 2, size.roof, long, true, { wall, ends: size.ends, floor: [post - 0.1, -half, wall, half],
          walls: [[wall, -half, wall, half], [post, half, wall, half], [post + 0.45, room, post + 0.45, half], [post + 0.45, room, wall, room], ...[-half + 0.15, -0.35, half - 0.15].map((f): Wall => [post, f - 0.1, post, f + 0.1]), [wall - 0.5, -half + 0.8, wall - 0.5, room - 0.2]] });
      }
      const deep = Math.min(roof, w - e - 0.3), wall = w - 0.05 - Math.min(size.behind, Math.max(0, deep - 1.4));
      return deep >= 0.95 && q + long / 2 < L - 0.5 && q - long / 2 > 0.5 && put('shelter', q, w - 0.05 - deep / 2, deep, long, false, { wall, ends: Math.max(0.1, Math.min(size.ends, wall - e - 1)) });
    });
    if (also) build('house', also);
  } else if (p.site.shelter || SHELTERED.has(p.site.name)) {
    const size = SHELTERS[p.look], wanted = !p.big ? 1 : L > 60 ? 3 : L > 33 ? 2 : 1;
    let from = p.marker - (L > 30 ? 7 : 4);
    for (let n = 0; n < wanted; n++) {
      const q = steps(rear + size.along / 2, from - size.along / 2).reverse().find((c) => {
        const e = inner(c, size.along / 2 + 0.2), w = narrowest(c, size.along / 2 + 0.2), room = w - e;
        const deep = Math.min(size.roof, room - 0.3), wall = w - 0.05 - Math.min(size.behind, Math.max(0, deep - 1.4));
        return deep >= 0.95 && free(c, w - 0.05 - deep / 2, size.along, deep) && put('shelter', c, w - 0.05 - deep / 2, deep, size.along, false, { wall, ends: Math.max(0.1, Math.min(size.ends, wall - e - 1)) });
      });
      if (q === undefined) break;
      from = q - size.along / 2 - 2.6;
    }
  }
  const shelters = p.items.filter((i) => i.kind === 'shelter'), main = shelters[0];
  const ahead = main ? main.q + main.along / 2 + 1 : Math.max(rear, p.marker - 7);

  /** Small things along the back edge. */
  const back = (kind: Item['kind'], qs: number[], across: number, along: number, inset = 0.12): boolean => first(qs, (q) => {
    const r = narrowest(q, along / 2) - inset - across / 2;
    return r - across / 2 > inner(q, along / 2) + 0.3 && free(q, r, along, across) && put(kind, q, r, across, along);
  });
  // Steel, winged and pillared shelters carry the name, lines and times themselves. The others have a column beside them.
  if (!design && (!main || !['steel', 'wing', 'pillar'].includes(p.look))) back('column', [...steps(ahead + 0.4, fore - 0.5), ...steps(rear, ahead).reverse()], 0.5, 0.18) || first(steps(rear, fore).reverse(), (q) => put('column', q, surface(p, q).w + 0.3, 0.5, 0.18, true));
  if (!main) back('pole', [...steps(ahead + 2.2, fore - 0.5), ...steps(rear, ahead).reverse()], 0.2, 0.1);
  // Live departures on a post, where the shelter has no board under its roof.
  if (design || !main || !['steel', 'wing', 'modern'].includes(p.look)) {
    first([...steps(design ? ahead : ahead + 1.6, fore - 0.5), ...steps(rear, ahead).reverse()], (q) => [1.5, 1.2, 0.95].some((across) => {
      const { e, w } = surface(p, q), r = w - 0.12 - across / 2;
      return w - e - 0.25 >= across && free(q, w - 0.15, 0.2, 0.3) && put('display', q, r, across, 0.2);
    }));
  }
  if (!main?.house) back('bin', [...steps(ahead - 0.3, fore - 1), ...steps(rear, ahead).reverse()], 0.42, 0.42);
  if (p.big) for (const s of shelters.slice(1)) back('bin', steps(s.q + s.along / 2 + 0.6, s.q + s.along / 2 + 2), 0.42, 0.42);
  if (p.look === 'pillar' && main) back('advert', steps(rear, main.q - main.along / 2 - 1.5).reverse(), 1.3, 0.2);
  if (!main) for (const q of p.big ? [p.marker - 12, p.marker - 18] : [p.marker - 12]) back('bench', [...steps(Math.max(rear + 1, q), fore - 2), ...steps(rear + 1, q).reverse()], 0.5, 1.9);
  // Streets in town are lit from wires and poles that are not the stop's own.
  if (!design && !row && p.look !== 'pillar' && p.look !== 'modern') return;
  const lamps = Math.max(1, Math.round(L / 15));
  for (let i = 0; i < lamps; i++) { const q = ((i + 0.5) * L) / lamps; back('lamp', [0, 1, -1, 2, -2, 3, -3, 4, -4].map((d) => q + d * 0.7).filter((v) => v > rear && v < L - rear), 0.16, 0.16, 0.06); }
}

/** Places to stand, the most natural ones first. */
function standing(p: Platform, at: (q: number) => Frame): Slot[] {
  const rnd = random(p.site.id + 17), out: Slot[] = [], shelters = p.items.filter((i) => i.kind === 'shelter');
  const blocked = (q: number, r: number): boolean => p.items.map(foot).some((o) => {
    const dq = Math.abs(o.q - q) - o.along / 2, dr = Math.abs(o.r - r) - o.across / 2;
    if (o.kind === 'display') return dq < 0.35 && r > o.r + o.across / 2 - 0.4; // only its post reaches the ground
    // Under the roof, but not in the walls or on the bench.
    if (o.plan) return dq < -0.04 && r > o.plan.face - 0.35; // those inside are placed apart
    if (o.walls?.some((w) => off(w, r, q - o.q) < 0.38)) return true;
    if (o.kind === 'shelter') { const wall = o.wall ?? o.r + o.across / 2; return dq < 0.3 && r > wall - (o.ends ?? o.across) - 0.3 && !(dq < -0.35 && r < wall - 0.85); }
    return dq < 0.35 && dr < 0.35;
  });
  // On the metro people wait all along the train, which is twice a tram's length.
  const want = p.metro ? 40 : p.big ? 34 : 26, spread = p.metro ? 53 : 31, home = shelters.find((s) => s.plan);
  /** Now and then somebody waits in the house, before the bench. */
  const indoors = (): boolean => {
    const { face, wall, open } = home!.plan!, q = open[0] + 0.35 + rnd() * (open[1] - open[0] - 0.7), r = face + 0.35 + rnd() * (wall - face - 1.25), turn = -Math.PI / 2 - (rnd() - 0.4) * 1.6;
    if (out.some((o) => Math.hypot(o.q - home!.q - q, o.r - r) < 0.7)) return false;
    const i = home!, dq = Math.cos(turn), dr = Math.sin(turn);
    out.push({ x: i.x + i.nx * r + i.tx * q, y: i.y, z: i.z + i.nz * r + i.tz * q, yaw: Math.atan2(-(i.tx * dq + i.nx * dr), -(i.tz * dq + i.nz * dr)), q: i.q + q, r, sheltered: true });
    return true;
  };
  for (let tries = 0; tries < 900 && out.length < want; tries++) {
    if (home && out.length % 3 === 1 && tries < 250 && indoors()) continue;
    const s = shelters[Math.floor(rnd() * shelters.length)], mate = out.length % 4 === 3 ? out[out.length - 1] : undefined;
    let q: number, r: number, turn: number;
    if (mate && tries % 3) { // company for the last one, face to face
      const a = rnd() * Math.PI * 2, gap = 0.7 + rnd() * 0.2;
      q = mate.q + Math.cos(a) * gap; r = mate.r + Math.sin(a) * gap;
      turn = Math.atan2(mate.r - r, mate.q - q) + (rnd() - 0.5) * 0.6;
    } else {
      q = s && rnd() < 0.55 ? s.q + (rnd() - 0.5) * (s.along + 5) : p.marker - 1.5 - rnd() * Math.min(p.length - 4, spread);
      r = 0;
      turn = rnd() < 0.3 ? Math.PI * (0.8 + rnd() * 0.2) : -Math.PI / 2 - (rnd() - 0.3) * 1.5; // towards the next tram, or the track
    }
    const here = surface(p, q), room = here.w - here.e;
    if (q < 1.9 || q > p.length - 1.9 || room < 0.45) continue;
    const low = here.e + Math.min(0.75, room * 0.5), high = here.w - Math.min(0.35, room * 0.4);
    if (!r) r = low + (high - low) * rnd(); else if (r < low || r > high) continue;
    if (blocked(q, r) || out.some((o) => Math.hypot(o.q - q, o.r - r) < 0.62)) continue;
    const f = at(q), dq = Math.cos(turn), dr = Math.sin(turn);
    const dx = f.tx * dq + f.nx * dr, dz = f.tz * dq + f.nz * dr;
    out.push({
      x: f.x + f.nx * r, y: f.y + here.h, z: f.z + f.nz * r, yaw: Math.atan2(-dx, -dz), q, r,
      sheltered: shelters.some((o) => !o.plan && Math.abs(o.q - q) < o.along / 2 && r > o.r - o.across / 2),
    });
  }
  return out;
}

/** The lines calling at each stop site, and where they go. A line that ends here is left out. */
function destinations(net: NetworkData): Call[][] {
  const out: Call[][] = net.stops.map(() => []);
  for (const line of net.lines) for (const d of line.dirs) d.stops.forEach((id, i) => {
    if (i < d.stops.length - 1 && !out[id].some((c) => c.line === line.id && c.to === d.to)) out[id].push({ line: line.id, to: d.to });
  });
  for (const c of out) c.sort((a, b) => Number(a.line) - Number(b.line));
  return out;
}

/** Follows the graph; used by the demo page to stand on the approach to a stop. */
export function behind(edges: EdgeData[], link: Link, s: number, back: number): { link: Link; s: number } {
  let { edge, dir } = link;
  for (let guard = 0; guard < 20; guard++) {
    const at = dir === 1 ? s - back : s + back, e = edges[edge];
    if (at >= 0 && at <= e.length) return { link: { edge, dir }, s: at };
    back -= dir === 1 ? s : e.length - s;
    const n = (dir === 1 ? e.next.a : e.next.b)[0];
    if (!n) return { link: { edge, dir }, s: dir === 1 ? 0 : e.length };
    edge = n.edge; dir = (n.dir * -1) as 1 | -1; s = dir === 1 ? edges[edge].length : 0;
  }
  return { link: { edge, dir }, s };
}
