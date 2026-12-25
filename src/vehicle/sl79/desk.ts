/**
 * The cab of the SL79, after photographs of number 112, which stands in a tram museum. One sloping black desk: four red lamps,
 * a knob and two instruments on the left, square buttons in colours round a grey stick, two big switches on metal plates
 * on the right, and a padded bar along the front edge. The controller, a short lever with a black ball, stands on a low shelf under
 * the window to the left, with an armrest beside it. What each single button did is mostly guessed.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { at } from '../mesh';
import { WAYS, lamp, plate, put, turn, type DeskPlan, type Partition } from '../old/desk';
import { BESIDE, MIRROR, NOSE, SCREEN } from './nose';
import { CEILING, DOORS, FLOOR, SL79 } from './plan';

const door = DOORS[0], BLACK = '#141617', METAL = '#c3c7c6', GREY = '#8b9598', SMALL = { w: 0.026, h: 0.022 };
/** Top of the shelf, and how far it reaches: from the side wall, and forward and back of the driver. */
const SHELF = 1.6;
/** Grey metal up to the desk's height, and glass above it. Seen only from far off, so where the glass is divided is judged. */
export const PARTITION: Partition = { sill: 1.9, top: 2.82, panes: [[-1.12, -0.44], [-0.36, 0.08]], hex: '#aeb4b2' };
export const DESK: DeskPlan = {
  nose: NOSE, eye: SL79.eye, floor: FLOOR, ledge: 1.5, ceiling: CEILING, back: 2.13, right: 0.14, partition: PARTITION,
  panes: [{ s: [-SCREEN.s, SCREEN.s], y: SCREEN.y }, { s: [-BESIDE.s[1], -BESIDE.s[0]], y: BESIDE.y }, { s: [NOSE.round(door.d - door.leaf), NOSE.round(door.d + door.leaf)], y: [0.95, 2.74], open: true }],
  // Two, hinged under the middle and the right edge of the glass; they sweep to the left, side by side.
  wipers: [{ s: 0, y: 1.5, near: 0.32, far: 0.96 }, { s: 0.78, y: 1.5, near: 0.32, far: 0.96 }], swing: [-1.36, 0.06], mirrors: MIRROR,
  faces: {
    main: plate(0.02, 1.665, -0.64, 0.95, 0, 0.7, 0.235, [0, 0, 1024, 344]),
    shelf: plate(-0.585, SHELF, -0.16, Math.PI / 2, 0, 0.3, 0.72, [0, 350, 160, 384]),
    /** A little box screwed on to the shelf, for what the real tram never had. */
    extra: plate(-0.56, SHELF + 0.045, -0.02, 1.15, 0.8, 0.2, 0.062, [170, 350, 700, 217]),
  },
  // Places as measured on the photograph, in shares of the panel.
  items: [
    lamp('main', 'stop', 0.083, 0.165, 'red', 0.026, 0.018), lamp('main', 'brake', 0.143, 0.165, 'red', 0.026, 0.018), lamp('main', 'doorsLit', 0.203, 0.165, 'red', 0.026, 0.018), lamp('main', 'tcu', 0.263, 0.165, 'red', 0.026, 0.018),
    turn('main', 'dim', 0.085, 0.44, 0),
    put('main', 'fan', 0.065, 0.86, 'blue', SMALL), put('main', 'defrost', 0.125, 0.86, 'blue', SMALL), put('main', 'test', 0.187, 0.86, 'white', SMALL), put('main', 'shutdown', 0.25, 0.86, 'red', SMALL), put('main', 'light', 0.332, 0.86, 'blue'),
    put('main', 'hazard', 0.509, 0.155, 'maroon'), put('main', 'flash', 0.559, 0.215, 'black'), put('main', 'saloon', 0.609, 0.155, 'white'),
    put('main', 'camera', 0.503, 0.332, 'white'), put('main', 'bell', 0.606, 0.332, 'yellow'), lamp('main', 'pointsLit', 0.503, 0.505, 'yellow', 0.026, 0.026), put('main', 'bellFast', 0.606, 0.505, 'black'),
    put('main', 'doorsClose', 0.503, 0.68, 'red'), put('main', 'doorsOpen', 0.59, 0.68, 'green'), lamp('main', 'traction', 0.425, 0.86, 'green', 0.026, 0.026), put('main', 'power', 0.484, 0.86, 'red'), put('main', 'doorsRight', 0.584, 0.86, 'yellow'),
    put('main', 'turnLeft', 0.735, 0.55, 'black'), put('main', 'turnRight', 0.784, 0.55, 'black'), put('main', 'sand', 0.655, 0.83, 'black'), put('main', 'radio', 0.705, 0.83, 'white'), put('main', 'horn', 0.755, 0.83, 'white'),
    put('main', 'wiper', 0.831, 0.19, 'blue'), put('main', 'washer', 0.879, 0.19, 'blue'), put('main', 'pa', 0.928, 0.19, 'white'), put('main', 'blind', 0.974, 0.19, 'white'),
    turn('main', 'lights', 0.854, 0.64, 0.05), turn('main', 'key', 0.94, 0.64, 0.058),
    put('extra', 'pointsLeft', 0.1, 0.42, 'yellow'), put('extra', 'pointsRight', 0.3, 0.42, 'yellow'), put('extra', 'auto', 0.5, 0.42, 'blue'), put('extra', 'sound', 0.7, 0.42, 'white'), put('extra', 'boost', 0.9, 0.42, 'orange'),
  ],
  gauges: [{ show: 'pull', look: 'dial', face: 'main', u: 0.222, v: 0.48, w: 0.074, h: 0.074 }, { show: 'speed', look: 'dial', face: 'main', u: 0.382, v: 0.395, w: 0.12, h: 0.12 }],
  // The grey stick is the door switch: up the doors are off, in the middle passengers open them, down all open.
  sticks: [{ id: 'doors', face: 'main', u: 0.664, v: 0.55, tall: 0.085, boot: '#8f8f86', ways: WAYS.doors, keeps: 'doors' }],
  pivot: new THREE.Vector3(-0.5, SHELF + 0.008, -0.4), neutral: { face: 'shelf', u: 0.92, v: 0.167 }, stop: { face: 'shelf', u: 0.9, v: 0.045, r: 0.018 },
  added: { m: at(-0.5, 1.93, -0.66, 0, 0.66).multiply(at(0, 0, 0, -0.12)), w: 0.22, h: 0.1375 },
  stands: [[0.3, SHELF - 0.07 - FLOOR, 0.62, GREY, -0.6, (SHELF - 0.07 + FLOOR) / 2, -0.12], [0.72, 0.12, 0.1, BLACK, 0.02, 1.56, -0.74]],
  print(on, c, word) {
    { // the blank plate beside the buttons, and a lock
      const [x, y, px] = on('main', 0.728, 0.21); c.strokeStyle = '#0b0c0d'; c.lineWidth = 2; c.strokeRect(x - 0.055 * px, y - 0.026 * px, 0.11 * px, 0.052 * px); c.strokeStyle = 'rgb(255 255 255 / .14)'; c.strokeRect(x - 0.055 * px + 2, y - 0.026 * px + 2, 0.11 * px, 0.052 * px);
      const [lx, ly] = on('main', 0.905, 0.41); c.fillStyle = METAL; c.beginPath(); c.ellipse(lx, ly, 0.013 * px, 0.008 * px, 0, 0, 7); c.fill();
    }
    { // two round holes, a row of small knobs, and the marks along the slot
      for (const [u, v] of [[0.3, 0.3], [0.62, 0.3]]) { const [x, y, px] = on('shelf', u, v); c.fillStyle = '#08090a'; c.beginPath(); c.arc(x, y, 0.028 * px, 0, 7); c.fill(); }
      const [x, y, px] = on('shelf', 0.783, 0.167); c.fillStyle = '#060707'; c.fillRect(x - 0.006 * px, y - 0.075 * px, 0.012 * px, 0.15 * px);
      for (const [t, d] of [['+', -0.07], ['0', 0], ['–', 0.07]] as const) word(t, x + 0.032 * px, y + d * px, 0.02 * px);
    }
  },
  furnish(to, p) {
    const round = (w: number, h: number, d: number, hex: string, m: THREE.Matrix4, r = 0.012) => to.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), hex, m), main = p.faces.main.m;
    // Under the shelf a cupboard of grey metal, with two locks; on the shelf small knobs, and over it a sheet of paper on the wall.
    to.box(0.004, SHELF - 0.2 - FLOOR, 0.004, BLACK, -0.449, (SHELF - 0.2 + FLOOR) / 2, -0.12);
    for (const z of [-0.36, -0.2]) to.add(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 14), BLACK, at(-0.447, 1.46, z, 0, 0, Math.PI / 2)).add(new THREE.CylinderGeometry(0.007, 0.007, 0.01, 10), METAL, at(-0.446, 1.46, z, 0, 0, Math.PI / 2));
    for (const [i, hex] of ['#c5291f', METAL, '#c5291f', METAL, METAL].entries()) to.add(new THREE.CylinderGeometry(0.006, 0.007, 0.016, 10), hex, at(-0.66 + (i % 2) * 0.03, SHELF + 0.008, 0.08 + i * 0.026));
    to.add(new THREE.BoxGeometry(0.002, 0.12, 0.1), '#f0f0ea', at(-0.765, 1.665, -0.2)); for (let i = 0; i < 5; i++) to.add(new THREE.BoxGeometry(0.0015, 0.003, 0.07 - (i % 2) * 0.02), '#8d9294', at(-0.763, 1.7 - i * 0.015, -0.2));
    // The armrest, on a hinge at the seat's side.
    round(0.085, 0.05, 0.36, BLACK, at(-0.375, 1.66, 0.12), 0.022); to.rod([-0.375, 1.64, 0.2], [-0.25, 1.42, 0.28], 0.014, BLACK, 8);
    // The desk: its sides, the padded bar along the front edge, the sloping underside, two legs, and the plate for the feet.
    for (const s of [-1, 1]) round(0.018, 0.275, 0.1, '#191b1c', main.clone().multiply(at(s * 0.366, 0, -0.045)), 0.006);
    round(0.74, 0.03, 0.09, '#191b1c', main.clone().multiply(at(0, 0.13, -0.03)), 0.012);
    to.add(new THREE.CapsuleGeometry(0.02, 0.5, 5, 12).rotateZ(Math.PI / 2), '#26282a', main.clone().multiply(at(-0.03, -0.152, 0.006)));
    for (const x of [-0.26, 0.26]) to.rod([x, 1.53, -0.6], [x * 1.05, FLOOR, -0.66], 0.026, GREY, 8);
    to.add(new THREE.BoxGeometry(0.6, 0.02, 0.3), '#a9afaf', at(0.04, FLOOR + 0.13, -0.6, 0.62)); for (let i = 0; i < 6; i++) for (let j = 0; j < 12; j++) to.add(new THREE.BoxGeometry(0.02, 0.004, 0.005), '#c9cecd', at(0.04 - 0.27 + j * 0.049, FLOOR + 0.13 + (2.5 - i) * -0.026 + 0.012, -0.6 + (i - 2.5) * 0.04, 0.62, (i + j) % 2 ? 0.7 : -0.7));
    // To the right a low black box with bolts, where the ticket machine stood.
    round(0.13, 1.42 - FLOOR, 0.42, '#1a1c1d', at(0.49, (1.42 + FLOOR) / 2, -0.4), 0.012); round(0.11, 0.07, 0.2, '#232628', at(0.49, 1.45, -0.42), 0.01); for (const z of [-0.56, -0.24]) to.add(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 6), METAL, at(0.49, 1.424, z));
    // On the pillar to the left: the radio above the small screen, its handset, and a microphone on a bent stalk.
    const post = p.added!.m; // this desk has one
    round(0.17, 0.06, 0.035, BLACK, post.clone().multiply(at(0.01, 0.125, -0.012)), 0.008); to.add(new THREE.BoxGeometry(0.07, 0.036, 0.002), '#b9c4dc', post.clone().multiply(at(-0.03, 0.125, 0.0065)));
    for (let i = 0; i < 12; i++) to.add(new THREE.BoxGeometry(0.009, 0.007, 0.003), '#4d5357', post.clone().multiply(at(0.03 + (i % 4) * 0.0135, 0.142 - Math.floor(i / 4) * 0.0135, 0.0065)));
    round(0.045, 0.17, 0.035, '#1b1d1e', post.clone().multiply(at(0.16, 0.2, -0.05, 0, 0, 0.1)), 0.014); to.rod([-0.6, 1.5, -0.78], [-0.56, 2.3, -0.8], 0.016, BLACK, 8).rod([-0.57, 1.9, -0.78], [-0.52, 1.92, -0.69], 0.012, BLACK, 6);
    to.rod([-0.36, 1.6, -0.78], [-0.36, 2.02, -0.8], 0.006, BLACK, 6).rod([-0.36, 2.02, -0.8], [-0.33, 2.08, -0.76], 0.006, BLACK, 6).add(new THREE.SphereGeometry(0.014, 10, 8), BLACK, at(-0.325, 2.085, -0.755));
  },
  colours: { panel: '#2a2f32', plastic: '#303437', lining: '#d8d8cf', low: '#34393c', ceiling: '#e9e7de', frame: '#dfe3e4', seat: '#9d1f2c', cushion: '#6e6763', stripe: '#b3202f', knob: '#0e0f10', floor: '#3c3f3c', ink: '#d9dcda' },
  button: [0.027, 0.027], rocks: false, scale: 100,
};
