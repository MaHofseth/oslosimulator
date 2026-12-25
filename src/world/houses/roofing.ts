/**
 * What roofs are covered with, as further layers of the façade texture in materials.ts, after those of fronts.ts. The colour comes from the house;
 * the pictures only make it lighter and darker, and are never bluish, which would be glass. `u` and `v` say how many metres one picture covers.
 */
type Ctx = CanvasRenderingContext2D;
export type Cover = 'tile' | 'slate' | 'metal' | 'gravel' | 'green';
export const COVER: Record<Cover, { layer: number; u: number; v: number }> = {
  tile: { layer: 19, u: 7.2, v: 1.8 }, // red or black clay and concrete tiles
  slate: { layer: 20, u: 7.2, v: 1.8 },
  metal: { layer: 21, u: 7.2, v: 1.8 }, // sheets with standing seams
  gravel: { layer: 22, u: 24, v: 6 }, // roofing felt, some of it under gravel
  green: { layer: 23, u: 24, v: 6 }, // sedum
};
/** The first layer that is a roof: snow lies on it, and no lamps are lit behind it. */
export const ROOFING = 19;

const box = (c: Ctx, css: string, x: number, y: number, w: number, h: number): void => { c.fillStyle = css; c.fillRect(x, y, w, h); };
/** The same random numbers every time. */
const dice = (seed: number) => (): number => { seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0; return ((seed ^ (seed >>> 13)) >>> 0) / 4294967296; };
const grey = (v: number): string => { const k = Math.round(v * 255); return `rgb(${k},${k},${k})`; };

/** Each is 256 pixels of the 1024 across, `i` from 0 to 3, and 256 high. */
export const ROOFS: ((c: Ctx, i: number) => void)[] = [
  (c, i) => { // pantiles: rolls going up the roof, and a shadow under every course
    const r = dice(11 + i); for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 32) {
      const k = 0.86 + r() * 0.12; box(c, grey(k), x, y, 32, 64); box(c, 'rgba(255,255,255,.22)', x + 7, y, 8, 64); box(c, 'rgba(0,0,0,.13)', x + 21, y, 11, 64); box(c, 'rgba(0,0,0,.2)', x + 27, y, 5, 64); box(c, 'rgba(0,0,0,.38)', x, y + 58, 32, 6); box(c, 'rgba(255,255,255,.12)', x, y, 32, 5);
    }
  },
  (c, i) => { // slates, every other course half a slate aside
    const r = dice(23 + i); for (let k = 0; k < 8; k++) for (let j = -1; j < 8; j++) { const x = j * 32 + (k % 2) * 16; box(c, grey(0.78 + r() * 0.2), x, k * 32, 32, 32); box(c, 'rgba(0,0,0,.3)', x, k * 32, 2, 32); box(c, 'rgba(0,0,0,.34)', x, k * 32 + 28, 32, 4); }
  },
  (c, i) => { // two seams in each quarter
    box(c, grey(0.93), 0, 0, 256, 256); const r = dice(31 + i);
    for (const x of [0, 128]) { box(c, grey(0.9 + r() * 0.08), x, 0, 128, 256); box(c, 'rgba(255,255,255,.35)', x, 0, 5, 256); box(c, 'rgba(0,0,0,.34)', x + 5, 0, 7, 256); } if (i % 2) box(c, 'rgba(0,0,0,.14)', 0, 120, 128, 4); else box(c, 'rgba(0,0,0,.14)', 128, 220, 128, 4);
  },
  (c, i) => { // lengths of felt with their joints, and patches where water has stood
    box(c, grey(0.9), 0, 0, 256, 256); const r = dice(47 + i); for (let k = 0; k < 900; k++) box(c, r() < 0.5 ? 'rgba(0,0,0,.09)' : 'rgba(255,255,255,.13)', r() * 254, r() * 254, 2 + r() * 2, 2);
    for (let y = 0; y < 256; y += 43) box(c, 'rgba(0,0,0,.13)', 0, y, 256, 2); box(c, 'rgba(0,0,0,.1)', 40 + i * 47, 0, 2, 256);
    for (let k = 0; k < 3; k++) { c.fillStyle = 'rgba(0,0,0,.05)'; c.beginPath(); c.ellipse(50 + r() * 150, 40 + r() * 170, 20 + r() * 26, 12 + r() * 20, 0, 0, 7); c.fill(); }
  },
  (c, i) => { // low plants in cushions
    box(c, grey(0.84), 0, 0, 256, 256); const r = dice(59 + i); for (let k = 0; k < 260; k++) { c.fillStyle = ['rgba(0,0,0,.12)', 'rgba(255,255,255,.16)', 'rgba(120,60,40,.16)'][k % 3]; const s = 4 + r() * 11; c.beginPath(); c.arc(14 + r() * 228, 14 + r() * 228, s, 0, 7); c.fill(); }
  },
];
