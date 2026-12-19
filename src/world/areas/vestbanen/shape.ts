import * as THREE from 'three';

type V = readonly [number, number, number];
export type Tint = string | THREE.Color;
const memo = new Map<string, THREE.Color>(), tint = (c: Tint): THREE.Color => { if (typeof c !== 'string') return c; let k = memo.get(c); if (!k) memo.set(c, k = new THREE.Color(c)); return k; };

/** Collects painted triangles into one mesh without pictures: boats, and what stands on the quays. `dye` marks what each copy of a boat has a colour of its own for. */
export class Shape {
  private readonly pos: number[] = []; private readonly nor: number[] = []; private readonly col: number[] = []; private readonly dyed: number[] = [];
  /** Everything put in from now on is moved by this. */
  at = new THREE.Matrix4();
  dye = 0;
  private readonly p = new THREE.Vector3(); private readonly n = new THREE.Vector3();
  get triangles(): number { return this.pos.length / 9; }

  vertex(v: V, n: V, c: THREE.Color): void {
    this.p.set(...v).applyMatrix4(this.at); this.n.set(...n).transformDirection(this.at);
    this.pos.push(this.p.x, this.p.y, this.p.z); this.nor.push(this.n.x, this.n.y, this.n.z); this.col.push(c.r, c.g, c.b); this.dyed.push(this.dye);
  }
  /** Corners counter-clockwise, seen from the side that is painted. */
  tri(a: V, b: V, c: V, css: Tint): this {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], n: V = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], k = tint(css);
    if (Math.hypot(...n) < 1e-9) return this;
    this.vertex(a, n, k); this.vertex(b, n, k); this.vertex(c, n, k);
    return this;
  }
  quad(a: V, b: V, c: V, d: V, css: Tint): this { return this.tri(a, b, c, css).tri(a, c, d, css); }
  /** Both sides of it. */
  sheet(a: V, b: V, c: V, d: V, css: Tint): this { return this.quad(a, b, c, d, css).quad(d, c, b, a, css); }
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, css: Tint, top: Tint = css): this {
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], css).quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], css);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], css).quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], css);
    return this;
  }
  /** Upright walls round an outline seen from above, and a lid. `lean` draws the top in towards the middle by so many metres. */
  prism(plan: readonly (readonly [number, number])[], y0: number, y1: number, css: Tint, top: Tint | null = css, lean = 0): this {
    const turn = plan.reduce((s, q, i) => { const r = plan[(i + 1) % plan.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0) > 0, low = turn ? [...plan].reverse() : [...plan];
    const mx = low.reduce((s, q) => s + q[0], 0) / low.length, mz = low.reduce((s, q) => s + q[1], 0) / low.length;
    const high = lean ? low.map(([x, z]) => { const l = Math.hypot(x - mx, z - mz) || 1; return [x - ((x - mx) / l) * lean, z - ((z - mz) / l) * lean] as const; }) : low;
    low.forEach((a, i) => { const j = (i + 1) % low.length, b = low[j], c = high[j], d = high[i]; this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]], css); });
    if (top !== null) for (const t of THREE.ShapeUtils.triangulateShape(high.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
      const [a, b, c] = t.map((i) => [high[i][0], y1, high[i][1]] as V), up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0;
      if (up) this.tri(a, b, c, top); else this.tri(a, c, b, top);
    }
    return this;
  }
  /** A round bar, spar or rope from a to b. */
  bar(a: V, b: V, r: number, css: Tint, r1 = r, sides = 5, ends = false): this {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), v = d.clone().cross(u), k = tint(css);
    const on = (i: number, p: V, q: number): [V, V] => { const t = (i / sides) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), n: V = [u.x * c + v.x * s, u.y * c + v.y * s, u.z * c + v.z * s]; return [[p[0] + n[0] * q, p[1] + n[1] * q, p[2] + n[2] * q], n]; };
    for (let i = 0; i < sides; i++) {
      const [p, n] = on(i, a, r), [q, m] = on(i + 1, a, r), [s, o] = on(i + 1, b, r1), [t, w] = on(i, b, r1);
      for (const [x, y] of [[p, n], [q, m], [s, o], [p, n], [s, o], [t, w]] as [V, V][]) this.vertex(x, y, k);
      if (ends) this.tri(b, t, s, css);
    }
    return this;
  }
  /** A ring in the plane across `axis`, as a lifebuoy. Every other quarter can have a second colour. */
  hoop(c: V, axis: 'x' | 'y' | 'z', R: number, r: number, css: Tint, other: Tint = css, n = 12): this {
    const on = (i: number): V => { const t = (i / n) * Math.PI * 2, a = Math.cos(t) * R, b = Math.sin(t) * R; return axis === 'x' ? [c[0], c[1] + a, c[2] + b] : axis === 'y' ? [c[0] + a, c[1], c[2] + b] : [c[0] + a, c[1] + b, c[2]]; };
    for (let i = 0; i < n; i++) this.bar(on(i), on(i + 1), r, i % 3 ? css : other, r, 4);
    return this;
  }
  /** A bent surface from rows of points, smooth all over. The points of a row run so that with the next row above it the outside is to the right. */
  skin(rows: readonly (readonly V[])[], css: (row: number, i: number) => Tint, inside = false): this {
    const R = rows.length, N = rows[0].length, at = (r: number, i: number): V => rows[Math.max(0, Math.min(R - 1, r))][Math.max(0, Math.min(N - 1, i))];
    const normal = (r: number, i: number): V => { const a = at(r, i - 1), b = at(r, i + 1), c = at(r - 1, i), d = at(r + 1, i), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2], s = inside ? -1 : 1; return [(uy * vz - uz * vy) * s, (uz * vx - ux * vz) * s, (ux * vy - uy * vx) * s]; };
    for (let r = 0; r + 1 < R; r++) for (let i = 0; i + 1 < N; i++) {
      const k = tint(css(r, i)), q = [[r, i], [r, i + 1], [r + 1, i + 1], [r + 1, i]] as const;
      for (const c of inside ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { const [a, b] = q[c], n = normal(a, b); this.vertex(at(a, b), Math.hypot(...n) < 1e-9 ? [0, 1, 0] : n, k); }
    }
    return this;
  }
  /** Puts something in at another place, turned and scaled. */
  place(x: number, y: number, z: number, turn: number, draw: () => void, k = 1): this {
    const before = this.at.clone();
    this.at.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(k, k, k)));
    draw(); this.at.copy(before);
    return this;
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), f = (a: number[], n: number) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', f(this.pos, 3)); g.setAttribute('normal', f(this.nor, 3)); g.setAttribute('color', f(this.col, 3));
    if (this.dyed.some((d) => d)) g.setAttribute('dye', f(this.dyed, 1));
    return g;
  }
}

/** Ropes and wires as thin lines, which stay one pixel wide however far off they are. */
export class Lines {
  readonly pos: number[] = [];
  line(...p: V[]): this { for (let i = 1; i < p.length; i++) this.pos.push(...p[i - 1], ...p[i]); return this; }
  /** Hanging a little, by so many metres in the middle. */
  slack(a: V, b: V, sag: number, n = 6): this { const at = (t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; for (let i = 0; i < n; i++) this.line(at(i / n), at((i + 1) / n)); return this; }
  geometry(): THREE.BufferGeometry { return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3)); }
}
