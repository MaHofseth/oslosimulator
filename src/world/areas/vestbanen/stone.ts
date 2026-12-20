import { rooms } from '../../../shade/rooms';
import * as THREE from 'three';
import type { Weather } from '../../../sim/tram';
import { noise } from '../../landmarks/builder';

/*
 * Paving and decking without pictures. A small table says which stone covers each spot of a pattern, and the shader works out from it
 * how far the joints are, in metres: they stay sharp under one's feet, are as wide as they should be and fade out evenly far off instead
 * of shimmering. The colour of a stone comes from where it lies in the world, so that no two stretches are alike although the pattern repeats.
 */

/**
 * The floor of Aker brygge (Link Landskap, 2014) is granite in patterns after old Roman ones, put together from a few sizes each. The
 * sizes and their proportions are those of the drawings printed in the magazine Sten 4/2014; the order was found by a program that fills
 * the square with them. Each stone is x, y, width and height in units, in base 36.
 */
const OPUS3 = '0044 4044 8033 b064 h033 k044 o046 8333 h333 0446 4446 b464 k444 8633 h633 o646 b833 e833 k844 8933 h933 0a44 4a44 bb33 eb33 8c33 hc46 lc46 pc33 0e46 4e44 be64 8f33 pf33 4i44 8i46 ci44 gi46 ki44 oi44 0k44 4m46 cm46 km46 om46 0o44 8o44 go44';
const MAGNUS3 = '0022 2032 5023 7012 8012 9022 b032 e032 h023 j023 l021 n012 l123 0223 2223 4212 7221 9232 c232 f223 n212 5321 7322 h321 j322 4423 6412 9423 b422 d422 h423 l421 n412 0523 2512 3512 7521 f523 j523 l523 6621 8612 b612 c612 d612 e612 n612 2712 3712 4721 6722 9721 h722 0823 4823 8832 b823 d812 e823 g812 j812 k812 l832 2912 3912 6912 7912 h923 8a12 9a12 aa12 da12 ga12 ja32 ma23 0b32 3b12 4b23 6b21 bb23 eb21 6c23 8c32 dc12 ec32 hc32 kc23 0d21 2d21 md23 0e23 2e12 3e32 8e22 ae12 be32 ee21 ge32 je12 6f23 ef22 kf23 2g12 3g12 4g23 8g32 bg12 cg12 dg12 gg22 ig21 mg22 0h22 eh12 fh12 ih23 2i12 3i12 6i32 9i22 bi21 di12 gi23 ki23 mi23 0j23 4j23 bj23 ej22 2k22 6k32 9k23 dk12 ik23 el23 gl23 kl23 ml23 0m32 3m32 6m32 bm32 9n21 in21';
const OPUS5 = '0022 2032 5032 8022 a012 b023 d021 f032 i021 k022 m022 o022 q012 r011 d123 i111 j112 r111 0233 3212 4221 6221 8232 f211 g222 i212 k223 m223 o233 r211 4322 6311 7312 b311 c312 f311 j311 r312 3412 6412 8421 a421 d432 g423 i422 0522 2511 4512 5512 7532 a512 b522 k512 l523 n522 p521 r511 2612 3611 6611 d611 e622 i623 p633 0712 1712 3721 5712 6711 7722 9721 b722 d712 g711 h711 k712 n711 o712 2821 4811 6812 9811 a811 e832 h811 l833 0912 1923 3932 7922 9932 c911 d911 h932 k912 o911 p933 6a11 ca21 ea12 fa11 ga12 oa12 0b11 3b22 5b33 8b23 ab22 cb11 db11 fb11 hb32 kb12 lb21 nb11 0c33 cc23 ec12 fc22 lc22 nc32 qc22 3d22 ad21 hd22 jd22 5e33 8e12 9e11 ae22 ee32 le22 ne12 oe32 re11 0f22 2f23 4f11 9f11 cf23 hf21 jf22 rf11 4g12 8g32 bg11 eg22 gg21 ig11 lg32 og22 qg23 0h22 5h32 bh11 gh22 ih33 2i12 3i11 4i11 8i32 bi32 ei22 li22 ni33 0j22 3j23 5j23 7j11 gj22 qj23 2k11 7k32 ak32 dk32 ik23 kk22 mk11 0l33 gl23 ml33 pl11 3m32 6m22 8m22 am32 dm33 km23 pm22 rm11 in23 rn11 0o22 2o33 5o22 7o33 ao33 go23 mo33 po33 dp33 kp22 0q22 5q22 iq22 2r33 7r33 ar33 gr23 kr23 mr33 pr33 0s22 5s22 ds32 is22';
export type Stone = readonly [x: number, y: number, w: number, h: number];
const read = (s: string): Stone[] => s.split(' ').map((q) => [...q].map((c) => parseInt(c, 36)) as unknown as Stone);

/** Stones or boards in rows, each begun somewhere else. */
function rows(width: number, count: number, high: number, least: number, most: number): Stone[] {
  const out: Stone[] = [];
  for (let r = 0; r < count; r++) {
    const from = Math.floor(noise(r * 3.7 + width) * most); let x = from;
    while (x < from + width) { const left = from + width - x; let w = least + Math.floor(noise(r * 13.1 + x * 5.3) * (most - least + 1)); if (left - w < least) w = left <= most ? left : left - least; out.push([x % width, r * high, w, high]); x += w; }
  }
  return out;
}
interface Pattern {
  /** Size of the square that repeats, in units, and of a unit in metres. */
  w: number; h: number; unit: readonly [number, number];
  stones: Stone[];
  joint: number;
  /** Most of the stones, some, and a few. */
  tones: readonly [string, string, string]; share: readonly [number, number];
  /** What shows between them. */
  gap: string;
  rough: number; wood?: boolean;
  /** How much the faces lean this way and that. */
  relief: number;
}
const GREYS = { tones: ['#8d8f8e', '#aea59b', '#6d6e6f'], share: [0.6, 0.82], gap: '#3f3e3b', rough: 0.86, relief: 0.03 } as const;
export const PATTERNS = {
  /** Slabs up to 1.2 by 1.8 m, along the water. */
  large: { w: 28, h: 28, unit: [0.3, 0.3], stones: read(OPUS3), joint: 0.008, ...GREYS, tones: ['#929594', '#aca69f', '#828483'] },
  /** 60 by 90 cm and smaller: where people walk. */
  middle: { w: 24, h: 24, unit: [0.3, 0.3], stones: read(MAGNUS3), joint: 0.008, ...GREYS },
  /** 20 to 60 cm, where goods are driven as well. */
  small: { w: 28, h: 30, unit: [0.2, 0.2], stones: read(OPUS5), joint: 0.009, ...GREYS, tones: ['#868786', '#a39a90', '#676869'] },
  /** Rådhusplassen and the piers below it: plain grey granite in rows, worn and weathered. */
  rows: { w: 48, h: 16, unit: [0.1, 0.3], stones: rows(48, 16, 1, 4, 8), joint: 0.01, ...GREYS, tones: ['#85827c', '#989288', '#74716c'], relief: 0.04 },
  /** Setts about 10 by 14 cm, between the rails and in the bands of the square. */
  setts: { w: 48, h: 24, unit: [0.04, 0.11], stones: rows(48, 24, 1, 3, 4), joint: 0.013, tones: ['#7b7873', '#8d877f', '#676562'], share: [0.6, 0.82], gap: '#37342f', rough: 0.9, relief: 0.09 },
  /** Boards of 14.5 cm, up to 4.8 m long, that have begun to turn grey. */
  boards: { w: 48, h: 24, unit: [0.3, 0.145], stones: rows(48, 24, 1, 9, 16), joint: 0.007, tones: ['#9a7f60', '#a98b66', '#8b7862'], share: [0.5, 0.8], gap: '#1f1a15', rough: 0.85, wood: true, relief: 0.02 },
  /** Akershusstranda, where goods were landed. */
  asphalt: { w: 1, h: 1, unit: [5, 5], stones: [[0, 0, 1, 1]], joint: 0.0001, tones: ['#6a6a69', '#6a6a69', '#6a6a69'], share: [0.5, 0.8], gap: '#6a6a69', rough: 0.95, relief: 0 },
} satisfies Record<string, Pattern>;
export type Paving = keyof typeof PATTERNS;

/** For every unit: how far in from the corner of its stone it lies, and the size of that stone. */
export function table({ w, h, stones }: Pick<Pattern, 'w' | 'h' | 'stones'>): Uint8Array {
  const out = new Uint8Array(w * h * 4);
  for (const [x, y, a, b] of stones) for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) out.set([i, j, a, b], (((y + j) % h) * w + ((x + i) % w)) * 4);
  return out;
}

/** What the weather does, shared by all of it: how wet, how much snow, and the colour of the sky that wet stone throws back. */
export const weather = { wet: { value: 0 }, snow: { value: 0 } };
export function setGround(w: Weather): void { weather.wet.value = w === 'rain' ? 1 : w === 'snow' ? 0.25 : 0; weather.snow.value = w === 'snow' ? 1 : 0; }

export const NOISE = /* glsl */`
float hash1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash1(i), hash1(i + vec2(1, 0)), f.x), mix(hash1(i + vec2(0, 1)), hash1(i + vec2(1, 1)), f.x), f.y); }`;

/** `uv` is in metres along and across the courses, `color` tints. */
export function stone(kind: Paving): THREE.MeshStandardMaterial {
  const p: Pattern = PATTERNS[kind], ids = new THREE.DataTexture(table(p), p.w, p.h), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: p.rough, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  ids.needsUpdate = true; // nearest, without mipmaps: it is a table
  const uniforms = {
    ids: { value: ids }, size: { value: new THREE.Vector2(p.w, p.h) }, unit: { value: new THREE.Vector2(...p.unit) }, gap: { value: new THREE.Color(p.gap) }, share: { value: new THREE.Vector2(...p.share) },
    tones: { value: p.tones.map((c) => new THREE.Color(c)) }, joint: { value: p.joint }, relief: { value: p.relief }, wet: weather.wet, snow: weather.snow,
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPave; varying vec3 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPave = uv; vSpot = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vPave; varying vec3 vSpot; uniform sampler2D ids; uniform vec2 size, unit, share; uniform vec3 gap, tones[3]; uniform float joint, relief, wet, snow;
      ${NOISE}
      vec2 lean; float sheen;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 px = max(vec2(length(vec2(dFdx(vPave.x), dFdy(vPave.x))), length(vec2(dFdx(vPave.y), dFdy(vPave.y)))), vec2(1e-4)), cell = floor(vPave / unit);
        vec4 own = floor(texelFetch(ids, ivec2(mod(cell, size)), 0) * 255. + .5);
        vec2 corner = cell - own.xy, whole = own.zw * unit, in1 = vPave - corner * unit, edge = min(in1, whole - in1);
        vec2 line = clamp((joint * .5 + px * .5 - edge) / px, 0., 1.) * min(vec2(1.), vec2(joint) / px);
        float gone = max(line.x, line.y), fine = hash1(corner + 7.), far = smoothstep(.5, 2.2, max(px.x / whole.x, px.y / whole.y));
        vec3 mean = tones[0] * share.x + tones[1] * (share.y - share.x) + tones[2] * (1. - share.y);
        vec3 face = (fine < share.x ? tones[0] : fine < share.y ? tones[1] : tones[2]) * (.9 + .2 * hash1(corner * 1.7 + 3.) * step(.001, relief) + .1 * step(relief, .001));
        face = mix(face, mean, far);
        float near1 = 1. - smoothstep(.002, .012, max(px.x, px.y));
        ${p.wood
    ? 'float grain = soft(vec2(in1.x * 2.2 + fine * 90., in1.y * 95.)) * .6 + soft(vec2(in1.x * 14., in1.y * 260. + fine * 40.)) * .4; face *= mix(1., .74 + .5 * grain, near1); face = mix(face, vec3(dot(face, vec3(.333))) * vec3(1.02, 1., .95), .25 + .5 * soft(vSpot.xz * .13));'
    : 'float grain = hash1(floor(vPave * 420.)) * .5 + soft(vPave * 130.) * .5; face *= mix(1., .82 + .36 * grain, near1); face *= .93 + .14 * soft(vPave * 5.5 + fine * 30.);'}
        face *= .86 + .28 * soft(vSpot.xz * .11 + 4.) * (.75 + .5 * soft(vSpot.xz * .9));
        face = mix(face, gap, gone);
        // Water stands in hollows, and in the joints first.
        float pool = smoothstep(.6, .67, soft(vSpot.xz * .42) * .62 + soft(vSpot.xz * 1.7) * .3 + gone * .12) * step(.5, wet);
        sheen = wet * mix(.3, 1., pool);
        face *= 1. - wet * mix(.34, .5, pool);
        // Trodden snow lets the stones through here and there.
        float bare = smoothstep(.5, .78, soft(vSpot.xz * .33 + 11.) * .7 + soft(vSpot.xz * 2.1) * .3), white = snow * mix(.95, .5, bare) * (1. - .22 * gone);
        face = mix(face, vec3(.8, .84, .89) * (.94 + .1 * soft(vSpot.xz * 7.)), white); sheen *= 1. - white;
        diffuseColor.rgb *= face;
        // Each stone lies a trifle askew and is worn round at the edges.
        lean = ((vec2(hash1(corner + 19.), hash1(corner + 41.)) - .5) * relief * (1. - far) + (step(whole * .5, in1) * 2. - 1.) * smoothstep(vec2(.016), vec2(0.), edge) * .34 * near1) * (1. - white) * (1. - .8 * pool);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .16, sheen);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vPave), s1 = dFdy(vPave); float way = s0.x * s1.y - s1.x * s0.y < 0. ? -1. : 1.;
          vec3 along = normalize(q0 * s1.y - q1 * s0.y) * way, over = normalize(q1 * s0.x - q0 * s1.x) * way;
          normal = normalize(normal + along * lean.x + over * lean.y); }`)
      .replace('#include <opaque_fragment>', `#ifdef USE_FOG
          outgoingLight = mix(outgoingLight, fogColor * .72, sheen * (.06 + .5 * pow(1. - abs(dot(normalize(vViewPosition), normal)), 3.)));
        #endif
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => (p.wood ? 'boards' : 'stones');
  return m;
}

/** Painted wood, steel, sailcloth and glass without pictures. Snow settles on what faces up, and rain makes it shine. `dyes` are the colours of the copies. */
export function paint(o: THREE.MeshStandardMaterialParameters = {}, snowy = 1): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, ...o });
  m.onBeforeCompile = (s) => {
    s.uniforms.wet = weather.wet; s.uniforms.snow = weather.snow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;\n#ifdef USE_INSTANCING_COLOR\nattribute float dye;\n#endif')
      .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb = color * mix(vec3(1.), instanceColor.rgb, dye);\n#endif')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        #ifdef USE_INSTANCING
          vUp = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal).y;
        #else
          vUp = normalize(mat3(modelMatrix) * objectNormal).y;
        #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp; uniform float wet, snow;')
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat lies = snow * smoothstep(.55, .85, vUp) * ${snowy.toFixed(2)}; diffuseColor.rgb = mix(diffuseColor.rgb * (1. - .2 * wet), vec3(.84, .88, .93), lies);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat glass = step(vColor.r * 1.8, vColor.b) * step(vColor.b, .04); roughnessFactor = mix(roughnessFactor, .25, step(.5, wet) * .6);')
      // Panes are known by their dark blue. They throw back some sky, more of it when seen from the side and higher up.
      .replace('#include <opaque_fragment>', `#ifdef USE_FOG
          { vec3 seen = reflect(-normalize(vViewPosition), normal); float up = (vec4(seen, 0.) * viewMatrix).y; outgoingLight = mix(outgoingLight, fogColor * mix(.16, .8, smoothstep(-.12, .3, up)), glass * (.28 + .6 * pow(1. - abs(dot(normalize(vViewPosition), normal)), 3.))); }
        #endif
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `paint${snowy}`;
  return rooms(m, { pane: 'glass', many: 0.7, strength: 0.5 });
}
