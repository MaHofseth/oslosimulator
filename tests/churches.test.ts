import { existsSync, readFileSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { owned } from '../src/world/areas/own';
import type { Church } from '../src/world/areas/churches/kit';
import { fagerborg } from '../src/world/areas/churches/fagerborg';
import { frogner } from '../src/world/areas/churches/frogner';
import { kampen } from '../src/world/areas/churches/kampen';
import { FAGERBORG, FROGNER, KAMPEN, RIS, SITES, VALERENGA, onMap, turnOf } from '../src/world/areas/churches/plan';
import { ris } from '../src/world/areas/churches/ris';
import { valerenga } from '../src/world/areas/churches/valerenga';
import { LAYERS, merged } from '../src/world/areas/stortorvet/kit';
import { inside } from '../src/world/index2d';
import { plainOf } from '../src/world/plain';

const box = (m: Church): THREE.Box3 => LAYERS.reduce((b, skin) => { const g = merged([{ model: m, x: 0, z: 0, turn: 0 }], skin); if (g) { g.computeBoundingBox(); b.union(g.boundingBox!); } return b; }, new THREE.Box3());
const ALL = [{ site: KAMPEN, make: kampen, tall: 46.2, long: 47.5 }, { site: VALERENGA, make: valerenga, tall: 54, long: 44.6 }, { site: FAGERBORG, make: fagerborg, tall: 48.8, long: 42.7 }, { site: FROGNER, make: frogner, tall: 33.2, long: 43.6 }, { site: RIS, make: ris, tall: 51, long: 50.9 }];

describe.each(ALL)('$site.id', ({ site, make, tall, long }) => {
  const m = make(), b = box(m);
  it('is as high as the laser saw it, with the tip of the spire that it missed', () => { expect(b.max.y - site.ground).toBeCloseTo(tall, 0); expect(b.min.y).toBeLessThan(site.ground - 2); });
  it('is as long as its outline, but for steps and buttresses', () => { expect(b.max.x).toBeGreaterThan(long); expect(b.max.x).toBeLessThan(long + 4); });
  it('has sound corners, and not too many', () => {
    let n = 0;
    for (const skin of LAYERS) { const g = merged([{ model: m, x: 0, z: 0, turn: 0 }], skin); if (!g) continue; n += g.index!.count / 3; for (const key of ['position', 'normal', 'uv']) expect([...g.attributes[key].array].every(Number.isFinite), `${skin} ${key}`).toBe(true); }
    expect(n).toBeGreaterThan(1500); expect(n).toBeLessThan(16_000);
  });
  it('stops whoever walks into it', () => { expect(m.collider().attributes.position.count).toBeGreaterThan(30); });
});

it('lies along the church on the map', () => {
  for (const s of SITES) { const v = new THREE.Vector3(10, 0, -4).applyMatrix4(new THREE.Matrix4().makeRotationY(turnOf(s)).setPosition(s.x, 0, s.z)), [x, z] = onMap(s, 10, 4); expect(Math.hypot(v.x - x, v.z - z)).toBeLessThan(0.01); expect(Math.hypot(s.ux, s.uz)).toBeCloseTo(1, 3); }
});

describe.skipIf(!existsSync('public/map/network.json'))('on the map', () => {
  const size = (JSON.parse(readFileSync('public/map/network.json', 'utf8')) as NetworkData).chunkSize;
  const houses = readdirSync('public/map/chunks').filter((f) => /^([567]_[123]|0_-2|-3_0|-4_-7)\.json$/.test(f)).flatMap((f) => { const c = JSON.parse(readFileSync(`public/map/chunks/${f}`, 'utf8')) as ChunkData, [i, j] = f.replace('.json', '').split('_').map(Number); return [...c.buildings, ...plainOf(c, i * size, j * size).buildings]; });
  it.each(SITES.map((s) => [s.id, s] as const))('%s takes the place of one plain house, and covers it', (_, s) => {
    const at = houses.filter((h) => inside(...s.in, h.p)); expect(at).toHaveLength(1); expect(owned(at[0].p)).toBe(true);
    // Every corner of the outline is within the model's walls, half a metre more or less.
    const b = box(ALL.find((o) => o.site === s)!.make()), p = at[0].p;
    for (let i = 0; i < p.length; i += 2) { const dx = p[i] - s.x, dz = p[i + 1] - s.z, u = dx * s.ux + dz * s.uz, v = dx * s.uz - dz * s.ux; expect(u).toBeGreaterThan(b.min.x - 0.5); expect(u).toBeLessThan(b.max.x + 0.5); expect(-v).toBeGreaterThan(b.min.z - 0.5); expect(-v).toBeLessThan(b.max.z + 0.5); }
  });
});
