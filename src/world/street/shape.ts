/** Flat shapes without dents, as x, z pairs, and what it takes to cut them and lay them on the ground. No graphics. */
export type Ring = number[];

/** Cuts a shape along the line a·x + b·z = c: what lies below it, and what lies above. */
export function part(p: Ring, a: number, b: number, c: number): [Ring, Ring] {
  const low: Ring = [], high: Ring = [], n = p.length;
  for (let i = 0; i < n; i += 2) {
    const x = p[i], z = p[i + 1], u = p[(i + 2) % n], v = p[(i + 3) % n], s = a * x + b * z - c, t = a * u + b * v - c;
    if (s <= 1e-7) low.push(x, z); if (s >= -1e-7) high.push(x, z);
    if ((s < -1e-7 && t > 1e-7) || (s > 1e-7 && t < -1e-7)) { const f = s / (s - t), q = x + (u - x) * f, r = z + (v - z) * f; low.push(q, r); high.push(q, r); }
  }
  return [low.length > 4 ? low : [], high.length > 4 ? high : []];
}

export function area(p: Ring): number { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return Math.abs(a) / 2; }

/** What is left of some shapes when a band has been cut out: from (ax, az) to (bx, bz), and from `lo` to `hi` metres to the right of that. */
export function without(list: Ring[], ax: number, az: number, bx: number, bz: number, lo: number, hi: number): Ring[] {
  const l = Math.hypot(bx - ax, bz - az); if (l < 1e-6) return list;
  const ux = (bx - ax) / l, uz = (bz - az) / l, from = ax * ux + az * uz - 0.05, side = az * ux - ax * uz, out: Ring[] = [];
  for (let p of list) for (const [a, b, c] of [[-ux, -uz, -from], [ux, uz, from + l + 0.1], [uz, -ux, -side - lo], [-uz, ux, side + hi]]) {
    if (!p.length) break;
    const [inside, beyond] = part(p, a, b, c); if (beyond.length) out.push(beyond); p = inside;
  }
  return out;
}

/** Cuts a shape where the triangles meet that the ground is drawn with: squares of `grid` metres, each cut from its upper right to its lower left. */
export function facets(p: Ring, grid: number, put: (p: Ring) => void): void {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
  let rest = p;
  for (let i = Math.floor(x0 / grid); i * grid < x1 && rest.length; i++) {
    let [column, right] = part(rest, 1, 0, (i + 1) * grid); rest = right;
    for (let j = Math.floor(z0 / grid); j * grid < z1 && column.length; j++) {
      const [square, below] = part(column, 0, 1, (j + 1) * grid); column = below;
      if (square.length) for (const t of part(square, 1, 1, (i + j + 1) * grid)) if (t.length && area(t) > 1e-5) put(t);
    }
  }
}
