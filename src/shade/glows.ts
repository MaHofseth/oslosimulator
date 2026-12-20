import * as THREE from 'three';
import { GLOW, type Rows } from './lamps';
import { fill, type Layout } from './pools';

const LAYOUT: Layout = { wide: GLOW, parts: [['position', 3, 0], ['size', 1, 3], ['color', 3, 4], ['way', 2, 7], ['due', 1, 9]] };
const VERTEX = /* glsl */`
  attribute float size, due; attribute vec3 color; attribute vec2 way;
  uniform float dark, tall, air1, thick;
  varying vec3 vColor; varying float vCore;
  void main() {
    vec4 at = modelViewMatrix * vec4(position, 1.); float off = length(at.xyz);
    at.xyz *= 1. - min(.5, .2 * off) / off; // in front of the lamp's own glass
    gl_Position = projectionMatrix * at;
    float on = due > 0. ? smoothstep(due, due + .02, dark) : smoothstep(.1, .35, dark);
    if (way != vec2(0.)) { vec3 eye = normalize(cameraPosition - position); on *= smoothstep(.02, .75, dot(normalize(way), eye.xz)); }
    // As small as a dot of the picture far away, and then fainter instead.
    float wide = size * 9. * (1. + .5 * thick), px = wide * projectionMatrix[1][1] * tall / max(-at.z, .1), least = max(px, 7.);
    gl_PointSize = min(least, tall * .5); vCore = 1. / (9. * (1. + .5 * thick));
    float haze = exp(-off * off * air1 * air1);
    vColor = color * on * haze * min(1., pow(px / least, .6)) * mix(.5, 1., smoothstep(0., 12., off));
    if (on * haze < .004) gl_Position = vec4(2., 2., 2., 1.);
  }`;
const FRAGMENT = /* glsl */`
  uniform float thick; varying vec3 vColor; varying float vCore;
  void main() {
    float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard;
    float core = smoothstep(vCore * 1.5, vCore * .6, r), halo = (1. - r) * (1. - r);
    gl_FragColor = vec4(vColor * (core * 1.3 + halo * halo * (.42 + .4 * thick)) + core * .5 * dot(vColor, vec3(.4)), 1.);
  }`;

/** The lamps themselves, as bright spots with a glow round them that is wider in rain and snow. One draw call for those that stand still and one for those that move. */
export class Glows {
  readonly group = new THREE.Group();
  private readonly uniforms = { dark: { value: 0 }, tall: { value: 540 }, air1: { value: 0.001 }, thick: { value: 0 } };
  private readonly still: THREE.Points; private readonly moving: THREE.Points;
  private readonly size = new THREE.Vector2();
  constructor() {
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniforms, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, toneMapped: false });
    const make = (): THREE.Points => { const p = new THREE.Points(new THREE.BufferGeometry(), material); p.frustumCulled = false; p.renderOrder = 1e3 + 1; this.group.add(p); return p; }; // after the sky
    this.still = make(); this.moving = make(); this.group.visible = false;
    this.still.onBeforeRender = (renderer) => { const to = renderer.getRenderTarget(); this.uniforms.tall.value = to ? to.viewport.w : renderer.getDrawingBufferSize(this.size).y; };
  }
  set(rows: Rows): void { fill(this.still.geometry, rows, LAYOUT); }
  /** `far` is where the fog ends, and `thick` how much hangs in the air to shine on, 0 to 1. */
  update(dark: number, far: number, thick: number, rows: Rows): void {
    this.group.visible = dark > 0.05; if (!this.group.visible) return;
    const u = this.uniforms; u.dark.value = dark; u.air1.value = 1.5 / far; u.thick.value = thick;
    fill(this.moving.geometry, rows, LAYOUT);
  }
}
