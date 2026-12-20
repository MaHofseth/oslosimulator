import { atDusk, dark } from '../../shade/dark';
import { rooms } from '../../shade/rooms';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Layer } from '../landmarks/builder';
import type { Area } from '../areas';
import { Basin } from './vestbanen/basin';
import { museum, peace, terminal } from './vestbanen/harbour';
import { majorstuhuset } from './vestbanen/majorstuen';
import { matrix, type Placed, type Site } from './vestbanen/model';
import { library } from './vestbanen/solli';
import { decals, panels, plain, rubble, slate, windows } from './vestbanen/textures';
import { gate, monolith } from './vestbanen/vigeland';

const SIGHT = 900; // nothing is visible beyond the fog
const LAYERS: Layer[] = ['stone', 'brick', 'yellow', 'glass', 'decal', 'top'];

/** What stands together is one group, with one mesh per material. `rock` is the rough masonry used there. */
const PLACES: { name: string; rock: 'slate' | 'rubble'; build: ((site: Site) => Placed)[]; ids: string[] }[] = [
  { name: 'harbour', rock: 'slate', ids: ['nasjonalmuseet', 'nobels-fredssenter', 'aker-brygge'], build: [museum, peace, terminal] },
  { name: 'solli', rock: 'rubble', ids: ['nasjonalbiblioteket'], build: [library] },
  { name: 'majorstuen', rock: 'rubble', ids: ['majorstuhuset'], build: [majorstuhuset] },
];

/** The harbour side by Rådhusplassen, Solli plass, Majorstuen and the gate of Vigelandsparken. */
export class Vestbanen implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private readonly places: { group: THREE.Group; sphere: THREE.Sphere }[] = [];
  private readonly tops: THREE.Mesh[] = [];
  /** The quays, the boats and the paving of Aker brygge and Rådhusplassen. */
  readonly basin: Basin;
  /** How much the panes of the Light Hall shine by day: more in bad weather. */
  private dull = 0.16;
  private readonly mat: Record<'stone' | 'slate' | 'rubble' | 'yellow' | 'glass' | 'decal' | 'top' | 'snow', THREE.MeshStandardMaterial>;

  constructor(net: NetworkData) {
    const make = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o });
    // Only the far sides of walls cast shadows, so that sunlit fronts do not shade themselves in stripes.
    const wall = { side: THREE.DoubleSide, shadowSide: THREE.BackSide }, smooth = plain(), light = panels();
    this.mat = {
      stone: make({ map: smooth, ...wall }), slate: make({ map: slate(), ...wall }), rubble: make({ map: rubble(), ...wall }),
      yellow: make({ map: light, emissiveMap: light, emissive: '#fff6e4', emissiveIntensity: 0.16, roughness: 0.4 }),
      glass: rooms(make({ map: windows(), roughness: 0.32 })),
      decal: make({ map: decals(), transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
      top: make({ map: smooth, side: THREE.DoubleSide }),
      snow: make({ vertexColors: false, color: '#eef2f6', side: THREE.DoubleSide }),
    };
    atDusk((by) => { this.mat.yellow.emissiveIntensity = this.dull + by * 0.5; });
    const sites = new Map((net.landmarks ?? []).map((l) => [l.id, l]));
    for (const { name, rock, ids, build } of PLACES) this.add(name, rock, ids.flatMap((id, i) => { const site = sites.get(id); return site ? [build[i](site)] : []; }));
    this.add('vigeland', 'rubble', [gate()]);
    this.add('monolith', 'rubble', [monolith()]);
    this.basin = new Basin(net); this.group.add(this.basin.group); this.solids.push(...this.basin.solids);
  }

  private add(name: string, rock: 'slate' | 'rubble', parts: Placed[]): void {
    const group = new THREE.Group();
    if (!parts.length) return;
    for (const layer of LAYERS) {
      const pieces = parts.filter((p) => p.kit.has(layer)).map((p) => p.kit.geometry(layer).applyMatrix4(matrix(p)));
      if (!pieces.length) continue;
      const mesh = new THREE.Mesh(pieces.length > 1 ? mergeGeometries(pieces) : pieces[0], this.mat[layer === 'brick' ? rock : layer]);
      mesh.castShadow = layer !== 'glass' && layer !== 'decal';
      mesh.receiveShadow = true;
      if (layer === 'top') this.tops.push(mesh);
      group.add(mesh);
    }
    group.name = name;
    this.group.add(group);
    this.places.push({ group, sphere: new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere()) });
    for (const p of parts) if (p.kit.solid.length) { const solid = new THREE.Mesh(p.kit.collider().applyMatrix4(matrix(p))); solid.name = name; this.solids.push(solid); }
  }

  setWeather(w: Weather): void {
    this.basin.setWeather(w);
    for (const t of this.tops) t.material = w === 'snow' ? this.mat.snow : this.mat.top;
    // Wet masonry is darker and shines a little. The Light Hall and the lanterns are lit when the day is dull.
    for (const m of [this.mat.stone, this.mat.slate, this.mat.rubble, this.mat.top]) { m.color.setScalar(w === 'rain' ? 0.78 : 1); m.roughness = w === 'rain' ? 0.68 : 0.92; }
    this.mat.yellow.emissiveIntensity = (this.dull = w === 'clear' ? 0.16 : 0.55) + dark.value * 0.5;
  }

  update(camera: THREE.Vector3, dt = 0): void {
    this.basin.update(camera, dt);
    for (const p of this.places) p.group.visible = camera.distanceTo(p.sphere.center) < SIGHT + p.sphere.radius;
  }
}
