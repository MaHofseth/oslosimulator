import type { Weather } from '../sim/tram';

export interface Palette { land: string; green: string; wood: string; /** Grass that nobody mows. */ rough: string; /** Cut as short as a golf green. */ putt: string; field: string; sand: string; plaza: string; road: string; /** Where wheels run. */ wheel: string; /** Asphalt round halls and where cars are parked. */ yard: string; kerb: string; foot: string; bed: string; ballast: string; sleeper: string; plate: string; zebra: string; water: string }
export const PALETTES: Record<Weather, Palette> = {
  clear: { land: '#a39d92', green: '#6f8a4c', wood: '#56693f', rough: '#7a7f57', putt: '#8ba55a', field: '#a89a62', sand: '#b3a27f', plaza: '#b0a89b', road: '#5d5f62', wheel: '#6b6d6f', yard: '#6f7072', kerb: '#c9c5bc', foot: '#b5b0a6', bed: '#767470', ballast: '#857c70', sleeper: '#5f564c', plate: '#4d4b48', zebra: '#e9e7e0', water: '#3d5a68' },
  rain: { land: '#7d7972', green: '#566f3f', wood: '#445434', rough: '#5d6244', putt: '#6c8848', field: '#80764c', sand: '#8d8067', plaza: '#86817a', road: '#3f4246', wheel: '#484b4f', yard: '#4d5054', kerb: '#9c9992', foot: '#8a8680', bed: '#55544f', ballast: '#5f5950', sleeper: '#423b34', plate: '#33322f', zebra: '#c9c8c3', water: '#3a4d57' },
  snow: { land: '#dfe3e8', green: '#eef1f5', wood: '#dde2e4', rough: '#e2e5e2', putt: '#f2f5f7', field: '#e8ebec', sand: '#e6e8ea', plaza: '#d5d9de', road: '#9a9ea4', wheel: '#6d7177', yard: '#aeb2b8', kerb: '#eceff3', foot: '#cdd1d7', bed: '#85888d', ballast: '#b4b7bb', sleeper: '#84837f', plate: '#6c6e70', zebra: '#c4c8ce', water: '#46555f' },
};

/**
 * The colour of asphalt as it is painted on the ground: violet, with much less green in it than anything else has. The shader in
 * street/look.ts finds the asphalt by that, gives it its own colour back and adds the grain. Only grey colours can be turned so.
 */
export function asphalt(grey: string): string {
  const v = [1, 3, 5].map((i) => parseInt(grey.slice(i, i + 2), 16)), light = (c: number): number => (c / 255) ** 2.2;
  v[1] = Math.round(255 * (0.45 * light(Math.min(v[0], v[2]))) ** (1 / 2.2));
  return `#${v.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** How many ways the slabs of a square can lie: every 3.75 degrees of half a turn. */
export const LIES = 48;
/**
 * A square as it is painted on the ground: no red and much blue, which nothing else has, and in the green how its slabs lie,
 * 0 to LIES - 1. The shader in street/look.ts lays the slabs and gives them their own colour.
 */
export function slabs(lie: number): string {
  const srgb = (c: number): number => Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));
  return `rgb(0, ${srgb(0.8 * (0.2 + (0.75 * lie) / LIES))}, ${srgb(0.8)})`;
}
