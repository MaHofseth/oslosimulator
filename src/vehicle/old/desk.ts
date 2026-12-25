/**
 * What the desks of the two older trams are put together from: no big screens, but instruments, square buttons with a light in
 * them, switches to turn and small sticks. Where everything stands is up to each (sl79/desk.ts, sl95/desk.ts); what a control
 * does is the same in both, so that every function of the game works in both. Nobody has told us what each single button on
 * the real desks was for: kinds, places and colours are from photographs, and most functions are guessed.
 */
import * as THREE from 'three';
import type { Tram } from '../../sim/tram';
import type { CabControl, Colour, Rect } from '../cab/layout';
import type { Shown } from '../cab/screens';
import { at, type Mesher } from '../mesh';
import type { Nose } from './nose';

/** A flat panel: its middle and how it lies, its size, and where it is on the printed page. */
export interface Plate { m: THREE.Matrix4; w: number; h: number; art: Rect }
export interface Item extends CabControl {
  id: string; face: string; u: number; v: number; kind: 'button' | 'lamp' | 'switch'; colour?: Colour;
  /** A word on the button where there is no sign for it, and what is printed below it: only on those that are not on the real tram. */
  text?: string; name?: string;
  /** Metres, where it is not as big as most; a switch's is that of the metal plate behind it, and 0 for none. */
  w?: number; h?: number; round?: boolean;
}
/** An instrument: a dial in a square frame, a white meter with its needle hinged at the foot, or a lit green display. A `round` dial sits in a ring instead. */
export interface Gauge { show: 'speed' | 'pull' | 'press' | 'volt'; look: 'dial' | 'meter' | 'display'; face: string; u: number; v: number; w: number; h: number; round?: boolean }
/**
 * A small stick in a rubber boot, with something to do on either side. It stays over while `keeps` says so. The door switch
 * (`keeps: 'doors'`) has three ways instead, up, middle and down, and stands where the tram's door switch is (sim/doors.ts).
 */
export interface Stick { id: string; face: string; u: number; v: number; tall: number; boot: string; ways: readonly [CabControl, CabControl] | readonly [CabControl, CabControl, CabControl]; keeps?: 'turn' | 'doors' }
/** An opening in the body round the cab, as metres round the nose and height. */
export interface Pane { s: readonly [number, number]; y: readonly [number, number]; /** A door, with no glass of its own. */ open?: boolean }
/** The glass in the wall between the cab and the saloon, the edges of the door in it, and the colour of that wall. */
export interface Partition { sill: number; top: number; panes: readonly (readonly [number, number])[]; door?: readonly [number, number]; hex: string; /** How much lower the ceiling is behind it. */ drop?: number }
/** A wiper hinged at the foot of the windscreen, as seen from the inside: its blade from `near` to `far` along the arm. */
export interface Arm { s: number; y: number; near: number; far: number }
export interface DeskPlan {
  nose: Nose; eye: readonly [x: number, d: number];
  /** The windscreen first. */
  panes: readonly Pane[];
  /** The wipers swing together, from one angle to the other, seen from upright towards the right. */
  wipers: readonly Arm[]; swing: readonly [number, number];
  /** Where the mirrors' glass is, left and right, in metres back from the nose. */
  mirrors: readonly { x: number; y: number; d: number; w: number; h: number }[];
  /** The colour of their arms, where not that of the window frames. */
  arms?: string;
  floor: number; ledge: number; ceiling: number; /** The wall behind the driver, and how far the cab reaches to the right of the middle; beyond it people get on. */ back: number; right: number;
  faces: Record<string, Plate>; items: readonly Item[]; gauges: readonly Gauge[]; sticks: readonly Stick[];
  /** The controller's hinge, on the shelf to the left; where one presses to let go of it; and the red button for an emergency stop. */
  pivot: THREE.Vector3; neutral: { face: string; u: number; v: number }; stop: { face: string; u: number; v: number; r: number };
  /** Where the controller does not stand upright: how far it leans from upright towards the driver, and how far it is turned; and a ball other than the usual one, so far out from the hinge. */
  tilt?: readonly [lean: number, yaw: number]; knob?: { r: number; reach: number };
  /** The screen that was added in the last years, where there is one. */
  added?: Omit<Plate, 'art'>;
  /** The wall behind the driver is glass from `sill` to `top`, by panes given as metres to the right of the middle; one of them may be in a door. Else it is closed, and nothing can be seen through it. */
  partition?: Partition;
  /** A desk with no cab round it, in among the seats: no sun blind, pedals or walls of its own. Its panels stand in frames as in a cab. */
  bare?: boolean;
  /** Plain boxes that the panels stand on, also seen from outside: width, height, depth, colour and middle. */
  stands: readonly (readonly [w: number, h: number, d: number, hex: string, x: number, y: number, z: number])[];
  /** All else round the driver, and what is printed on the panels besides the buttons' shadows. */
  furnish(to: Mesher, p: DeskPlan): void;
  print(on: (face: string, u: number, v: number) => [x: number, y: number, px: number], c: CanvasRenderingContext2D, word: (t: string, x: number, y: number, size: number, align?: CanvasTextAlign) => void): void;
  colours: { panel: string; plastic: string; lining: string; low: string; ceiling: string; frame: string; seat: string; cushion: string; /** Down the middle of the seat. */ stripe?: string; knob: string; floor: string; ink: string };
  /** Buttons: width and height; and whether they rock instead of going in. */
  button: readonly [number, number]; rocks: boolean;
  /** Top of the scale on the speedometer. */
  scale: number;
  /** Screens on a wall with the pictures of the two cameras, left and right, as they are and not as in a mirror. */
  monitors?: readonly { m: THREE.Matrix4; w: number; h: number }[];
  /** The controller is a joystick: a black grip in a round boot, not a lever with a ball. */
  grip?: boolean;
  /** A flat rim of this colour round every round button, in place of the black ring: cheaper, for desks with many. */
  rim?: string;
  /** How much of their brightness the buttons that are not lit lose at night, where not half: they have no light of their own. */
  dusk?: number;
  /** The share of the sun that gets in to the desk, where not as much as into an older tram's cab (body.ts). */
  indoors?: number;
  /** Light and shade baked into the finer parts, where not as in the trams. */
  shade?: (p: THREE.Vector3, n: THREE.Vector3) => number;
  /** A screen of its own in place of the radio's: when it has to be drawn again, how, and what pointing at it says. */
  screen?: { key(tram: Tram, shown: Shown): string; paint(c: CanvasRenderingContext2D, tram: Tram, shown: Shown, p: DeskPlan): void; label: string };
}

/** Everything there is to do, by id. The plans pick a place and a colour for each. */
const DOES: Record<string, [action: string, label: string, more?: Partial<Item>]> = {
  power: ['cab:power', 'Høyspent: pantograph and main breaker'], shutdown: ['KeyP', 'Nedstenging: pause (P)'], test: ['cab:test', 'Lampetest: lights every lamp while held', { hold: true }],
  fan: ['cab:fan', 'Varmevifte førerrom: cab heater'], defrost: ['cab:defrost', 'Defrost: heats the windscreen'], light: ['cab:light', 'Lys førerrom: cab light'],
  traction: ['cab:traction', 'Traksjonssløyfe: lit when there can be power', { text: 'KLAR' }], brake: ['cab:brake', 'Bremsesløyfe: lit while a brake is on'], stop: ['cab:stop', 'Stoppanmodning: somebody wants to get off'],
  tcu: ['cab:tcu', 'Hjulslipp: flashes when the wheels slip', { text: 'SLIPP' }], doorsLit: ['cab:doorsLit', 'Dører: lit while any door is open', { text: 'DØR' }], pointsLit: ['cab:pointsLit', 'Veksel: lit while the points ahead can be set', { text: 'VEKS' }],
  hazard: ['cab:hazard', 'Varselblinklys: hazard lights'], turnLeft: ['cab:turn:left', 'Retningslys: indicators left', { text: '◀' }], turnRight: ['cab:turn:right', 'Retningslys: indicators right', { text: '▶' }],
  flash: ['cab:flash', 'Lyshorn: flashes the headlights', { hold: true }], bell: ['KeyB', 'Varselbjelle: bell (B)', { text: 'KL' }], bellFast: ['bell:fast', 'Varselbjelle: bell, quick strokes', { text: 'KL+' }],
  horn: ['horn', 'Togfløyte: horn, sounds while held', { hold: true }], sand: ['sand', 'Sanding: sand on the rails'], pa: ['announce', 'Høyttaler: announces the next stop'], radio: ['cab:radio', 'Radio: talk to the control centre', { hold: true }],
  boost: ['boost', 'Super boost: hold it down (Shift). Not on the real tram', { hold: true, name: 'BOOST' }], auto: ['KeyT', 'Autopilot on or off (T). Not on the real tram', { text: 'A', name: 'AUTO' }], sound: ['KeyM', 'Lyd: sound on or off (M)', { text: '♪', name: 'LYD' }], camera: ['KeyC', 'Kamera: next camera (C)', { text: 'CAM' }],
  doorsLeft: ['doors:left', 'Aktivere venstre dører: release the left doors'], doorsRight: ['doors:right', 'Aktivere høyre dører: release the right doors'], doorsOpen: ['doors:open', 'Åpne dører: open doors (D)'], doorsClose: ['doors:close', 'Lukke dører: close doors (D)'],
  washer: ['cab:washer', 'Vindusspyler: washes the windscreen', { hold: true }], wiper: ['cab:wiper', 'Vindusvisker: wiper off, interval, slow, fast', { text: 'VISK' }], lights: ['cab:lights', 'Utvendig lys: headlights off, low or high beam', { text: 'LYS' }], saloon: ['cab:saloon', 'Kupélys: passenger light', { text: 'KUPÉ' }],
  dim: ['cab:dim', 'Dimmer: light of the instruments'], key: ['KeyR', 'Retningsvelger: change ends (R)'], blind: ['cab:blind', 'Solskjerm: sun blind down or up', { text: 'SOL' }],
  // Only on the SL95's desk.
  high: ['cab:high', 'Fjernlys: lit with the high beam', { text: 'FJERN' }], dead: ['cab:dead', 'Strømløs: lit while there is no power from the wire', { text: '0 V' }], sos: ['cab:sos', 'SOS: lit while the emergency brake is on', { text: 'SOS' }],
  park: ['cab:park', 'Holdebrems: let go of the parking brake', { text: 'P' }], outside: ['cab:outside', 'Høyttaler ute: the speaker outside', { text: 'UTE' }], steps: ['cab:steps', 'Trinnlys: light over the steps and the tray', { text: 'TRINN' }],
  intercom: ['cab:intercom', 'Intercom: talk to the other end', { text: 'INT' }], door1: ['KeyD', 'Dør 1: open or close the doors (D)', { text: '1' }],
  leftKey: ['doors:left', 'Dørhendel venstre: release the left doors'], doorLever: ['doors:right', 'Dørhendel høyre: release the right doors'],
  // Only on the SL79's, in the box for what the real tram never had: its stick is the door switch.
  pointsLeft: ['ArrowLeft', 'Vekselstyring: points left (←). Not on the real tram', { text: '◀', name: 'VEKSEL' }], pointsRight: ['ArrowRight', 'Vekselstyring: points right (→). Not on the real tram', { text: '▶', name: 'VEKSEL' }],
};
export const put = (face: string, id: string, u: number, v: number, colour: Colour, more: Partial<Item> = {}): Item => { const [action, label, own] = DOES[id]; return { id, face, u, v, kind: 'button', colour, action, label, ...own, ...more }; };
export const lamp = (face: string, id: string, u: number, v: number, colour: Colour, w: number, h: number): Item => put(face, id, u, v, colour, { kind: 'lamp', w, h });
export const turn = (face: string, id: string, u: number, v: number, w = 0.036): Item => ({ ...put(face, id, u, v, 'white', { w }), kind: 'switch', colour: undefined, text: undefined });
/** What the stick for the points and the one for the indicators do to the left and to the right. */
export const WAYS = {
  points: [{ action: 'ArrowLeft', label: 'Vekselstyring: points left (←)' }, { action: 'ArrowRight', label: 'Vekselstyring: points right (→)' }],
  turn: [{ action: 'cab:turn:left', label: DOES.turnLeft[1] }, { action: 'cab:turn:right', label: DOES.turnRight[1] }],
  camera: [{ action: 'KeyC', label: 'Speil og kamera: next camera (C)' }, { action: 'KeyC', label: 'Speil og kamera: next camera (C)' }],
  /** The SL79's door switch: up, middle and down. */
  doors: [
    { action: 'doors:mode:off', label: 'Dørvelger opp: doors switched off, none opens (I)' },
    { action: 'doors:mode:asked', label: 'Dørvelger midt: passengers open the doors they want at the stop (I, K)' },
    { action: 'doors:mode:all', label: 'Dørvelger ned: all doors open on the platform side (K)' },
  ],
} as const satisfies Record<string, Stick['ways']>;

export const spot = (f: Omit<Plate, 'art'>, u: number, v: number, out = 0): THREE.Matrix4 => f.m.clone().multiply(at((u - 0.5) * f.w, (0.5 - v) * f.h, out));
/** A panel `back` radians from upright (a quarter turn lies flat), turned to the driver by `yaw`. */
export const plate = (x: number, y: number, z: number, back: number, yaw: number, w: number, h: number, art: Rect): Plate => ({ m: at(x, y, z, 0, yaw).multiply(at(0, 0, 0, -back)), w, h, art });

/** The printed page with all panels, then a dark and a lit picture of every button. */
export const PAGE = [1024, 1024] as const, CAPS = { y: 744, size: 56 };
/** Pictures that change: the speed and the two smaller instruments, and the little screen that was added later. */
export const LIVE = [768, 384] as const, DIAL: Rect = [0, 0, 384, 384], DISPLAY: Rect = [0, 0, 384, 216], PULL: Rect = [390, 0, 186, 186], PRESS: Rect = [390, 192, 186, 186], VOLT: Rect = [582, 0, 186, 186];
export const rectOf = (g: Gauge): Rect => (g.show === 'pull' ? PULL : g.show === 'press' ? PRESS : g.show === 'volt' ? VOLT : g.look === 'display' ? DISPLAY : DIAL);
export const SLOW = [512, 320] as const;
export const lever = (p: DeskPlan): THREE.Matrix4 => at(p.pivot.x, p.pivot.y - 0.01, p.pivot.z, p.tilt?.[0] ?? 0, p.tilt?.[1] ?? 0);
