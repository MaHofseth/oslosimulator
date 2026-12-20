// Lines 13 and 19 from Middelalderparken over Holtet to Ljabru. OpenStreetMap has the outlines of the houses there, but makes most villas four floors
// high, and knows neither roofs, colours, trees nor hedges. tools/ekebergline.json has what is measured: from Kartverket's models of the ground and
// of all that stands on it (dtm1 and dom1, December 2026) the eaves and the rise of the roof of every house within 175 m of the tracks, the trees and
// hedges beside them, and from Oslo Hospital up the land every 10 m.
import { readFileSync } from 'node:fs';
import { layer, plant } from './survey.mjs';

const { houses, trees, hedges, land } = JSON.parse(readFileSync(new URL('ekebergline.json', import.meta.url), 'utf8'));
/** Drawn by src/world/ekebergline/models.ts, so left out of the houses of the map. */
export const EKLINE = { way: [97164368, 97164364, 145325893] };
/** The land beside the tracks, see layer() in survey.mjs. */
export const ekland = layer(land);

const RED = '#8a4a3a', SLATE = '#54575b', BLACK = '#3b3b3d', TILE = '#9a5a48';
/** Colours as they are on photographs: wall, ground floor (if it has another colour), roof. */
const SEEN = {
  // Below the hill: the grey gate of Ekebergportalen, and the houses in Mosseveien and Kongsveien in the colours that they have.
  729134586: ['#8f9296', '#6f7276'], 1030902606: ['#9b9ea2', '#6f7276'], 729134589: ['#d9d3c4'], 557799193: ['#e6dfcd', , RED], 111556687: ['#9d5c4b', '#8a5143', SLATE], 111556680: ['#cdb98f', , SLATE], 111556683: ['#c9b084', , SLATE], 111556672: ['#d3a04f', , SLATE], 111556690: ['#d3a04f', , SLATE], 111556673: ['#b5aac4', '#e6e3dc', SLATE],
  111556681: ['#d9d0bb', , SLATE], 111556678: ['#5a7f7c'], 1030903542: ['#d6d4a6'], 111555028: ['#ddd09a', , SLATE], 111555059: ['#e6dfc8', '#dcd9d0'], 115901262: ['#9a3a33', , '#5f4c42'], 115901280: ['#d9a13c', , BLACK], 115901281: ['#e9e6dd', , BLACK], 479510111: ['#eeece6', , BLACK], 991733976: ['#8d7a6c', , BLACK],
  // Sportsplassen: Bekkelagshuset, low, of brick and dark wood.
  28450360: ['#8c5d49', '#5d5751'],
  // Holtet: the new blocks along the track, the shops behind the depot, and the white school on the hill.
  145325987: ['#e3cf93', '#4d4a46', BLACK], 176684646: ['#ddd9cf', '#4d4a46', BLACK], 145325991: ['#eeece5', '#46574d', BLACK], 991740661: ['#d8d3c6', '#55534f', SLATE], 145326002: ['#e3dcc8', '#55534f', RED], 137620362: ['#e8e2d0', , RED], 272562071: ['#d9cdb0', '#7a746b', RED], 272562011: ['#eceadf', , RED], 28175379: ['#f0efea', , TILE], 28175377: ['#f0efea'], 145325998: ['#b4693e', '#d9d8d2'],
  1590877720: ['#d8d2c5', '#8f8a82'], 1590877721: ['#b9a48c', '#8f8a82'], 1590877722: ['#d8d2c5', '#8f8a82'], 1590877723: ['#b9a48c', '#8f8a82'], 991730151: ['#e2d3a9', , RED], 991730154: ['#e6ddc6', , RED], 991730152: ['#e2d3a9', , RED], 991730156: ['#e6ddc6', , RED], 991730164: ['#e6ddc6', , RED], 991730166: ['#e2d3a9', , RED],
  // Kastellet: white houses under red tiles round the crossing, and the yellow fire station.
  176714691: ['#efede6', '#6f6b64', TILE], 176714683: ['#efede6', '#6f6b64', TILE], 176714670: ['#e6dfcf', '#6f6b64', TILE], 991740648: ['#efede6', , TILE], 991740356: ['#e9e4d6', , TILE], 176714674: ['#efede6', , TILE], 176714686: ['#efede6', , TILE], 991740359: ['#efede6', , TILE], 991740358: ['#efede6', , TILE], 176714671: ['#e6dcae', , TILE], 176714673: ['#e8e8e5'], 176714680: ['#b9a58b'], 24235048: ['#e9e7e1'],
  1021851013: ['#a39c90', , SLATE],
  // Bråten: the long low shop, pale with a roof of red tiles, and the brown kindergarten behind the trees.
  883453659: ['#dfe0dd', , '#a5483a'], 883453662: ['#d8d3c6', , TILE], 991735403: ['#5b4334', , '#a04b3a'], 24511698: ['#d9cdb2', , RED], 991735817: ['#b9bcb8'],
  // Sæter: white houses round the crossroads, and the new blocks of grey brick with orange between the windows.
  717612061: ['#e9e7e0', '#5a5855', SLATE], 717612062: ['#efede7', '#5a5855', SLATE], 687991707: ['#b9aea0', '#4f4d4a'], 687991705: ['#b9aea0', '#4f4d4a', BLACK], 715775811: ['#d8d3c8', '#4f4d4a'], 715775812: ['#c9c2b4', , SLATE], 991730498: ['#a8a39a', '#4f4d4a'], 991730494: ['#a8a39a', '#4f4d4a'],
  1327460904: ['#d6d4cf', , '#d6d4cf'], 1327460896: ['#d6d4cf', , '#a9a8a4'], 1327460905: ['#a89788'], 1327460897: ['#a89788'], 1327460898: ['#d6d4cf'], 1327460899: ['#a89788'], 1327460901: ['#d6d4cf'], 1327470384: ['#c9c2b4'], 687991700: ['#e6dfc8', , TILE], 687991703: ['#b58a6a', , SLATE], 25615934: ['#8f5040', , SLATE],
  // Ljabru.
  287508283: ['#dcd6c8', '#5a5855', SLATE], 991738683: ['#d3cbb9'],
};
/** Villas in gardens: most white or cream, some yellow, red or stained brown. */
const VILLA = ['#f0eee8', '#ebe9e3', '#efece2', '#e8e4d8', '#e6dcbf', '#e3cf9a', '#f1efe9', '#dfc07c', '#54402f', '#8e3d31', '#5f564c', '#d8d3c6', '#eceae2', '#4b3a30', '#a9aeac', '#f0eee8'], TILES = [BLACK, SLATE, BLACK, RED, TILE, '#424345', BLACK, '#7a4638'], PLASTER = ['#e6decb', '#e3d6b8', '#e9e3d3', '#ddcb9d', '#e0dace'];
const some = (id, list, by = 1) => list[Math.floor(Math.abs(Math.sin(id * 0.7313 * by)) * 1e4) % list.length];
/** Houses whose ground floor has a colour of its own, but no shops. */
const PLINTH = new Set([729134586, 1030902606, 111556687, 111556673, 28450360, 1590877720, 1590877721, 1590877722, 1590877723, 111555059, 272562071, 145325998]);
/** Kinds of fronts (src/world/houses/fronts.ts), where they are known. */
const FRONT = {
  1: [883453659, 111555059, 111555028, 1030903542, 111556678, 176714671, 28175379, 28175377, 176714673, 176714680, 24511698, 287508283, 1021851013, 883453662, 176714670, 176714691, 176714683, 145325987, 176684646, 272562011, 137620362, 272562071, 687991700, 991738683, 717612061, 717612062, 729134589, 145325991], 2: [145325998, 991735817, 24235048, 991740661, 715775811],
  4: [111556687, 111556680, 111556683, 111556672, 111556690, 111556673, 111556681], 5: [115901262, 115901280, 115901281, 479510111, 991735403],
  6: [729134586, 1030902606, 28450360, 1590877720, 1590877721, 1590877722, 1590877723, 687991707, 687991705, 991730498, 991730494, 1327460904, 1327460896, 1327460905, 1327460897, 1327460898, 1327460899, 1327460901, 1327470384, 687991703, 715775812], 8: [25615934, 557799193],
};
const FRONTS = new Map(Object.entries(FRONT).flatMap(([f, list]) => list.map((id) => [id, f])));
const GLASS = '#b7c3c8', BALCONIES = {
  ...Object.fromEntries([1590877720, 1590877721, 1590877722, 1590877723, 687991707, 991730498, 991730494, 1327460896, 1327460905, 1327460897, 1327460898, 1327460899, 1030902606].map((id) => [id, `2,${GLASS}`])), 28450360: '2,#4a443e', 687991705: '2,#d9d6cd', 991730151: '3,#e9e2cf', 991730154: '3,#e9e2cf', 991730152: '3,#e9e2cf', 991730156: '3,#e9e2cf', 991730164: '3,#e9e2cf', 991730166: '3,#e9e2cf',
};
/** Heights by hand, eaves and rise in dm: houses that are newer than the measurement, or had trees over their roofs when it was made. */
const HEIGHTS = { 729134586: [178, 0], 1030902606: [252, 0], 883453659: [34, 24], 1590877720: [128, 0], 1590877721: [128, 0], 1590877722: [128, 0], 1590877723: [128, 0], 1475212412: [66, 22], 1475212413: [66, 22], 991738017: [44, 30], 991731020: [66, 20], 991734671: [26, 0], 28450360: [62, 0], 687991705: [118, 45], 115901262: [34, 22, 1], 25615934: [60, 72], 991730153: [26, 0] };

/** Metres from the middle line of the strip of land. */
const off = (x, z) => {
  let best = Infinity; const { mid: m } = land;
  for (let i = 2; i < m.length; i += 2) { const ux = m[i] - m[i - 2], uz = m[i + 1] - m[i - 1], t = Math.max(0, Math.min(1, ((x - m[i - 2]) * ux + (z - m[i - 1]) * uz) / (ux * ux + uz * uz || 1))); best = Math.min(best, Math.hypot(m[i - 2] + ux * t - x, m[i - 1] + uz * t - z)); }
  return best;
};
/** The middle of the narrowest rectangle round a house, if the house nearly fills it and so gets a ridge (see boxOf in src/world/buildings.ts). */
function middle(ring, size) {
  let best, least = Infinity;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 2) return;
    const ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l, a = ring.map((r) => r[0] * ux + r[1] * uz), b = ring.map((r) => r[1] * ux - r[0] * uz), [a0, a1, b0, b1] = [Math.min(...a), Math.max(...a), Math.min(...b), Math.max(...b)], all = (a1 - a0) * (b1 - b0);
    if (all < least) { least = all; best = [((a0 + a1) * ux - (b0 + b1) * uz) / 2, ((a0 + a1) * uz + (b0 + b1) * ux) / 2]; }
  });
  return size > least * 0.75 ? best : undefined;
}

/** Writes what is known into the map before it is built: heights, roofs, colours and fronts. Houses in `except` are drawn by hand. */
export function ekebergline(index, geo, area, except) {
  for (const id of new Set([...Object.keys(houses), ...Object.keys(SEEN), ...Object.keys(HEIGHTS)].map(Number))) {
    const e = index.get(`way/${id}`) ?? index.get(`relation/${id}`);
    if (!e?.tags || except.has(id)) continue;
    const t = e.tags, ring = geo.polygons(e)[0]?.outer ?? [], size = area(ring), s = SEEN[id] ?? [], hand = HEIGHTS[id], home = !t.office && /^(yes|house|detached|semi?detached_house|terrace|residential|apartments|cabin|hut|farm)$/.test(t.building);
    let [eaves, rise = 0, form] = hand ?? houses[id] ?? []; if (!hand && eaves > 100 && home && size < 200) [eaves, rise, form] = [62, 20]; // the crown of a tree
    const villa = home && eaves && size >= 60 && size < 330 && eaves < 92, tall = home && !villa && size >= 60, wood = villa && !s[0] && some(id, [1, 0, 1, 1, 0], 5), small = /garage|shed|carport|outbuilding/.test(t.building) || size < 60;
    const wall = s[0] ?? (villa ? some(id, VILLA) : tall ? some(id, PLASTER) : small ? some(id, ['#8d877c', '#6b4a39', '#b9b3a6', '#75473b', '#d9d5ca']) : undefined), roof = rise ? s[2] ?? (home ? some(id, villa ? TILES : [RED, SLATE, TILE], 3) : undefined) : undefined;
    const front = FRONTS.get(id) ?? (wood ? '5' : (home && size >= 60) ? '1' : undefined), r1 = (v) => Math.round(v * 10) / 10;
    const mid = villa && rise >= 10 && form !== 1 && !t['x:t'] ? middle(ring, size) : undefined, stack = mid && off(...mid) < 70 ? [[3, r1(mid[0]), r1(mid[1]), 0.7, 1.5, some(id, ['#8a5647', '#a9a59b', '#6f4a40'], 5), 0, r1((rise - 7) / 10)]] : undefined;
    e.tags = {
      ...t, ...(stack && { 'x:t': JSON.stringify(stack) }), ...(eaves && { height: `${eaves / 10}`, 'x:r': `${rise / 10}` }), ...(rise && form !== 1 && { 'x:rs': form === 2 ? '2' : '1' }), ...(roof && { 'x:rc': roof }), ...(wall && (s[0] || !t['building:colour']) && { 'building:colour': wall }),
      ...(s[1] && { 'x:gc': s[1] }), 'x:g': s[1] && !PLINTH.has(id) ? '2' : '1', ...(front && { 'x:f': `${front}` }), ...(BALCONIES[id] && { 'x:b': BALCONIES[id] }),
    };
  }
}

/** Trees and hedges, see plant() in survey.mjs. Every tree of the woods beside the tracks is measured as well, so none is made up there (`groves` in src/map.ts). */
export function ekgardens(chunks, size) {
  plant(chunks, size, { trees, hedges });
  for (let i = 0; i < trees.length; i += 3) { const c = chunks.get(`${Math.floor(trees[i] / size)}_${Math.floor(trees[i + 1] / size)}`); if (c) c.groves = 1; }
}
