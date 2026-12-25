/**
 * The cab of the SL95, after a photograph taken from behind the driver and plans of its panels. Three desks wrap round the seat.
 * Right ahead a panel that faces the driver: a row of small lamps along the top, a round speedometer, two grids of door lamps,
 * and a screen with the stops ahead. To the left a quarter-round console: on its flat shelf the direction slider, the key and
 * the controller lever with its big ball; on its raised part a block of square buttons, two knobs, a pad for the mirrors and
 * two square meters; on the side wall below, the air gauge. To the right a quarter-round console that slopes to the driver:
 * rows of black buttons, the red mushroom, the indicator lever and the points button, with a long handle sticking out of its
 * side, and behind it the tray with the ticket machine. Under the middle three pedals: sand, dead man and the bell.
 * What most single buttons do in the game is guessed from their places; the ones with nothing to do here are plain caps.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { at } from '../mesh';
import { WAYS, lamp, plate, put, spot, turn, type DeskPlan, type Partition } from '../old/desk';
import { BESIDE, CORNER, MIRROR, NOSE, SCREEN } from './nose';
import { CEILING, DOORS, SL95 } from './plan';

const door = DOORS[0], FLOOR = 0.82, BLACK = '#141516', GREY = '#7d8386', SHELF = 1.57, LAMP = [0.026, 0.02] as const, ROUND = { round: true };
/** The middle panel, and the stop screen let into its right half: as wide as the radio's picture is. */
const MIDDLE = plate(0, 1.6, -0.76, 0.62, 0, 0.56, 0.2, [0, 0, 700, 250]), SCREEN_AT = { u: 0.74, v: 0.6, w: 0.19 };
/** Places along the top row of lamps, from the left. Some are only printed (see print). */
const TOP = (i: number) => 0.05 + i * 0.06;
/** Plain caps where the real desks have something that does nothing in the game: face, u, v. */
const BLANK: readonly (readonly [string, number, number])[] = [
  ['left', 0.585, 0.34], ['left', 0.755, 0.34], ['left', 0.925, 0.34], ['left', 0.67, 0.52], ['left', 0.755, 0.52], ['left', 0.84, 0.52],
  ['right', 0.44, 0.2], ['right', 0.54, 0.2],
];
/** The key switch for the left doors, which is no use without doors on that side being let go from the lever. */
const LOCK = { face: 'right', u: 0.22, v: 0.2 };

/** Dark grey, with glass from the head of the seats up, and a door beside the gangway that has the same, as a photograph from the saloon shows. */
export const PARTITION: Partition = { sill: 1.68, top: 2.5, panes: [[-1.16, -0.3], [-0.15, 0.33]], door: [-0.22, 0.4], hex: '#555e65', drop: 0.12 };

export const DESK: DeskPlan = {
  nose: NOSE, eye: SL95.eye, floor: FLOOR, ledge: 1.34, ceiling: CEILING + 0.12, back: 2.45, right: 0.46, partition: PARTITION,
  panes: [{ s: [-SCREEN.s, SCREEN.s], y: [SCREEN.y[0] + 0.04, SCREEN.y[1] - 0.28] }, { s: [-CORNER.s[1], -CORNER.s[0]], y: CORNER.y }, { s: CORNER.s, y: CORNER.y }, { s: [-BESIDE.s[1], -BESIDE.s[0]], y: BESIDE.y }, { s: [NOSE.round(door.d - door.leaf), NOSE.round(door.d + door.leaf)], y: [0.9, 2.5], open: true }],
  // Two that fold down towards each other: hinged at the lower corners, both swinging up and to the left.
  wipers: [{ s: 0.02, y: 1.36, near: 0.28, far: 0.98 }, { s: 0.72, y: 1.36, near: 0.28, far: 0.98 }], swing: [-1.3, 0.08], mirrors: MIRROR,
  faces: {
    middle: MIDDLE,
    /** The raised part of the left console, sloping to the driver, and its flat shelf with the lever. */
    left: plate(-0.5, 1.665, -0.6, 0.9, 0.45, 0.38, 0.24, [0, 256, 456, 288]),
    shelf: plate(-0.68, SHELF, -0.13, Math.PI / 2, 0, 0.4, 0.7, [900, 230, 120, 210]),
    /** The right console's top, turned to the driver and lower than the middle. */
    right: plate(0.46, 1.6, -0.47, 0.95, -0.6, 0.36, 0.26, [462, 256, 432, 312]),
    /** The side of the cupboard under the shelf, with the air gauge. */
    side: plate(-0.478, 1.2, -0.16, 0, Math.PI / 2, 0.16, 0.2, [900, 60, 120, 150]),
    /** On the ticket machine, for what the real tram never had. */
    ticket: plate(0.64, 1.66, -0.12, 0.75, -1.05, 0.18, 0.07, [900, 0, 120, 47]),
    /** The plate on the floor that the pedals stand on. */
    pedals: plate(0.11, FLOOR + 0.065, -0.42, Math.PI / 2 - 0.25, 0, 0.5, 0.14, [0, 556, 450, 126]),
  },
  items: [
    // Along the top of the middle panel: indicators at both ends, the doors that are let go inside them, then what goes wrong and what is ready.
    lamp('middle', 'turnLeft', TOP(0), 0.13, 'green', ...LAMP), lamp('middle', 'doorsLeft', TOP(1), 0.13, 'yellow', ...LAMP), lamp('middle', 'dead', TOP(2), 0.13, 'red', ...LAMP), lamp('middle', 'tcu', TOP(4), 0.13, 'yellow', ...LAMP),
    lamp('middle', 'brake', TOP(8), 0.13, 'red', ...LAMP), lamp('middle', 'pointsLit', TOP(9), 0.13, 'white', ...LAMP), lamp('middle', 'high', TOP(10), 0.13, 'blue', ...LAMP), lamp('middle', 'traction', TOP(11), 0.13, 'green', ...LAMP),
    lamp('middle', 'stop', TOP(12), 0.13, 'yellow', ...LAMP), lamp('middle', 'doorsRight', TOP(14), 0.13, 'yellow', ...LAMP), lamp('middle', 'turnRight', TOP(15), 0.13, 'green', ...LAMP),
    lamp('middle', 'doorsLit', 0.345, 0.84, 'yellow', 0.04, 0.022), lamp('middle', 'sos', 0.465, 0.84, 'red', 0.04, 0.022),
    // The left console: a block of twelve, four below it, two knobs, and along the foot the door lever.
    ...(['test', 'intercom', 'lights', 'light', 'defrost', 'fan'] as const).map((id, i) => put('left', id, 0.5 + i * 0.085, 0.16, id === 'test' ? 'white' : 'black')),
    put('left', 'power', 0.5, 0.34, 'red'), put('left', 'hazard', 0.67, 0.34, 'red'), put('left', 'saloon', 0.84, 0.34, 'black'), put('left', 'blind', 0.585, 0.52, 'black'),
    turn('left', 'dim', 0.17, 0.3, 0), turn('left', 'leftKey', 0.66, 0.8, 0.04),
    // The right console, by rows: brake and doors, then wipers, speakers and radio, then lights, the two levers and the doors again.
    put('right', 'park', 0.1, 0.2, 'black'), turn('right', 'doorLever', 0.74, 0.8, 0.044), put('right', 'doorsOpen', 0.34, 0.2, 'black'),
    ...(['wiper', 'washer', 'outside', 'doorsClose', 'bellFast', 'radio', 'steps'] as const).map((id, i) => put('right', id, 0.1 + i * 0.1, 0.5, 'black')),
    put('right', 'horn', 0.07, 0.82, 'white', ROUND), put('right', 'flash', 0.17, 0.8, 'black'), put('right', 'pa', 0.6, 0.8, 'black'), put('right', 'door1', 0.89, 0.8, 'white', { ...ROUND, w: 0.03, h: 0.03 }),
    // On the shelf, beside the direction slider, the key that wakes the desk.
    turn('shelf', 'key', 0.3, 0.32, 0),
    // The bell and the sand are under the feet.
    put('pedals', 'sand', 0.1, 0.5, 'black', { w: 0.06, h: 0.1 }), put('pedals', 'bell', 0.92, 0.5, 'black', { w: 0.06, h: 0.1 }),
    put('ticket', 'auto', 0.14, 0.45, 'blue'), put('ticket', 'sound', 0.38, 0.45, 'white'), put('ticket', 'boost', 0.62, 0.45, 'orange'), put('ticket', 'shutdown', 0.86, 0.45, 'black'),
  ],
  gauges: [
    { show: 'speed', look: 'dial', face: 'middle', u: 0.14, v: 0.6, w: 0.115, h: 0.115, round: true },
    { show: 'pull', look: 'meter', face: 'left', u: 0.26, v: 0.78, w: 0.062, h: 0.062 }, { show: 'volt', look: 'meter', face: 'left', u: 0.46, v: 0.78, w: 0.062, h: 0.062 },
    { show: 'press', look: 'dial', face: 'side', u: 0.5, v: 0.36, w: 0.085, h: 0.085, round: true },
  ],
  sticks: [
    { id: 'turning', face: 'right', u: 0.3, v: 0.8, tall: 0.06, boot: '#1a1c1d', ways: WAYS.turn, keeps: 'turn' }, { id: 'points', face: 'right', u: 0.45, v: 0.8, tall: 0.045, boot: '#1a1c1d', ways: WAYS.points },
    { id: 'mirrors', face: 'left', u: 0.09, v: 0.78, tall: 0.04, boot: '#1a1c1d', ways: WAYS.camera },
  ],
  pivot: new THREE.Vector3(-0.6, SHELF + 0.008, -0.33), neutral: { face: 'shelf', u: 0.87, v: 0.215 }, stop: { face: 'right', u: 0.8, v: 0.24, r: 0.024 },
  added: { m: spot(MIDDLE, SCREEN_AT.u, SCREEN_AT.v, 0.012), w: SCREEN_AT.w, h: SCREEN_AT.w / 1.6 },
  // The cupboard under the shelf, the front under the middle panel, and the bodies of the two consoles.
  stands: [[0.4, SHELF - 0.07 - FLOOR, 0.64, '#2c2f31', -0.69, (SHELF - 0.07 + FLOOR) / 2, -0.12], [1.25, 0.46, 0.04, '#1b1d1e', -0.18, 1.3, -0.82], [0.8, 0.3, 0.12, '#1b1d1e', 0, 1.36, -0.77], [0.3, 1.5 - FLOOR, 0.16, '#1b1d1e', -0.5, (1.5 + FLOOR) / 2, -0.64], [0.24, 0.56, 0.2, '#1b1d1e', 0.47, 1.14, -0.52]],
  print(on, c, word) {
    const px = (f: string) => on(f, 0, 0)[2], box = (f: string, u: number, v: number, w: number, h: number, fill: string, edge?: string) => { const [x, y, k] = on(f, u, v); c.fillStyle = fill; c.fillRect(x - (w * k) / 2, y - (h * k) / 2, w * k, h * k); if (edge) { c.strokeStyle = edge; c.lineWidth = 2; c.strokeRect(x - (w * k) / 2, y - (h * k) / 2, w * k, h * k); } };
    // The middle panel: a darker strip for the lamps, cut into groups; the lamps that only show what the game has not got.
    { const [x, y, k] = on('middle', 0.5, 0.13); c.fillStyle = '#121415'; c.fillRect(x - 0.27 * k, y - 0.022 * k, 0.54 * k, 0.044 * k); }
    for (const [a, b] of [[0, 1], [2, 3], [4, 5], [6, 7], [8, 9], [10, 11], [12, 13], [14, 15]]) box('middle', (TOP(a) + TOP(b)) / 2, 0.13, 0.064, 0.036, 'rgb(0 0 0 / 0)', '#3a3f42');
    const dim = (i: number, fill: string, draw: (x: number, y: number, k: number) => void) => { box('middle', TOP(i), 0.13, LAMP[0], LAMP[1], fill, '#08090a'); const [x, y, k] = on('middle', TOP(i), 0.13); c.strokeStyle = c.fillStyle = '#e6e9e8'; c.lineWidth = 1.5; draw(x, y, k); };
    dim(3, '#3b2f12', (x, y, k) => { c.beginPath(); c.moveTo(x - 0.008 * k, y - 0.006 * k); c.lineTo(x + 0.008 * k, y + 0.006 * k); c.moveTo(x + 0.008 * k, y - 0.006 * k); c.lineTo(x - 0.008 * k, y + 0.006 * k); c.stroke(); });
    dim(5, '#16325a', (x, y, k) => { c.beginPath(); c.arc(x, y + 0.002 * k, 0.005 * k, 0, 7); c.stroke(); c.beginPath(); c.arc(x - 0.001 * k, y - 0.0065 * k, 0.0017 * k, 0, 7); c.fill(); });
    dim(13, '#3b2f12', (x, y, k) => { c.strokeRect(x - 0.006 * k, y - 0.005 * k, 0.012 * k, 0.006 * k); for (const d of [-0.004, 0.004]) { c.beginPath(); c.arc(x + d * k, y + 0.0045 * k, 0.0018 * k, 0, 7); c.fill(); } });
    { // the warning triangle, as wide as two lamps
      box('middle', (TOP(6) + TOP(7)) / 2, 0.13, 0.054, LAMP[1], '#cfd3d2', '#08090a'); const [x, y, k] = on('middle', (TOP(6) + TOP(7)) / 2, 0.13);
      c.strokeStyle = '#111'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - 0.0075 * k); c.lineTo(x + 0.008 * k, y + 0.0065 * k); c.lineTo(x - 0.008 * k, y + 0.0065 * k); c.closePath(); c.stroke();
    }
    // Two grids of door lamps, the right one for doors that are shut off.
    for (const [u0, cross] of [[0.32, false], [0.44, true]] as const) {
      box('middle', u0 + 0.025, 0.5, 0.044, 0.088, '#151718', '#3a3f42');
      for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
        box('middle', u0 + i * 0.05, 0.38 + j * 0.12, 0.018, 0.018, cross ? '#2a2c2e' : '#4a3f16', '#08090a');
        if (cross) { const [x, y, k] = on('middle', u0 + i * 0.05, 0.38 + j * 0.12); c.strokeStyle = '#8d9294'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - 0.008 * k, y - 0.008 * k); c.lineTo(x + 0.008 * k, y + 0.008 * k); c.moveTo(x + 0.008 * k, y - 0.008 * k); c.lineTo(x - 0.008 * k, y + 0.008 * k); c.stroke(); }
      }
    }
    // The left console: a frame round the block of buttons, the pad for the mirrors with its arrows, and marks at the door lever.
    box('left', 0.712, 0.25, 0.185, 0.1, 'rgb(0 0 0 / 0)', '#3a3f42');
    { const [x, y, k] = on('left', 0.09, 0.78); c.fillStyle = '#121415'; c.fillRect(x - 0.03 * k, y - 0.03 * k, 0.06 * k, 0.06 * k); c.fillStyle = '#c9cdcc';
      for (const a of [0, 1, 2, 3]) { c.save(); c.translate(x, y); c.rotate((a * Math.PI) / 2); c.beginPath(); c.moveTo(0, -0.026 * k); c.lineTo(0.007 * k, -0.017 * k); c.lineTo(-0.007 * k, -0.017 * k); c.fill(); c.restore(); } }
    { const [x, y, k] = on('left', 0.66, 0.8); for (const [a, s] of [[-0.9, '0'], [0, '1'], [0.9, '2']] as const) word(s, x + Math.sin(a) * 0.033 * k, y - Math.cos(a) * 0.033 * k, 0.011 * k); }
    // The right console: a plate round the indicator lever, a round boss under the points lever, and marks at the door lever.
    box('right', 0.3, 0.8, 0.05, 0.05, '#121415', '#3a3f42'); { const [x, y, k] = on('right', 0.3, 0.8); word('V', x - 0.019 * k, y + 0.018 * k, 0.009 * k); word('H', x + 0.019 * k, y + 0.018 * k, 0.009 * k); }
    { const [x, y, k] = on('right', 0.45, 0.8); c.fillStyle = '#121415'; c.beginPath(); c.arc(x, y, 0.024 * k, 0, 7); c.fill(); c.strokeStyle = '#3a3f42'; c.lineWidth = 2; c.stroke(); }
    { const [x, y, k] = on('right', 0.74, 0.8); for (const [a, s] of [[-0.9, '0'], [0, '1'], [0.9, '2']] as const) word(s, x + Math.sin(a) * 0.035 * k, y - Math.cos(a) * 0.035 * k, 0.011 * k); }
    // The shelf: the slot of the direction slider with its four places, and along the lever's slot how far it is.
    { const [x, y, k] = on('shelf', 0.15, 0.42); c.fillStyle = '#050606'; c.fillRect(x - 0.006 * k, y - 0.07 * k, 0.012 * k, 0.14 * k); for (const [d, s] of [[-0.06, 'F'], [-0.02, '1'], [0.02, '0'], [0.06, 'B']] as const) word(s, x - 0.024 * k, y + d * k, 0.016 * k); }
    const [x, y, k] = on('shelf', 0.7, 0.215), line = (...p: number[]) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(x + p[i] * k, y + p[i + 1] * k); c.stroke(); };
    c.fillStyle = '#050606'; c.fillRect(x - 0.006 * k, y - 0.1 * k, 0.012 * k, 0.2 * k); c.strokeStyle = '#e9ecea'; c.lineWidth = 2;
    for (const s of [-1, 1]) { line(0.022, s * 0.015, 0.022, s * 0.085); line(0.022, s * 0.085, 0.042, s * 0.085); line(0.022, s * 0.06, 0.034, s * 0.06); }
    word('KJØR', x + 0.085 * k, y - 0.09 * k, 0.017 * k); word('BREMS', x + 0.085 * k, y + 0.09 * k, 0.017 * k); word('0', x + 0.034 * k, y, 0.018 * k);
    // Ribs of rubber on the plate under the feet.
    { const [x0, y0] = on('pedals', 0, 0), k = px('pedals'); c.fillStyle = '#2a2c2d'; for (let i = 0; i < 18; i++) c.fillRect(x0 + (0.02 + i * 0.026) * k, y0 + 0.012 * k, 0.012 * k, 0.116 * k); }
  },
  furnish(to, p) {
    const round = (w: number, h: number, d: number, hex: string, m: THREE.Matrix4, r = 0.012) => to.add(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), hex, m);
    const on = (face: string, u: number, v: number, out = 0) => spot(p.faces[face], u, v, out), V = (m: THREE.Matrix4, x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(m).toArray() as [number, number, number];
    /** A solid under a sloping top, from the side: points (z, y) in the frame of `m`, `w` across. */
    const wedge = (m: THREE.Matrix4, w: number, outline: [number, number][], hex: string) => to.add(new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(-z, y))), { depth: w, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -w / 2).rotateY(Math.PI / 2), hex, m);
    /** A lighter rim round a panel, as on the real desks. */
    const rim = (face: string, t = 0.014) => { const f = p.faces[face]; for (const [x, y, w, h] of [[0, f.h / 2 + 0.008 + t / 2, f.w + 0.016 + 2 * t, t], [0, -f.h / 2 - 0.008 - t / 2, f.w + 0.016 + 2 * t, t], [f.w / 2 + 0.008 + t / 2, 0, t, f.h + 0.016], [-f.w / 2 - 0.008 - t / 2, 0, t, f.h + 0.016]]) round(w, h, 0.02, GREY, f.m.clone().multiply(at(x, y, -0.012)), 0.004); };
    // The middle panel sits in a box with a hood over it; the right console's top has a grey rim.
    const mid = p.faces.middle.m; round(0.62, 0.03, 0.11, '#5d6366', mid.clone().multiply(at(0, 0.118, 0.01)), 0.01);
    for (const s of [-1, 1]) round(0.03, 0.26, 0.12, '#5d6366', mid.clone().multiply(at(s * 0.296, 0, -0.02)), 0.01);
    rim('right');
    // The bodies under the two consoles: the left one down to the shelf, the right one to the floor with room for the right foot.
    wedge(at(-0.5, 0, -0.6, 0, 0.45), 0.4, [[0.095, 1.575], [-0.095, 1.725], [-0.16, 1.7], [-0.16, 1.3], [0.095, 1.3]], '#202325');
    wedge(at(0.46, 0, -0.47, 0, -0.6).multiply(at(0.025, 0, 0)), 0.43, [[0.11, 1.505], [-0.12, 1.665], [-0.24, 1.6], [-0.24, FLOOR], [0, FLOOR], [0, 1.3], [0.11, 1.38]], '#202325');
    // Out of the right console's side the long handle, bent down at the end, with the dead man's button on top.
    const R = at(0.46, 0, -0.47, 0, -0.6), a = V(R, -0.17, 1.46, 0.0), b = V(R, -0.21, 1.49, 0.3), e = V(R, -0.22, 1.41, 0.35);
    to.rod(a, b, 0.012, BLACK, 10).rod(b, e, 0.019, BLACK, 12).add(new THREE.SphereGeometry(0.019, 12, 8), BLACK, at(...e)).add(new THREE.CylinderGeometry(0.009, 0.009, 0.01, 12), '#2c3033', at(b[0], b[1] + 0.017, b[2]));
    round(0.05, 0.06, 0.05, '#25282a', at(...a, 0, -0.6), 0.01);
    // Plain caps for the buttons that do nothing here, two knobs, and the red button under the air gauge.
    for (const [face, u, v] of BLANK) { const m = on(face, u, v); to.add(new THREE.BoxGeometry(0.031, 0.031, 0.006), '#0c0d0e', m.clone().multiply(at(0, 0, 0.003))).add(new RoundedBoxGeometry(0.024, 0.024, 0.012, 2, 0.002), '#25282a', m.clone().multiply(at(0, 0, 0.006))); }
    to.add(new THREE.CylinderGeometry(0.0145, 0.0155, 0.02, 20), BLACK, on('left', 0.29, 0.3, 0.01).multiply(at(0, 0, 0, Math.PI / 2)));
    to.add(new THREE.CylinderGeometry(0.015, 0.015, 0.012, 18), '#5c5f61', on('left', 0.84, 0.8, 0.006).multiply(at(0, 0, 0, Math.PI / 2))).add(new THREE.CylinderGeometry(0.012, 0.013, 0.012, 18), '#25282a', on('left', 0.84, 0.8, 0.014).multiply(at(0, 0, 0, Math.PI / 2)));
    { const m = on(LOCK.face, LOCK.u, LOCK.v); to.add(new THREE.BoxGeometry(0.034, 0.034, 0.003), '#c3c7c6', m.clone().multiply(at(0, 0, 0.002))).add(new THREE.CylinderGeometry(0.011, 0.012, 0.012, 16), BLACK, m.clone().multiply(at(0, 0, 0.008, Math.PI / 2))).add(new THREE.BoxGeometry(0.003, 0.012, 0.003), '#c3c7c6', m.clone().multiply(at(0, 0, 0.015))); }
    to.add(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 14), '#c5291f', on('side', 0.5, 0.82, 0.006).multiply(at(0, 0, 0, Math.PI / 2)));
    // The dead man's pedal between the other two.
    round(0.16, 0.1, 0.02, '#1b1d1e', on('pedals', 0.5, 0.5, 0.012), 0.008);
    // The direction slider's black block, at "1".
    { const [x, , z] = V(p.faces.shelf.m, (0.15 - 0.5) * 0.4, (0.5 - 0.42 + 0.02) * 0.7, 0); round(0.024, 0.022, 0.016, BLACK, at(x, SHELF + 0.011, z), 0.004); }
    // A pad for the left hand, behind the slider.
    round(0.12, 0.034, 0.24, '#1b1d1e', at(-0.8, SHELF + 0.02, 0.08), 0.016);
    // Behind the right console the tray with its rim, coins on end in their tubes, a hollow for a cup, and the ticket machine; all on one leg.
    const T = at(0.62, 1.5, -0.06, 0, -0.6);
    round(0.32, 0.022, 0.25, '#33312e', T, 0.01);
    for (const [x, z, w, d] of [[0, -0.12, 0.32, 0.014], [0, 0.12, 0.32, 0.014], [0.155, 0, 0.014, 0.24], [-0.155, 0, 0.014, 0.24]]) round(w, 0.034, d, BLACK, T.clone().multiply(at(x, 0.01, z)), 0.006);
    for (let i = 0; i < 5; i++) to.add(new THREE.CylinderGeometry(0.0125, 0.0125, 0.075, 10), i % 2 ? '#8f8a7b' : '#a8a79f', T.clone().multiply(at(-0.11, 0.02, -0.06 + i * 0.03, 0, 0, Math.PI / 2)));
    to.add(new THREE.CylinderGeometry(0.036, 0.034, 0.006, 20), '#1a1918', T.clone().multiply(at(0.1, 0.014, 0.07)));
    to.add(new THREE.CylinderGeometry(0.05, 0.06, 1.49 - FLOOR, 14), '#2a2d2f', at(0.62, (1.49 + FLOOR) / 2, -0.06));
    round(0.2, 0.13, 0.12, '#2b2523', p.faces.ticket.m.clone().multiply(at(0, -0.01, -0.07)), 0.014);
    // The low black ledge that goes on to the door.
    round(0.34, 0.06, 0.3, '#1c1e1f', at(0.66, 1.37, -0.78), 0.012); to.add(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 24), '#33373a', at(0.66, 1.402, -0.76));
    // The microphone on its bent stalk, reaching over from the back on the left.
    to.rod([-0.78, 1.72, 0.25], [-0.76, 1.98, 0.12], 0.008, BLACK, 6).rod([-0.76, 1.98, 0.12], [-0.66, 2.04, -0.06], 0.008, BLACK, 6).rod([-0.66, 2.04, -0.06], [-0.58, 2.0, -0.16], 0.008, BLACK, 6).add(new THREE.CapsuleGeometry(0.012, 0.03, 4, 10), '#202224', at(-0.57, 1.99, -0.18, 1.1));
    // An armrest at the seat's side.
    round(0.08, 0.05, 0.32, '#26292c', at(-0.39, 1.66, 0.16), 0.022); to.rod([-0.39, 1.64, 0.24], [-0.25, 1.42, 0.3], 0.014, BLACK, 8);
  },
  colours: { panel: '#2c2f31', plastic: '#33373a', lining: '#c9cdcc', low: '#3a3e41', ceiling: '#dfe1de', frame: '#2a2d2f', seat: '#33363d', cushion: '#42464f', knob: '#141516', floor: '#3b3a38', ink: '#dfe3e3' },
  button: [0.024, 0.024], rocks: false, scale: 90,
};
