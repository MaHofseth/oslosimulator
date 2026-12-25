/** What is about whoever moves freely in the city, on wheels or on foot: ground, walls, trees, and the nearest stop. */
import * as THREE from 'three';
import type { NetworkData } from '../map';
import { TRAM } from '../sim/tram';
import type { Platform } from '../world/stops/layout';
import { DECKS } from '../world/decks';
import { SITES, surface } from '../world/land';
import { walks } from '../world/sidewalks/walks';
import { mouthWalls } from '../world/structures/town/mouths';
import { PORTALS } from '../world/structures/town/portals';
import { stepped } from '../world/steps';
import { barriers, floor as beneath, laid } from '../world/areas/undergrounds/plans';
import type { Street, TramView } from '../world/traffic/drivers';
import { CityGround, KERBS } from './ground';
import { HULL, type Car, type Ground } from './physics';
import { WALK, type Steps, type Walker } from './walker';

export interface City { height(x: number, z: number): number | undefined; streets(x: number, z: number): readonly Street[]; /** Those without traffic too. */ roads?(x: number, z: number): readonly Street[]; readonly solids: readonly THREE.Object3D[]; readonly group: THREE.Object3D }
export interface Place { x: number; y: number; z: number }
type At = { x: number; z: number };

const WALLS = 260, TREES = 150; // metres around within which walls and trees count
const LOOK = 25; // it looks for new ones after so many metres
export const HALF_TRAM = 1.33;
const ball = new THREE.Sphere();
/** Owns the walls of the ways down to the metro. */
const UNDER = 'underground';

export class Around {
  readonly ground: CityGround;
  private looked = { x: Infinity, z: 0, left: 0 };
  private readonly stops: { name: string; x: number; z: number }[];

  /** `fixed` are shapes to bump into that are always there, next to those the city streams in, and `trams` those parked in the depots. */
  constructor(net: NetworkData, private readonly city: City, platforms: readonly Platform[], private readonly fixed: readonly THREE.Object3D[], trams: readonly THREE.Matrix4[]) {
    // Steps that areas draw on the terrain are climbed one by one, by feet and by wheels alike.
    this.ground = new CityGround(net, platforms, (x, z) => { const h = city.height(x, z); if (h === undefined) return undefined; const s = stepped(x, z); return s === undefined ? h + walks.rise(x, z, true) : Math.max(h, s); });
    // Parapets and columns of road bridges, and the walls of cuttings and tunnels, up to the railing on top.
    for (const d of DECKS) { const low = Math.min(...d.stations.map((q) => q.y)) - 14; d.walls(this.ground.walls, net, () => low); }
    for (const m of PORTALS) mouthWalls(this.ground.walls, net, m);
    for (const { cuts } of SITES) for (const c of cuts) c.walls(this.ground.walls, net, (x, z, y) => surface(x, z, y));
    // The ways down to the metro's halls under the middle of town: on them one stands on their floor and not on the street over them, and
    // their sides are walls. Cars stop at the top.
    const under = laid(net), stop = barriers(under), above = this.ground.height.bind(this.ground);
    this.ground.height = (x, z, y) => beneath(under, x, z, y) ?? above(x, z, y);
    for (const w of stop.walls) this.ground.walls.add(UNDER, ...w);
    for (const w of stop.gates) this.ground.walls.add(KERBS, ...w);
    for (const m of trams) {
      const corner = (x: number, z: number) => new THREE.Vector3(x, 0, z).applyMatrix4(m), ring = [corner(-HALF_TRAM, 0), corner(HALF_TRAM, 0), corner(HALF_TRAM, TRAM.length), corner(-HALF_TRAM, TRAM.length)];
      ring.forEach((a, i) => { const b = ring[(i + 1) % 4]; this.ground.walls.add(net, a.x, a.z, b.x, b.z, a.y, a.y + 3.5); });
    }
    this.stops = net.stops.map((s) => { const e = net.edges[s.edge], i = Math.round((s.s / e.length) * (e.y.length - 1)) * 2; return { name: s.name, x: e.p[i], z: e.p[i + 1] }; });
  }

  /** The same for a whole tram, which ploughs through trees, kerbs and what stands on platforms. */
  readonly heavy: Ground = {
    height: (x, z, y) => this.ground.height(x, z, y),
    touch: (x, z, r, low, high) => this.ground.walls.touch(x, z, r, low, high, (owner: unknown) => owner instanceof THREE.InstancedMesh || (typeof owner === 'string' && owner.startsWith(KERBS))),
  };

  /** The nearest stop. */
  near(to: At): { name: string; away: number } {
    let name = '', away = Infinity;
    for (const s of this.stops) { const d = Math.hypot(s.x - to.x, s.z - to.z); if (d < away) { away = d; name = s.name; } }
    return { name, away };
  }

  /** Takes in the walls of houses and the trees as they come near, and forgets those left behind. `dt` is the time since the last call, `now` after a jump. */
  gather(at: At, dt: number | 'now'): void {
    const { walls } = this.ground, last = this.looked;
    if (dt !== 'now' && (last.left -= dt) > 0 && Math.hypot(at.x - last.x, at.z - last.z) < LOOK) return;
    this.looked = { x: at.x, z: at.z, left: 1 };
    for (const o of walls.owners()) if (o instanceof THREE.Mesh && this.away(o, at) > WALLS * 2) walls.remove(o);
    for (const chunk of this.city.group.children) for (const o of chunk.children) if (o instanceof THREE.InstancedMesh && !o.userData.from && !o.userData.near && !walls.has(o) && this.away(o, at) < TREES) { // those with a `from` are the same trees once more, for far away, and those only drawn `near` are grass
      o.updateWorldMatrix(true, false);
      const m = o.instanceMatrix.array, e = o.matrixWorld.elements;
      for (let i = 0; i < o.count * 16; i += 16) walls.addPost(o, m[i + 12] + e[12], m[i + 14] + e[14], m[i + 13] + e[13], m[i + 13] + e[13] + 3);
    }
    for (const o of [...this.city.solids, ...this.fixed]) {
      if (!(o instanceof THREE.Mesh) || walls.has(o) || this.away(o, at) > WALLS) continue;
      o.updateWorldMatrix(true, false);
      const g = o.geometry as THREE.BufferGeometry;
      walls.addShape(o, g.getAttribute('position').array, g.index?.array, o.matrixWorld.elements);
    }
  }
  private away(o: THREE.Mesh, at: At): number {
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    o.updateWorldMatrix(true, false);
    const c = ball.copy((o instanceof THREE.InstancedMesh && o.boundingSphere) || o.geometry.boundingSphere!).applyMatrix4(o.matrixWorld);
    return Math.hypot(c.center.x - at.x, c.center.z - at.z) - c.radius;
  }

  /** Sets somebody down at the first of some places with room to stand, each reached from inside a vehicle. */
  alight(w: Walker, ways: readonly { from: Place; to: Place }[], yaw: number): boolean {
    for (const { from, to } of ways) {
      if (!w.free(to.x, to.z, to.y) || this.ground.walls.clear(from.x, from.z, to.x, to.z, from.y + 1.2) < 1) continue;
      w.place(to.x, to.y, to.z, yaw);
      return true;
    }
    return false;
  }

  /** One step on foot. The van is in the way, and so are trams, which are worse: returns true when one has hit. An open door of one's own tram lets one in. */
  stroll(w: Walker, dt: number, c: Readonly<Steps>, trams: readonly TramView[], van?: Readonly<Car>): boolean {
    this.gather(w, dt);
    w.step(dt, c);
    if (w.tram?.inside) return false; // whatever comes, it meets the tram first
    if (van && Math.abs(w.y - van.y) < 2) w.avoid(van, HULL.at[2], HULL.r + WALK.r);
    let struck = false;
    for (const { body, dx, dz, v } of trams) for (let i = 1; i < body.length; i++) {
      const a = body[i - 1], b = body[i], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l };
      if (Math.abs(a.y - w.y) > 3 || !w.avoid(mid, l / 2, HALF_TRAM + WALK.r) || v < 2) continue;
      // Thrown clear to whichever side is nearer.
      const s = Math.sign((w.x - mid.x) * -dz + (w.z - mid.z) * dx) || 1;
      for (let k = 0; k < 8; k++) w.shove(-dz * s * 0.25, dx * s * 0.25);
      struck = true;
    }
    return struck;
  }
}
