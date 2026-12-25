/**
 * The buttons that passengers open the SL79's doors with. Outside, round yellow ones on the side right beside each door: one behind
 * the first door, one before and two behind each of the two in the middle, and two before the last, the upper with a sign for
 * tickets, the lower for prams. Seen so in photographs from 2002 to 2019, and in the same places, but pale, in one from 1982.
 * There is no lamp in them. Inside, a box on the pole by the steps, with a lit sign over a white button: it asks for a stop and
 * opens the door. The doors' switch on the desk (sim/doors.ts) says whether they do anything.
 */
import * as THREE from 'three';
import { at, type Mesher } from '../mesh';
import { DOORS, FLOOR, HALF } from './plan';

/** By door: metres back from the nose, which way from the door it is, and how high. Placed by the photographs, good to some 5 cm. */
export interface Button { door: number; d: number; away: 1 | -1; ys: readonly number[] }
const PAIR = [1.46, 1.19], ONE = [1.46], GAP = 0.13;
const beside = (door: number, away: 1 | -1, ys: readonly number[], gap = GAP): Button => ({ door, d: DOORS[door].d + away * (DOORS[door].leaf + gap), away, ys });
// Beside the first and the last the side bends in, and the buttons keep to where it is straight.
export const BUTTONS: readonly Button[] = [beside(0, 1, ONE, 0.22), beside(1, -1, ONE), beside(1, 1, PAIR), beside(2, -1, ONE), beside(2, 1, PAIR), beside(3, -1, PAIR, 0.38)];
export const R = 0.045;

const LATE = { cap: '#f0bf1d', ring: '#a87c12', edge: '#c99a14', sign: true }, FIRST = { cap: '#e9e6da', ring: '#8d9094', edge: '#b9bcbb', sign: false };
/** Those of one half of the car, outside. */
export function buttons(to: Mesher, section: number, z: (d: number) => number, first: boolean): void {
  const C = first ? FIRST : LATE;
  for (const { door, d, away, ys } of BUTTONS) if (DOORS[door].section === section) ys.forEach((y0, low) => {
    const y = first && low ? 1.31 : y0; // closer together when new
    const on = (x: number, up: number, out: number, turn = 0) => at(HALF + out, y + up, z(d) - x, 0, Math.PI / 2, turn); // x to the right for whoever stands before it
    to.add(new THREE.CylinderGeometry(R * 0.86, R, 0.022, 16, 1, true), C.edge, on(0, 0, 0.011).multiply(at(0, 0, 0, Math.PI / 2))).add(new THREE.CircleGeometry(R * 0.86, 16), C.cap, on(0, 0, 0.022)).add(new THREE.RingGeometry(R * 0.36, R * 0.54, 14, 1), C.ring, on(0, 0, 0.024));
    if (!C.sign) return;
    // The sign on the far side from the door, and an arrow from it to the button.
    const s = -away, white = '#eef0ee', ink = '#22356f';
    to.face(0.055, 0.012, on(s * 0.085, 0, 0.007), undefined, white);
    for (const e of [1, -1]) to.face(0.042, 0.012, on(s * 0.073, e * 0.012, 0.007, s * e * (Math.PI / 4)), undefined, white);
    to.face(0.11, 0.17, on(s * 0.185, 0, 0.007), undefined, white);
    if (!low) to.face(0.075, 0.05, on(s * 0.185, 0, 0.01, 0.3), undefined, ink);
    else { to.face(0.055, 0.04, on(s * 0.185, 0.01, 0.01), undefined, ink).face(0.012, 0.05, on(s * 0.185 - 0.034, 0.03, 0.01, 0.4), undefined, ink); for (const x of [-0.018, 0.018]) to.add(new THREE.CircleGeometry(0.012, 8), ink, on(s * 0.185 + x, -0.03, 0.01)); }
  });
}

/** The box on a pole by the steps. Only its one face has been seen, so which way it looks is a guess: it is the same from both. */
export function bell(m: Mesher, x: number, z: number): void {
  const y = FLOOR + 1.27, navy = '#1f2f6b';
  m.box(0.095, 0.25, 0.06, navy, x, y, z);
  for (const g of [1, -1]) { // in the baked light only what is white shines: the sign is lit from behind
    const on = (up: number, out: number, dx = 0) => at(x + dx * g, y + up, z + g * (0.03 + out), 0, g > 0 ? 0 : Math.PI);
    m.face(0.075, 0.16, on(0.03, 0.001), undefined, '#15181b').face(0.063, 0.148, on(0.03, 0.002), undefined, '#ffffff');
    for (const [up, w, hex] of [[0.035, 0.04, '#33373a'], [0.022, 0.03, '#33373a'], [-0.012, 0.045, '#d98324']] as const) m.face(w, 0.007, on(up, 0.003), undefined, hex);
    for (const [up, hex] of [[0.006, '#33373a'], [-0.029, '#d98324']] as const) m.add(new THREE.CircleGeometry(0.008, 3, -Math.PI / 2), hex, on(up, 0.003));
    m.add(new THREE.CylinderGeometry(0.014, 0.016, 0.012, 14), '#e9eae4', on(-0.09, 0.005).multiply(at(0, 0, 0, Math.PI / 2)));
  }
}
