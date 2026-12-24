/**
 * Light in a driver's cab. Its materials are lit by the scene like everything else, but the sky comes in through the panes only, more
 * of it the nearer and the more squarely one faces them, and the sun only where a line to it goes through one, and clear of the houses
 * outside. Worked out in the cab's own frame, so nothing crawls over the desk as the vehicle moves.
 */
import * as THREE from 'three';
import { sunlight, TOWN } from './cabin';
import { FIELDS } from './chunks';

/** A flat pane in the cab's frame: its middle, and from there half its width and half its height. */
export interface Glass { at: THREE.Vector3; across: THREE.Vector3; up: THREE.Vector3 }
/** The panes that a curved window comes to: one, or two where it is wide. `on` gives places on it, along and up. */
export function glassOf(on: (s: number, y: number) => THREE.Vector3, [a, b]: readonly [number, number], [low, high]: readonly [number, number]): Glass[] {
  const n = b - a > 1.2 ? 2 : 1;
  return Array.from({ length: n }, (_, i) => {
    const s0 = a + ((b - a) * i) / n, s1 = a + ((b - a) * (i + 1)) / n, mid = (low + high) / 2, l = on(s0, mid), r = on(s1, mid), s = (s0 + s1) / 2, d = on(s, low), u = on(s, high);
    return { at: l.clone().add(r).add(d).add(u).multiplyScalar(0.25), across: r.sub(l).multiplyScalar(0.5), up: u.sub(d).multiplyScalar(0.5) };
  });
}
const f = (v: number) => v.toFixed(4);
const PANES = 'varying vec3 vCab, vCabN, vCabSun; varying float vCabSky; uniform vec3 cabAt[CAB_PANES]; uniform vec3 cabAcross[CAB_PANES]; uniform vec3 cabUp[CAB_PANES];';
/** At the corners: it changes slowly. */
const SKY = (sky: number) => /* glsl */`
  // How much of the sky gets here, against what an open place gets: the size of each pane as seen from here, and which way this faces.
  float cabSky(vec3 at, vec3 n) { float sum = 0.;
    for (int i = 0; i < CAB_PANES; i++) {
      vec3 to = cabAt[i] - at, out_ = cross(cabAcross[i], cabUp[i]); float d2 = dot(to, to), size = 4. * length(out_), l = sqrt(d2);
      sum += size * abs(dot(out_, to)) / (length(out_) * l) * max(dot(n, to) / l * .8 + .2, 0.) / (3.1416 * d2 + size);
    }
    return ${f(sky)} * (.9 + 4.6 * sum);
  }`;
const SUN = (sun: number) => /* glsl */`
  ${PANES}
  #ifdef AIR_LIT
    uniform mat4 modelMatrix;
    ${TOWN}
  #endif
  float cabSun() {
    if (dot(vCabN, vCabSun) <= 0.) return 0.;
    #ifdef AIR_LIT
      if (airRoomSun.w <= 0.) return ${f(sun * 0.35)};
    #endif
    float in_ = 0., go = 0.; bool ahead = false;
    for (int i = 0; i < CAB_PANES; i++) {
      vec3 n = cross(cabAcross[i], cabUp[i]); float t = dot(cabAt[i] - vCab, n) / dot(vCabSun, n); if (t < .0) continue;
      vec3 at = vCab + vCabSun * t - cabAt[i]; vec2 p = abs(vec2(dot(at, cabAcross[i]) / dot(cabAcross[i], cabAcross[i]), dot(at, cabUp[i]) / dot(cabUp[i], cabUp[i])));
      vec2 soft = (.012 + .02 * t) / vec2(length(cabAcross[i]), length(cabUp[i])); vec2 k = 1. - smoothstep(1. - soft, 1. + soft, p);
      if (k.x * k.y > in_) { in_ = k.x * k.y; go = t; ahead = abs(n.z) > abs(n.x); }
    }
    #ifdef AIR_LIT
      if (in_ > .01) in_ *= townSun(go, ahead);
    #endif
    return ${f(sun)} * (.2 + 1.5 * in_);
  }`;

export function cabbed(m: THREE.Material, chunk: string, sun: string, share: number, sky: number, panes: readonly Glass[]): void {
  m.defines = { ...m.defines, CAB_PANES: panes.length };
  const uniforms = { cabAt: { value: panes.map((p) => p.at) }, cabAcross: { value: panes.map((p) => p.across) }, cabUp: { value: panes.map((p) => p.up) }, ...sunlight };
  const lights = chunk.split(`directLight.color *= ${share.toFixed(3)};`).join('directLight.color *= cabSun();').split(`irradiance += ${sky.toFixed(3)} * getHemi`).join('irradiance += getHemi').split('irradiance += getHemi').join('irradiance += vCabSky * getHemi');
  if (!lights.includes('cabSun()') || !lights.includes('vCabSky') || !chunk.includes(sun)) throw new Error('the lights in three.js have changed');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PANES} uniform vec4 air[${FIELDS}];\n${SKY(sky)}`).replace('#include <fog_vertex>', '#include <fog_vertex>\nvCab = position; vCabN = normal; vCabSun = air[3].xyz * mat3(modelMatrix); vCabSky = cabSky(position, normal);');
    s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', `#include <fog_pars_fragment>\n${SUN(share)}`).replace('#include <lights_fragment_begin>', lights);
  };
}
