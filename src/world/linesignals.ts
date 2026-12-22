import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Link } from '../map';
import { flip, type Network } from '../sim/network';
import { onPlatform, placePointSignals, toTrack } from './pointsignals';
import { closed, crossed } from './crossings';
import { MetroSignals } from './metro/signals';

export type LineAspect = 'stop' | 'caution' | 'clear' | 'pass';
/** `rests` is true for a tram that is not about to go on, such as one at a stop with its doors open. */
type Place = { link: Link; s: number; rests?: boolean };
/** A stretch of track, as distances from node a. */
interface Span { link: Link; from: number; to: number; /** Before a level crossing: a tram that rests there does not close it. */ before?: boolean }
export interface LineSignal {
  name: string;
  /** The letter on the plate under the head: S main signal, V two-light block signal, P level crossing. */
  letter: 'S' | 'V' | 'P';
  lamps: LineAspect[];
  /** Where the post stands, and the way a tram that obeys it travels. */
  x: number; y: number; z: number; dx: number; dz: number;
  /** A tram here gives stop, caution and pass; `otherwise` shows when it is in none of them. */
  when: { aspect: LineAspect; spans: Span[]; sameWay: boolean }[];
  otherwise: LineAspect;
}

/**
 * Block signals for trams towards the city between Jomfrubråten and Oslo Hospital, in driving order. Names from
 * Sporveien's route descriptions; places from the signals OpenStreetMap has on that track, whose
 * distances agree with the names (GL199 to GL169 is 300 m). Local metres, on the track.
 */
const BLOCK = [
  { n: 'GL199', x: 2352.2, z: 3303.6 }, { n: 'GL169', x: 2176.4, z: 3057.0 }, { n: 'GL133', x: 1931.9, z: 2795.8 },
  { n: 'GL077', x: 1760.4, z: 2298.7 }, { n: '43', x: 1888.8, z: 2006.2 },
];
/** The track circuit after S 43 ends at Konows gate. */
const BLOCK_END = { x: 2211.1, z: 1802.9 };

/** V GL612 before Ljabru. Estimated: 1260 m after Y 486 at Bråten by their numbers. Its area ends past points 234. */
const V_SIGNAL = { n: 'GL612', x: 4032.5, z: 6872.2, area: 210 };

/**
 * Crossing signals for the normal direction at secured level crossings: numbers from Sporveien's plans, crossings from
 * OpenStreetMap. The distance from signal to crossing is an estimate: 12 m, or just past the stop when one is closer.
 * `over` is the way from the signal to the far side.
 */
const CROSSINGS = [
  { n: '309', x: -5439.8, z: -405.2, over: 17 }, { n: '306', x: -5422.3, z: -387.8, over: 17 }, // Sponhoggveien (Vestveien on the plan)
  { n: '275', x: -5167.3, z: -254.5, over: 30 }, { n: '272', x: -5130.7, z: -254.5, over: 30 }, // Lilleakerveien
  { n: '235', x: -4784.2, z: -302.5, over: 23 }, { n: '232', x: -4757.6, z: -289.4, over: 23 }, // Sollerudveien
  { n: '169', x: -4212.3, z: -288.0, over: 34 }, { n: '164', x: -4176.8, z: -312.9, over: 35 }, // Holgerslystveien
  { n: '159', x: -4109.1, z: -341.8, over: 17 }, { n: '158', x: -4086.5, z: -354.3, over: 17 }, // Bestum skolevei
  { n: '113', x: -3828.5, z: -662.7, over: 17 }, { n: '110', x: -3804.8, z: -672.1, over: 22 }, // Bekkefaret
  { n: '093', x: -3618.6, z: -650.7, over: 17 }, { n: '090', x: -3594.7, z: -656.1, over: 17 }, // Abbedisvingen
  { n: '087', x: -3555.7, z: -664.4, over: 17 }, { n: '084', x: -3534.6, z: -676.8, over: 17 }, // Adventveien
  { n: '067', x: -3382.9, z: -756.5, over: 24 }, { n: '064', x: -3365.1, z: -780.4, over: 27 }, // Harbitzalléen
  { n: '015', x: -2958.6, z: -714.5, over: 33 }, { n: '012', x: -2923.1, z: -705.4, over: 32 }, // Hoffsveien
  { n: '503', x: -2629.1, z: -567.2, over: 23 }, { n: '500', x: -2606.8, z: -550.5, over: 23 }, // Nedre Skøyen vei
  { n: '83', x: 1782.3, z: 2309.0, over: 10 }, { n: '84', x: 1771.9, z: 2308.2, over: 11 }, // Ekebergparken
  { n: '239', x: 2582.5, z: 3609.6, over: 13 }, { n: '240', x: 2563.5, z: 3604.4, over: 17 }, // Jomfrustien, at Sportsplassen
  { n: '393', x: 3309.5, z: 4856.8, over: 10 }, { n: '394', x: 3302.9, z: 4851.6, over: 8 }, // Sørlistien
  { n: '439', x: 3506.6, z: 5324.6, over: 23 }, { n: '440', x: 3495.3, z: 5308.8, over: 13 }, // Kastellveien
  { n: '469', x: 3577.2, z: 5585.9, over: 17 }, { n: '470', x: 3567.4, z: 5564.0, over: 17 }, // Kastellbakken
  { n: '483', x: 3609.4, z: 5720.0, over: 8 }, { n: '484', x: 3603.5, z: 5713.3, over: 11 }, // Seterliveien, at Bråten
  { n: '389', x: 3067.4, z: -2345.2, over: 17 }, { n: '388', x: 3081.2, z: -2325.2, over: 17 }, // Sinsenkrysset, north
  { n: '381', x: 3113.7, z: -2276.1, over: 10 }, { n: '382', x: 3121.2, z: -2272.1, over: 8 }, // Sinsenkrysset, south
];
/** A crossing closes for a tram this far before the signal. A guess: neither document says. */
const APPROACH = 250;

const SIDES = [2.3, 2.6, 3, 3.5, -2.3, -2.6, -3, -3.5], CLEAR = 1.9, LEAST = 1.7;
const RANGE = 500, FOOT = 2.25, STEP = 0.3, LAMP = 0.105;
const COLOR: Record<LineAspect, THREE.Color> = { stop: new THREE.Color('#ff2a1c'), caution: new THREE.Color('#ffc21f'), clear: new THREE.Color('#22e08a'), pass: new THREE.Color('#ffffff') };

/** The nearest place on a track with a normal direction, facing that way. */
function snap(network: Network, x: number, z: number): Place | undefined {
  let best: Place | undefined, d = 4;
  network.data.edges.forEach((e, edge) => {
    const last = e.p.length / 2 - 1;
    if (e.way) for (let i = 0; i < last; i++) {
      const ax = e.p[i * 2], az = e.p[i * 2 + 1], ux = e.p[i * 2 + 2] - ax, uz = e.p[i * 2 + 3] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))), m = Math.hypot(ax + t * ux - x, az + t * uz - z);
      if (m < d) { d = m; best = { link: { edge, dir: e.way }, s: ((i + t) / last) * e.length }; }
    }
  });
  return best;
}

/** The track `far` metres on from a place, never onto a track that runs the other way. `back` looks behind instead. */
function stretch(network: Network, { link, s }: Place, far: number, back = false): Span[] {
  const go = back ? flip(link) : link, { length } = network.edge(link), room = go.dir === 1 ? length - s : s, end = s + go.dir * Math.min(room, far);
  const out: Span[] = [{ link, from: Math.min(s, end), to: Math.max(s, end) }];
  if (far > room) for (const on of network.exits(go)) {
    const next = back ? flip(on) : on, e = network.edge(next);
    if (e.way !== -next.dir) out.push(...stretch(network, { link: next, s: on.dir === 1 ? 0 : e.length }, far - room, back));
  }
  return out;
}

/** Metres along the track between two places, if the second lies ahead. */
function ahead(network: Network, from: Place, to: Place, most = 2000): number | undefined {
  const { link, s } = from, d = (to.s - s) * link.dir;
  if (to.link.edge === link.edge && d >= 0) return d;
  const room = link.dir === 1 ? network.edge(link).length - s : s;
  if (room > most) return undefined;
  for (const on of network.exits(link)) {
    const e = network.edge(on);
    if (e.way === -on.dir) continue;
    const rest = ahead(network, { link: on, s: on.dir === 1 ? 0 : e.length }, to, most - room - 0.01);
    if (rest !== undefined) return room + rest;
  }
  return undefined;
}

/** All signals that fit the map; one with no track under it, or no room beside it, is left out. */
export function placeLineSignals(network: Network): LineSignal[] {
  const out: LineSignal[] = [], gap = toTrack(network), platform = onPlatform(network);
  const taken = [
    ...placePointSignals(network).map((s) => [s.x, s.z]),
    ...network.data.signals.map((s) => { const p = network.pose(s.edge, s.s, s.dir); return [p.x - p.dz * 2.15, p.z + p.dx * 2.15]; }),
  ];
  const add = (at: Place, sign: Pick<LineSignal, 'name' | 'letter' | 'lamps' | 'when' | 'otherwise'>) => {
    let p = network.pose(at.link.edge, at.s, at.link.dir), best = { free: 0, x: 0, z: 0 };
    const { length } = network.data.edges[at.link.edge], poses = [0, 1.5, 3, 4.5, 6].map((back) => at.s - back * at.link.dir).filter((s) => s >= 0 && s <= length).map((s) => network.pose(at.link.edge, s, at.link.dir)); // a little before, rather than in the street
    for (const anywhere of [false, true]) for (const q of poses) if (best.free < LEAST) for (const side of SIDES) {
      const x = q.x - q.dz * side, z = q.z + q.dx * side, free = gap(x, z, q.y);
      if (free <= best.free || crossed(x, z) || (!anywhere && platform(x, z, q.y)) || taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < 0.8)) continue;
      best = { free, x, z }; p = q;
      if (free >= CLEAR) break;
    }
    if (best.free < LEAST) return;
    taken.push([best.x, best.z]);
    out.push({ ...sign, x: best.x, y: p.y, z: best.z, dx: p.dx, dz: p.dz });
  };

  // Red until the tram passes the next signal, yellow until it passes the one after. S 43 can only show those two.
  const places = [...BLOCK, BLOCK_END].map((b) => snap(network, b.x, b.z));
  const blocks = BLOCK.map((_, i) => {
    const a = places[i], b = places[i + 1], far = a && b && ahead(network, a, b);
    return a && far !== undefined ? stretch(network, a, far) : [];
  });
  BLOCK.forEach(({ n }, i) => {
    const at = places[i], last = i === BLOCK.length - 1;
    if (!at || !blocks[i].length) return;
    const when: LineSignal['when'] = [{ aspect: 'stop', spans: blocks[i], sameWay: false }];
    if (!last) when.push({ aspect: 'caution', spans: blocks[i + 1], sameWay: false });
    add(at, { name: n, letter: 'S', lamps: last ? ['stop', 'caution'] : ['stop', 'caution', 'clear'], when, otherwise: last ? 'caution' : 'clear' });
  });
  const v = snap(network, V_SIGNAL.x, V_SIGNAL.z);
  if (v) add(v, { name: V_SIGNAL.n, letter: 'V', lamps: ['caution', 'clear'], when: [{ aspect: 'caution', spans: stretch(network, v, V_SIGNAL.area), sameWay: false }], otherwise: 'clear' });
  for (const c of CROSSINGS) {
    const at = snap(network, c.x, c.z);
    if (at) add(at, { name: c.n, letter: 'P', lamps: ['stop', 'pass'], when: [{ aspect: 'pass', spans: [...stretch(network, at, APPROACH, true).map((a) => ({ ...a, before: true })), ...stretch(network, at, c.over)], sameWay: true }], otherwise: 'stop' });
  }
  return out;
}

/** What a signal shows while one tram stands on these pieces of track. */
export function lineAspect(signal: LineSignal, tram: Place[]): LineAspect {
  const on = signal.when.find((w) => w.spans.some((p) => tram.some((t) =>
    t.link.edge === p.link.edge && !(p.before && t.rests) && (!w.sameWay || t.link.dir === p.link.dir) && t.s >= p.from - 0.01 && t.s <= p.to + 0.01)));
  return on?.aspect ?? signal.otherwise;
}

/**
 * Signals along the reserved track: main signals, the V signal before Ljabru and level crossing signals, drawn as in
 * Sporveien's signal rules. For looks only; nothing obeys them. The metro's signals come along (world/metro/signals.ts),
 * and those are obeyed: this tells them where the trains are.
 */
export class LineSignals {
  readonly group = new THREE.Group();
  readonly signals: LineSignal[];
  readonly metro: MetroSignals;
  /** The trams' own, hidden when none is near. */
  private readonly own = new THREE.Group();
  private readonly matrices: THREE.Matrix4[];
  private readonly posts: THREE.Mesh;
  /** Corners of each signal in the shared mesh, so that only those nearby are drawn. */
  private readonly corners: number[][] = [];
  private readonly round: THREE.InstancedMesh;
  private readonly bars: THREE.InstancedMesh;
  private near: number[] = [];
  private tick = 0;

  constructor(network: Network) {
    this.signals = placeLineSignals(network);
    const up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), n = Math.max(1, this.signals.length);
    this.matrices = this.signals.map((s) => new THREE.Matrix4().compose(new THREE.Vector3(s.x, s.y, s.z),
      new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(-s.dx, -s.dz)), one)); // local z faces the driver

    const { texture, uv } = atlas(this.signals);
    const all = this.signals.map((s, i) => post(s, i, uv).applyMatrix4(this.matrices[i]));
    let base = 0;
    for (const g of all) {
      const index = g.index!;
      this.corners.push(Array.from({ length: index.count }, (_, k) => index.getX(k) + base));
      base += g.attributes.position.count;
    }
    const merged = all.length ? mergeGeometries(all)! : new THREE.BufferGeometry();
    merged.index?.setUsage(THREE.DynamicDrawUsage);
    merged.setDrawRange(0, 0);
    this.posts = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ map: texture, vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }));
    this.posts.castShadow = true;
    this.round = new THREE.InstancedMesh(new THREE.CircleGeometry(LAMP, 20), new THREE.MeshBasicMaterial({ toneMapped: false }), n);
    this.bars = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.055, LAMP * 1.8), new THREE.MeshBasicMaterial({ color: COLOR.pass, toneMapped: false }), n);
    this.round.setColorAt(0, COLOR.stop);
    this.round.count = this.bars.count = 0;
    this.posts.frustumCulled = this.round.frustumCulled = this.bars.frustumCulled = false;
    this.own.add(this.posts, this.round, this.bars);
    this.metro = new MetroSignals(network);
    this.group.add(this.own, this.metro.group);
  }

  private others: Place[] = [];
  private everyone: Place[] = [];
  /** Call every frame. `tram` lists places along the tram, with `s` from node a, and `others` those along all other trams, which close level crossings too. */
  update(camera: THREE.Vector3, tram: Place[], others: () => Place[] = () => []): void {
    if (this.tick++ % 15 === 0) {
      const near = this.signals.flatMap((s, i) => (Math.hypot(s.x - camera.x, s.z - camera.z) < RANGE ? [i] : []));
      if (near.join() !== this.near.join()) this.show(near);
    }
    let rounds = 0, bars = 0;
    if (this.tick % 10 === 1) { this.everyone = others(); this.others = this.near.some((i) => this.signals[i].letter === 'P') ? this.everyone : []; }
    this.metro.update(camera, [...tram, ...this.everyone]);
    const all = [...tram, ...this.others];
    for (const i of this.near) {
      const s = this.signals[i], aspect = lineAspect(s, s.letter === 'P' ? all : tram), row = s.lamps.length - 1 - s.lamps.indexOf(aspect);
      if (s.letter === 'P') closed.set(s.name, aspect === 'pass');
      at.makeTranslation(0, FOOT + (row + 0.5) * STEP, 0.112).premultiply(this.matrices[i]);
      if (aspect === 'pass') this.bars.setMatrixAt(bars++, at);
      else { this.round.setMatrixAt(rounds, at); this.round.setColorAt(rounds++, COLOR[aspect]); }
    }
    this.round.count = rounds; this.bars.count = bars;
    this.round.instanceMatrix.needsUpdate = this.bars.instanceMatrix.needsUpdate = this.round.instanceColor!.needsUpdate = true;
  }

  private show(near: number[]): void {
    this.near = near;
    this.own.visible = near.length > 0;
    const { geometry } = this.posts, { index } = geometry;
    if (!index) return;
    let n = 0;
    for (const i of near) for (const c of this.corners[i]) index.setX(n++, c);
    index.needsUpdate = true;
    geometry.setDrawRange(0, n);
  }
}
const at = new THREE.Matrix4();

const COLS = 8, CELL = 64;
/** Letter and name of each signal, one cell each in two halves; the first cell is plain white for all painted parts. */
function atlas(signals: LineSignal[]): { texture: THREE.CanvasTexture; uv: (cell: number, half: number, u: number, v: number) => [number, number] } {
  const rows = Math.ceil((signals.length + 1) / COLS), canvas = document.createElement('canvas');
  canvas.width = COLS * CELL; canvas.height = rows * CELL * 2;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  signals.forEach((s, k) => {
    const x = ((k + 1) % COLS) * CELL, y = Math.floor((k + 1) / COLS) * CELL * 2;
    c.fillStyle = s.letter === 'S' ? '#f1f3f3' : '#f6bd27'; c.fillRect(x, y, CELL, CELL);
    c.fillStyle = '#f2a52a'; c.fillRect(x, y + CELL, CELL, CELL);
    c.fillStyle = '#0c0d0e';
    c.font = '800 50px system-ui, sans-serif'; c.fillText(s.letter, x + CELL / 2, y + CELL * 0.54);
    // Squeezed across, as the plate is twice as wide as it is high.
    c.save(); c.translate(x + CELL / 2, y + CELL * 1.54); c.scale(s.name.length > 3 ? 0.42 : 0.5, 1); c.font = '700 46px system-ui, sans-serif'; c.fillText(s.name, 0, 0); c.restore();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  return { texture, uv: (cell, half, u, v) => [((cell % COLS) + u) / COLS, 1 - (Math.floor(cell / COLS) * 2 + half + 1 - v) / (rows * 2)] };
}

/** Post, black head with dark lenses and hoods, and the two plates below it. Local z faces the driver. */
function post(s: LineSignal, i: number, uv: ReturnType<typeof atlas>['uv']): THREE.BufferGeometry {
  const n = s.lamps.length, top = n * STEP, r = 0.19, parts: THREE.BufferGeometry[] = [];
  const part = (g: THREE.BufferGeometry, color: string, plate?: number) => {
    const c = new THREE.Color(color), count = g.attributes.position.count, a = new Float32Array(count * 3), t = g.attributes.uv;
    for (let k = 0; k < count; k++) { c.toArray(a, k * 3); t.setXY(k, ...(plate === undefined ? uv(0, 0, 0.5, 0.5) : uv(i + 1, plate, t.getX(k), t.getY(k)))); }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (!g.index) g.setIndex(Array.from({ length: count }, (_, k) => k));
    parts.push(g);
  };
  part(new THREE.CylinderGeometry(0.05, 0.05, FOOT + top + 0.45, 10).translate(0, (FOOT + top - 0.45) / 2, -0.14), '#4c5a50');
  part(new THREE.BoxGeometry(0.4, 0.5, 0.4).translate(0, -0.2, -0.14), '#8d8d88');
  const head = new THREE.Shape();
  head.absarc(0, top - r + 0.04, r, 0, Math.PI, false); head.absarc(0, r - 0.04, r, Math.PI, Math.PI * 2, false); head.closePath();
  part(new THREE.ExtrudeGeometry(head, { depth: 0.18, bevelEnabled: false, curveSegments: 8 }).translate(0, FOOT, -0.08), '#111314');
  for (let k = 0; k < n; k++) {
    const y = FOOT + (k + 0.5) * STEP;
    part(new THREE.CircleGeometry(LAMP, 20).translate(0, y, 0.106), '#34383a');
    part(new THREE.CylinderGeometry(LAMP + 0.015, LAMP + 0.015, 0.15, 10, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, y, 0.175), '#0c0d0e');
  }
  for (const [half, y, w, h] of [[0, FOOT - 0.24, 0.26, 0.26], [1, FOOT - 0.46, 0.26, 0.13]]) {
    part(new THREE.BoxGeometry(w + 0.01, h + 0.01, 0.02).translate(0, y, -0.075), '#2c3032');
    part(new THREE.PlaneGeometry(w, h).translate(0, y, -0.062), '#ffffff', half);
  }
  return mergeGeometries(parts)!;
}
