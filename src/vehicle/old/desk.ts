/**
 * Where things are on the desks of the two older trams: no screens, but round instruments with needles, square buttons with
 * a light in them, and switches to turn. Both have the same controls, so that every function of the game works in both;
 * panels, colours and the shape of the buttons differ (sl79/desk.ts, sl95/desk.ts). How the real desks were laid out is
 * known from a few photographs only: the kind of instruments is right, and most places of single buttons are guessed.
 */
import * as THREE from 'three';
import type { CabControl, Colour, Rect } from '../cab/layout';
import { at } from '../mesh';
import type { Nose } from './nose';

export type Panel = 'main' | 'left' | 'right';
/** A flat panel: its middle and how it lies, its size, and where it is on the printed page. */
export interface Plate { m: THREE.Matrix4; w: number; h: number; art: Rect }
export interface Item extends CabControl {
  id: string; face: Panel; u: number; v: number; kind: 'button' | 'lamp' | 'switch'; colour?: Colour;
  /** A word on the button where there is no sign for it, and what is printed below it. */
  text?: string; name?: string;
}
/** An opening in the body round the cab, as metres round the nose and height. */
export interface Pane { s: readonly [number, number]; y: readonly [number, number]; /** A door, with no glass of its own. */ open?: boolean }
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
  floor: number; ledge: number; ceiling: number; /** The wall behind the driver, and how far the cab reaches to the right of the middle; beyond it people get on. */ back: number; right: number;
  faces: Record<Panel, Plate>; items: readonly Item[];
  colours: { panel: string; plastic: string; lining: string; low: string; ceiling: string; frame: string; seat: string; cushion: string; knob: string; floor: string; ink: string };
  /** Buttons: width and height; and whether they rock instead of going in. */
  button: readonly [number, number]; rocks: boolean;
  /** Top of the scale on the speedometer, and whether its frame is square. */
  scale: number; square: boolean;
}
const button = (face: Panel, id: string, u: number, v: number, colour: Colour, action: string, label: string, name = '', more: Partial<Item> = {}): Item => ({ id, face, u, v, kind: 'button', colour, action, label, name, ...more });
const lamp = (id: string, u: number, v: number, colour: Colour, label: string, name: string): Item => ({ id, face: 'main', u, v, kind: 'lamp', colour, action: `cab:${id}`, label, name });
const turn = (face: Panel, id: string, u: number, v: number, action: string, label: string, name: string): Item => ({ id, face, u, v, kind: 'switch', action, label, name });
/** The controls, of which only a tram with doors on both sides has one for each. */
export const items = (both: boolean): Item[] => [
  // Left of the instruments: what starts and stops the tram, and the cab's own comfort.
  button('main', 'power', 0.045, 0.2, 'green', 'cab:power', 'Høyspent: pantograph and main breaker', 'STRØM'), button('main', 'shutdown', 0.1, 0.2, 'red', 'KeyP', 'Nedstenging: pause (P)', 'PAUSE'), button('main', 'test', 0.155, 0.2, 'white', 'cab:test', 'Lampetest: lights every lamp while held', 'TEST', { hold: true }),
  button('main', 'fan', 0.045, 0.5, 'orange', 'cab:fan', 'Varmevifte førerrom: cab heater', 'VIFTE'), button('main', 'defrost', 0.1, 0.5, 'yellow', 'cab:defrost', 'Defrost: heats the windscreen', 'DEFROST'), button('main', 'light', 0.155, 0.5, 'blue', 'cab:light', 'Lys førerrom: cab light', 'LYS'),
  // Right of them the lamps that tell how things are.
  lamp('traction', 0.845, 0.2, 'green', 'Traksjonssløyfe: lit when there can be power', 'KLAR'), lamp('brake', 0.9, 0.2, 'red', 'Bremsesløyfe: lit while a brake is on', 'BREMS'), lamp('stop', 0.955, 0.2, 'yellow', 'Stoppanmodning: somebody wants to get off', 'STOPP'),
  lamp('tcu', 0.845, 0.5, 'orange', 'Hjulslipp: flashes when the wheels slip', 'SLIPP'), lamp('doorsLit', 0.9, 0.5, 'white', 'Dører: lit while any door is open', 'DØRER'), lamp('pointsLit', 0.955, 0.5, 'blue', 'Veksel: lit while the points ahead can be set', 'VEKSEL'),
  // The row in front.
  ...([['hazard', 'red', 'cab:hazard', 'Varselblinklys: hazard lights', 'NØDBLINK'], ['turnLeft', 'green', 'cab:turn:left', 'Retningslys: indicators left', 'VENSTRE', { text: '◀' }], ['turnRight', 'green', 'cab:turn:right', 'Retningslys: indicators right', 'HØYRE', { text: '▶' }],
    ['flash', 'blue', 'cab:flash', 'Lyshorn: flashes the headlights', 'LYSHORN', { hold: true }], ['bell', 'yellow', 'KeyB', 'Varselbjelle: bell (B)', 'KLOKKE', { text: 'KL' }], ['bellFast', 'yellow', 'bell:fast', 'Varselbjelle: bell, quick strokes', 'RASK', { text: 'KL+' }],
    ['horn', 'maroon', 'horn', 'Togfløyte: horn, sounds while held', 'FLØYTE', { hold: true }], ['sand', 'white', 'sand', 'Sanding: sand on the rails', 'SAND'], ['pa', 'blue', 'announce', 'Høyttaler: announces the next stop', 'HØYTTALER'], ['radio', 'white', 'cab:radio', 'Radio: talk to the control centre', 'RADIO', { hold: true }],
    ['boost', 'orange', 'boost', 'Super boost: hold it down (Shift). Not on the real tram', 'BOOST', { hold: true }]] as [string, Colour, string, string, string, Partial<Item>?][]).map(([id, colour, action, label, name, more], i) => button('main', id, 0.06 + i * 0.088, 0.85, colour, action, label, name, more)),
  // The panel on the right: points, doors, wipers and lights.
  button('right', 'pointsLeft', 0.12, 0.19, 'yellow', 'ArrowLeft', 'Vekselstyring: points left (←)', 'VEKSEL V'), button('right', 'pointsRight', 0.3, 0.19, 'yellow', 'ArrowRight', 'Vekselstyring: points right (→)', 'VEKSEL H'),
  ...(both ? [button('right', 'doorsLeft', 0.54, 0.19, 'white', 'doors:left', 'Aktivere venstre dører: release the left doors', 'VENSTRE')] : []), button('right', 'doorsRight', 0.72, 0.19, 'white', 'doors:right', 'Aktivere høyre dører: release the right doors', 'HØYRE'),
  button('right', 'doorsOpen', 0.54, 0.52, 'green', 'doors:open', 'Åpne dører: open doors (D)', 'ÅPNE'), button('right', 'doorsClose', 0.72, 0.52, 'red', 'doors:close', 'Lukke dører: close doors (D)', 'LUKKE'),
  button('right', 'washer', 0.12, 0.52, 'blue', 'cab:washer', 'Vindusspyler: washes the windscreen', 'SPYLER', { hold: true }), button('right', 'camera', 0.3, 0.52, 'white', 'KeyC', 'Kamera: next camera (C)', 'KAMERA', { text: 'CAM' }),
  button('right', 'auto', 0.9, 0.19, 'blue', 'KeyT', 'Autopilot on or off (T)', 'AUTO', { text: 'A' }), button('right', 'sound', 0.9, 0.52, 'white', 'KeyM', 'Lyd: sound on or off (M)', 'LYD', { text: '♪' }),
  turn('right', 'wiper', 0.16, 0.84, 'cab:wiper', 'Vindusvisker: wiper off, interval, slow, fast', 'VISKER'), turn('right', 'lights', 0.42, 0.84, 'cab:lights', 'Utvendig lys: headlights off, low or high beam', 'FRONTLYS'), turn('right', 'saloon', 0.66, 0.84, 'cab:saloon', 'Kupélys: passenger light', 'KUPÉLYS'), turn('right', 'dim', 0.89, 0.84, 'cab:dim', 'Dimmer: light of the instruments', 'DIMMER'),
  turn('left', 'key', 0.22, 0.2, 'KeyR', 'Retningsvelger: change ends (R)', 'RETNING'), turn('left', 'blind', 0.22, 0.5, 'cab:blind', 'Solskjerm: sun blind down or up', 'SOLSKJERM'),
];
export const spot = (f: Plate, u: number, v: number, out = 0): THREE.Matrix4 => f.m.clone().multiply(at((u - 0.5) * f.w, (0.5 - v) * f.h, out));
/** A panel `back` radians from upright, turned to the driver by `yaw`. */
export const plate = (x: number, y: number, z: number, back: number, yaw: number, w: number, h: number, art: Rect): Plate => ({ m: at(x, y, z, 0, yaw).multiply(at(0, 0, 0, -back)), w, h, art });

/** The printed page with all panels, then a dark and a lit picture of every button. */
export const PAGE = [1024, 1024] as const, CAPS = { y: 800, size: 56 };
export const ART: Record<Panel, Rect> = { main: [0, 0, 1024, 366], right: [0, 372, 560, 420], left: [566, 372, 300, 420] };
/** Pictures that change: the speedometer with the two small gauges, and the little screen that was added later. */
export const LIVE = [768, 384] as const, DIAL: Rect = [0, 0, 384, 384], PULL: Rect = [390, 0, 186, 186], PRESS: Rect = [390, 192, 186, 186];
export const SLOW = [512, 320] as const;
/** Where those are on the main panel, by share of its width and height, with their width in metres. */
export const GAUGES = { dial: [0.5, 0.39, 0.165], pull: [0.278, 0.34, 0.09], press: [0.722, 0.34, 0.09] } as const;
/** The controller's hinge, where the SL18 has it too, and the red button for an emergency stop. */
export const PIVOT = new THREE.Vector3(-0.262, 1.69, -0.6), MUSHROOM = { face: 'left' as Panel, u: 0.24, v: 0.8, r: 0.028 };
export const LEVER = at(PIVOT.x, PIVOT.y - 0.01, PIVOT.z);
/** The added screen, on the post to the left. */
export const ADDED = { m: at(-0.56, 1.93, -0.62, 0, 0.72).multiply(at(0, 0, 0, -0.12)), w: 0.24, h: 0.15 };
