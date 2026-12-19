import * as THREE from 'three';
import { rooms } from '../../../shade/rooms';
import type { Weather } from '../../../sim/tram';
import { geometry } from '../../decks/model';
import { Mesher, type RGB, type Vec } from '../../mesh';
import { PALETTES } from '../../palette';
import { canvas } from '../karljohan/textures';
import type { Spot2 } from './plan';

/** Fronts that repeat upwards without end and lie beside each other in one picture: metres wide and high of what is painted. */
export const FRONT = { hall: [10.4, 7.2], rib: [12, 7.6], band: [14, 6.4], shops: [12, 7], blue: [6, 7.6], metal: [6, 6], pale: [12, 7], dark: [6, 6] } as const;
export type Front = keyof typeof FRONT;
const NAMES = Object.keys(FRONT) as Front[], S = 256;
const some = (i: number): number => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); };

const fronts = (): THREE.CanvasTexture => canvas(S * NAMES.length, S, (c) => {
  const box = (css: string, x: number, y: number, w: number, h: number): void => { c.fillStyle = css; c.fillRect(x, y, w, h); };
  const on = (n: Front, base: string, draw: (x: number) => void): void => { const x = NAMES.indexOf(n) * S; box(base, x, 0, S, S); draw(x); };
  // Blue tells the material what is glass: see shade/rooms.ts.
  const glass = ['#3d4a58', '#33404e', '#4a5968', '#2d3845'], pane = (i: number, x: number, y: number, w: number, h: number): void => { box(glass[Math.floor(some(i) * 4)], x, y, w, h); box('rgba(190,205,220,.14)', x, y, w, h * 0.18); };
  on('hall', '#5a4740', (x) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { pane(i + j * 4, x + i * 64 + 7, j * 128 + 18, 50, 92); box('#463631', x + i * 64 + 31, j * 128 + 18, 3, 92); box('#463631', x + i * 64 + 7, j * 128 + 76, 50, 3); } box('#4d3c36', x, 0, S, 5); box('#4d3c36', x, 128, S, 5); });
  on('rib', '#46352d', (x) => { for (let i = 0; i < 8; i++) { for (let j = 0; j < 2; j++) pane(20 + i + j * 8, x + i * 32 + 12, j * 128 + 14, 13, 86); box('#5d483d', x + i * 32, 0, 7, S); box('#33261f', x + i * 32 + 7, 0, 3, S); } });
  on('band', '#4b3a33', (x) => { for (let j = 0; j < 2; j++) { for (let i = 0; i < 8; i++) pane(50 + i + j * 8, x + i * 32 + 2, j * 128 + 44, 28, 58); box('#59463d', x, j * 128 + 8, S, 12); box('#392b25', x, j * 128 + 104, S, 4); } });
  on('shops', '#b59a83', (x) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { pane(80 + i + j * 4, x + i * 64 + 12, j * 128 + 34, 40, 60); box('#e0d6c8', x + i * 64 + 30, j * 128 + 34, 3, 60); box('#a1856f', x, j * 128 + 110, S, 5); } });
  on('blue', '#2c3844', (x) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const r = some(120 + i + j * 4); box(['#354c60', '#2f4356', '#3f576b', '#293a4a'][Math.floor(r * 4)], x + i * 64 + 3, j * 64 + 3, 58, 58); } });
  on('metal', '#8a8e90', (x) => { for (let i = 0; i < 16; i++) { box('#9ba0a2', x + i * 16, 0, 6, S); box('#757a7c', x + i * 16 + 12, 0, 3, S); } });
  on('pale', '#c3bdb2', (x) => { for (let j = 0; j < 2; j++) { for (let i = 0; i < 8; i++) pane(150 + i + j * 8, x + i * 32 + 3, j * 128 + 40, 26, 56); box('#aaa498', x, j * 128 + 2, S, 3); } });
  on('dark', '#17191c', (x) => { for (let i = 0; i < 200; i++) box(`rgba(90,96,104,${0.12 * some(i)})`, x + some(i + 300) * S, some(i + 600) * S, 8, 3); });
});

/** Ballast with concrete sleepers on it and two rails, 2.4 m long and 3.4 m wide: all there is of a track from far away. */
const bed = (): THREE.CanvasTexture => canvas(256, 256, (c) => {
  c.fillStyle = '#8d867c'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const v = some(i); c.fillStyle = v > 0.66 ? 'rgba(226,220,208,.34)' : v > 0.33 ? 'rgba(48,42,36,.34)' : 'rgba(140,112,86,.34)'; c.fillRect(some(i + 0.3) * 256, some(i + 0.6) * 256, 3 + v * 4, 3 + some(i + 0.9) * 4); }
  for (let j = 0; j < 4; j++) { c.fillStyle = 'rgba(30,26,22,.3)'; c.fillRect(32, j * 64 + 18, 192, 32); c.fillStyle = '#b4b0a7'; c.fillRect(34, j * 64 + 20, 188, 25); c.fillStyle = 'rgba(90,70,52,.45)'; c.fillRect(64, j * 64 + 20, 22, 25); c.fillRect(170, j * 64 + 20, 22, 25); }
  for (const x of [74, 182]) { c.fillStyle = '#5b4a3e'; c.fillRect(x - 5, 0, 10, 256); c.fillStyle = '#c3c8cc'; c.fillRect(x - 2, 0, 4, 256); }
});

/** Numbers of the tracks, the name of the station and the clock, side by side: see `SIGN`. */
export const SIGN = { number: (n: number): readonly [number, number, number, number] => { const i = n - 1, x = (i % 10) * 0.1, y = Math.floor(i / 10) * 0.25; return [x, 0.75 - y, x + 0.1, 1 - y]; }, name: [0, 0.25, 0.5, 0.5] as const, clock: [0.5, 0.25, 0.625, 0.5] as const, board: [0, 0, 0.5, 0.25] as const };
const signs = (): THREE.CanvasTexture => canvas(1280, 512, (c) => {
  c.fillStyle = '#12161c'; c.fillRect(0, 0, 1280, 512); c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let n = 1; n <= 19; n++) { const x = ((n - 1) % 10) * 128, y = Math.floor((n - 1) / 10) * 128; c.fillStyle = '#1d4f8c'; c.fillRect(x + 3, y + 3, 122, 122); c.fillStyle = '#ffffff'; c.font = 'bold 92px Arial, Helvetica, sans-serif'; c.fillText(String(n), x + 64, y + 70); }
  c.fillStyle = '#1d4f8c'; c.fillRect(0, 256, 640, 128); c.fillStyle = '#ffffff'; c.font = 'bold 96px Arial, Helvetica, sans-serif'; c.fillText('Oslo S', 320, 324);
  c.fillStyle = '#f4f4f0'; c.beginPath(); c.arc(720, 320, 60, 0, 7); c.fill(); c.strokeStyle = '#15181c'; c.lineCap = 'round'; for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; c.lineWidth = i % 3 ? 3 : 7; c.beginPath(); c.moveTo(720 + Math.cos(a) * 46, 320 + Math.sin(a) * 46); c.lineTo(720 + Math.cos(a) * 55, 320 + Math.sin(a) * 55); c.stroke(); }
  c.lineWidth = 8; c.beginPath(); c.moveTo(720, 320); c.lineTo(694, 296); c.stroke(); c.lineWidth = 6; c.beginPath(); c.moveTo(720, 320); c.lineTo(752, 282); c.stroke();
  // Departures: lines of amber dots for words, as nobody can read them from the track.
  for (let r = 0; r < 5; r++) { c.fillStyle = r ? '#e8b84a' : '#f0f0ea'; for (const [x, w] of [[16, 70], [104, 190 + 60 * some(r)], [400, 40], [560, 50]]) c.fillRect(x, 396 + r * 23, w, 11); }
});

export type Skin = 'track' | 'front' | 'sign' | 'plain';
/** The materials of this part of town besides those of bridges. One of each, so that all of a kind is drawn at once. */
export class Look {
  readonly mats: Record<Skin, THREE.MeshStandardMaterial>;
  constructor() {
    const m = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, ...o }), words = signs();
    const track = bed(); track.wrapT = THREE.RepeatWrapping; track.anisotropy = 8;
    const front = fronts(); front.wrapT = THREE.RepeatWrapping; front.anisotropy = 4;
    this.mats = {
      track: m({ map: track, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
      front: rooms(m({ map: front, roughness: 0.55 }), { many: 0.5, strength: 0.34 }),
      sign: m({ map: words, emissiveMap: words, emissive: '#ffffff', emissiveIntensity: 0.3 }),
      /** Painted metal: trains, with panes that are lit at night. Not all that is bluish, as green trains would glow all over. */
      plain: rooms(m({ roughness: 0.42, metalness: 0.12 }), { many: 0.97, strength: 0.55, pane: 'smoothstep(.3, .5, (diffuseColor.b - diffuseColor.r) / (diffuseColor.b + .02)) * smoothstep(.1, .25, (diffuseColor.b - diffuseColor.g) / (diffuseColor.b + .02))' }),
    };
  }
  setWeather(w: Weather): void {
    const { track, front } = this.mats, k = new THREE.Color(PALETTES[w].ballast).getHSL({ h: 0, s: 0, l: 0 }).l / new THREE.Color(PALETTES.clear.ballast).getHSL({ h: 0, s: 0, l: 0 }).l;
    track.color.setScalar(w === 'snow' ? 1.35 : Math.min(1.2, k)); track.roughness = w === 'rain' ? 0.6 : 0.95;
    front.color.setScalar(w === 'rain' ? 0.82 : 1); front.roughness = w === 'rain' ? 0.4 : 0.55;
  }
  mesh(m: Mesher, x0: number, z0: number, mat: Skin | THREE.Material, shadow = true): THREE.Mesh | undefined {
    const part = m.part(); if (!part) return undefined;
    const mesh = new THREE.Mesh(geometry(part), typeof mat === 'string' ? this.mats[mat] : mat);
    mesh.position.set(x0, 0, z0); mesh.updateMatrix(); mesh.matrixAutoUpdate = false; mesh.castShadow = shadow; mesh.receiveShadow = true;
    return mesh;
  }
}

const WHITE: RGB = [255, 255, 255];
/** A wall between two places, its front to the right of whoever walks from a to b. The pattern is cut so that it fits from corner to corner. */
export function wall(m: Mesher, a: Spot2, b: Spot2, y0: number, y1: number, kind: Front, c: RGB = WHITE, foot = y0, top = y1): void {
  const [wide, high] = FRONT[kind], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / wide)), u = NAMES.indexOf(kind) / NAMES.length, pad = 0.004 / NAMES.length * 2;
  const full = l / wide < 0.75 ? Math.max(0.12, l / wide) : 1;
  for (let i = 0; i < n; i++) {
    const p = (k: number, y: number): Vec => [a[0] + ((b[0] - a[0]) * k) / n, y, a[1] + ((b[1] - a[1]) * k) / n], t = (k: number): number => y1 + (top - y1) * (k / n);
    m.quad(p(i, y0), p(i + 1, y0), p(i + 1, t(i + 1)), p(i, t(i)), c, 255, [u + pad, (y0 - foot) / high, u + full / NAMES.length - pad, (y1 - foot) / high]);
  }
}
const turn = (p: readonly Spot2[]): number => p.reduce((s, [x, z], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * z; }, 0);
/** An outline in the order in which `wall` looks outwards. */
export const outward = (p: readonly Spot2[]): Spot2[] => (turn(p) > 0 ? [...p].reverse() : [...p]);
/** Walls all round an outline. `skip` leaves some out, by number in the outline as given here. */
export function walls(m: Mesher, p: readonly Spot2[], y0: number, y1: number, kind: Front, c?: RGB, foot?: number): void { const q = outward(p); q.forEach((a, i) => wall(m, a, q[(i + 1) % q.length], y0, y1, kind, c, foot)); }
/** A flat roof, floor or ceiling over an outline. */
export function lid(m: Mesher, p: readonly Spot2[], y: number | ((x: number, z: number) => number), c: RGB, down = false, holes: readonly (readonly Spot2[])[] = []): void {
  const all = [...p, ...holes.flat()], h = typeof y === 'number' ? (): number => y : y, v = (q: readonly Spot2[]): THREE.Vector2[] => q.map(([a, b]) => new THREE.Vector2(a, b));
  for (const t of THREE.ShapeUtils.triangulateShape(v(p), holes.map(v))) {
    const [a, b, d] = t.map((i): Vec => [all[i][0], h(...all[i]), all[i][1]]), up = (b[0] - a[0]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[0] - a[0]) < 0;
    if (up !== down) m.quad(a, b, d, d, c); else m.quad(a, d, b, b, c);
  }
}
