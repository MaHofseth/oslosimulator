// Step 2: heights along every track, and of the ground round them every 5 m. Asks Kartverket some 1500 times; nothing is fetched again while both files are there.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dense, sample } from '../heights1m.mjs';
import { RAW } from './ground.mjs';
if (!existsSync(RAW + 'railh.json')) {
  const d = JSON.parse(readFileSync(RAW + 'near.json')), tracks = d.filter((e) => e.t.railway === 'rail' && !e.t.tunnel && e.p.some((p) => p[0] < 2520)).map((e) => ({ id: e.id, p: dense(e.p, 8) }));
  const h = await sample('dtm1', tracks.flatMap((l) => l.p)); let k = 0;
  for (const l of tracks) for (const p of l.p) p.push(h[k++]);
  writeFileSync(RAW + 'railh.json', JSON.stringify(tracks));
}
if (!existsSync(RAW + 'g5.json')) {
  const near = new Set(), R = 30, S = 5;
  for (const t of JSON.parse(readFileSync(RAW + 'railh.json'))) for (const p of t.p) {
    if (p[0] > 2510) continue;
    for (let a = -R; a <= R; a += S) for (let b = -R; b <= R; b += S) if (a * a + b * b <= R * R) near.add((Math.round(p[0] / S) * S + a) + ',' + (Math.round(p[1] / S) * S + b));
  }
  const pts = [...near].map((k) => k.split(',').map(Number)), h = await sample('dtm1', pts), o = {};
  pts.forEach((p, i) => { if (h[i] != null) o[p.join()] = +h[i].toFixed(2); });
  writeFileSync(RAW + 'g5.json', JSON.stringify(o));
}
