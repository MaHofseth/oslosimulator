/**
 * The cab of the SL95, after a photograph taken from behind the driver and a film of drivers at work. Right ahead a dark panel with a
 * lit yellow-green display and coloured lamps round it; to the right of it a box of its own, higher and turned to the driver,
 * full of black and white rocker switches, with two sticks and a red button; then a tray for tickets and coins. To the left the controller
 * on a flat shelf under the window, with an oval pad beside it and white marks along its slot, and in the corner in front
 * of that two square white meters. What each single switch did is mostly guessed, and so is what the display showed.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { at } from '../mesh';
import { WAYS, lamp, plate, put, turn, type DeskPlan } from '../old/desk';
import { BESIDE, CORNER, MIRROR, NOSE, SCREEN } from './nose';
import { CEILING, DOORS, SL95 } from './plan';

const door = DOORS[0], FLOOR = 0.82, BLACK = '#141516', SHELF = 1.57, ROUND = { w: 0.025, h: 0.025, round: true };
export const DESK: DeskPlan = {
  nose: NOSE, eye: SL95.eye, floor: FLOOR, ledge: 1.34, ceiling: CEILING + 0.12, back: 2.45, right: 0.46,
  panes: [{ s: [-SCREEN.s, SCREEN.s], y: [SCREEN.y[0] + 0.04, SCREEN.y[1] - 0.28] }, { s: [-CORNER.s[1], -CORNER.s[0]], y: CORNER.y }, { s: CORNER.s, y: CORNER.y }, { s: [-BESIDE.s[1], -BESIDE.s[0]], y: BESIDE.y }, { s: [NOSE.round(door.d - door.leaf), NOSE.round(door.d + door.leaf)], y: [0.9, 2.5], open: true }],
  // Two that fold down towards each other: hinged at the lower corners, both swinging up and to the left.
  wipers: [{ s: 0.02, y: 1.36, near: 0.28, far: 0.98 }, { s: 0.72, y: 1.36, near: 0.28, far: 0.98 }], swing: [-1.3, 0.08], mirrors: MIRROR,
  faces: {
    screen: plate(-0.05, 1.6, -0.75, 0.72, 0, 0.44, 0.25, [0, 0, 520, 295]),
    box: plate(0.35, 1.68, -0.66, 0.98, -0.3, 0.345, 0.235, [526, 0, 498, 339]),
    corner: plate(-0.47, 1.64, -0.63, 1.02, 0.5, 0.32, 0.2, [0, 345, 480, 300]),
    shelf: plate(-0.68, SHELF, -0.13, Math.PI / 2, 0, 0.4, 0.7, [486, 345, 226, 395]),
    ticket: plate(0.62, 1.65, -0.44, 0.75, -0.95, 0.16, 0.07, [716, 345, 308, 135]),
  },
  items: [
    lamp('screen', 'pointsLit', 0.13, 0.12, 'yellow', 0.042, 0.02), lamp('screen', 'brake', 0.278, 0.12, 'red', 0.042, 0.02), lamp('screen', 'tcu', 0.426, 0.12, 'red', 0.042, 0.02), lamp('screen', 'traction', 0.574, 0.12, 'green', 0.042, 0.02), lamp('screen', 'stop', 0.722, 0.12, 'yellow', 0.042, 0.02), lamp('screen', 'doorsLit', 0.87, 0.12, 'blue', 0.042, 0.02),
    ...(['fan', 'defrost', 'light', 'test'] as const).map((id, i) => put('screen', id, 0.11, 0.3 + i * 0.185, 'yellow', { w: 0.042, h: 0.026 })),
    ...(['wiper', 'washer', 'lights', 'saloon', 'blind'] as const).map((id, i) => put('box', id, 0.125 + i * 0.122, 0.15, 'black')),
    ...(['doorsLeft', 'doorsOpen', 'doorsClose', 'doorsRight'] as const).map((id, i) => put('box', id, 0.17 + i * 0.113, 0.43, 'white')), put('box', 'hazard', 0.71, 0.44, 'black'), put('box', 'pa', 0.835, 0.44, 'white'),
    put('box', 'sand', 0.17, 0.79, 'white'), put('box', 'horn', 0.467, 0.8, 'white', ROUND), put('box', 'flash', 0.6, 0.79, 'black'), put('box', 'bell', 0.9, 0.8, 'yellow', ROUND),
    turn('corner', 'dim', 0.66, 0.2, 0), turn('corner', 'key', 0.86, 0.22), put('corner', 'power', 0.16, 0.82, 'black'), put('corner', 'shutdown', 0.28, 0.82, 'black'), put('corner', 'radio', 0.87, 0.56, 'white', ROUND), put('corner', 'bellFast', 0.87, 0.83, 'yellow', ROUND),
    put('ticket', 'auto', 0.2, 0.42, 'blue'), put('ticket', 'sound', 0.5, 0.42, 'white'), put('ticket', 'boost', 0.8, 0.42, 'orange'),
  ],
  gauges: [{ show: 'speed', look: 'display', face: 'screen', u: 0.585, v: 0.6, w: 0.28, h: 0.1575 }, { show: 'pull', look: 'meter', face: 'corner', u: 0.18, v: 0.35, w: 0.064, h: 0.064 }, { show: 'press', look: 'meter', face: 'corner', u: 0.43, v: 0.35, w: 0.064, h: 0.064 }],
  sticks: [
    { id: 'points', face: 'box', u: 0.32, v: 0.8, tall: 0.06, boot: '#1a1c1d', ways: WAYS.points }, { id: 'turning', face: 'box', u: 0.755, v: 0.8, tall: 0.09, boot: '#1a1c1d', ways: WAYS.turn, keeps: 'turn' },
    { id: 'mirrors', face: 'corner', u: 0.6, v: 0.7, tall: 0.08, boot: '#1a1c1d', ways: WAYS.camera },
  ],
  pivot: new THREE.Vector3(-0.6, SHELF + 0.008, -0.33), neutral: { face: 'shelf', u: 0.87, v: 0.215 }, stop: { face: 'box', u: 0.8, v: 0.16, r: 0.021 },
  added: { m: at(-0.66, 1.97, -0.66, 0, 0.8).multiply(at(0, 0, 0, -0.12)), w: 0.22, h: 0.1375 },
  // The shelf's cupboard, and under the panels one dark front from side to side.
  stands: [[0.4, SHELF - 0.07 - FLOOR, 0.64, '#2c2f31', -0.69, (SHELF - 0.07 + FLOOR) / 2, -0.12], [1.25, 0.46, 0.04, '#1b1d1e', -0.18, 1.3, -0.82], [0.5, 0.06, 0.12, '#1b1d1e', -0.05, 1.46, -0.76], [0.34, 0.2, 0.16, '#1b1d1e', -0.5, 1.45, -0.7], [0.3, 0.26, 0.12, '#1b1d1e', 0.37, 1.47, -0.74]],
  print(on, c, word) {
    // Along the slot the driver sees how far the lever is: a wedge each way from the middle, with words at the ends.
    const [x, y, px] = on('shelf', 0.7, 0.215), line = (...p: number[]) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(x + p[i] * px, y + p[i + 1] * px); c.stroke(); };
    c.fillStyle = '#050606'; c.fillRect(x - 0.006 * px, y - 0.1 * px, 0.012 * px, 0.2 * px); c.strokeStyle = '#e9ecea'; c.lineWidth = 2;
    for (const s of [-1, 1]) { line(0.022, s * 0.015, 0.022, s * 0.085); line(0.022, s * 0.085, 0.042, s * 0.085); line(0.022, s * 0.06, 0.034, s * 0.06); }
    word('KJØR', x + 0.085 * px, y - 0.09 * px, 0.017 * px); word('BREMS', x + 0.085 * px, y + 0.09 * px, 0.017 * px); word('0', x + 0.034 * px, y, 0.018 * px);
  },
  furnish(to, p) {
    const round = (w: number, h: number, d: number, hex: string, m: THREE.Matrix4, r = 0.012) => to.add(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), hex, m), box = p.faces.box.m;
    // The shelf on its cupboard, with the oval pad between the lever and the window.
    round(0.13, 0.034, 0.4, '#1b1d1e', at(-0.765, SHELF + 0.02, -0.2), 0.016);
    // The box to the right stands higher than the rest, with a bar to hold below it.
    round(0.365, 0.255, 0.13, '#202224', box.clone().multiply(at(0, 0, -0.07)), 0.02); to.add(new THREE.BoxGeometry(0.28, 0.5, 0.14), '#1b1d1e', at(0.36, 1.38, -0.74, 0, -0.3));
    const end = (u: number) => new THREE.Vector3(u, -0.15, 0.02).applyMatrix4(box).toArray(), bar = (a: number, b: number, r: number) => to.rod(end(a), end(b), r, BLACK, 8);
    bar(-0.17, 0.11, 0.008); to.add(new THREE.SphereGeometry(0.017, 12, 8), BLACK, at(...(end(-0.03) as [number, number, number])));
    // The tray with its rim, coins on end in their tubes to the left, a hollow for a cup, and the ticket machine at the back; all on one leg.
    round(0.36, 0.022, 0.27, '#33312e', at(0.63, 1.5, -0.3, 0, -0.35), 0.01);
    for (const [x, z, w, d] of [[0, -0.13, 0.36, 0.014], [0, 0.13, 0.36, 0.014], [0.175, 0, 0.014, 0.26], [-0.175, 0, 0.014, 0.26]]) round(w, 0.034, d, BLACK, at(0.63, 1.51, -0.3, 0, -0.35).multiply(at(x, 0, z)), 0.006);
    for (let i = 0; i < 5; i++) to.add(new THREE.CylinderGeometry(0.0125, 0.0125, 0.075, 10), i % 2 ? '#8f8a7b' : '#a8a79f', at(0.63, 1.52, -0.3, 0, -0.35).multiply(at(-0.125, 0, -0.075 + i * 0.03, 0, 0, Math.PI / 2)));
    to.add(new THREE.CylinderGeometry(0.036, 0.034, 0.006, 20), '#1a1918', at(0.63, 1.514, -0.3, 0, -0.35).multiply(at(0.11, 0, 0.07)));
    to.add(new THREE.CylinderGeometry(0.05, 0.06, 1.49 - FLOOR, 14), '#2a2d2f', at(0.64, (1.49 + FLOOR) / 2, -0.32)).add(new THREE.BoxGeometry(0.2, 0.11, 0.004), '#27358f', at(0.63, 1.3, -0.25, 0, -0.35));
    round(0.19, 0.13, 0.12, '#2b2523', p.faces.ticket.m.clone().multiply(at(0, -0.01, -0.07)), 0.014);
    // The low black ledge that goes on to the door.
    round(0.34, 0.06, 0.3, '#1c1e1f', at(0.66, 1.37, -0.78), 0.012); to.add(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 24), '#33373a', at(0.66, 1.402, -0.76));
    // On the pillar to the left the added screen, and an armrest at the seat's side.
    to.rod([-0.74, 1.5, -0.78], [-0.72, 2.0, -0.72], 0.014, BLACK, 8); round(0.08, 0.05, 0.32, '#26292c', at(-0.39, 1.66, 0.16), 0.022); to.rod([-0.39, 1.64, 0.24], [-0.25, 1.42, 0.3], 0.014, BLACK, 8);
  },
  colours: { panel: '#1d1f21', plastic: '#222426', lining: '#c9cdcc', low: '#2a2d2f', ceiling: '#dfe1de', frame: '#2a2d2f', seat: '#33363d', cushion: '#42464f', knob: '#141516', floor: '#3b3a38', ink: '#dfe3e3' },
  button: [0.024, 0.032], rocks: true, scale: 90,
};
