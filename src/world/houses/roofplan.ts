import type { ChunkData } from '../../map';
import { within } from './skeleton';
import { boxOf, linesOf, reach, type Box, type Ring } from './shell';
import type { Neighbours } from './neighbours';
import type { Cover } from './roofing';

type House = ChunkData['buildings'][number];
/** What the map may know of a roof, the tens of `y` in src/map.ts, and what the house is for, the ones. */
export const FORM = { flat: 1, gable: 2, hip: 3, half: 4, mansard: 5, lean: 6, point: 7 } as const;
export const USE = { house: 1, row: 2, flats: 3, shed: 4, office: 5, hall: 6, public: 7, church: 8, glass: 9 } as const;
export type Form = keyof typeof FORM;

/** A corner cut off at most so much, so that a roof does not follow every small step of a wall. */
const PLAIN = 0.15;

export interface Plan {
  form: Form;
  /** Metres up for each metre in: at the foot, and above `knee` if the roof bends there. */ pitch: number; upper: number; knee?: number;
  /** How far in it goes on rising; the rest is flat. */ cap: number;
  /** Which walls have a slope over them, and which stand against a neighbour. */ slopes: boolean[]; party: boolean[];
  /** The rectangle to follow instead of the walls. */ box?: Box; /** Slopes at its ends too, from so far up. */ ends?: number;
  eave: number; verge: number; /** How far the walls end under the height the map gives. */ lower: number;
  cover: Cover; css: string; flat: Cover; flatCss: string; trim: string;
  /** What stands on it. */ old: boolean; kind: 'house' | 'shed' | 'flats' | 'block' | 'church';
}

/** Where the town was built before 1914, mostly of brick in closed blocks: within Ring 2, about. */
const OLD: Ring = [[-900, -1330], [-300, -1450], [350, -1700], [900, -1450], [1500, -1950], [2250, -1950], [2800, -950], [2750, 250], [3250, 850], [2350, 1750], [1700, 1050], [1350, 950], [900, 1200], [420, 950], [-300, 900], [-900, 950], [-1550, 650], [-1800, -100], [-1300, -950]];
export const oldTown = (x: number, z: number): boolean => within(x, z, OLD);

const TILES = ['#80503f', '#75493b', '#8c5b49', '#684639', '#3b3b3d', '#4b4c50', '#424345', '#38393b', '#5d4a43'], DARK = ['#46484b', '#3d3f42', '#505256', '#54504b'], SHEET = ['#3f4244', '#54575a', '#5f7d70', '#4a4d4b', '#64483f', '#767b7e'], FELT = ['#6b6862', '#5c5a57', '#77736a', '#55565a', '#807b70'];
/** A number from 0 to 1 for each question about a house, always the same. */
export const luck = (n: number, k: number): number => { let h = Math.imul(n + 1, 0x9e3779b1) ^ Math.imul(k + 7, 0x85ebca6b); h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
const pick = <T>(list: readonly T[], r: number): T => list[Math.min(list.length - 1, Math.floor(r * list.length))];

/** The outline without corners that hardly are any. It stays within `tolerance` of the walls. */
export function plain(ring: Ring, tolerance = PLAIN): Ring {
  const p = ring.filter((a, i) => { const b = ring[(i + 1) % ring.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.05; }); if (p.length < 4) return p;
  const off = (q: Ring[number], a: Ring[number], b: Ring[number]): number => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return l < 1e-6 ? Math.hypot(q[0] - a[0], q[1] - a[1]) : Math.abs((q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0])) / l; };
  const run = (r: Ring): Ring => { let k = 0, most = tolerance; for (let i = 1; i < r.length - 1; i++) { const d = off(r[i], r[0], r[r.length - 1]); if (d > most) { most = d; k = i; } } return k ? [...run(r.slice(0, k + 1)).slice(0, -1), ...run(r.slice(k))] : [r[0], r[r.length - 1]]; };
  let far = 0, most = 0; p.forEach((a, i) => { const d = Math.hypot(a[0] - p[0][0], a[1] - p[0][1]); if (d > most) { most = d; far = i; } });
  const out = [...run(p.slice(0, far + 1)).slice(0, -1), ...run([...p.slice(far), p[0]]).slice(0, -1)];
  if (out.length > 3 && off(out[0], out[out.length - 1], out[1]) < tolerance / 2) out.shift();
  return out.length > 2 ? out : p;
}

/** Decides what roof a house has: what the map knows first, then its size, height, use, neighbours and part of town. The same house always gets the same. */
export function planOf(b: House, rings: readonly Ring[], next: Neighbours): Plan {
  const [ring] = rings, holes = rings.length > 1, n = Math.abs(Math.round(b.p[0] * 13 + b.p[1] * 7)) + ring.length * 101, r = (k: number): number => luck(n, k), size = Math.abs(ring.reduce((a, p, i) => { const q = ring[(i + 1) % ring.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
  const use = (b.y ?? 0) % 10, told = Math.floor((b.y ?? 0) / 10), box = boxOf(ring), old = oldTown(b.p[0], b.p[1]), h = b.h, modern = b.f === 2 || b.f === 6;
  const party = rings.flatMap((q) => q.map((p, i) => { const e = q[(i + 1) % q.length], l = Math.hypot(e[0] - p[0], e[1] - p[1]); return l > 0.3 && next.shared(b, p[0], p[1], e[0], e[1], (e[1] - p[1]) / l, (p[0] - e[0]) / l, h * 0.55) >= 0.5; }));
  if (party.every(Boolean)) party.fill(false);

  const shed = use === USE.shed || (!use && b.k === 2) || (size < 60 && h < 4.2), church = use === USE.church || b.f === 8;
  const row = use === USE.row || (!shed && b.k === 0 && h < 10 && party.some(Boolean)), house = !shed && !church && !row && (use === USE.house || (b.k === 0 && size < 330 && h < 11 && use !== USE.flats));
  const kind: Plan['kind'] = church ? 'church' : shed ? 'shed' : house || row ? 'house' : b.k === 1 || use >= USE.office ? 'block' : 'flats';

  let form: Form = 'flat';
  if (told) form = (Object.keys(FORM) as Form[]).find((f) => FORM[f] === told) ?? 'flat';
  else if (b.r) form = b.rs ? 'gable' : 'hip';
  else if (b.rs) form = 'gable';
  else if (church) form = 'gable';
  else if (use === USE.glass) form = 'gable';
  else if (shed) form = r(1) < 0.5 ? 'gable' : r(1) < 0.7 ? 'lean' : 'flat';
  else if (row) form = r(1) < 0.86 ? 'gable' : 'flat';
  else if (house) form = r(1) < 0.62 ? 'gable' : r(1) < 0.77 ? 'hip' : r(1) < 0.87 ? 'half' : r(1) < 0.92 ? 'mansard' : 'flat';
  else if (modern || h > 27 || use === USE.hall) form = 'flat';
  else if (kind === 'flats') {
    if (old && h > 8 && size < 2600) form = r(1) < 0.4 ? 'mansard' : r(1) < 0.88 ? 'hip' : 'flat';
    else if (b.f === 4 || b.f === 5) form = 'hip';
    else if (h < 20 && box.b < 8.5 && box.fill > 0.6) form = r(1) < 0.62 ? 'gable' : r(1) < 0.72 ? 'hip' : 'flat'; // the long low blocks of the 1930s to the 1950s
  } else if (old && h > 9 && h < 26 && size < 1700) form = b.f === 4 ? (r(1) < 0.5 ? 'mansard' : 'hip') : r(1) < 0.18 ? 'hip' : 'flat'; // those drawn with bands of windows are mostly younger than their street
  else if (use === USE.public && h < 16 && box.b < 10) form = r(1) < 0.55 ? 'hip' : 'flat';
  if (form === 'point') form = 'hip';
  if (form === 'lean' && (size > 260 || holes || box.fill < 0.8 || party.some(Boolean))) form = size > 260 ? 'flat' : 'gable';

  const closed = old && (kind === 'flats' || kind === 'block'), steep = kind === 'church' ? 1.25 : kind === 'shed' ? 0.42 + r(2) * 0.2 : kind === 'house' ? 0.62 + r(2) * 0.26 : closed ? 0.6 + r(2) * 0.18 : 0.42 + r(2) * 0.2;
  const plan: Plan = {
    form, pitch: steep, upper: steep, cap: Infinity, slopes: gables(rings, party), party, eave: 0.4, verge: 0.25, lower: 0, old: closed, kind,
    cover: 'tile', css: '', flat: 'gravel', flatCss: pick(FELT, r(4)), trim: '#d9d6cf',
  };
  // A rectangle to follow, if the house nearly fills one and its neighbours stand at its ends only.
  const ways = rings[0].map((p, i) => { const q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return Math.abs(((q[0] - p[0]) * box.ux + (q[1] - p[1]) * box.uz) / l); });
  const sides = ways.filter((w, i) => party[i] && w > 0.8).length, heads = ways.filter((w, i) => party[i] && w < 0.6).length, slant = ways.some((w, i) => party[i] && w >= 0.6 && w <= 0.8);
  if (!holes && box.fill > 0.72 && ring.length <= 24 && !slant && !(sides && heads)) {
    const turned = b.rs === 2 || (sides > 0 && form !== 'lean'); // the ridge runs from neighbour to neighbour
    plan.box = turned ? { ...box, ux: -box.uz, uz: box.ux, a: box.b, b: box.a } : { x: box.x, z: box.z, ux: box.ux, uz: box.uz, a: box.a, b: box.b };
    // Where a wall stands far back under the slope it would have to go up a long way: such a house has a roof of its own over each part.
    const lines = linesOf(plan.box), far = kind === 'house' ? 2.2 : 1.5;
    if (!b.rs && ring.some((p, i) => { const q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return l > 1 && Math.abs(((q[0] - p[0]) * plan.box!.ux + (q[1] - p[1]) * plan.box!.uz) / l) > 0.7 && Math.min(...lines.map((k) => reach(k, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2))) > far; })) plan.box = undefined;
  }
  const half = plan.box ? plan.box.b : Math.min(box.b, (2 * size) / Math.max(1, ring.reduce((s, p, i) => s + Math.hypot(ring[(i + 1) % ring.length][0] - p[0], ring[(i + 1) % ring.length][1] - p[1]), 0)));
  const joined = party.some(Boolean); if (form === 'hip' && plan.box && !joined) plan.ends = 0;
  if (form === 'half') { if (plan.box && !joined) plan.ends = half * 0.45; else form = plan.form = 'gable'; }
  if (form === 'lean') { plan.pitch = plan.upper = Math.min(0.22, 1.3 / (2 * half)); plan.eave = 0.25; plan.verge = 0.15; }
  if (form === 'mansard') {
    const small = kind === 'house'; plan.knee = small ? Math.min(1.5, half * 0.36) : Math.min(1.35, half * 0.4); plan.pitch = small ? 1.6 : 1.95; plan.upper = small ? 0.5 : 0.36;
    if (!joined && plan.box && !small) plan.ends = 0;
  }
  if (!plan.box && kind !== 'shed') steps(rings, plan.slopes);
  // How high it may rise, which the depth of the house decides.
  if (b.r) {
    if (b.rs) plan.pitch = plan.upper = b.r / Math.max(0.5, half); else { plan.cap = Math.min(b.r * 1.5, half); plan.pitch = plan.upper = b.r / plan.cap; }
    if (form === 'mansard' && plan.knee) { const low = plan.knee * 1.9, rest = Math.max(0.5, Math.min(half - plan.knee, kind === 'house' ? 5 : 3.4)); if (b.r > low + 0.3) { plan.upper = Math.min(0.8, (b.r - low) / rest); plan.pitch = Math.min(3.4, (b.r - rest * plan.upper) / plan.knee); plan.cap = Infinity; } else { plan.pitch = b.r / plan.knee; plan.upper = 0.06; } }
  } else if (form !== 'mansard' && form !== 'lean') {
    const most = kind === 'church' ? 13 : kind === 'shed' ? 1.9 : kind === 'house' ? 4 : closed ? 4.4 : 3.4;
    if (closed || form === 'hip') plan.cap = Math.min(plan.cap, most / plan.pitch); else if (half * plan.pitch > most) plan.pitch = plan.upper = most / half;
  }
  if (form === 'mansard' && plan.knee) plan.cap = Math.min(plan.cap, plan.knee + (kind === 'house' ? 5 : 3.4));
  if (!Number.isFinite(plan.cap) && !plan.box) plan.cap = kind === 'church' ? 11 : 7;

  if (kind === 'shed') { plan.eave = 0.22; plan.verge = 0.14; } else if (closed) { plan.eave = plan.verge = 0.1; }
  if (form !== 'flat' && b.r === undefined && !b.t && h > 2.4) { const rise = Math.min(half, plan.cap) * plan.pitch; plan.lower = Math.max(0, Math.min(rise * 0.4, 1.2, h - (kind === 'shed' ? 2.1 : 2.6))); }

  if (form === 'flat') { plan.cover = 'gravel'; plan.css = plan.flatCss; if (!old && size > 500 && r(5) < 0.07) { plan.flat = plan.cover = 'green'; plan.flatCss = plan.css = '#77804f'; } }
  else if (kind === 'shed') { plan.cover = r(3) < 0.5 ? 'tile' : r(3) < 0.75 ? 'metal' : 'gravel'; plan.css = pick(plan.cover === 'tile' ? TILES : plan.cover === 'metal' ? DARK : FELT, r(4)); }
  else if (kind === 'church') { plan.cover = 'slate'; plan.css = pick(DARK, r(4)); }
  else if (closed) { plan.cover = r(3) < 0.42 ? 'slate' : r(3) < 0.72 ? 'metal' : 'tile'; if (kind === 'block' && b.f !== 4) plan.cover = 'metal'; plan.css = plan.cover === 'slate' ? pick(DARK, r(4)) : plan.cover === 'metal' && kind === 'block' ? pick(SHEET.slice(0, 2), r(4)) : plan.cover === 'metal' ? pick(SHEET, r(4)) : pick(TILES.slice(0, 4), r(4)); }
  else plan.css = pick(TILES, r(4));
  if (form === 'lean') { plan.cover = 'gravel'; plan.css = pick(FELT, r(4)); }
  if (use === USE.glass) { plan.cover = 'metal'; plan.css = '#b9c2bd'; }
  if (b.rc && form !== 'flat') { plan.css = b.rc; const c = parseInt(b.rc.slice(1), 16); if ((c >> 16) - (c & 255) > 26) plan.cover = 'tile'; } else if (b.rc) plan.flatCss = plan.css = b.rc;
  if (closed) { plan.flat = 'metal'; if (form !== 'flat') plan.flatCss = plan.cover === 'metal' ? plan.css : '#4a4c4e'; else plan.flat = 'gravel'; plan.trim = '#cfc8ba'; }
  else if (kind === 'house' || kind === 'shed') plan.trim = r(6) < 0.6 ? '#e8e5dd' : r(6) < 0.85 ? '#4a4340' : '#7a3a30';
  return plan;
}

/** Which walls a roof slopes up from in a row of houses: all but those against the neighbours, or that go on in line from one that is. */
function gables(rings: readonly Ring[], party: readonly boolean[]): boolean[] {
  const slopes = party.map((p) => !p); if (!party.some(Boolean)) return slopes;
  const way = rings.flatMap((r) => r.map((p, i) => { const q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l, l]; }));
  let from = 0; for (const { length: n } of rings) { for (let k = 0; k < 2 * n; k++) { const i = from + (k % n); for (const j of [from + ((k + 1) % n), from + ((k + n - 1) % n)]) if (!slopes[i] && slopes[j] && way[i][0] * way[j][0] + way[i][1] * way[j][1] > 0.97) slopes[j] = false; } from += n; }
  return slopes.some(Boolean) ? slopes : party.map((p) => !p);
}
/** Where a long wall steps a little back from the one before: the roof has a low wall there, up to its ridge, and not a narrow hip that would look like a hole. */
function steps(rings: readonly Ring[], slopes: boolean[]): void {
  let from = 0;
  for (const r of rings) {
    const n = r.length, way = r.map((p, i) => { const q = r[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l, l]; });
    for (let i = 0; i < n && n > 4; i++) {
      const a = (i + n - 1) % n, b = (i + 1) % n, [u, v, w] = [way[a], way[i], way[b]]; if (!slopes[from + a] || !slopes[from + i] || !slopes[from + b]) continue;
      if (v[2] < 2.4 && u[2] > 2.2 && w[2] > 2.2 && u[0] * w[0] + u[1] * w[1] > 0.97 && Math.abs(u[0] * v[1] - u[1] * v[0]) > 0.8) slopes[from + i] = false;
    }
    from += n;
  }
}

/** The walls of a gabled house without a rectangle to follow that end its wings: narrow, with the house going back from both their corners. */
export function wingEnds(ring: Ring, slopes: readonly boolean[]): Set<number> {
  const n = ring.length, way = ring.map((p, i) => { const q = ring[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l, l]; }), out = new Set<number>();
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n, b = (i + 1) % n, [ux, uz, l] = way[i], turn = (p: number[], q: number[]): number => p[0] * q[1] - p[1] * q[0];
    if (!slopes[i] || !slopes[a] || !slopes[b] || out.has(a) || out.has(b) || l < 3 || l > 13) continue;
    if (turn(way[a], [ux, uz]) < 0.85 || turn([ux, uz], way[b]) < 0.85 || l > Math.min(way[a][2], way[b][2]) * 1.05 + (way[a][2] + way[b][2]) * 0.1) continue;
    out.add(i);
  }
  return out;
}
