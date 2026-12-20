/** The desk of the SL95: black, with rocker switches that light up, round white instruments, and blue seats. Places of single switches are guessed. */
import { ART, items, plate, type DeskPlan } from '../old/desk';
import { BESIDE, CORNER, MIRROR, NOSE, SCREEN } from './nose';
import { CEILING, DOORS, SL95 } from './plan';

const door = DOORS[0];
export const DESK: DeskPlan = {
  nose: NOSE, eye: SL95.eye, floor: 0.82, ledge: 1.34, ceiling: CEILING + 0.12, back: 2.45, right: 0.46,
  panes: [{ s: [-SCREEN.s, SCREEN.s], y: [SCREEN.y[0] + 0.04, SCREEN.y[1] - 0.28] }, { s: [-CORNER.s[1], -CORNER.s[0]], y: CORNER.y }, { s: CORNER.s, y: CORNER.y }, { s: [-BESIDE.s[1], -BESIDE.s[0]], y: BESIDE.y }, { s: [NOSE.round(door.d - door.leaf), NOSE.round(door.d + door.leaf)], y: [0.9, 2.5], open: true }],
  // Two that fold down towards each other: hinged at the lower corners, both swinging up and to the left.
  wipers: [{ s: 0.02, y: 1.36, near: 0.28, far: 0.98 }, { s: 0.72, y: 1.36, near: 0.28, far: 0.98 }], swing: [-1.3, 0.08], mirrors: MIRROR,
  faces: { main: plate(0.1, 1.62, -0.68, 1.02, 0, 0.66, 0.236, ART.main), right: plate(0.5, 1.63, -0.42, 1.05, -0.85, 0.3, 0.225, ART.right), left: plate(-0.4, 1.655, -0.5, 1.25, 0.35, 0.18, 0.252, ART.left) },
  items: items(true),
  colours: { panel: '#26282a', plastic: '#2b2e30', lining: '#c9cdcc', low: '#6d7375', ceiling: '#dfe1de', frame: '#2a2d2f', seat: '#39496a', cushion: '#46587c', knob: '#141516', floor: '#5a5652', ink: '#dfe3e3' },
  button: [0.024, 0.032], rocks: true, scale: 90, square: false,
};
