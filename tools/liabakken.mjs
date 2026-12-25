// The slope at Liabakken, where Olaf Bulls vei goes up between terrace blocks: 60 m of height in 300, which the map's grid of 50 m knows badly.
// Kartverket's model of the bare ground (dtm1, hoydedata.no, CC BY 4.0) every 10 m, in data/raw/liabakken-dtm1.json. Fetch from the root: node tools/liabakken.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const RAW = 'data/raw/liabakken-dtm1.json', BOX = [-4920, -5900, -4420, -4860], STEP = 10, /** Metres over which it goes over into the land around. */ SOFT = 60;
const nx = (BOX[2] - BOX[0]) / STEP + 1, nz = (BOX[3] - BOX[1]) / STEP + 1;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { sample } = await import('./heights1m.mjs'), h = await sample('dtm1', Array.from({ length: nx * nz }, (_, k) => [BOX[0] + (k % nx) * STEP, BOX[1] + Math.floor(k / nx) * STEP]));
  writeFileSync(RAW, JSON.stringify(h.map((v) => (v == null ? null : Math.round(v * 10) / 10)))); console.log(h.length, 'heights,', h.filter((v) => v == null).length, 'unknown');
}

/** Heights with this slope as it was measured. Only for the town away from the lines, which have nothing here. */
export function lialand(heights) {
  if (!existsSync(RAW)) return heights;
  const h = JSON.parse(readFileSync(RAW, 'utf8'));
  return { ...heights, at(x, z) {
    const old = heights.at(x, z), w = Math.min(1, (x - BOX[0]) / SOFT, (BOX[2] - x) / SOFT, (z - BOX[1]) / SOFT, (BOX[3] - z) / SOFT); if (!(w > 0)) return old;
    const u = (x - BOX[0]) / STEP, v = (z - BOX[1]) / STEP, i = Math.min(nx - 2, Math.floor(u)), j = Math.min(nz - 2, Math.floor(v)), q = [0, 1, nx, nx + 1].map((k) => h[j * nx + i + k]); if (q.includes(null)) return old;
    const a = u - i, b = v - j; return old + ((q[0] * (1 - a) + q[1] * a) * (1 - b) + (q[2] * (1 - a) + q[3] * a) * b - old) * w;
  } };
}

/**
 * What photographs of 2018 (KartaView, for looking only) show of the houses at the foot of the slope, by OpenStreetMap way: kind of front and wall. The cabins of the
 * camping ground, dark boards with a white end; the white houses with red roofs in Wildenveybakken and Ankerveien.
 */
export const KNOWN = {
  ...Object.fromEntries([166687051, 166687029, 166687043, 166687041, 166687038, 166687044, 166687026, 166687045, 166687047, 166687033, 166687037, 166687035, 166687046, 166687048, 166687032, 166687042, 166687028].map((id) => [id, [5, '#4b4038']])),
  ...Object.fromEntries([1021427936, 166789042, 166788998, 166788992, 166788994, 166791425, 166791417, 166791422, 166791405].map((id) => [id, [5, '#ece8de']])),
  166685694: [5, '#a8553f'], // Liabakken barnehage; its colour is a guess
  // The farm round Bogstad gård: the long shed and the house beside it as on a photograph on Wikimedia Commons, pale yellow boards; that the others are painted like them is a guess.
  ...Object.fromEntries([218470369, 218470372].map((id) => [id, [5, '#dcb679']])), ...Object.fromEntries([218470361, 218470364, 218470365, 218470368, 218470370, 991704021].map((id) => [id, [5, '#d3a765']])),
};
