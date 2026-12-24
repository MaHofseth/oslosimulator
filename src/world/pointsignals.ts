import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Link } from '../map';
import type { Network } from '../sim/network';
import { realPoints } from './pointnumbers';

/** How a set of points lies for a tram coming along one track. */
export interface PointsState { right: boolean; locked: boolean }
export interface PointSignal { approach: Link; x: number; y: number; z: number; dx: number; dz: number }

/** The board stands this far before the points, and the line on the road 20 to 30 m (Fagbladet, 12 May 2025). */
const BEFORE = 10, LINE = 25;
const SIDES = [2.3, 2.7, 3.2, 3.8, -2.3, -2.7, -3.2, -3.8], CLEAR = 1.9;
const RANGE = 420, HEIGHT = 2.75, PITCH = 0.17, LAMP = 0.058, BOARD = 0.6;
/** Lit lamps as [column, row] from the middle: signals 20, 21 and 22 in Sporveien's signal rules. */
const RIGHT = [[-1, -1], [0, 0], [1, 1]], LEFT = [[1, -1], [0, 0], [-1, 1]], LOCKED = [...RIGHT, [1, -1], [-1, 1]];

/** Track this far above or below a place is out of its way: the metro under the streets. */
const LEVEL = 3;
/** Measures from a place to the middle of the nearest track; Infinity when none is within 8 m. Given a height, only track near it counts. */
export function toTrack(network: Network): (x: number, z: number, y?: number) => number {
  const cells = new Map<string, number[]>();
  for (const { p, y } of network.data.edges) for (let k = 2; k < p.length; k += 2) {
    const c = `${Math.floor(p[k] / 8)},${Math.floor(p[k + 1] / 8)}`, l = cells.get(c), h = (y[k / 2 - 1] + y[k / 2]) / 2;
    if (l) l.push(p[k - 2], p[k - 1], p[k], p[k + 1], h); else cells.set(c, [p[k - 2], p[k - 1], p[k], p[k + 1], h]);
  }
  return (x, z, y) => {
    let best = Infinity;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const l = cells.get(`${Math.floor(x / 8) + i},${Math.floor(z / 8) + j}`) ?? [];
      for (let k = 0; k < l.length; k += 5) {
        if (y !== undefined && Math.abs(l[k + 4] - y) > LEVEL) continue;
        const ux = l[k + 2] - l[k], uz = l[k + 3] - l[k + 1], t = Math.max(0, Math.min(1, ((x - l[k]) * ux + (z - l[k + 1]) * uz) / (ux * ux + uz * uz || 1)));
        best = Math.min(best, Math.hypot(l[k] + ux * t - x, l[k + 1] + uz * t - z));
      }
    }
    return best;
  };
}

/** Says whether a place is on a platform, or right at its edge. A quick estimate of what src/world/stops/layout.ts works out. Given a height, only platforms near it count. */
export function onPlatform(network: Network): (x: number, z: number, y?: number) => boolean {
  const cells = new Map<string, number[]>();
  for (const { edge, dir, side, from, to } of network.data.stops) for (let s = Math.min(from, dir === 1 ? to - 36 : from) - 1, end = Math.max(to, dir === 1 ? to : from + 36) + 1; s <= end; s += 1.5) {
    if (s < 0 || s > network.edge({ edge }).length) continue;
    const p = network.pose(edge, s, dir);
    for (const r of [2, 3.2, 4.2]) {
      const x = p.x - p.dz * r * side, z = p.z + p.dx * r * side, k = `${Math.floor(x / 4)},${Math.floor(z / 4)}`, l = cells.get(k);
      if (l) l.push(x, z, p.y); else cells.set(k, [x, z, p.y]);
    }
  }
  return (x, z, y) => {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const l = cells.get(`${Math.floor(x / 4) + i},${Math.floor(z / 4) + j}`) ?? [];
      for (let k = 0; k < l.length; k += 3) if (Math.hypot(l[k] - x, l[k + 1] - z) < 1.3 && (y === undefined || Math.abs(l[k + 2] - y) <= LEVEL)) return true;
    }
    return false;
  };
}

/** One signal for every track that leads into points where a tram can go two ways. */
export function placePointSignals(network: Network): PointSignal[] {
  const platform = onPlatform(network), gap = toTrack(network), { edges, signals } = network.data;
  const taken = signals.map((s) => { const p = network.pose(s.edge, s.s, s.dir); return [p.x - p.dz * 2.15, p.z + p.dx * 2.15]; });
  const out: PointSignal[] = [];
  edges.forEach((e, edge) => {
    for (const dir of [1, -1] as const) {
      const approach = { edge, dir };
      if (network.exits(approach).length < 2) continue;
      if (network.led(approach, false) !== undefined || network.berths(approach)) continue; // the metro's signals set those, and no driver
      // Try a little further back when there is no room between the tracks beside the points.
      const spots = [BEFORE, 12, 14, 17, 20, 8, 6].filter((d) => d < e.length - 0.5);
      if (!spots.length) spots.push(e.length / 2);
      let best: { free: number; x: number; z: number; p: ReturnType<Network['pose']> } | undefined;
      // First without platforms; only where nothing else is free may one stand on them.
      search: for (const anywhere of [false, true]) for (const d of anywhere && best && best.free > 1.6 ? [] : spots) {
        const p = network.pose(edge, dir === 1 ? e.length - d : d, dir);
        for (const side of SIDES) {
          const x = p.x - p.dz * side, z = p.z + p.dx * side, free = gap(x, z, p.y);
          if (taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < 1) || (!anywhere && platform(x, z, p.y))) continue;
          if (!best || free > best.free) best = { free, x, z, p };
          if (free >= CLEAR) { best = { free, x, z, p }; break search; }
        }
      }
      const { x, z, p } = best!;
      taken.push([x, z]);
      out.push({ approach, x, y: p.y, z, dx: p.dx, dz: p.dz });
    }
  });
  return out;
}

const paint = (g: THREE.BufferGeometry, color: string): THREE.BufferGeometry => {
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  return g.setAttribute('color', new THREE.BufferAttribute(a, 3));
};

/** The boards that tell the driver which way points lie: three lamps slant that way, five mean locked. */
export class PointSignals {
  readonly group = new THREE.Group();
  readonly signals: PointSignal[];
  private readonly matrices: THREE.Matrix4[];
  private readonly boards: THREE.InstancedMesh;
  private readonly lamps: THREE.InstancedMesh;
  private near: number[] = [];
  private tick = 0;

  constructor(network: Network) {
    this.signals = placePointSignals(network);
    const up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    this.matrices = this.signals.map((s) => new THREE.Matrix4().compose(new THREE.Vector3(s.x, s.y, s.z),
      new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(-s.dx, -s.dz)), one)); // local z faces the driver

    const parts = [
      paint(new THREE.CylinderGeometry(0.045, 0.045, HEIGHT + 0.5, 8).translate(0, (HEIGHT - 0.5) / 2, -0.1), '#5b6468'),
      paint(new THREE.BoxGeometry(BOARD, BOARD, 0.12).translate(0, HEIGHT, 0), '#0b0c0d'),
      paint(new THREE.BoxGeometry(BOARD - 0.06, BOARD - 0.06, 0.02).translate(0, HEIGHT, 0.06), '#26292b'),
    ];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) parts.push(paint(new THREE.CircleGeometry(LAMP, 12).translate(i * PITCH, HEIGHT + j * PITCH, 0.072), '#6f7376'));
    this.boards = new THREE.InstancedMesh(mergeGeometries(parts)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), this.signals.length);
    this.boards.castShadow = true;
    this.lamps = new THREE.InstancedMesh(new THREE.CircleGeometry(LAMP * 1.12, 14), new THREE.MeshBasicMaterial({ color: '#ffb52e' }), this.signals.length * 5);
    this.boards.count = this.lamps.count = 0;
    this.boards.frustumCulled = this.lamps.frustumCulled = false;
    this.group.add(this.boards, this.lamps);
    this.group.add(this.plates(network), marks(network, this.signals));
  }

  /** Sign 72 under each board: V for points (veksel) moved from the cab, and their number where we know it. */
  private plates(network: Network): THREE.Mesh {
    const cols = 16, rows = Math.ceil(this.signals.length / cols), w = 64, h = 64, canvas = document.createElement('canvas');
    canvas.width = cols * w; canvas.height = Math.max(1, rows) * h;
    const c = canvas.getContext('2d')!;
    c.fillStyle = '#1560a8'; c.fillRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = '#f2f5f6'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const plates = this.signals.map((s, i) => {
      const u = i % cols, v = Math.floor(i / cols), g = new THREE.PlaneGeometry(0.4, 0.4).translate(0, HEIGHT - BOARD / 2 - 0.24, 0.02).applyMatrix4(this.matrices[i]), uv = g.attributes.uv;
      const end = network.exit(s.approach), n = realPoints(end.x, end.z)?.n;
      c.font = `700 ${n ? 30 : 46}px system-ui, sans-serif`;
      c.fillText('V', (u + 0.5) * w, (v + (n ? 0.76 : 0.54)) * h);
      if (n) c.fillText(n, (u + 0.5) * w, (v + 0.3) * h, w - 8);
      for (let k = 0; k < 4; k++) uv.setXY(k, (u + uv.getX(k)) / cols, 1 - (v + 1 - uv.getY(k)) / rows);
      return g;
    });
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const mesh = new THREE.Mesh(plates.length ? mergeGeometries(plates)! : undefined, new THREE.MeshStandardMaterial({ map, roughness: 0.6 }));
    mesh.frustumCulled = false;
    return mesh;
  }

  /** Call every frame. `state` says how the points at the end of a track lie. */
  update(camera: THREE.Vector3, state: (approach: Link) => PointsState): void {
    if (this.tick++ % 15 === 0) {
      this.near = this.signals.flatMap((s, i) => (Math.hypot(s.x - camera.x, s.z - camera.z) < RANGE ? [i] : []));
      this.near.forEach((i, k) => this.boards.setMatrixAt(k, this.matrices[i]));
      this.boards.count = this.near.length;
      this.boards.instanceMatrix.needsUpdate = true;
    }
    let n = 0;
    for (const i of this.near) {
      const { right, locked } = state(this.signals[i].approach);
      for (const [col, row] of locked ? LOCKED : right ? RIGHT : LEFT) this.lamps.setMatrixAt(n++, at.makeTranslation(col * PITCH, HEIGHT + row * PITCH, 0.08).premultiply(this.matrices[i]));
    }
    this.lamps.count = n;
    this.lamps.instanceMatrix.needsUpdate = true;
  }
}
const at = new THREE.Matrix4();

/**
 * Between the rails: sign 73, a red and white line where the driver presses the button that moves the points (and where
 * they lock at street speed), and sign 74, a red plate with a white V at points that have a motor.
 */
function marks(network: Network, signals: PointSignal[]): THREE.Mesh {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], red = new THREE.Color('#c8202a'), white = new THREE.Color('#eceff0');
  for (const { approach } of signals) {
    const { edge, dir } = approach, { length, depot } = network.edge(approach);
    /** A flat shape on the track `back` metres before the points; corners as [right, forward]. */
    const shape = (back: number, corners: [number, number][], color: THREE.Color, up: number) => {
      const p = network.pose(edge, dir === 1 ? length - back : back, dir), n = pos.length / 3;
      for (const [r, f] of corners) { pos.push(p.x - p.dz * r + p.dx * f, p.y + up, p.z + p.dx * r + p.dz * f); color.toArray(col, col.length); }
      for (let i = 2; i < corners.length; i++) idx.push(n, n + i - 1, n + i);
    };
    const box = (l: number, r: number, a: number, b: number): [number, number][] => [[l, a], [r, a], [r, b], [l, b]];
    if (length > LINE && !depot) for (let i = 0; i < 6; i++) shape(LINE, box(-0.63 + i * 0.21, -0.42 + i * 0.21, -0.12, 0.12), i % 2 ? white : red, 0.03);
    const back = Math.min(1.2, length / 2);
    shape(back, box(-0.35, 0.35, -0.35, 0.35), red, 0.03);
    shape(back, [[-0.24, 0.1], [-0.15, 0.1], [0.04, -0.24], [-0.04, -0.24]], white, 0.036);
    shape(back, [[0.15, 0.1], [0.24, 0.1], [0.04, -0.24], [-0.04, -0.24]], white, 0.036);
    shape(back, box(-0.24, 0.24, 0.16, 0.23), white, 0.036);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(idx);
  // Pulled towards the camera, so it does not flicker against the road it lies on.
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  m.receiveShadow = true;
  m.frustumCulled = false;
  return m;
}
