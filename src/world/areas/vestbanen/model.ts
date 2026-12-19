import * as THREE from 'three';
import type { NetworkData } from '../../../map';
import type { Cell, Face, Opening, Rect } from '../../landmarks/builder';
import { area, face, Kit, PLAIN, type Plan } from '../../jernbanetorget/kit';

export type Site = NonNullable<NetworkData['landmarks']>[number];
/**
 * A building in its own frame (u along the front, v into the building, y above sea level), and where that frame lies.
 * Layers: `stone` plaster and dressed stone, `brick` the rough masonry of the place, `yellow` whatever glows,
 * `glass` the window atlas, `decal` signs, climbers and wrought iron, `top` what snow settles on.
 */
export interface Placed { kit: Model; x: number; z: number; turn: number }

export class Model extends Kit {
  /** Flat surface with holes in it. */
  deck(outer: Plan, holes: Plan[], y: number, css: string): void {
    const v = (p: Plan) => p.map(([a, b]) => new THREE.Vector2(a, b)), all = [outer, ...holes].flat();
    for (const t of THREE.ShapeUtils.triangulateShape(v(outer), holes.map(v))) {
      const p = t.map((i) => all[i]) as Plan;
      if (area(p) < 0) p.reverse();
      const [a, b, c] = p;
      this.quad('top', [a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [c[0], y, c[1]], css, PLAIN);
    }
  }

  /** Roof planes from an outline up to another with as many corners. */
  slope(low: Plan, y0: number, high: Plan, y1: number, css: string): void {
    low.forEach((a, i) => { const j = (i + 1) % low.length, b = low[j], c = high[j], d = high[i]; this.quad('top', [a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]], css, PLAIN); });
  }

  /** Sign, climber or ironwork just in front of a wall. */
  sign(f: Face, x0: number, x1: number, y0: number, y1: number, cell: Cell, out = 0.06, k = 1): void { this.panel('decal', f, x0, x1, y0, y1, out, '#ffffff', k, cell); }
}

/** Equal openings spread along a wall. */
export const row = (x0: number, x1: number, n: number, w: number, y0: number, y1: number, rest: Partial<Opening> & Pick<Opening, 'fill'>): Opening[] =>
  Array.from({ length: n }, (_, i) => ({ x: x0 + ((i + 0.5) * (x1 - x0)) / n, w, y0, y1, depth: 0.3, ...rest }));

export const corners = ([u0, v0, u1, v1]: Rect): Plan => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
export const between = (a: Plan[number], b: Plan[number]): Face => face(a, b);

/** Turn of a frame whose u axis runs along (dx, dz). */
export const facing = (dx: number, dz: number): number => Math.atan2(-dz, dx);

export const matrix = ({ x, z, turn }: Placed): THREE.Matrix4 => new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z);
