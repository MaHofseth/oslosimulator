import * as THREE from 'three';
import type { Weather } from '../../sim/tram';
import { TILE } from './walks';

/** Paving seen across the sidewalk from top to bottom: kerb stones of granite, a row of setts, then slabs to the houses. In snow only hints of them show where people walk. */
function paving(snow: boolean): THREE.CanvasTexture {
  const W = 512, H = 1024, el = document.createElement('canvas'), c = el.getContext('2d')!, px = W / TILE.along, py = H / TILE.across; let seed = 11;
  const dice = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const box = (x: number, y: number, w: number, h: number, l: number, warm = 0): void => { c.fillStyle = `rgb(${l + warm},${l},${l - warm * 1.4})`; c.fillRect(x * px, y * py, w * px, h * py); };
  el.width = W; el.height = H;
  if (snow) {
    box(0, 0, TILE.along, TILE.across, 250); box(0, 0, TILE.along, TILE.kerb, 238);
    // Trodden down the middle, whiter by the kerb and along the walls.
    for (let i = 0; i < 900; i++) { const y = 0.5 + dice() * 4.6, g = 206 + dice() * 34; c.fillStyle = `rgba(${g - 6},${g - 2},${g + 4},.28)`; c.beginPath(); c.ellipse(dice() * W, y * py, 10 + dice() * 34, 4 + dice() * 9, 0, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(150,156,166,.5)'; for (let i = 0; i < 260; i++) c.fillRect(dice() * W, (0.4 + dice() * 4.5) * py, 2, 2); // gravel strewn against slipping
  } else {
    box(0, 0, TILE.along, TILE.across, 168);
    for (let x = 0; x < TILE.along; x += 1) box(x + 0.008, 0, 0.984, TILE.kerb - 0.012, 240 + dice() * 14, 0); // kerb stones a metre long
    for (let x = 0; x < TILE.along - 0.01; x += 0.1) for (const y of [0, 0.1]) box(x + (y ? 0 : 0.05) + 0.006, TILE.kerb + y + 0.004, 0.088, 0.09, 158 + dice() * 34, 3);
    const s = 0.5; let row = 0;
    for (let y = TILE.kerb + 0.2; y < TILE.across; y += s, row++) for (let x = 0; x < TILE.along - 0.01; x += s) { const at = x + (row % 2) * s * 0.5, l = 218 + dice() * 18; for (const o of [0, TILE.along]) box(at - o + 0.006, y + 0.006, s - 0.012, s - 0.012, l, 3); }
    for (let i = 0; i < 5200; i++) { const l = dice() > 0.5 ? 255 : 60; c.fillStyle = `rgba(${l},${l},${l},.13)`; c.fillRect(dice() * W, dice() * H, 1 + dice() * 2, 1 + dice() * 2); }
    for (let i = 0; i < 26; i++) { const x = dice() * W, y = dice() * H, r = 20 + dice() * 60, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(70,64,58,.1)'); g.addColorStop(1, 'rgba(70,64,58,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
  }
  const t = new THREE.CanvasTexture(el); t.wrapS = THREE.RepeatWrapping; t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** The material of all sidewalks. Puddles lie on it in the rain, as on the streets. */
export class Paving {
  readonly material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  private readonly dry = paving(false); private readonly white = paving(true);
  constructor(anisotropy: number) { this.dry.anisotropy = this.white.anisotropy = anisotropy; this.material.map = this.dry; this.material.defines = { ...this.material.defines, AIR_PUDDLES: '' }; }
  setWeather(w: Weather): void { const m = this.material; m.map = w === 'snow' ? this.white : this.dry; m.color.set({ clear: '#c6c0b6', rain: '#918d87', snow: '#dbdfe5' }[w]); m.roughness = w === 'rain' ? 0.5 : 0.95; }
}
