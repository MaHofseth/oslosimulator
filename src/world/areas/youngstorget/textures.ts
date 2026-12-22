import type * as THREE from 'three';
import { noise } from '../../landmarks/builder';
import { canvas } from '../karljohan/textures';

/** Granite slabs in courses, pale grey with a little warmth, for the pavements of Torggata and the ring round the fountain. 512 px are 4 m. */
export const slabs = (): THREE.CanvasTexture => canvas(512, 512, (c) => {
  c.fillStyle = '#8d8a85'; c.fillRect(0, 0, 512, 512);
  const rows = 8, h = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const from = noise(r * 3.1) * 90; let x = from;
    while (x < from + 512) {
      // The last slab of a course is cut to fit, and every slab is drawn again a texture's width to the left, so that it repeats without a seam.
      const w = Math.min(70 + Math.floor(noise(r * 13.7 + x * 0.31) * 4) * 18, from + 512 - x), k = 168 + Math.floor(noise(r * 7.9 + x * 0.17) * 26), warm = noise(x * 0.07 + r) > 0.7 ? 6 : 0;
      for (const o of [0, -512]) {
        c.fillStyle = `rgb(${k + warm},${k + 1},${k - 3})`; c.fillRect(x + o + 1, r * h + 1, w - 2, h - 2);
        for (let i = 0; i < 14; i++) { const f = noise(r * 101 + x + i * 7.3); c.fillStyle = `rgba(${f > 0.5 ? '255,255,255' : '60,60,60'},.08)`; c.fillRect(x + o + 3 + noise(i + x) * (w - 8), r * h + 3 + noise(i * 3.3 + r) * (h - 8), 3, 3); }
      }
      x += w;
    }
  }
}, true);

/** The name of the house, in pale letters on nothing, for the top of Folkets Hus. */
export const sign = (): THREE.CanvasTexture => canvas(1024, 128, (c) => {
  c.clearRect(0, 0, 1024, 128); c.fillStyle = '#f1ede2'; c.font = 'bold 92px Helvetica, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('FOLKETS HUS', 512, 66);
});
