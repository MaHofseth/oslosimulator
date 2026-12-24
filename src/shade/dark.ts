import * as THREE from 'three';
import { cabbed, type Glass } from './cab';

/** 0 by day, 0.5 in the evening, 1 at night: for lamps and windows. A uniform as it is, and `airNight` in every shader with fog. Set it through Sky.setTime. */
export const dark = { value: 0 };
const followers: ((dark: number) => void)[] = [];
/** For what has to be changed as it gets dark and is in no shader of its own: called at once and whenever the time of day changes. */
export function atDusk(f: (dark: number) => void): void { followers.push(f); f(dark.value); }
export function darken(to: number): void { dark.value = to; for (const f of followers) f(to); }
/** A material with a sky of its own to mirror: after dark little of that sky is left. */
export function duskOn<M extends { envMapIntensity: number }>(m: M, left = 0.2): M { const day = m.envMapIntensity; atDusk((by) => { m.envMapIntensity = day * (1 - (1 - left) * by); }); return m; }

/**
 * For what stands under a roof: only `share` of the sun gets to it, through the windows. The sky still lights it, so it goes
 * dark with the day; with `sky` only that share of the sky, as in a cab whose roof keeps most of it off the walls. With `panes`
 * the shares are what a place in there gets on the whole: more of the sky near the panes, and of the sun where it comes through one (cab.ts).
 */
export function indoors<M extends THREE.Material>(m: M, share: number, sky = 1, panes?: readonly Glass[]): M {
  const SUN = 'getDirectionalLightInfo( directionalLight, directLight );', SKY = 'irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal )'; // more may follow it (chunks.ts)
  let chunk = THREE.ShaderChunk.lights_fragment_begin.split(SUN).join(`${SUN}\n  directLight.color *= ${share.toFixed(3)};`);
  if (sky !== 1) chunk = chunk.split(SKY).join(`irradiance += ${sky.toFixed(3)} * getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal )`);
  if (panes) cabbed(m, chunk, SUN, share, sky, panes);
  else m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', chunk); };
  m.customProgramCacheKey = () => (sky === 1 ? `indoors${share}` : `indoors${share}/${sky}`);
  return m;
}

/** For the insides of underpasses, cuttings under a lid and halls, painted in the light their own lamps give (cuts/model.ts): the same by day and night, but with the grain of what they are made of, and floors lighter than ceilings. */
export const insides = (strong = 4.6): THREE.MeshStandardMaterial => underground(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), strong);

/** For what lies underground: neither sun nor sky, by day or by night, but its own lamps, `strong` as light. Where they are is in the vertices (lamplit.ts). `share` is shader code for how much of it is out of the sky's reach. */
export function underground<M extends THREE.Material>(m: M, strong: number, share = '1.'): M { m.defines = { ...m.defines, AIR_UNDER: share, AIR_LAMPS: strong.toFixed(2) }; return m; }
