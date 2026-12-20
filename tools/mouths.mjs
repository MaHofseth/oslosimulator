// Where the wide streets go down into a tunnel, so that they do not just end there: src/world/mouths.ts puts up the portals.
import { underground } from './osm.mjs';

const WIDE = /^(motorway|trunk|primary|secondary)(_link)?$/;
const SIDE = 14; // mouths this close beside each other, facing the same way, are one portal

/** Rows of six for each portal: x, z, the way in (dx, dz), how wide the street is, and how long the tunnel. `skip` are ways with a tunnel drawn by hand. */
export function mouths({ index, geo, chunks, size, roadways, skip }) {
  const at = new Map(), all = [];
  for (const w of index.values()) if (w.type === 'way' && WIDE.test(w.tags?.highway ?? '')) for (const n of [w.nodes[0], w.nodes.at(-1)]) (at.get(n) ?? at.set(n, []).get(n)).push(w);
  const length = (p) => p.reduce((sum, q, i) => sum + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0), handmade = new Set([...skip].flatMap((id) => index.get(`way/${id}`)?.nodes ?? []));
  for (const [node, ways] of at) {
    const open = ways.find((w) => !underground(w.tags)), down = ways.find((w) => w.tags.tunnel === 'yes');
    if (!open || !down || ways.some((w) => skip.has(w.id)) || down.nodes.some((n) => handmade.has(n))) continue;
    let run = 0;
    for (let w = down, from = node, i = 0; w && i < 20; i++) { // along the tunnel to its other end
      run += length(geo.line(w)); from = w.nodes[0] === from ? w.nodes.at(-1) : w.nodes[0];
      const last = w; w = (at.get(from) ?? []).find((o) => o !== last && underground(o.tags));
    }
    const p = geo.line(down); if (down.nodes[0] !== node) p.reverse();
    const [x, z] = p[0], to = p.find((q) => Math.hypot(q[0] - x, q[1] - z) > 8) ?? p.at(-1), l = Math.hypot(to[0] - x, to[1] - z);
    if (run < 20 || !l || !chunks.get(`${Math.floor(x / size)}_${Math.floor(z / size)}`)?.roads.some((r) => r.t === 'r' && [r.p.slice(0, 2), r.p.slice(-2)].some(([a, b]) => Math.hypot(a - x, b - z) < 1))) continue; // its street is not on the map
    all.push({ x, z, dx: (to[0] - x) / l, dz: (to[1] - z) / l, w: roadways.get(open.id).w, run });
  }
  for (let i = 0; i < all.length; i++) for (let j = all.length - 1; j > i; j--) {
    const a = all[i], b = all[j], across = (b.z - a.z) * a.dx - (b.x - a.x) * a.dz, along = (b.x - a.x) * a.dx + (b.z - a.z) * a.dz;
    if (a.dx * b.dx + a.dz * b.dz < 0.9 || Math.abs(across) > SIDE || Math.abs(along) > SIDE) continue;
    const lo = Math.min(-a.w / 2, across - b.w / 2), hi = Math.max(a.w / 2, across + b.w / 2), mid = (lo + hi) / 2, on = Math.max(0, along);
    Object.assign(a, { x: a.x - a.dz * mid + a.dx * on, z: a.z + a.dx * mid + a.dz * on, w: hi - lo, run: Math.max(a.run, b.run) });
    all.splice(j, 1);
  }
  const r = (v, k) => Math.round(v * k) / k;
  return all.flatMap((m) => [r(m.x, 10), r(m.z, 10), r(m.dx, 1000), r(m.dz, 1000), r(m.w, 10), Math.round(m.run)]);
}
