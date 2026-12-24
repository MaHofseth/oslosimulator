/**
 * Where everything is on the SL18's desk: five modules in an arc round the driver, with every button, switch and lamp
 * in its real place and colour, as far as photographs and the driver's handbook show. The signs on the caps are redrawn.
 */
import * as THREE from 'three';
import { at } from '../mesh';

/** The driver's eye in the cab frame. */
export const EYE_AT = new THREE.Vector3(0, 2.2, 0);
/** Places things by where they show in the driver's view: pixels of an 800 x 578 picture with a 72 degree lens. */
const TILT = 0.1, SCALE = Math.tan(36 * (Math.PI / 180)) / 289;
export function seen(px: number, py: number, depth: number): THREE.Vector3 {
  const a = (px - 400) * SCALE * depth, b = (289 - py) * SCALE * depth;
  return new THREE.Vector3(a, EYE_AT.y + b * Math.cos(TILT) - depth * Math.sin(TILT), -depth * Math.cos(TILT) - b * Math.sin(TILT));
}
/** Frame of a panel there, turned to face the driver. */
const panel = (px: number, py: number, depth: number): THREE.Matrix4 => facing(seen(px, py, depth));
function facing(p: THREE.Vector3): THREE.Matrix4 {
  const n = EYE_AT.clone().sub(p).normalize(), right = new THREE.Vector3(0, 1, 0).cross(n).normalize();
  return new THREE.Matrix4().makeBasis(right, n.clone().cross(right), n).setPosition(p);
}

export type Rect = [x: number, y: number, w: number, h: number];
export interface Face { m: THREE.Matrix4; w: number; h: number; /** Corners as fractions from the top left, clockwise. */ outline: [number, number][]; round: number; art: Rect }
/** The printed page: every face, the tread plate, and a lit and an unlit picture of every cap. */
export const PAGE = [2048, 2048] as const, TREAD: Rect = [530, 1110, 480, 480], CAPS = { y: 1640, size: 96 };
const right = panel(664, 482, 0.785);
/** The middle of the flat part of the left module. The controller, the rests for the arm and the emergency call go with it. */
export const BOARD = new THREE.Vector3(-0.49, 1.665, -0.38);
export const FACES = {
  centre: { m: panel(405, 480, 0.95), w: 0.58, h: 0.34, outline: [[0.005, 0.055], [0.25, 0.012], [0.5, 0], [0.75, 0.012], [0.995, 0.055], [0.955, 1], [0.045, 1]], round: 0.028, art: [0, 0, 1160, 680] },
  left: { m: panel(94, 443, 0.82), w: 0.46, h: 0.2, outline: [[0.005, 0.27], [0.4, 0.08], [0.8, 0], [1, 0.03], [0.985, 1], [0.06, 1], [0, 0.88]], round: 0.02, art: [1166, 0, 880, 383] },
  /** The mirror screen, and the timetable screen further right. */
  right: { m: right, w: 0.72, h: 0.295, outline: [[0, 0.02], [0.03, 0], [0.42, 0], [0.97, 0.16], [1, 0.24], [0.965, 0.9], [0.9, 0.98], [0.58, 0.9], [0.555, 1], [0, 1]], round: 0.014, art: [1166, 390, 860, 352] },
  /** The flat panel under the mirror screen. */
  shelf: { m: right.clone().multiply(at(-0.02, -0.146, 0.004, -0.72)).multiply(at(0, -0.078, 0)), w: 0.37, h: 0.15, outline: [[0, 0.06], [0.04, 0], [1, 0], [0.99, 0.62], [0.83, 1], [0.24, 1], [0, 0.22]], round: 0.008, art: [1166, 750, 740, 300] },
  /** The flat part of the left module, beside the driver. Level, with forward towards the top of the page. */
  desk: { m: at(BOARD.x, BOARD.y, BOARD.z, -Math.PI / 2), w: 0.48, h: 0.84, outline: [[0.04, 0.345], [0.77, 0.024], [0.92, 0.05], [0.99, 0.17], [0.99, 0.99], [0.02, 0.99]], round: 0.012, art: [0, 690, 520, 910] },
  /** The radio stands by itself in front of the side window, beside the rest for the arm: turned to the driver, its front edge a hand's breadth behind the left module. */
  radio: { m: facing(new THREE.Vector3(-0.885, 1.835, -0.29)), w: 0.35, h: 0.26, outline: [[0.015, 0.05], [0.25, 0.012], [0.5, 0], [0.75, 0.012], [0.985, 0.05], [1, 1], [0, 1]], round: 0.028, art: [530, 690, 540, 400] },
} satisfies Record<string, Face>;
// The mirror screen stays centred where `right` was first aimed, though the module runs on past it.
FACES.right.m = right.clone().multiply(at(0.16, 0, 0));
export type Name = keyof typeof FACES;
export const spot = (f: Face, u: number, v: number, out = 0) => f.m.clone().multiply(at((u - 0.5) * f.w, (0.5 - v) * f.h, out));
export const uv = ([x, y, w, h]: Rect, [W, H]: readonly [number, number]): [number, number, number, number] => [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H];

export const CAP = { white: '#d9dcd8', red: '#c3211d', orange: '#e8811f', yellow: '#e9b91d', blue: '#1b6fc6', green: '#1d9a55', maroon: '#7d1717', black: '#25282a' };
export const LIT = { white: '#ffffff', red: '#ff4636', orange: '#ffb04a', yellow: '#ffe65a', blue: '#5cb8ff', green: '#59ff97', maroon: '#ff5a48', black: '#f3f6f4' };
export type Colour = keyof typeof CAP;

/** What a press does. `cab:` actions stay in the cab; main.ts does the rest. */
export interface CabControl { action: string; label: string; hold?: boolean }
export interface Control extends CabControl {
  id: string; face: Name; u: number; v: number;
  /** `lamp` only shows something. `knob` turns, `stick` tilts, `cap` goes in. */
  kind: 'cap' | 'lamp' | 'knob' | 'stick'; colour?: Colour; big?: boolean;
}
const cap = (id: string, face: Name, u: number, v: number, colour: Colour, action: string, label: string, hold = false): Control => ({ id, face, u, v, kind: 'cap', colour, action, label, hold });
const lamp = (id: string, face: Name, u: number, v: number, colour: Colour, label: string): Control => ({ id, face, u, v, kind: 'lamp', colour, action: `cab:${id}`, label });
const knob = (id: string, face: Name, u: number, v: number, action: string, label: string, big = false): Control => ({ id, face, u, v, kind: 'knob', action, label, big });
const stick = (id: string, u: number, v: number, action: string, label: string): Control => ({ id, face: 'shelf', u, v, kind: 'stick', action, label });

export const CONTROLS: Control[] = [
  // Left module, upper row, lower row, then the lights and the fault lamps.
  cap('test', 'left', 0.095, 0.43, 'white', 'cab:test', 'Lampetest: lights every lamp while held', true),
  cap('frontLeft', 'left', 0.186, 0.415, 'white', 'cab:frontLeft', 'Aktivere venstre frontdør: lets the driver out on the left'),
  cap('frontRight', 'left', 0.278, 0.4, 'white', 'cab:frontRight', 'Aktivere høyre frontdør: lets the driver out on the right'),
  cap('fan', 'left', 0.37, 0.385, 'orange', 'cab:fan', 'Varmevifte førerrom: cab heater'),
  cap('light', 'left', 0.462, 0.37, 'blue', 'cab:light', 'Lys førerrom: cab light'),
  knob('blind', 'left', 0.565, 0.4, 'cab:blind', 'Solskjerm: sun blind down or up'),
  cap('power', 'left', 0.11, 0.765, 'green', 'cab:power', 'Høyspent: pantograph and main breaker'),
  knob('saloon', 'left', 0.2, 0.765, 'cab:saloon', 'Kupélys: passenger light'),
  cap('shutdown', 'left', 0.29, 0.765, 'red', 'KeyP', 'Nedstenging: pause (P)'),
  knob('dim', 'left', 0.382, 0.765, 'cab:dim', 'Dimmer: brightness of the screens'),
  knob('side', 'left', 0.478, 0.765, 'cab:side', 'Sidevelger dører: the side the doors open on'),
  cap('defrost', 'left', 0.572, 0.765, 'yellow', 'cab:defrost', 'Defrost: heats the windscreen and the cameras'),
  knob('lights', 'left', 0.735, 0.34, 'cab:lights', 'Utvendig lys: headlights off, low or high beam', true),
  lamp('bypass', 'left', 0.895, 0.17, 'blue', 'Forbikobling: lit when something is bypassed'),
  lamp('tcu', 'left', 0.892, 0.39, 'red', 'TCU: traction fault, flashes when the wheels slip'),
  lamp('aps', 'left', 0.889, 0.61, 'orange', 'APS: fault in the auxiliary supply'),
  lamp('hvac', 'left', 0.886, 0.83, 'yellow', 'HVAC: fault in the air conditioning'),
  // Middle module.
  lamp('traction', 'centre', 0.135, 0.545, 'green', 'Traksjonssløyfe: lit when there can be power'),
  lamp('brake', 'centre', 0.212, 0.545, 'red', 'Bremsesløyfe: lit while a brake is on'),
  lamp('stop', 'centre', 0.137, 0.705, 'yellow', 'Stoppanmodning: somebody wants to get off'),
  lamp('dsd', 'centre', 0.214, 0.705, 'red', 'DSD: dead man, not used in the game'),
  cap('hazard', 'centre', 0.14, 0.868, 'red', 'cab:hazard', 'Varselblinklys: hazard lights'),
  knob('wiper', 'centre', 0.258, 0.868, 'cab:wiper', 'Vindusvisker: wiper off, interval, slow, fast'),
  cap('washer', 'centre', 0.348, 0.868, 'blue', 'cab:washer', 'Vindusspyler: washes the windscreen', true),
  cap('override', 'centre', 0.452, 0.868, 'red', 'cab:override', 'Overstyring nødåpner: overrides a passenger emergency handle'),
  cap('pointsLeft', 'centre', 0.519, 0.868, 'yellow', 'ArrowLeft', 'Vekselstyring: points left (←)'),
  cap('pointsRight', 'centre', 0.586, 0.868, 'yellow', 'ArrowRight', 'Vekselstyring: points right (→)'),
  cap('horn', 'centre', 0.653, 0.868, 'maroon', 'horn', 'Togfløyte: horn, sounds while held', true),
  cap('pa', 'centre', 0.72, 0.868, 'blue', 'announce', 'Høyttaler: announces the next stop'),
  cap('radio', 'centre', 0.787, 0.868, 'white', 'cab:radio', 'PTT radio: talk to the control centre', true),
  cap('doorsLeft', 'centre', 0.862, 0.868, 'white', 'doors:left', 'Aktivere venstre dører: release the left doors'),
  { ...cap('boost', 'centre', 0.895, 0.62, 'orange', 'boost', 'Super boost: hold it down (Shift). Not on the real tram', true), big: true },
  // Flat panel on the right.
  cap('doorsOpen', 'shelf', 0.33, 0.25, 'green', 'doors:open', 'Åpne dører: open doors (D)'),
  stick('turn', 0.5, 0.23, 'cab:turn', 'Retningslys: indicators'),
  cap('flash', 'shelf', 0.665, 0.25, 'blue', 'cab:flash', 'Lyshorn: flashes the headlights', true),
  stick('bell', 0.83, 0.24, 'KeyB', 'Varselbjelle: bell (B)'),
  cap('sand', 'shelf', 0.31, 0.71, 'white', 'sand', 'Sanding: sand on the rails'),
  cap('doorsRight', 'shelf', 0.49, 0.71, 'white', 'doors:right', 'Aktivere høyre dører: release the right doors'),
  cap('doorsClose', 'shelf', 0.67, 0.71, 'yellow', 'doors:close', 'Lukke dører: close doors (D)'),
  // Flat part of the left module.
  knob('key', 'desk', 0.1, 0.5, 'KeyR', 'Førerbordnøkkel: change ends (R)'),
  knob('direction', 'desk', 0.19, 0.4, 'KeyR', 'Retningsvelger: change ends (R)'),
  knob('heater', 'desk', 0.93, 0.115, 'cab:heater', 'Varme fotbrett: foot heater'),
];
/** Outer radius of a button's ring, and of the cap in it. */
export const RING = 0.0148, RADIUS = 0.0113, BIG = 1.35;
/** Where the controller is hinged. Forward is power. */
export const PIVOT = new THREE.Vector3(BOARD.x + 0.165, BOARD.y, BOARD.z - 0.26);
export const MUSHROOM = { u: 0.105, v: 0.2, r: 0.034 };

/** Pictures that change: the main screen, the dial and the head-up display on one page, the two slow screens on another. */
export const LIVE = [1216, 608] as const, HMI: Rect = [0, 0, 800, 600], DIAL: Rect = [808, 0, 400, 400], HUD: Rect = [808, 412, 400, 120];
export const SLOW = [1024, 400] as const, TETRA: Rect = [0, 0, 420, 280], TIMES: Rect = [428, 0, 596, 392];
/** Screens: width and height in metres, and where. */
export const SCREENS = {
  hmi: { m: spot(FACES.centre, 0.575, 0.375, 0.0012), w: 0.264, h: 0.198 },
  dial: { m: spot(FACES.centre, 0.175, 0.292, 0.0012), w: 0.126, h: 0.126 },
  mirror: { m: right.clone().multiply(at(0.006, 0.004, 0.0012)), w: 0.35, h: 0.2625 },
  times: { m: spot(FACES.right, 0.775, 0.51, 0.0012).multiply(at(0, 0, 0, 0, 0, -0.04)), w: 0.225, h: 0.148 },
  tetra: { m: spot(FACES.radio, 0.5, 0.5, 0.0012), w: 0.255, h: 0.17 },
};
/** Touch keys along the bottom of the main screen: action, legend, tooltip. */
export const KEYS: [action: string, legend: string, label: string][] = [
  ['cab:view', 'KJØRING', 'Kjøring / holdeplass: changes the picture'], ['KeyD', 'DØRER', 'Dører: open or close doors (D)'], ['KeyC', 'CCTV', 'CCTV: next camera (C)'],
  ['KeyT', 'DASEM', 'DASEM: autopilot on or off (T)'], ['KeyM', 'LYD', 'Lyd: sound on or off (M)'], ['KeyP', 'PAUSE', 'Pause (P)'],
];
/** Height of that row as a share of the screen. */
export const KEY_ROW = 0.13;
