/**
 * The small desk at the back of the SL79, for shunting it back from there: the rear end has no cab, only this, in the corner behind
 * the single door, under the rear window. Two panels side by side on a grey box. On the left one a key and the controller, a big black
 * knob in an upright slot, power away from the driver and brake towards; on the right one a speedometer in a square frame with a
 * column of buttons beside it, and four columns of square buttons in colours, with a loudspeaker at the foot. The layout is as the
 * real one's; the size of each part, and what the buttons that are not obvious did, are guessed.
 *
 * Everything is in the frame of this desk, as in desk.ts: x to the right and y up for whoever stands here looking out of the rear
 * window, and z back from there. The rear end has the same shape as the front, so the same nose serves for its window.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { at } from '../mesh';
import { lamp, plate, put, spot, turn, type DeskPlan } from '../old/desk';
import { LINE } from './model';
import { NOSE, PANE, SCREEN } from './nose';
import { CEILING, FLOOR, LENGTH, SHUNT } from './plan';

const BOX = '#5d6569', METAL = '#c3c7c6', BLACK = '#141617';
/** The eye, as the nose has it: to the left of the middle here is the side the door is on. */
const EYE = [-SHUNT[0], LENGTH - SHUNT[1]] as const;
/** Both panels slope back so far from upright; the left one is turned a little towards the driver. */
const BACK = 0.9, YAW = 0.3;
/** Columns and rows of the buttons on the right panel, in shares of it. */
const COL = [0.085, 0.576, 0.691, 0.806, 0.921], ROW = [0.143, 0.324, 0.505, 0.686, 0.867];
const LAMP = 0.026;
const lever = plate(-0.22, 1.6, -0.61, BACK, YAW, 0.14, 0.21, [540, 0, 224, 336]);

export const SHUNT_DESK: DeskPlan = {
  nose: NOSE, eye: EYE, floor: FLOOR, ledge: 1.5, ceiling: CEILING, back: 2.2, right: 0, bare: true,
  // The rear window, and the small one beside the door.
  panes: [{ s: [-SCREEN.s, SCREEN.s], y: SCREEN.y }, { s: [-NOSE.round(0.66), -NOSE.round(0.35)], y: PANE }],
  // The rear window's wiper is not worked from here.
  wipers: [], swing: [-1, 1], mirrors: [],
  faces: { lever, panel: plate(0.03, 1.6, -0.63, BACK, 0, 0.33, 0.21, [0, 0, 528, 336]) },
  items: [
    turn('lever', 'key', 0.28, 0.22, 0),
    put('panel', 'power', COL[0], ROW[0], 'red'), put('panel', 'doorsClose', COL[0], ROW[1], 'red'), put('panel', 'saloon', COL[0], ROW[2], 'white'), put('panel', 'turnLeft', COL[0], ROW[3], 'blue'),
    put('panel', 'light', COL[1], ROW[0], 'blue'), put('panel', 'fan', COL[1], ROW[1], 'blue'), put('panel', 'test', COL[1], ROW[2], 'white'), put('panel', 'turnRight', COL[1], ROW[3], 'blue'),
    put('panel', 'hazard', COL[2], ROW[0], 'red'), lamp('panel', 'tcu', COL[2], ROW[1], 'white', LAMP, LAMP), lamp('panel', 'brake', COL[2], ROW[2], 'red', LAMP, LAMP), put('panel', 'bell', COL[2], ROW[3], 'white'),
    lamp('panel', 'stop', COL[3], ROW[0], 'yellow', LAMP, LAMP), lamp('panel', 'doorsLit', COL[3], ROW[1], 'yellow', LAMP, LAMP), put('panel', 'doorsOpen', COL[3], ROW[2], 'yellow'), lamp('panel', 'traction', COL[3], ROW[3], 'green', LAMP, LAMP), put('panel', 'doorsLeft', COL[3], ROW[4], 'yellow'),
    put('panel', 'sand', COL[4], ROW[0], 'white'), put('panel', 'defrost', COL[4], ROW[1], 'blue'), put('panel', 'horn', COL[4], ROW[2], 'white'),
  ],
  gauges: [{ show: 'speed', look: 'dial', face: 'panel', u: 0.318, v: 0.4, w: 0.1, h: 0.1 }],
  sticks: [],
  // The controller stands out of its panel, so it leans as the panel does.
  pivot: new THREE.Vector3().setFromMatrixPosition(spot(lever, 0.66, 0.5, -0.02)), tilt: [Math.PI / 2 - BACK, YAW], knob: { r: 0.024, reach: 0.068 },
  neutral: { face: 'lever', u: 0.9, v: 0.5 }, stop: { face: 'lever', u: 0.28, v: 0.78, r: 0.017 },
  // The box both stand on, in the corner, and what fills it out behind them.
  stands: [[0.49, 0.59, 0.28, BOX, -0.045, (1.47 + FLOOR) / 2, -0.75], [0.47, 0.13, 0.17, BOX, -0.045, 1.535, -0.8]],
  print(on, c, word) {
    { // the slot, with power at the far end and brake at the near one
      const [x, y, px] = on('lever', 0.66, 0.5); c.fillStyle = '#060707'; c.fillRect(x - 0.008 * px, y - 0.065 * px, 0.016 * px, 0.13 * px);
      for (const [t, d] of [['+', -0.055], ['0', 0], ['–', 0.055]] as const) word(t, x + 0.033 * px, y + d * px, 0.02 * px);
    }
    { const [x, y, px] = on('lever', 0.28, 0.22); c.fillStyle = METAL; c.beginPath(); c.arc(x, y, 0.021 * px, 0, 7); c.fill(); }
    { // the loudspeaker
      const [x, y, px] = on('panel', COL[4], ROW[4]), r = 0.014 * px; c.fillStyle = '#0b0c0d'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      c.fillStyle = '#3a3f42'; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (Math.hypot(i, j) < 3.2) { c.beginPath(); c.arc(x + i * r * 0.27, y + j * r * 0.27, r * 0.08, 0, 7); c.fill(); }
    }
  },
  furnish(to, p) {
    const round = (w: number, h: number, d: number, hex: string, m: THREE.Matrix4, r = 0.01) => to.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), hex, m);
    // A ring round the loudspeaker, and a lip along the front of the box.
    to.add(new THREE.TorusGeometry(0.0155, 0.0025, 6, 24), BLACK, spot(p.faces.panel, COL[4], ROW[4], 0.002));
    round(0.5, 0.025, 0.03, '#4a5155', at(-0.045, 1.46, -0.6));
    // Hinges and a lock on the front of the box, which opens for the fuses behind.
    for (const y of [1.0, 1.36]) to.box(0.012, 0.05, 0.008, METAL, -0.27, y, -0.607);
    to.add(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 12), METAL, at(0.17, 1.3, -0.606, Math.PI / 2));
  },
  colours: { panel: '#2a2f32', plastic: '#1d2022', lining: '#d8d8cf', low: '#23272a', ceiling: '#e9e7de', frame: '#dfe3e4', seat: '#9d1f2c', cushion: '#6e6763', knob: '#0e0f10', floor: '#3c3f3c', ink: '#d9dcda' },
  button: [0.026, 0.026], rocks: false, scale: 40,
};
/** The first coat had a smaller rear window, above its cream line. */
export const SHUNT_DESK_FIRST: DeskPlan = { ...SHUNT_DESK, panes: [{ s: [-SCREEN.s, SCREEN.s], y: [LINE[1], SCREEN.y[1]] }, SHUNT_DESK.panes[1]] };
