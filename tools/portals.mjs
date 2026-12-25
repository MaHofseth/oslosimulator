// Mouths of the road tunnels in the town away from the lines: where a main road of `plain` (see city.mjs) ends at a tunnel and the ground rises over it behind.
// The tunnels themselves are not there. Where the ground does not rise the way down to the tunnel is missing in the land, and there is nothing to put a mouth into: those are listed only.
// Usage: node tools/portals.mjs <map> [file]    on a map that has been built, after tools/bridges.mjs, into src/world/structures/town/portals.ts
// Sources: OpenStreetMap (ODbL). How the mouths look is a guess.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { game } from './bridges.mjs';
import { withTiles } from './city.mjs';
import { geometry, loadOsm } from './osm.mjs';
import { aside, roadways } from './widths.mjs';

/** Metres: from the road to the top of a mouth, how much of that the ground behind has to rise and within how far, and what is too short to be more than a way through under a house or another road. */
const TOP = 5.4, RISE = 4.5, REACH = 30, SHORT = 40, SIZE = 500, G = 10;
const tunnel = (t) => !!t.tunnel && t.tunnel !== 'no', road = (t) => /^(motorway|trunk|primary|secondary)(_link)?$/.test(t.highway ?? ''), r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;
const lengthOf = (p) => p.slice(1).reduce((sum, q, i) => sum + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);

const [, , map, file = 'src/world/structures/town/portals.ts'] = process.argv, chunks = new Map(), seen = new Set();
for (const f of readdirSync(`${map}/chunks`)) {
  const c = JSON.parse(readFileSync(`${map}/chunks/${f}`, 'utf8')), k = f.replace('.json', ''), [i, j] = k.split('_').map((v) => v * SIZE); chunks.set(k, c.terrain.h);
  for (const r of c.plain?.r ?? []) if (!r[0]) { let x = i, z = j; for (let q = 2; q < r.length; q += 2) { x += r[q] / 10; z += r[q + 1] / 10; seen.add(`${Math.round(x)}_${Math.round(z)}`); } }
}
// The two flat triangles that each square of the ground is drawn with.
const ground = (x, z) => { const i = Math.floor(x / SIZE), j = Math.floor(z / SIZE), h = chunks.get(`${i}_${j}`); if (!h) return NaN; const fx = (x - i * SIZE) / G, fz = (z - j * SIZE) / G, a = Math.min(49, Math.floor(fx)), b = Math.min(49, Math.floor(fz)), u = fx - a, v = fz - b, k = b * 51 + a; return (u + v < 1 ? h[k] + (h[k + 1] - h[k]) * u + (h[k + 51] - h[k]) * v : h[k + 52] + (h[k + 51] - h[k + 52]) * (1 - u) + (h[k + 1] - h[k + 52]) * (1 - v)) / 100; };
const osm = withTiles(await loadOsm()), geo = geometry(osm.index), wide = roadways({ index: osm.index, geo }), ends = new Map(), mouths = [], flat = [];
for (const e of osm.index.values()) if (e.type === 'way' && road(e.tags ?? {}) && e.nodes.length > 1) for (const n of new Set([e.nodes[0], e.nodes.at(-1)])) (ends.get(n) ?? ends.set(n, []).get(n)).push(e);
/** The height of a bridge's road at a place, near a height. Lay the bridges first. */
const bridges = await game(({ deckHeight }) => deckHeight);
/** How long a tunnel is, over all the ways that it is made of. */
const whole = (e) => { const all = new Set([e]), todo = [e]; let sum = 0; while (todo.length && sum < SHORT) { const w = todo.pop(); sum += lengthOf(geo.line(w)); for (const n of [w.nodes[0], w.nodes.at(-1)]) for (const o of ends.get(n) ?? []) if (tunnel(o.tags) && !all.has(o)) { all.add(o); todo.push(o); } } return sum; };
for (const [n, l] of ends) {
  const t = l.find((e) => tunnel(e.tags)), r = l.find((e) => !tunnel(e.tags)); if (!t || !r) continue;
  const into = geo.line(t), out = geo.line(r), lane = wide.get(r.id); if (into.length < 2 || out.length < 2 || whole(t) < SHORT) continue;
  const p = lane ? aside(out, lane) : out, [x, z] = r.nodes[0] === n ? p[0] : p.at(-1), s = t.nodes[0] === n ? into : [...into].reverse();
  if (![-1, 0, 1].some((a) => [-1, 0, 1].some((b) => seen.has(`${Math.round(x) + a}_${Math.round(z) + b}`)))) continue;
  let k = 1; while (k < s.length - 1 && Math.hypot(s[k][0] - s[0][0], s[k][1] - s[0][1]) < 6) k++; // the first metres may turn
  const d = Math.hypot(s[k][0] - s[0][0], s[k][1] - s[0][1]) || 1, dx = (s[k][0] - s[0][0]) / d, dz = (s[k][1] - s[0][1]) / d, half = (lane?.w ?? 8) / 2 + 1, y = ground(x, z), name = t.tags.name ?? r.tags.name ?? r.tags.ref ?? 'Tunnel';
  let deep = 0; while (deep < REACH && !([-1, 0, 1].every((q) => ground(x + dx * deep - dz * half * q, z + dz * deep + dx * half * q) > y + TOP))) deep++;
  const rise = Math.max(...[10, 20, 30].map((q) => ground(x + dx * q, z + dz * q) - y).filter(Number.isFinite), 0), text = `${name} at ${Math.round(x)}, ${Math.round(z)}`;
  const deck = bridges(x, z, y); // where a bridge begins at once its road does not lie on the ground
  if (rise < RISE) flat.push(`${text}: the ground rises ${rise.toFixed(1)} m`); else if (deck !== undefined && Math.abs(deck - y) > 0.3) flat.push(`${text}: a bridge begins there, ${(deck - y).toFixed(1)} m over the ground`); else mouths.push({ name: text, x: r1(x), z: r1(z), dx: r3(dx), dz: r3(dz), half: r1(half), y: r2(y), deep: Math.max(3, deep) });
}
mouths.sort((a, b) => a.x - b.x || a.z - b.z);
writeFileSync(file, `/** The mouth of a tunnel: where the road goes in, which way, half its width, its height, and how far the mouth goes back into the slope. */
export interface Portal { name: string; x: number; z: number; dx: number; dz: number; half: number; y: number; deep: number }

/** Mouths of road tunnels in the town away from the lines. Written by tools/portals.mjs, which says how: do not edit. Places are OpenStreetMap's, how they look is a guess. */
export const PORTALS: readonly Portal[] = [
${mouths.map((m) => `  { name: ${JSON.stringify(m.name).replace(/^"|"$/g, "'")}, x: ${m.x}, z: ${m.z}, dx: ${m.dx}, dz: ${m.dz}, half: ${m.half}, y: ${m.y}, deep: ${m.deep} },`).join('\n')}
];
/** From the road to the top of a mouth, and to the top of its opening. */
export const TOP = ${TOP}, OPENING = 4.5;
`);
console.log(`${mouths.length} mouths:\n${mouths.map((m) => `${m.name}, ${m.deep} m deep`).join('\n')}\n${flat.length} road ends without one:\n${flat.sort().join('\n')}`);
