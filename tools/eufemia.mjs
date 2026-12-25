// The houses on the south side of Dronning Eufemias gate, which the map has as plain outlines with a height. As seen in photographs
// of the street (Wikimedia Commons, 2022 and 2026; Mapillary, 2020): wall, kind of front (src/world/houses/fronts.ts), colour of the
// ground floor with shops (a - before it: with windows instead), and balconies towards the street, every so many bays.
const STREET = 25; // the bearing from these houses to the street
const SEEN = {
  621094377: ['#d4d6d8', 6, '#3f4245'], // light grey metal panels and odd windows, shops under awnings
  621094376: ['#e6e6e2', 6, '#4a4d50'], // white, narrow windows close together, a glass ground floor
  727490344: ['#dcdcd8', 6, '#5a4a3c'], // Clarion Hotel Oslo: light, tall windows in pairs over a bronze ground floor
  727490343: ['#9a9c9c', 6, '-#7d8082', '2,#c9d3d6'], // grey flats with glazed balconies
  545260787: ['#8a4a3a', 6, '-#6f4436', '3,#c8cdcf'], // red-brown brick flats with balconies
  545260786: ['#8a4a3a', 6, '-#6f4436', '3,#c8cdcf'], // Eufemias hage, the same
};
/** Two towers of flats by Middelalderparken. The first is one outline on the map, but only its northern third is high: a base round two yards bears the rest. Heights as measured. */
const SPLIT = [369139142, 369142098], TOWERS = [
  { p: [1870.8, 1183, 1885.7, 1152.1, 1896, 1160.1, 1882.1, 1188.6], h: 62.5, c: '#c3c9cb', gc: '#4a5054' },
  { p: [1867.9, 1217.6, 1882.1, 1188.6, 1870.8, 1183, 1842.5, 1241.8, 1853.4, 1247.1, 1859.7, 1234.1, 1854.9, 1234.6, 1852.5, 1231, 1854.4, 1227.2, 1858.6, 1226.9, 1861.4, 1230.9, 1866.2, 1221.1, 1861.4, 1221.3, 1858.9, 1217.7, 1860.7, 1213.9, 1865, 1213.7], h: 11.5, c: '#c3c9cb', gc: '#4a5054' },
  { p: [1855.7, 1248.4, 1867.1, 1253.8, 1880.1, 1227.1, 1869.6, 1219.4], h: 45, c: '#dfe2e1', gc: '#4a4d50' },
];
const faded = (css, much = 0.2) => { const v = [1, 3, 5].map((i) => parseInt(css.slice(i, i + 2), 16)), grey = (v[0] * 2 + v[1] * 5 + v[2]) / 8; return `#${v.map((q) => Math.round(q + (grey - q) * much).toString(16).padStart(2, '0')).join('')}`; };

export function eufemia(index, except) {
  for (const id of SPLIT) { const e = index.get(`way/${id}`); if (e?.tags) e.tags = { ...e.tags, building: 'no' }; }
  for (const [key, [wall, front, ground, rail]] of Object.entries(SEEN)) {
    const id = +key, e = index.get(`way/${id}`); if (!e?.tags || except.has(id)) continue;
    e.tags = { ...e.tags, 'building:colour': faded(wall), 'x:f': `${front}`, 'x:g': ground[0] === '-' ? '1' : '2', 'x:gc': faded(ground.replace('-', '')), ...(rail && { 'x:b': `${rail},${STREET}` }) };
  }
}

/** Puts the towers into the chunks they stand in. */
export function towers(chunks, size) { for (const { c, gc, ...b } of TOWERS) chunks.get(`${Math.floor(b.p[0] / size)}_${Math.floor(b.p[1] / size)}`)?.buildings.push({ o: [], k: 0, f: 6, g: 2, ...b, c: faded(c), gc: faded(gc) }); }
