/** How streets look: the grain of the asphalt in the material of the ground, and everything that marks.ts lays on it. */
import * as THREE from 'three';
import { RIPPLES } from '../../shade/air';
import type { Weather } from '../../sim/tram';
import { LIES, PALETTES } from '../palette';
import { grit, SIZE } from './grit';
import { SOFT } from './marks';

let grain: THREE.DataTexture | undefined;
/** Made when the first street is. */
function picture(): THREE.DataTexture {
  if (grain) return grain;
  const t = new THREE.DataTexture(grit(), SIZE, SIZE);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return (grain = t);
}
const color = (): { value: THREE.Color } => ({ value: new THREE.Color() });
const shared = { streetSnow: { value: 0 }, streetPaint: color(), streetBed: color(), streetRoad: color(), streetKerb: color(), streetSlab: color() };

/**
 * Where a spot lies in a square of 24 m, from which every scale is taken as a whole part, so that nothing ends at its edge. It
 * comes from the eye's own place in that square: so far from the middle of the map a shader's numbers are too coarse.
 */
const GRAIN = /* glsl */`
  uniform sampler2D streetGrit; uniform float streetSnow;
  // x: stones, y: blotches, zw: how the stones lean. And far off only blotches.
  vec4 streetFine = vec4(.5); float streetCloud = .5;
  #ifdef USE_FOG
    #define streetAt (vAir.xz * ${(1 / RIPPLES).toFixed(6)} + airRippleAt)
    #define streetFull (airFull > .5)
  #else
    #define streetAt vec2(0.)
    #define streetFull false
  #endif
  void streetGrain() {
    if (!streetFull) return;
    vec2 at = streetAt;
    streetFine = mix(vec4(.5), texture2D(streetGrit, at * 16.), 1. - smoothstep(14., 70., length(vAir))); // before its repeats show
    streetCloud = texture2D(streetGrit, mat2(3., 1., -1., 3.) * at).g * .6 + texture2D(streetGrit, at.yx).g * .4;
  }
  // How much of the snow stays lying between the wheels.
  float streetCover() { return streetSnow * smoothstep(.38, .72, streetCloud + (streetFine.x - .5) * .25); }`;
const LEAN = (how: string): string => `#include <normal_fragment_maps>
  normal = normalize(normal + (${how}) * ((streetFine.z - .5) * viewMatrix[0].xyz + (streetFine.w - .5) * viewMatrix[2].xyz));`;

/**
 * The slabs of a square, 60 by 30 cm, each row half a slab on from the last. What the painter left says how much of a dot is
 * square (blue less red), and how the slabs lie (green, between the two): see `slabs` in palette.ts. Along and across are whole
 * numbers of slabs in the 24 m that streetAt counts in, or they would not meet where it begins again.
 */
const SLABS = /* glsl */`
  uniform vec3 streetSlab;
  float streetSeam(float at, float len, float w) { return (1. - smoothstep(.003, .003 + w, (.5 - abs(fract(at) - .5)) * len)) * min(1., .012 / w); }
  vec3 streetSquare(vec3 c, float much) {
    float lie = floor(clamp(((c.g - c.r) / (c.b - c.r) - .2) / .75, 0., 1.) * ${LIES}. + .5) * ${(Math.PI / LIES).toFixed(8)}, near = 0., tone = .5, seam = 0.;
    if (streetFull) {
      vec2 on = floor(40. * vec2(cos(lie), sin(lie)) + .5), at = streetAt, wide = fwidth(at) * ${RIPPLES.toFixed(1)};
      float w = max(.004, max(wide.x, wide.y)), v = 2. * dot(at, vec2(-on.y, on.x)), row = floor(v), u = dot(at, on) + .5 * mod(row, 2.);
      near = (1. - smoothstep(.05, .3, w)) * smoothstep(.5, .85, much);
      if (near > 0.) {
        vec2 mid = vec2(floor(u) + .5 - .5 * mod(row, 2.), .5 * (row + .5));
        tone = textureLod(streetGrit, vec2(on.x * mid.x - on.y * mid.y, on.y * mid.x + on.x * mid.y) / dot(on, on), 0.).g;
        seam = max(streetSeam(u, .6, w), streetSeam(v, .3, w));
      }
    }
    vec3 slab = streetSlab * (1. + (tone - .5) * .34 * near + (streetCloud - .5) * .24 + (streetFine.x - .5) * .3) * (1. - .5 * seam * near);
    return mix(vec3(1., .94, .82) * c.r / max(1. - much, .05), mix(slab, vec3(.74, .79, .86), .6 * streetCover()), much);
  }`;

/** The picture on the ground has asphalt in violet, which nothing else is: so the shader knows it, and gives it its own colour back. See `asphalt` in palette.ts. */
function ground(s: THREE.WebGLProgramParametersWithUniforms): void {
  Object.assign(s.uniforms, shared, { streetGrit: { value: picture() } });
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nfloat streetTar = 0.;')
    .replace('#include <fog_pars_fragment>', `#include <fog_pars_fragment>\n${GRAIN}\n${SLABS}`)
    .replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
    {
      vec3 c = diffuseColor.rgb; float much = clamp((c.b - c.r) / .8, 0., 1.);
      streetGrain();
      #ifndef STREET_ALL
        if (much > .15 || (much > .01 && c.r > .2 && streetSnow < .5)) c = streetSquare(c, much); else much = 0.; // the sea is blue as well, but dark
      #else
        much = 0.;
      #endif
      float low = min(c.r, c.b);
      #ifdef STREET_ALL
        streetTar = 1.;
      #else
        streetTar = much > 0. ? 0. : smoothstep(.1, .36, 1. - c.g / max(low, .0001)); c.g = mix(max(c.g, low), (c.r + c.b) * .487, streetTar);
      #endif
      float green = smoothstep(.03, .12, (c.g - max(c.r, c.b)) / max(c.g, .001));
      if (much == 0.) c *= 1. + (streetFine.x - .5) * mix(.22, .62, streetTar) + (streetCloud - .5) * mix(mix(.2, .5, green), .26, streetTar);
      #ifndef STREET_ALL
        // Where land is too steep for earth to stay on, the rock shows: grey, in blotches, with grass on its ledges.
        float steep = 1. - smoothstep(.66, .8, dot(normalize(vNormal), viewMatrix[1].xyz) + (streetCloud - .5) * .3 + (streetFine.x - .5) * .08);
        // No street or pavement is that steep: there its paint only runs over an edge, down to rails beside it (Voksenlia). By the slope of the
        // piece of ground itself: beside a wall the normals lean with the land on the other side.
        float spill = 0.; if (streetTar > 0. || much > 0.) { vec3 lie = cross(dFdx(vViewPosition), dFdy(vViewPosition)); spill = 1. - smoothstep(.74, .86, abs(dot(lie, viewMatrix[1].xyz)) / max(length(lie), 1e-9)); }
        c = mix(c, vec3(.2, .192, .176) * (.9 + .9 * (streetCloud - .5) + .7 * (streetFine.x - .5)) * mix(1., 1.4, streetSnow), max(steep * .75 * (1. - streetTar), spill * .94));
        streetTar *= 1. - spill;
      #endif
      // Where wheels run it is dark and wet, and there is less of it.
      if (streetSnow > 0.) c = mix(c, vec3(.74, .79, .86), streetTar * .7 * streetCover() * smoothstep(.16, .32, c.r));
      diffuseColor.rgb = c;
    }`)
    .replace('#include <normal_fragment_maps>', LEAN('mix(.15, .5, streetTar)'));
}

/** Gives a material the grain of the streets. With `all` the whole of it is asphalt, without only where its picture is. */
export function street<M extends THREE.MeshStandardMaterial>(m: M, all = false): M {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.defines = { ...m.defines, AIR_SMOOTH: '', ...(all && { STREET_ALL: '' }) }; // it has a grain of its own
  m.onBeforeCompile = (s, r) => { before.call(m, s, r); ground(s); };
  m.customProgramCacheKey = () => `${key}|street`;
  return m;
}

const MARKS = /* glsl */`
  varying vec2 vOn; varying vec4 vMark; uniform vec3 streetPaint, streetBed, streetRoad, streetKerb;
  // How much of a dot as wide as w lies within h of the middle.
  float band(float at, float h, float w) { return clamp((min(at + .5 * w, h) - max(at - .5 * w, -h)) / w, 0., 1.); }
  // The same for stripes that come back every metre of 'every', and are on for 'on' of it.
  float bars(float at, float every, float on, float w) { float p = at / every, q = w / every; return mix(band(abs(fract(p) - .5), .5 * on, q), on, smoothstep(.5, 1.2, q)); }`;
/** Widths are in metres all over. The numbers of the kinds are those in marks.ts. */
const DRAW = /* glsl */`
  {
    streetGrain();
    vec2 on = vOn, w = clamp(vec2(length(vec2(dFdx(on.x), dFdy(on.x))), length(vec2(dFdx(on.y), dFdy(on.y)))), .0006, ${(SOFT * 2).toFixed(2)});
    float kind = floor(vMark.z + .5), own = vMark.w, hu = vMark.x, hv = vMark.y, stone = streetFine.x - .5, a = 0.; vec3 c = vec3(0.);
    vec2 ragged = on + (streetFine.zw - .5) * .014;
    if (kind > 10.5) {
      // The line of a bike lane: a metre of paint, a metre of none.
      a = band(ragged.y, hv, w.y) * bars(ragged.x, 2., 1., w.x) * (.9 - .5 * smoothstep(.04, .3, -stone)) * (1. - .6 * streetCover());
      c = streetPaint * (.94 + .22 * stone);
    } else if (kind < -1.5) {
      // Setts: rows of small stones over the street, no two of the same grey, with sand between them.
      float row = floor(ragged.x / .17), lie = ragged.y / .21 + fract(sin(row * 12.9898) * 43758.5453), near = 1. - smoothstep(.05, .16, max(w.x, w.y));
      float tone = fract(sin(dot(vec2(mod(row, 211.), floor(lie)), vec2(12.9898, 78.233))) * 43758.5453), top = bars(ragged.x - .085, .17, .84, w.x) * bars((lie - .5) * .21, .21, .86, w.y);
      a = band(on.y, hv, w.y);
      c = mix(streetKerb * .36, streetKerb * (.5 + (tone - .5) * .26 * near), top) * (1. + .5 * stone + (streetCloud - .5) * .3);
      c = mix(c, vec3(.74, .79, .86), .7 * streetCover());
    } else if (kind < -.5) {
      // Asphalt with red stones in it.
      a = band(on.y, hv, w.y) * (1. - .8 * streetCover());
      c = vec3(.2, .062, .042) * (1. + .6 * stone + (streetCloud - .5) * .3);
    } else if (kind > 9.5) {
      // Stones a metre long, level with the ground, where the street has no sidewalk.
      a = band(on.y, hv, w.y);
      c = streetKerb * (.82 + .3 * stone + (streetCloud - .5) * .3) * (1. - .55 * bars(on.x, 1., .012, w.x)) * (1. - .5 * (1. - band(on.y - .012, hv - .012, w.y)));
    } else if (kind > 6.5) {
      // Paint: worn off the stones that stand out, and more so in some places than in others.
      a = band(ragged.x, hu, w.x) * band(ragged.y, hv, w.y);
      float worn = .5;
      if (streetFull) worn = smoothstep(.42, .85, texture2D(streetGrit, vec2(on.x * .9 + own * 7., on.y * .13 + own * 3.)).g + (own - .5) * .3);
      a *= .97 - .2 * worn - smoothstep(.04, .3, -stone) * (.16 + .6 * worn);
      c = (kind > 8.5 ? vec3(.8, .5, .06) * mix(1., .75, streetSnow) : streetPaint) * (.94 + .22 * stone);
      a *= 1. - .6 * streetCover();
    } else if (kind < .5) {
      // Along the kerb: the same asphalt, darker where water and dust collect. v is 0 at the kerb.
      a = 1. - smoothstep(.45, 1., on.y / hv);
      c = streetRoad * (1. - .42 * exp(-on.y * 7.) - .16 * exp(-on.y * 2.2)) * (1. + .62 * stone + (streetCloud - .5) * .26);
      c = mix(c, vec3(.74, .79, .86), .8 * max(streetCover(), streetSnow * exp(-on.y * 3.)));
    } else if (kind < 1.5) {
      // The strip of concrete the rails lie in, cast in pieces of six metres, sealed along the asphalt.
      a = band(on.y, hv, w.y);
      float seal = 1. - band(on.y, hv - .03, w.y), joint = bars(on.x, 6., .004, w.x);
      c = streetBed * (1. + .34 * stone + (streetCloud - .5) * .3) * (1. - .7 * max(seal, joint * .8));
      c = mix(c, vec3(.74, .79, .86), .5 * streetCover());
    } else if (kind < 2.5) {
      // A patch of other asphalt, with a line of tar round it.
      a = band(on.x, hu, w.x) * band(on.y, hv, w.y);
      float inner = band(on.x, hu - .03, w.x) * band(on.y, hv - .03, w.y);
      c = streetRoad * (own < .6 ? .62 + own * .3 : 1.12 + own * .12) * (1. + .5 * stone + (streetCloud - .5) * .2);
      c = mix(streetRoad * .3, c, inner); a *= mix(.75, .8, inner) * (1. - .8 * streetCover());
    } else if (kind < 3.5) {
      a = band(on.y + (streetCloud - .5) * .03, hv * (.5 + .5 * own), w.y) * (.25 + .5 * smoothstep(.35, .6, streetCloud)) * (1. - streetCover()); c = streetRoad * .28;
    } else if (kind < 4.5) {
      // Beside the head of the rail: the groove for the flange inside, a thin seal outside.
      float groove = band(on.y - .062, .027, w.y), seal = band(on.y + .05, .014, w.y);
      a = max(groove * .95, seal * .6); c = streetRoad * (groove > seal ? .12 : .3);
    } else if (kind < 5.5) {
      // A lid of iron in a ring, with knobs on it.
      float r = length(on), e = max(w.x, w.y), knobs = bars(on.x, .05, .5, w.x) * bars(on.y, .05, .5, w.y);
      a = band(r, hu, e);
      c = mix(vec3(.052, .05, .048), vec3(.15, .142, .135), knobs * band(r, hu - .07, e) + (1. - band(r, hu - .03, e)) * .7) * (1. + .3 * stone);
      c = mix(c, vec3(.74, .79, .86), .35 * streetCover());
    } else {
      // A grating, with its slots across the gutter.
      a = band(on.x, hu, w.x) * band(on.y, hv, w.y);
      float slots = bars(on.x, .065, .55, w.x) * band(on.y, hv - .04, w.y) * band(on.x, hu - .03, w.x);
      c = mix(vec3(.13, .125, .12), vec3(.006), slots);
    }
    #ifdef USE_FOG
      a *= 1. - smoothstep(${340}., ${430}., vFogDepth);
    #endif
    if (a < .004) discard;
    diffuseColor = vec4(c, a);
  }`;

/** Marks on the street, from 430 m away. */
export const MARK_RANGE = 430;
export class Street {
  readonly marks = new THREE.MeshStandardMaterial({ roughness: 0.85, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });

  constructor() {
    this.marks.defines = { ...this.marks.defines, AIR_PUDDLES: '', AIR_SMOOTH: '' };
    this.marks.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, { streetGrit: { value: picture() } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mark; varying vec2 vOn; varying vec4 vMark;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOn = uv; vMark = mark;');
      s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', `#include <fog_pars_fragment>\n${GRAIN}\n${MARKS}`).replace('#include <map_fragment>', DRAW).replace('#include <normal_fragment_maps>', LEAN('.4'));
    };
    this.setWeather('clear');
  }

  setWeather(w: Weather): void {
    const { zebra, bed, road, kerb, plaza } = PALETTES[w];
    shared.streetSnow.value = w === 'snow' ? 1 : 0;
    shared.streetPaint.value.set(zebra); shared.streetBed.value.set(bed); shared.streetRoad.value.set(road); shared.streetKerb.value.set(kerb); shared.streetSlab.value.set(plaza);
    this.marks.roughness = w === 'rain' ? 0.5 : 0.85;
  }
}
