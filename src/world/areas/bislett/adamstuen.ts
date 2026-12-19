import { eaves, house, type House } from '../karljohansgate/houses';
import { ALL_ROUND, iron } from './holbergs';
import { GLASS } from '../karljohansgate/textures';
import { Town, outline, wallAt, walls, type Place } from './kit';

const YELLOW = 114997221, GREY = 114997216, ROSE = 114997211, CURVED = 114895773;
/** The houses round the crossing, after photographs from the tram stop. The rose one is only seen from far away there, so most of it is guessed. */
const HOUSES: Record<number, House> = {
  [YELLOW]: { id: YELLOW, floors: 4, css: '#ecce84', trim: '#f2ecdc', storey: 3.5, shop: 4.4, pane: 'dark', front: '#c9c5b9', band: '#a9a59a', show: ['dim', 'fashion'], bay: 2.9, slate: '#4d5053', dormer: 3, rise: 2.8 },
  [GREY]: { id: GREY, floors: 3, css: '#7d8083', trim: '#8d9092', style: 'smooth', storey: 3.5, shop: 4.2, pane: 'white', band: '#75787b', show: ['slab'], bay: 2.9, slate: '#4d5053', rise: 1.8 },
  [ROSE]: { id: ROSE, floors: 3, css: '#c07a6a', trim: '#ead9c8', storey: 3.6, shop: 4.4, pane: 'white', band: '#8c5a4e', show: ['cafe', 'dim'], bay: 2.7, slate: '#5a4a44', dormer: 2, rise: 2.8 },
  [CURVED]: { id: CURVED, floors: 4, css: '#ebe0b4', trim: '#e0d9c2', style: 'smooth', storey: 3.3, shop: 4.2, pane: 'white', front: '#b1b3b1', band: '#b9bab6', show: ['dim', 'cafe', 'slab', 'fashion'], bay: 3.1 },
};
/** The roof of the house with the hollow front, which follows its curve. */
const HOLLOW = outline([327.5, -1607.7], [338, -1594.9], [342.9, -1599], [347.1, -1601.8], [352.5, -1603.9], [357.9, -1605], [362.9, -1605.2], [368.1, -1604.3], [372.6, -1620.7], [367.8, -1621.9], [371.5, -1636.9], [357.2, -1641.1], [353.5, -1628], [358.6, -1626.6], [357, -1619], [341.4, -1617.3], [332.5, -1624.6]);
const IDS = [YELLOW, GREY, ROSE, CURVED];

/** Adamstuen: the corner houses where Ullevålsveien and Theresesgate meet. */
export const ADAMSTUEN: Place = {
  name: 'Adamstuen', at: [350, -1580], r: 62, tall: Object.fromEntries(IDS.map((id) => [id, eaves(HOUSES[id])])),
  *big(s) {
    for (const id of IDS) {
      const b = new Town('plaster', false, true), { base, top } = house(b, HOUSES[id], s.raw(id), s.y, s.others(id), ALL_ROUND); yield;
      // Iron balconies, one over the other, on the cut corner of the yellow house.
      if (id === YELLOW) { const f = wallAt(s.plan(id, 0.1), 358.7, -1546.6); for (const j of [0, 1, 2]) { const y = base + 0.15 + j * 3.5; b.bar(f, 0.2, f.len - 0.2, y - 0.14, y, 0, 1, '#cfcabb'); iron(b, f, 0.2, f.len - 0.2, y, 0.98); } }
      if (id === CURVED) { b.steep(HOLLOW, top + 0.2, 2.1, 2.2, '#77655b'); for (const f of walls(HOLLOW)) if (f.len > 12) for (const x of [0.3, 0.7]) b.dormer(f, f.len * x, top + 0.6, 1.3, 1.2, 1.6, '#e8e3d2', GLASS.loft, '#77655b'); }
      yield b;
    }
  },
};
