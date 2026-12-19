import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Walls } from '../src/car/walls';
import type { ChunkData, NetworkData } from '../src/map';
import { KONGENS, SEAM, STRAND, ZONES, carve, covers, deck, height, line } from '../src/world/areas/akershus/ground';
import { footprints, type Mark } from '../src/world/areas/akershus/houses';
import { Fort, type Skin } from '../src/world/areas/akershus/kit';
import { parts } from '../src/world/areas/akershus/parts';
import { paths } from '../src/world/areas/akershus/works';
import { bilinear } from '../src/world/terrain';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8')), size = net.chunkSize;
const marks = new Map<number, Mark>(net.landmarks!.filter((l) => l.id.startsWith('af-')).map((l) => [Number(l.id.slice(3)), l]));
/** The map's own heights, and the same after the rock has been put right. */
const raw = new Map<string, Float32Array>(), carved = new Map<string, Float32Array>(), N = 50;
for (const k of ['0_1', '1_1', '0_2', '1_2']) { const [i, j] = k.split('_').map(Number), c: ChunkData = JSON.parse(readFileSync(`public/map/chunks/${k}.json`, 'utf8')), h = Float32Array.from(c.terrain.h, (v) => v / 100); raw.set(k, h.slice()); carve(i, j, N, size, h, true); carved.set(k, h); }
const land = (from: Map<string, Float32Array>, x: number, z: number): number => { const i = Math.min(1, Math.floor(x / size)), j = Math.min(2, Math.floor(z / size)); return bilinear(from.get(`${i}_${j}`)!, N, size, x - i * size, z - j * size); };

/** Everything solid, as whoever bumps into it meets it, and everything drawn. */
const walls = new Walls(), drawn: [Skin, THREE.BufferGeometry, number][] = [];
parts(marks).forEach((part, n) => {
  for (const made of part.make()) {
    const [b, at] = made instanceof Fort ? [made, undefined] : made, m = at ? new THREE.Matrix4().makeRotationY(at.turn).setPosition(at.x, 0, at.z) : new THREE.Matrix4();
    walls.addShape(b, b.solid, undefined, m.elements);
    for (const [skin, g] of b.pieces() as [Skin, THREE.BufferGeometry][]) drawn.push([skin, g.applyMatrix4(m), n]);
  }
});
/** Goes along a line and says where it cannot go on. The ground is asked for as World.height does: the fortress first, then the map. */
function walk(s: string, r: number, y: number, low = 0.4): string {
  const p = line(s);
  for (let i = 1; i < p.length; i++) {
    const [a, b] = [p[i - 1], p[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2);
    for (let k = 0; k <= n; k++) {
      const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n, d = deck(x, z), h = d !== undefined && Math.abs(d - y) < 1 ? d : height(x, z) ?? land(carved, x, z), at = `${x.toFixed(1)},${z.toFixed(1)}`;
      if (Math.abs(h - y) > 0.5 && (i > 1 || k)) return `a step of ${(h - y).toFixed(2)} at ${at}`;
      y = h; if (walls.touch(x, z, r, y + low, y + 1.8)) return `a wall at ${at}`;
    }
  }
  return 'free';
}

describe('Akershus', () => {
  it('has every building of the fortress in the map', () => { expect(marks.size).toBe(65); expect(footprints(marks).length).toBeGreaterThan(55); });

  it('meets the land of the map without a step', () => {
    for (const [x, z, h] of SEAM) expect(Math.abs(land(raw, Math.min(x, 799.9), z) - h), `${x},${z}`).toBeLessThan(0.08);
    for (const [x, z, h] of SEAM) { const o = ZONES.map((q) => [x - 0.5, z - 0.5, x + 0.5, z + 0.5].length && [[-0.5, 0], [0.5, 0], [0, -0.5], [0, 0.5]].find(([a, b]) => covers(q, x + a, z + b)) && q).find((q) => q); if (o) expect(Math.abs(o.at(x, z) - h), `${o.name} ${x},${z}`).toBeLessThan(0.1); }
  });

  it('keeps the land of the map below its own', () => {
    let over = 0, all = 0;
    for (let x = 372; x < 795; x += 4) for (let z = 912; z < 1495; z += 4) { const h = height(x, z); if (h === undefined) continue; all++; if (land(carved, x, z) > h + 0.02 && !SEAM.some((s) => Math.hypot(s[0] - x, s[1] - z) < 12)) over++; }
    expect(over / all).toBeLessThan(0.002);
  });

  it('paves every path all over, also where two zones or two paths meet', () => {
    const ways: [readonly (readonly [number, number])[], number][] = [], way = Fort.prototype.way;
    Fort.prototype.way = function (l, wide, kind, css) { if (kind !== 'paint' && wide > 1) ways.push([l, wide]); way.call(this, l, wide, kind, css); };
    const tris: number[][] = [], cells = new Map<number, number[][]>(), cell = (x: number, z: number): number => Math.floor(x / 2) * 4096 + Math.floor(z / 2);
    try { for (const b of paths()) for (const [skin, g] of b.pieces() as [Skin, THREE.BufferGeometry][]) if (skin === 'path' || skin === 'setts' || skin === 'asphalt') { const p = g.attributes.position; for (let i = 0; i < p.count; i += 3) { const v = g.index ? [0, 1, 2].map((k) => g.index!.getX(i + k)) : [i, i + 1, i + 2]; tris.push(v.flatMap((k) => [p.getX(k), p.getZ(k)])); } } } finally { Fort.prototype.way = way; }
    for (const t of tris) for (let x = Math.floor(Math.min(t[0], t[2], t[4]) / 2); x <= Math.max(t[0], t[2], t[4]) / 2; x++) for (let z = Math.floor(Math.min(t[1], t[3], t[5]) / 2); z <= Math.max(t[1], t[3], t[5]) / 2; z++) { const k = x * 4096 + z, l = cells.get(k); if (l) l.push(t); else cells.set(k, [t]); }
    const on = (t: number[], x: number, z: number): boolean => { const s = (i: number, j: number): number => (t[j] - t[i]) * (z - t[i + 1]) - (t[j + 1] - t[i + 1]) * (x - t[i]), a = s(0, 2), b = s(2, 4), c = s(4, 0); return (a >= -1e-4 && b >= -1e-4 && c >= -1e-4) || (a <= 1e-4 && b <= 1e-4 && c <= 1e-4); };
    let all = 0; const bare: string[] = [];
    for (const [l, wide] of ways) for (let i = 1; i < l.length; i++) {
      const [a, b] = [l[i - 1], l[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / d, dz = (b[1] - a[1]) / d;
      for (let t = 0.1; t < d; t += 0.23) for (const o of [-0.4, -0.2, 0, 0.2, 0.4]) { const x = a[0] + dx * t - dz * o * wide, z = a[1] + dz * t + dx * o * wide; if (height(x, z) === undefined) continue; all++; if (!cells.get(cell(x, z))?.some((q) => on(q, x, z))) bare.push(`${x.toFixed(1)},${z.toFixed(1)}`); }
    }
    expect(all).toBeGreaterThan(30000); expect(bare.length, bare.slice(0, 5).join(' ')).toBeLessThan(all * 2e-4);
  });
  it('lets a van in over the bridge, through the cut and into the courtyard', () => {
    expect(walk('640,1338 618,1338 604,1337 596,1333.9 575,1327 556,1320.6 549,1318.6 541.5,1313 536,1303 530,1290 521.5,1272 520,1265 525,1245 534,1223 536,1189 538.7,1146 535,1132 524,1121 504,1115 487,1116 475,1122 471,1145 471,1182 469.3,1205 469.2,1218 467.8,1230 466,1241 462,1252 458,1264 457.2,1272 457.2,1288 457.5,1300', 1.15, 8.4, 0.5)).toBe('free');
  });
  it('lets people walk round below the castle, along the ramparts and up on the bastions', () => {
    expect(walk('457,1272 448,1271 439,1270 433.6,1276.4 434.6,1290 436,1300 436.4,1315 437,1325 440,1345 446.6,1365 451,1377 460,1388 475,1393 484,1393 492,1392 500,1390.6', 0.28, 25)).toBe('free');
    expect(walk('469,1203 452,1200 446,1190 444,1172 446,1146 446.4,1100 446,1066 452,1058 460,1051', 0.28, 24.5)).toBe('free');
    expect(walk('500,1391 497,1409 500,1438 545,1456 548,1420', 0.28, 9.5)).toBe('free');
    expect(walk('506,1066 494,1058 476,1048 478,1038 486,1024 486,1000 470,986 430,988 409,985 410,1010 414,1040 418,1056 420,1086 418.5,1101 412.7,1108.3 405.2,1115.5 404.3,1121 407,1128 409,1140 412,1160 411,1184', 0.28, 14)).toBe('free');
  });

  it('keeps streets and rails clear', () => {
    for (const [street, half] of [[STRAND, 4], [KONGENS.slice(0, -2), 4]] as const) expect(walk(street.filter(([, z]) => z > 1152 || street === STRAND).map((q) => q.join(',')).join(' '), half, height(...(street === STRAND ? street[0] : street.find(([, z]) => z > 1152)!))!, 0.5)).toBe('free');
    const rail = (x: number, z: number): number => { let best = 99; for (const e of net.edges) for (let i = 0; i < e.p.length; i += 2) best = Math.min(best, Math.hypot(e.p[i] - x, e.p[i + 1] - z)); return best; };
    let best = 99; for (const [, g] of drawn) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) < 960) best = Math.min(best, rail(p.getX(i), p.getZ(i))); } // every corner that is drawn
    expect(best).toBeGreaterThan(20);
  });

  it('stands on the ground', () => { // the lowest point of every house and wall is below what is beside it
    for (const q of footprints(marks)) { const c = Math.cos(q.turn), s = Math.sin(q.turn); let best = Infinity; for (const [u, v] of [[0, 0], [q.width, 0], [q.width, q.depth], [0, q.depth]]) { const x = q.x + c * u - s * v, z = q.z - s * u - c * v, h = height(x, z); if (h !== undefined) best = Math.min(best, h); } if (best < 90) { let low = 99; for (const [, g] of drawn) { const p = g.attributes.position; if (g.boundingBox === null) g.computeBoundingBox(); const b = g.boundingBox!; if (b.min.x > q.x + 99 || b.max.x < q.x - 99) continue; for (let i = 0; i < p.count; i += 4) if (Math.hypot(p.getX(i) - q.x, p.getZ(i) - q.z) < 1.5) low = Math.min(low, p.getY(i)); } expect(low, `${q.x},${q.z}`).toBeLessThan(best + 0.05); } }
  });

  it('leaves no gap between its own ground and that of the map', () => {
    const bad: string[] = [];
    for (const o of ZONES) o.p.forEach((a, i) => {
      const b = o.p[(i + 1) % o.p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let t = 0.5; t < l; t += 2) for (const s of [-0.3, 0.3]) {
        const x = a[0] + ((b[0] - a[0]) * t) / l - ((b[1] - a[1]) / l) * s, z = a[1] + ((b[1] - a[1]) * t) / l + ((b[0] - a[0]) / l) * s, q = [a[0] + ((b[0] - a[0]) * t) / l, a[1] + ((b[1] - a[1]) * t) / l] as const;
        if (height(x, z) !== undefined || z > 1379) continue; // south of there it is the quay
        const drop = o.at(...q) - (x < 800 && z < 1500 ? land(carved, x, z) : 99); if (drop > 0.6 && x > 395) bad.push(`${o.name} ${x.toFixed(0)},${z.toFixed(0)} ${drop.toFixed(1)}`);
      }
    });
    expect(bad).toEqual([]);
  });

  it('is not too heavy', () => {
    const count = drawn.reduce((n, [, g]) => n + (g.index?.count ?? g.attributes.position.count) / 3, 0);
    expect(count).toBeLessThan(250000);
    expect(new Set(drawn.map(([s, , n]) => `${s} ${n}`)).size).toBeLessThanOrEqual(62);
  });
});
