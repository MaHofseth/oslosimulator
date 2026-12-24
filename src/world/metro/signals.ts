/**
 * The metro's main signals beside the track (src/sim/metroblocks.ts says where and what they show): a black head with a
 * red lamp over a green one on a grey post, low enough for the tunnels. Red while a train is in the block ahead.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Link } from '../../map';
import { metroBlocks, type MetroAspect, type MetroBlocks, type Place } from '../../sim/metroblocks';
import type { Network } from '../../sim/network';
import { onPlatform, placePointSignals, toTrack } from '../pointsignals';
import { closed } from '../crossings';
import { closeMetroCrossings } from './levelcrossings';

export interface MetroPost {
  /** Index into metroBlocks(network).signals. */
  index: number;
  /** Where the post stands, and the way a train that obeys it travels. */
  x: number; y: number; z: number; dx: number; dz: number;
}

/** Metres to the right of the track (left below nought), the nearest first; in tunnels and cuttings the wall is 2.5 m out. */
const OPEN = [2.25, 2.5, 2.8, 3.2, -2.25, -2.5, -2.8, -3.2], WALLED = [2.2, -2.2, 2.05, -2.05];
/** Metres back from the signal's place along the track, where the first will not do; a little on, at the start of a track. */
const SHIFTS = [0, 2, 4, 6, 9, 12, 15, 18, 22, -2, -4, -6];
/** Free from the middle of any track: wanted, and the least that will do. */
const CLEAR = 1.9, LEAST = 1.7;
/** Where tracks.ts may put a speed board: by where a limit changes or a track begins, so far along and so far out (its `spot` and `findSigns`). */
const BOARD_ALONG = [0, -3, 3, -6, 6, -10, 10], BOARD_OUT = [2.2, 2.8, 3.5, 4.5, 5.5, -2.2, -2.8];
const POLE_OUT = [2.7, 3.4, 4.4, 5.6, -2.7, -3.4, -4.4, -5.6];
/** Every place on the metro where a speed board or a pole of the trams' wire may stand, in cells of 2 m. */
export function boards(network: Network): (x: number, z: number, near?: number) => boolean {
  const cells = new Map<string, number[]>();
  network.data.edges.forEach((e, edge) => {
    if (!e.third && !e.metro) return;
    for (const at of [2, e.length - 2, ...e.limits.slice(1).map((l) => l.s)]) for (const dir of [1, -1] as const) for (const by of BOARD_ALONG) {
      const s = at + by * dir;
      if (s < 0 || s > e.length) continue;
      const p = network.pose(edge, s, dir);
      for (const side of BOARD_OUT) {
        const x = p.x - p.dz * side, z = p.z + p.dx * side, k = `${Math.floor(x / 2)},${Math.floor(z / 2)}`, l = cells.get(k);
        if (l) l.push(x, z); else cells.set(k, [x, z]);
      }
    }
    // The poles of the trams' wire, as tracks.ts spaces them.
    if (e.wire || !e.third) for (let s = Math.min(15, e.length / 2); e.length > 16 && s < e.length; s += 32) for (const side of POLE_OUT) {
      const p = network.pose(edge, s, 1), x = p.x - p.dz * side, z = p.z + p.dx * side, k = `${Math.floor(x / 2)},${Math.floor(z / 2)}`, l = cells.get(k);
      if (l) l.push(x, z); else cells.set(k, [x, z]);
    }
  });
  return (x, z, near = 1.6) => { // a board right beside the head is hard to read
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const l = cells.get(`${Math.floor(x / 2) + i},${Math.floor(z / 2) + j}`) ?? [];
      for (let k = 0; k < l.length; k += 2) if (Math.hypot(l[k] - x, l[k + 1] - z) < near) return true;
    }
    return false;
  };
}
const RANGE = 600, FOOT = 2.2, STEP = 0.3, LAMP = 0.1;
const COLOR: Record<MetroAspect, THREE.Color> = { stop: new THREE.Color('#ff2a1c'), clear: new THREE.Color('#2bf08c') };
/** Lamp rows from the bottom. */
const ROW: Record<MetroAspect, number> = { clear: 0, stop: 1 };

/** Whether a sample of an edge lies in a cutting between walls. */
const walled = (network: Network, edge: number, s: number): boolean => {
  const e = network.data.edges[edge], k = Math.round((s / e.length) * (e.y.length - 1));
  if (e.tunnel) return true;
  for (let i = 0; i + 1 < (e.cut?.length ?? 0); i += 2) if (k >= e.cut![i] - 2 && k <= e.cut![i + 1] + 2) return true;
  return false;
};

/** A place beside the track for every signal: clear of trains, platforms, other signals and the speed boards. One with no room is left out. */
export function placeMetroSignals(network: Network, blocks: MetroBlocks = metroBlocks(network)): MetroPost[] {
  const gap = toTrack(network), platform = onPlatform(network), out: MetroPost[] = [];
  const taken = [
    ...placePointSignals(network).map((s) => [s.x, s.z]),
    ...network.data.signals.map((s) => { const p = network.pose(s.edge, s.s, s.dir); return [p.x - p.dz * 2.15, p.z + p.dx * 2.15]; }),
  ];
  const board = boards(network);
  blocks.signals.forEach(({ link, s }, index) => {
    const e = network.edge(link);
    let best: { free: number; x: number; z: number; p: ReturnType<Network['pose']> } | undefined;
    // First clear of platforms and well clear of speed boards; failing that, of the boards only; then just out of their way; then wherever a train passes.
    search: for (const pass of [0, 1, 2, 3]) for (const back of pass && best ? [] : SHIFTS) {
      const at = s - back * link.dir;
      if (at < 0 || at > e.length) continue;
      const p = network.pose(link.edge, at, link.dir);
      for (const side of walled(network, link.edge, at) ? WALLED : OPEN) {
        const x = p.x - p.dz * side, z = p.z + p.dx * side, free = gap(x, z, p.y);
        if (free < LEAST || (best && free <= best.free) || (pass < 1 && platform(x, z, p.y)) || (pass < 3 && board(x, z, pass < 2 ? 1.6 : 0.75)) || taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < 0.8)) continue;
        best = { free, x, z, p };
        if (free >= CLEAR) break search;
      }
    }
    if (!best) return;
    taken.push([best.x, best.z]);
    out.push({ index, x: best.x, y: best.p.y, z: best.z, dx: best.p.dx, dz: best.p.dz });
  });
  return out;
}

const paint = (g: THREE.BufferGeometry, color: string): THREE.BufferGeometry => {
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.deleteAttribute('uv');
  return g.setAttribute('color', new THREE.BufferAttribute(a, 3));
};

/** Post, foot, black head with two dark lenses and their hoods. Local z faces the driver. */
export function metroPost(): THREE.BufferGeometry {
  const top = 2 * STEP, r = 0.17, parts: THREE.BufferGeometry[] = [
    paint(new THREE.CylinderGeometry(0.05, 0.05, FOOT + top + 0.45, 8, 1, true).translate(0, (FOOT + top - 0.45) / 2, -0.13), '#7b8083'),
    paint(new THREE.BoxGeometry(0.34, 0.45, 0.34).translate(0, -0.22, -0.13), '#8d8d88'),
  ];
  const head = new THREE.Shape();
  head.absarc(0, top - r + 0.03, r, 0, Math.PI, false); head.absarc(0, r - 0.03, r, Math.PI, Math.PI * 2, false); head.closePath();
  parts.push(paint(new THREE.ExtrudeGeometry(head, { depth: 0.16, bevelEnabled: false, curveSegments: 6 }).translate(0, FOOT, -0.07), '#111314'));
  for (let k = 0; k < 2; k++) {
    const y = FOOT + (k + 0.5) * STEP;
    parts.push(paint(new THREE.CircleGeometry(LAMP, 16).translate(0, y, 0.096), '#2e3133'));
    parts.push(paint(new THREE.CylinderGeometry(LAMP + 0.015, LAMP + 0.015, 0.13, 8, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, y, 0.155), '#0c0d0e'));
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
}

/** The signals near the camera, with the lamp that is lit. Call `update` every frame. */
export class MetroSignals {
  readonly group = new THREE.Group();
  readonly posts: MetroPost[];
  readonly blocks: MetroBlocks;
  private readonly matrices: THREE.Matrix4[];
  private readonly heads: THREE.InstancedMesh;
  private readonly lamps: THREE.InstancedMesh;
  private near: number[] = [];
  private tick = 0;

  constructor(private readonly network: Network) {
    this.blocks = metroBlocks(network);
    this.posts = placeMetroSignals(network, this.blocks);
    const up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), n = Math.max(1, this.posts.length);
    this.matrices = this.posts.map((s) => new THREE.Matrix4().compose(new THREE.Vector3(s.x, s.y, s.z), new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(-s.dx, -s.dz)), one));
    this.heads = new THREE.InstancedMesh(metroPost(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), n);
    this.heads.castShadow = true;
    this.lamps = new THREE.InstancedMesh(new THREE.CircleGeometry(LAMP * 1.05, 16), new THREE.MeshBasicMaterial({ toneMapped: false }), n);
    this.lamps.setColorAt(0, COLOR.clear);
    this.heads.count = this.lamps.count = 0;
    this.heads.frustumCulled = this.lamps.frustumCulled = false;
    this.group.add(this.heads, this.lamps);
  }

  /** `trains` lists places along every train, the player's among them, with `s` from node a. */
  update(camera: THREE.Vector3, trains: readonly { link: Link; s: number }[]): void {
    this.blocks.occupy(trains as Place[]);
    if (this.tick % 5 === 0) closeMetroCrossings(this.network, trains, closed); // the level crossings on Holmenkollbanen
    if (this.tick++ % 15 === 0) {
      this.near = this.posts.flatMap((s, i) => (Math.hypot(s.x - camera.x, s.z - camera.z) < RANGE ? [i] : []));
      this.near.forEach((i, k) => this.heads.setMatrixAt(k, this.matrices[i]));
      this.heads.count = this.near.length;
      this.heads.instanceMatrix.needsUpdate = true;
      this.group.visible = this.near.length > 0;
    }
    let n = 0;
    for (const i of this.near) {
      const aspect = this.blocks.aspect(this.posts[i].index);
      this.lamps.setMatrixAt(n, at.makeTranslation(0, FOOT + (ROW[aspect] + 0.5) * STEP, 0.1).premultiply(this.matrices[i]));
      this.lamps.setColorAt(n++, COLOR[aspect]);
    }
    this.lamps.count = n;
    this.lamps.instanceMatrix.needsUpdate = true;
    if (this.lamps.instanceColor) this.lamps.instanceColor.needsUpdate = true;
  }
}
const at = new THREE.Matrix4();
