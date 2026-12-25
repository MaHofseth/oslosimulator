import * as THREE from 'three';
import { afar } from '../../reach';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { DECKS, type Deck } from '../decks';
import { DeckLook, Works, geometry } from '../decks/model';
import { Mesher } from '../mesh';
import { banks, bridges, ends, falls, waterOf } from './akerselva/model';
import { BENDS, PLANS } from './akerselva/plan';
import { riverMaterial, tintRiver } from './akerselva/water';
import { share } from '../turns';

/** Bends in each piece that is drawn as one, and how near the camera must come for the river to be made, and to be seen. */
const PIECE = 60, NEAR = 1300, SIGHT: Record<Weather, number> = { clear: 900, rain: 520, snow: 380 };

/** Akerselva from Sannerbrua down to Vaterland, with its banks, falls and bridges (akerselva/). The land by it is in akerselva/land.ts. */
export class Akerselva implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private readonly look = new DeckLook();
  private readonly water = riverMaterial();
  private readonly pieces: { x: number; z: number; r: number; group: THREE.Group }[] = [];
  private work?: Generator<void>;
  private ready = false;
  private weather: Weather = 'clear';

  setWeather(w: Weather): void { this.weather = w; this.look.setWeather(w); tintRiver(this.water, w); }

  private *make(): Generator<void> {
    const decks = PLANS.map((p) => DECKS.find((d) => d.plan === p)!);
    for (let a = 0; a < BENDS.length - 1; a += PIECE) {
      const b = Math.min(BENDS.length - 1, a + PIECE), l = BENDS.slice(a, b + 1), x = l.reduce((t, q) => t + q.x, 0) / l.length, z = l.reduce((t, q) => t + q.z, 0) / l.length;
      const works = new Works(Math.round(x), Math.round(z)), wet = new Mesher(works.x0, works.z0, true);
      waterOf(wet, a, b); yield;
      banks(works, a, b, decks); yield;
      falls(works, a, b);
      // The bridges whose middle is nearest this piece.
      const mine = decks.flatMap((d, k): [Deck, (typeof PLANS)[number]][] => { const q = d.at(d.length / 2), i = nearest(q.x, q.z); return i >= a && (i < b || b === BENDS.length - 1) ? [[d, PLANS[k]]] : []; });
      bridges(works, mine.map((m) => m[0]), mine.map((m) => m[1]));
      if (a === 0 || b === BENDS.length - 1) ends(works);
      yield;
      const group = new THREE.Group(), part = wet.part();
      if (part) { const m = new THREE.Mesh(geometry(part), this.water); m.position.set(works.x0, 0, works.z0); m.receiveShadow = true; group.add(m); }
      for (const m of this.look.meshes(works)) group.add(m);
      for (const o of group.children) { o.updateMatrix(); o.matrixAutoUpdate = false; }
      this.group.add(group);
      this.pieces.push({ x, z, r: Math.max(...l.map((q) => Math.hypot(q.x - x, q.z - z))) + 40, group });
      yield;
    }
  }

  update(camera: THREE.Vector3): void {
    const away = Math.min(...BENDS.filter((_, i) => i % 10 === 0).map((q) => Math.hypot(q.x - camera.x, q.z - camera.z)));
    if (away < afar(NEAR)) { this.work ??= this.make(); if (!this.ready && share(2)) this.ready = !!this.work.next().done; }
    this.group.visible = away < afar(SIGHT[this.weather]);
    for (const p of this.pieces) p.group.visible = Math.hypot(p.x - camera.x, p.z - camera.z) - p.r < afar(SIGHT[this.weather]);
  }
}

const nearest = (x: number, z: number): number => { let best = 0, d = Infinity; BENDS.forEach((q, i) => { const e = Math.hypot(q.x - x, q.z - z); if (e < d) { d = e; best = i; } }); return best; };
