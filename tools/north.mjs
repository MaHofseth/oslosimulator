// North of Birkelunden, along line 12 to Kjelsås and line 18 to Grefsen stasjon. OpenStreetMap has the outlines of the houses there, but hardly
// any heights, roofs or colours, and neither the gardens nor the trees in them. tools/north.json has what is measured: from Kartverket's
// models of the ground and of all that stands on it (dtm1 and dom1, December 2026) the eaves and the rise of the roof of every house within
// 170 m of the tracks, trees and hedges beside them, and the land every 10 m from Disen up, where it falls off steeply on both sides.
import { readFileSync } from 'node:fs';

const { houses, trees, hedges, land } = JSON.parse(readFileSync(new URL('north.json', import.meta.url), 'utf8'));

/** Drawn by src/world/areas/north/, so left out of the houses of the map. */
export const NORTH = { way: [113627963, 113509519, 38090068, 93760504, 101264903, 909139854, 66376542, 106830068] };

// Colours as they were seen from the street: wall, ground floor with shops (if it has another colour), and roof.
const RED = '#7c4436', SLATE = '#4b4c50', BLACK = '#3a3a3c';
const SEEN = {
  // Toftes gate, the new blocks on the site of the brewery.
  1031362136: ['#cdc8be', '#55524f'], 1031362137: ['#d6d0c4', '#55524f'], 87654845: ['#c8c2b6', '#55524f'], 1031362150: ['#d3cdc2', '#55524f'], 1031362138: ['#cbc6bc', '#55524f'], 171967654: ['#c9c1b2', '#4f4c4a'], 728140559: ['#d9d4ca'],
  // Biermanns gate and the row of 1890s houses opposite the brewery.
  113142138: ['#d0cec7', '#716e69', SLATE], 113142157: ['#cdbb8e', '#6d6a66', SLATE], 113142152: ['#e6d9b4', '#7b7771', SLATE], 113142129: ['#a9523d', '#6f6b66', SLATE], 113142154: ['#e2c57d', '#7d7870', SLATE], 113142155: ['#e0d3b6', '#7a766f', SLATE],
  113142133: ['#d9c18c', '#77736c', SLATE], 113142161: ['#c9a86a', '#77736c', SLATE], 113142136: ['#55705f', '#6c6a66', SLATE], 113133332: ['#93503e'], 113509500: ['#b5a78f', '#77736c', SLATE], 113509462: ['#9b5a45', , SLATE], 113509495: ['#cbbd9f', , SLATE],
  // Vogts gate, from Hallénparken to Torshov.
  113509540: ['#c9b48c', , RED], 113509509: ['#b78f55', '#a5804c', RED], 1031709246: ['#e9e6de', '#b9b4aa', RED], 1031709254: ['#ddbf71', '#a09a8e', RED], 1031708855: ['#8f4438', '#77706a', RED], 1031709211: ['#e6e2d7', '#a7a298', RED], 72756621: ['#e2d8bf', , RED], 72756627: ['#e9e3d2', , RED],
  1031709217: ['#e2d3a8', '#99938a', RED], 1031709216: ['#cfa95f', '#8f8a82', RED], 72756625: ['#b09a80', '#8a857d', RED], 1031709314: ['#d9cdb4', '#8f8a82', RED], 113628011: ['#9f968a', '#716d67', SLATE], 113627983: ['#a9bcc6', '#77777a', SLATE], 113627969: ['#4f6b5b', '#5f605c', SLATE],
  113627993: ['#d8caa6', '#87827a', RED], 113627997: ['#c7ad7d', '#87827a', RED], 113627966: ['#b9a996', '#87827a', SLATE], 113628005: ['#ddd2b8', '#87827a', RED], 113627991: ['#c2a273', '#7d7871', RED], 870465496: ['#b0573f', , SLATE], 870465497: ['#b0573f', , SLATE],
  // North of Torshov: a row of 1920s houses to the east, and the dark red corner with shops under it to the west.
  1031709196: ['#e6d9b5', '#a39d92', RED], 124660298: ['#dcc07a', '#a39d92', RED], 1031709433: ['#e4dccb', '#a39d92', RED], 164621018: ['#dfc88f', '#a39d92', RED], 1031709282: ['#c3beb3', '#8f8b84', RED], 1031709280: ['#e0d2ac', , RED], 1031709287: ['#d8c391', , RED], 1031709446: ['#dccfae', , RED],
  1031709556: ['#e3d7b8', , RED], 1031709160: ['#d7c79c', , RED], 1031709172: ['#e6dfcd', , RED], 1031709171: ['#d2b981', , RED], 101264919: ['#d9cdb0', '#a39d92', RED], 1031709186: ['#cdbd98', '#8f8b84', RED], 1031709237: ['#b9b2a5'],
  // Sandaker: slabs of the 1960s, the tower and the office block across the street.
  113586542: ['#c2b7a3'], 1477866427: ['#b7a890'], 104727117: ['#dedad0', , BLACK], 104727124: ['#dedad0', , BLACK], 104727107: ['#8b5847', , BLACK], 1031709278: ['#d3a650', '#8f8b84', RED], 113586543: ['#dcae5b', , RED], 1031708929: ['#c3b59a'], 113586534: ['#c9bca2'], 1031709086: ['#d8ac56', , RED], 67522191: ['#9a5a45', , SLATE],
  // Sandakerveien and Grefsenveien.
  44278151: ['#d8d6cf', , BLACK], 1031709322: ['#dcdad4', , BLACK], 1031709321: ['#d9d7d0', , BLACK], 1031709526: ['#dcdad4', , BLACK], 1031709331: ['#9a4f3c', '#c9c5bd', BLACK], 1031709530: ['#dcdad4', , BLACK], 113587928: ['#97503e', '#c7bda9', BLACK], 113587933: ['#a35a45', , BLACK],
  38732454: ['#d9d8d4', '#5c5f63', BLACK], 1031709381: ['#d6c08a', , RED], 113587929: ['#c8b28c', '#8c877f', RED], 1031709394: ['#e3dcc8', , RED], 1031708981: ['#dcdbd6', '#5c5f63', BLACK], 1031709332: ['#dedcd7', '#9d2f2c', BLACK], 1031709395: ['#e5dec9', , RED], 1031709335: ['#d3b7a4', '#6f6963', BLACK],
  1031709126: ['#7d5a49', '#6a5148', BLACK], 1031709377: ['#b59183', , RED], 1031709378: ['#b59183', , RED], 1031709379: ['#b08c7e', , RED], 1031709383: ['#ad8a7c', , RED], 38732427: ['#cfa791', '#77706a', BLACK], 1031709334: ['#7a5546', '#5f4b43', BLACK], 1031709004: ['#7f5948', '#5f4b43', BLACK], 871750061: ['#a9c3d4', '#dcdcd8', SLATE],
  38732421: ['#c9c4b8'], 38732388: ['#e0d6ba', , RED], 38732387: ['#d9c894', , RED], 38732380: ['#e0d6ba', , RED], 32609323: ['#bdbab2', , BLACK], 32609322: ['#d9c27f', , BLACK], 32609319: ['#e1dfd8', , BLACK], 32609316: ['#a2806a', , BLACK], 32609296: ['#dcd3b4', , BLACK], 32609292: ['#d7d4cb', , BLACK], 32609281: ['#cfc8b6', , BLACK], 38732345: ['#9b6350', , BLACK],
  // Grefsen stasjon.
  1023064160: ['#8f5140', , SLATE], 44278163: ['#dccfa8', , RED], 44278162: ['#d8c08a', , RED], 107008444: ['#e8e5dc', , BLACK], 107008406: ['#e6ddc4', , RED],
  // Disen to Kjelsås. The first is the hut for the drivers in the old loop.
  81584724: ['#402c28', , BLACK],  107744880: ['#e7e4dc', , BLACK], 81584730: ['#e3cf98', , RED], 1023063554: ['#b9634a', '#d8d5cd', BLACK], 237017537: ['#a3402f', , BLACK], 1408139591: ['#6e5a4a', , BLACK], 106962753: ['#8d4a3b', , BLACK], 106962785: ['#8d4a3b', , BLACK], 13699002: ['#a0563f', '#c5c0b6', BLACK],
  106934339: ['#a5553f', , SLATE], 106934337: ['#b9b5ac', , BLACK], 107726591: ['#e5e1d6', , BLACK], 106902070: ['#e2cd92', , RED], 106902065: ['#e4dcc6', , RED], 106902066: ['#e2cd92', , RED], 106902069: ['#e4dcc6', , RED], 119858652: ['#dfe0dc', , BLACK],
  106834215: ['#b1735a', , BLACK], 106834210: ['#e6e3da', '#d5d1c7', BLACK], 867043428: ['#a5553f', , SLATE], 106830043: ['#b04a37', , BLACK], 106830048: ['#e9e6de', , RED],
};
// Wooden houses in gardens, as often as these colours come along the upper line. Many have a roof of red tiles, more of them a black one.
const WOOD = ['#ebe9e3', '#f0eee8', '#e6e3da', '#eae7df', '#ddbb6b', '#e4d09a', '#8e3d31', '#97483a', '#4c3c33', '#5b4a3e', '#a9adac', '#c8c3b5', '#7c8b84', '#e8dfc6'], TILES = [RED, '#8a4b3a', '#6d4034', SLATE, BLACK, '#424345', '#56524f', BLACK];
const some = (id, list, by = 1) => list[Math.floor(Math.abs(Math.sin(id * 0.7313 * by)) * 1e4) % list.length];
/** Kinds of fronts (src/world/houses/fronts.ts) and balconies, where they are known. */
const FRONT = {
  5: [81584724],
  1: [1031709196, 124660298, 1031709433, 164621018, 1031709282, 1031709280, 1031709287, 1031709446, 1031709556, 1031709160, 1031709172, 1031709171, 101264919, 44278151, 1031709322, 1031709321, 1031709526, 1031709530, 1031709331, 113587928, 113587933, 38732421, 38732388, 38732387, 38732380, 44278163, 44278162, 106902070, 106902065, 106902066, 106902069, 119858652, 106834215, 104727117, 104727124, 104727107, 32609323, 32609322, 32609319, 32609316],
  2: [113586542, 13699002, 106830043], 3: [113133332, 1031709086, 67522191, 1023064160],
  6: [1031362136, 1031362137, 87654845, 1031362150, 1031362138, 171967654, 728140559, 1477866427, 38732454, 1031708981, 1031709332, 1031709335, 1031709126, 38732427, 1031709334, 1031709004],
};
const FRONTS = new Map(Object.entries(FRONT).flatMap(([f, list]) => list.map((id) => [id, f])));
const BALCONIES = { 87654845: '2,#b9c4c8', 1031362150: '2,#b9c4c8', 1031362136: '2,#b9c4c8', 1031362138: '2,#b9c4c8', 171967654: '2,#c4cccf', 104727117: '2,#f0efea', 104727124: '2,#f0efea', 32609322: '2,#e9e7e0', 32609319: '2,#e9e7e0', 32609323: '2,#e9e7e0', 1031709335: '2,#5a5856', 38732427: '2,#5a5856', 44278151: '3,#a5483a' };

/** Pulled down since the map was drawn: there are trees there now. */
const GONE = [113509535];

/** One colour with a share of another in it. Painted walls have weathered: the picture of the game makes strong colours stronger. */
const mix = (a, b, k) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;
const FADED = '#b9b2a6';

/** The middle of the narrowest rectangle round a house, if the house nearly fills it and so gets a ridge. */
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
export function north(index, geo, area, except) {
  for (const id of GONE) index.get(`way/${id}`).tags = {};
  for (const id of new Set([...Object.keys(houses), ...Object.keys(SEEN)].map(Number))) {
    const e = index.get(`way/${id}`) ?? index.get(`relation/${id}`);
    if (!e || except.has(id)) continue;
    const [eaves, rise = 0, form] = houses[id] ?? [], s = SEEN[id] ?? [], ring = geo.polygons(e)[0]?.outer ?? [], size = area(ring), t = e.tags, home = /^(yes|house|detached|semi?detached_house|terrace|residential|apartments|cabin|hut)$/.test(t.building);
    const low = eaves && size < 330 && eaves < 110, wood = home && low && size >= 60, old = home && !low && eaves > 100 && rise >= 15;
    const roof = s[2] ?? (rise && home ? some(id, wood ? TILES : [RED, SLATE, RED, '#5d4a43'], 3) : undefined), front = FRONTS.get(id) ?? (wood && !s[0] ? '5' : old ? (geo.polygons(e)[0].outer[0][1] > -1960 ? '4' : '1') : undefined);
    const wall = s[0] ?? (wood ? some(id, WOOD) : undefined);
    // A chimney through the ridge of the villas beside the upper line, where the game draws one: see boxOf in src/world/buildings.ts.
    const mid = wood && rise >= 10 && form !== 1 && !t['x:t'] ? middle(ring, size) : undefined, r1 = (v) => Math.round(v * 10) / 10;
    const stack = mid && off(...mid) < 75 ? [[3, r1(mid[0]), r1(mid[1]), 0.7, 1.5, some(id, ['#8a5647', '#a9a59b', '#6f4a40'], 5), 0, r1((rise - 7) / 10)]] : undefined;
    e.tags = {
      ...t, ...(stack && { 'x:t': JSON.stringify(stack) }), ...(eaves && { height: `${eaves / 10}`, 'x:r': `${rise / 10}` }), ...(rise && form !== 1 && { 'x:rs': form === 2 ? '2' : '1' }), ...(roof && rise && { 'x:rc': roof }),
      ...(wall && !t['building:colour'] && { 'building:colour': mix(wall, FADED, 0.24) }), ...(s[1] && { 'x:gc': mix(s[1], wall, 0.4), 'x:g': '2' }), ...(wood && !s[1] && { 'x:g': '1' }), ...(front && { 'x:f': front }), ...(BALCONIES[id] && { 'x:b': BALCONIES[id] }),
    };
  }
}

/** Puts the trees of the gardens and the hedges before them into the chunks they stand in, see `garden` and `hedges` in src/map.ts. */
export function gardens(chunks, size) {
  const at = (x, z) => chunks.get(`${Math.floor(x / size)}_${Math.floor(z / size)}`);
  for (let i = 0; i < trees.length; i += 3) { const c = at(trees[i], trees[i + 1]); if (c) (c.garden ??= []).push(trees[i], trees[i + 1], trees[i + 2]); }
  for (const g of hedges) for (const c of new Set(g.p.flatMap((v, i) => (i % 2 ? [] : [at(v, g.p[i + 1])])))) if (c) (c.hedges ??= []).push(g); // in every chunk it touches
}

const rows = new Map();
for (const [z, x, ...d] of land.rows) { if (!rows.has(z)) rows.set(z, new Map()); let y = 0; d.forEach((v, i) => rows.get(z).set(x + i * 10, (y += v) / 10)); }
const off = (x, z) => { // metres from the middle line of the strip of land
  let best = Infinity; const { mid: m } = land;
  for (let i = 2; i < m.length; i += 2) { const ux = m[i] - m[i - 2], uz = m[i + 1] - m[i - 1], t = Math.max(0, Math.min(1, ((x - m[i - 2]) * ux + (z - m[i - 1]) * uz) / (ux * ux + uz * uz))); best = Math.min(best, Math.hypot(m[i - 2] + ux * t - x, m[i - 1] + uz * t - z)); }
  return best;
};
/** Heights with the land from Disen to Kjelsås as it is measured. The rails keep the heights they have: banks and walls stand a few metres beside them. */
export function upland(heights) {
  const near = (x, z) => {
    const gx = Math.floor(x / 10) * 10, gz = Math.floor(z / 10) * 10, q = [[0, 0], [10, 0], [0, 10], [10, 10]].map(([a, b]) => rows.get(gz + b)?.get(gx + a));
    if (q.includes(undefined)) return heights.near?.(x, z);
    const u = (x - gx) / 10, v = (z - gz) / 10, w = Math.min(1, (land.reach - 10 - off(x, z)) / 50);
    return w > 0 ? { h: (q[0] * (1 - u) + q[1] * u) * (1 - v) + (q[2] * (1 - u) + q[3] * u) * v, w, rail: [7, 13] } : heights.near?.(x, z);
  };
  return { ...heights, near, at(x, z) { const h = heights.at(x, z), n = near(x, z); return n ? h + (n.h - h) * n.w : h; } };
}
