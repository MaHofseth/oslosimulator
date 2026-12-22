/** The river's water: dark and glossy, with small waves that run downstream, and white where it falls. One material for all of it. */
import * as THREE from 'three';
import type { Weather } from '../../../sim/tram';
import { waves } from '../../materials';

const TINT: Record<Weather, string> = { clear: '#ffffff', rain: '#c9ced0', snow: '#d5dadd' };

export function riverMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.14, metalness: 0.05 });
  m.onBeforeCompile = (s) => {
    s.uniforms.clock = waves;
    // uv: metres along the course and across it. The fourth colour is how white the water runs.
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float clock;\nvarying vec2 vFlow;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        #ifdef USE_COLOR_ALPHA
          float foam = vColor.a; diffuseColor.a = 1.;
        #else
          float foam = 0.;
        #endif
        // Streaks in the white water, rushing down.
        float streak = sin(vFlow.x * 2.3 - clock * 9. + sin(vFlow.y * 1.7) * 2.) * sin(vFlow.y * 3.1 + vFlow.x * .4);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (.82 + .3 * streak), foam);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .7, foam);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        // Two trains of small waves drift down the river, a third across them.
        vec2 f = vFlow - vec2(clock * .55, 0.);
        vec2 lean = vec2(cos(f.x * 1.9 + sin(f.y * 1.3)) * .5 + cos(f.x * 4.7 - f.y * 2.1 + clock * .8) * .25, sin(f.y * 3.3 + f.x * 1.1) * .35 + sin(f.x * 6.1 + f.y * 3.7 - clock * 1.3) * .15) * (.08 + .25 * foam);
        normal = normalize(normal - lean.x * viewMatrix[0].xyz - lean.y * viewMatrix[2].xyz);`);
  };
  return m;
}
export function tintRiver(m: THREE.MeshStandardMaterial, w: Weather): void { m.color.set(TINT[w]); m.roughness = w === 'rain' ? 0.3 : 0.14; }
