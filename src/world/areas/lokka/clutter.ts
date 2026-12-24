import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Face } from '../../landmarks/builder';
import { Works, type Material } from '../karljohan/kit';
import { bench, sets } from '../karljohansgate/street';
import { rowsOf } from './dress';
import type { Height } from './houses';
import { bicycle, dressTables, type Table } from './street';
import { CAFES_OF, STROLLS_OF, THINGS_OF } from './things';

/** What stands about away from the tram streets. `cafe` is a table with its two chairs, put out on dry days. */
const KINDS = ['bike', 'bench', 'table', 'bins', 'bin', 'sand', 'rack', 'cafe'] as const;
type Kind = (typeof KINDS)[number];
/** Which kind, where, the way it faces (0 east, a quarter turn south) and its colour if it varies. */
export interface Thing { kind: Kind; x: number; z: number; look: number; css?: string }

const WOOD = '#8a6644', IRON = '#3b4043', FRAMES = ['#4a6f86', '#a8483f', '#5a5f63', '#c9b25a', '#5d8a6c', '#d8d5cc', '#7d6a94'];
/** Kinds that are drawn one mesh in many places, as they are many or not always there: from how near, in metres, and how many there is room for. */
const MANY = { bike: [75, 90], cafe: [90, 40] } as const;
/** All others are drawn together, square by square of so many metres, from so near. */
const CELL = 200, NEAR = 90;
/** What one can bump into: half its width, half its depth, and its height. */
const BODY: Partial<Record<Kind, readonly [number, number, number]>> = { bench: [1.1, 0.3, 0.9], table: [0.9, 0.75, 0.75], bins: [1.05, 0.4, 1.1], bin: [0.25, 0.25, 1], bike: [0.25, 0.85, 1], cafe: [0.35, 0.35, 0.75] };

/** Everything there is, spread out: bikes one by one, and the tables of each café along its front. */
export function things(): Thing[] {
  const out: Thing[] = [];
  for (const [kind, x, z, look, n = 1] of rowsOf<[Kind, number, number, number, number?]>(THINGS_OF)) {
    if (kind === 'bike') { out.push({ kind, x, z, look: look + Math.PI / 2, css: FRAMES[Math.floor(Math.abs(x * 7 + z * 3)) % 7] }); continue; }
    if (kind !== 'rack') { out.push({ kind, x, z, look }); continue; }
    for (let i = 0; i < n; i++) { // side by side, and a gap here and there
      const k = (i - (n - 1) / 2) * 0.72, u = x - Math.sin(look) * k, v = z + Math.cos(look) * k, q = Math.floor(Math.abs(u * 13 + v * 7)); out.push({ kind, x: u, z: v, look });
      if (q % 5 < 3) out.push({ kind: 'bike', x: u - Math.sin(look) * 0.12, z: v + Math.cos(look) * 0.12, look: look + (q % 3) * 0.05, css: FRAMES[q % 7] });
    }
  }
  for (const [x, z, wide, look] of rowsOf<[number, number, number, number]>(CAFES_OF)) { const n = Math.max(1, Math.min(3, Math.floor(wide / 2.4))); for (let i = 0; i < n; i++) { const k = (i - (n - 1) / 2) * 2.3; out.push({ kind: 'cafe', x: x + Math.cos(look) * 0.85 - Math.sin(look) * k, z: z + Math.sin(look) * 0.85 + Math.cos(look) * k, look }); } }
  return out;
}
/** Rounds on the pavements of the streets beside Thorvald Meyers gate. */
export const strolls = (): [number, number][][] => rowsOf<number[]>(STROLLS_OF).map((l) => l.flatMap((x, i): [number, number][] => (i % 2 ? [] : [[x, l[i + 1]]])));
/** The tables among them, for people to sit at. */
export const tablesOf = (list: readonly Thing[]): Table[] => list.filter((t) => t.kind === 'cafe').map((t) => ({ x: t.x, z: t.z, dx: -Math.sin(t.look), dz: Math.cos(t.look) }));

/** One of each kind at the origin, facing east. */
function model(kind: Kind): Works {
  const b = new Works('plaster', true), f: Face = { u: 0, v: 1, du: 0, dv: -1, len: 2 }; // along f from north to south, its outside to the west
  if (kind === 'bike') bicycle(b, 0, 0, 0, 0, '#ffffff');
  else if (kind === 'bench') bench(b, 0, 0, 0, -Math.PI / 2, true);
  else if (kind === 'cafe') { const o = sets(); dressTables(o, [{ x: 0, z: 0, dx: 0, dz: 1 }], () => 0); return o.summer; }
  else if (kind === 'table') { // of planks, with its benches
    b.bar(f, 0.1, 1.9, 0.7, 0.76, -0.38, 0.38, WOOD); for (const s of [-1, 1]) b.bar(f, 0.1, 1.9, 0.42, 0.47, s * 0.72 - 0.14, s * 0.72 + 0.14, WOOD);
    for (const x of [0.4, 1.5]) { b.bar(f, x, x + 0.1, 0.36, 0.42, -0.8, 0.8, WOOD, 0.8); for (const s of [-1, 1]) b.bar(f, x, x + 0.1, -0.1, 0.7, s * 0.42 - 0.05, s * 0.42 + 0.05, WOOD, 0.8); }
  } else if (kind === 'bins') for (const [i, css] of ['#3d5a45', '#44607a', '#4a4d4f'].entries()) { const x = i * 0.68; b.bar(f, x, x + 0.58, 0.06, 0.96, -0.34, 0.34, css); b.bar(f, x - 0.02, x + 0.6, 0.96, 1.06, -0.4, 0.38, ['#2e4635', '#c08a3a', '#3a3d3f'][i]); }
  else if (kind === 'bin') { b.lathe('stone', [0, 0], [[0.04, -0.2], [0.04, 1.05]], IRON, 4); b.lathe('stone', [0, 0], [[0.2, 0.4], [0.24, 0.95], [0.2, 0.97], [0.02, 0.9]], '#3f5a48', 7); }
  else if (kind === 'sand') { const g: Face = { ...f, v: 1.5, len: 3 }; for (const s of [-1.5, 1.3]) b.bar(g, 0, 3, -0.2, 0.26, s, s + 0.2, WOOD); for (const x of [0, 2.8]) b.bar(g, x, x + 0.2, -0.2, 0.26, -1.3, 1.3, WOOD); b.bar(g, 0.2, 2.8, -0.2, 0.12, -1.3, 1.3, '#cdb98c'); b.bar(g, 0.8, 1.1, 0.12, 0.3, 0.2, 0.5, '#b5402f'); b.bar(g, 1.9, 2.1, 0.12, 0.26, -0.7, -0.5, '#3f6fa0'); }
  else { b.tube([{ p: [-0.35, -0.1, 0], r: 0.022 }, { p: [-0.35, 0.72, 0], r: 0.022 }, { p: [0.35, 0.72, 0], r: 0.022 }, { p: [0.35, -0.1, 0], r: 0.022 }], '#8d9395', 4); }
  return b;
}

interface Row { kind: Kind; meshes: THREE.InstancedMesh[]; list: Thing[]; far: number; room: number }
interface Cell { x: number; z: number; list: Thing[]; mesh?: THREE.Mesh }
/** The camera higher over the ground than this sees none of it, metres. */
const HIGH = 100;
const M = new THREE.Matrix4(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
const place = (t: Thing, h: number): THREE.Matrix4 => M.compose(V.set(t.x, h, t.z), Q.setFromAxisAngle(UP, -t.look), ONE);
/** What is stone, wood or iron in one geometry, as it has the same material. */
const solid = (b: Works): THREE.BufferGeometry => mergeGeometries((['stone', 'top'] as const).filter((l) => b.has(l)).map((l) => b.geometry(l)));

/**
 * Bikes, benches, bins and tables in the streets, parks and yards round Thorvald Meyers gate. Only what is close by is drawn, in a few draw
 * calls: the places are gone through again when the camera has moved a little.
 */
export class Clutter {
  readonly group = new THREE.Group();
  private readonly rows: Row[] = [];
  private readonly cells: Cell[] = [];
  private readonly shapes = new Map<Kind, THREE.BufferGeometry>();
  private readonly last = new THREE.Vector3(Infinity, 0, 0);
  private readonly heights = new Map<Thing, number>();
  private mat?: THREE.Material;
  private dry = true;
  /** `y` says how high the ground is, and nothing where it is not known yet. */
  constructor(readonly list: readonly Thing[], private readonly y: (x: number, z: number) => number | undefined) {
    const at = new Map<string, Cell>();
    for (const t of list) if (!(t.kind in MANY)) { const i = Math.floor(t.x / CELL), j = Math.floor(t.z / CELL), k = `${i}_${j}`; let c = at.get(k); if (!c) { at.set(k, c = { x: (i + 0.5) * CELL, z: (j + 0.5) * CELL, list: [] }); this.cells.push(c); } c.list.push(t); }
  }

  /** Makes one of each kind, bit by bit. */
  *make(mat: Record<Material, THREE.Material>): Generator<void> {
    this.mat = mat.stone;
    for (const kind of KINDS) {
      const b = model(kind);
      if (kind === 'bike' || kind === 'cafe') {
        const [far, room] = MANY[kind], meshes = [new THREE.InstancedMesh(solid(b), mat.stone, room), ...(b.has('decal') ? [new THREE.InstancedMesh(b.geometry('decal'), mat.decal, room)] : [])];
        for (const [i, m] of meshes.entries()) { m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = !i; m.receiveShadow = true; this.group.add(m); }
        if (kind === 'bike') meshes[0].setColorAt(0, C.set('#ffffff'));
        this.rows.push({ kind, meshes, far, room, list: this.list.filter((t) => t.kind === kind) });
      } else this.shapes.set(kind, solid(b));
      yield;
    }
  }

  /** Something to bump into for all that stands in one square of the map. */
  static walls(list: readonly Thing[], y: Height): THREE.BufferGeometry {
    const b = new Works();
    for (const t of list) {
      const s = BODY[t.kind]; if (!s) continue;
      const c = Math.cos(t.look), n = Math.sin(t.look), [w, d, h] = s, g = y(t.x, t.z), at = (a: number, k: number): [number, number] => [t.x + c * a - n * k, -(t.z + n * a + c * k)];
      b.prism([at(-d, w), at(d, w), at(d, -w), at(-d, -w)], g - 0.3, g + h);
    }
    return b.collider();
  }

  dress(clear: boolean): void { if (clear !== this.dry) { this.dry = clear; this.last.x = Infinity; } }
  /** Has the places looked at again, as more of the ground is known. */
  again(): void { this.last.x = Infinity; }

  private height(t: Thing): number | undefined { let h = this.heights.get(t); if (h === undefined) { h = this.y(t.x, t.z); if (h !== undefined) this.heights.set(t, h); } return h; }
  /** The mesh of one square, once all of its ground is known. */
  private build(c: Cell): void {
    if (c.list.some((t) => this.height(t) === undefined)) return;
    c.mesh = new THREE.Mesh(mergeGeometries(c.list.map((t) => this.shapes.get(t.kind)!.clone().applyMatrix4(place(t, this.height(t)!)))), this.mat);
    c.mesh.castShadow = c.mesh.receiveShadow = true; c.mesh.matrixAutoUpdate = false; this.group.add(c.mesh);
  }

  update(camera: THREE.Vector3): void {
    if (camera.distanceToSquared(this.last) < 49) return;
    this.last.copy(camera); let built = false;
    for (const c of this.cells) {
      const near = Math.hypot(Math.max(0, Math.abs(c.x - camera.x) - CELL / 2), Math.max(0, Math.abs(c.z - camera.z) - CELL / 2)) < NEAR;
      if (near && !c.mesh) if (built) this.last.x = Infinity; else { this.build(c); built = !!c.mesh; } // one a frame
      if (c.mesh) c.mesh.visible = near && camera.y - (this.height(c.list[0]) ?? 0) < HIGH;
    }
    for (const { meshes, list, kind, far, room } of this.rows) {
      const near: [number, Thing, number][] = [];
      if (kind !== 'cafe' || this.dry) for (const t of list) {
        const d = (t.x - camera.x) ** 2 + (t.z - camera.z) ** 2; if (d > far * far) continue;
        const h = this.height(t); if (h !== undefined && camera.y - h < HIGH) near.push([d, t, h]);
      }
      if (near.length > room) near.sort((a, b) => a[0] - b[0]).length = room;
      for (const m of meshes) {
        near.forEach(([, t, h], i) => { place(t, h).toArray(m.instanceMatrix.array, i * 16); if (m.instanceColor) m.setColorAt(i, C.set(t.css ?? '#ffffff')); });
        m.count = near.length; m.visible = near.length > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    }
  }
}
