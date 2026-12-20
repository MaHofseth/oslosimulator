// What a list of measurements along a line (see west.mjs) does to the map: the land beside the rails, and the trees and hedges on it.

/** Heights with a strip of land as it is measured, every 10 m: `rows` of [z, x, height in dm, then differences], `mid` the line along its middle, `reach` metres to each side. The rails keep their heights; banks and walls begin `edge` metres from them, two numbers (left, right) for every point of `mid`. */
export function layer({ rows: list, mid, reach, edge }) {
  const rows = new Map();
  for (const [z, x, ...d] of list) { if (!rows.has(z)) rows.set(z, new Map()); let y = 0; d.forEach((v, i) => rows.get(z).set(x + i * 10, (y += v) / 10)); }
  const place = (x, z) => { // metres from the middle line, and how near the rails banks may come there
    let off = Infinity, start = 7;
    for (let i = 2; i < mid.length; i += 2) {
      const ux = mid[i] - mid[i - 2], uz = mid[i + 1] - mid[i - 1], t = Math.max(0, Math.min(1, ((x - mid[i - 2]) * ux + (z - mid[i - 1]) * uz) / (ux * ux + uz * uz))), d = Math.hypot(mid[i - 2] + ux * t - x, mid[i - 1] + uz * t - z);
      if (d < off) { const s = (x - mid[i - 2]) * -uz + (z - mid[i - 1]) * ux > 0 ? 1 : 0; off = d; start = edge[i - 2 + s] * (1 - t) + edge[i + s] * t; }
    }
    return { off, start };
  };
  return (heights) => {
    const near = (x, z) => {
      const gx = Math.floor(x / 10) * 10, gz = Math.floor(z / 10) * 10, q = [[0, 0], [10, 0], [0, 10], [10, 10]].map(([a, b]) => rows.get(gz + b)?.get(gx + a));
      if (q.includes(undefined)) return heights.near?.(x, z);
      const { off, start } = place(x, z), u = (x - gx) / 10, v = (z - gz) / 10, w = Math.min(1, (reach - 10 - off) / 50);
      return w > 0 ? { h: (q[0] * (1 - u) + q[1] * u) * (1 - v) + (q[2] * (1 - u) + q[3] * u) * v, w, rail: [start, start + 6] } : heights.near?.(x, z);
    };
    return { ...heights, near, at(x, z) { const h = heights.at(x, z), n = near(x, z); return n ? h + (n.h - h) * n.w : h; } };
  };
}

/** Puts measured trees and hedges into the chunks they stand in, see `garden` and `hedges` in src/map.ts. Trees that OpenStreetMap has, too, are left out. */
export function plant(chunks, size, { trees, hedges }) {
  const at = (x, z) => chunks.get(`${Math.floor(x / size)}_${Math.floor(z / size)}`), twice = (list, x, z) => list.some((v, i) => i % 2 === 0 && Math.hypot(v - x, list[i + 1] - z) < 3.5);
  for (let i = 0; i < trees.length; i += 3) { const c = at(trees[i], trees[i + 1]); if (c && !twice(c.trees, trees[i], trees[i + 1])) (c.garden ??= []).push(trees[i], trees[i + 1], trees[i + 2]); }
  for (const g of hedges) for (const c of new Set(g.p.flatMap((v, i) => (i % 2 ? [] : [at(v, g.p[i + 1])])))) if (c) (c.hedges ??= []).push(g); // in every chunk it touches
}
