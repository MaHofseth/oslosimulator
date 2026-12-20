// Step 1: everything OpenStreetMap has round the junction, out of the tiles of tools/fetch.mjs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { geometry, loadOsm } from '../osm.mjs';
const { index } = await loadOsm(), geo = geometry(index), out = [];
for (const e of index.values()) {
  if (!e.tags) continue;
  const pts = e.type === 'way' ? geo.line(e) : e.type === 'node' ? [geo.pos(e.id)] : geo.polygons(e)[0]?.outer ?? [];
  if (pts.some(([x, z]) => x > 2850 && x < 3400 && z > -2480 && z < -1950)) out.push({ t: e.type[0], id: e.id, tags: e.tags, p: pts.map((p) => p.map((v) => +v.toFixed(1))) });
}
mkdirSync('data/raw/sinsen', { recursive: true }); writeFileSync('data/raw/sinsen/osm.json', JSON.stringify(out));
