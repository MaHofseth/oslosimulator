/**
 * The old emblem of Oslo Sporveier, which the SL79 and SL95 carried until about 2010: Akershus fortress seen over the water, blue on
 * a white disc. Drawn as flat shapes after photographs, in two layers, white below and blue above, so that it is paint like the
 * rest of the side: lit by day, dark at night, and no texture of its own.
 */
import * as THREE from 'three';
import type { Mesher } from '../mesh';

type Outline = readonly (readonly [x: number, y: number])[];
/** What is blue, on a disc that reaches 1 from its middle. The white lines between the houses are gaps. */
const FORTRESS: readonly Outline[] = [
  // The north wing with its chimneys, and the wall with battlements before it.
  [[-0.6, 0.06], [-0.53, 0.17], [-0.5, 0.17], [-0.5, 0.23], [-0.46, 0.23], [-0.46, 0.18], [-0.32, 0.18], [-0.19, 0.03], [-0.19, -0.18], [-0.4, -0.18], [-0.4, -0.31], [-0.6, -0.31]],
  [[-0.74, -0.31], [-0.7, -0.31], [-0.7, -0.36], [-0.66, -0.36], [-0.66, -0.31], [-0.62, -0.31], [-0.62, -0.36], [-0.36, -0.36], [-0.36, -0.23], [-0.19, -0.23], [-0.19, -0.44], [-0.7, -0.44]],
  // The two towers with their flags.
  [[-0.32, 0.26], [-0.28, 0.5], [-0.28, 0.72], [-0.25, 0.72], [-0.25, 0.5], [-0.21, 0.27], [-0.17, 0.15], [-0.19, 0.1], [-0.32, 0.24]], [[-0.37, 0.65], [-0.28, 0.65], [-0.28, 0.71], [-0.37, 0.71]],
  [[0.17, 0], [0.17, 0.11], [0.15, 0.12], [0.19, 0.2], [0.235, 0.44], [0.235, 0.63], [0.265, 0.63], [0.265, 0.44], [0.3, 0.2], [0.34, 0.12], [0.32, 0.11], [0.32, 0]], [[0.145, 0.56], [0.235, 0.56], [0.235, 0.62], [0.145, 0.62]],
  // The hall between them, and the south wing.
  [[-0.14, 0], [0.02, 0], [0.05, -0.05], [0.31, -0.05], [0.365, -0.12], [0.365, -0.44], [0.1, -0.44], [0.1, -0.35], [-0.14, -0.35]],
  [[0.36, 0.06], [0.48, 0.06], [0.59, -0.09], [0.59, -0.44], [0.41, -0.44], [0.41, -0.1], [0.36, -0.03]], [[0.63, -0.39], [0.74, -0.39], [0.7, -0.44], [0.63, -0.44]],
  // The bastion that stands out into the water.
  [[-0.14, -0.4], [0.06, -0.4], [0.06, -0.62], [-0.05, -0.62], [-0.08, -0.52], [-0.14, -0.47]],
];
const RIM = 0.94, WATER = 0.86;
/** The water, up to a line below the walls and round the bastion. */
const SEA: Outline = [
  ...Array.from({ length: 15 }, (_, i) => { const a = Math.PI + 0.6 + ((Math.PI - 1.2) * i) / 14; return [Math.cos(a) * WATER, Math.sin(a) * WATER] as const; }),
  [0.11, -0.4856], [0.11, -0.67], [-0.09, -0.67], [-0.13, -0.55], [-0.17, -0.4856],
];
const shapes = [...FORTRESS, SEA].map((o) => new THREE.ShapeGeometry(new THREE.Shape(o.map(([x, y]) => new THREE.Vector2(x, y))))), white = new THREE.CircleGeometry(1, 32), ring = new THREE.RingGeometry(0.89, RIM, 32, 1);

/** Puts one on a side: `on` is the frame of its middle, with x to the right for whoever looks at it, and `r` half its width. */
export function emblem(to: Mesher, on: THREE.Matrix4, r: number, blue: string, paper = '#f3f4f0'): void {
  const size = new THREE.Matrix4().makeScale(r, r, 1), up = on.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.005)).multiply(size);
  to.add(white, paper, on.clone().multiply(size)).add(ring, blue, up);
  for (const s of shapes) to.add(s, blue, up);
}
