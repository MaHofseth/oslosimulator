import * as THREE from 'three';

/** Pixel rectangle in the atlas. */
export interface Rect { x: number; y: number; w: number; h: number }
type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;

const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const PAD = 4, WIDTH = 2048, COLUMN = 16;
/** Height of one cell of the strip with minutes to departure, and how many cells there are. */
export const MINUTE_STEP = 40, MINUTES = 16;

/** All sign faces in one texture. Faces that look the same are drawn once. */
export class Atlas {
  private rects = new Map<string, Rect>();
  private jobs: { rect: Rect; draw: Draw; w: number; h: number }[] = [];
  /** How far down each column of the texture is taken. */
  private taken = new Array<number>(WIDTH / COLUMN).fill(0);
  height = 0;
  readonly width = WIDTH;

  /** Draws at w x h and stores at `scale` times that, in the highest free place wide enough. */
  want(key: string, w: number, h: number, draw: Draw, scale = 1): Rect {
    const known = this.rects.get(key);
    if (known) return known;
    const W = Math.round(w * scale), H = Math.round(h * scale), span = Math.ceil((W + PAD * 2) / COLUMN);
    let best = 0, y = Infinity;
    for (let i = 0; i + span <= this.taken.length; i++) { const top = Math.max(...this.taken.slice(i, i + span)); if (top < y) { y = top; best = i; } }
    this.taken.fill(y + H + PAD * 2, best, best + span);
    this.height = Math.max(this.height, y + H + PAD * 2);
    const rect = { x: best * COLUMN + PAD, y: y + PAD, w: W, h: H };
    this.rects.set(key, rect);
    this.jobs.push({ rect, draw, w, h });
    return rect;
  }

  texture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH; canvas.height = this.height;
    const c = canvas.getContext('2d')!;
    for (const { rect: r, draw, w, h } of this.jobs) {
      c.save();
      c.beginPath(); c.rect(r.x - 2, r.y - 2, r.w + 4, r.h + 4); c.clip();
      c.translate(r.x, r.y);
      c.scale(r.w / w, r.h / h);
      draw(c, w, h);
      c.restore();
    }
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.flipY = false; // rows count from the top, like the canvas
    return t;
  }
}

const fill = (c: CanvasRenderingContext2D, color: string, w: number, h: number) => { c.fillStyle = color; c.fillRect(-3, -3, w + 6, h + 6); };
/** Writes one line of text, narrower if it would not fit. */
function text(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, width: number, weight = 600, align: CanvasTextAlign = 'left'): void {
  c.font = `${weight} ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'alphabetic';
  const wide = c.measureText(s).width;
  if (wide > width && width / wide < 0.8) c.font = `${weight} ${Math.floor((size * width) / wide / 0.8)}px ${FONT}`;
  c.fillText(s, x, y, width);
}
const fit = (c: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number, r = 0) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const BLUE = '#1b3f9e', YELLOW = '#f0c419', AMBER = '#ffb52e', INK = '#17191b';

/** The blue road sign for a tram stop: a tram from the side in a white frame. Drawn s wide and high. */
function stopSign(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  fit(c, BLUE, x, y, s, s);
  c.strokeStyle = '#fff'; c.lineWidth = s * 0.016; c.beginPath(); c.roundRect(x + s * 0.06, y + s * 0.18, s * 0.88, s * 0.64, s * 0.07); c.stroke();
  c.beginPath(); c.moveTo(x + s * 0.06, y + s * 0.655); c.lineTo(x + s * 0.94, y + s * 0.655);
  c.moveTo(x + s * 0.49, y + s * 0.385); c.lineTo(x + s * 0.58, y + s * 0.34); c.lineTo(x + s * 0.67, y + s * 0.385); c.moveTo(x + s * 0.5, y + s * 0.3); c.lineTo(x + s * 0.66, y + s * 0.3); c.lineTo(x + s * 0.58, y + s * 0.34); c.stroke();
  c.fillStyle = '#fff'; c.beginPath();
  for (const [u, v] of [[0.19, 0.4], [0.81, 0.4], [0.87, 0.6], [0.13, 0.6]]) c.lineTo(x + s * u, y + s * v);
  c.fill();
  for (const u of [0.26, 0.5, 0.74]) { c.beginPath(); c.arc(x + s * u, y + s * 0.615, s * 0.035, 0, 7); c.fill(); }
  for (let i = 0; i < 5; i++) fit(c, BLUE, x + s * (0.225 + i * 0.114), y + s * 0.435, s * 0.094, s * 0.07);
}
export const sign = (a: Atlas): Rect => a.want('512', 128, 128, (c, w) => stopSign(c, 0, 0, w));
/** The round T of the metro, white in a black ring. */
export const roundel = (a: Atlas): Rect => a.want('T', 128, 128, (c, w, h) => { fill(c, '#e9ebea', w, h); c.fillStyle = '#15181c'; c.beginPath(); c.arc(w / 2, h / 2, w * 0.47, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(w / 2, h / 2, w * 0.39, 0, 7); c.fill(); c.fillStyle = '#15181c'; c.fillRect(w * 0.25, h * 0.28, w * 0.5, h * 0.13); c.fillRect(w * 0.43, h * 0.28, w * 0.14, h * 0.5); });
/** The blue board at a station: its name and lines, the times and a map of the lines. */
export function station(a: Atlas, name: string, calls: Calls): Rect {
  return a.want(`station|${name}|${unique(calls)}`, 180, 380, (c, w, h) => {
    fill(c, BLUE, w, h); c.fillStyle = '#fff'; text(c, name, 10, 34, 25, w - 20, 600);
    unique(calls).slice(0, 5).forEach((l, i) => badge(c, l, 10 + i * 26, 46, 22, 18));
    fit(c, '#f6f6f2', 10, 76, w - 20, 130); map(c, 12, 78, w - 24, 126);
    fit(c, '#f4f5f2', 10, 216, w - 20, 110); c.fillStyle = '#8b959c'; for (let k = 0; k < 11; k++) for (let m = 0; m < 8; m++) c.fillRect(16 + m * 19, 224 + k * 9, 14, 3);
  }, 1.1);
}
/** Letter of the platform, beside the road sign on a shelter's roof. */
export const letter = (a: Atlas, l: string): Rect => a.want(`letter|${l}`, 128, 128, (c, w, h) => { fill(c, '#eceeec', w, h); disc(c, l, w / 2, h / 2, 48, YELLOW); });
/** White name on blue, as it hangs under the roof of a shelter. */
export const plate = (a: Atlas, name: string): Rect => a.want(`plate|${name}`, 496, 78, (c, w, h) => { fill(c, BLUE, w, h); c.fillStyle = '#fff'; text(c, name, 14, 56, 48, w - 28, 500); }, 0.75);
/** White name on black or charcoal, as at Bjørvika and on the newest shelters. */
export const darkPlate = (a: Atlas, name: string): Rect => a.want(`dark|${name}`, 330, 72, (c, w, h) => { fill(c, '#26292b', w, h); c.fillStyle = '#fff'; text(c, name, w / 2, 51, 46, w - 24, 600, 'center'); }, 0.75);
/** The boards of the line to Frognerseteren: the name in white on black with the height of the rails above the sea, and under it where the train goes. */
export const uphill = (a: Atlas, name: string, height: number, to = ''): Rect => a.want(`uphill|${name}|${height}|${to}`, 400, 90, (c, w, h) => {
  fill(c, '#1f2224', w, h); c.fillStyle = '#fff'; text(c, name, 12, 49, 42, w - 130, 600); text(c, `${height} moh.`, w - 10, 24, 17, 100, 500, 'right');
  if (!to) return; fit(c, '#e9ebea', 0, 62, w, h - 62); c.fillStyle = INK; text(c, 'Retning', 12, 81, 12, 60, 500); text(c, to, 74, 83, 20, w - 90, 600);
}, 0.75);
const badge = (c: CanvasRenderingContext2D, line: string, x: number, y: number, w: number, h: number) => { fit(c, '#fff', x, y, w, h); c.fillStyle = INK; text(c, line, x + w / 2, y + h * 0.82, h * 0.86, w - 2, 700, 'center'); };

type Calls = { line: string; to: string }[];
const unique = (calls: Calls): string[] => [...new Set(calls.map((r) => r.line))];
/** Yellow panel with lines and minutes, above a timetable and a map. */
function times(c: CanvasRenderingContext2D, calls: Calls, x: number, y: number, w: number, h: number): void {
  fit(c, YELLOW, x, y, w, h * 0.34);
  calls.slice(0, 3).forEach((r, i) => {
    const v = y + 6 + i * h * 0.1;
    badge(c, r.line, x + 4, v, 18, 13);
    c.fillStyle = INK; text(c, r.to, x + 25, v + 10, 8, w - 48, 500);
    fit(c, '#1b1408', x + w - 21, v, 17, 13); c.fillStyle = AMBER; text(c, String(3 + ((i * 5 + calls.length) % 9)), x + w - 12, v + 11, 12, 15, 700, 'center');
  });
  fit(c, INK, x + 8, y + h * 0.31, w - 16, 3);
  fit(c, '#f4f5f2', x, y + h * 0.355, w, h * 0.31); fit(c, '#dce8dc', x, y + h * 0.68, w, h * 0.32);
  c.fillStyle = BLUE; c.fillRect(x, y + h * 0.355, w, h * 0.035);
  c.fillStyle = '#8b959c'; for (let k = 0; k < 8; k++) for (let m = 0; m < 6; m++) c.fillRect(x + 5 + (m * (w - 8)) / 6, y + h * 0.42 + k * h * 0.028, (w - 8) / 6 - 3, 2);
  map(c, x, y + h * 0.68, w, h * 0.32);
}
/** A network map from afar: a few coloured lines on pale green and blue. */
function map(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = '#b9d6e6'; c.beginPath(); c.ellipse(x + w * 0.35, y + h, w * 0.3, h * 0.3, 0.4, 0, 7); c.fill();
  c.lineWidth = Math.max(1.2, w * 0.014); c.lineJoin = 'round';
  ['#0a7fd0', '#e2703a', '#1f9d55', '#9b3fa0', '#c9273e'].forEach((k, i) => { c.strokeStyle = k; c.beginPath(); for (let j = 0; j <= 4; j++) c.lineTo(x + w * (0.04 + j * 0.23), y + h * (0.5 + Math.sin(i * 2.1 + j * 1.7) * 0.36)); c.stroke(); });
  c.restore();
}
/** Blue head of the slim post at a stop: road sign, name and lines. */
export function head(a: Atlas, name: string, calls: Calls): Rect {
  return a.want(`head|${name}|${unique(calls)}`, 100, 96, (c, w, h) => {
    fill(c, BLUE, w, h);
    stopSign(c, 4, 0, 46); c.fillStyle = '#fff'; text(c, name, 7, 64, 17, w - 14, 600);
    unique(calls).slice(0, 4).forEach((l, i) => badge(c, l, 7 + i * 22, 75, 19, 15));
  }, 1.3);
}
const disc = (c: CanvasRenderingContext2D, l: string, x: number, y: number, r: number, color: string) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = INK; text(c, l, x, y + r * 0.5, r * 1.4, r * 2, 700, 'center'); };
/** The newest one: black, with a lit panel. */
export function totem(a: Atlas, name: string, calls: Calls, letter: string): Rect {
  return a.want(`totem|${name}|${letter}|${unique(calls)}`, 100, 500, (c, w, h) => {
    fill(c, '#15171a', w, h);
    disc(c, letter, w / 2, 32, 25, '#f3eedf'); stopSign(c, 18, 66, 64);
    c.fillStyle = '#fff'; text(c, name, w / 2, 148, 14, w - 12, 600, 'center'); text(c, '#', w / 2, 188, 34, 40, 800, 'center');
    fit(c, '#fbf8ee', 8, 206, w - 16, 240);
    unique(calls).slice(0, 4).forEach((l, i) => { fit(c, '#0a7fd0', 13, 214 + i * 21, 24, 16, 2); c.fillStyle = '#fff'; text(c, l, 25, 227 + i * 21, 13, 22, 700, 'center'); c.fillStyle = INK; text(c, calls.find((r) => r.line === l)!.to, 42, 227 + i * 21, 10, w - 54, 500); });
    map(c, 12, 310, w - 24, 130);
  }, 1.3);
}
/** Times, timetable and map, on the slim post and on the wide end post of a shelter. */
export const post = (a: Atlas, calls: Calls): Rect => a.want(`post|${calls.map((r) => `${r.line} ${r.to}`)}`, 100, 290, (c, w, h) => { fill(c, '#a9aeb0', w, h); times(c, calls, 2, 2, w - 4, h - 4); });
/** Black head of the pale pillar, with a light blue field below. */
export function cap(a: Atlas, name: string, calls: Calls): Rect {
  return a.want(`cap|${name}|${unique(calls)}`, 100, 134, (c, w, h) => {
    fill(c, '#e3e6e6', w, h); fit(c, '#16181a', 4, 4, w - 8, 96); stopSign(c, 26, 7, 48); c.fillStyle = '#fff'; text(c, name, w / 2, 75, 15, w - 16, 600, 'center');
    unique(calls).forEach((l, i, all) => badge(c, l, w / 2 + (i - all.length / 2) * 21 + 1, 81, 19, 15));
    fit(c, '#7fc6d8', 4, 106, w - 8, 26);
  }, 1.3);
}
/** Wall panels: a map under the name, and the plan alone. */
export const info = (a: Atlas, name: string): Rect => a.want(`info|${name}`, 120, 260, (c, w, h) => { fill(c, '#24427f', w, h); c.fillStyle = '#fff'; text(c, name, 8, 26, 20, w - 16, 600); fit(c, '#e6efe4', 8, 40, w - 16, 130); map(c, 8, 40, w - 16, 130); fit(c, '#f4f5f2', 8, 178, w - 16, 70); c.fillStyle = '#8b959c'; for (let k = 0; k < 9; k++) c.fillRect(13, 186 + k * 6.5, w - 30 - (k % 3) * 14, 2); });
export const plan = (a: Atlas): Rect => a.want('plan', 120, 170, (c, w, h) => { fill(c, '#f6f6f2', w, h); fit(c, '#dfe9da', 5, 22, w - 10, h - 28); map(c, 5, 22, w - 10, h - 28); c.fillStyle = BLUE; text(c, 'Kart over området', 6, 15, 11, w - 12, 600); });

/** Sign 52 in the tram rulebook: the front of the tram stops here. */
export const marker = (a: Atlas): Rect => a.want('marker', 90, 128, (c, w, h) => { fill(c, '#e8352a', w, h); fit(c, '#fdfdfb', 11, 11, w - 22, h - 22, 3); });
/** Sign 123: the rear door stays shut here. */
export const shut = (a: Atlas): Rect => a.want('shut', 190, 80, (c, w, h) => {
  fill(c, '#fafafa', w, h); c.strokeStyle = '#5c6a74'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(14, 52); c.lineTo(50, 20); c.lineTo(168, 20); c.quadraticCurveTo(178, 20, 178, 32); c.lineTo(178, 56); c.lineTo(22, 56); c.closePath(); c.stroke();
  for (let i = 0; i < 6; i++) fit(c, '#5c6a74', 82 + i * 10, 27, 7, 9);
  for (const [x, k] of [[54, '#5c6a74'], [150, '#e8352a']] as const) { c.strokeStyle = k; c.lineWidth = 3.5; c.strokeRect(x, 28, 19, 26); c.beginPath(); c.moveTo(x + 9.5, 28); c.lineTo(x + 9.5, 54); c.stroke(); }
});

export const ROWS = 2, ROW = 40;
/** The fixed half of a departure board: line and destination. Minutes come from the strip below. */
export function board(a: Atlas, calls: Calls): Rect {
  const rows = calls.slice(0, ROWS);
  return a.want(`board|${rows.map((r) => `${r.line} ${r.to}`).join('|')}`, 330, ROWS * ROW, (c, w, h) => {
    fill(c, '#07090a', w, h);
    c.fillStyle = AMBER;
    rows.forEach((r, i) => { text(c, r.line, 10, i * ROW + 31, 30, 44, 600); text(c, r.to, 62, i * ROW + 31, 30, w - 66, 500); });
    if (!rows.length) { text(c, 'Endestasjon', 10, 31, 30, w - 20, 500); text(c, 'Ikke påstigning', 10, 31 + ROW, 30, w - 20, 500); }
  }, 0.8);
}
export const minutes = (a: Atlas): Rect => a.want('minutes', 92, MINUTES * MINUTE_STEP, (c, w, h) => {
  fill(c, '#07090a', w, h);
  c.fillStyle = AMBER;
  for (let i = 0; i < MINUTES; i++) text(c, i ? `${i} min` : 'Nå', w - 6, i * MINUTE_STEP + 31, 30, w - 8, 500, 'right');
});
export const blank = (a: Atlas): Rect => a.want('blank', 16, MINUTE_STEP, (c, w, h) => fill(c, '#07090a', w, h));

export function timetable(a: Atlas, calls: Calls): Rect {
  return a.want(`table|${calls.map((r) => `${r.line} ${r.to}`).join('|')}`, 150, 200, (c, w, h) => {
    fill(c, '#f4f5f2', w, h);
    c.fillStyle = BLUE; c.fillRect(-3, -3, w + 6, 25); c.fillStyle = '#fff'; text(c, 'Avganger', 8, 17, 14, w - 16, 700);
    (calls.length ? calls : [{ line: '', to: 'Endestasjon' }]).slice(0, 4).forEach((r, i) => {
      const y = 32 + i * 42;
      c.fillStyle = BLUE; text(c, `${r.line} ${r.to}`, 8, y + 9, 11, w - 16, 700);
      c.fillStyle = '#8b959c'; for (let k = 0; k < 4; k++) for (let m = 0; m < 9; m++) c.fillRect(8 + m * 15, y + 14 + k * 6, 10, 2.5);
    });
  });
}
/** Invented posters for the shelter walls. */
export function poster(a: Atlas, i: number): Rect {
  return a.want(`poster|${i}`, 200, 300, (c, w, h) => {
    if (i === 0) {
      fill(c, '#e9dcc4', w, h); c.fillStyle = '#2d5d73'; c.beginPath(); c.moveTo(-3, 220); c.lineTo(60, 120); c.lineTo(100, 170); c.lineTo(150, 80); c.lineTo(w + 3, 200); c.lineTo(w + 3, h + 3); c.lineTo(-3, h + 3); c.fill();
      c.fillStyle = '#e2703a'; c.beginPath(); c.arc(70, 70, 26, 0, 7); c.fill(); c.fillStyle = '#fff'; text(c, 'Ut på tur', 16, 270, 34, w - 32, 700);
    } else if (i === 1) {
      fill(c, '#7c2340', w, h); c.fillStyle = '#f0c9a8'; for (let k = 0; k < 5; k++) c.fillRect(24 + k * 32, 190 - k * 24 + (k % 2) * 30, 18, 60 + k * 18);
      c.fillStyle = '#fff'; text(c, 'Høstkonsert', 16, 44, 30, w - 32, 700); text(c, 'i parken', 16, 74, 26, w - 32, 500);
    } else {
      fill(c, '#dfeae4', w, h); c.fillStyle = '#b3472f'; c.beginPath(); c.arc(100, 160, 62, 0, 7); c.fill(); c.fillStyle = '#dfeae4'; c.beginPath(); c.arc(100, 160, 38, 0, 7); c.fill();
      c.fillStyle = '#203a34'; text(c, 'Kaffe nå?', 16, 46, 34, w - 32, 700); text(c, 'Like ved stoppet', 16, 276, 20, w - 32, 500);
    }
  });
}
