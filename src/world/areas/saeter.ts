import * as THREE from 'three';
import { afar } from '../../reach';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { DECKS, out, type Deck } from '../decks';
import { CONCRETE, DeckLook, drawDeck, geometry, railing, Works } from '../decks/model';
import { Mesher, rgb } from '../mesh';
import { PALETTES } from '../palette';
import { BRIDGE, HALF, SAETER, STAIRS } from './saeter/plan';
import { SITE } from './saeter/land';
import { share } from '../turns';

const AT = [3965, 6420] as const, NEAR = 900, SIGHT: Record<Weather, number> = { clear: 800, rain: 480, snow: 330 };
const WHITE = rgb('#ffffff'), STONE = rgb('#b9b6ae'), TREAD = 0.16;
/** The tracks, metres to the right of the middle: the one towards town and the one out, see AXIS in saeter/plan.ts. */
const TRACKS = [-2.28, 2.28] as const;

/** Everything of the bridge: the deck with its columns, the bed of stones on it, and the stairs. */
export function build(): { works: Works; bed: Mesher; wood: Mesher } {
  const works = new Works(...AT), bed = new Mesher(...AT), wood = new Mesher(...AT), land = (x: number, z: number): number => SITE.surface(x, z, 115), deck = DECKS.find((d) => d.plan === BRIDGE)!;
  drawDeck(works, deck, land);
  const l = deck.stations;
  for (let i = 1; i < l.length; i++) bed.quad(out(l[i - 1], -l[i - 1].l, 0.012), out(l[i - 1], l[i - 1].r, 0.012), out(l[i], l[i].r, 0.012), out(l[i], -l[i].l, 0.012), WHITE);
  for (const o of TRACKS) {
    for (let s = 0.4; s < deck.length; s += 0.66) { const a = deck.at(s - 0.13), b = deck.at(s + 0.13); wood.quad(out(a, o - 1.25, 0.024), out(a, o + 1.25, 0.024), out(b, o + 1.25, 0.024), out(b, o - 1.25, 0.024), WHITE); }
  }
  STAIRS.forEach((line, n) => {
    for (let i = 1; i < line.length; i++) {
      const [ax, az, ay] = line[i - 1], [bx, bz, by] = line[i], long = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / long, dz = (bz - az) / long, many = Math.max(1, Math.round((by - ay) / TREAD));
      for (let k = 0; k < many; k++) { const s = ((k + 0.5) / many) * long, up = ay + ((by - ay) * (k + 1)) / many; works.stone.box(ax + dx * s, up - 0.45, az + dz * s, dx, dz, HALF * 2, 0.45, long / many, STONE); }
    }
    cheeks(works, DECKS.find((d) => d.plan === SAETER[n + 1])!, land);
  });
  return { works, bed, wood };
}
/** The walls along a flight, from under the land to just above the treads, with a handrail on top. */
function cheeks(to: Works, d: Deck, land: (x: number, z: number) => number): void {
  const l = d.stations, w = HALF, t = 0.16;
  for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i]; to.stone.quad(out(a, -w - t, -0.3), out(a, w + t, -0.3), out(b, w + t, -0.3), out(b, -w - t, -0.3), STONE); } // under the treads, also where the flights turn
  for (const side of [-1, 1]) {
    for (let i = 1; i < l.length; i++) {
      const [a, b] = side > 0 ? [l[i - 1], l[i]] : [l[i], l[i - 1]], foot = Math.min(...[a, b].map((q) => { const [x, , z] = out(q, side * (w + t)); return Math.min(q.y, land(x, z)) - q.y; })) - 0.6, r = (q: typeof a, o: number, up: number) => out(q, side * (w + o), up);
      to.stone.quad(r(a, t, foot), r(b, t, foot), r(b, t, 0.28), r(a, t, 0.28), CONCRETE);
      to.stone.quad(r(b, 0, -0.5), r(a, 0, -0.5), r(a, 0, 0.28), r(b, 0, 0.28), CONCRETE);
      to.stone.quad(r(a, t, 0.28), r(b, t, 0.28), r(b, 0, 0.28), r(a, 0, 0.28), CONCRETE);
    }
    railing(to, d, 'bars', () => side * (w + t / 2));
  }
}

/** The viaduct at Sæter that carries the trams over Nordstrandveien, and the stairs up to the stop. Made when somebody comes near. */
export class Saeter implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private look?: DeckLook; private bed?: THREE.MeshStandardMaterial; private wood?: THREE.MeshStandardMaterial;
  private work?: Generator<void>;
  private ready = false;
  private weather: Weather = 'clear';

  private *make(): Generator<void> {
    const { works, bed, wood } = build(); yield;
    this.look = new DeckLook(); this.look.mats.stone.shadowSide = THREE.DoubleSide;
    (this.look.mats.stone as THREE.MeshStandardMaterial).emissive.set('#101114'); // light from the street on the underside
    this.bed = new THREE.MeshStandardMaterial({ roughness: 1 }); this.wood = new THREE.MeshStandardMaterial({ roughness: 1 }); this.setWeather(this.weather);
    for (const m of this.look.meshes(works)) { this.group.add(m); m.updateMatrixWorld(true); yield; }
    for (const [part, mat] of [[bed.part()!, this.bed], [wood.part()!, this.wood]] as const) { const m = new THREE.Mesh(geometry(part), mat); m.position.set(AT[0], 0, AT[1]); m.updateMatrix(); m.matrixAutoUpdate = false; m.receiveShadow = true; this.group.add(m); m.updateMatrixWorld(true); }
  }
  setWeather(w: Weather): void { this.weather = w; this.look?.setWeather(w); this.bed?.color.set(PALETTES[w].ballast); this.wood?.color.set(PALETTES[w].sleeper); }
  update(camera: THREE.Vector3): void {
    const away = Math.hypot(camera.x - AT[0], camera.z - AT[1]); if (away < afar(NEAR)) { this.work ??= this.make(); if (!this.ready && share(2)) this.ready = !!this.work.next().done; }
    this.group.visible = away < afar(SIGHT[this.weather]);
  }
}
