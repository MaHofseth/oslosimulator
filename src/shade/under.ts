import * as THREE from 'three';

/** How dark it is right under somebody, and from where to where it fades with distance, in metres. */
const DEEP = 0.72, FADE = [45, 95] as const;

/**
 * The soft shade on the ground close round what stands on it, where little of the sky is seen. The sun's shadows say nothing in dull
 * weather or in the shade of a house, and people seemed to float there. One flat patch for each, all in one go, and nothing else in the
 * shader than how far from its middle a dot lies.
 */
const material = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  uniforms: { deep: { value: DEEP } },
  vertexShader: /* glsl */`
  varying vec2 vAt; varying float vOn; varying vec2 vSoft;
  attribute vec2 soft;
  void main() {
    mat4 own = modelMatrix;
    #ifdef USE_INSTANCING
    own = own * instanceMatrix;
    #endif
    vec4 at = own * vec4(position, 1.);
    // Whoever lies on their side, or tumbles through the air, has none.
    vOn = smoothstep(.85, .97, normalize(own[1].xyz).y) * (1. - smoothstep(${FADE[0].toFixed(1)}, ${FADE[1].toFixed(1)}, distance(at.xyz, cameraPosition)));
    vAt = uv * 2. - 1.; vSoft = soft;
    gl_Position = vOn > 0. ? projectionMatrix * viewMatrix * at : vec4(2., 2., 2., 1.);
  }`,
  fragmentShader: /* glsl */`
  uniform float deep; varying vec2 vAt; varying float vOn; varying vec2 vSoft;
  void main() {
    vec2 off = max(abs(vAt) - (1. - vSoft), 0.) / vSoft; float k = max(1. - dot(off, off), 0.);
    gl_FragColor = vec4(vec3(0.), deep * vOn * k * k);
  }`,
});

/** A patch so wide and long, metres, that is darkest under the thing itself and gone `soft` metres outside it. */
function patch(wide: number, long: number, soft: number): THREE.BufferGeometry {
  const w = wide + soft * 2, l = long + soft * 2, g = new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2).translate(0, 0.015, 0);
  // It begins to fade a little inside the edge, or the edge itself would show.
  const at = [Math.min(1, soft * 3 / w), Math.min(1, soft * 3 / l)];
  g.setAttribute('soft', new THREE.Float32BufferAttribute([...at, ...at, ...at, ...at], 2));
  return g;
}
const quiet = <T extends THREE.Mesh>(m: T): T => { m.raycast = () => {}; m.castShadow = m.receiveShadow = false; m.renderOrder = -1; return m; };

/** Under one thing: goes into its group, whose ground is at 0. */
export const under = (wide: number, long: number, soft = 0.5): THREE.Mesh => quiet(new THREE.Mesh(patch(wide, long, soft), material));

/** Under every copy of an instanced mesh, wherever they are and however many: it reads the same places. */
export function underAll(of: THREE.InstancedMesh, wide: number, long: number, soft = 0.4): THREE.InstancedMesh {
  const m = quiet(new THREE.InstancedMesh(patch(wide, long, soft), material, 0));
  m.instanceMatrix = of.instanceMatrix; m.frustumCulled = false;
  Object.defineProperty(m, 'count', { get: () => of.count, set: () => {} });
  if (of.userData.reach !== undefined) m.userData.reach = of.userData.reach;
  of.add(m);
  return m;
}
