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

/** Destination displays (LED matrix) and the fleet number, all on one texture. */
export class Signs {
  private readonly made = canvasTexture(1024, 512);
  readonly texture = this.made.texture;
  private shown = '';

  constructor(private readonly fleet: number) { this.set('', 'Ikke i trafikk'); }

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
    const { c } = this.made, dot = w / cols, rows = Math.floor(h / dot), size = Math.min(rows - 2, 18);
    c.fillStyle = '#07090a'; c.fillRect(x, y, w, h);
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
      c.fillStyle = on ? '#8dffa6' : '#11181a';
      c.beginPath(); c.arc(x + (i + 0.5) * dot, y + (j + 0.5) * dot, dot * (on ? 0.5 : 0.22), 0, 7); c.fill();
    }
  }
}
