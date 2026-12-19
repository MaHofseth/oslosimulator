import type { Weather } from '../sim/tram';

export interface Palette { land: string; green: string; wood: string; sand: string; plaza: string; road: string; kerb: string; /** Laid three times over each other beside the kerbs. */ gutter: string; foot: string; bed: string; ballast: string; sleeper: string; plate: string; zebra: string; water: string }
export const PALETTES: Record<Weather, Palette> = {
  clear: { land: '#a39d92', green: '#6f8a4c', wood: '#56693f', sand: '#b3a27f', plaza: '#b0a89b', road: '#5d5f62', kerb: '#c9c5bc', gutter: 'rgba(20,20,24,.16)', foot: '#b5b0a6', bed: '#77746f', ballast: '#857c70', sleeper: '#5f564c', plate: '#4d4b48', zebra: '#e9e7e0', water: '#3d5a68' },
  rain: { land: '#7d7972', green: '#566f3f', wood: '#445434', sand: '#8d8067', plaza: '#86817a', road: '#3f4246', kerb: '#9c9992', gutter: 'rgba(8,10,14,.18)', foot: '#8a8680', bed: '#55544f', ballast: '#5f5950', sleeper: '#423b34', plate: '#33322f', zebra: '#c9c8c3', water: '#3a4d57' },
  snow: { land: '#dfe3e8', green: '#eef1f5', wood: '#dde2e4', sand: '#e6e8ea', plaza: '#d5d9de', road: '#9a9ea4', kerb: '#eceff3', gutter: 'rgba(60,66,78,.16)', foot: '#cdd1d7', bed: '#85888d', ballast: '#b4b7bb', sleeper: '#84837f', plate: '#6c6e70', zebra: '#c4c8ce', water: '#46555f' },
};
