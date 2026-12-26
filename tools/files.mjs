// What the map tools share about files: how one is saved, and which of data/raw the map is built from.
import { existsSync, readdirSync, renameSync, writeFileSync } from 'node:fs';

/** Writes a file under another name first, so that nobody finds half a file, also when the tool is stopped while it writes. Text and bytes as they are, all else as JSON. */
export function save(file, data) {
  writeFileSync(`${file}.tmp`, typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data));
  renameSync(`${file}.tmp`, file);
}

const AFTER = 'on a map that has been built';
/** What tools/build-map.mjs reads from data/raw, and what makes it: a file, or a folder with at least one .json in it. */
export const NEEDED = [
  ['routes', 'node tools/fetch.mjs routes'],
  ['tiles', 'node tools/fetch.mjs osm, and osm metro'],
  ['metro/lines.json', 'node tools/fetch.mjs metro'],
  ['areas.json', 'node tools/fetch.mjs areas'],
  ['heights.json', 'node tools/fetch.mjs elevation, and elevation metro'],
  ['city/tiles', 'node tools/city.mjs fetch'],
  ['city/heights.json', 'node tools/city.mjs fetch'],
  ['city/yards.json', 'node tools/city.mjs yards'],
  ['city/tiles/bogstad.json', 'node tools/bogstad.mjs'],
  ['bogstad-dtm1.json', 'node tools/bogstad.mjs'],
  ['liabakken-dtm1.json', 'node tools/liabakken.mjs'],
  ['roabanen-dtm1.json', 'node tools/roabanen.mjs, then with dom, then with cross'],
  ['eastmetro-dtm1.json', 'node tools/eastmetro.mjs'],
  ['lines14-dtm1.json', 'node tools/lines14.mjs'],
  ['jar-dtm1.json', 'node tools/jar.mjs'],
  ['kolsas-dtm1.json', 'node tools/kolsas.mjs'],
  ['bekkestua-dtm1.json', 'node tools/bekkestua.mjs'],
  ...['west', 'east', 'north', 'tram', 'town', 'turning', 'parks', 'bogstad', 'liabakken'].map((part) => [`greenery-${part}.json`, `node tools/greenery.mjs ${part}`]),
  ['hedges.json', 'node tools/hedges.mjs'],
  ['metro-bridges-dtm1.json', `node tools/metrobridges.mjs, ${AFTER}`],
  ['road-heights.json', 'ROAD_LINES=lines.json npm run map:build -- --partial --out <folder>, then node tools/roadheights.mjs lines.json'],
  ['city/houses.json', `node tools/city.mjs measure, ${AFTER}`],
  ['city/bridges.json', `node tools/bridges.mjs measure, ${AFTER}`],
];
/** Those of NEEDED that are not there, a line for each. */
export const missing = (raw = 'data/raw') => NEEDED.filter(([f]) => !existsSync(`${raw}/${f}`) || (!f.endsWith('.json') && !readdirSync(`${raw}/${f}`).some((n) => n.endsWith('.json')))).map(([f, by]) => `${raw}/${f}: ${by}`);
