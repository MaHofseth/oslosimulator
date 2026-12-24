import { appendFileSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData } from '../src/map';
import { Neighbours } from '../src/world/houses/neighbours';
import { Roof, type Made } from '../src/world/houses/roofs';
import { within } from '../src/world/houses/skeleton';
import { Mesher, type Part } from '../src/world/mesh';

type House = ChunkData['buildings'][number];
const dir = new URL('../public/map/chunks/', import.meta.url);
const chunks = new Map(readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), (JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as ChunkData).buildings]));
const all = [...chunks.values()].flat(), next = new Neighbours(all), Y = 100, GREY = [128, 128, 128] as const;
const ring = (p: number[]): [number, number][] => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]]);
const area = (r: readonly (readonly number[])[]): number => r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const gap = (x: number, z: number, r: [number, number][]): number => { let d = Infinity; r.forEach(([ax, az], i) => { const [bx, bz] = r[(i + 1) % r.length], ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))); d = Math.min(d, Math.hypot(ax + ux * t - x, az + uz * t - z)); }); return d; };
/** Counts, for whoever asks for them with ROOFS_LOG=<file>. */
const note = (...a: unknown[]): void => { if (process.env.ROOFS_LOG) appendFileSync(process.env.ROOFS_LOG, `${a.map((v) => (typeof v === 'string' ? v : JSON.stringify(v))).join(' ')}\n`); };
interface Drawn { made: Made; big: Part; small?: Part }
const draw = (b: House): Drawn => { const big = new Mesher(0, 0, true), small = new Mesher(0, 0, true), made = new Roof(b, next).draw(big, small, Y, { color: GREY, layer: -1 }); return { made, big: big.part()!, small: small.part() }; };
/** Triangles that look up, as three corners each. */
const lids = ({ pos, idx }: Part): number[][][] => {
  const out: number[][][] = []; for (let i = 0; i < idx!.length; i += 3) { const t = [0, 1, 2].map((k) => [0, 1, 2].map((c) => pos[idx![i + k] * 3 + c])); if ((t[1][0] - t[0][0]) * (t[2][2] - t[0][2]) - (t[1][2] - t[0][2]) * (t[2][0] - t[0][0]) < -1e-5) out.push(t); }
  return out;
};
const over = (t: number[][], x: number, z: number): number | undefined => {
  const [a, b, c] = t, w = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]), s = ((x - a[0]) * (c[2] - a[2]) - (z - a[2]) * (c[0] - a[0])) / w, u = ((b[0] - a[0]) * (z - a[2]) - (b[2] - a[2]) * (x - a[0])) / w;
  return s >= 0 && u >= 0 && s + u <= 1 ? a[1] + s * (b[1] - a[1]) + u * (c[1] - a[1]) : undefined;
};

describe('the roof of every house in the map', () => {
  const roofs = all.map(draw), name = (i: number): string => `${all[i].p.slice(0, 2)} ${roofs[i].made.form}`;
  it('is there, once over every part of the house, and never over a courtyard', () => {
    const bad: string[] = [];
    roofs.forEach(({ big, made }, i) => {
      if (made.form === 'thin') return; // its outline crosses itself
      const b = all[i], r = ring(b.p), holes = b.o.map(ring), up = lids(big), inside = (x: number, z: number): boolean => within(x, z, r) && !holes.some((h) => within(x, z, h));
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const [x, z] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      for (let k = 0; k < 24; k++) {
        const x = x0 + (x1 - x0) * ((k * 0.7548777 + 0.31) % 1), z = z0 + (z1 - z0) * ((k * 0.5698403 + 0.17) % 1), n = up.filter((t) => over(t, x, z) !== undefined).length, near = Math.min(gap(x, z, r), ...holes.map((h) => gap(x, z, h)));
        if (near < 0.03) continue;
        if (inside(x, z) ? near > 0.2 && n !== 1 : near > 0.75 && n) { bad.push(`${name(i)}: ${n} at ${x.toFixed(1)}, ${z.toFixed(1)}`); break; }
      }
    });
    expect(bad).toEqual([]);
  });
  it('covers just the house and its eaves', () => {
    const bad: string[] = [];
    roofs.forEach(({ big, made }, i) => {
      if (made.form === 'thin') return; const b = all[i], r = ring(b.p), holes = b.o.map(ring), size = Math.abs(area(r)) - holes.reduce((a, h) => a + Math.abs(area(h)), 0), long = [r, ...holes].reduce((s, q) => s + q.reduce((a, p, k) => a + Math.hypot(q[(k + 1) % q.length][0] - p[0], q[(k + 1) % q.length][1] - p[1]), 0), 0);
      const got = lids(big).reduce((a, [p, q, s]) => a + Math.abs((q[0] - p[0]) * (s[2] - p[2]) - (q[2] - p[2]) * (s[0] - p[0])) / 2, 0); if (got < size - long * 0.08 - 0.1 || got > size + long * 0.55 + 1) bad.push(`${name(i)}: ${got.toFixed(1)} of ${size.toFixed(1)} m²`);
      for (let k = 0; k < big.pos.length; k += 3) { const x = big.pos[k], z = big.pos[k + 2]; if (!within(x, z, r) && gap(x, z, r) > 0.95) { bad.push(`${name(i)}: a corner ${gap(x, z, r).toFixed(2)} m out`); break; } }
    });
    expect(bad).toEqual([]);
  });
  it('is no higher than it should be, and its gables end under it', () => {
    const bad: string[] = [];
    roofs.forEach(({ big, made }, i) => {
      const b = all[i], h = Y + made.rise; let top = -Infinity, low = Infinity; for (let k = 1; k < big.pos.length; k += 3) { top = Math.max(top, big.pos[k]); low = Math.min(low, big.pos[k]); }
      if (top > h + 0.3 || made.rise > (made.plan.kind === 'church' ? 14 : 7.5) && !b.r) bad.push(`${name(i)}: ${(top - Y).toFixed(2)} m up, said ${made.rise.toFixed(2)}`);
      if (low < Y - Math.max(1.3, b.h * 0.2 + 0.1)) bad.push(`${name(i)}: ${(Y - low).toFixed(2)} m down`);
      if (b.r && made.shell && Math.abs(made.rise - b.r) > 0.6) bad.push(`${name(i)}: rises ${made.rise.toFixed(1)}, measured ${b.r}`);
      if (made.plan.lower < 0 || b.h - made.plan.lower < Math.min(b.h, 2)) bad.push(`${name(i)}: walls ${made.plan.lower} lower`);
    });
    expect(bad).toEqual([]);
  });
  it('has no holes: every side of a roof plane meets another, or is the edge of the roof', () => { // or two of them that make up its length, with the roof as high on both sides
    const bad: string[] = [];
    roofs.forEach(({ made, big }, i) => {
      const s = made.shell; if (!s) return; const seen = new Map<string, string>(), key = (p: readonly number[]): string => {
        const x = Math.round(p[0] * 50), z = Math.round(p[1] * 50); for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) { const k = seen.get(`${x + a},${z + c}`); if (k) return k; } const k = `${x},${z}`; seen.set(k, k); return k;
      }, open = new Map<string, [readonly number[], readonly number[]]>();
      for (const q of [...s.planes.map((f) => f.pts), ...s.tops.flatMap((t) => [t.ring, ...t.holes])]) q.forEach((p, k) => { const e = q[(k + 1) % q.length], a = key(p), c = key(e); if (a === c) return; if (!open.delete(`${c} ${a}`)) open.set(`${a} ${c}`, [p, e]); });
      const loose = [...open.values()].filter(([p, e]) => Math.hypot(e[0] - p[0], e[1] - p[1]) > 0.1);
      const up = loose.length ? lids(big) : [], at = (x: number, z: number): number => Math.max(-99, ...up.flatMap((t) => over(t, x, z) ?? []));
      for (const [p, e] of loose) for (const k of [0.2, 0.5, 0.8]) {
        const l = Math.hypot(e[0] - p[0], e[1] - p[1]), nx = ((e[1] - p[1]) / l) * 0.02, nz = ((p[0] - e[0]) / l) * 0.02, x = p[0] + (e[0] - p[0]) * k, z = p[1] + (e[1] - p[1]) * k, a = at(x + nx, z + nz), c = at(x - nx, z - nz);
        if (Math.min(...s.eaves.map((r) => gap(x, z, r))) < 0.03) continue; // the rim, asked at each place, as one side may run along it for a part only
        if (s.rakes.some(({ pts }) => { const [u, v] = pts, w = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return Math.abs((x - u[0]) * (v[1] - u[1]) - (z - u[1]) * (v[0] - u[0])) / w < 0.03; })) continue; // a wall stands there, up from the lower side
        if (a < 0 || c < 0 || Math.abs(a - c) > 0.12) { bad.push(`${name(i)}: ${a.toFixed(2)} and ${c.toFixed(2)} near ${x.toFixed(1)}, ${z.toFixed(1)}`); return; }
      }
    });
    expect(bad).toEqual([]);
  });
  it('takes the light on the side it is seen from', () => {
    const bad: string[] = [];
    roofs.forEach(({ big, small }, i) => {
      for (const [what, part] of [['roof', big], ['details', small]] as const) {
        if (!part) continue; const { pos, idx } = part, nor = part.nor!, step = nor.length / (pos.length / 3);
        for (let k = 0; k < idx!.length; k += 3) {
          const [a, b, c] = [0, 1, 2].map((g) => [0, 1, 2].map((e) => pos[idx![k + g] * 3 + e])), u = b.map((e, g) => e - a[g]), v = c.map((e, g) => e - a[g]);
          const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l < 0.01) continue; // under half a square decimetre
          if ([0, 1, 2].some((g) => [0, 1, 2].reduce((q, e) => q + (n[e] / l) * nor[idx![k + g] * step + e], 0) < 60)) { bad.push(`${name(i)}: ${what} at ${a.map((e) => e.toFixed(1))}`); break; }
        }
      }
    });
    note('dark', bad.length, bad.slice(0, 12)); expect(bad).toEqual([]);
  });
  it('is what the map says, and mostly not a bare lid', () => {
    const count: Record<string, number> = {}; for (const { made } of roofs) count[`${made.plan.kind} ${made.form}`] = (count[`${made.plan.kind} ${made.form}`] ?? 0) + 1;
    const pitched = roofs.filter((r) => r.made.shell).length, thin = roofs.filter((r) => r.made.form === 'thin').length; note(`${all.length} houses, ${pitched} pitched, ${thin} with thin parapets`, count);
    expect(pitched / all.length).toBeGreaterThan(0.6); expect(thin).toBeLessThan(4);
    all.forEach((b, i) => { if (b.rs) expect(roofs[i].made.form, name(i)).toBe('gable'); });
  });
  it('is drawn for few triangles, most of them only from near by', () => {
    const n = (p?: Part): number => (p ? p.idx!.length / 3 : 0), big = roofs.reduce((a, r) => a + n(r.big), 0) / all.length, small = roofs.reduce((a, r) => a + n(r.small), 0) / all.length;
    note(`${big.toFixed(1)} triangles a roof, ${small.toFixed(1)} more from near by`); expect(big).toBeLessThan(45); expect(small).toBeLessThan(80);
  });
});
describe('corner towers', () => {
  it('stand on some corners of closed blocks, inside the house but for a hand or two, and high enough to be seen', () => {
    let n = 0; const bad: string[] = [];
    for (const b of all) {
      const out = new Mesher(0, 0, true), at = new Roof(b, next).turret(out, Y, GREY); if (!at) continue; n++;
      const p = out.part()!, r = ring(b.p); if (!within(at[0], at[1], r) || p.idx!.length / 3 > 150) bad.push(`${b.p.slice(0, 2)}: ${p.idx!.length / 3} triangles`);
      for (let k = 0; k < p.pos.length; k += 3) if (!within(p.pos[k], p.pos[k + 2], r) && gap(p.pos[k], p.pos[k + 2], r) > 1) { bad.push(`${b.p.slice(0, 2)}: ${gap(p.pos[k], p.pos[k + 2], r).toFixed(2)} m out`); break; }
      for (const h of all) if (h !== b && Math.abs(h.p[0] - at[0]) < 60 && Math.abs(h.p[1] - at[1]) < 60 && within(at[0], at[1], ring(h.p))) bad.push(`${b.p.slice(0, 2)}: in ${h.p.slice(0, 2)}`);
    }
    note(`${n} corner towers`); expect(bad).toEqual([]); expect(n).toBeGreaterThan(10); expect(n).toBeLessThan(150);
  });
});
