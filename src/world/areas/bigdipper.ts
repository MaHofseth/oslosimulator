import * as THREE from 'three';
import { afar } from '../../reach';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { Boss } from './bigdipper/boss';
import { bouquet, Bucket, vase } from './bigdipper/bouquet';
import { Clerk } from './bigdipper/clerk';
import { House } from './bigdipper/house';
import { BOSS, BUCKET, OLDER, ORIGIN, PAVEMENT, ROOM, TILL, TURN, VASE, toPlace } from './bigdipper/place';
import { Shop } from './bigdipper/shop';

const SIGHT = 700, GLIMPSE = 75, SMALL = 120; // metres from which the house, the shop behind its window, and the flowers by its door are drawn

/** The house in Møllergata with the record shop Big Dipper, which can be walked into. */
export class BigDipper implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  readonly shop = new Shop();
  private readonly blossoms = bouquet();
  readonly clerk = new Clerk(this.blossoms);
  /** By the door, with flowers to take. */
  readonly bucket = new Bucket(this.blossoms);
  private readonly vases = [vase(), vase()] as const;
  /** In the office behind the door for staff only. */
  readonly boss = new Boss();
  /** Whether that door should be open. */
  staff = false;
  /** Around the till, to point at. Never drawn. */
  readonly till = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.6, 0.8).translate(TILL.u, TILL.y + 0.2, -TILL.v), new THREE.MeshBasicMaterial({ visible: false }));
  /** Called while nobody is near, with how far away they are. */
  deserted?: (away: number) => void;
  private readonly house = new House();
  private open = 0;
  private ajar = 0;

  constructor(net: NetworkData) {
    const { group } = this;
    group.name = 'bigdipper';
    if (!net.landmarks?.some((l) => (l.id as string) === 'mollergata-3')) return; // the map still has its own house there
    group.position.set(ORIGIN.x, ORIGIN.y, ORIGIN.z); group.rotation.y = TURN;
    group.add(this.house.group, this.shop.group, this.clerk.group, this.boss.group, this.bucket.group, ...this.vases, this.till);
    for (const [i, { u, v, y }] of [VASE, OLDER].entries()) this.vases[i].position.set(u, y, -v);
    this.boss.group.position.set(BOSS.u, 0, -BOSS.v);
    this.boss.group.visible = false;
    this.solids = [...this.house.solids, ...this.shop.solids];
    const walls = new THREE.Group();
    walls.position.copy(group.position); walls.rotation.copy(group.rotation);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.9, 0.36).translate(BUCKET.u, PAVEMENT + 0.35, -BUCKET.v));
    crate.name = 'big dipper flowers'; this.solids.push(crate);
    walls.add(...this.solids);
    walls.updateMatrixWorld(true); // not in the scene, so nobody else would
  }

  /** The floor of the shop, for walking on. */
  floor = (x: number, z: number): number | undefined => {
    const { u, v } = toPlace(x, z);
    return v > -0.05 && v < ROOM.v1 + 0.2 && u > ROOM.u0 - 0.3 && u < ROOM.u1 + 0.3 ? ORIGIN.y : undefined;
  };

  setWeather(w: Weather): void { this.house.setWeather(w); }

  update(camera: THREE.Vector3): void {
    const { u, v } = toPlace(camera.x, camera.z), away = Math.hypot(u - 6, v);
    this.group.visible = away < afar(SIGHT);
    this.shop.group.visible = this.clerk.group.visible = away < GLIMPSE && v < ROOM.v1 && camera.y < ORIGIN.y + 30;
    if (away > 40) this.deserted?.(away);
    this.bucket.group.visible = away < SMALL;
    this.vases[0].visible = this.shop.group.visible; this.vases[1].visible = this.shop.group.visible && this.clerk.older.visible;
    if (!this.shop.group.visible) this.boss.group.visible = false;
  }

  /** Lets time pass in there. `by` is somebody on foot, whom the door opens for. */
  tick(dt: number, by?: { x: number; y: number; z: number }): void {
    if (!this.shop.group.visible) return;
    const at = by && toPlace(by.x, by.z), near = at && Math.abs(at.u - 6.6) < 2.4 && Math.abs(at.v) < 3;
    this.open += Math.max(-dt / 0.9, Math.min(dt / 0.6, (near ? 1 : 0) - this.open));
    this.house.door(this.open * this.open * (3 - 2 * this.open));
    this.shop.update(dt);
    this.clerk.update(dt);
    const was = this.ajar;
    this.ajar += Math.max(-dt / 0.7, Math.min(dt / 0.55, (this.staff ? 1 : 0) - this.ajar));
    if (this.ajar !== was) this.shop.staffDoor(this.ajar * this.ajar * (3 - 2 * this.ajar));
    this.boss.group.visible = this.ajar > 0;
    if (this.ajar > 0) this.boss.update(dt);
  }
}
