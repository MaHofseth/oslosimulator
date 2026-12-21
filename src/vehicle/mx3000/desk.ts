/**
 * The cab of the MX3000, simplified: the driver sits in the middle, behind a wide grey desk. Ahead a sloping panel with a row of
 * lamps, the speed on a lit display and the screen with the stops; a console on either side, turned in to the driver, with the
 * doors of that side on it; and to the left, on a flat shelf, the controller, a short lever pushed forward for power and pulled
 * back to brake. Layout and colours are judged from photographs of metro cabs of its kind; what each button does is the game's.
 * The bell is a horn here: the metro has no bell.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { at } from '../mesh';
import { WAYS, lamp, plate, put, spot, turn, type DeskPlan } from '../old/desk';
import { BESIDE, CENTRE, NOSE, SCREEN } from './nose';
import { CAB, CEILING, FLOOR, MX3000 } from './plan';

const GREY = '#3a3e42', DARK = '#1c1e20', LAMP = [0.026, 0.02] as const, ROUND = { round: true }, SHELF = 1.8;
/** The panel ahead, and the screen with the stops in its right half. */
const MIDDLE = plate(0, 1.8, -0.62, 0.72, 0, 0.62, 0.24, [0, 0, 620, 240]), SCREEN_AT = { u: 0.72, v: 0.55, w: 0.19 };
const top = (i: number) => 0.1 + i * 0.1, low = (i: number) => 0.1 + i * 0.114;
const HORN = { label: 'Tyfon: the two-tone horn, for as long as it is held (B)' };

export const DESK: DeskPlan = {
  nose: NOSE, eye: MX3000.eye, floor: FLOOR, ledge: 1.66, ceiling: CEILING - 0.06, back: CAB, right: 1.45,
  panes: [{ s: [-CENTRE.s, CENTRE.s], y: CENTRE.y }, { s: [-SCREEN.s[1], -SCREEN.s[0]], y: SCREEN.y }, { s: SCREEN.s, y: SCREEN.y }, { s: [-BESIDE.s[1], -BESIDE.s[0]], y: BESIDE.y }, { s: BESIDE.s, y: BESIDE.y }],
  // One big wiper on the middle pane, hinged at its foot to the right, sweeping up and to the left.
  wipers: [{ s: 0.24, y: 1.7, near: 0.25, far: 1.1 }], swing: [-1.25, 0.15], mirrors: [],
  faces: {
    middle: MIDDLE,
    /** The two consoles, sloping and turned in to the driver. */
    left: plate(-0.48, 1.74, -0.55, 1.0, 0.55, 0.34, 0.26, [0, 250, 340, 260]),
    right: plate(0.5, 1.74, -0.5, 1.0, -0.55, 0.34, 0.26, [350, 250, 340, 260]),
    /** The shelf to the left with the controller in its slot. */
    shelf: plate(-0.5, SHELF, -0.15, Math.PI / 2, 0, 0.3, 0.42, [700, 250, 120, 168]),
    /** A small panel on the wall to the right: radio, intercom and what the real train has not got. */
    side: plate(0.76, 1.72, -0.12, 1.1, -1.15, 0.26, 0.13, [830, 250, 180, 90]),
  },
  items: [
    // Lamps along the top of the panel ahead, and the switches for lights and glass along its foot.
    ...(([['dead', 'red'], ['tcu', 'yellow'], ['brake', 'red'], ['pointsLit', 'white'], ['high', 'blue'], ['traction', 'green'], ['stop', 'yellow'], ['doorsLit', 'yellow'], ['sos', 'red']] as const).map(([id, c], i) => lamp('middle', id, top(i), 0.11, c, ...LAMP))),
    ...(['lights', 'saloon', 'wiper', 'washer', 'defrost', 'fan', 'light', 'test'] as const).map((id, i) => put('middle', id, low(i), 0.9, id === 'test' ? 'white' : 'black')),
    // The left console: power and the key, then the left doors, the blind and the light of the desk.
    put('left', 'power', 0.15, 0.2, 'red'), put('left', 'shutdown', 0.35, 0.2, 'black'), turn('left', 'key', 0.6, 0.2, 0), put('left', 'hazard', 0.85, 0.2, 'red'),
    put('left', 'doorsLeft', 0.15, 0.5, 'yellow', { label: 'Dører venstre: let go of the doors on the left' }), put('left', 'doorsOpen', 0.35, 0.5, 'green'), put('left', 'blind', 0.6, 0.5, 'black'), turn('left', 'dim', 0.85, 0.5, 0),
    // The right console: the right doors, the horn and the rest that sound, and two small sticks.
    put('right', 'doorsRight', 0.15, 0.2, 'yellow', { label: 'Dører høyre: let go of the doors on the right' }), put('right', 'doorsClose', 0.35, 0.2, 'red'), put('right', 'door1', 0.55, 0.2, 'white', { ...ROUND, w: 0.03, h: 0.03 }),
    put('right', 'horn', 0.12, 0.5, 'white', { ...ROUND, label: 'Tyfon: horn, sounds while held (H)' }), put('right', 'bell', 0.3, 0.5, 'yellow', { ...HORN, text: 'TYF' }), put('right', 'bellFast', 0.48, 0.5, 'black', { label: 'Tyfon: short blasts', text: 'TYF+' }), put('right', 'flash', 0.66, 0.5, 'black'),
    put('right', 'sand', 0.56, 0.8, 'black'), put('right', 'pa', 0.72, 0.8, 'black'), put('right', 'outside', 0.88, 0.8, 'black'),
    put('side', 'radio', 0.14, 0.3, 'white'), put('side', 'intercom', 0.38, 0.3, 'black'), put('side', 'steps', 0.62, 0.3, 'black'), put('side', 'park', 0.86, 0.3, 'black'),
    put('side', 'auto', 0.22, 0.74, 'blue'), put('side', 'sound', 0.5, 0.74, 'white'), put('side', 'boost', 0.78, 0.74, 'orange'),
  ],
  gauges: [
    { show: 'speed', look: 'display', face: 'middle', u: 0.27, v: 0.55, w: 0.2, h: 0.1125 },
    { show: 'press', look: 'dial', face: 'left', u: 0.22, v: 0.8, w: 0.075, h: 0.075, round: true }, { show: 'volt', look: 'meter', face: 'left', u: 0.5, v: 0.8, w: 0.065, h: 0.065 },
  ],
  sticks: [
    { id: 'turning', face: 'right', u: 0.14, v: 0.8, tall: 0.05, boot: DARK, ways: WAYS.turn, keeps: 'turn' }, { id: 'points', face: 'right', u: 0.34, v: 0.8, tall: 0.045, boot: DARK, ways: WAYS.points },
    { id: 'mirrors', face: 'left', u: 0.8, v: 0.8, tall: 0.04, boot: DARK, ways: WAYS.camera },
  ],
  pivot: new THREE.Vector3(-0.5, SHELF + 0.008, -0.15), neutral: { face: 'shelf', u: 0.85, v: 0.3 }, stop: { face: 'right', u: 0.85, v: 0.3, r: 0.024 },
  added: { m: spot(MIDDLE, SCREEN_AT.u, SCREEN_AT.v, 0.012), w: SCREEN_AT.w, h: SCREEN_AT.w / 1.6 },
  // The body of the desk under the panel ahead, and those of the shelf and the two consoles.
  stands: [[0.66, 1.72 - FLOOR, 0.16, GREY, 0, (1.72 + FLOOR) / 2, -0.66], [0.3, SHELF - 0.07 - FLOOR, 0.4, GREY, -0.52, (SHELF - 0.07 + FLOOR) / 2, -0.13], [0.26, 1.62 - FLOOR, 0.22, GREY, -0.48, (1.62 + FLOOR) / 2, -0.58], [0.26, 1.62 - FLOOR, 0.22, GREY, 0.5, (1.62 + FLOOR) / 2, -0.53]],
  print(on, c, word) {
    const frame = (f: string, u: number, v: number, w: number, h: number) => { const [x, y, k] = on(f, u, v); c.strokeStyle = '#5a6066'; c.lineWidth = 2; c.strokeRect(x - (w * k) / 2, y - (h * k) / 2, w * k, h * k); };
    // A dark strip for the lamps, frames round the door buttons, and the marks of the controller's slot.
    { const [x, y, k] = on('middle', 0.5, 0.11); c.fillStyle = '#141617'; c.fillRect(x - 0.29 * k, y - 0.02 * k, 0.58 * k, 0.04 * k); }
    frame('left', 0.25, 0.5, 0.1, 0.05); frame('right', 0.25, 0.2, 0.1, 0.05);
    { const [x, y, k] = on('left', 0.25, 0.5); word('DØR V', x, y - 0.037 * k, 0.011 * k); } { const [x, y, k] = on('right', 0.25, 0.2); word('DØR H', x, y + 0.037 * k, 0.011 * k); }
    const [x, y, k] = on('shelf', 0.5, 0.3); c.fillStyle = '#050606'; c.fillRect(x - 0.006 * k, y - 0.1 * k, 0.012 * k, 0.2 * k);
    word('KJØR', x + 0.06 * k, y - 0.085 * k, 0.016 * k); word('0', x + 0.03 * k, y, 0.016 * k); word('BREMS', x + 0.07 * k, y + 0.085 * k, 0.016 * k);
  },
  furnish(to, p) {
    const round = (w: number, h: number, d: number, hex: string, m: THREE.Matrix4, r = 0.012) => to.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), hex, m);
    // A hood over the panel ahead, and a lighter rim round both consoles.
    const mid = p.faces.middle.m; round(0.68, 0.03, 0.12, '#4b5055', mid.clone().multiply(at(0, 0.128, 0.02)), 0.01);
    for (const f of ['left', 'right']) { const { m, w, h } = p.faces[f]; for (const [x, y, a, b] of [[0, h / 2 + 0.015, w + 0.05, 0.014], [0, -h / 2 - 0.015, w + 0.05, 0.014]]) round(a, b, 0.02, '#5a6066', m.clone().multiply(at(x, y, -0.01)), 0.004); }
    // The footrest, an armrest by the shelf, and the handset of the radio on the wall.
    to.add(new THREE.BoxGeometry(0.62, 0.02, 0.26), '#55595d', at(0, FLOOR + 0.12, -0.55, 0.5));
    round(0.08, 0.05, 0.3, '#26292c', at(-0.36, 1.72, 0.14), 0.022); to.rod([-0.36, 1.7, 0.22], [-0.27, 1.5, 0.28], 0.014, DARK, 8);
    round(0.05, 0.18, 0.04, DARK, at(0.9, 1.95, -0.02, 0, -1.15), 0.016);
  },
  colours: { panel: '#2c2f33', plastic: '#3d4146', lining: '#dadcdb', low: '#4c5156', ceiling: '#e8eae8', frame: '#4c5156', seat: '#30353f', cushion: '#3b4352', knob: '#121314', floor: '#4f5254', ink: '#e3e6e6' },
  button: [0.024, 0.024], rocks: false, scale: 80,
};
