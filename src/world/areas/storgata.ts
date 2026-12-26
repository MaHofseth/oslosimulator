import { rooms } from '../../shade/rooms';
import { afar } from '../../reach';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import type { Layer } from '../landmarks/builder';
import { Terrain } from '../terrain';
import type { KarlJohan } from './karljohan';
import { Works, type Plan } from './karljohan/kit';
import { corners } from './karljohansgate/houses';
import { SHOWN, windows } from './karljohansgate/textures';
import { folketeater } from './storgata/folketeater';
import { gunerius } from './storgata/gunerius';
import { hub } from './storgata/hub';
import type { Build, Height } from './storgata/kit';
import { osloCity } from './storgata/oslocity';
import { signs, skins } from './storgata/textures';
import { share } from '../turns';

const SIGHT: Record<Weather, number> = { clear: 900, rain: 480, snow: 330 };
/** Work for one frame in milliseconds: a little while the houses are still far away, more once they are close. */
const FAR_WORK = 5, NEAR_WORK = 45, NEAR = 420, MIDDLE = [1315, 570] as const, REACH = 175;
const LAYERS: Layer[] = ['brick', 'yellow', 'stone', 'glass', 'decal', 'top'];
/** Every building with its numbers in OpenStreetMap (landmarks `sg-<id>`) and how high a wall the camera and the player meet there. */
export const BUILDINGS: { build: Build; parts: [id: number, high: number][] }[] = [
  { build: gunerius, parts: [[43364377, 18], [1040907172, 10], [1040907182, 17], [1040907123, 8], [1040907157, 6]] },
  { build: osloCity, parts: [[10568050, 34], [310669560, 2]] },
  { build: folketeater, parts: [[1040313975, 38], [669529754, 25], [112054964, 25], [1040313653, 11]] },
  { build: hub, parts: [[1040907181, 34]] },
];
/** All that is drawn of one building. Without graphics, so that it can be tested. */
export function draft(net: NetworkData, y: Height, build: Build): { b: Works; steps: Generator<void> } {
  const places = new Map((net.landmarks ?? []).map((l) => [l.id, l])), b = new Works();
  return { b, steps: build({ b, y, outline: (id): Plan => corners(places.get(`sg-${id}`)!.p, 0.1) }) };
}

/**
 * Four houses that everybody in Oslo steers by, between Jernbanetorget and Brugata: Gunerius, Oslo City, Folketeaterbygningen and
 * Clarion Hotel The Hub. They are simple enough to be the same from near and far, and one mesh per material holds them all.
 */
export class Storgata implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Mesh[] = [];
  private readonly complete: boolean;
  private tops?: THREE.Mesh;
  private skin?: THREE.MeshStandardMaterial;
  private weather: Weather = 'clear';
  private work?: Generator<void>;
  private started = false;
  /** Kept from one try to the next. */
  private terrain?: Terrain;
  /** Milliseconds of work so far, and the longest piece of it. */
  readonly took = { all: 0, most: 0 };

  constructor(private readonly net: NetworkData, private readonly square: KarlJohan) {
    const places = new Map((net.landmarks ?? []).map((l) => [l.id, l])), b = new Works();
    this.complete = BUILDINGS.every((h) => h.parts.every(([id]) => places.has(`sg-${id}`)));
    for (const [id, high] of BUILDINGS.flatMap((h) => h.parts)) { const l = places.get(`sg-${id}`); if (l) b.prism(corners(l.p, 0.1), l.y - 3, l.y + high); }
    if (b.solid.length) { const m = new THREE.Mesh(b.collider()); m.updateMatrixWorld(); this.solids.push(m); }
  }

  private async start(): Promise<void> {
    this.started = true;
    const terrain = this.terrain ??= new Terrain(this.net, import.meta.env.BASE_URL);
    try { await Promise.all(['2_0', '2_1'].map((k) => terrain.load(k))); } catch { this.started = false; return; } // tried again on the next frame
    this.work = this.build(terrain); this.terrain = undefined;
  }

  private *build(terrain: Terrain): Generator<void> {
    const y = (x: number, z: number): number => terrain.height(x, z) ?? 4, make = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o });
    const panes = windows(); yield;
    // Panes in this picture are half see-through. They are smooth and mirror the sky; `pane` lights them at night.
    const skin = this.skin = make({ map: skins(), side: THREE.DoubleSide, shadowSide: THREE.DoubleSide });
    skin.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nfloat pane = clamp((1. - diffuseColor.a) * 2., 0., 1.);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .12, pane);'); };
    skin.customProgramCacheKey = () => 'storgata'; rooms(skin, { pane: 'pane', many: 0.5, strength: 0.28 }); yield;
    const names = signs(); yield;
    const { red, stone, top } = this.square.mat, mats: Record<Layer, THREE.MeshStandardMaterial> = {
      brick: red, yellow: skin, stone, top, glass: rooms(make({ map: panes, roughness: 0.3, side: THREE.DoubleSide }), { shown: SHOWN }),
      decal: make({ map: names, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
    };
    const works: Works[] = [];
    for (const { build } of BUILDINGS) { const { b, steps } = draft(this.net, y, build); while (!steps.next().done) yield; works.push(b); yield; }
    for (const layer of LAYERS) {
      const parts: THREE.BufferGeometry[] = []; for (const b of works) if (b.has(layer)) { parts.push(b.geometry(layer)); yield; }
      const mesh = new THREE.Mesh(mergeGeometries(parts), mats[layer]); mesh.name = `storgata-${layer}`;
      mesh.castShadow = layer !== 'glass' && layer !== 'decal'; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      if (layer === 'top') this.tops = mesh;
      mesh.geometry.computeBoundingSphere(); mesh.visible = false; this.group.add(mesh); yield;
    }
    for (const m of this.group.children) m.visible = true; // all at once, so that no house is seen without its windows
    this.setWeather(this.weather);
  }

  setWeather(w: Weather): void {
    this.weather = w;
    if (this.tops) this.tops.material = w === 'snow' ? this.square.snow : this.square.mat.top;
    if (this.skin) { this.skin.color.setScalar(w === 'rain' ? 0.85 : 1); this.skin.roughness = w === 'rain' ? 0.6 : 0.85; }
  }

  /** Does some of the building, for about so many milliseconds. Tells whether there is more to do. */
  private toil(budget: number): boolean {
    const from = performance.now(); let more = true, last = from;
    while (more && last - from < budget) { more = !this.work!.next().done; const now = performance.now(); this.took.most = Math.max(this.took.most, now - last); last = now; }
    this.took.all += last - from;
    if (!more) this.work = undefined;
    return more;
  }
  /** All of it at once, for the bench. */
  async finish(): Promise<void> { if (!this.started) await this.start(); if (this.work) while (this.toil(1e6)); }

  update(camera: THREE.Vector3): void {
    const away = Math.max(0, Math.hypot(camera.x - MIDDLE[0], camera.z - MIDDLE[1]) - REACH);
    this.group.visible = this.complete && away < afar(SIGHT[this.weather]);
    if (!this.complete || away > afar(SIGHT[this.weather]) + 120) return;
    if (!this.started) void this.start();
    if (this.work) this.toil(share(away < NEAR ? NEAR_WORK : FAR_WORK));
  }
}
