/** The desk of the SL79: a black one with square coloured buttons and a round dial in a square frame, a short lever with a black ball, and a red seat. Places of single buttons are guessed. */
import { ART, items, plate, type DeskPlan } from '../old/desk';
import { BESIDE, MIRROR, NOSE, SCREEN } from './nose';
import { CEILING, DOORS, FLOOR, SL79 } from './plan';

const door = DOORS[0];
export const DESK: DeskPlan = {
  nose: NOSE, eye: SL79.eye, floor: FLOOR, ledge: 1.5, ceiling: CEILING, back: 2.13, right: 0.14,
  panes: [{ s: [-SCREEN.s, SCREEN.s], y: SCREEN.y }, { s: [-BESIDE.s[1], -BESIDE.s[0]], y: BESIDE.y }, { s: [NOSE.round(door.d - door.leaf), NOSE.round(door.d + door.leaf)], y: [0.95, 2.74], open: true }],
  // Two, hinged under the middle and the right edge of the glass; they sweep to the left, side by side.
  wipers: [{ s: 0, y: 1.5, near: 0.32, far: 0.96 }, { s: 0.78, y: 1.5, near: 0.32, far: 0.96 }], swing: [-1.36, 0.06], mirrors: MIRROR,
  faces: { main: plate(0.11, 1.63, -0.67, 1.0, 0, 0.66, 0.236, ART.main), right: plate(0.5, 1.63, -0.42, 1.05, -0.8, 0.3, 0.225, ART.right), left: plate(-0.4, 1.655, -0.5, 1.25, 0.35, 0.18, 0.252, ART.left) },
  items: items(false),
  colours: { panel: '#1c1e1f', plastic: '#232628', lining: '#d8d8cf', low: '#8b9190', ceiling: '#e9e7de', frame: '#dfe3e4', seat: '#8f2a28', cushion: '#70757a', knob: '#0e0f10', floor: '#5d635f', ink: '#d9dcda' },
  button: [0.026, 0.026], rocks: false, scale: 100, square: true,
};
