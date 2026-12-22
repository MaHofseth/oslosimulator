// The land round the small bridges and underpasses of the tram lines in the west and north (src/world/structures/west/): the bare ground every
// 5 m, and the rails of the map that run through each place, written to src/world/structures/west/survey.ts. Heights: Kartverket, hoydedata.no
// dtm1 (CC BY 4.0), fetched once into data/raw/structures-west-dtm1.json. Run from the root, after the map is built: node tools/structures.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const RAW = 'data/raw/structures-west-dtm1.json', NET = 'public/map/network.json', OUT = 'src/world/structures/west/survey.ts';
const raw = JSON.parse(readFileSync(RAW, 'utf8')), net = JSON.parse(readFileSync(NET, 'utf8'));
const r2 = (v) => Math.round(v * 100) / 100;

let body = '';
for (const [name, g] of Object.entries(raw.sites)) {
  const x1 = g.x0 + (g.nx - 1) * 5, z1 = g.z0 + (g.nz - 1) * 5, rails = [];
  // Every rail point within 12 m of the place, as x, z, height and 1 on a bridge: the land beside them is laid at their height.
  for (const e of net.edges) for (let k = 0; k < e.y.length; k++) {
    const x = e.p[2 * k], z = e.p[2 * k + 1];
    if (x > g.x0 - 12 && x < x1 + 12 && z > g.z0 - 12 && z < z1 + 12) rails.push(r2(x), r2(z), r2(e.y[k]), e.bridge ? 1 : 0);
  }
  const rows = [];
  for (let j = 0; j < g.nz; j++) rows.push(g.dtm.slice(j * g.nx, (j + 1) * g.nx).map((v) => Math.round((v - 100) * 100)).join(' '));
  body += `  ${name}: {\n    x0: ${g.x0}, z0: ${g.z0}, nx: ${g.nx},\n    ground: \`\n${rows.join('\n')}\`,\n    rails: [${rails.join(', ')}],\n  },\n`;
}
writeFileSync(OUT, `/**
 * Made by tools/structures.mjs: do not edit. For each place, the bare ground every 5 m from (x0, z0), in centimetres above 100 m, a row for
 * each line of z with nx heights, from Kartverket's dtm1 (CC BY 4.0); and the rails of the map there, four numbers each: x, z, height and 1 on a bridge.
 */
export interface Survey { x0: number; z0: number; nx: number; ground: string; rails: readonly number[] }
export const SURVEYS: Record<${Object.keys(raw.sites).map((k) => `'${k}'`).join(' | ')}, Survey> = {
${body}};
`);
console.log(`wrote ${OUT}`);
