import * as THREE from 'three';

export const FONT = '"Helvetica Neue", Arial, sans-serif';

/** Areas of the sign texture, as [left, bottom, right, top] texture coordinates. */
export const SIGN = { front: [0, 0.505, 1, 1], side: [0, 0.255, 0.745, 0.495], fleet: [0.01, 0.01, 0.365, 0.24] } satisfies Record<string, [number, number, number, number]>;

export function canvasTexture(w: number, h: number): { c: CanvasRenderingContext2D; texture: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return { c: canvas.getContext('2d')!, texture };
}

/** The light of a display: its lamps alight, out, and the glass around them. */
export interface Ink { on: string; off: string; back: string; /** Printed on a blind with a lamp behind it, not made of dots. */ blind?: boolean }
export const GREEN: Ink = { on: '#8dffa6', off: '#11181a', back: '#07090a' }, AMBER: Ink = { on: '#ffb52e', off: '#191509', back: '#080806' }, WHITE: Ink = { on: '#f4f6ee', off: '#131517', back: '#07080a' };
/** The metro's displays, a yellower green. */
export const LIME: Ink = { on: '#c6f257', off: '#14180c', back: '#07090a' };
export const BLIND: Ink = { on: '#f6f1dc', off: '', back: '#0b0c0d', blind: true };

/** Destination displays (LED matrix) and the fleet number, all on one texture. */
export class Signs {
  private readonly made = canvasTexture(1024, 512);
  readonly texture = this.made.texture;
  private shown = '';

  constructor(private readonly fleet: number, private readonly ink: Ink = GREEN) { this.set('', 'Ikke i trafikk'); }

  set(line: string, text: string): void {
    if (this.shown === `${line}|${text}`) return;
    this.shown = `${line}|${text}`;
    const { c, texture } = this.made;
    c.clearRect(0, 0, 1024, 512);
    this.matrix(0, 0, 1024, 256, 128, line, text);
    this.matrix(0, 256, 768, 128, 128, line, text);
    c.fillStyle = '#f4f8fa'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `500 112px ${FONT}`;
    c.fillText(String(this.fleet), 192, 452, 370);
    texture.needsUpdate = true;
  }

  /** Renders the text tiny, then lights one round dot for each pixel it covers. */
  private matrix(x: number, y: number, w: number, h: number, cols: number, line: string, text: string): void {
    const { c } = this.made, { ink } = this, dot = w / cols, rows = Math.floor(h / dot), size = Math.min(rows - 2, 18);
    c.fillStyle = ink.back; c.fillRect(x, y, w, h);
    if (ink.blind) {
      c.fillStyle = ink.on; c.textBaseline = 'middle'; c.textAlign = 'left';
      c.font = `700 ${h * 0.78}px ${FONT}`;
      const left = line ? c.measureText(line).width + h * 0.5 : 0;
      if (line) c.fillText(line, x + h * 0.25, y + h * 0.54);
      c.textAlign = 'center'; c.font = `600 ${h * 0.5}px ${FONT}`;
      return c.fillText(text.toUpperCase(), x + (w + left) / 2, y + h * 0.54, w - left - h * 0.4);
    }
    const tiny = document.createElement('canvas');
    tiny.width = cols; tiny.height = rows;
    const t = tiny.getContext('2d', { willReadFrequently: true })!;
    t.fillStyle = '#fff'; t.textBaseline = 'middle'; t.font = `700 ${size}px ${FONT}`;
    const lead = line ? t.measureText(line).width + 6 : 0;
    if (line) t.fillText(line, 3, rows / 2 + 1);
    t.font = `500 ${size}px ${FONT}`;
    t.fillText(text, 3 + lead, rows / 2 + 1, cols - 6 - lead); // squeezes long names to fit
    const lit = t.getImageData(0, 0, cols, rows).data;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const on = lit[(j * cols + i) * 4 + 3] > 105;
      c.fillStyle = on ? ink.on : ink.off;
      c.beginPath(); c.arc(x + (i + 0.5) * dot, y + (j + 0.5) * dot, dot * (on ? 0.5 : 0.22), 0, 7); c.fill();
    }
  }
}
