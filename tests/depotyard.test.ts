import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/world/depots/kit';
import { grooves } from '../src/world/depots/yard';
import type { Rails } from '../src/world/depots/rails';

describe('depot yards', () => {
  it('keep a dark groove beside every outdoor yard rail, over the paving and under the rail head', () => {
    // One yard track 40 m long along x at 2 m up, sloping 1 in 40; the hall covers its last 10 m.
    const y = (s: number) => 2 + s / 40;
    const rails = {
      depot: { tracks: [0] }, net: { edges: [{ length: 40 }] },
      sample: (_: number, s: number) => ({ x: s, y: y(s), z: 0, dx: 1, dz: 0, s }),
      height: (x: number) => y(x), distance: (_x: number, z: number, _r: number, only?: (e: number, depot: boolean) => boolean) => (only?.(0, false) ? 99 : Math.abs(z)),
    } as unknown as Rails;
    const hall = [new THREE.Vector2(30, -5), new THREE.Vector2(50, -5), new THREE.Vector2(50, 5), new THREE.Vector2(30, 5)];
    const kit = new Kit(new THREE.Vector3());
    grooves(kit, { rails, halls: [hall], buildings: [], surface: 'setts', tint: '#a39c92' });
    const mesh = kit.meshes({ groove: new THREE.MeshBasicMaterial() }).find((m) => m.name === 'groove')!;
    const pos = mesh.geometry.attributes.position, nor = mesh.geometry.attributes.normal;
    const across = new Set<number>();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), h = pos.getY(i) - y(x);
      expect(x).toBeLessThanOrEqual(30.01); // not in the hall
      expect(h).toBeGreaterThan(0.03 + 0.005); expect(h).toBeLessThan(0.055); // above the paving, which lies 3 cm up here; below the rail head
      expect(nor.getY(i)).toBeGreaterThan(0.99); // facing up, so it is seen from above on both rails
      across.add(Math.round(pos.getZ(i) * 1000));
    }
    // A groove inside each rail and a seal outside it, on both rails.
    expect([...across].sort((a, b) => a - b)).toEqual([-768, -753, -682, -632, 632, 682, 753, 768]);
  });
});
