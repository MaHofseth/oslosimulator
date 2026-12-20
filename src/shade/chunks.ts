import { CLOUDS, HEIGHT, RIPPLES } from './air';
import { ACROSS, UNIT } from './pools';
import { SPAN } from './roofs';

/**
 * The shader code that reaches every material by itself: it changes the pieces (ShaderChunk) that three.js puts its own
 * materials together from. Only materials with fog get it, so what is drawn without fog stays as it was.
 *
 * `air` is one array of numbers for all of it, filled in by index.ts. Colours of the sky are as on the screen, not light: fog is
 * mixed in after the picture is turned into screen colours.
 */
export const FIELDS = 12;
const n = (v: number) => v.toFixed(6);

export const SKY = /* glsl */`
  uniform vec4 air[${FIELDS}]; uniform sampler2D airMap;
  #define airHaze air[0].rgb
  #define airLinear air[0].w
  #define airZenith air[1].rgb
  #define airMist air[1].w
  #define airGlow air[2].rgb
  #define airShadow air[2].w
  #define airSun air[3].xyz
  #define airFull air[3].w
  #define airGround air[4].rgb
  #define airSheen air[4].w
  #define airCloudAt air[5].xy
  #define airRippleAt air[5].zw
  #define airTime air[6].x
  #define airWetness air[6].y
  #define airInside air[6].z
  #define airRim air[6].w
  #define airClear air[7].x
  #define airSoft air[7].y
  #define airClouds air[7].z
  // 0 by day, 1 at night: for any material with fog that lights up in the dark.
  #define airNight air[7].w
  // The headlights of whatever the player drives: where they are, seen from the eye, how strong, and which way they point.
  #define airLamp air[8]
  #define airAhead air[9].xyz
  // Where the eye is on the picture of all lamplight, how far below its middle, and how strong that light is: 0 by day.
  #define airPoolAt air[10]
  // The same for the picture of all roofs over the streets, then the height of the eye, and what falls: 1 for rain, 2 for snow, 0 for neither or where there is no roof.
  #define airRoofAt air[11]
  // The sky without its clouds, in one direction. Anything far away ends up in this colour, so hills and streets meet it without an edge.
  vec3 airSky(vec3 d) {
    float low = 1. - max(d.y, 0.), s = max(dot(d, airSun), 0.);
    low *= low; low *= low; s *= s;
    return mix(airZenith, airHaze, low) + airGlow * (s * s * (.4 + .6 * low) + .25 * low * s);
  }`;

const PARS = /* glsl */`
#ifdef USE_FOG
  uniform float fogNear, fogFar;
  // From the eye to here, in metres, along the axes of the map.
  varying vec3 vAir;
  #define vFogDepth length(vAir)
  ${SKY}
  // The haze as light, for materials that mirror it themselves.
  #define fogColor (airHaze * airHaze * 1.2)
  uniform sampler2D airPools; uniform sampler2D airRoofs;
  #define AIR_WARM vec3(1., .72, .4)
  // What the lamps of the town throw on a surface (see pools.ts). It must not be far above its lamp, or under another street.
  vec3 airPool(vec3 normal) {
    vec4 p = texture2D(airPools, vAir.xz * ${n(1 / ACROSS)} + airPoolAt.xy);
    if (p.r < .002) return vec3(0.);
    vec3 to = vec3(p.b, p.g, p.a) * (${n(UNIT)} / p.r); to.y += airPoolAt.z - vAir.y;
    float share = smoothstep(-2.5, 2.5, to.y) * (1. - smoothstep(11., 17., to.y)); to.y = max(to.y, .4);
    float facing = max(dot(normal, normalize((viewMatrix * vec4(to, 0.)).xyz)), 0.);
    return AIR_WARM * (min(p.r, 1.6) * share * airPoolAt.w * (.2 + .8 * facing) * (vFogDepth < airInside ? .25 : 1.));
  }
  #ifdef TONE_MAPPING
    // Straight onto the screen: the pictures in the mirrors make do with the haze.
    #define AIR_LIT
    // How much of the sun gets past the clouds here. (What is the same all over the picture stands in brackets of its own: it is then worked out only once.)
    float airLight() {
      if (airShadow * airFull <= 0.) return 1.;
      vec2 at = vAir.xz * ${n(1 / CLOUDS)} + (airSun.xz / airSun.y * ${n(HEIGHT / CLOUDS)} + airCloudAt);
      return 1. - airShadow * smoothstep(airClear - .04, airClear + airSoft, texture2D(airMap, at).r);
    }
    // Light from the sky is not the same from all sides: walls turned away from the sun are darker, and edges against it light up.
    float airSide(vec3 normal, vec3 eye) {
      float edge = 1. - abs(dot(normal, eye)), to = max(-dot(eye, (viewMatrix * vec4(airSun, 0.)).xyz), 0.);
      return 1. + .2 * dot(normal, (viewMatrix * vec4(airSun.x, 0., airSun.z, 0.)).xyz) + airRim * edge * edge * edge * to * to * step(airInside, vFogDepth);
    }
    // Seen from a street, houses hide the lowest part of the sky. The sea sees all of it.
    #ifndef AIR_ROOFS
      #define AIR_ROOFS .4
    #endif
    #ifndef AIR_BELOW
      #define AIR_BELOW airGround
    #endif
    // What a surface mirrors, worked out from the sky's colours instead of looked up in a picture.
    vec3 airMirror(vec3 eye, vec3 normal, float rough) {
      if (rough > (airFull < .5 ? .5 : .9) || vFogDepth < airInside) return vec3(0.); // walls and streets are too dull to show any
      vec3 d = (vec4(reflect(-eye, normal), 0.) * viewMatrix).xyz, c = mix(AIR_BELOW, airSky(d), smoothstep(-.05 - .3 * rough, AIR_ROOFS + .3 * rough, d.y));
      c *= c;
      // Wet streets and the fjord draw the lamps out into long streaks, and mirror something of all the windows.
      if (airPoolAt.w > 0. && rough < .6 && d.y > .02) {
        vec2 away = d.xz / max(length(d.xz), .001); float lift = 6.8 / d.y;
        vec4 p = texture2D(airPools, (vAir.xz + d.xz * lift) * ${n(1 / ACROSS)} + airPoolAt.xy);
        if (p.r > .05 && lift < 90.) {
          vec2 off = p.ba * (${n(UNIT)} / p.r); float across = dot(off, vec2(-away.y, away.x)), along = dot(off, away) * d.y * d.y;
          c += AIR_WARM * airPoolAt.w * min(p.r, 1.) * exp(-across * across * 1.6 - along * along * 2.2) * (1. - lift / 90.) * (.95 - 1.2 * rough);
        }
        c += airWetness * airNight * vec3(.05, .03, .014) * (1. - smoothstep(.1, .6, d.y));
      }
      return c * airSheen * min(1. - .75 * rough, 5. * (.9 - rough));
    }
    // What the headlights throw on a surface. They reach low along the street, so that even what they only graze is lit a little.
    vec3 airBeam(vec3 normal) {
      vec3 to = vAir - airLamp.xyz; float off = length(to), along = dot(to, airAhead) / off;
      float facing = max(-dot(normal, (viewMatrix * vec4(to / off, 0.)).xyz), 0.);
      return vec3(1., .87, .66) * (airLamp.w * smoothstep(.82, .985, along) * smoothstep(1., 7., off) * (.3 + .7 * facing) / (1. + off * off * .0022));
    }
    // How dry it is here under a bridge or in a tunnel, 0 to 1.
    float airDry() {
      if (airRoofAt.w < .5 || max(abs(vAir.x), abs(vAir.z)) > ${n(SPAN / 2 - 6)}) return 0.;
      vec2 p = texture2D(airRoofs, vAir.xz * ${n(1 / SPAN)} + airRoofAt.xy).rg;
      return p.r < .05 ? 0. : smoothstep(.35, .75, p.r) * step(vAir.y + airRoofAt.z, p.g / p.r - .15);
    }
    // Rain on whatever faces up: smoother, and where it is marked as paving, puddles.
    void airRain(inout vec3 color, inout float rough, inout vec3 normal) {
      float off = vFogDepth, up = smoothstep(.7, .97, dot(normal, viewMatrix[1].xyz)) * step(airInside, off), dry = up > 0. ? airDry() : 0., wet = airWetness * up * (1. - dry);
      #if defined(AIR_PUDDLES) || defined(AIR_GROUND)
        if (airRoofAt.w > 1.5) color *= mix(1., min(1., .15 / max(dot(color, vec3(.3, .6, .1)), .001)), up * dry); // no snow has come in here: as dark as a dry street
      #endif
      color *= 1. - .18 * wet; rough = mix(rough, min(rough, .5), wet);
      #ifdef AIR_PUDDLES
        if (airFull > .5) {
          vec2 at = vAir.xz * ${n(1 / RIPPLES)} + airRippleAt;
          float paved = 1. - smoothstep(0., .06, (color.g - max(color.r, color.b)) / max(color.g, .001)); // grass drinks it
          float pool = smoothstep(.64, .8, texture2D(airMap, at).g) * wet * paved;
          vec2 drops = (texture2D(airMap, at * 13. + vec2(airTime * .3, 0.)).ba + texture2D(airMap, at.yx * 11. - vec2(0., airTime * .4)).ba - 1.) * .05 / (1. + off * .08);
          color *= 1. - .4 * pool; rough = mix(rough, .06, pool);
          normal = normalize(mix(normal, viewMatrix[1].xyz + drops.x * viewMatrix[0].xyz + drops.y * viewMatrix[2].xyz, pool));
        }
      #endif
    }
  #endif
#endif`;

const FOG = /* glsl */`
#ifdef USE_FOG
  float airOff = vFogDepth;
  // A thin haze lies over the fjord and the low streets, and thins out uphill.
  float fogFactor = 1. - (1. - smoothstep(fogNear, fogFar, airOff)) * exp(-airOff * airMist * exp(-.02 * max(cameraPosition.y + .5 * vAir.y, 0.)));
  vec3 airColor = airSky(vAir / airOff);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(airColor, airColor * airColor, airLinear), fogFactor);
#endif`;

export interface Patch { /** Name in THREE.ShaderChunk. */ chunk: string; /** What is replaced: the whole piece if left out, and then it must have each of `has` once. */ from?: string; to: string; has?: string[] }
/** Every change made to three.js, checked by tests/shade.test.ts against the version that is installed. */
export const PATCHES: Patch[] = [
  { chunk: 'fog_pars_vertex', to: '#ifdef USE_FOG\n  varying vec3 vAir;\n#endif', has: ['varying float vFogDepth;'] },
  { chunk: 'fog_vertex', to: '#ifdef USE_FOG\n  vAir = (vec4(mvPosition.xyz, 0.) * viewMatrix).xyz;\n#endif', has: ['vFogDepth = - mvPosition.z;'] },
  { chunk: 'fog_pars_fragment', to: PARS, has: ['uniform vec3 fogColor;', 'varying float vFogDepth;', 'uniform float fogNear;', 'uniform float fogFar;'] },
  { chunk: 'fog_fragment', to: FOG, has: ['float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );', 'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );'] },
  { chunk: 'lights_fragment_begin', from: 'getDirectionalLightInfo( directionalLight, directLight );', to: 'getDirectionalLightInfo( directionalLight, directLight );\n#ifdef AIR_LIT\n  directLight.color *= airLight();\n#endif' },
  { chunk: 'lights_fragment_begin', from: 'irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );', to: 'irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal )\n#ifdef AIR_LIT\n  * airSide(geometryNormal, geometryViewDir)\n#endif\n;\n#ifdef AIR_LIT\n  if (airLamp.w > 0.) irradiance += airBeam(geometryNormal);\n#endif\n#ifdef airPoolAt\n  if (airPoolAt.w > 0.) irradiance += airPool(geometryNormal);\n#endif' },
  { chunk: 'lights_fragment_end', from: '#if defined( RE_IndirectSpecular )', to: '#if defined( AIR_LIT ) && defined( RE_IndirectSpecular ) && ! defined( USE_ENVMAP )\n  radiance += airMirror(geometryViewDir, geometryNormal, material.roughness);\n#endif\n#if defined( RE_IndirectSpecular )' },
  { chunk: 'lights_physical_fragment', from: 'PhysicalMaterial material;', to: '#ifdef AIR_LIT\n  if (airWetness + airRoofAt.w > 0.) airRain(diffuseColor.rgb, roughnessFactor, normal);\n#endif\nPhysicalMaterial material;' },
];

/** Applies the changes to the pieces given: all of them, or none if one does not fit, as they need each other. Returns those that did not. */
export function patch(chunks: Record<string, string>): string[] {
  const next: Record<string, string> = {}, missed: string[] = [];
  for (const { chunk, from, to, has } of PATCHES) {
    const old = next[chunk] ?? chunks[chunk] ?? '', ok = from ? old.split(from).length === 2 : has!.every((h) => old.includes(h));
    if (ok) next[chunk] = from ? old.replace(from, () => to) : to; else missed.push(`${chunk}: ${from ?? has}`);
  }
  if (!missed.length) Object.assign(chunks, next);
  return missed;
}

export const DOME = {
  vertex: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragment: /* glsl */`
    #include <common>
    varying vec3 vWay; uniform vec3 airCloud, airCloudShade; uniform float airStars;
    ${SKY}
    void main() {
      vec3 d = normalize(vWay), c = airSky(d);
      float s = max(dot(d, airSun), 0.);
      if (d.y > 0.) {
        vec2 at = d.xz / (d.y + .05) * ${n(HEIGHT / CLOUDS)} + airCloudAt;
        float thick = texture2D(airMap, at).r, fine = texture2D(airMap, at * 4.).r, n = thick + (fine - .5) * .1;
        float a = smoothstep(airClear, airClear + airSoft, n) * smoothstep(.03, .4, d.y) * airClouds;
        float lit = clamp(.62 + (thick - texture2D(airMap, at + airSun.xz * .03).r) * 2.2 - .35 * smoothstep(airClear + .15, 1.05, n), 0., 1.);
        c = mix(c, mix(airCloudShade, airCloud, lit) + airGlow * s * s * .5, a);
        c += airGlow * mix(4., 22., airStars) * pow(s, mix(600., 9000., airStars)) * (1. - .8 * a); // the sun, or the moon
        if (airStars > 0.) {
          vec3 cell = floor(d * 110.), to = fract(d * 110.) - .5;
          float own = rand(cell.xy + cell.z * 1.7);
          c += airStars * (1. - a) * step(.988, own) * smoothstep(.2, .05, length(to)) * smoothstep(.05, .4, d.y) * (.35 + 45. * (own - .988));
        }
      }
      c += (rand(gl_FragCoord.xy) - .5) / 170.; // or the sky would show in bands
      gl_FragColor = vec4(c, 1.);
    }`,
};
