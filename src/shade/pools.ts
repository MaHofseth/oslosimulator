import * as THREE from 'three';
import { POOL, type Rows } from './lamps';

/** So many metres of town lie on the picture of all the light near the ground, at so many dots to a side. */
export const ACROSS = 640, DOTS = 512;
/** Heights are kept in units of this many metres above or below the eye, and so is the way to the lamp. */
export const UNIT = 16;

const VERTEX = /* glsl */`
  attribute vec4 from; attribute vec4 shape; attribute float due;
  uniform vec3 middle; uniform float dark;
  varying vec2 vAt; varying vec4 vLight; varying vec2 vTo;
  void main() {
    vec2 ahead = shape.xy, side = normalize(vec2(-ahead.y, ahead.x)) * shape.z, off = ahead * position.y + side * position.x, at = from.xz - middle.xz + off;
    // Nothing reaches the edge of the picture, so nobody sees where it ends.
    float on = due < 0. ? 1. : smoothstep(due, due + .05, dark) * (.35 + .65 * dark);
    on *= 1. - smoothstep(.36, .47, length(from.xz - middle.xz) / ${ACROSS.toFixed(1)});
    vAt = position.xy; vLight = vec4(from.w * on, (from.y - middle.y) / ${UNIT.toFixed(1)}, 0., 0.);
    vTo = -(off + ahead * shape.w) / ${UNIT.toFixed(1)};
    gl_Position = on > 0. ? vec4(at.x, at.y, 0., ${(ACROSS / 2).toFixed(1)}) : vec4(2., 2., 2., 1.);
  }`;
// How much light, and times that: how high its lamp is and which way. Where pools lie over each other the sums give the middle of them all.
const FRAGMENT = /* glsl */`
  varying vec2 vAt; varying vec4 vLight; varying vec2 vTo;
  void main() { float k = max(1. - dot(vAt, vAt), 0.), w = vLight.x * k * k * (.4 + .6 * k); gl_FragColor = vec4(w, w * vLight.y, w * vTo); }`;

/**
 * What all lamps throw on the town, as one picture of the light seen from above that follows the eye: a surface looks up there how
 * much light comes to it, from how high and from which side (`airPool` in chunks.ts). So any number of lamps costs the same.
 */
export class Pools {
  readonly target = new THREE.WebGLRenderTarget(DOTS, DOTS, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  /** Where the middle of the picture is. */
  readonly middle = new THREE.Vector3();
  private readonly uniforms = { middle: { value: this.middle }, dark: { value: 0 } };
  private readonly scene = new THREE.Scene(); private readonly camera = new THREE.Camera();
  private readonly still: THREE.Mesh<THREE.InstancedBufferGeometry>; private readonly moving: THREE.Mesh<THREE.InstancedBufferGeometry>;
  private readonly before = new THREE.Color();

  constructor() {
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniforms, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide, toneMapped: false });
    const make = (): THREE.Mesh<THREE.InstancedBufferGeometry> => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0;
      const m = new THREE.Mesh(g, material); m.frustumCulled = false; this.scene.add(m); return m;
    };
    this.still = make(); this.moving = make();
    // The same for all materials: three.js would refuse to copy it if it knew where the picture comes from.
    this.target.texture.clone = () => this.target.texture; this.target.texture.isRenderTargetTexture = false;
  }
  set(rows: Rows): void { fill(this.still.geometry, rows, LAYOUT); }

  /** Draws it round the eye. Moves by whole dots only, so that the light does not swim. */
  render(renderer: THREE.WebGLRenderer, eye: THREE.Vector3, dark: number, rows: Rows): void {
    const dot = ACROSS / DOTS; this.middle.set(Math.round(eye.x / dot) * dot, Math.round(eye.y), Math.round(eye.z / dot) * dot); this.uniforms.dark.value = dark;
    fill(this.moving.geometry, rows, LAYOUT);
    const to = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), auto = renderer.autoClear; renderer.getClearColor(this.before);
    renderer.setClearColor(0, 0); renderer.autoClear = true;
    renderer.setRenderTarget(this.target); renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(to); renderer.setClearColor(this.before, alpha); renderer.autoClear = auto;
  }
}

const LAYOUT: Layout = { wide: POOL, parts: [['from', 4, 0], ['shape', 4, 4], ['due', 1, 8]] };
export interface Layout { wide: number; parts: readonly (readonly [name: string, size: number, at: number])[] }
/** Rows of numbers as attributes of a geometry, whose buffer grows when it must and is otherwise only written again. */
export function fill(g: THREE.InstancedBufferGeometry | THREE.BufferGeometry, rows: Rows, { wide, parts }: Layout): void {
  const each = g instanceof THREE.InstancedBufferGeometry;
  if (each) g.instanceCount = rows.count; else g.setDrawRange(0, rows.count);
  let b = g.userData.rows as THREE.InterleavedBuffer | undefined;
  if (!b || b.array !== rows.data) {
    b = g.userData.rows = each ? new THREE.InstancedInterleavedBuffer(rows.data, wide) : new THREE.InterleavedBuffer(rows.data, wide); b.setUsage(THREE.DynamicDrawUsage);
    for (const [name, size, at] of parts) g.setAttribute(name, new THREE.InterleavedBufferAttribute(b, size, at));
  }
  if (!rows.count) return;
  b.clearUpdateRanges(); b.addUpdateRange(0, rows.count * wide); b.needsUpdate = true;
}
