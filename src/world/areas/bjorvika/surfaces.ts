import { atDusk } from '../../../shade/dark';
import { flood } from '../../../shade/flood';
import { rooms } from '../../../shade/rooms';
import * as THREE from 'three';
import type { Weather } from '../../../sim/tram';

/**
 * Every facade in Bjørvika is one layer of a single array texture, drawn here in metres with y upwards.
 * A layer repeats every `w` by `h` metres. Glass is painted half see-through, which the shader reads as "reflects the sky".
 */
type Pen = CanvasRenderingContext2D;
interface Sheet { w: number; h: number; draw: (c: Pen, w: number, h: number) => void }
const SIZE = 512, STOREY = 3.65;

const rand = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const fill = (c: Pen, css: string, x: number, y: number, w: number, h: number) => { c.fillStyle = css; c.fillRect(x, y, w, h); };
/** A pane: wipes what is there and paints `css` at half strength. `lit` from 0 to 1 is how bright the room behind is. */
function pane(c: Pen, x: number, y: number, w: number, h: number, css: string, lit = 0): void {
  c.clearRect(x, y, w, h);
  c.globalAlpha = 0.5; fill(c, css, x, y, w, h); c.globalAlpha = 1;
  if (lit > 0) { c.globalCompositeOperation = 'source-atop'; fill(c, `rgba(255,224,170,${lit})`, x, y, w, h); c.globalCompositeOperation = 'source-over'; }
}
/** Marks that lie on glass without making it dull. */
function over(c: Pen, css: string, x: number, y: number, w: number, h: number): void { c.globalCompositeOperation = 'source-atop'; fill(c, css, x, y, w, h); c.globalCompositeOperation = 'source-over'; }
const pick = <T>(r: () => number, list: readonly T[]): T => list[Math.floor(r() * list.length)];
function grit(c: Pen, w: number, h: number, strength: number, n = 900): void {
  const r = rand(77);
  for (let i = 0; i < n; i++) fill(c, `rgba(${r() > 0.5 ? '0,0,0' : '255,255,255'},${r() * strength})`, r() * w, r() * h, w / 40, h / 60);
}

const sheets = {
  /** Smooth, for anything coloured by its vertices. */
  plain: { w: 4, h: 4, draw: (c, w, h) => { fill(c, '#ffffff', 0, 0, w, h); grit(c, w, h, 0.03); } },

  /** PwC building: dark glass in bands between white floor edges. */
  bands: { w: 10.8, h: STOREY * 4, draw: (c, w, h) => {
    const r = rand(5);
    fill(c, '#1d262d', 0, 0, w, h);
    for (let f = 0; f < 4; f++) for (let i = 0; i < 8; i++) {
      const x = i * 1.35, y = f * STOREY;
      pane(c, x + 0.04, y + 0.62, 1.27, STOREY - 0.66, pick(r, ['#24363f', '#2c434c', '#1f2f3a', '#35505a', '#27404a']), r() < 0.2 ? 0.16 : 0);
      if (r() < 0.3) for (let q = 0; q < 6; q++) over(c, 'rgba(180,200,205,.16)', x + 0.1 + q * 0.2, y + 0.62, 0.08, STOREY - 0.66);
      over(c, 'rgba(225,235,235,.16)', x + 0.04, y + STOREY - 0.5, 1.27, 0.4);
    }
    for (let f = 0; f < 4; f++) { fill(c, '#e3e7e8', 0, f * STOREY, w, 0.56); fill(c, '#a9b0b3', 0, f * STOREY, w, 0.07); }
  } },

  /** KLP, the white half: upright slots that wander a little, each with one splayed side. */
  slots: { w: 10.2, h: STOREY * 4, draw: (c, w, h) => {
    const r = rand(11);
    fill(c, '#e9e7e2', 0, 0, w, h); grit(c, w, h, 0.03);
    for (let f = 0; f <= 4; f++) fill(c, 'rgba(90,88,80,.28)', 0, f * STOREY - 0.02, w, 0.04);
    for (let i = 0; i < 8; i++) fill(c, 'rgba(90,88,80,.14)', i * 1.275, 0, 0.03, h);
    for (let f = 0; f < 4; f++) for (let i = 0; i < 4; i++) {
      const x = i * 2.55 + 0.7 + (r() - 0.5) * 0.5, y = f * STOREY + 0.85, way = r() > 0.5 ? 1 : -1, e = way > 0 ? x + 1.15 : x;
      c.fillStyle = way > 0 ? '#bdbab2' : '#fbfaf6';
      c.beginPath(); c.moveTo(e, y); c.lineTo(e + way * 0.5, y + 0.5); c.lineTo(e + way * 0.22, y + 2.2); c.lineTo(e, y + 2.2); c.fill();
      fill(c, '#faf9f5', x - 0.05, y - 0.12, 1.25, 0.12); fill(c, '#33383c', x, y, 1.15, 2.2);
      pane(c, x + 0.06, y + 0.06, 1.03, 2.08, pick(r, ['#39505e', '#2d3f4a', '#465f6d']), r() < 0.2 ? 0.2 : 0);
    }
  } },

  /** KLP, the dark half: upright panes of different blues. */
  panes: { w: 9.6, h: STOREY * 4, draw: (c, w, h) => {
    const r = rand(23);
    fill(c, '#171d22', 0, 0, w, h);
    for (let f = 0; f < 4; f++) for (let x = 0; x < w - 0.1;) {
      const b = pick(r, [0.6, 1.2, 1.2, 1.8]), d = Math.min(b, w - x), y = f * STOREY;
      pane(c, x + 0.05, y + 0.75, d - 0.1, STOREY - 0.85, pick(r, ['#2a3d4b', '#3b5568', '#52708a', '#22313c', '#64839a', '#1e2a33']), r() < 0.12 ? 0.18 : 0);
      pane(c, x + 0.05, y + 0.08, d - 0.1, 0.6, '#1c2830');
      x += d;
    }
  } },

  /** Deloitte: white skin with fans of sharp openings. */
  lace: { w: 16.6, h: 16.6, draw: (c, w, h) => {
    const r = rand(31);
    fill(c, '#eff1ef', 0, 0, w, h);
    for (let i = 0; i < 5; i++) { fill(c, 'rgba(110,120,120,.25)', i * (w / 5), 0, 0.03, h); fill(c, 'rgba(110,120,120,.25)', 0, i * (h / 5), w, 0.03); }
    const wedges: { p: [number, number][]; css: string }[] = [];
    for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
      const x = (i + 0.5 + (j % 2) * 0.5) * (w / 5) + (r() - 0.5) * 0.6, y = (j + 0.5) * (h / 5) + (r() - 0.5) * 0.6, n = pick(r, [1, 2, 2, 3]), start = r() * 6.3, css = pick(r, ['#2a3f4a', '#355060', '#22323a', '#456577']);
      for (let k = 0; k < n; k++) {
        const a = start + k * 1.02, q = 1.35 + r() * 0.75, e = 1.35 + r() * 0.75, m = a + 0.45, o = n === 1 ? -0.8 : 0.14;
        wedges.push({ p: [[x + Math.cos(m) * o, y + Math.sin(m) * o], [x + Math.cos(a) * q, y + Math.sin(a) * q], [x + Math.cos(a + 0.9) * e, y + Math.sin(a + 0.9) * e]], css });
      }
    }
    for (const { p, css } of wedges) for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
      const path = () => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy))); c.closePath(); };
      path(); c.globalCompositeOperation = 'destination-out'; c.fill();
      path(); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.5; c.fillStyle = css; c.fill(); c.globalAlpha = 1;
    }
  } },

  /** Visma: a screen of long thin dashes in which the storeys get lost. */
  dashes: { w: 16, h: STOREY * 4, draw: (c, w, h) => {
    const r = rand(47), rows = 28, d = h / rows;
    fill(c, '#1c1d1f', 0, 0, w, h);
    for (let j = 0; j < rows; j++) for (let x = 0; x < w;) {
      const b = Math.min(0.8 + r() * 3.4, w - x), view = j % 7 > 2 && j % 7 < 6, glass = r() < (view ? 0.62 : 0.2);
      if (glass) pane(c, x + 0.03, j * d + 0.04, b - 0.06, d - 0.08, pick(r, ['#4c666f', '#6b8890', '#a9bfc4', '#36474e', '#8aa5ad']), r() < 0.1 ? 0.25 : 0);
      else fill(c, pick(r, ['#262728', '#2e2f30', '#2a2a2b', '#3d3e3f', '#1e1f20']), x + 0.03, j * d + 0.04, b - 0.06, d - 0.08);
      x += b;
    }
  } },

  /** MAD: grey metal cassettes around recessed balconies lined with wood. */
  loggias: { w: 14.4, h: 3.05 * 4, draw: (c, w, h) => {
    const r = rand(59), s = 3.05;
    fill(c, '#c3c7ca', 0, 0, w, h);
    for (let i = 0; i < 12; i++) fill(c, 'rgba(60,66,72,.35)', i * 1.2, 0, 0.04, h);
    for (let f = 0; f < 4; f++) {
      fill(c, 'rgba(60,66,72,.5)', 0, f * s, w, 0.07);
      for (let i = r() > 0.5 ? 0 : 1; i < 12;) {
        const n = pick(r, [1, 2, 3, 4]), b = Math.min(n, 12 - i) * 1.2, x = i * 1.2, y = f * s;
        if (n > 1) {
          fill(c, '#14171a', x, y + 0.07, b, s - 0.35);
          fill(c, pick(r, ['#5f3b29', '#6d4631', '#4b3125']), x + b * 0.62, y + 0.07, b * 0.38, s - 0.42);
          pane(c, x + 0.1, y + 0.1, b * 0.52, s - 0.6, '#2b3a44', r() < 0.4 ? 0.25 : 0);
          fill(c, 'rgba(205,212,216,.75)', x, y + 1.1, b, 0.06);
          for (let q = 0.1; q < b; q += 0.14) fill(c, 'rgba(160,168,172,.5)', x + q, y + 0.1, 0.03, 1);
          fill(c, 'rgba(0,0,0,.45)', x, y + s - 0.75, b, 0.45);
        } else pane(c, x + 0.15, y + 0.5, 0.9, 2, '#33454f', r() < 0.3 ? 0.2 : 0);
        i += n + pick(r, [1, 1, 2]);
      }
    }
  } },

  /** DNB west: black panels at different depths, square windows strewn about. */
  pixels: { w: 10.8, h: STOREY * 4, draw: (c, w, h) => {
    const r = rand(67), u = 0.9;
    fill(c, '#24272c', 0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const x = Math.floor(r() * 12) * u, y = Math.floor(r() * 16) * (h / 16), b = pick(r, [1, 2]) * u, t = h / 16;
      fill(c, pick(r, ['#2d3137', '#1c1f23', '#34383e']), x, y, b, t); fill(c, '#0d0f11', x, y, b, 0.09); fill(c, '#41464d', x, y + t - 0.05, b, 0.05);
    }
    for (let f = 0; f < 4; f++) for (let i = 0; i < 4; i++) {
      const big = r() > 0.35, b = big ? 1.75 : 0.95, x = i * 2.7 + 0.2 + r() * (2.3 - b), y = f * STOREY + 0.75 + r() * 0.5;
      fill(c, '#0c0e10', x - 0.06, y - 0.06, b + 0.12, (big ? 1.95 : 1) + 0.12);
      pane(c, x, y, b, big ? 1.95 : 1, pick(r, ['#5c7d92', '#4a6879', '#7496aa', '#38505d']), r() < 0.2 ? 0.25 : 0);
    }
  } },

  /** Plain office glass. */
  curtain: { w: 9.6, h: STOREY * 4, draw: (c, w, h) => {
    const r = rand(83);
    fill(c, '#20272d', 0, 0, w, h);
    for (let f = 0; f < 4; f++) for (let i = 0; i < 6; i++) { pane(c, i * 1.6 + 0.05, f * STOREY + 0.5, 1.5, STOREY - 0.55, pick(r, ['#3a5260', '#33495a', '#456171', '#2d404c']), r() < 0.2 ? 0.15 : 0); pane(c, i * 1.6 + 0.05, f * STOREY + 0.08, 1.5, 0.37, '#26343d'); }
  } },

  /** DNB middle: pale brown brick, two windows to every six-metre cube. */
  brick: { w: 12, h: STOREY * 4, draw: (c, w, h) => {
    const r = rand(91);
    fill(c, '#958779', 0, 0, w, h);
    for (let j = 0; j < h / 0.2; j++) for (let x = -(j % 2) * 0.3; x < w; x += 0.6) fill(c, pick(r, ['#988a7c', '#8d7f71', '#a09385', '#938577', '#86786b']), x + 0.02, j * 0.2 + 0.02, 0.56, 0.16);
    for (let f = 0; f < 4; f++) for (let i = 0; i < 4; i++) {
      const x = i * 3 + 0.5, y = f * STOREY + 0.75;
      fill(c, '#4a433a', x - 0.06, y - 0.06, 2.12, 2.42); fill(c, '#c9bfae', x - 0.06, y - 0.14, 2.12, 0.1);
      for (const d of [0, 1]) pane(c, x + 0.06 + d, y + 0.06, 0.88, 2.2, pick(r, ['#3f5663', '#4d6877', '#31444f', '#5d7a8a']), r() < 0.18 ? 0.22 : 0);
    }
  } },

  /** DNB middle: white fins close together in front of glass, on the terraces. */
  fins: { w: 6, h: STOREY * 2, draw: (c, w, h) => {
    const r = rand(97);
    for (let i = 0; i < 6; i++) for (let f = 0; f < 2; f++) pane(c, i, f * STOREY, 1, STOREY, pick(r, ['#50626c', '#42535d', '#5d727c']), r() < 0.2 ? 0.2 : 0);
    for (let i = 0; i < 12; i++) fill(c, '#eef0ee', i * 0.5, 0, 0.17, h);
    for (const y of [0, STOREY]) fill(c, '#e4e6e3', 0, y, w, 0.3);
  } },

  /** The Carve: white stone with square windows. */
  carve: { w: 10.4, h: STOREY * 4, draw: (c, w, h) => {
    const r = rand(101);
    fill(c, '#f0efeb', 0, 0, w, h); grit(c, w, h, 0.025);
    for (let f = 0; f < 8; f++) fill(c, 'rgba(100,100,95,.22)', 0, f * STOREY / 2, w, 0.03);
    for (let i = 0; i < 8; i++) fill(c, 'rgba(100,100,95,.16)', i * 1.3, 0, 0.03, h);
    for (let f = 0; f < 4; f++) for (let i = 0; i < 4; i++) {
      const x = i * 2.6 + 0.5, y = f * STOREY + 0.95;
      fill(c, '#c7c5bd', x - 0.08, y - 0.08, 1.76, 1.96); fill(c, '#2b2f33', x, y, 1.6, 1.8);
      pane(c, x + 0.07, y + 0.07, 1.46, 1.66, pick(r, ['#3c4f5b', '#2e3e48', '#4d6372']), r() < 0.25 ? 0.28 : 0);
    }
  } },

  /** The wood inside the cut of The Carve, with its terraces. */
  timber: { w: 10.5, h: STOREY, draw: (c, w, h) => {
    const r = rand(113);
    fill(c, '#9a5526', 0, 0, w, h);
    for (let y = 0; y < h; y += 0.16) fill(c, pick(r, ['#a85e2b', '#96511f', '#b36a35', '#a05828']), 0, y, w, 0.13);
    for (const x of [0.4, 5.6]) { fill(c, '#e4e2dc', x, 0.1, 4.3, 2.5); for (const d of [0, 1.4, 2.8]) pane(c, x + 0.1 + d, 0.2, 1.3, 2.3, '#33424b', r() < 0.5 ? 0.25 : 0); }
    fill(c, '#5c3013', 0, h - 0.8, w, 0.1);
  } },

  /** The library: bands of frosted glass and clear slits, pinned at the corners. */
  frosted: { w: 9.6, h: 7.6, draw: (c, w, h) => {
    const r = rand(127);
    fill(c, '#e6eeeb', 0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      const x = i * 1.2 + 0.36 + (r() - 0.5) * 0.16, b = pick(r, [0.5, 0.56, 0.62]);
      pane(c, x, 0.45, b, h - 0.75, pick(r, ['#3f5453', '#4c6362', '#334546', '#587070']), r() < 0.35 ? 0.16 : 0);
      over(c, 'rgba(232,240,238,.55)', x - 0.08, 0, 0.06, h); over(c, 'rgba(80,100,98,.35)', x + b + 0.02, 0, 0.05, h);
      for (let y = 0.5; y < h; y += 1.2) { fill(c, 'rgba(120,134,132,.9)', x - 0.14, y, 0.05, 0.05); fill(c, 'rgba(120,134,132,.6)', x + b + 0.08, y, 0.05, 0.05); }
    }
    for (const y of [0, h / 2]) over(c, 'rgba(95,115,112,.35)', 0, y, w, 0.07);
    fill(c, '#e6ecea', 0, h - 0.24, w, 0.24);
  } },

  /** MUNCH: perforated aluminium sheets. The waves are real; this is only their seams and the dim rooms behind. */
  sheet: { w: 12, h: 9, draw: (c, w, h) => {
    const r = rand(131);
    fill(c, '#e2e4e4', 0, 0, w, h);
    for (let i = 0; i < 5; i++) fill(c, 'rgba(60,70,78,.12)', Math.floor(r() * 5) * 2.4, r() * h, 2.4 * pick(r, [1, 2]), 1 + r() * 2);
    for (let i = 0; i < 5; i++) { fill(c, 'rgba(70,74,76,.5)', i * 2.4, 0, 0.05, h); fill(c, 'rgba(255,255,255,.35)', i * 2.4 + 0.05, 0, 0.04, h); }
    for (let i = 0; i < 1600; i++) fill(c, 'rgba(50,54,58,.2)', r() * w, r() * h, 0.05, 0.05);
  } },

  /** Carrara marble on the opera's roof, in long slabs that run up the slope. */
  marble: { w: 24, h: 24, draw: (c, w, h) => {
    const r = rand(149);
    fill(c, '#e4e3de', 0, 0, w, h);
    for (let x = 0; x < w;) {
      const b = Math.min(pick(r, [1.5, 2, 2.5]), w - x);
      for (let y = 0; y < h;) { const l = Math.min(3 + r() * 5, h - y); fill(c, pick(r, ['#ecebe7', '#e6e4df', '#f0efec', '#dedcd6', '#e9e7e1']), x + 0.04, y + 0.04, b - 0.08, l - 0.08); y += l; }
      fill(c, 'rgba(120,118,110,.35)', x, 0, 0.05, h);
      x += b;
    }
    for (let i = 0; i < 7; i++) fill(c, 'rgba(105,105,100,.35)', 0, r() * h, w * (0.3 + r() * 0.5), 0.09);
    grit(c, w, h, 0.05, 700);
  } },

  /** White aluminium on the opera's stage tower and workshops, punched with small dots. */
  cassette: { w: 12, h: 7.2, draw: (c, w, h) => {
    const r = rand(157);
    fill(c, '#e4e6e5', 0, 0, w, h);
    for (let j = 0; j < 12; j++) for (let x = -(r() * 2); x < w;) { const b = 1.5 + r() * 2.5; fill(c, pick(r, ['#e8eae9', '#e1e3e3', '#eceeed', '#e5e8e7']), x, j * 0.6, b, 0.6); fill(c, 'rgba(110,118,120,.3)', x, j * 0.6, 0.03, 0.6); x += b; }
    for (let j = 0; j < 12; j++) fill(c, 'rgba(110,118,120,.3)', 0, j * 0.6, w, 0.03);
    for (let i = 0; i < 700; i++) fill(c, 'rgba(150,158,160,.35)', r() * w, r() * h, 0.08, 0.08);
  } },

  /** Oak staves of the wall around the auditorium. */
  oak: { w: 6, h: 6, draw: (c, w, h) => {
    const r = rand(163);
    for (let x = 0; x < w; x += 0.15) { const y = Math.sin((x / w) * Math.PI * 2) * 0.7 + 3; fill(c, pick(r, ['#b07a45', '#9d6a39', '#bb864f', '#a6713d']), x, 0, 0.15, h); fill(c, 'rgba(60,32,12,.5)', x, 0, 0.02, h); fill(c, 'rgba(60,32,12,.5)', x, y, 0.15, 0.2); }
  } },

  /** Roofs: grey felt in strips. */
  felt: { w: 12, h: 12, draw: (c, w, h) => {
    const r = rand(173);
    for (let i = 0; i < 8; i++) fill(c, pick(r, ['#63676a', '#5d6163', '#686c6e', '#606467']), i * 1.5, 0, 1.5, h);
    for (let i = 0; i < 8; i++) fill(c, 'rgba(30,32,34,.45)', i * 1.5, 0, 0.05, h);
    grit(c, w, h, 0.07);
  } },

  /** Oslo Atrium: pale stone with paired windows. */
  office: { w: 10.8, h: 3.75 * 2, draw: (c, w, h) => {
    const r = rand(179);
    fill(c, '#cdc9bf', 0, 0, w, h); grit(c, w, h, 0.04);
    for (let j = 0; j < 12; j++) fill(c, 'rgba(90,86,76,.22)', 0, j * 0.625, w, 0.03);
    for (let f = 0; f < 2; f++) for (let i = 0; i < 3; i++) { const x = i * 3.6 + 0.35, y = f * 3.75 + 0.9; fill(c, '#5c6467', x, y, 2.9, 2.3); for (let d = 0; d < 3; d++) pane(c, x + 0.06 + d * 0.95, y + 0.06, 0.88, 2.18, pick(r, ['#41535c', '#4f646e', '#35454d']), r() < 0.2 ? 0.2 : 0); }
  } },

  /** Oslo Atrium: tall glass on slim silver frames. */
  hall: { w: 9, h: 3.75 * 2, draw: (c, w, h) => {
    const r = rand(181);
    fill(c, '#a9b0b3', 0, 0, w, h);
    for (let f = 0; f < 4; f++) for (let i = 0; i < 6; i++) pane(c, i * 1.5 + 0.05, f * 1.875 + 0.05, 1.4, 1.775, pick(r, ['#4a6069', '#3a4d56', '#576f79', '#2f4049']), r() < 0.22 ? 0.2 : 0);
    for (const y of [0, 3.75]) over(c, 'rgba(225,228,226,.5)', 0, y, w, 0.35);
  } },

  /** Oslo Plaza: mirror glass in a light grid, the odd window ajar. */
  mirror: { w: 14.4, h: 13.6, draw: (c, w, h) => {
    const r = rand(191);
    fill(c, '#8d9ba2', 0, 0, w, h);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { pane(c, i * 1.8 + 0.06, j * 1.7 + 0.06, 1.68, 1.58, j % 2 ? pick(r, ['#58717d', '#627c88', '#4f6773']) : pick(r, ['#3f5560', '#4a626e', '#374b55'])); if (j % 2 === 0 && r() < 0.12) fill(c, '#161b1f', i * 1.8 + 0.5, j * 1.7 + 0.2, 0.7, 1.1); }
  } },

  /** Foot of the Plaza tower: stone in dark and light stripes. */
  stripes: { w: 9, h: 4, draw: (c, w) => {
    const r = rand(193);
    for (let j = 0; j < 8; j++) fill(c, j % 2 ? '#3f4245' : '#cfccc3', 0, j * 0.5, w, 0.5);
    for (const x of [0.7, 3.7, 6.7]) { fill(c, '#2a2e31', x, 0.8, 1.9, 2.5); for (const d of [0, 0.93]) pane(c, x + 0.06 + d, 0.86, 0.85, 2.38, '#42555f', r() < 0.4 ? 0.25 : 0); }
  } },

  /** Street level: tall panes, doors, lit rooms. */
  shop: { w: 14.4, h: 5, draw: (c, w, h) => {
    const r = rand(197);
    fill(c, '#23272a', 0, 0, w, h);
    for (let i = 0; i < 6; i++) {
      const x = i * 2.4, door = i % 3 === 1;
      pane(c, x + 0.07, 0.15, 2.26, 3.95, pick(r, ['#4a4c48', '#3c4548', '#55504a']), 0.2 + r() * 0.3);
      for (let q = 0; q < 5; q++) over(c, pick(r, ['rgba(250,232,200,.35)', 'rgba(20,18,16,.45)', 'rgba(150,120,90,.4)', 'rgba(235,235,230,.3)']), x + 0.2 + r() * 1.7, 0.15 + r() * 0.3, 0.2 + r() * 0.5, 0.7 + r() * 1.1);
      for (let q = 0; q < 3; q++) over(c, 'rgba(255,244,215,.8)', x + 0.4 + q * 0.7, 3.6, 0.22, 0.09);
      if (door) { over(c, '#1a1d20', x + 1.16, 0.15, 0.08, 2.5); over(c, '#1a1d20', x + 0.07, 2.62, 2.26, 0.1); for (const d of [1, 1.35]) over(c, '#c9cdd0', x + d, 1, 0.05, 0.6); }
    }
  } },
} satisfies Record<string, Sheet>;

export type Surface = keyof typeof sheets;
export const SURFACES: Record<Surface, { w: number; h: number }> = sheets;
export const SURFACE = Object.fromEntries(Object.keys(sheets).map((k, i) => [k, i])) as Record<Surface, number>;

const SKY: Record<Weather, { haze: string; top: string }> = { clear: { haze: '#cfdde6', top: '#4f8fc9' }, rain: { haze: '#98a4ab', top: '#6f7d87' }, snow: { haze: '#cdd5db', top: '#aab5be' } };

export class Finishes {
  private readonly haze = { value: new THREE.Color() };
  private readonly top = { value: new THREE.Color() };
  readonly wall: THREE.MeshStandardMaterial;
  readonly roof: THREE.MeshStandardMaterial;
  readonly clear: THREE.MeshStandardMaterial;
  readonly snow = new THREE.MeshStandardMaterial({ color: '#eef2f6', roughness: 0.95, shadowSide: THREE.DoubleSide });
  readonly sign: THREE.MeshStandardMaterial;

  constructor() {
    const faces = { value: paint() }, letters = lettering();
    const make = (o: THREE.MeshStandardMaterialParameters, textured: boolean) => {
      const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, ...o });
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, { faces, haze: this.haze, zenith: this.top });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace = uv;');
        // The alpha of the vertex colour says which layer to use. There is no environment map, so glass mirrors a sky worked out here.
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec2 vFace; uniform sampler2DArray faces; uniform vec3 haze, zenith;')
          .replace('#include <color_fragment>', textured
            ? 'vec4 face = texture(faces, vec3(vFace, floor(vColor.a * 255. + .5))); diffuseColor.rgb *= vColor.rgb * face.rgb; float shine = clamp((1. - face.a) * 2., 0., 1.);'
            : 'diffuseColor.rgb *= vColor.rgb; float shine = 1.;')
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .16, shine);')
          .replace('#include <opaque_fragment>', `
            if (shine > .01) {
              vec3 eye = normalize(vViewPosition), ripple = .012 * vec3(sin(vFace.x * 23. + vFace.y * 9.), sin(vFace.y * 31. + vFace.x * 7.), 0.), n = normalize(normal + ripple);
              vec3 r = inverseTransformDirection(reflect(-eye, n), viewMatrix);
              
              #ifdef AIR_LIT
                vec3 sky = airMirror(eye, n, .05) * .9;
              #else
                vec3 sky = mix(mix(haze * .34, haze, smoothstep(-.04, .16, r.y)), zenith, smoothstep(.1, .7, r.y));
              #endif
              float f = shine * mix(.25, 1., pow(1. - abs(dot(eye, n)), 4.));
              outgoingLight = mix(outgoingLight, sky, f); diffuseColor.a = max(diffuseColor.a, f);
            }
            #include <opaque_fragment>`);
      };
      m.customProgramCacheKey = () => `bjorvika-${textured}`;
      return m;
    };
    // Only the far sides of walls cast shadows, so that sunlit fronts do not shade themselves in stripes.
    this.wall = flood(rooms(make({ shadowSide: THREE.BackSide }, true), { pane: 'shine', many: 0.5, strength: 0.5 }), 'opera');
    this.roof = make({ shadowSide: THREE.DoubleSide }, true);
    this.clear = make({ transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }, false);
    this.sign = new THREE.MeshStandardMaterial({ map: letters, emissiveMap: letters, emissive: '#ffffff', emissiveIntensity: 0.25, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
    atDusk((dark) => { this.sign.emissiveIntensity = 0.25 + 0.5 * dark; });
  }

  setWeather(w: Weather): void {
    this.haze.value.set(SKY[w].haze); this.top.value.set(SKY[w].top);
    const wet = w === 'rain';
    for (const m of [this.wall, this.roof]) { m.color.setScalar(wet ? 0.82 : 1); m.roughness = wet ? 0.6 : 0.86; }
  }
}

function paint(): THREE.DataArrayTexture {
  const list: Sheet[] = Object.values(sheets), data = new Uint8Array(SIZE * SIZE * 4 * list.length), el = document.createElement('canvas');
  el.width = el.height = SIZE;
  const c = el.getContext('2d', { willReadFrequently: true })!;
  list.forEach(({ w, h, draw }, i) => {
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, SIZE, SIZE);
    c.setTransform(SIZE / w, 0, 0, -SIZE / h, 0, SIZE);
    draw(c, w, h);
    data.set(c.getImageData(0, 0, SIZE, SIZE).data, i * SIZE * SIZE * 4);
  });
  const t = new THREE.DataArrayTexture(data, SIZE, SIZE, list.length);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

const cell = (x: number, y: number, w: number, h: number) => [(x + 1) / 1024, 1 - (y + h - 1) / 512, (x + w - 1) / 1024, 1 - (y + 1) / 512] as const;
export const NAME = {
  klp: cell(0, 0, 256, 128), deloitte: cell(256, 0, 512, 128), visma: cell(0, 128, 384, 128), dnb: cell(384, 128, 256, 128), deichman: cell(0, 256, 512, 96),
  munch: cell(0, 352, 512, 160), radisson: cell(512, 352, 512, 160), foyen: cell(640, 128, 384, 128),
};

/** Names that really are on these buildings, in ordinary letters. */
function lettering(): THREE.Texture {
  const el = document.createElement('canvas');
  el.width = 1024; el.height = 512;
  const c = el.getContext('2d')!;
  c.textBaseline = 'middle'; c.textAlign = 'center';
  const put = (text: string, font: string, css: string, x: number, y: number, w: number, slant = 0) => { c.save(); c.translate(x, y); c.transform(1, 0, slant, 1, 0, 0); c.font = font; c.fillStyle = css; c.fillText(text, 0, 4, w); c.restore(); };
  const sans = '"Helvetica Neue", Arial, sans-serif';
  put('klp', `700 120px ${sans}`, '#7c2230', 128, 60, 240);
  put('Deloitte.', `700 112px ${sans}`, '#e9eef0', 512, 64, 480);
  put('VISMA', `700 96px ${sans}`, '#dfe5ea', 192, 192, 360);
  put('DNB', `700 104px ${sans}`, '#f0efe9', 512, 192, 230);
  put('FØYEN', `600 92px ${sans}`, '#eef1f3', 832, 192, 360);
  put('DEICHMAN', `600 80px ${sans}`, '#f2f5f5', 256, 304, 490);
  put('MUNCH', `900 150px ${sans}`, '#f4f5f4', 250, 432, 460, 0.18);
  put('Radisson', `italic 700 104px ${sans}`, '#1d2b4d', 690, 432, 340);
  c.fillStyle = '#1f3f9e'; c.fillRect(872, 384, 136, 96); put('BLU', `700 62px ${sans}`, '#ffffff', 940, 432, 120);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
