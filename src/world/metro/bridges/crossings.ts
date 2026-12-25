/**
 * The land where roads cross the metro's open track on bridges (roads.ts), and where paths pass under it in short tunnels (survey.ts UNDERS).
 * Under a road the track runs in a cutting between concrete walls, the abutments of the deck, with Kartverket's land on either side, its
 * own cutting filled in to the foot of the walls; the deck lies on the land at either end. Under the track a path runs in a cutting of its
 * own through the bank, and on through a tunnel under the track, with a portal at each end. No graphics: the worker that makes the ground
 * uses it too.
 */
import { Cut } from '../../cuts/cut';
import { FINE_STEP, Site, type Rails } from '../../cuts/site';
import { Deck, type DeckPlan, type Spot3 } from '../../decks';
import { inside } from '../../index2d';
import { ROADS, type Road } from './roads';
import { UNDERS, type Over, type Under } from './survey';

/** The floor of a cutting under the rails, below the ballast that tracks.ts lays. */
const FLOOR = 0.05;
/** How far out from the walls Kartverket's own cutting is filled in, and how far from there the land goes over into Kartverket's. */
const FILL = 7, BLEND = 4;
/** Where a rail is no more than so many metres off along x and along z the land lies at its height, then Kartverket's over BLEND more (as land.ts). */
const LEVEL = 5.5;
/** Room over a path in its tunnel, the roof and the bed of the track over that, and how steep its way down may be where it must be dug down. */
const HEAD = 2.6, ROOF = 0.55, DIG = 0.06, STEEP = 0.08;
/** Kartverket's points along a path no further under the rails than this are on the bank of the track, and those further off than 16 m never. */
const BANK = 2;
/** Land so far under the end of a deck is the cutting beside it, and isn't filled up to it (Bekkestua). */
const DEEP = 4;

type P = { x: number; z: number; y: number };
const points = (l: readonly number[]): P[] => { const o: P[] = []; for (let i = 0; i + 2 < l.length; i += 3) o.push({ x: l[i], z: l[i + 1], y: l[i + 2] }); return o; };
const level = (rails: readonly P[], x: number, z: number): { d: number; y: number } | undefined => {
  let best: { d: number; y: number } | undefined;
  for (const p of rails) { const d = Math.max(Math.abs(p.x - x), Math.abs(p.z - z)); if (d < (best?.d ?? LEVEL + BLEND)) best = { d, y: p.y }; }
  return best;
};

/** Kartverket's land, changed point by point by `shape`, which is given the height there and Kartverket's anywhere. */
class Shaped extends Site {
  /** WEST: where a deck lies on the land or over it (`under`), its height as it is, not faded into the map's towards the edge of the box. */
  private keep?: (x: number, z: number) => number | undefined;
  private tracks: readonly Rails[] = [];
  constructor(s: { x0: number; z0: number; nx: number; ground: string }, cuts: readonly Cut[], shape: (x: number, z: number, h: number, at: (x: number, z: number) => number) => number, keep?: (x: number, z: number, at: (x: number, z: number) => number) => number | undefined, tracks: readonly (readonly P[])[] = []) {
    const h = s.ground.trim().split(/\s+/).map((v) => 100 + Number(v) / 100), nx = s.nx, nz = h.length / nx;
    const at = (x: number, z: number): number => {
      const fx = Math.max(0, Math.min(nx - 1.001, (x - s.x0) / FINE_STEP)), fz = Math.max(0, Math.min(nz - 1.001, (z - s.z0) / FINE_STEP)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * nx + i;
      return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + nx] * (1 - u) + h[k + nx + 1] * u) * v;
    };
    const shaped = h.map((y, k) => shape(s.x0 + (k % nx) * FINE_STEP, s.z0 + Math.floor(k / nx) * FINE_STEP, y, at));
    super(s.x0, s.z0, nx, shaped.map((y) => Math.round((y - 100) * 100)).join(' '), cuts);
    this.tracks = tracks; this.keep = keep && ((x, z) => keep(x, z, at)); this.uncover(tracks);
  }
  override surface(x: number, z: number, coarse: number): number {
    const y = this.keep?.(x, z); if (y === undefined) return super.surface(x, z, coarse);
    // Just inside the end of a cutting that a track leaves right by a deck (Bekkestua) the land lies low on the track, as past the end: its 5 m squares reach out of it there, under the deck but over the rails.
    const f = super.floor(x, z); return f && (f.s < FINE_STEP || f.s > f.cut.deck.length - FINE_STEP) && y > f.y && this.tracks.some((t) => t.some((p) => Math.hypot(p.x - x, p.z - z) < 2.5)) ? f.y : y;
  }
  /** WEST: the tunnels of the paths under the track that reach into this land, whose floors it has too (it comes first in land.ts). */
  tunnels: Cut[] = [];
  override floor(x: number, z: number, covered = false): ReturnType<Site['floor']> {
    const f = super.floor(x, z, covered); if (f || !covered || !this.has(x, z)) return f;
    for (const cut of this.tunnels) { const g = cut.deck.find(x, z); if (g && cut.covers(g.s) && Math.abs(g.side) <= cut.plan.inner) return { cut, y: g.y, s: g.s, side: g.side }; }
    return undefined;
  }
}

/** The surveyed rail nearest a place. */
const nearest = (l: readonly P[], x: number, z: number): { d: number; y: number } | undefined => {
  let best: { d: number; y: number } | undefined;
  for (const p of l) { const d = Math.hypot(p.x - x, p.z - z); if (d < (best?.d ?? Infinity)) best = { d, y: p.y }; }
  return best;
};
/**
 * The land under decks, this crossing's first: just below the underside over the span, at the road where it lies on the land, and so
 * round the end nearest (L14: of any of them, so that where decks side by side end at heights a little apart, as Plogveien and the
 * cycleways beside it at Manglerud, each end has its own land).
 */
function beneath(decks: readonly Deck[], x: number, z: number, at: (x: number, z: number) => number): number | undefined {
  const under = (margin: number): number | undefined => { for (const d of decks) { const f = d.find(x, z, margin && d.beam + margin); if (f) return d.open(f.s) ? f.y - d.thick - 0.1 : f.y - 0.03; } return undefined; };
  // Straight on past the end of a deck it lies at its road, though another beside it is still on its span there (Stordamveien): where several
  // end or go on side by side, as low as the lowest of them, but no more than a kerb's height under the highest.
  // Where it ends on another's deck, as the cycleway east of Ryen does on Europaveien's, the land under that is filled up all the same.
  const ends: number[] = [], onto = (own: Deck, y: number): boolean => decks.some((d) => { const f = d === own ? undefined : d.find(x, z, 0); return !!f && Math.abs(f.y - y) < 0.15; });
  for (const d of decks) for (const s of [0, d.length]) { const q = d.at(s), on = ((x - q.x) * q.dx + (z - q.z) * q.dz) * (s ? 1 : -1), side = (z - q.z) * q.dx - (x - q.x) * q.dz; if (on >= 0 && on < 3 && side > -q.l - 0.3 && side < q.r + 0.3 && (at(x, z) > q.y - DEEP - (on < 1 ? 0.5 : 0) || onto(d, q.y))) ends.push(q.y); }
  if (ends.length) { for (const d of decks) { const f = d.find(x, z, 0); if (f) ends.push(f.y); } return Math.max(Math.min(...ends), Math.max(...ends) - 0.12) - 0.03; }
  const low = under(0) ?? under(1.5); if (low !== undefined) return low;
  let best: { o: number; y: number } | undefined;
  for (const d of decks) for (const s of [0, d.length]) { const q = d.at(s), o = Math.hypot(x - q.x, z - q.z) - Math.max(q.l, q.r); if (o < 5.5 && o < (best?.o ?? Infinity) && at(x, z) > q.y - DEEP) best = { o, y: q.y - 0.03 }; } // not out over the tracks deep below it (Bjørnsletta)
  return best?.y;
}

/** How far behind a platform the wall of its cutting stands, how far out one is looked for, and over how many metres the wall steps out to it. */
const BACK = 0.35, OUT = 12, STEP_OUT = 4;
/** How near the middle of two tracks the walls come where they run on out of the crossing's own land, whose banks reach no nearer, and over how many metres. */
const NARROW = 4.6, CLOSE_IN = 24, SOON = 4;
/** How far to each side the cutting's walls stand along a line: `half`, but behind the platforms beside it (Ullevål stadion). */
function backs(line: readonly Spot3[], half: number, box: readonly number[], platforms?: readonly (readonly number[])[]): DeckPlan['half'] {
  if (!platforms) return [half, half];
  const bare = new Deck({ name: '', line, half: [half, half] }); let s = 0;
  const along = line.map((q, k) => (s += k ? Math.hypot(q[0] - line[k - 1][0], q[1] - line[k - 1][1]) : 0));
  const far = along.map((d) => { const q = bare.at(d); return [-1, 1].map((side) => { let w = half; for (let o = half - 3; o < OUT; o += 0.25) if (platforms.some((p) => inside(q.x - q.dz * o * side, q.z + q.dx * o * side, p as number[]))) w = Math.max(w, o + BACK); return w; }); });
  return along.map((d, k) => {
    const [x, z] = line[k], near = Math.max(0, Math.min(1, (Math.min(x - box[0], box[2] - x, z - box[1], box[3] - z) - SOON) / CLOSE_IN));
    return [d, ...[0, 1].map((i) => { const w = Math.max(...far.map((f, j) => { const by = Math.abs(along[j] - d); return by < 1 ? f[i] : f[i] - ((by - 1) * (f[i] - half)) / STEP_OUT; }), far[k][i]); return w > half + 0.01 ? w : NARROW + (half - NARROW) * near; })] as [number, number, number];
  });
}

/**
 * The middle of the tracks under a deck, carried straight on at either end where the survey's stops short of the deck's far corner, as where the
 * tracks part right under a slanting road (Bjørnsletta): at most 14 m, falling or climbing as it did.
 */
function pastDeck(line: readonly Spot3[], deck: Deck, half: number): Spot3[] {
  const out = [...line];
  for (const end of [0, 1] as const) {
    const l = end ? out : [...out].reverse(), [x, z, y] = l[l.length - 1], b = l[Math.max(0, l.length - 6)], d = Math.hypot(x - b[0], z - b[1]); if (d < 1) continue;
    const ux = (x - b[0]) / d, uz = (z - b[1]) / d, rise = Math.max(-0.05, Math.min(0.05, (y - b[2]) / d)); let need = 0;
    for (const q of deck.stations) if (deck.open(q.s)) for (const o of [-q.l - deck.beam, 0, q.r + deck.beam]) {
      const px = q.x - q.dz * o - x, pz = q.z + q.dx * o - z, on = px * ux + pz * uz; if (Math.abs(pz * ux - px * uz) < half && on < 14) need = Math.max(need, on);
    }
    const more: Spot3[] = []; for (let s = 2; need > 0 && s < need + 3; s += 2) more.push([x + ux * s, z + uz * s, y + rise * s]);
    if (end) out.push(...more); else out.unshift(...more.reverse());
  }
  return out;
}

/** Tracks under a road further than this off its cutting's floor lean the floor over to them. */
const LEAN = 0.12, /** And half a sleeper, whose ends a floor that leans would cover, and the least the floor lies under a rail's height. */ SLEEPER = 1.25, UNDER = 0.02;
/**
 * The floor under tracks that lie at different heights side by side, as Østensjøbanen's by Hellerud (0.7 m): straight across through the rails
 * of each, so that none stands over it on nothing. Undefined where they are as good as level.
 */
function leaning(line: readonly Spot3[], half: number, tracks: readonly (readonly P[])[]): ((s: number) => readonly [number, number]) | undefined {
  const deck = new Deck({ name: '', line, half: [half, half] }), n = Math.max(1, Math.ceil(deck.length / 2)); let most = 0;
  const at = Array.from({ length: n + 1 }, (_, k) => {
    const q = deck.at((k * deck.length) / n), reach = (t: readonly P[], wide: number) => {
      let best: { on: number; side: number; y: number } | undefined;
      t.forEach((p, i) => {
        const x = p.x - q.x, z = p.z - q.z, ahead = x * q.dx + z * q.dz, on = Math.abs(ahead), side = z * q.dx - x * q.dz; if (Math.abs(side) >= wide || on >= (best?.on ?? 1.5)) return;
        // Its height right across from here: the points of a track that climbs lie up to a metre further on.
        const r = t[i + 1] ?? t[i - 1], far = r ? (r.x - p.x) * q.dx + (r.z - p.z) * q.dz : 0;
        best = { on, side, y: p.y - FLOOR - q.y - (Math.abs(far) > 0.5 ? ((r.y - p.y) / far) * ahead : 0) };
      });
      return best ? [best] : [];
    }, on = tracks.flatMap((t) => reach(t, half - 1)), all = tracks.flatMap((t) => reach(t, half + SLEEPER)).filter((o) => Math.abs(o.y) < 0.5);
    for (const o of on) most = Math.max(most, Math.abs(o.y));
    const m = on.reduce((a, o) => a + o.side, 0) / on.length, y = on.reduce((a, o) => a + o.y, 0) / on.length, wide = on.reduce((a, o) => a + (o.side - m) ** 2, 0);
    return { on, all, m, y, slope: wide > 4 ? on.reduce((a, o) => a + (o.side - m) * (o.y - y), 0) / wide : undefined };
  });
  const flat = most < LEAN || at.every((q) => q.slope === undefined); if (flat) for (const q of at) { q.slope = 0; q.m = 0; q.y = 0; }
  // Where there is only one track it goes on leaning as it did, through that one; where there is none, as beside it.
  const known = at.flatMap((q, k) => (q.slope === undefined ? [] : [k])), slopes = at.map((q, k) => q.slope ?? at[known.reduce((m, j) => (Math.abs(j - k) < Math.abs(m - k) ? j : m))].slope!);
  const some = at.flatMap((q, k) => (q.on.length ? [k] : [])), ups = at.map((_, k) => { const j = some.reduce((m, i) => (Math.abs(i - k) < Math.abs(m - k) ? i : m)); return at[j].y - slopes[j] * at[j].m; });
  // And no higher than lets every sleeper there lie on it.
  let down = false;
  at.forEach((q, k) => { let over = 0; for (const o of q.all) over = Math.max(over, ups[k] + slopes[k] * o.side + Math.abs(slopes[k]) * SLEEPER - o.y - FLOOR + UNDER); if (over > 0.001) { ups[k] -= over; down = true; } });
  if (flat && !down) return undefined;
  return (s) => { const f = Math.max(0, Math.min(n, (s / deck.length) * n)), k = Math.min(n - 1, Math.floor(f)), t = f - k; return [ups[k] + (ups[k + 1] - ups[k]) * t, slopes[k] + (slopes[k + 1] - slopes[k]) * t]; };
}

/** One road over the track: its land, the cutting of the track under it, and its deck. */
export interface OverPlace { road: Road; site: Site; cut?: Cut; deck: Deck }

/**
 * WEST: the decks of every road over the track, for the land of another whose own reaches theirs (land.ts takes the first site that has a
 * place): at Bekkestua the footbridge's north end lies in the land of Bekkestua bru.
 */
const ALL_DECKS = ROADS.map((r) => new Deck(r.deck));
/**
 * The surveyed land of a road over the track. Round an island platform (roads.ts) the lands of two decks in a row overlap, and the first would
 * have the land under the other's deck without the cutting there, over the rails: each has it as far as halfway to the other, on the map's grid.
 */
function own(r: Road, i: number): Over {
  const o = r.over; if (!r.island) return o;
  const mid = (d: Deck): number => { const s = d.stations.filter((q) => d.open(q.s)).map((q) => q.x); return (Math.min(...s) + Math.max(...s)) / 2; }, x = mid(ALL_DECKS[i]);
  const h = o.ground.trim().split(/\s+/); let a = 0, b = o.nx - 1;
  ROADS.forEach((q, j) => {
    const at = mid(ALL_DECKS[j]); if (j === i || !q.island || Math.abs(at - x) > 120) return;
    const k = (Math.round((at + x) / 20) * 10 - o.x0) / FINE_STEP; if (at < x) a = Math.max(a, k); else b = Math.min(b, k);
  });
  return { ...o, x0: o.x0 + a * FINE_STEP, nx: b - a + 1, ground: h.filter((_, k) => k % o.nx >= a && k % o.nx <= b).join(' ') };
}
function over(r: Road, i: number): OverPlace {
  const deck = ALL_DECKS[i], o = own(r, i);
  const box = [o.x0, o.z0, o.x0 + (o.nx - 1) * FINE_STEP, o.z0 + (o.ground.trim().split(/\s+/).length / o.nx - 1) * FINE_STEP];
  const others = ALL_DECKS.filter((d, j) => j !== i && ROADS[j].over.top && d.stations.some((q) => q.x > box[0] && q.x < box[2] && q.z > box[1] && q.z < box[3]));
  if (!o.top) { // high over the track on columns: the map's land, at the road at either end
    const xs = r.deck.line.map((q) => q[0]), zs = r.deck.line.map((q) => q[1]), box = [Math.floor(Math.min(...xs) / 10) * 10 - 20, Math.floor(Math.min(...zs) / 10) * 10 - 20, Math.ceil(Math.max(...xs) / 10) * 10 + 20, Math.ceil(Math.max(...zs) / 10) * 10 + 20] as const;
    return { road: r, site: new Lifted(box, deck), deck };
  }
  // The walls under the deck end just under it: where the deck lies over them, along the cutting, and a little more.
  let line: Spot3[] = pastDeck(r.tracks.line.map(([x, z, y]) => [x, z, y - FLOOR] as const), deck, r.half), wide = backs(line, r.half, box, o.platforms), probe = new Deck({ name: '', line, half: wide });
  const opened = (): number[] => { const o2s: number[] = []; for (const q of deck.stations) if (deck.open(q.s)) for (const o2 of [-q.l - deck.beam, 0, q.r + deck.beam]) { const f = probe.find(q.x - q.dz * o2, q.z + q.dx * o2, 12); if (f) o2s.push(f.s); } return o2s; };
  let under0 = opened();
  // WEST: round an island platform (roads.ts) the cutting goes on along the tracks only as far as its walls keep 2.3 m from every track,
  // no further than the survey has the tracks, and within its own land.
  // So it does where the tracks part soon after the bridge, as by the points at Bjørnsletta, and a wall would stand on one of them.
  const all = o.tracks.map((t) => points(t)), known = (t: readonly P[], x: number, z: number): boolean => { const n = nearest(t, x, z); return !!n && n.d < 1.9; };
  const parted = !r.island && probe.stations.some((q) => [-r.half, r.half].some((w) => all.some((t) => known(t, q.x - q.dz * w, q.z + q.dx * w))));
  const rails = r.island || parted || o.platforms ? all : [];
  if (rails.length > 1 && under0.length) {
    // From a point to a track's line, and whether its nearest is the first or last the survey has, past which the track is not known.
    const from = (t: readonly P[], x: number, z: number): { d: number; end: boolean } => {
      let best = { d: Infinity, end: false };
      for (let i = 1; i < t.length; i++) {
        const ux = t[i].x - t[i - 1].x, uz = t[i].z - t[i - 1].z, l2 = ux * ux + uz * uz || 1, u = ((x - t[i - 1].x) * ux + (z - t[i - 1].z) * uz) / l2, c = Math.max(0, Math.min(1, u));
        const d = Math.hypot(t[i - 1].x + ux * c - x, t[i - 1].z + uz * c - z); if (d < best.d) best = { d, end: (i === 1 && u <= 0) || (i === t.length - 1 && u >= 1) };
      }
      return best;
    };
    const ok = (k: number): boolean => {
      const [x, z] = line[k], [ax, az] = line[Math.max(0, k - 1)], [bx, bz] = line[Math.min(line.length - 1, k + 1)], l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l;
      // Its walls, and the sill across its end, in this crossing's own land, where the land past the end is laid by the track (below).
      const mine = (px: number, pz: number): boolean => px > box[0] + 3 && px < box[2] - 3 && pz > box[1] + 3 && pz < box[3] - 3;
      return (typeof wide[0] === 'number' ? [-r.half, r.half] : [-(wide[k] as readonly number[])[1], (wide[k] as readonly number[])[2]]).every((w) => (mine(x + nx * w, z + nz * w) || (!!o.platforms && Math.abs(w) < r.half)) && rails.every((t) => { const f = from(t, x + nx * w, z + nz * w); return (!f.end || !!o.platforms) && f.d >= 2.3; })); // the survey of a crossover ends beside the track
    };
    let s0 = 0; const along = line.map((q, k) => (s0 += k ? Math.hypot(q[0] - line[k - 1][0], q[1] - line[k - 1][1]) : 0));
    let k0 = Math.max(0, along.findIndex((v) => v >= Math.min(...under0))), k1 = along.length - 1; while (k1 > k0 && along[k1] > Math.max(...under0)) k1--;
    while (k0 > 0 && ok(k0 - 1)) k0--;
    while (k1 < line.length - 1 && ok(k1 + 1)) k1++;
    if (k0 > 0 || k1 < line.length - 1) { line = line.slice(k0, k1 + 1); wide = backs(line, r.half, box, o.platforms); probe = new Deck({ name: '', line, half: wide }); under0 = opened(); }
  }
  const a = Math.min(...under0) - 0.5, b = Math.max(...under0) + 0.5;
  const cut = new Cut({ name: `The metro under ${o.name}`, kind: 'plain', line, half: wide, covered: [], inner: 1, clear: 5, meets: true, rail: 'bars', flush: [[-1, a, b], [1, a, b]], lean: leaning(line, r.half, all),
    low: (x, z) => Math.min(...all.map((t) => nearest(t, x, z)).map((n) => (n && n.d < 2.4 ? n.y + 0.08 : Infinity))) });
  // The trams' track beside it, as at Øraker, has the land at its rails as the map's has, and so has the metro's own further on (`further`).
  const trams = [...o.trams ?? [], ...o.further ?? []].map((t) => points(t)), near = trams.flat();
  const site = new Shaped(o, [cut], (x, z, h, at) => {
    const u = beneath([deck, ...others], x, z, at); if (u !== undefined) return u;
    const y = beside(x, z, h, at), t = near.length ? level(near, x, z) : undefined; if (!t || probe.find(x, z, 1)) return y;
    return t.d < LEVEL ? t.y - FLOOR : t.y - FLOOR + ((y - t.y + FLOOR) * (t.d - LEVEL)) / BLEND;
  }, (x, z, at) => beneath([deck, ...others], x, z, at), [...all, ...trams]);
  function beside(x: number, z: number, h: number, at: (x: number, z: number) => number): number {
    // Beside the walls the land comes up to them as it lies further out, where Kartverket's cutting has ended.
    const f = probe.find(x, z, FILL + BLEND + 2);
    // Past the ends of the cutting the land lies no higher than the rails on the track: its 5 m squares slope between their corners, so a
    // little way out from it too, and from there as steep as a bank.
    if (!f) { const n = nearest(all.flat(), x, z); return n && n.d < 9 ? Math.min(h, n.y - FLOOR + Math.max(0, n.d - 5) * 1.5) : h; }
    const past = f.s < Math.max(a, 0.01) || f.s > Math.min(b, probe.length - 0.01);
    const q = probe.at(f.s), side = Math.sign(f.side) || 1, half = side < 0 ? q.l : q.r, w = Math.abs(f.side) - half, o2 = side * (half + FILL + BLEND), out = Math.max(h, at(q.x - q.dz * o2, q.z + q.dx * o2));
    // L14: on the track past the ends of the cutting the land lies no higher than the rails: Kartverket's 5 m grid can catch the road's
    // own bank where it crosses at a slant (Lillevannsveien at Holmenkollen, 7 m over the platform's end).
    if (w < 0 && past) return Math.min(h, q.y + cut.lean(f.s, f.side));
    const by = w < FILL ? Math.max(out, q.y + 1.2) : h + (out - h) * Math.max(0, 1 - (w - FILL) / BLEND);
    // Never over the rails of a track that has parted from the others, past the ends of the deck.
    const n = past ? nearest(all.flat(), x, z) : undefined;
    return n && n.d < 8 ? Math.min(by, n.y - FLOOR + Math.max(0, n.d - 5) * 1.5) : by; // its 5 m squares slope between their corners
  }
  return { road: r, site, cut, deck };
}

/** The map's land, with the ends of a deck that lies on it at its road, and the land going over into the map's a little way round. */
class Lifted extends Site {
  constructor(box: readonly [number, number, number, number], private readonly deck: Deck) {
    const nx = (box[2] - box[0]) / FINE_STEP + 1, nz = (box[3] - box[1]) / FINE_STEP + 1;
    super(box[0], box[1], nx, Array(nx * nz).fill('0').join(' '), []);
  }
  override surface(x: number, z: number, coarse: number): number { return meet(this.deck, x, z, coarse); }
}
/** The land at the ends of a deck that lies on it, at its road, going over into `coarse` round it. */
export function meet(d: Deck, x: number, z: number, coarse: number): number {
  const f = d.find(x, z, d.beam + 6);
  if (f && !d.open(f.s)) { const q = d.at(f.s), out = Math.max(0, Math.abs(f.side) - (f.side < 0 ? q.l : q.r) - d.beam); return f.y - 0.03 + (coarse - f.y + 0.03) * Math.min(1, out / 6); }
  for (const s of [0, d.length]) { const q = d.at(s), e = Math.hypot(x - q.x, z - q.z) - Math.max(q.l, q.r); if (e < 8) return q.y - 0.03 + (coarse - q.y + 0.03) * Math.max(0, e / 8); }
  return coarse;
}

/** One path under the track: its land and its cutting with the tunnel in it. */
export interface UnderPlace { under: Under; site: Site; cut: Cut }

/**
 * Paths that come up by stairs into a yard beside the track: the last of their points in the tunnel, and the one at the top of the stairs, as
 * dtm1 has them. The floor lies level under the stairs, which are drawn with the yard, and the walls and railings round them too (../../areas/stwest). By way in OpenStreetMap.
 */
const STAIRS: Readonly<Record<number, readonly [mouth: number, top: number]>> = { 218301445: [30, 41] };
function underpass(u: Under, deeper = 0): UnderPlace | undefined {
  const stairs = STAIRS[u.id], rails = u.tracks.flatMap((t) => points(t)), path = points(u.path).slice(0, stairs && stairs[1] + 1);
  // The floor: Kartverket's where the path is clear of the bank of the track, carried straight on under it. In the tunnel the ground is what lies
  // on top, which may be a street beside the track too: taken for the floor, it had Fådpassasjen climb towards Bærumsveien and come out in it.
  const near = path.map((q) => rails.reduce((m, r) => { const d = Math.hypot(r.x - q.x, r.z - q.z); return d < m.d ? { d, y: r.y } : m; }, { d: Infinity, y: 0 }));
  // Over the tunnel, or on the edge of what lies over it, a few metres outside where the map has its mouth: much higher than the path further out.
  const [first, last] = u.bore, end = path.length - 1, over = (k: number): boolean => (k > first && k < last) || (k <= first && k > first - 10 && k >= 8 && path[k].y > path[k - 8].y + 2.5) || (k >= last && k < last + 10 && k <= end - 8 && path[k].y > path[k + 8].y + 2.5);
  const kept = path.map((q, k) => (over(k) ? undefined : near[k].d > 16 || (near[k].d > 3 && q.y < near[k].y - BANK) ? q.y : undefined));
  const floor = path.map((q, k) => {
    if (kept[k] !== undefined) return q.y;
    let a = k; while (a >= 0 && kept[a] === undefined) a--;
    let b = k; while (b < path.length && kept[b] === undefined) b++;
    const ya = a >= 0 ? kept[a]! : kept[b] ?? q.y, yb = b < path.length ? kept[b]! : ya;
    return a >= 0 && b < path.length ? ya + ((yb - ya) * (k - a)) / (b - a) : ya;
  });
  const smooth = (ys: number[]): void => { const was = [...ys]; ys.forEach((_, k) => { const near = was.slice(Math.max(0, k - 2), k + 3); ys[k] = near.reduce((a, b) => a + b, 0) / near.length; }); };
  smooth(floor); smooth(floor);
  // Dug down where the rails are too low over it, with a ramp to either side.
  let s = 0; const along = path.map((q, k) => (s += k ? Math.hypot(q.x - path[k - 1].x, q.z - path[k - 1].z) : 0));
  const need = path.map((q, k) => Math.max(0, ...rails.filter((r) => Math.hypot(r.x - q.x, r.z - q.z) < 3).map((r) => floor[k] - (r.y - HEAD - ROOF - 0.4 - deeper))));
  const dug = floor.map((y, k) => y - Math.max(0, ...need.map((n, j) => n - DIG * Math.abs(along[j] - along[k]))));
  smooth(dug);
  // Never steeper than a ramp: from its lowest point under the track outwards, the floor climbs or falls no more than STEEP.
  const low = dug.reduce((m, y, k) => (need[k] > 0 || near[k].d < 4 ? (m < 0 || y < dug[m] ? k : m) : m), -1), from = low < 0 ? dug.indexOf(Math.min(...dug)) : low;
  for (let k = from + 1; k < dug.length; k++) { const d = STEEP * (along[k] - along[k - 1]); dug[k] = Math.max(dug[k - 1] - d, Math.min(dug[k - 1] + d, dug[k])); }
  for (let k = from - 1; k >= 0; k--) { const d = STEEP * (along[k + 1] - along[k]); dug[k] = Math.max(dug[k + 1] - d, Math.min(dug[k + 1] + d, dug[k])); }
  const line: Spot3[] = path.map((q, k) => [q.x, q.z, Math.round(dug[k] * 100) / 100]);
  const half = u.w / 2 + 0.6, probe = new Cut({ name: '', kind: 'path', line, half: [half, half], covered: [], inner: half - 0.1, clear: HEAD, meets: true });
  const shape = (x: number, z: number, h: number): number => {
    const r = level(rails, x, z); if (!r) return h;
    const y = r.y - FLOOR; return r.d < LEVEL ? y : y + ((h - y) * (r.d - LEVEL)) / BLEND;
  };
  // The tunnel: as far either way from the track as the land over it lies high enough over its roof.
  const ground = new Shaped(u, [], (x, z, h) => shape(x, z, h)), deck = probe.deck, tracks = [...u.tracks, ...(u.trams ?? [])].map((t) => points(t));
  const mid = deck.find(...nearestOn(rails, line)) ?? deck.at(deck.length / 2);
  const high = (s0: number): boolean => { const q = deck.at(s0); return ground.surface(q.x, q.z, q.y) - q.y > HEAD + ROOF; };
  if (!high(mid.s)) return undefined;
  let a = mid.s, b = mid.s;
  while (a > 1 && high(a - 0.5)) a -= 0.5;
  while (b < (stairs ? along[stairs[0]] : deck.length - 1) && high(b + 0.5)) b += 0.5;
  // The cutting to either side takes some of the land off the ends of the tunnel, so they are drawn in till what is left is high enough.
  for (let tries = 0; ; tries++) {
    const cut = new Cut({ name: u.name, kind: 'path', line, half: [half, half], covered: [[a, b]], inner: half - 0.1, clear: HEAD, meets: true, rail: 'bars', flush: stairs && [[-1, b, deck.length], [1, b, deck.length]] });
    const site = new Shaped(u, [cut], (x, z, h) => shape(x, z, h), undefined, tracks), low = (s0: number): boolean => { const q = cut.deck.at(s0); return site.surface(q.x, q.z, q.y) - q.y <= HEAD + ROOF; };
    const lowA = [0, 0.5, 1, 1.5, 2, 3].some((d) => low(a + d)), lowB = [0, 0.5, 1, 1.5, 2, 3].some((d) => low(b - d));
    if ((!lowA && !lowB) || tries > 40) {
      // Where the land by the track is too low for the tunnel to reach out from under it, the whole of it lies a little deeper (Haslum).
      const bare = u.tracks.some((t) => points(t).some((r) => { const f = cut.deck.find(r.x, r.z, 1.5); return !!f && !cut.covers(f.s); }));
      const lower = bare && deeper < 1.2 ? underpass(u, deeper + 0.3) : undefined; if (lower) return lower;
      return b - a > 6 ? { under: u, site, cut } : undefined;
    }
    if (lowA) a += 0.5;
    if (lowB) b -= 0.5;
  }
}
/** The place where a path crosses the line of the rails nearest it. */
function nearestOn(rails: readonly P[], line: readonly Spot3[]): [number, number] {
  let best = { d: Infinity, x: line[0][0], z: line[0][1] };
  for (const [x, z] of line) for (const r of rails) { const d = Math.hypot(r.x - x, r.z - z); if (d < best.d) best = { d, x, z }; }
  return [best.x, best.z];
}

export const OVER_PLACES: readonly OverPlace[] = ROADS.map((r, i) => over(r, i));
export const UNDER_PLACES: readonly UnderPlace[] = UNDERS.flatMap((u) => underpass(u) ?? []);
// WEST: a footbridge's land may reach over a path's tunnel close by (Montebello), and land.ts asks the first site that has a point.
for (const o of OVER_PLACES) if (o.site instanceof Shaped) for (const u of UNDER_PLACES) if (u.cut.plan.line.some(([x, z]) => o.site.has(x, z))) o.site.tunnels.push(u.cut);
