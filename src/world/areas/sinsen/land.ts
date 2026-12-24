import { Site } from '../../cuts/site';
import { CUTS } from './cuts';
import { UNDERGROUND } from './rails';
import { SURVEY } from './survey';

/** The land at Sinsenkrysset, finer than the map's 10 m grid and with cuttings in it. No graphics: the worker that makes the ground uses it too. */
export const SITE = new (class extends Site {
  constructor() {
    super(2990, -2430, 61, SURVEY, CUTS);
    // The slope east of the metro's tracks begins beside them, not on them, where the 5 m grid had it.
    this.uncover(UNDERGROUND.map((l) => l.flatMap(([x, z, y], i) => { if (!i) return [{ x, z, y }]; const [a, b, c] = l[i - 1], n = Math.ceil(Math.hypot(x - a, z - b) / 2); return Array.from({ length: n }, (_, k) => { const t = (k + 1) / n; return { x: a + (x - a) * t, z: b + (z - b) * t, y: c + (y - c) * t }; }); })));
  }
})();
export const BOX = SITE.box;
export const inBox = (x: number, z: number): boolean => SITE.has(x, z);
export const surface = (x: number, z: number, coarse: number): number => SITE.surface(x, z, coarse);
export const floor = (x: number, z: number, covered = false): ReturnType<Site['floor']> => SITE.floor(x, z, covered);
