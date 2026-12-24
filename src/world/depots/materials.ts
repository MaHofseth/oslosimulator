import * as THREE from 'three';
import { insides } from '../../shade/dark';
import { rooms } from '../../shade/rooms';
import type { Weather } from '../../sim/tram';
import { street } from '../street/look';

function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat = true): THREE.CanvasTexture {
  const el = document.createElement('canvas');
  el.width = w; el.height = h;
  draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const grey = (v: number) => `rgb(${v},${v},${v})`;

/** Two metres of brickwork: 8 bricks by 26 courses. Multiplied by the wall's own colour. */
const bricks = () => canvas(512, 512, (c) => {
  c.fillStyle = '#b9b2aa'; c.fillRect(0, 0, 512, 512);
  const h = 512 / 26, w = 64;
  for (let r = 0; r < 26; r++) for (let i = -1; i < 9; i++) {
    const v = 205 + random() * 50;
    c.fillStyle = `rgb(${v},${v * (0.93 + random() * 0.07)},${v * 0.95})`;
    c.fillRect(i * w + (r % 2 ? w / 2 : 0) + 1.5, r * h + 1.5, w - 3, h - 3);
  }
});

/** Four metres of small granite setts laid in rows. */
const setts = () => canvas(512, 512, (c) => {
  c.fillStyle = '#8f8a82'; c.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 32; r++) for (let i = -1; i < 22; i++) {
    const v = 190 + random() * 44, w = 512 / 21;
    c.fillStyle = `rgb(${v},${v * 0.985},${v * 0.95})`;
    c.fillRect(i * w + (r % 2 ? w / 2 : 0) + 1.5 + random(), r * 16 + 1.5 + random(), w - 4, 12.5);
  }
});

const asphalt = () => canvas(256, 256, (c) => {
  c.fillStyle = grey(214); c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) { c.fillStyle = grey(180 + random() * 70); c.fillRect(random() * 256, random() * 256, 1.6, 1.6); }
});

/** Window panes, side by side: [0] steel-framed strip, [1] tall and small-paned, [2] office, [3] cottage. */
const panes = () => canvas(1024, 512, (c) => {
  const pane = (i: number, frame: string, cols: number, rows: number, bar: number) => {
    const x = i * 256, g = c.createLinearGradient(x, 0, x + 120, 512);
    g.addColorStop(0, '#9fb2bd'); g.addColorStop(0.45, '#5d6e79'); g.addColorStop(1, '#36424a');
    c.fillStyle = g; c.fillRect(x, 0, 256, 512);
    c.fillStyle = frame;
    for (let k = 0; k <= cols; k++) c.fillRect(x + (k * (256 - bar)) / cols, 0, bar, 512);
    for (let k = 0; k <= rows; k++) c.fillRect(x, (k * (512 - bar)) / rows, 256, bar);
  };
  pane(0, '#23282b', 2, 3, 14);
  pane(1, '#2c3231', 3, 8, 13);
  pane(2, '#e9ebea', 2, 1, 20);
  pane(3, '#efe3bd', 2, 4, 22);
}, false);

/** One bay of metal bar fence. */
const bars = () => canvas(256, 256, (c) => {
  c.clearRect(0, 0, 256, 256);
  c.fillStyle = '#4a5257';
  for (let i = 0; i < 12; i++) c.fillRect(i * 21.33 + 7, 8, 7, 248);
  c.fillRect(0, 22, 256, 12); c.fillRect(0, 220, 256, 12);
}, true);

export class Materials {
  readonly all: Record<string, THREE.Material>;
  private readonly roof = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  private readonly setts = ground(setts());
  private readonly asphalt = street(ground(asphalt()), true);
  private readonly inner = insides(3.5);

  constructor() {
    const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    this.all = {
      plain, small: plain, inner: this.inner, roof: this.roof, setts: this.setts, asphalt: this.asphalt,
      // Drawn over the paving it lies a centimetre above, whatever the distance.
      groove: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
      brick: new THREE.MeshStandardMaterial({ map: bricks(), vertexColors: true, roughness: 0.95 }),
      glass: rooms(new THREE.MeshStandardMaterial({ map: panes(), vertexColors: true, roughness: 0.35, metalness: 0.1 }), { pane: 'smoothstep(.1, .2, (diffuseColor.b - diffuseColor.r) / (diffuseColor.b + .02))', many: 0.75 }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
      fence: new THREE.MeshStandardMaterial({ map: bars(), vertexColors: true, roughness: 0.8, alphaTest: 0.35, side: THREE.DoubleSide }),
    };
  }

  setWeather(w: Weather): void {
    // Vertex colours are multiplied by these, so values above 1 lift dark surfaces to snow white.
    if (w === 'snow') { this.roof.color.setRGB(5, 5.4, 5.9); this.setts.color.setRGB(2.2, 2.4, 2.6); this.asphalt.color.setRGB(3.4, 3.6, 3.9); }
    else {
      const k = w === 'rain' ? 0.62 : 1;
      for (const m of [this.setts, this.asphalt, this.roof]) { m.color.setRGB(k, k, k); m.roughness = w === 'rain' ? 0.6 : 0.95; }
    }
    this.inner.color.setScalar(w === 'clear' ? 1 : 0.88);
  }
}

function ground(map: THREE.Texture): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
}

/** A name sign: plain lettering on a dark board. */
export function signboard(text: string): { material: THREE.Material; aspect: number } {
  const font = '600 92px "Avenir Next", "Segoe UI", "Helvetica Neue", sans-serif';
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = font;
  const w = Math.ceil(probe.measureText(text).width + 90), h = 150;
  const map = canvas(w, h, (c) => {
    c.fillStyle = '#1d2a33'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f4f5f2'; c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, w / 2, h / 2 + 6);
  }, false);
  return { material: new THREE.MeshStandardMaterial({ map, roughness: 0.6 }), aspect: w / h };
}
