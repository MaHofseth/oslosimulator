import type * as THREE from 'three';

/** How much snow lies on what these models are made of, 0 or 1. */
const lying = { value: 0 };
export const letSnow = (on: boolean): void => { lying.value = on ? 1 : 0; };
/** Snow on whatever faces the sky, for models that only ever turn round an upright axis. */
export function snowy<M extends THREE.MeshStandardMaterial>(m: M, much = 0.92): M {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); s.uniforms.lying = lying;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUpward;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvUpward = objectNormal.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUpward;\nuniform float lying;')
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.84, .88, .92), lying * ${much.toFixed(2)} * smoothstep(.3, .62, vUpward));`);
  };
  m.customProgramCacheKey = () => `${key}|snowy${much}`; return m;
}

/** What the fourth byte of the colours says in a mesh of several grains, in steps of 32. */
export const GRAINS = { plain: 0, stone: 1, leaves: 2, slabs: 3, bronze: 4, glass: 5, roses: 6 } as const;
/** How brightly the panes of glass in such a mesh shine. */
export const panes = { value: 0 };
/** The lines of the shader that draw each grain. */
const pattern = (kind: string): string => (kind === 'slabs' ? `if (n.y > .9) {
          vec2 q = vec2(dot(vSpot.xz, vec2(.5561, -.8311)), dot(vSpot.xz, vec2(-.8311, -.5561))) / vec2(.9, 1.35); float rowOf = floor(q.y); vec2 cell = vec2(q.x + chance(vec2(rowOf, 7.)), q.y), f = fract(cell), w = fwidth(cell);
          float seen = 1. - smoothstep(.15, .5, max(w.x, w.y)), joint = min(smoothstep(0., .02 + w.x, f.x) * smoothstep(0., .02 + w.x, 1. - f.x), smoothstep(0., .015 + w.y, f.y));
          diffuseColor.rgb *= mix(1., (.88 + .2 * chance(floor(cell))) * mix(.74, 1., joint), seen);
        }` : kind === 'roses' ? `vec2 q = (n.y > .6 ? vSpot.xz : at) * 5.; float w = max(fwidth(q.x), fwidth(q.y)), seen = 1. - smoothstep(.7, 2.2, w);
        vec2 i = floor(q), off = fract(q) - .5 - (vec2(chance(i + 3.), chance(i + 9.)) - .5) * .5; float open = step(.45, chance(i)) * (1. - smoothstep(.2, .36, length(off)));
        vec3 green = vec3(.075, .15, .045), petal = diffuseColor.rgb;
        diffuseColor.rgb = mix(mix(green, petal, .12), mix(green * (.45 + 1.1 * chance(floor(q * 2.3))), petal * (.65 + .6 * chance(i + 5.)), open), seen);` : kind === 'stone' || kind === 'tiles' ? `bool slate = n.y > .25; if (slate) at.y = dot(vSpot, normalize(cross(vec3(along.x, 0., along.y), n)));
        vec2 size = slate ? vec2(.34, .26) : vec2(.82, .38); float rowOf = floor(at.y / size.y), shift = chance(vec2(rowOf, 3.)); vec2 cell = vec2(at.x / size.x + shift, at.y / size.y), f = fract(cell), w = fwidth(cell);
        float seen = 1. - smoothstep(.12, .45, max(w.x, w.y)); if (n.y > .97 || n.y < ${kind === 'tiles' ? '.25' : '-.5'}) seen = 0.;
        float joint = min(smoothstep(0., .04 + w.x, f.x), smoothstep(0., .08 + w.y, f.y));
        diffuseColor.rgb *= mix(1., (.84 + .3 * chance(floor(cell))) * mix(.72, 1., joint), seen);` : `vec2 cell = at * 7.; if (abs(n.y) > .7) cell = vSpot.xz * 7.; float w = max(fwidth(cell.x), fwidth(cell.y)), seen = 1. - smoothstep(.35, 1.1, w);
        vec2 i = floor(cell), f = fract(cell); f = f * f * (3. - 2. * f); float leaf = mix(mix(chance(i), chance(i + vec2(1., 0.)), f.x), mix(chance(i + vec2(0., 1.)), chance(i + 1.), f.x), f.y);
        diffuseColor.rgb *= mix(1., .45 + 1.2 * leaf, seen);`);
/**
 * A grain worked out from where a spot is, for models with colours at their corners only: `stone` lays walls in courses of rough blocks and roofs in
 * slates, `tiles` leaves the walls plain, `leaves` breaks up a hedge or ivy into light and dark, `slabs` paves what is level along the axis of Frognerparken, and `roses` sets blooms of
 * the colour at the corners among dark leaves. All fade out some way off, where they would only flicker. `mixed` is for one mesh of several of these:
 * the fourth byte of the colour at a corner says which, by GRAINS. It must be inside snowy(), as it asks for the snow.
 */
export function grained<M extends THREE.MeshStandardMaterial>(m: M, kind: 'stone' | 'tiles' | 'leaves' | 'slabs' | 'roses' | 'mixed'): M {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot, vFace;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvFace = objectNormal;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSpot, vFace;
      float chance(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 n = normalize(vFace); vec2 along = normalize(vec2(-n.z, n.x) + 1e-4), at = vec2(dot(vSpot.xz, along), vSpot.y);
        ${kind === 'mixed' ? `int grain = int(vColor.a * 255. / 32. + .5); if (grain == 1) { ${pattern('stone')} } else if (grain == 2) { ${pattern('leaves')} } else if (grain == 3) { ${pattern('slabs')} } else if (grain == 6) { if (lying < .5) { ${pattern('roses')} } else if (n.y < .5) diffuseColor.rgb = vec3(.09, .1, .06); }` : pattern(kind)}
      }`);
    if (kind === 'mixed') {
      s.uniforms.panes = panes; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float panes;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nint made = int(vColor.a * 255. / 32. + .5); if (made == 4) { roughnessFactor = .55; metalnessFactor = .15; } else if (made == 5) roughnessFactor = .4;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (made == 5) totalEmissiveRadiance += vec3(1., .694, .352) * panes;');
    }
  };
  m.customProgramCacheKey = () => `${key}|grained${kind}`; return m;
}
