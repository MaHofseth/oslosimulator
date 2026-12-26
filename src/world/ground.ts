import type { Weather } from '../sim/tram';
import type { ChunkData } from '../map';
import { sphereOf, type Part } from './mesh';
import { asphalt, LIES, slabs, PALETTES, type Palette } from './palette';
import { shore } from './lakes';
import { type Plain, plainOf } from './plain';
import { bilinear, type Cell, faceted, type Terrain } from './terrain';
import type { Laid } from './sidewalks';
import { SITE as ROA } from './areas/roa/land';
import { kerbed } from './street/roads';
import { FALL, STRIDE } from './sidewalks/walks';
import { reserved } from './street/eufemia';
import { lawn, lawns } from './street/lawns';
import type { Run, Tracks } from './tracks';
import { HOLE } from './areas/vestbanen/plan';
import { APRONS, HOLE as STATION } from './areas/majorstuen/plan';
import { BALLAST, CUTOUT } from './areas/oslos/plan';
import { UP_HOLES } from './structures/mouth/land';
import { aloft } from './areas/saeter/plan';
import { grounded } from './decks';
import { FINE, placeAt, SITES, sunk, surface } from './land';
import { canopyOf } from './greenery';
import { inside } from './index2d';
import { BENDS, aside } from './areas/akerselva/plan';
import { type Finer, finer, piece, square } from './street/laid';

type Ctx = OffscreenCanvasRenderingContext2D;
interface Shape { box: [number, number, number, number]; path: Path2D; draw: (c: Ctx, p: Path2D, pal: Palette) => void }

function toPath(rings: number[][], close: boolean): { path: Path2D; box: Shape['box'] } {
  const path = new Path2D(), box: Shape['box'] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of rings) {
    for (let i = 0; i < p.length; i += 2) {
      if (i === 0) path.moveTo(p[0], p[1]); else path.lineTo(p[i], p[i + 1]);
      box[0] = Math.min(box[0], p[i]); box[1] = Math.min(box[1], p[i + 1]);
      box[2] = Math.max(box[2], p[i]); box[3] = Math.max(box[3], p[i + 1]);
    }
    if (close) path.closePath();
  }
  return { path, box };
}

/** How far past the modelled river's edge the map's outline of it may reach: the map's is up to 5.5 m wider. */
export const RIVERSIDE = 8;
let corridor: { quads: { path: Path2D; box: Shape['box'] }[]; box: Shape['box'] } | undefined;
/** Akerselva where it is modelled (areas/akerselva/plan.ts), as a quadrilateral for each piece of its course, RIVERSIDE wider on each side. */
function river(): NonNullable<typeof corridor> {
  if (corridor) return corridor;
  const quads: { path: Path2D; box: Shape['box'] }[] = [], box: Shape['box'] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 1; i < BENDS.length; i++) {
    // Each a little longer than its piece, so that no seam is left between them.
    const a = BENDS[i - 1], b = BENDS[i], at = (q: typeof a, side: number, on: number): number[] => { const [x, z] = aside(q, side); return [x + q.dx * on, z + q.dz * on]; };
    const q = toPath([[...at(a, -a.l - RIVERSIDE, -0.5), ...at(b, -b.l - RIVERSIDE, 0.5), ...at(b, b.r + RIVERSIDE, 0.5), ...at(a, a.r + RIVERSIDE, -0.5)]], true);
    quads.push(q);
    for (let k = 0; k < 4; k++) box[k] = k < 2 ? Math.min(box[k], q.box[k]) : Math.max(box[k], q.box[k]);
  }
  return (corridor = { quads, box });
}
const touches = (r: { box: Shape['box'] }, b: Shape['box']): boolean => r.box[2] >= b[0] && r.box[0] <= b[2] && r.box[3] >= b[1] && r.box[1] <= b[3];

/** A street without what lies in a cutting, which is painted as its bed: a round end there would lie on the land behind the mouth of the tunnel. */
function unsunk(p: number[]): number[][] {
  if (!p.some((_, i) => i % 2 === 0 && sunk(p[i], p[i + 1]))) return [p];
  const out: number[][] = []; let run: number[] | undefined;
  for (let i = 2; i < p.length; i += 2) {
    const ux = p[i] - p[i - 2], uz = p[i + 1] - p[i - 1], n = Math.max(1, Math.ceil(Math.hypot(ux, uz) / 2)), at = (k: number): [number, number] => [p[i - 2] + (ux * k) / n, p[i - 1] + (uz * k) / n];
    for (let k = 0; k < n; k++) { const a = at(k), b = at(k + 1); if (sunk(...a) && sunk(...b)) { run = undefined; continue; } if (run) run.push(...b); else out.push(run = [...a, ...b]); }
  }
  return out;
}

/** A line so far to the side of another. */
function beside(p: number[], o: number): number[] {
  const n = p.length / 2;
  return Array.from({ length: n }, (_, i) => { const a = Math.max(0, i - 1) * 2, b = Math.min(n - 1, i + 1) * 2, dx = p[b] - p[a], dz = p[b + 1] - p[a + 1], l = Math.hypot(dx, dz) || 1; return [p[i * 2] - (dz / l) * o, p[i * 2 + 1] + (dx / l) * o]; }).flat();
}

/** Streets, parks, water and track beds of one chunk, painted onto its terrain. */
export class Painter {
  private shapes: Shape[] = [];
  private readonly holes: ReturnType<typeof toPath>[];
  /** Land not to cut away: the bridges over the metro's cuttings. */
  private readonly kept: ReturnType<typeof toPath>[];
  private readonly size: number;

  constructor(private readonly cell: Cell, tracks: Tracks, private readonly density: Float32Array, onRoad: (x: number, z: number) => boolean, height: (x: number, z: number) => number, laid?: Laid, /** Rings of high grass beside the rails (verge.ts), the widest first. */ banks: readonly number[][][] = []) {
    const { data } = cell;
    this.size = tracks.net.chunkSize;
    // Round Pipervika the sea has its exact edge, and the 10 m grid must not stick out of it as a bank: see areas/vestbanen/quay.ts.
    this.holes = [...tracks.holes(cell.key, height), HOLE.flat(), STATION, ...CUTOUT, ...UP_HOLES].map((h) => toPath([h], true)); // CLEAN2: and the steps at Bjørvika
    this.kept = tracks.cutting.kept(cell.key, this.size).map((h) => toPath([h], true));
    if (!data) return;
    const fill = (rings: number[][], color: keyof Palette) =>
      this.shapes.push({ ...toPath(rings, true), draw: (c, p, pal) => { c.fillStyle = pal[color]; c.fill(p, 'evenodd'); } });
    const stroke = (pts: number[], color: keyof Palette, width: number, dash: number[] = [], cap: CanvasLineCap = 'round') =>
      this.shapes.push({ ...toPath([pts], false), draw: (c, p, pal) => { c.strokeStyle = pal[color]; c.lineWidth = width; c.lineCap = cap; c.setLineDash(dash); c.stroke(p); c.setLineDash([]); } });

    // In town, where bare ground is paving, somebody who keeps a hedge has a lawn behind it. Under all else, so squares and streets are as they were.
    for (const { p, k } of data.hedges ?? []) if (!k && paving(p[0], p[1]) && !downtown(p[0], p[1])) stroke(p, 'green', LAWN);
    const far = plainOf(data, cell.i * this.size, cell.j * this.size); // under the lawns and woods that the map lays on them
    for (const p of far.asphalt) fill([p], 'yard');
    for (const p of far.stones) fill([p], 'ballast');
    for (const ring of data.sea) fill([ring], 'water');
    const color = { w: 'water', g: 'green', f: 'wood', s: 'sand', p: 'plaza', a: 'field', m: 'rough', e: 'putt' } as const;
    for (const a of data.areas) if (a.t === 'w' && touches(river(), toPath([a.p], true).box)) this.water([a.p, ...a.o]); else if (a.t !== 'p') fill([a.p, ...a.o], a.t === 'w' && shore(a.p) ? 'rough' : color[a.t]);
    const parks = data.areas.filter((a) => a.t === 'g' || a.t === 'f');
    this.leaves(canopyOf(data, cell.i * this.size, cell.j * this.size, this.size).trees, (x, z) => inside(x, z, CENTRE) && !parks.some((a) => inside(x, z, a.p)));
    for (const rings of banks) this.shapes.push({ ...toPath(rings, true), draw: (c, q, pal) => { c.globalAlpha = 0.42; c.fillStyle = pal.rough; c.fill(q); c.globalAlpha = 1; } });
    for (const { w, p } of data.streams ?? []) { stroke(p, 'wood', w + 2.4); stroke(p, 'water', w); }
    if (data.canopy) for (const b of data.buildings) this.garden(b, data.roads);
    for (const p of far.tracks) this.railway(p);
    this.plain(far, stroke);
    // What runs over a bridge is drawn with it, and not down here: see decks.ts.
    const low = (t: 'f' | 'r') => data.roads.flatMap((r) => (r.t === t ? grounded(r.p, t === 'f').flatMap(unsunk).map((p) => ({ p, t: r.t, k: r.k, w: r.w, cap: (p === r.p ? 'round' : 'butt') as CanvasLineCap })) : [])), streets = low('r');
    for (const r of low('f')) stroke(r.p, 'foot', r.w, [], r.cap);
    this.squares(data); // on the footpaths: they cross a square on its slabs
    if (cell.i > 1 && cell.i < 5 && cell.j > 0 && cell.j < 4) for (const p of BALLAST) stroke(p, 'ballast', 8.5, [], 'butt'); // the railway, drawn in areas/oslos
    for (const r of streets) stroke(r.p, 'kerb', r.w + 0.3, [], r.cap); // close by, stones lie on it
    for (const r of streets) stroke(r.p, 'road', r.w, [], r.cap);
    for (const r of streets) if (kerbed(r)) this.wheels(r.p, r.w);
    for (const s of SITES) for (const b of s.beds) fill([b.p], b.color);
    for (const p of APRONS) fill([p], 'road'); // under and round the squares at Majorstuen
    if (laid) for (const p of laid.street) fill([p], 'road');
    const beds = (tracks.touching.get(cell.key) ?? []).flatMap((r) => split(r, tracks, onRoad).map((b) => ({ ...b, metro: tracks.net.edges[r.edge].metro })));
    for (const p of lawns(cell.i * this.size, cell.j * this.size, this.size)) fill([p], 'green'); // rails in grass
    for (const b of beds) if (b.kind === 'ballast' && !inside(b.p[0], b.p[1], CENTRE)) stroke(b.p, 'rough', 7.5, [], 'butt'); // nobody mows beside the rails
    for (const b of ROA.beds) if (b.color === 'ballast') fill([b.p], 'ballast'); // no grass between the tracks at Røa's platforms
    for (const b of beds) if (b.kind === 'ballast') stroke(b.p, 'ballast', b.metro ? 4.4 : 3.4, [], 'butt'); // the metro has stones from one track to the next
    for (const b of beds) if (b.kind === 'ballast') stroke(b.p, 'sleeper', 2.5, [0.26, 0.4], 'butt');
    for (const b of beds) if (b.kind === 'street') stroke(b.p, 'bed', 2.42, [], 'butt'); // close by, a strip with exact edges lies on it: see street/marks.ts
    for (const sw of tracks.switches.get(cell.key) ?? []) sw.blades.forEach((b) => {
      const e = tracks.net.edges[sw.edges[b.option]], n = e.y.length, k = Math.min(n, 5);
      stroke(e.a === sw.node ? e.p.slice(0, k * 2) : e.p.slice((n - k) * 2), 'plate', 1.9, [], 'butt');
    });
    if (laid) this.sidewalks(laid);
  }

  /** Water of the map but for the modelled Akerselva, whose own water lies below its banks: painted here, the map's wider outline shows blue on them. */
  private water(rings: number[][]): void {
    const { path, box } = toPath(rings, true), { quads } = river();
    this.shapes.push({ path, box, draw: (c, p, pal) => {
      const t = c.getTransform(), layer = new OffscreenCanvas(c.canvas.width, c.canvas.height), l = layer.getContext('2d')!;
      l.setTransform(t); l.fillStyle = pal.water; l.fill(p, 'evenodd');
      l.globalCompositeOperation = 'destination-out'; l.fillStyle = '#000';
      for (const q of quads) if (touches(q, box)) l.fill(q.path);
      c.save(); c.resetTransform(); c.drawImage(layer, 0, 0); c.restore();
    } });
  }

  /** The town away from the lines: earth along the walls of small houses, paths, and streets with a pavement on either side where they are wide enough. */
  private plain({ buildings, roads }: Plain, stroke: (pts: number[], color: keyof Palette, width: number) => void): void {
    for (const { p, h } of buildings) if (h < 11 && Math.abs(ringArea(p)) < 320) { const { path, box: [a, b, c, d] } = toPath([p], true); this.shapes.push({ path, box: [a - 1, b - 1, c + 1, d + 1], draw: (q, w, pal) => { q.strokeStyle = pal.wood; q.lineWidth = 1.6; q.stroke(w); } }); }
    const low = roads.flatMap((r) => grounded(r.p, r.t === 'f').flatMap(unsunk).map((p) => ({ p, w: r.w, t: r.t, wide: r.w >= 5.5 && r.w < 10.5 }))), streets = low.filter((r) => r.t === 'r');
    for (const r of low) if (r.t === 'f') stroke(r.p, 'foot', r.w);
    for (const r of streets) if (r.wide) stroke(r.p, 'foot', r.w + 4);
    for (const r of streets) stroke(r.p, 'kerb', r.w + 0.3);
    for (const r of streets) stroke(r.p, 'road', r.w);
  }

  /** A railway track nobody drives on: stones, sleepers as one band, and the rails. */
  private railway(p: number[]): void {
    const line = toPath([p], false), rails = toPath([-0.75, 0.75].map((o) => beside(p, o)), false), [a, b, c, d] = line.box;
    this.shapes.push({ path: line.path, box: [a - 2, b - 2, c + 2, d + 2], draw: (q, w, pal) => {
      q.lineCap = 'butt'; q.strokeStyle = pal.ballast; q.lineWidth = 3.6; q.stroke(w); q.globalAlpha = 0.5; q.strokeStyle = pal.sleeper; q.lineWidth = 2.5; q.stroke(w);
      q.globalAlpha = 1; q.strokeStyle = pal.plate; q.lineWidth = 0.16; q.stroke(rails.path);
    } });
  }

  /** Two tracks in each half of a street, where wheels have worn the asphalt light, or the snow dark. */
  private wheels(p: number[], w: number): void {
    const lane = Math.min(w / 4, 2.6), { path, box: [a, b, c, d] } = toPath([-lane - 0.78, -lane + 0.78, lane - 0.78, lane + 0.78].map((o) => beside(p, o)), false);
    this.shapes.push({ path, box: [a - 1, b - 1, c + 1, d + 1], draw: (c, p, pal) => { c.strokeStyle = pal.wheel; c.lineCap = 'butt'; c.globalAlpha = 0.22; for (const w of [0.75, 0.5, 0.28]) { c.lineWidth = w; c.stroke(p); } c.globalAlpha = 1; } });
  }

  /**
   * Squares, paved with slabs that lie as most of their sides do. Nothing half clear may lie on their colour, which says how
   * (see `slabs`): so they come after all such, spare the lawns that the map lays on them, and get the earth round their trees again.
   */
  private squares(data: ChunkData): void {
    const { cell: { i, j }, size } = this, trees = canopyOf(data, i * size, j * size, size).trees;
    data.areas.forEach((a, k) => {
      if (a.t !== 'p') return;
      const { path, box } = toPath([a.p, ...a.o], true), color = slabs(a.l ?? lie(a.p)), over = data.areas.slice(k + 1).filter((b) => b.t !== 'p').map((b) => toPath([b.p, ...b.o], true)).filter((b) => meets(b.box, box));
      this.shapes.push({ path, box, draw: (c, p) => {
        c.save();
        for (const b of over) { const clip = new Path2D(); clip.rect(box[0] - 9, box[1] - 9, box[2] - box[0] + 18, box[3] - box[1] + 18); clip.addPath(b.path); c.clip(clip, 'evenodd'); }
        c.fillStyle = color; c.fill(p, 'evenodd'); c.restore();
      } });
      for (let t = 0; t < trees.length; t += 4) if (inside(trees[t], trees[t + 1], a.p) && !a.o.some((o) => inside(trees[t], trees[t + 1], o))) {
        const [x, z] = [trees[t], trees[t + 1]], bed = new Path2D(); bed.arc(x, z, 0.75, 0, 7);
        this.shapes.push({ path: bed, box: [x - 1, z - 1, x + 1, z + 1], draw: (c, p, pal) => { c.fillStyle = pal.wood; c.fill(p); } });
      }
    });
  }

  /** Under trees the grass is thin and dark, and most so by the stem; in paving there is only the bed they stand in. */
  private leaves(trees: readonly number[], paved: (x: number, z: number) => boolean): void {
    const tiles = new Map<string, number[]>();
    for (let i = 0; i < trees.length; i += 4) { const k = `${Math.floor(trees[i] / 100)}_${Math.floor(trees[i + 1] / 100)}`; if (!tiles.has(k)) tiles.set(k, []); tiles.get(k)!.push(trees[i], trees[i + 1], paved(trees[i], trees[i + 1]) ? 0.9 : Math.min(4.2, 0.7 + trees[i + 2] * 0.24)); }
    for (const t of tiles.values()) for (const [k, dark] of [[1.25, 0.4], [0.7, 0.45]]) {
      const path = new Path2D(), box: Shape['box'] = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < t.length; i += 3) {
        const [x, z, r] = [t[i], t[i + 1], t[i + 2] * k]; path.moveTo(x + r, z); path.arc(x, z, r, 0, 7);
        box[0] = Math.min(box[0], x - r); box[1] = Math.min(box[1], z - r); box[2] = Math.max(box[2], x + r); box[3] = Math.max(box[3], z + r);
      }
      this.shapes.push({ path, box, draw: (c, p, pal) => { c.globalAlpha = dark; c.fillStyle = pal.wood; c.fill(p); c.globalAlpha = 1; } });
    }
  }

  /** A guess, where the map says nothing: earth along the walls of a small house, and gravel from it straight to the nearest street. */
  private garden({ p, h }: ChunkData['buildings'][number], roads: ChunkData['roads']): void {
    if (h > 11 || p.length < 8 || Math.abs(ringArea(p)) > 320) return;
    const { path, box: [a, b, c, d] } = toPath([p], true), house: Shape['box'] = [a - 1, b - 1, c + 1, d + 1];
    this.shapes.push({ path, box: house, draw: (c, q, pal) => { c.strokeStyle = pal.wood; c.lineWidth = 1.6; c.stroke(q); } });
    if (Math.abs(ringArea(p)) < 45) return;
    let best = 26, line: number[] | undefined;
    for (const r of roads) if (r.t === 'r') for (let i = 2; i < r.p.length; i += 2) {
      const [ax, az, bx, bz] = r.p.slice(i - 2, i + 2), ux = bx - ax, uz = bz - az, l = ux * ux + uz * uz || 1;
      if (Math.min(ax, bx) > c + best || Math.max(ax, bx) < a - best || Math.min(az, bz) > d + best || Math.max(az, bz) < b - best) continue;
      for (let k = 0; k < p.length; k += 2) { // from the middle of each wall
        const n = (k + 2) % p.length, x = (p[k] + p[n]) / 2, z = (p[k + 1] + p[n + 1]) / 2, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / l)), q = Math.hypot(ax + ux * t - x, az + uz * t - z);
        if (q < best) { best = q; line = [x, z, ax + ux * t, az + uz * t]; }
      }
    }
    if (!line) return;
    const way = toPath([line], false);
    this.shapes.push({ path: way.path, box: [way.box[0] - 2, way.box[1] - 2, way.box[2] + 2, way.box[3] + 2], draw: (c, q, pal) => { c.strokeStyle = pal.foot; c.globalAlpha = 0.75; c.lineCap = 'butt'; c.lineWidth = 2.7; c.stroke(q); c.globalAlpha = 1; } });
  }

  /** Under the strips their own colours, for whoever is too far away to see the real ones. */
  private sidewalks({ strips }: Laid): void {
    const T = 100, at = (x: number, z: number) => `${Math.floor(x / T)}_${Math.floor(z / T)}`; // sorted by tile, so that each paints only its own
    const tiles = new Map<string, { slabs: number[][]; kerbs: number[][] }>(), tile = (key: string) => { let t = tiles.get(key); if (!t) tiles.set(key, t = { slabs: [], kerbs: [] }); return t; };
    for (const { p } of strips) for (let i = STRIDE; i < p.length; i += STRIDE) {
      const j = i - STRIDE, t = tile(at(p[j], p[j + 1])), w = p[j + 4] + FALL * 0.6, v = p[i + 4] + FALL * 0.6, to = (k: number, r: number) => [p[k] + p[k + 2] * r, p[k + 1] + p[k + 3] * r];
      t.slabs.push([...to(j, 0), ...to(i, 0), ...to(i, v), ...to(j, w)]); t.kerbs.push([...to(j, 0.12), ...to(i, 0.12)]);
    }
    const add = (rings: number[][], close: boolean, draw: Shape['draw']) => { const { path, box: [a, b, c, d] } = toPath(rings, close); this.shapes.push({ path, box: [a - 1, b - 1, c + 1, d + 1], draw }); };
    for (const t of tiles.values()) {
      add(t.slabs, true, (c, p, pal) => { c.fillStyle = c.strokeStyle = pal.foot; c.lineWidth = 0.1; c.fill(p); c.stroke(p); });
      add(t.kerbs, false, (c, p, pal) => { c.strokeStyle = pal.kerb; c.lineCap = 'round'; c.lineWidth = 0.24; c.stroke(p); });
    }
  }

  paint(x0: number, z0: number, span: number, size: number, weather: Weather): ImageBitmap {
    const hits = (b: Shape['box']) => b[2] >= x0 - 8 && b[0] <= x0 + span + 8 && b[3] >= z0 - 8 && b[1] <= z0 + span + 8;
    const holes = this.holes.filter((h) => hits(h.box)), canvas = new OffscreenCanvas(size, size);
    const c = canvas.getContext('2d', { alpha: holes.length > 0 })!, plain = PALETTES[weather], pal = { ...plain, road: asphalt(plain.road), wheel: asphalt(plain.wheel), yard: asphalt(plain.yard) };
    c.fillStyle = pal.land;
    c.fillRect(0, 0, size, size);
    c.setTransform(size / span, 0, 0, size / span, (-x0 * size) / span, (-z0 * size) / span);
    this.land(c, pal);
    c.lineJoin = 'round';
    for (const s of this.shapes) if (hits(s.box)) s.draw(c, s.path, pal);
    c.globalCompositeOperation = 'destination-out';
    const kept = this.kept.filter((h) => hits(h.box));
    if (holes.length) for (const k of kept) { const clip = new Path2D(); clip.rect(x0 - 10, z0 - 10, span + 20, span + 20); clip.addPath(k.path); c.clip(clip, 'evenodd'); } // all but those
    for (const h of holes) c.fill(h.path);
    return canvas.transferToImageBitmap();
  }

  /** Bare ground: paving between town houses, gardens and grass where houses are few. Outside the middle of town no two lawns are alike. */
  private land(c: Ctx, pal: Palette): void {
    const m = Math.sqrt(this.density.length), step = this.size / (m - 1), x0 = this.cell.i * this.size, z0 = this.cell.j * this.size, PER = 5, n = (m - 1) * PER + 1, fine = step / PER;
    const small = new OffscreenCanvas(n, n), s = small.getContext('2d')!, image = s.createImageData(n, n), [green, land, rough, wood] = [pal.green, pal.land, pal.rough, pal.wood].map(parts);
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 4) {
      const x = x0 + i * fine, z = z0 + j * fine, a = Math.min(m - 2, Math.floor(i / PER)), b = Math.min(m - 2, Math.floor(j / PER)), u = i / PER - a, v = j / PER - b, q = b * m + a, d = this.density;
      const dense = Math.max(0, Math.min(1, ((d[q] * (1 - u) + d[q + 1] * u) * (1 - v) + (d[q + m] * (1 - u) + d[q + m + 1] * u) * v - 1.2) / 2)), town = inside(x, z, CENTRE), paved = downtown(x, z) ? 1 : town ? 0.2 + 0.8 * dense : 0.06 + 0.5 * dense;
      const e = cloud(x / 34, z / 34) * 0.6 + cloud(x / 13 + 7, z / 13) * 0.4, dry = town ? 0 : Math.max(0, Math.min(1, (e - 0.42) * 3)) * 0.6, dark = town ? 0 : Math.max(0, Math.min(1, (0.46 - e) * 3.4)) * 0.4;
      for (let o = 0; o < 3; o++) { const g = green[o] + (rough[o] - green[o]) * dry + (wood[o] - green[o]) * dark; image.data[k + o] = g + (land[o] - g) * paved; }
      image.data[k + 3] = 255;
    }
    s.putImageData(image, 0, 0);
    c.imageSmoothingEnabled = true;
    c.drawImage(small, x0 - fine / 2, z0 - fine / 2, n * fine, n * fine); // pixel centres on grid points
  }
}

const meets = (a: Shape['box'], b: Shape['box']): boolean => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
/** How slabs lie in a square: along most of its sides, or across them, 0 to LIES - 1. tools/world.mjs has the same, for squares that are cut at the edge of a chunk. */
export function lie(p: readonly number[]): number {
  let u = 0, v = 0; // four times the angle, so that along and across are the same
  for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, x = p[j] - p[i], z = p[j + 1] - p[i + 1], a = 4 * Math.atan2(z, x), l = x * x + z * z; u += l * Math.cos(a); v += l * Math.sin(a); }
  return ((Math.round((Math.atan2(v, u) / 4 / Math.PI) * LIES) % LIES) + LIES) % LIES;
}
const parts = (css: string): number[] => [1, 3, 5].map((i) => parseInt(css.slice(i, i + 2), 16));
const ringArea = (p: readonly number[]): number => { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return a / 2; };
/** Soft blotches between 0 and 1, the same wherever they are asked for. */
function cloud(x: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, at = (a: number, b: number): number => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); }, f = u * u * (3 - 2 * u), g = v * v * (3 - 2 * v);
  return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
}

/** How wide the lawn along a hedge in town is, both sides together, metres. A guess: most gardens in front of the old blocks are four to six deep. */
const LAWN = 11;
const SHORT = 32; // samples two metres apart
/** Oslo inside Ring 2, as AREAS in tools/places.mjs. The trams' rails lie in paving all over it: across squares, past platforms and over crossings. */
export const CENTRE = [-1295, -440, -1130, -670, -648, -1187, -261, -1489, 72, -1814, 234, -1933, 721, -1877, 1083, -1828, 1334, -1708, 1769, -1563, 2228, -1270, 2635, -894,
  2650, -87, 2741, 578, 2640, 1010, 2280, 1450, 2030, 1390, 1500, 1100, 760, 950, 100, 800, -470, 600, -925, 636, -1422, 475];
/** But for these, on a bed of their own (x0, z0, x1, z1): along Bispegata and Middelalderparken to St. Halvards plass, where Ekebergbanen begins. */
export const OPEN: readonly (readonly [number, number, number, number])[] = [[1570, 1130, 2090, 1390]];
/** The middle of town, where bare ground is paved though no houses stand on it, as on Jernbanetorget. Its lawns are on the map, and painted over it. */
const downtown = (x: number, z: number): boolean => x > 150 && x < 1700 && z > -300 && z < 900 && paving(x, z);
/** Whether a tram's track here lies in paving, whatever the map says is round it. */
export const paving = (x: number, z: number): boolean => inside(x, z, CENTRE) && !OPEN.some(([a, b, c, d]) => x > a && z > b && x < c && z < d);

/** Cuts a run where the track leaves or joins a street. */
export function split(r: Run, tracks: Tracks, onRoad: (x: number, z: number) => boolean): { kind: 'street' | 'ballast' | 'grass'; p: number[] }[] {
  const e = tracks.net.edges[r.edge];
  if (e.tunnel || e.bridge) return [];
  const road: boolean[] = [];
  for (let i = r.from; i <= r.to; i++) road.push(!!e.depot || onRoad(e.p[i * 2], e.p[i * 2 + 1]) || (!e.metro && paving(e.p[i * 2], e.p[i * 2 + 1])));
  const out: { kind: 'street' | 'ballast' | 'grass'; p: number[] }[] = [];
  let kind: 'street' | 'ballast' | 'grass' | undefined;
  // A crossing street does not turn the track into a street; look 16 m either way.
  const paved = road.map((on, k) => { let yes = 0, all = 0; for (let q = Math.max(0, k - 8); q <= Math.min(road.length - 1, k + 8); q++) { all++; if (road[q]) yes++; } return on || yes > all * 0.6; });
  // Nor is there a bed of stones for less than SHORT samples between two streets, as beside a platform in the middle of one.
  for (let k = 0, last = -1; k < paved.length; k++) if (paved[k]) { if (last >= 0 && k - last <= SHORT) paved.fill(true, last, k); last = k; }
  const kinds = road.map((_, k) => { const i = (r.from + k) * 2; return reserved(e.p[i], e.p[i + 1]) || lawn(e.p[i], e.p[i + 1]) ? 'grass' : !paved[k] ? 'ballast' : 'street'; }); // Dronning Eufemias gate has no street round its lawns
  // Where a path crosses the lawns, the rails lie in paving.
  for (let k = 0, last = -1; k < kinds.length; k++) if (kinds[k] !== 'ballast') { if (last >= 0 && k - last > 1 && k - last <= SHORT && kinds.slice(last + 1, k).every((b) => b === 'ballast')) kinds.fill('street', last + 1, k); last = k; }
  // In a cutting the track lies on a floor of its own, and the land kept over it is a bridge's: no bed is painted there.
  const cut = e.cut ?? [], sunken = (k: number): boolean => { for (let q = 0; q < cut.length; q += 2) if (k >= cut[q] && k <= cut[q + 1]) return true; return false; };
  for (let k = 0; k < road.length; k++) {
    const i = (r.from + k) * 2; if (aloft(e.p[i], e.p[i + 1]) || sunken(r.from + k)) { kind = undefined; continue; }
    const now = kinds[k];
    if (now !== kind) { if (out.length && kind) out[out.length - 1].p.push(e.p[i], e.p[i + 1]); out.push({ kind: kind = now, p: [] }); }
    out[out.length - 1].p.push(e.p[i], e.p[i + 1]);
  }
  return out;
}

// ---------- the car roads at their own heights (ROAD2: street/laid.ts) ----------
let last: { cell: Cell; f: Finer } | undefined;
/** How finely each square of a chunk's ground is drawn where the car roads move it, and how high it is drawn: the same for its ground and for the marks laid on it. */
export function finerFor(terrain: Terrain, cell: Cell): Finer {
  if (last?.cell !== cell) {
    const step = terrain.size / cell.n;
    const { size } = terrain, cx = cell.i * size, cz = cell.j * size;
    const grid = (x: number, z: number): number | undefined => (x >= cx && z >= cz && x <= cx + size && z <= cz + size ? faceted(cell.h, cell.n, size, x - cx, z - cz) : terrain.drawn(x, z));
    last = { cell, f: finer(step, grid, (x, z) => FINE.some((b) => x >= b[0] && z >= b[1] && x + step <= b[2] + 0.01 && z + step <= b[3] + 0.01)) };
  }
  return last.f;
}
// ----------

/** A square of terrain. (cx, cz) is the chunk's corner; positions are relative to it. */
export function patch(terrain: Terrain, cell: Cell, x0: number, z0: number, span: number): Part {
  const { size } = terrain, step = size / cell.n, n = Math.round(span / step), cx = cell.i * size, cz = cell.j * size;
  const pos = new Float32Array((n + 1) ** 2 * 3), nor = new Int8Array((n + 1) ** 2 * 4), uv = new Float32Array((n + 1) ** 2 * 2), idx = new Uint16Array(n * n * 6);
  const own = (x: number, z: number) => bilinear(cell.h, cell.n, size, x - cx, z - cz);
  const high = (x: number, z: number) => (x < cx || z < cz || x > cx + size || z > cz + size ? terrain.height(x, z) : undefined) ?? own(x, z);
  let q = 0;
  // ---------- squares that the car roads move are drawn finer (ROAD2: street/laid.ts) ----------
  const roads = finerFor(terrain, cell), moved: [number, number][] = [];
  // ----------
  for (let j = 0, k = 0; j <= n; j++) for (let i = 0; i <= n; i++, k++) {
    const x = x0 + i * step, z = z0 + j * step;
    pos[k * 3] = x - cx; pos[k * 3 + 1] = roads.corner(x, z); pos[k * 3 + 2] = z - cz; // where the roads put it (ROAD2)
    const nx = high(x - step, z) - high(x + step, z), ny = 2 * step, nz = high(x, z - step) - high(x, z + step), l = Math.hypot(nx, ny, nz) / 127;
    nor[k * 4] = nx / l; nor[k * 4 + 1] = ny / l; nor[k * 4 + 2] = nz / l;
    uv[k * 2] = i / n; uv[k * 2 + 1] = j / n;
    // A square is left out only where it lies wholly in a finer site: one that reaches past its edge would leave a gap, as at Bjørvika.
    if (i < n && j < n && !FINE.some((b) => x >= b[0] && z >= b[1] && x + step <= b[2] + 0.01 && z + step <= b[3] + 0.01)) { if (roads.moved(x, z)) moved.push([x, z]); else { idx.set([k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2], q); q += 6; } }
  }
  if (q === idx.length) return { pos, nor, uv, idx, sphere: sphereOf(pos) };
  // Some of it is drawn finer, with cuttings in it.
  const more = { pos: [...pos], nor: [...nor], uv: [...uv], idx: [...idx.subarray(0, q)] }, slope = (x: number, z: number) => surface(x, z, high(x, z));
  for (const [x, z] of moved) square(more, x, z, roads, cx, cz, x0, z0, span); // cut along the roads (ROAD2)
  // Where two places overlap the land is the first one's (land.ts), with its cuttings. Along the first one's edges, where it goes over into the
  // map's, the other's comes down just under it, and further in it is left out.
  const within = (s: (typeof SITES)[number], x: number, z: number): number => { const f = placeAt(x, z); if (!f || f === s) return 0; const b = f.box; return Math.min(1, Math.min(x - b[0], b[2] - x, z - b[1], b[3] - z) / 10); };
  const under = (s: (typeof SITES)[number]) => (x: number, z: number, y: number): number => {
    const w = within(s, x, z); return w <= 0 ? y : y - Math.max(0, y - surface(x, z, own(x, z)) + 0.02) * w;
  };
  for (const s of SITES) s.fine(x0, z0, span, own, (p, floor) => {
    if (!floor && p.every(([x, z]) => within(s, x, z) >= 1)) return;
    if (!floor && piece(more, p, s.box, roads, cx, cz, x0, z0, span)) return; // a road comes near (ROAD2)
    const first = more.pos.length / 3;
    for (const [x, z, y] of p) {
      const nx = floor ? 0 : slope(x - 2, z) - slope(x + 2, z), nz = floor ? 0 : slope(x, z - 2) - slope(x, z + 2), l = Math.hypot(nx, 4, nz) / 127;
      more.pos.push(x - cx, y, z - cz); more.nor.push(nx / l, 4 / l, nz / l, 0); more.uv.push((x - x0) / span, (z - z0) / span);
    }
    for (let i = 2; i < p.length; i++) more.idx.push(first, first + i - 1, first + i);
  }, under(s));
  const all = new Float32Array(more.pos);
  return { pos: all, nor: new Int8Array(more.nor), uv: new Float32Array(more.uv), idx: all.length < 3 * 65536 ? new Uint16Array(more.idx) : new Uint32Array(more.idx), sphere: sphereOf(all) };
}
