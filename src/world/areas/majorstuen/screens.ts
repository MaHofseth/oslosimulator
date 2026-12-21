import * as THREE from 'three';
import { at, floor, rails, STATION, STONES } from './plan';
import type { Yard } from './station';

/*
 * The big advertising screens between the tracks, since the station opened again: a landscape screen in a black frame with a
 * deeper strip along its foot, on five short black legs from a concrete plinth, its back to the white fence and its face to the platform across the
 * track. They show the same few adverts, each its own, in turn.
 */

/** Where they stand, as [s along the tracks, which side they face: -1 the platform into town, 1 the one out]. */
export const SCREENS: readonly (readonly [s: number, side: -1 | 1])[] = [[58, -1], [88, -1], [118, -1], [148, -1], [64, 1], [94, 1], [124, 1], [154, 1]];
const WIDE = 3.3, HIGH = 2.05, DEEP = 0.22, FOOT = 0.22, EDGE = 0.07;
/** The back of each against the fence, which stands at d 0.09 to 0.21. */
const BACK = { [-1]: 0.06, [1]: 0.24 } as const;
/** The foot of the frame stands this much above the platforms, on short legs from a concrete plinth this much below them. */
const LIFT = 0.12, PLINTH = 0.5;
const ground = (s: number): number => rails(s) - STONES, low = (s: number): number => floor(s) + LIFT, plinth = (s: number): number => floor(s) - PLINTH;

/** The frames and legs, in the station's frame. */
export function stands(b: Yard): void {
  for (const [s, side] of SCREENS) {
    const d0 = BACK[side], d1 = d0 + side * DEEP, y0 = low(s), g = plinth(s), [s0, s1] = [s - WIDE / 2, s + WIDE / 2];
    b.cube(s0 - 0.05, d0, s1 + 0.05, d1 + side * 0.12, ground(s) - 0.2, g, '#aaa69d', 0.85); // the plinth
    b.cube(s0, d0, s1, d1, y0, y0 + HIGH, '#17181a', 0.8);
    b.cube(s0 + 0.05, d1, s1 - 0.05, d1 + side * 0.015, y0 + 0.02, y0 + FOOT - 0.03, '#0b0c0d', 0.7); // the strip along the foot, a little proud
    b.cube(s0 + 0.1, d0 + side * 0.04, s1 - 0.1, d1 - side * 0.04, g, g + 0.12, '#151617', 0.7); // the bar the legs stand on
    for (const k of [-1.4, -0.7, 0, 0.7, 1.4]) b.cube(s + k - 0.045, d0 + side * 0.07, s + k + 0.045, d1 - side * 0.07, g + 0.1, y0, '#1d1e20', 0.8);
    b.block([s0, -Math.max(d0, d1), s1, -Math.min(d0, d1)], ground(s), y0 + HIGH);
  }
}

/** The adverts, all made up: each a cell of one strip of pictures. */
const ADS: readonly ((g: CanvasRenderingContext2D, w: number, h: number) => void)[] = [
  (g, w, h) => { // a bakery
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#f6b347'); sky.addColorStop(1, '#d9661f'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff3dc'; g.beginPath(); g.ellipse(w * 0.72, h * 0.58, w * 0.18, h * 0.24, -0.25, 0, 7); g.fill(); g.fillStyle = '#c98a3c'; g.beginPath(); g.ellipse(w * 0.72, h * 0.56, w * 0.15, h * 0.18, -0.25, 0, 7); g.fill();
    words(g, ['Fersk bakst', 'hver morgen'], w * 0.07, h * 0.36, h * 0.17, '#fff'); words(g, ['Bakeriet på hjørnet'], w * 0.07, h * 0.82, h * 0.08, '#4a1d06');
  },
  (g, w, h) => { // the forest
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#9fd0e8'); sky.addColorStop(1, '#e8f3f0'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#5f8a6a'; g.beginPath(); g.moveTo(0, h * 0.7); g.lineTo(w * 0.3, h * 0.42); g.lineTo(w * 0.55, h * 0.6); g.lineTo(w * 0.8, h * 0.38); g.lineTo(w, h * 0.55); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = '#244c34'; for (let i = 0; i < 14; i++) { const x = (i / 13) * w, t = h * (0.62 + 0.08 * Math.sin(i * 1.7)); g.beginPath(); g.moveTo(x, t); g.lineTo(x - w * 0.035, h); g.lineTo(x + w * 0.035, h); g.fill(); }
    words(g, ['Marka venter'], w * 0.06, h * 0.2, h * 0.16, '#123222'); words(g, ['Ta T-banen til Sognsvann'], w * 0.06, h * 0.34, h * 0.075, '#123222');
  },
  (g, w, h) => { // a series
    g.fillStyle = '#071626'; g.fillRect(0, 0, w, h); const glow = g.createRadialGradient(w * 0.7, h * 0.45, 4, w * 0.7, h * 0.45, w * 0.45); glow.addColorStop(0, '#2d6fa3'); glow.addColorStop(1, 'rgba(7,22,38,0)'); g.fillStyle = glow; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0d2b45'; g.beginPath(); g.moveTo(w * 0.45, h); g.lineTo(w * 0.62, h * 0.35); g.lineTo(w * 0.76, h * 0.55); g.lineTo(w * 0.9, h * 0.3); g.lineTo(w, h * 0.5); g.lineTo(w, h); g.fill();
    words(g, ['FJORDEN'], w * 0.06, h * 0.45, h * 0.22, '#e9f2fb', 800); words(g, ['Ny serie. Alle episoder fredag'], w * 0.06, h * 0.66, h * 0.07, '#9cc3e4');
  },
  (g, w, h) => { // a sale
    g.fillStyle = '#c8202b'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.arc(w * 0.79, h * 0.5, h * 0.3, 0, 7); g.fill();
    g.textAlign = 'center'; words(g, ['−50 %'], w * 0.79, h * 0.5, h * 0.15, '#c8202b', 800); g.textAlign = 'left';
    words(g, ['Vintersalg'], w * 0.06, h * 0.4, h * 0.16, '#fff', 800); words(g, ['Bare denne uka'], w * 0.06, h * 0.6, h * 0.075, '#ffe1e1');
  },
];
function words(g: CanvasRenderingContext2D, lines: readonly string[], x: number, y: number, size: number, css: string, weight = 700): void {
  g.fillStyle = css; g.font = `${weight} ${size}px "Helvetica Neue", Arial, sans-serif`; g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, x, y + i * size * 1.1));
}

/** How long each advert is up, in seconds. */
export const TURN = 9;

/** The faces that light up, in the world, with the adverts going round. */
export function faces(): THREE.Mesh {
  const W = 512, H = 288, c = document.createElement('canvas'); c.width = W * ADS.length; c.height = H;
  const g = c.getContext('2d')!; ADS.forEach((draw, i) => { g.save(); g.translate(i * W, 0); g.beginPath(); g.rect(0, 0, W, H); g.clip(); draw(g, W, H); g.restore(); });
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.anisotropy = 4;
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], cell = 1 / ADS.length;
  SCREENS.forEach(([s, side], i) => {
    const d = BACK[side] + side * (DEEP + 0.004), y0 = low(s) + FOOT, y1 = low(s) + HIGH - EDGE, u0 = (i % ADS.length) * cell;
    // Seen from across the track the picture reads from left to right: against s on the side into town, with it on the other.
    const corner = (f: number, y: number): number[] => { const [x, z] = at(s + f * (WIDE / 2 - EDGE), d); return [x, y, z]; };
    const left = -side, a = corner(left, y0), b = corner(-left, y0), e = corner(-left, y1), h = corner(left, y1);
    for (const [p, u, v] of [[a, 0, 0], [b, 1, 0], [e, 1, 1], [a, 0, 0], [e, 1, 1], [h, 0, 1]] as const) { pos.push(...p); uv.push(u0 + u * cell, v); nor.push(side * STATION.nx, 0, side * STATION.nz); }
  });
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 0.35, color: '#3a3a3a', emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.85 }));
  m.name = 'majorstuen screens';
  m.onBeforeRender = () => { map.offset.x = (Math.floor(performance.now() / 1000 / TURN) % ADS.length) * cell; };
  return m;
}
