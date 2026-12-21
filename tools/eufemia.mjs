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
const faded = (css, much = 0.2) => { const v = [1, 3, 5].map((i) => parseInt(css.slice(i, i + 2), 16)), grey = (v[0] * 2 + v[1] * 5 + v[2]) / 8; return `#${v.map((q) => Math.round(q + (grey - q) * much).toString(16).padStart(2, '0')).join('')}`; };

export function eufemia(index, except) {
  for (const [key, [wall, front, ground, rail]] of Object.entries(SEEN)) {
    const id = +key, e = index.get(`way/${id}`); if (!e?.tags || except.has(id)) continue;
    e.tags = { ...e.tags, 'building:colour': faded(wall), 'x:f': `${front}`, 'x:g': ground[0] === '-' ? '1' : '2', 'x:gc': faded(ground.replace('-', '')), ...(rail && { 'x:b': `${rail},${STREET}` }) };
  }
}
