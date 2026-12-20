import type * as THREE from 'three';

/**
 * Landmarks that are lit from below after dark: where, how far round that their walls reach, the height of the ground, and how far up
 * the light is down to a third.
 */
export const FLOODS = {
  radhuset: [318, 718, 62, 5.8, 34], nationaltheatret: [349, 460, 50, 7.3, 11], stortinget: [677, 612, 58, 12, 13], slottet: [-42, 145, 76, 34.8, 15], university: [415, 340, 85, 10, 9],
  opera: [1380, 1227, 130, 2, 22], akershus: [466, 1300, 62, 14, 17],
} as const satisfies Record<string, readonly [x: number, z: number, round: number, ground: number, up: number]>;

/** Walls of a material near these places are lit from lamps at their feet at night. Elsewhere, and by day, nothing changes. */
export function flood<M extends THREE.MeshStandardMaterial>(m: M, ...names: (keyof typeof FLOODS)[]): M {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey(), f = (v: number): string => v.toFixed(1);
  m.onBeforeCompile = (s, renderer) => {
    before.call(m, s, renderer);
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    #ifdef airNight
    if (airNight > .3) {
      vec3 floodAt = vAir + cameraPosition, floodOn = inverseTransformDirection(normal, viewMatrix); float flooded = 0.;
      ${names.map((n) => { const [x, z, r, y, up] = FLOODS[n]; return `flooded += step(distance(floodAt.xz, vec2(${f(x)}, ${f(z)})), ${f(r)}) * exp(-max(floodAt.y - ${f(y)}, 0.) / ${f(up)});`; }).join('\n      ')}
      // Brighter over each lamp, some seven metres apart, less so further up. Roofs and floors get none.
      float beside = dot(floodAt.xz, normalize(vec2(-floodOn.z, floodOn.x) + 1e-4));
      flooded *= (.75 + .25 * cos(beside * .9)) * smoothstep(.95, .5, abs(floodOn.y)) * smoothstep(.36, .5, airNight);
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .76, .48) * (flooded * .5);
    }
    #endif`);
  };
  m.customProgramCacheKey = () => `${key}|flood|${names}`;
  return m;
}
