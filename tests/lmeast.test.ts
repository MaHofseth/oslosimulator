import { existsSync, readFileSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import type { Church } from '../src/world/areas/churches/kit';
import { onMap, turnOf, type Site } from '../src/world/areas/churches/plan';
import { bjolsen } from '../src/world/areas/lmeast/bjolsen';
import { boler } from '../src/world/areas/lmeast/boler';
import { clarion } from '../src/world/areas/lmeast/clarion';
import { grefsen } from '../src/world/areas/lmeast/grefsen';
import { havnelageret } from '../src/world/areas/lmeast/havnelageret';
import { LmEast } from '../src/world/areas/lmeast';
import { hotel } from '../src/world/areas/lmeast/hotel';
import { hoyesterett } from '../src/world/areas/lmeast/hoyesterett';
import { iladalen } from '../src/world/areas/lmeast/iladalen';
import { jakob } from '../src/world/areas/lmeast/jakob';
import { lambertseter } from '../src/world/areas/lmeast/lambertseter';
import { manglerud } from '../src/world/areas/lmeast/manglerud';
import { BJOLSEN, BOLERK, CLARION, GREFSEN, HAVNELAGERET, HOTEL, HOYESTERETT, ILADALEN, JAKOB, LAMBERTSETER, MANGLERUD, SILO, SINSEN, SITES, OKERN, SOFIENBERG, TOLLBODEN, TORSHOV, TREFOLDIGHET, VG } from '../src/world/areas/lmeast/plan';
import { silo } from '../src/world/areas/lmeast/silo';
import { sinsen } from '../src/world/areas/lmeast/sinsen';
import { okern } from '../src/world/areas/lmeast/okern';
import { sofienberg } from '../src/world/areas/lmeast/sofienberg';
import { tollboden } from '../src/world/areas/lmeast/tollboden';
import { torshov } from '../src/world/areas/lmeast/torshov';
import { trefoldighet } from '../src/world/areas/lmeast/trefoldighet';
import { vg } from '../src/world/areas/lmeast/vg';
import { owned } from '../src/world/areas/own';
import { LAYERS, merged } from '../src/world/areas/stortorvet/kit';
import { inside } from '../src/world/index2d';
import { plainOf } from '../src/world/plain';

const box = (m: Church): THREE.Box3 => LAYERS.reduce((b, skin) => { const g = merged([{ model: m, x: 0, z: 0, turn: 0 }], skin); if (g) { g.computeBoundingBox(); b.union(g.boundingBox!); } return b; }, new THREE.Box3());
/** `tall`: over the ground, with the points and vanes that the laser missed. `laser`: a spot and how high the laser saw the building there. */
const ALL: { site: Site; make: () => Church; tall: number; laser: [u: number, v: number, h: number][] }[] = [
  { site: TOLLBODEN, make: tollboden, tall: 24.1, laser: [[-14, 4, 19.5], [6, -5, 24], [22, -12, 20.5]] },
  { site: HAVNELAGERET, make: havnelageret, tall: 42.8, laser: [[0, 20.4, 34.2], [66.8, 12.7, 41], [-66.5, 28.2, 40.6], [16.5, 6, 34], [0, 0, 7], [-7, 12.5, 29.7]] },
  { site: TREFOLDIGHET, make: trefoldighet, tall: 53.2, laser: [[-1.8, 4, 40.5], [-1.8, 8, 37], [-2.2, 18, 25.5], [-24, -0.3, 25.5], [16, 0, 25.3], [15, 10.5, 8]] },
  { site: JAKOB, make: jakob, tall: 56.2, laser: [[5, 0.4, 20], [5, -7, 15.5], [25, 0.4, 17.8], [25, -8, 6.3]] },
  { site: SILO, make: silo, tall: 54, laser: [[2, 10, 43.5], [-5.6, 25, 51.4], [7.4, 1.8, 43.5]] },
  { site: HOYESTERETT, make: hoyesterett, tall: 33.3, laser: [[-25, 3, 20.3], [25, 3, 20.3], [-46, 3, 21.8], [48, 3, 21], [0, 6, 23.3], [1, -3, 26.3]] },
  { site: MANGLERUD, make: manglerud, tall: 27, laser: [[14, 0, 20], [10, -10, 14], [20, -10, 10.5], [-8, 2, 6.2], [-17, 4, 3], [-13.5, -19.5, 27]] },
  { site: SINSEN, make: sinsen, tall: 48.9, laser: [[8, 0, 48], [-8, -2.4, 44], [-6, 8, 41], [-6, -12, 41], [25, -1.6, 30.2], [25, 5, 23.6], [53, -1, 35.8], [35, 9, 24.3]] },
  { site: SOFIENBERG, make: sofienberg, tall: 47.7, laser: [[0, 2.8, 17], [0, -3, 12.4], [0, 7, 13.6], [0, -5, 10.8], [-20, -3, 10], [16, 2.8, 13], [16, 9, 5.8], [15, -5, 6]] },
  { site: HOTEL, make: hotel, tall: 37, laser: [[-30, 16, 33], [-30, -14, 33], [6, 16, 30], [12, 16, 31.4], [12, -14, 31.4], [-33, 2, 37], [-50, 2, 9], [-52, 40, 15], [-40, 44, 18]] },
  { site: LAMBERTSETER, make: lambertseter, tall: 13.9, laser: [[-2, 0, 12.6], [6.5, 0, 10.7], [-9.3, 0, 10.8], [-12, 0, 8.9], [-15, 14, 7], [1, 13, 5.3], [11, -4, 5.3], [14, 7, 6.2], [26, -5, 11.8], [30, -4, 11.6]] },
  { site: BJOLSEN, make: bjolsen, tall: 39.2, laser: [[0, 4, 36], [8.5, 4, 32], [-8.5, -6, 32], [1, -17, 39], [1, 20, 32.8], [18, 4, 36], [19, -18.5, 37.8], [27, 0, 38], [31, 0, 28], [37, -14, 27.5], [0, -28, 9]] },
  { site: TORSHOV, make: torshov, tall: 20.9, laser: [[-15, 0, 16.7], [-20, -8, 9], [-18, 4, 12.4], [-10, -4, 9.3], [-12, 12, 12.9], [4, 4, 7], [2, 10, 9.5], [12, 10, 8], [2, 14, 7], [-6, 6, 8]] },
  { site: GREFSEN, make: grefsen, tall: 33, laser: [[0, 1, 15], [0, 7, 11.3], [0, -7, 11.5], [15, 1, 15], [15, 4.6, 13], [15, 8, 6.5], [15, -8, 6.4], [-19, 0.5, 27.8], [-22, 3, 25]] },
  { site: ILADALEN, make: iladalen, tall: 27.2, laser: [[-4, -4.6, 12], [0, 1, 10], [0, -9.5, 10.2], [-13, -4.6, 11], [12, -4.6, 11], [-14, -9.5, 22], [-10.8, 8, 9.2], [11, 8, 9.2], [0, 8, 5.7], [-13.6, 8, 7.7]] },
  { site: BOLERK, make: boler, tall: 25.6, laser: [[0, -11, 7], [-40, -11, 7], [40, -11, 7], [-44, 0, 13], [-30, 0, 10.6], [-16, 0, 8], [-10, 10, 23], [-30, 12, 4.4], [12, 0, 10], [22, 0, 8.4], [35, 0, 8]] },
  { site: OKERN, make: okern, tall: 65.6, laser: [[-12, 0, 55], [0, 34, 55], [0, 16, 59.5], [-80, -20, 7.4], [-30, -20, 8], [0, -40, 7.2], [16, 20, 8.6], [32, 40, 7], [32, -10, 3]] },
  { site: CLARION, make: clarion, tall: 30.6, laser: [[-10, 5, 29], [12, 5, 29], [0, 13.5, 26], [31, 5, 26], [-20, -5, 8.7], [22, -5, 29], [-37, 5, 26]] },
  { site: VG, make: vg, tall: 42.6, laser: [[-25, 0, 30], [-23, 40, 27], [-23, -20, 27], [-16, 10, 34.5], [-5, 5, 37.5], [6, 10, 40], [-15, -28, 28.5], [5, -28, 27.5], [13, -10, 35], [6, 40, 32]] },
];

it('has a model for each place', () => { expect(ALL.map((a) => a.site)).toEqual(SITES); expect(new LmEast().group.children.map((c) => c.name)).toEqual(SITES.map((s) => s.id)); });

describe.each(ALL)('$site.id', ({ site, make, tall, laser }) => {
  const m = make(), b = box(m);
  it('is as high as it should be, and goes down into the ground', () => { expect(Math.abs(b.max.y - site.ground - tall)).toBeLessThan(0.6); expect(b.min.y).toBeLessThan(site.ground - 2); });
  it('has its roofs where the laser saw them', () => {
    const meshes = LAYERS.flatMap((skin) => { const g = skin === 'decal' || skin === 'glass' ? undefined : merged([{ model: m, x: 0, z: 0, turn: 0 }], skin); return g ? [new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))] : []; });
    for (const [u, v, h] of laser) { const hit = new THREE.Raycaster(new THREE.Vector3(u, site.ground + 90, -v), new THREE.Vector3(0, -1, 0)).intersectObjects(meshes)[0]; expect(hit, `${u}, ${v}`).toBeDefined(); expect(Math.abs(hit.point.y - site.ground - h), `${u}, ${v}: ${(hit.point.y - site.ground).toFixed(1)}`).toBeLessThan(1.3); }
  });
  it('has sound corners, and not too many', () => {
    let n = 0;
    for (const skin of LAYERS) { const g = merged([{ model: m, x: 0, z: 0, turn: 0 }], skin); if (!g) continue; n += g.index!.count / 3; for (const key of ['position', 'normal', 'uv']) expect([...g.attributes[key].array].every(Number.isFinite), `${skin} ${key}`).toBe(true); }
    expect(n).toBeGreaterThan(1500); expect(n).toBeLessThan(22_000);
  });
  it('stops whoever walks into it', () => { expect(m.collider().attributes.position.count).toBeGreaterThan(30); });
  it('lies on the map the way its frame says', () => { const v = new THREE.Vector3(10, 0, -4).applyMatrix4(new THREE.Matrix4().makeRotationY(turnOf(site)).setPosition(site.x, 0, site.z)), [x, z] = onMap(site, 10, 4); expect(Math.hypot(v.x - x, v.z - z)).toBeLessThan(0.01); expect(Math.hypot(site.ux, site.uz)).toBeCloseTo(1, 3); });
  it.skipIf(!existsSync('public/map/network.json'))('takes the place of one plain house, and covers it', () => {
    const size = (JSON.parse(readFileSync('public/map/network.json', 'utf8')) as NetworkData).chunkSize, ci = Math.floor(site.x / size), cj = Math.floor(site.z / size);
    const houses = readdirSync('public/map/chunks').flatMap((f) => { const [i, j] = f.replace('.json', '').split('_').map(Number); if (Math.abs(i - ci) > 1 || Math.abs(j - cj) > 1) return []; const c = JSON.parse(readFileSync(`public/map/chunks/${f}`, 'utf8')) as ChunkData; return [...c.buildings, ...plainOf(c, i * size, j * size).buildings]; });
    const at = houses.filter((h) => inside(...site.in, h.p)); expect(at).toHaveLength(1); expect(owned(at[0].p)).toBe(true);
    // Every corner of the outline is within the model's walls, half a metre more or less.
    const p = at[0].p; for (let i = 0; i < p.length; i += 2) { const dx = p[i] - site.x, dz = p[i + 1] - site.z, u = dx * site.ux + dz * site.uz, v = dx * site.uz - dz * site.ux; expect(u).toBeGreaterThan(b.min.x - 0.5); expect(u).toBeLessThan(b.max.x + 0.5); expect(-v).toBeGreaterThan(b.min.z - 0.5); expect(-v).toBeLessThan(b.max.z + 0.5); }
  });
});
