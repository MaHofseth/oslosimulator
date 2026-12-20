/**
 * The Christmas trams: an ordinary blue tram with icicle lights over the whole roof edge and snowflakes on the lower panels.
 * The SL18 is after photographs of trams 444 and 461: the lights stop behind each cab and at the joints. The SL79 is
 * dressed the same way, which is a guess. Where everything hangs on it is in sl79/christmas.ts.
 */
import * as THREE from 'three';
import { Mesher } from './mesh';
import { HALF, K, SECTIONS, across, ROWS, skin } from './sl18';
import { canvasTexture } from './signs';

/** Repeatable noise, so every tram is strung the same. */
function noise(seed: number): () => number {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
}

/** One string of lights in a section: how far along, between which heights, and where that is in the section's own frame, so far out. */
export interface Strand { section: number; from: number; to: number; low: number; high: number; place(d: number, y: number, out: number): THREE.Vector3 }
/** A flake or a star: `at` is a place so far across and up from its middle, in metres back from the nose, on a section. Kinds 0 and 1 are flakes, 2 is a star. */
export interface Sticker { section: number; size: number; kind: number; turn: number; at(u: number, v: number): THREE.Vector3 }
export interface Dress { strands: Strand[]; stickers: Sticker[] }

const LOW = 2.99, HIGH = 3.385;
/** Strings as points in the frames of their sections: up and down over the roof edge, as icicle lights hang. */
function strings(strands: readonly Strand[]): { bulbs: number[][]; wires: number[][] } {
  const rnd = noise(7), bulbs: number[][] = [], wires: number[][] = [];
  for (const { section, from, to, low, high, place } of strands) {
    let last: THREE.Vector3 | undefined, up = true;
    for (let d = from; d < to; d += 0.075) {
      // One strand of the zigzag, bowed and uneven.
      const y0 = up ? low + rnd() * 0.06 : high - rnd() * 0.05, y1 = up ? high - rnd() * 0.05 : low + rnd() * 0.06, d1 = d + 0.075 + (rnd() - 0.5) * 0.04;
      up = !up;
      for (let k = 0; k < 7; k++) {
        const t = k / 7, p = place(d + (d1 - d) * t, y0 + (y1 - y0) * t, 0.012);
        if (last && k % 2 === 0) { wires.push([section, ...last.toArray()], [section, ...p.toArray()]); }
        if (k % 2 === 0) last = p;
        if (rnd() < 0.9) bulbs.push([section, ...place(d + (d1 - d) * t + (rnd() - 0.5) * 0.05, y0 + (y1 - y0) * t + (rnd() - 0.5) * 0.03, 0.015 + rnd() * 0.035).toArray(), rnd()]);
      }
    }
  }
  return { bulbs, wires };
}
/** A place on a side that leans in towards the roof: `wide` is half its width at a height. */
export function beside(wide: (y: number) => number, s: number, y: number, out: number, z: number): THREE.Vector3 {
  const e = 0.02, dx = wide(y + e) - wide(y - e), l = Math.hypot(dx, 2 * e);
  return new THREE.Vector3(s * (wide(y) + (2 * e * out) / l), y - (dx * out) / l, z);
}

/** Six-armed flakes and a star, white on clear. */
function flakeTexture(): THREE.Texture {
  const { c, texture } = canvasTexture(768, 256);
  c.strokeStyle = c.fillStyle = '#f6fbff'; c.lineCap = 'round';
  [0, 1].forEach((kind) => {
    c.save(); c.translate(128 + kind * 256, 128);
    for (let a = 0; a < 6; a++) {
      c.rotate(Math.PI / 3); c.lineWidth = kind ? 15 : 12;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -112);
      for (const [r, l] of kind ? [[70, 36]] : [[46, 30], [78, 32]]) { c.moveTo(-l * 0.8, -r - l * 0.7); c.lineTo(0, -r); c.lineTo(l * 0.8, -r - l * 0.7); }
      c.stroke();
      if (kind) { c.beginPath(); c.arc(0, -104, 15, 0, 7); c.fill(); }
    }
    c.restore();
  });
  c.save(); c.translate(640, 128); c.beginPath();
  for (let i = 0; i < 16; i++) { const r = i % 2 ? 28 : i % 4 ? 70 : 112; c.lineTo(Math.sin((i * Math.PI) / 8) * r, -Math.cos((i * Math.PI) / 8) * r); }
  c.fill(); c.restore();
  texture.needsUpdate = true;
  return texture;
}

/** [metres round the cab from the middle, height, size, kind, turn]; kinds 0 and 1 are flakes, 2 is a star. */
const ON_CAB: [number, number, number, number, number][] = [
  [0.5, 0.99, 0.11, 2, 0.1], [-0.47, 0.98, 0.1, 1, 0.4], [0.45, 0.53, 0.17, 0, 0.2], [-0.4, 0.54, 0.15, 1, 0], [0.02, 0.55, 0.1, 2, 0],
  [1.32, 0.66, 0.3, 0, 0.15], [-1.32, 0.66, 0.3, 0, 0.3], [1.72, 0.96, 0.15, 2, 0], [-1.72, 0.96, 0.15, 1, 0.1], [2.1, 0.62, 0.15, 1, 0.3], [-2.1, 0.62, 0.15, 2, 0.2],
  [2.55, 0.86, 0.28, 0, 0.4], [-2.55, 0.86, 0.28, 0, 0.05],
];
/** The same along the sides of the first section: [distance from the nose, height, size, kind]. */
const ON_SIDE: [number, number, number, number][] = [[4.0, 0.93, 0.22, 1], [4.4, 0.78, 0.14, 2], [4.72, 0.97, 0.15, 0], [6.25, 0.95, 0.15, 2], [6.62, 0.83, 0.22, 0]];

/** What hangs on the SL18. The rear end is the front end turned round. */
export function sl18Dress(): Dress {
  const strands: Strand[] = [], lay = (section: number, place: Strand['place'], from: number, to: number) => void strands.push({ section, from, to, low: LOW, high: HIGH, place });
  const wide = (y: number) => across(ROWS, y)[0] * HALF, side = (section: number, s: number): Strand['place'] => (d, y, out) => beside(wide, s, y, out, (d - SECTIONS[section].centre) * K);
  const flip = (f: Strand['place']): Strand['place'] => (d, y, out) => { const p = f(d, y, out); p.z = -p.z; return p; };
  for (const s of [1, -1]) {
    lay(0, side(0, s), 3.1, 7.15);
    lay(4, flip(side(0, s)), 3.1, 7.15);
    lay(1, side(1, s), 8.55, 14.25); lay(2, side(2, s), 15.2, 18.95); lay(3, side(3, s), 19.95, 25.6);
  }
  const nose: Strand['place'] = (s, y, out) => { const p = skin(s || 1e-6, Math.min(y, 3.36), out); p.z = (p.z - SECTIONS[0].centre) * K; return p; };
  lay(0, nose, -2.6, 2.6);
  lay(4, (s, y, out) => { const p = nose(s, y, out); p.x = -p.x; p.z = -p.z; return p; }, -2.6, 2.6);

  const stickers: Sticker[] = [], put = (at: Sticker['at'], size: number, kind: number, turn: number) => {
    const scaled: Sticker['at'] = (u, v) => { const p = at(u, v); p.z *= K; return p; }; // in distances back from the nose, which is the rest pose of the skeleton
    stickers.push({ section: 0, size, kind, turn, at: scaled }, { section: 4, size, kind, turn, at: (u, v) => { const p = scaled(u, v); p.x = -p.x; p.z = (SECTIONS[0].centre + SECTIONS[4].centre) * K - p.z; return p; } });
  };
  for (const [s, y, size, kind, turn] of ON_CAB) put((u, v) => skin(s - u, y + v, 0.012), size * 1.2, kind, turn);
  for (const side of [1, -1]) for (const [d, y, size, kind] of ON_SIDE) put((u, v) => new THREE.Vector3(side * (HALF * across(ROWS, y + v)[0] + 0.006), y + v, d - side * u), size * 1.2, kind, 0.2);
  return { strands, stickers };
}

function flakes(stickers: readonly Sticker[]): THREE.BufferGeometry {
  const m = new Mesher(), joints: number[] = [], weights: number[] = [];
  for (const { section, size, kind, turn, at } of stickers) {
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => at((u * Math.cos(turn) - v * Math.sin(turn)) * size * 0.5, (u * Math.sin(turn) + v * Math.cos(turn)) * size * 0.5));
    const n = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])).normalize();
    for (const i of [0, 1, 2, 0, 2, 3]) {
      m.vertex(q[i], n, '#fff', (kind + (i === 1 || i === 2 ? 0.99 : 0.01)) / 3, i > 1 ? 1 : 0);
      joints.push(section, 0, 0, 0); weights.push(1, 0, 0, 0);
    }
  }
  const g = m.build();
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  return g;
}

function geometry(rows: number[][]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(rows.flatMap((r) => r.slice(1, 4)), 3));
  g.setAttribute('section', new THREE.Float32BufferAttribute(rows.map((r) => r[0]), 1));
  g.setAttribute('seed', new THREE.Float32BufferAttribute(rows.map((r) => r[4] ?? 0), 1));
  return g;
}

/** Made once for each type of tram. */
const models = new Map<() => Dress, { bulbs: THREE.BufferGeometry; wires: THREE.BufferGeometry; stickers: THREE.BufferGeometry }>();
let texture: THREE.Texture | undefined;
const VERTEX = (body: string) => `attribute float section, seed; uniform mat4 sections[SECTIONS]; uniform float time;\n#include <common>\n#include <fog_pars_vertex>\nvarying float glow;\nvoid main() { vec4 mvPosition = viewMatrix * sections[int(section + .5)] * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition; ${body}\n#include <fog_vertex>\n}`;

/** Lights and snowflakes for one tram: three draw calls whatever the number of bulbs. */
export class Christmas {
  readonly group = new THREE.Group();
  private readonly uniforms = { sections: { value: [] as THREE.Matrix4[] }, time: { value: 0 }, pixels: { value: 800 } };

  constructor(sections: THREE.Bone[], skeleton: THREE.Skeleton, dress: () => Dress) {
    let model = models.get(dress);
    if (!model) { const { strands, stickers } = dress(), s = strings(strands); models.set(dress, model = { bulbs: geometry(s.bulbs), wires: geometry(s.wires), stickers: flakes(stickers) }); }
    this.uniforms.sections.value = sections.map((s) => s.matrixWorld);
    const shared = (o: THREE.ShaderMaterialParameters) => {
      const m = new THREE.ShaderMaterial({ ...o, defines: { SECTIONS: sections.length }, uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.fog), transparent: true, depthWrite: false, fog: true });
      Object.assign(m.uniforms, this.uniforms);
      return m;
    };
    // Each bulb is a white core that covers what is behind it and a bluish halo that adds to it.
    const bulbs = new THREE.Points(model.bulbs, shared({
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `uniform float pixels;\nvarying float small;\n${VERTEX(`
        float size = .075 * projectionMatrix[1][1] * pixels * .5 / -mvPosition.z;
        small = clamp(size / 3.5, .22, 1.); // far off, bulbs are kept at a visible size but dimmed
        gl_PointSize = clamp(size, 3.5, 64.);
        glow = .78 + .22 * sin(time * (1.5 + 3. * seed) + seed * 80.) + .7 * pow(max(0., sin(time * (.6 + seed) + seed * 300.)), 40.);`)}`,
      fragmentShader: `#include <common>\n#include <fog_pars_fragment>\nvarying float glow, small;
        void main() {
          float r = length(gl_PointCoord - .5) * 2.;
          float core = smoothstep(.42, .2, r) * small, halo = pow(max(0., 1. - r), 2.2) * small;
          vec3 c = vec3(1.5, 1.62, 1.75) * core * glow + vec3(.34, .52, .92) * halo * glow;
          float fade = 1.;
          #ifdef USE_FOG
            fade = 1. - .85 * smoothstep(fogNear, fogFar, vFogDepth);
          #endif
          gl_FragColor = vec4(c * fade, core * fade);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    const wires = new THREE.LineSegments(model.wires, shared({
      vertexShader: VERTEX('glow = clamp(6. / -mvPosition.z, 0., 1.);'),
      fragmentShader: '#include <common>\n#include <fog_pars_fragment>\nvarying float glow;\nvoid main() { gl_FragColor = vec4(.75, .85, .95, .45 * glow);\n#include <colorspace_fragment>\n}',
    }));
    const stuck = new THREE.SkinnedMesh(model.stickers, new THREE.MeshStandardMaterial({ map: texture ??= flakeTexture(), emissive: '#dfeaf5', emissiveIntensity: 0.3, transparent: true, depthWrite: false, roughness: 0.6 }));
    stuck.bind(skeleton, new THREE.Matrix4());
    stuck.renderOrder = 2; wires.renderOrder = 3; bulbs.renderOrder = 4;
    for (const o of [stuck, wires, bulbs]) { o.frustumCulled = false; this.group.add(o); }
    const part = new THREE.Vector4();
    bulbs.onBeforeRender = (renderer) => { const t = renderer.getRenderTarget(); this.uniforms.pixels.value = t ? t.viewport.w : renderer.getCurrentViewport(part).w; };
  }

  update(dt: number): void { this.uniforms.time.value = (this.uniforms.time.value + dt) % 3600; }
}
