/** Pictures for the stations underground: the small repeating ones on walls, ceilings and floors, and one sheet with all signs, screens, maps and made-up adverts. */
import * as THREE from 'three';
import { Mesher, type Vec } from '../../mesh';
import { Atlas, type Rect } from '../../stops/atlas';

type C = CanvasRenderingContext2D;
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const canvas = (w: number, h: number, draw: (c: C) => void, repeat = true): THREE.CanvasTexture => {
  const e = document.createElement('canvas'); e.width = w; e.height = h; draw(e.getContext('2d')!);
  const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
};
/** A steady scatter of numbers from 0 to 1. */
const dice = (seed: number): (() => number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s % 10000) / 10000; }; };

/** How many metres one picture covers, across and up: uv is metres over this (parts.ts, `sheet`). */
export const SPAN = { tile: 0.9, deck: 1.2, slab: 2.4, web: 1.2 } as const;

/** Square glazed tiles with a dark joint, six to a side. White: the colour comes from the shape. */
export const tiles = (): THREE.Texture => canvas(256, 256, (c) => {
  const r = dice(7); c.fillStyle = '#5b5a56'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const s = 256 / 6, v = 236 + Math.floor(r() * 19); c.fillStyle = `rgb(${v},${v},${v - 3})`; c.fillRect(i * s + 2, j * s + 2, s - 4, s - 4); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(i * s + 4, j * s + 4, s - 8, 3); }
});
/** Sheets of folded metal: ridges across u. */
export const deck = (): THREE.Texture => canvas(128, 8, (c) => {
  for (let i = 0; i < 4; i++) { const x = i * 32, g = c.createLinearGradient(x, 0, x + 32, 0); for (const [at, v] of [[0, 250], [0.42, 238], [0.5, 120], [0.58, 178], [0.9, 196], [0.96, 255], [1, 250]] as const) g.addColorStop(at, `rgb(${v},${v},${v})`); c.fillStyle = g; c.fillRect(x, 0, 32, 8); }
});
/** Stone slabs laid in rows. */
export const slabs = (): THREE.Texture => canvas(512, 512, (c) => {
  const r = dice(31); c.fillStyle = '#6e6d69'; c.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 8; j++) for (let i = -1, x = -r() * 90; x < 512; i++) { const w = 70 + r() * 90, v = 196 + Math.floor(r() * 50); c.fillStyle = `rgb(${v},${v - 2},${v - 7})`; c.fillRect(x + 1.5, j * 64 + 1.5, w - 3, 61); x += w; }
  for (let i = 0; i < 2600; i++) { c.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.08)'; c.fillRect(r() * 512, r() * 512, 2, 2); }
});
/** The web of a rib with a row of round holes, seen through where they are. */
export const web = (): THREE.Texture => canvas(256, 64, (c) => {
  c.clearRect(0, 0, 256, 64); c.fillStyle = '#ffffff'; c.fillRect(0, 0, 256, 64); c.globalCompositeOperation = 'destination-out';
  for (const x of [64, 192]) { c.beginPath(); c.arc(x, 32, 19, 0, 7); c.fill(); }
});

/* --- The sheet with signs --- */

const fill = (c: C, css: string, w: number, h: number): void => { c.fillStyle = css; c.fillRect(0, 0, w, h); };
function text(c: C, s: string, x: number, y: number, size: number, css: string, { most = 9999, weight = 600, align = 'left' as CanvasTextAlign } = {}): void {
  c.font = `${weight} ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = css; c.fillText(s, x, y, most);
}
/** The round T of the underground, black on white with a black ring. */
export function tee(c: C, x: number, y: number, r: number, ink = '#15181c', paper = '#ffffff'): void {
  c.fillStyle = paper; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = ink; c.lineWidth = r * 0.13; c.beginPath(); c.arc(x, y, r * 0.84, 0, 7); c.stroke();
  c.fillStyle = ink; c.fillRect(x - r * 0.45, y - r * 0.46, r * 0.9, r * 0.21); c.fillRect(x - r * 0.12, y - r * 0.46, r * 0.24, r * 1);
}
function arrow(c: C, x: number, y: number, r: number, turn: number): void {
  c.save(); c.translate(x, y); c.rotate(turn); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  c.strokeStyle = '#15181c'; c.lineWidth = r * 0.24; c.beginPath(); c.moveTo(0, r * 0.62); c.lineTo(0, -r * 0.55); c.moveTo(-r * 0.45, -r * 0.1); c.lineTo(0, -r * 0.58); c.lineTo(r * 0.45, -r * 0.1); c.stroke(); c.restore();
}
/** The colours of the metro's lines on maps. */
export const LINE: Record<string, string> = { '1': '#0c91b2', '2': '#e85526', '3': '#a05da5', '4': '#1b3d8f', '5': '#4ba344' };

/** What can be on a board. `minutes` of a screen are worked out from the clock each time it is drawn. */
export type Face =
  /** The station's name, white on dark blue or black. */
  | { kind: 'name'; text: string; css?: string; ink?: string }
  /** The way out: where to, and which way the arrow points (0 up, 90 right, 180 down, 270 left). */
  | { kind: 'exit'; to: string; turn: number }
  /** Which track and where its trains go. */
  | { kind: 'track'; no: string; to: string; turn?: number }
  /** Amber departures on black. Each row: line, end of the line, minutes between trains, and how far into them the first one comes. */
  | { kind: 'screen'; rows: [line: string, to: string, every: number, first: number][] }
  | { kind: 'clock' } | { kind: 'tee' }
  /** A plan of the lines with the station's name over it, or of the streets round about. */
  | { kind: 'lines'; here: string } | { kind: 'streets'; here: string }
  /** A made-up advert, any number. */
  | { kind: 'advert'; no: number }
  /** A machine for tickets, and the little screen of a gate. */
  | { kind: 'tickets' } | { kind: 'gate'; open: boolean }
  /** Big letters on nothing, as on the front of an entrance. */
  | { kind: 'letters'; text: string; css: string };
const SIZE: Record<Face['kind'], [number, number]> = { name: [420, 80], exit: [460, 80], track: [460, 80], screen: [420, 116], clock: [96, 96], tee: [96, 96], lines: [240, 160], streets: [160, 160], advert: [150, 220], tickets: [90, 180], gate: [48, 48], letters: [640, 72] };

const ADVERTS: [string, string, string, string][] = [
  ['#ef6a3a', '#ffe0b0', 'Fjellro', 'Hytter for alle'], ['#1f6f78', '#d9f2e6', 'Bølgebad', 'Åpent hver dag'], ['#5b3a8c', '#f7c9e4', 'Lysfesten', '4.–6. mars'], ['#f2c230', '#7a2b1a', 'Solbolle', 'Fersk fra ovnen'], ['#23364f', '#9fd0ef', 'Nattog', 'Sov deg nordover'], ['#c23b4b', '#ffeedd', 'Ullkroken', 'Strikk på torget'],
];
function advert(c: C, no: number, w: number, h: number): void {
  const [back, front, name, line] = ADVERTS[no % ADVERTS.length], r = dice(no * 97 + 11); fill(c, back, w, h);
  c.fillStyle = front; c.globalAlpha = 0.9;
  if (no % 3 === 0) for (let i = 0; i < 4; i++) { const x = r() * w, s = 45 + r() * 50; c.globalAlpha = 0.35 + i * 0.16; c.beginPath(); c.moveTo(x - s, h * 0.72); c.lineTo(x, h * 0.72 - s * 1.2); c.lineTo(x + s, h * 0.72); c.fill(); }
  else if (no % 3 === 1) for (let i = 0; i < 5; i++) { c.globalAlpha = 0.25 + i * 0.14; c.beginPath(); c.moveTo(0, h * (0.35 + i * 0.09)); for (let x = 0; x <= w; x += 10) c.lineTo(x, h * (0.35 + i * 0.09) + Math.sin(x / 17 + i) * 8); c.lineTo(w, h * 0.78); c.lineTo(0, h * 0.78); c.fill(); }
  else for (let i = 0; i < 12; i++) { c.globalAlpha = 0.4 + r() * 0.5; c.beginPath(); c.arc(r() * w, h * (0.15 + r() * 0.5), 5 + r() * 24, 0, 7); c.fill(); }
  c.globalAlpha = 1; text(c, name, w / 2, h * 0.83, 30, front, { most: w - 14, weight: 700, align: 'center' }); text(c, line, w / 2, h * 0.94, 13, front, { most: w - 14, weight: 500, align: 'center' });
}
/** Oslo's metro as a sketch: a trunk through town that fans out at both ends. */
function lines(c: C, here: string, w: number, h: number): void {
  fill(c, '#f4f4f1', w, h); c.fillStyle = '#1b2433'; c.fillRect(0, 0, w, 20); text(c, here, 6, 11, 12, '#ffffff'); c.lineWidth = 3.2; c.lineCap = 'round'; c.lineJoin = 'round';
  const west: Record<string, [number, number][]> = { '1': [[30, 32]], '2': [[14, 66]], '3': [[14, 92], [40, 92]], '4': [[70, 34]], '5': [[88, 30]] }, east: Record<string, [number, number][]> = { '1': [[178, 118]], '2': [[226, 74]], '3': [[196, 150]], '4': [[166, 146]], '5': [[218, 38]] };
  Object.entries(LINE).forEach(([n, css], i) => { const y = 84 + (i - 2) * 4; c.strokeStyle = css; c.beginPath(); const a = west[n], b = east[n]; c.moveTo(...a[0]); for (const p of a.slice(1)) c.lineTo(...p); c.lineTo(84, y); c.lineTo(152, y); c.lineTo(...b[0]); c.stroke(); for (let k = 1; k < 7; k++) { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(b[0][0] + (152 - b[0][0]) * (k / 7), b[0][1] + (y - b[0][1]) * (k / 7), 1.3, 0, 7); c.fill(); } });
  for (const x of [92, 106, 120, 134, 148]) { c.fillStyle = '#ffffff'; c.strokeStyle = '#1b2433'; c.lineWidth = 1.4; c.beginPath(); c.roundRect(x - 3, 73, 6, 22, 3); c.fill(); c.stroke(); }
}
function streets(c: C, here: string, w: number, h: number): void {
  const r = dice(here.length * 131); fill(c, '#f3e6a0', w, h); c.strokeStyle = '#ffffff';
  for (let i = 0; i < 9; i++) { c.lineWidth = 3 + r() * 5; c.beginPath(); c.moveTo(-5, r() * h); c.lineTo(w + 5, r() * h); c.stroke(); c.beginPath(); c.moveTo(r() * w, -5); c.lineTo(r() * w, h + 5); c.stroke(); }
  c.fillStyle = '#b9d79a'; c.fillRect(w * 0.1, h * 0.55, w * 0.28, h * 0.25); c.fillStyle = '#1b2433'; c.fillRect(0, 0, w, 20); text(c, here, 6, 11, 11, '#ffffff', { most: w - 12 }); tee(c, w / 2, h / 2, 9);
}
/** Minutes since midnight in Oslo, with fractions. */
const clock = (now: Date): number => { const [h, m, s] = now.toLocaleTimeString('en-GB', { timeZone: 'Europe/Oslo' }).split(':').map(Number); return h * 60 + m + s / 60; };

function draw(c: C, f: Face, w: number, h: number, now: Date): void {
  if (f.kind === 'name') { fill(c, f.css ?? '#1b2433', w, h); text(c, f.text, 22, h / 2 + 3, 46, f.ink ?? '#ffffff', { most: w - 44 }); }
  else if (f.kind === 'exit') { fill(c, '#17191c', w, h); arrow(c, 42, h / 2, 25, (f.turn * Math.PI) / 180); text(c, 'Utgang', 84, 28, 27, '#f5c518'); text(c, 'Exit', 188, 28, 27, '#ffffff', { weight: 400 }); text(c, f.to, 84, 58, 21, '#ffffff', { most: w - 100, weight: 500 }); }
  else if (f.kind === 'track') { fill(c, '#1b2470', w, h); if (f.turn !== undefined) arrow(c, w - 42, h / 2, 23, (f.turn * Math.PI) / 180); c.fillStyle = '#ffffff'; c.fillRect(16, 14, 52, 52); text(c, f.no, 42, h / 2 + 3, 40, '#1b2470', { align: 'center' }); tee(c, 100, h / 2, 20); text(c, f.to, 134, h / 2 + 2, 25, '#ffffff', { most: w - 200, weight: 500 }); }
  else if (f.kind === 'screen') {
    fill(c, '#0b0b0b', w, h); const t = clock(now);
    const due = f.rows.map(([l, to, every, first]) => ({ l, to, min: Math.floor((((first - t) % every) + every) % every) })).sort((a, b) => a.min - b.min);
    due.slice(0, 3).forEach((d, i) => { const y = 22 + i * 36; text(c, d.l, 14, y, 28, '#ffae2b', { weight: 500 }); text(c, d.to, 56, y, 28, '#ffae2b', { most: w - 160, weight: 500 }); text(c, d.min ? `${d.min} min` : 'nå', w - 14, y, 28, '#ffae2b', { align: 'right', weight: 500 }); });
  } else if (f.kind === 'clock') {
    const r = w / 2, t = clock(now), hand = (a: number, l: number, b: number, css: string): void => { c.strokeStyle = css; c.lineWidth = b; c.beginPath(); c.moveTo(r - Math.sin(a) * 6, r + Math.cos(a) * 6); c.lineTo(r + Math.sin(a) * l, r - Math.cos(a) * l); c.stroke(); };
    c.fillStyle = '#f7f7f4'; c.beginPath(); c.arc(r, r, r - 1, 0, 7); c.fill(); for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; c.strokeStyle = '#15181c'; c.lineWidth = i % 3 ? 2 : 5; c.beginPath(); c.moveTo(r + Math.sin(a) * (r - 6), r - Math.cos(a) * (r - 6)); c.lineTo(r + Math.sin(a) * (r - 14), r - Math.cos(a) * (r - 14)); c.stroke(); }
    hand(((t / 60) % 12) * (Math.PI / 6), r * 0.5, 6, '#15181c'); hand((Math.floor(t) % 60) * (Math.PI / 30), r * 0.76, 4, '#15181c');
  } else if (f.kind === 'tee') tee(c, w / 2, h / 2, w / 2 - 1);
  else if (f.kind === 'lines') lines(c, f.here, w, h); else if (f.kind === 'streets') streets(c, f.here, w, h);
  else if (f.kind === 'advert') advert(c, f.no, w, h);
  else if (f.kind === 'tickets') { fill(c, '#d9dcdc', w, h); c.fillStyle = '#e8590c'; c.fillRect(0, 0, w, 26); text(c, 'Billetter', w / 2, 14, 15, '#ffffff', { align: 'center' }); c.fillStyle = '#1c2a3a'; c.fillRect(14, 36, w - 28, 44); c.fillStyle = '#7fb8e6'; c.fillRect(18, 40, w - 36, 36); c.fillStyle = '#3a3f44'; c.fillRect(20, 92, 22, 28); c.fillRect(52, 92, 20, 10); c.fillRect(18, 138, w - 36, 20); }
  else if (f.kind === 'gate') { fill(c, '#101214', w, h); c.strokeStyle = f.open ? '#36d25a' : '#ea3b30'; c.lineWidth = 7; c.beginPath(); if (f.open) { c.moveTo(24, 38); c.lineTo(24, 10); c.moveTo(13, 21); c.lineTo(24, 9); c.lineTo(35, 21); } else { c.moveTo(12, 12); c.lineTo(36, 36); c.moveTo(36, 12); c.lineTo(12, 36); } c.stroke(); }
  else { c.clearRect(0, 0, w, h); text(c, f.text, w / 2, h / 2 + 2, 60, f.css, { most: w - 8, weight: 500, align: 'center' }); }
}

/** All boards of a station: they share one picture and one mesh. They glow, as signs underground do. `place` works without a page, for the tests. */
export class Faces {
  readonly placed: { face: Face; x: number; y: number; z: number; wide: number; high: number }[] = [];
  private readonly atlas = new Atlas();
  private readonly m: Mesher;
  private readonly list: { rect: Rect; face: Face; live: boolean }[] = [];
  private map?: THREE.CanvasTexture; private sheet?: C; private drawn = 0;
  constructor(private readonly x0: number, private readonly z0: number) { this.m = new Mesher(x0, z0, true); }

  /** A board with its middle at (x, y, z). Reading it, one looks along (nx, nz)'s opposite: it faces (nx, nz). `back` puts the same (or another) on its other side; `lean` tips its top out. */
  place(face: Face, x: number, y: number, z: number, nx: number, nz: number, wide: number, high = 0, back?: Face | true): void {
    const [w, h] = SIZE[face.kind]; high ||= (wide * h) / w;
    this.placed.push({ face, x, y, z, wide, high });
    for (const [f, s] of [[face, 1], ...(back ? [[back === true ? face : back, -1] as const] : [])] as [Face, number][]) {
      const key = JSON.stringify(f), n = this.list.length, [fw, fh] = SIZE[f.kind], rect = this.atlas.want(key, fw, fh, () => undefined);
      if (!this.list.some((l) => l.rect === rect)) this.list[n] = { rect, face: f, live: f.kind === 'screen' || f.kind === 'clock' };
      const ax = nz * s, az = -nx * s, g = back ? 0.03 : 0, p = (a: number, u: number): Vec => [x + ax * a * wide * 0.5 + nx * s * g, y + u * high * 0.5, z + az * a * wide * 0.5 + nz * s * g];
      // uv is in pixels until the sheet is as high as it gets.
      this.m.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), [255, 255, 255], 255, [rect.x, rect.y + rect.h, rect.x + rect.w, rect.y]);
    }
  }
  get triangles(): number { return this.m.idx.length / 3; }

  mesh(): THREE.Mesh | undefined {
    const part = this.m.part(); if (!part) return undefined;
    const e = document.createElement('canvas'); e.width = this.atlas.width; e.height = this.atlas.height; this.sheet = e.getContext('2d')!;
    this.map = new THREE.CanvasTexture(e); this.map.colorSpace = THREE.SRGBColorSpace; this.map.anisotropy = 8; this.map.flipY = false;
    this.paint(() => true);
    const uv = part.uv!; for (let i = 0; i < uv.length; i += 2) { uv[i] /= e.width; uv[i + 1] /= e.height; }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(part.pos, 3)).setAttribute('normal', new THREE.BufferAttribute(part.nor!, 4, true)).setAttribute('uv', new THREE.BufferAttribute(uv, 2)).setIndex(new THREE.BufferAttribute(part.idx!, 1));
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: this.map, alphaTest: 0.4, roughness: 0.5, emissive: '#ffffff', emissiveMap: this.map, emissiveIntensity: 0.55 }));
    mesh.position.set(this.x0, 0, this.z0); mesh.updateMatrix(); mesh.matrixAutoUpdate = false; return mesh;
  }
  private paint(which: (l: { live: boolean }) => boolean): void {
    const c = this.sheet!, now = new Date();
    for (const l of this.list) { if (!l || !which(l)) continue; const { rect: r, face } = l; c.save(); c.beginPath(); c.rect(r.x, r.y, r.w, r.h); c.clip(); c.translate(r.x, r.y); c.clearRect(0, 0, r.w, r.h); draw(c, face, r.w, r.h, now); c.restore(); }
    this.map!.needsUpdate = true; this.drawn = performance.now();
  }
  /** Call now and then: the clocks and the minutes to the next trains go on, twice a minute. */
  tick(): void { if (this.map && performance.now() - this.drawn > 30_000 && this.list.some((l) => l?.live)) this.paint((l) => l.live); }
}
