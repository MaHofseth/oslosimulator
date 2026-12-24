import type { Weather } from '../sim/tram';

/**
 * What the air and the light look like in each weather, from day through evening to night. Plain numbers, no three.js.
 * The colours of the sky are as they show on the screen; those of the lights are light.
 */
export interface Air {
  /** The sky at the horizon and overhead, and what the sun or the moon adds round itself. */
  haze: string; zenith: string; glow: string;
  /** What lies below the horizon, for reflections. */
  ground: string;
  /** Where the fog begins and where nothing is left, in metres, and how much thin haze there is by the sea, per metre. */
  fog: [number, number]; mist: number;
  /** The sun, or the moon at night: how strong, what colour, and from where. */
  sun: number; sunlight: string; from: [number, number, number];
  /** Light from above, and thrown back by the street. */
  fill: number; above: string; below: string;
  /** Clouds: how much of the sky is free of them (of 0 to 1), how soft their edges are, how well they show, and how much sun they take from the ground. */
  clear: number; soft: number; clouds: number; shade: number;
  cloud: string; cloudShade: string;
  /** How much of the sky smooth things mirror, how wet it is, and how much edges light up against the sun. */
  sheen: number; wet: number; rim: number;
  stars: number;
  /** For the whole picture, as on a camera. */
  exposure: number;
}
/** Under a grey sky most light comes from straight above, from no point in it: with soft edges (index.ts) it leaves the shade that lies close round people, trees and vehicles. */
const OVERHEAD: [number, number, number] = [-38, 190, 48];
const DAY: Record<Weather, Air> = {
  clear: {
    haze: '#c9d9e4', zenith: '#3f87c6', glow: '#3d2f1c', ground: '#6f6a62', fog: [180, 900], mist: 0.0004,
    sun: 3, sunlight: '#ffe9c8', from: [-90, 140, 120], fill: 1.24, above: '#cde1f7', below: '#a08b70',
    clear: 0.56, soft: 0.26, clouds: 0.9, shade: 0.34, cloud: '#fbfcfd', cloudShade: '#b9c9d8', sheen: 1.1, wet: 0, rim: 1.4, stars: 0, exposure: 0.95,
  },
  rain: {
    haze: '#98a4ab', zenith: '#707e88', glow: '#050505', ground: '#43484c', fog: [60, 480], mist: 0.0005,
    sun: 1.15, sunlight: '#eef2f6', from: OVERHEAD, fill: 1.4, above: '#dbe4ea', below: '#7b7a78',
    clear: 0.3, soft: 0.5, clouds: 0.6, shade: 0, cloud: '#a3aeb5', cloudShade: '#66737d', sheen: 1.05, wet: 1, rim: 0.4, stars: 0, exposure: 1,
  },
  snow: {
    haze: '#cdd5db', zenith: '#b3bec8', glow: '#0c0a06', ground: '#a9b0b6', fog: [40, 330], mist: 0.0004,
    sun: 1.35, sunlight: '#fbf4ea', from: OVERHEAD, fill: 1.55, above: '#e0eaf4', below: '#8f969f',
    clear: 0.35, soft: 0.5, clouds: 0.45, shade: 0, cloud: '#d7dee3', cloudShade: '#a8b4be', sheen: 0.6, wet: 0, rim: 0.6, stars: 0, exposure: 1,
  },
};
/** The sun is low in the west in the evening, and the moon is high in the south-east at night. The town lights up the haze from below. */
const EVENING: Record<Weather, Partial<Air>> = {
  clear: {
    haze: '#d9b79c', zenith: '#4a659c', glow: '#5a3416', ground: '#4d443f', sun: 2.1, sunlight: '#ffb877', from: [-165, 62, 70], fill: 0.86, above: '#a9b7dd', below: '#7a6250',
    cloud: '#f3c8a8', cloudShade: '#7c7c9c', shade: 0.28, rim: 2,
  },
  rain: { haze: '#6f7480', zenith: '#4a525f', ground: '#2c2f34', sun: 0.45, fill: 0.82, above: '#a7b3c6', below: '#6b6560', cloud: '#747b88', cloudShade: '#434a56' },
  snow: { haze: '#9fa3b4', zenith: '#7c86a0', ground: '#71757f', sun: 0.6, fill: 0.95, above: '#b3bfdc', below: '#7c7c8a', cloud: '#a3a8ba', cloudShade: '#757e96' },
};
const NIGHT: Record<Weather, Partial<Air>> = {
  clear: {
    haze: '#453c4b', zenith: '#0c1531', glow: '#141a26', ground: '#15161c', sun: 0.42, sunlight: '#b4c8ff', from: [110, 150, 90], fill: 0.8, above: '#7d92cf', below: '#7c6146',
    cloud: '#3c415a', cloudShade: '#1b2138', clouds: 0.7, shade: 0.2, rim: 1, stars: 1,
  },
  rain: { haze: '#49413f', zenith: '#21242e', glow: '#030303', ground: '#1d1c1e', sun: 0.25, sunlight: '#b4c8ff', from: [40, 190, 34], fill: 1.12, above: '#8c98b5', below: '#8a7055', cloud: '#4d4748', cloudShade: '#1f222c' },
  snow: { haze: '#54505c', zenith: '#34394c', glow: '#040404', ground: '#3b3d48', sun: 0.3, sunlight: '#c3d0ff', from: [40, 190, 34], fill: 0.62, above: '#8f9dc8', below: '#80716a', cloud: '#5a5866', cloudShade: '#363a4c' },
};

const channel = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
function between<T extends string | number | number[]>(a: T, b: T, t: number): T {
  if (typeof a === 'number') return (a + ((b as number) - a) * t) as T;
  if (typeof a === 'string') return `#${[0, 1, 2].map((i) => Math.round(between(channel(a, i), channel(b as string, i), t)).toString(16).padStart(2, '0')).join('')}` as T;
  return (a as number[]).map((v, i) => between(v, (b as number[])[i], t)) as T;
}
/**
 * The air at any time: `dark` is 0 by day, 0.5 in the evening and 1 at night, and everything between is smooth. The sun goes
 * down where it stands in the evening, before the moon comes out.
 */
export function airAt(w: Weather, dark: number): Air {
  const day = DAY[w], evening = { ...day, ...EVENING[w] }, night = { ...day, ...NIGHT[w] }, late = dark > 0.5, t = late ? dark * 2 - 1 : dark * 2;
  const a = late ? evening : day, b = late ? night : evening, out = { ...a } as Record<string, string | number | number[]>;
  for (const k of Object.keys(a) as (keyof Air)[]) out[k] = between(a[k] as number, b[k] as number, t);
  const air = out as unknown as Air;
  if (late) { air.from = t < 0.5 ? evening.from : night.from; air.sun = t < 0.5 ? evening.sun * (1 - t * 2) : night.sun * (t * 2 - 1); }
  return air;
}

/** One tile of cloud is this wide, and one of ripples and puddles, in metres. Clouds drift this fast, in metres a second. */
export const CLOUDS = 3200, RIPPLES = 24, WIND = [7, 3] as const;
export const HEIGHT = 700;
/** Time starts again after this long: every movement in the shaders repeats in it, as its speed is a whole number of tenths. */
export const ROUND = 20 * Math.PI;

/** Where a place lies within its tile, 0 to 1. Worked out here, as places 10 km from the middle of the map are too far off for a shader's numbers. */
export const within = (at: number, tile: number): number => { const v = at / tile; return v - Math.floor(v); };

/** Small screens and fingers mean a phone or a tablet, which gets the simple version from the start. */
export const isSmall = (width: number, height: number, coarse: boolean): boolean => coarse || Math.min(width, height) < 500;

/**
 * Watches how long pictures take. If most of a few hundred in a row are slow, the simple version is enough, and it stays so:
 * going back and forth would be seen.
 */
export class Pace {
  private slow = 0; private count = 0;
  constructor(private readonly limit = 0.03, private readonly window = 360) {}
  /** True once, when the simple version should take over. `dt` in seconds. */
  tick(dt: number): boolean {
    if (dt <= 0 || dt >= 0.1 || this.count < 0) return false; // loading, or somebody looked elsewhere
    this.count++;
    if (dt > this.limit) this.slow++;
    if (this.count < this.window) return false;
    const bad = this.slow > this.window * 0.7;
    this.count = bad ? -1 : 0; this.slow = 0;
    return bad;
  }
}
