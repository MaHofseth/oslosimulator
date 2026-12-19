// Loads the raw OSM files and turns elements into geometry.
import { readFile, readdir } from 'node:fs/promises';
import { project } from './geo.mjs';

export async function loadOsm() {
  const index = new Map(), routes = [];
  const add = (e) => {
    const k = `${e.type}/${e.id}`, old = index.get(k);
    if (!old || (!old.tags && e.tags)) index.set(k, e); // tiles repeat elements, some without tags
  };
  for (const f of (await readdir('data/raw/routes')).sort()) {
    JSON.parse(await readFile(`data/raw/routes/${f}`, 'utf8')).elements.forEach(add);
    routes.push(index.get(`relation/${parseInt(f)}`));
  }
  const tiles = [];
  for (const f of (await readdir('data/raw/tiles').catch(() => [])).filter((n) => n.endsWith('.json')).sort()) {
    try { JSON.parse(await readFile(`data/raw/tiles/${f}`, 'utf8')).forEach(add); tiles.push(f.slice(0, -5)); }
    catch { console.warn(`skipped ${f}: not complete`); }
  }
  // Forests and parks mapped as relations, for the whole network at once (node tools/fetch.mjs areas).
  JSON.parse(await readFile('data/raw/areas.json', 'utf8').catch(() => '[]')).forEach(add);
  return { index, routes, tiles };
}

const closed = (way) => way.nodes.length > 3 && way.nodes[0] === way.nodes[way.nodes.length - 1];

export function inside([x, z], ring) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}
export const area = (ring) => Math.abs(ring.reduce((a, [x, z], i) => { const [p, q] = ring[(i + 1) % ring.length]; return a + x * q - p * z; }, 0) / 2);
export const underground = (t) => (t.tunnel && t.tunnel !== 'no') || Number(t.layer) < 0 || t.location === 'underground';

export function geometry(index) {
  const pos = (id) => { const n = index.get(`node/${id}`); return n && project(n.lat, n.lon); };
  const line = (way) => way.nodes.map(pos).filter(Boolean);
  function rings(ways) { // joins way fragments into closed rings; drops rings with missing pieces
    const left = ways.map((w) => [...w.nodes]), out = [];
    while (left.length) {
      let ring = left.pop();
      while (ring[0] !== ring[ring.length - 1]) {
        const tail = ring[ring.length - 1];
        const k = left.findIndex((n) => n[0] === tail || n[n.length - 1] === tail);
        if (k < 0) { ring = null; break; }
        const [n] = left.splice(k, 1);
        ring.push(...(n[0] === tail ? n : n.reverse()).slice(1));
      }
      if (ring?.length > 3) out.push(line({ nodes: ring }));
    }
    return out;
  }
  function polygons(e) {
    if (e.type === 'way') return closed(e) ? [{ outer: line(e), holes: [] }] : [];
    if (e.type !== 'relation') return [];
    const pick = (role) => e.members.filter((m) => m.type === 'way' && m.role === role).map((m) => index.get(`way/${m.ref}`)).filter(Boolean);
    const inner = rings(pick('inner'));
    return rings(pick('outer')).map((outer) => ({ outer, holes: inner.filter((h) => inside(h[0], outer)) }));
  }
  return { pos, line, polygons, closed };
}
