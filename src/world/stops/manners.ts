/** How people in the street and in the trams take what the player does: they turn their heads, and hop when they get wet. All crowds share it, in the shader. */
import * as THREE from 'three';

const HOPS = 3, HOP = 0.45, HIGH = 0.17, STARE = 3.2, SMILE = 2.6;
/** Where there is something to look at, with how much they do (w), whether it is a kind thing, and who hops, with how high they are (w). */
export const uniforms = { uStare: { value: new THREE.Vector4() }, uKind: { value: 0 }, uHop: { value: Array.from({ length: HOPS }, () => new THREE.Vector4()) } };

/** Goes into every crowd's shader. `look` turns the head, `hop` lifts all of somebody. */
export const MANNERS = `
uniform vec4 uStare, uHop[${HOPS}]; uniform float uKind;
#ifdef USE_INSTANCING
vec3 look(vec3 p, float seed, float time) {
  if (uStare.w < .01) return p;
#ifndef ABOARD
  if (uKind > .5 && part.y > 4.5 && part.y < 5.5 && part.z > 2.5 && part.z < 4.5 && fract(seed * 11.7) < .55) { // many wave back, with the arm that is free
    float far = distance(uStare.xyz, (modelMatrix * instanceMatrix)[3].xyz), up = uStare.w * (1. - smoothstep(17., 20., far)) * (2.55 + .22 * sin(time * 9. + seed * 40.)), l = 1.4 - p.y, o = p.x - .2;
    return far > 20. ? p : vec3(.2 + o * cos(up) + l * sin(up), 1.4 - l * cos(up) + o * sin(up), p.z);
  }
#endif
  if (p.y < 1.36 || (part.y > 6.5 && part.y < 8.5) || part.y > 9.5) return p;
  mat4 own = modelMatrix * instanceMatrix; vec3 to = uStare.xyz - own[3].xyz; float far = length(to);
  float end = mix(14., 20., uKind);
  if (far > end) return p;
  vec3 v = transpose(mat3(own)) * to;
  float a = atan(-v.x, -v.z), much = uStare.w * (1. - smoothstep(end - 4., end, far)) * (1. - smoothstep(2.1, 2.8, abs(a))) * smoothstep(1.36, 1.56, p.y);
  a = (clamp(a, -1.2, 1.2) + sin(time * 10. + seed * 40.) * .3 * step(.4, fract(seed * 7.3)) * (1. - uKind)) * much; // most of them shake it, too, at something rude
  return vec3(p.x * cos(a) + p.z * sin(a), p.y, p.z * cos(a) - p.x * sin(a));
}
vec3 hop(vec3 p) {
  vec3 at = (modelMatrix * instanceMatrix)[3].xyz;
  for (int i = 0; i < ${HOPS}; i++) if (uHop[i].w > 0. && distance(at, uHop[i].xyz) < .42) p.y += uHop[i].w;
  return p;
}
#else
vec3 look(vec3 p, float seed, float time) { return p; }
vec3 hop(vec3 p) { return p; }
#endif`;

/** Every crowd there is, to find who stands where. */
export const crowds = new Set<THREE.InstancedMesh>();
const hops = Array.from({ length: HOPS }, () => ({ age: Infinity }));
let stared = Infinity;

/** Somebody does something rude here. */
export function rude(x: number, y: number, z: number): void { uniforms.uStare.value.set(x, y, z, uniforms.uStare.value.w); uniforms.uKind.value = 0; stared = 0; }
/** Somebody waves from here. */
export function kind(x: number, y: number, z: number): void { uniforms.uStare.value.set(x, y, z, uniforms.uStare.value.w); uniforms.uKind.value = 1; stared = STARE - SMILE; }
/** The person at this place gets wet, and jumps. Not again while still in the air. */
export function wet(x: number, y: number, z: number): void {
  if (hops.some((h, i) => h.age < HOP * 2 && Math.hypot(uniforms.uHop.value[i].x - x, uniforms.uHop.value[i].z - z) < 0.8)) return;
  const i = hops.findIndex((h) => h.age > HOP);
  if (i >= 0) { hops[i].age = 0; uniforms.uHop.value[i].set(x, y, z, 0); }
}
/** Every frame. Whoever hops may go on walking, and is followed. */
export function step(dt: number): void {
  stared += dt;
  const { value: stare } = uniforms.uStare, to = stared < STARE ? 1 : 0;
  stare.w += Math.max(-dt * 2.5, Math.min(dt * 4, to - stare.w));
  hops.forEach((h, i) => {
    const v = uniforms.uHop.value[i];
    h.age += dt; v.w = h.age < HOP ? Math.sin((h.age / HOP) * Math.PI) * HIGH : 0;
    if (v.w > 0) { const p = close(v.x, v.y, v.z, 0.4); if (p) { v.x = p.x; v.y = p.y; v.z = p.z; } }
  });
}

const FOUND = { x: 0, y: 0, z: 0, away: 0 };
/** Whoever is nearest to a place, within `room` metres of it: where they stand. */
export function close(x: number, y: number, z: number, room: number): typeof FOUND | undefined {
  let best = room;
  for (const m of crowds) {
    if (!seen(m)) continue;
    const a = m.instanceMatrix.array, e = m.matrixWorld.elements, ox = e[12], oy = e[13], oz = e[14];
    for (let i = 0; i < m.count * 16; i += 16) {
      const dx = a[i + 12] + ox - x, dz = a[i + 14] + oz - z;
      if (dx > best || dx < -best || dz > best || dz < -best || Math.abs(a[i + 13] + oy - y) > 2.2) continue;
      const d = Math.hypot(dx, dz);
      if (d < best) { best = d; FOUND.x = x + dx; FOUND.y = a[i + 13] + oy; FOUND.z = z + dz; FOUND.away = d; }
    }
  }
  return best < room ? FOUND : undefined;
}
function seen(m: THREE.Object3D | null): boolean { for (; m; m = m.parent) if (!m.visible) return false; return true; }
/** Those within reach, to be asked many times: x, y and z of each. */
export function about(x: number, z: number, far: number, out: number[]): number[] {
  out.length = 0;
  for (const m of crowds) {
    if (!m.count || !seen(m)) continue;
    const a = m.instanceMatrix.array, e = m.matrixWorld.elements;
    for (let i = 0; i < m.count * 16; i += 16) { const px = a[i + 12] + e[12], pz = a[i + 14] + e[14]; if (Math.abs(px - x) < far && Math.abs(pz - z) < far) out.push(px, a[i + 13] + e[13], pz); }
  }
  return out;
}
