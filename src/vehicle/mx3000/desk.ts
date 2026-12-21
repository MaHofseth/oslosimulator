/**
 * The cab of the MX3000, after photographs of the real one: a narrow light grey room, the seat in the middle, and two consoles
 * in dark petrol blue. Ahead to the left a panel turned in to the driver, with an instrument and rows of round lamps and
 * buttons; ahead to the right a raised console with a big touch screen in a black bezel, a block of push buttons and a small
 * meter beside it and a strip of buttons with the red mushroom below, a gooseneck microphone over it and the radio on its lid.
 * Under the windscreen a sill with notices; high in the corner to the right two monitors with the cameras' pictures. At the
 * left hand a pedestal with the joystick, pushed forward for power and pulled back to brake; at the right hand a box of buttons.
 * What each button does is the game's. The bell is a horn here: the metro has no bell. The shell of the room is in cab.ts.
 */
import * as THREE from 'three';
import type { Colour } from '../cab/layout';
import { at } from '../mesh';
import { WAYS, put, spot, turn, type DeskPlan, type Item } from '../old/desk';
import { BESIDE, CENTRE, NOSE, SCREEN } from './nose';
import { CAB, CEILING, FLOOR, MX3000 } from './plan';
import { FACES, MONITORS, PICTURE, RIGHT_AT, SUN, light } from './layout';
import { paintScreen, screenKey } from './screen';

const DARK = '#1c1e20', ROUND = { round: true }, HORN = { label: 'Tyfon: the two-tone horn, for as long as it is held (B)' };
/** A small round lamp. */
const dot = (face: string, id: string, u: number, v: number, colour: Colour): Item => put(face, id, u, v, colour, { kind: 'lamp', w: 0.016, h: 0.016, round: true });
const knob = (face: string, id: string, u: number, v: number, colour: Colour, more: Partial<Item> = {}): Item => put(face, id, u, v, colour, { ...ROUND, ...more });
/** The big screen, in the left part of the right console's face. */
const SCREEN_AT = { u: 0.3, v: 0.5, w: 0.26 };
const SHELF = FACES.shelf, JOY = spot(SHELF, 0.5, 0.2);

export const DESK: DeskPlan = {
  nose: NOSE, eye: MX3000.eye, floor: FLOOR, ledge: 1.58, ceiling: CEILING - 0.06, back: CAB, right: 1.45,
  panes: [{ s: [-CENTRE.s, CENTRE.s], y: CENTRE.y }, { s: [-SCREEN.s[1], -SCREEN.s[0]], y: SCREEN.y }, { s: SCREEN.s, y: SCREEN.y }, { s: [-BESIDE.s[1], -BESIDE.s[0]], y: BESIDE.y }, { s: BESIDE.s, y: BESIDE.y }],
  // One big wiper on the middle pane, hinged at its foot to the right, sweeping up and to the left.
  wipers: [{ s: 0.24, y: 1.7, near: 0.25, far: 1.1 }], swing: [-1.25, 0.15], mirrors: [],
  faces: FACES,
  items: [
    // The left console: the lamps in three rows beside the instrument, then the doors on that side, the hazard lights and the
    // blind, and below them power, the pause and the key.
    ...(([['dead', 'red'], ['tcu', 'yellow'], ['brake', 'red'], ['pointsLit', 'white'], ['high', 'blue'], ['traction', 'green'], ['stop', 'yellow'], ['doorsLit', 'yellow'], ['sos', 'red']] as const).map(([id, c], i) => dot('left', id, 0.44 + (i % 3) * 0.11, 0.17 + Math.floor(i / 3) * 0.14, c))),
    knob('left', 'doorsLeft', 0.1, 0.66, 'yellow', { label: 'Dører venstre: let go of the doors on the left' }), knob('left', 'doorsOpen', 0.24, 0.66, 'green'), knob('left', 'hazard', 0.4, 0.66, 'red'), knob('left', 'blind', 0.54, 0.66, 'black'),
    knob('left', 'power', 0.1, 0.87, 'red'), knob('left', 'shutdown', 0.24, 0.87, 'black'), turn('left', 'key', 0.8, 0.66, 0), turn('left', 'dim', 0.8, 0.87, 0),
    // Beside the screen, round the small meter: lights, glass and the cab.
    knob('right', 'lights', 0.79, 0.22, 'white'), knob('right', 'saloon', 0.91, 0.22, 'white'),
    ...(['wiper', 'washer', 'defrost', 'fan', 'light', 'test'] as const).map((id, i) => knob('right', id, 0.67 + (i % 3) * 0.12, 0.5 + Math.floor(i / 3) * 0.28, id === 'test' || id === 'light' ? 'white' : 'black')),
    // The strip below the screen: the horn and the rest that sound or are heard, and the doors.
    knob('sill', 'horn', 0.07, 0.5, 'white', { label: 'Tyfon: horn, sounds while held (H)' }), knob('sill', 'bell', 0.17, 0.5, 'yellow', { ...HORN, text: 'TYF' }), knob('sill', 'bellFast', 0.27, 0.5, 'black', { label: 'Tyfon: short blasts', text: 'TYF+' }),
    knob('sill', 'flash', 0.37, 0.5, 'black'), knob('sill', 'sand', 0.47, 0.5, 'black'), knob('sill', 'pa', 0.57, 0.5, 'black'), knob('sill', 'outside', 0.67, 0.5, 'black'), knob('sill', 'door1', 0.77, 0.5, 'white'),
    // The box at the right hand: the doors on that side, the radio, and what the real train has not got.
    knob('box', 'doorsRight', 0.12, 0.32, 'yellow', { label: 'Dører høyre: let go of the doors on the right' }), knob('box', 'doorsClose', 0.31, 0.32, 'red'), knob('box', 'radio', 0.5, 0.32, 'white'), knob('box', 'intercom', 0.69, 0.32, 'black'), knob('box', 'steps', 0.88, 0.32, 'black'),
    knob('box', 'park', 0.12, 0.7, 'black'), knob('box', 'auto', 0.31, 0.7, 'blue'), knob('box', 'sound', 0.5, 0.7, 'white'), knob('box', 'boost', 0.69, 0.7, 'orange', { round: false }),
  ],
  gauges: [
    { show: 'press', look: 'dial', face: 'left', u: 0.19, v: 0.3, w: 0.09, h: 0.09, round: true },
    { show: 'pull', look: 'dial', face: 'right', u: 0.67, v: 0.22, w: 0.05, h: 0.05, round: true },
  ],
  sticks: [
    { id: 'mirrors', face: 'left', u: 0.42, v: 0.87, tall: 0.04, boot: DARK, ways: WAYS.camera },
    { id: 'turning', face: 'shelf', u: 0.5, v: 0.66, tall: 0.04, boot: DARK, ways: WAYS.turn, keeps: 'turn' }, { id: 'points', face: 'shelf', u: 0.5, v: 0.86, tall: 0.04, boot: DARK, ways: WAYS.points },
  ],
  pivot: new THREE.Vector3().setFromMatrixPosition(JOY).add(new THREE.Vector3(0, 0.01, 0)), neutral: { face: 'shelf', u: 0.5, v: 0.44 }, stop: { face: 'sill', u: 0.9, v: 0.5, r: 0.019 },
  grip: true, knob: { r: 0.017, reach: 0.11 }, rim: '#8d9396', dusk: 0.85, indoors: SUN,
  added: { m: spot(FACES.right, SCREEN_AT.u, SCREEN_AT.v, 0.022), w: SCREEN_AT.w, h: SCREEN_AT.w / 1.6 },
  screen: { key: screenKey, paint: paintScreen, label: 'Skjerm: the speed and the limit, the line and the next stops' },
  monitors: [1, -1].map((e) => ({ m: MONITORS.clone().multiply(at(0, e * PICTURE.apart, 0.0045)), w: PICTURE.w, h: PICTURE.h })),
  stands: [],
  shade: (p, n) => Math.max(0.45, light(p, n)),
  print(on, c, word) {
    // Under the lamps a darker field; marks by the doors' buttons and the joystick's way.
    { const [x, y, k] = on('left', 0.55, 0.31); c.fillStyle = '#1d2023'; c.beginPath(); c.roundRect(x - 0.075 * k, y - 0.07 * k, 0.15 * k, 0.14 * k, 0.01 * k); c.fill(); }
    { const [x, y, k] = on('left', 0.17, 0.66); word('DØR V', x, y - 0.032 * k, 0.011 * k); } { const [x, y, k] = on('box', 0.21, 0.32); word('DØR H', x, y - 0.03 * k, 0.011 * k); }
    { const [x, y, k] = on('right', 0.79, 0.5); c.strokeStyle = '#4c5257'; c.lineWidth = 2; c.strokeRect(x - 0.105 * k, y - 0.12 * k, 0.21 * k, 0.24 * k); }
    const [x, y, k] = on('shelf', 0.5, 0.2); c.fillStyle = '#0b0c0d'; c.fillRect(x - 0.005 * k, y - 0.05 * k, 0.01 * k, 0.1 * k);
    word('+', x + 0.03 * k, y - 0.04 * k, 0.016 * k); word('–', x + 0.03 * k, y + 0.04 * k, 0.016 * k);
    // The notices under the windscreen: on paper, in plastic sleeves, on a grey ground.
    const [nx, ny, nk] = on('notes', 0, 0), at0 = (u: number, v: number): [number, number] => [nx + u * 0.6 * nk, ny + v * 0.34 * nk];
    c.fillStyle = '#9fa5a5'; c.fillRect(nx, ny, 0.6 * nk, 0.34 * nk);
    for (const [u, w] of [[0.06, 0.26], [0.38, 0.24], [0.7, 0.22]]) { const [a, b] = at0(u, 0.12); c.fillStyle = '#eceee9'; c.fillRect(a, b, w * 0.6 * nk, 0.72 * 0.34 * nk); }
    c.fillStyle = '#6f7576'; for (let i = 0; i < 9; i++) { const [a, b] = at0(0.09, 0.2 + i * 0.065); c.fillRect(a, b, (0.2 - (i % 3) * 0.04) * 0.6 * nk, 3); }
    { const [a, b] = at0(0.43, 0.3); c.strokeStyle = '#2b3033'; c.lineWidth = 4; c.strokeRect(a, b, 0.14 * 0.6 * nk, 0.3 * 0.34 * nk); for (const u of [0.45, 0.5]) { const [p0, q0] = at0(u, 0.36); c.fillStyle = '#2b3033'; c.fillRect(p0, q0, 0.025 * 0.6 * nk, 0.06 * 0.34 * nk); } }
    { const [a, b] = at0(0.73, 0.2); c.fillStyle = '#1e8a4c'; c.fillRect(a, b, 0.16 * 0.6 * nk, 0.16 * 0.34 * nk); c.fillStyle = '#c8281c'; const [r0, s0] = at0(0.73, 0.5); c.fillRect(r0, s0, 0.16 * 0.6 * nk, 0.1 * 0.34 * nk); }
  },
  furnish(to) {
    // The gooseneck microphone, rising from the lid at the left end of the screen and bending over to the driver.
    const path = [[-0.25, 2.07, -0.12], [-0.27, 2.25, -0.1], [-0.24, 2.34, 0.0], [-0.19, 2.32, 0.1]].map(([x, y, z]) => new THREE.Vector3(x, y, z).applyMatrix4(RIGHT_AT));
    to.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 14, 0.005, 5), '#26292b').add(new THREE.SphereGeometry(0.016, 8, 6), DARK, at(...path[3].toArray()));
    // The radio on the lid, with its little green display, and its handset beside it.
    const lid = (x: number, y: number, z: number) => RIGHT_AT.clone().multiply(at(x, y, z));
    to.add(new THREE.BoxGeometry(0.2, 0.06, 0.1), DARK, lid(0.17, 2.1, -0.24)).add(new THREE.BoxGeometry(0.06, 0.022, 0.004), '#9bd860', lid(0.12, 2.11, -0.188)).add(new THREE.BoxGeometry(0.05, 0.04, 0.17), '#202325', lid(-0.05, 2.09, -0.3));
  },
  colours: { panel: '#2c3034', plastic: '#285a78', lining: '#aeb3b2', low: '#999e9e', ceiling: '#bbbfbe', frame: '#8f9496', seat: '#43484c', cushion: '#5c6165', knob: '#141516', floor: '#474b4d', ink: '#dfe3e4' },
  button: [0.022, 0.022], rocks: false, scale: 80,
};
