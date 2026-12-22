/**
 * What is on the van. The newspaper Sagene Avis (5 February 2024) describes the faglederbil as black and orange, and
 * Sporveien's profile handbook has the colours and the mark: two linked angles that make an S. How they are placed on
 * the van is a guess.
 */
import * as THREE from 'three';

export const BLACK = '#191b1f', ORANGE = '#f0692b', AMBER = '#fbaa2c';

/** The mark, `size` high, with its top left corner at (x, y). */
function mark(c: CanvasRenderingContext2D, x: number, y: number, size: number, upper: string, lower: string): void {
  const k = size / 100;
  const draw = (color: string, pts: number[]) => { c.fillStyle = color; c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(x + pts[i] * k, y + pts[i + 1] * k); c.fill(); };
  draw(upper, [40, 0, 64, 0, 40, 25, 64, 50, 40, 50, 4, 38, 4, 33]);
  draw(upper, [4, 34, 40, 0, 62, 0, 33, 30, 64, 50, 36, 56]);
  draw(lower, [64, 66, 28, 100, 6, 100, 35, 70, 4, 50, 32, 44]);
}

function texture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext('2d')!);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const FONT = '"Helvetica Neue", Arial, sans-serif';
/** Where the picture is to be clear, as parts of its length from the front and of its height from the bottom. */
export interface Hole { along: number; up: number; wide: number; high: number }
/** One side, 4.4 m by 1.4 m, read from the left. `front` says which end the front of the van is at; `holes` are left clear, for the wheels. */
export const flank = (front: 'left' | 'right', holes: Hole[] = []) => texture(1408, 448, (c) => {
  if (front === 'right') { c.translate(1408, 0); c.scale(-1, 1); }
  // From here the front is on the left: orange behind the doors, with the angle of the mark for an edge.
  const sweep = (x: number, color: string | CanvasGradient) => { c.fillStyle = color; c.beginPath(); c.moveTo(x + 190, 0); c.lineTo(1408, 0); c.lineTo(1408, 448); c.lineTo(x + 190, 448); c.lineTo(x, 224); c.fill(); };
  const fade = c.createLinearGradient(760, 0, 1408, 0);
  fade.addColorStop(0, AMBER); fade.addColorStop(0.45, ORANGE);
  sweep(905, BLACK); sweep(930, fade);
  c.fillStyle = ORANGE; c.fillRect(0, 388, 960, 12); // reflective strip along the sill
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.textBaseline = 'middle';
  const x = front === 'left' ? 585 : 530;
  mark(c, x, 172, 72, AMBER, ORANGE);
  c.fillStyle = '#fff'; c.font = `500 58px ${FONT}`; c.fillText('sporveien', x + 60, 206);
  c.fillStyle = BLACK; c.font = `600 50px ${FONT}`;
  c.textAlign = 'center'; c.fillText('Fagleder', front === 'left' ? 1235 : 175, 224);
  c.globalCompositeOperation = 'destination-out';
  for (const h of holes) { c.beginPath(); c.ellipse((front === 'left' ? h.along : 1 - h.along) * 1408, (1 - h.up) * 448, h.wide * 1408, h.high * 448, 0, 0, Math.PI * 2); c.fill(); }
  c.globalCompositeOperation = 'source-over';
});
/** The back doors, 1.7 m by 1.45 m. */
export const tail = () => texture(544, 464, (c) => {
  c.save();
  c.beginPath(); c.rect(0, 330, 544, 134); c.clip();
  c.fillStyle = BLACK; c.fillRect(0, 330, 544, 134);
  c.fillStyle = ORANGE;
  for (const s of [1, -1]) for (let x = 20; x < 420; x += 104) { c.beginPath(); for (const [a, b] of [[x, 464], [x + 52, 464], [x + 186, 330], [x + 134, 330]]) c.lineTo(272 + s * (a - 60), b); c.fill(); }
  c.restore();
  c.fillStyle = '#2f3d47'; for (const x of [40, 292]) { c.beginPath(); c.roundRect(x, 22, 212, 128, 14); c.fill(); } // windows
  c.fillStyle = '#000'; c.fillRect(270, 0, 4, 464);
  mark(c, 300, 190, 72, AMBER, ORANGE);
  c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.font = `500 46px ${FONT}`; c.fillText('Fagleder', 60, 226);
});
/** A soft round glow, for the beacon. */
export const glow = () => texture(64, 64, (c) => {
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,220,150,.75)'); g.addColorStop(0.5, 'rgba(255,160,40,.2)'); g.addColorStop(1, 'rgba(255,140,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
});
