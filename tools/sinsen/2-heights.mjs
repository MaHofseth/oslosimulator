// Step 2: the ground every 4 m, and the ground and what is on top of it along every street and track. Asks Kartverket some 600 times; nothing is fetched again while both files are there.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dense, sample } from '../heights1m.mjs';
const RAW = 'data/raw/sinsen/';
if (!existsSync(RAW + 'dtm1.json')) {
  const X0 = 2940, Z0 = -2440, S = 4, NX = 101, NZ = 126, pts = [];
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) pts.push([X0 + i * S, Z0 + j * S]);
  writeFileSync(RAW + 'dtm1.json', JSON.stringify({ X0, Z0, S, NX, NZ, h: await sample('dtm1', pts) }));
}
if (!existsSync(RAW + 'ways.json')) {
  const osm = JSON.parse(readFileSync(RAW + 'osm.json')), net = JSON.parse(readFileSync('public/map/network.json')), lines = [];
  for (const w of osm) if (w.t === 'w' && w.tags.highway && w.tags.highway !== 'path') lines.push({ id: w.id, p: dense(w.p, 4) });
  net.edges.forEach((e, i) => { const p = []; for (let k = 0; k < e.p.length; k += 2) p.push([e.p[k], e.p[k + 1]]); if (p.some(([x, z]) => x > 2850 && x < 3300 && z > -2450 && z < -1850)) lines.push({ id: 'E' + i, p: dense(p, 4) }); });
  const all = lines.flatMap((l) => l.p), ground = await sample('dtm1', all), top = await sample('dom1', all); let k = 0;
  for (const l of lines) for (const p of l.p) { p.push(ground[k], top[k]); k++; }
  writeFileSync(RAW + 'ways.json', JSON.stringify(lines));
}
