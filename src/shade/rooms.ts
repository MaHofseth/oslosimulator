import type * as THREE from 'three';

/** How blue a colour of the picture is: panes are bluish in every picture of windows, and frames, doors and goods are not. */
const BLUISH = 'smoothstep(.14, .34, (diffuseColor.b - diffuseColor.r) / (diffuseColor.b + .02))';

/**
 * Lamps behind the panes of a material as it gets dark. Light gathers in rooms of some 5 m, so that windows beside each other
 * go together and others stay dark. `pane` is shader code for how much of a spot is glass, `many` how much of a house is lit, and
 * `shown` for what is behind a shop window, if there are any: all of them are lit, and show their things in their own colours.
 */
export function rooms<M extends THREE.MeshStandardMaterial>(m: M, { pane = BLUISH, many = 0.55, strength = 0.42, shown = '' } = {}): M {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, renderer) => {
    before.call(m, s, renderer);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoom;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRoom = (modelMatrix * vec4(transformed, 1.)).xyz * vec3(.21, .3, .21);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRoom;
      float roomAt(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float roomLight(vec3 p) {
        vec3 i = floor(p), f = smoothstep(.25, .75, fract(p)); vec2 o = vec2(0., 1.);
        return mix(mix(mix(roomAt(i), roomAt(i + o.yxx), f.x), mix(roomAt(i + o.xxy), roomAt(i + o.yxy), f.x), f.z),
          mix(mix(roomAt(i + o.xyx), roomAt(i + o.yyx), f.x), mix(roomAt(i + o.xyy), roomAt(i + o.yyy), f.x), f.z), f.y);
      }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      #ifdef airNight
      if (airNight > .01) {
        float lamp = roomLight(vRoom), limit = 1. - ${many.toFixed(2)} * smoothstep(.1, .9, airNight);
        totalEmissiveRadiance += mix(vec3(1., .5, .18), vec3(1., .74, .42), lamp) * (${pane}) * smoothstep(limit - .06, limit + .1, lamp) * ${strength.toFixed(2)};${shown && `
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .84, .6) * (${shown}) * (smoothstep(.1, .5, airNight) * (.5 + .35 * lamp));`}
      }
      #endif`);
  };
  m.customProgramCacheKey = () => `${key}|rooms|${pane}|${many}|${strength}|${shown}`;
  return m;
}
