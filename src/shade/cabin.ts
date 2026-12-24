/**
 * The light inside a vehicle: its lamps along the ceiling, and by day what comes in through the windows. None of it is a three.js
 * light. For each section there is one small picture (vehicle/roommap.ts) of where its panes are, how near things stand to each
 * other on the floor and how high they reach; the shader works the rest out from that, in the section's own frame, so nothing
 * crawls or flickers as the vehicle moves. How dark it is outside comes from `air`, and underground from the nooks (chunks.ts),
 * place by place, so a train goes into a tunnel from the front to the back.
 */
import * as THREE from 'three';
import { FIELDS } from './chunks';
import { WIDE } from './nooks';

/** What a surface is made of, in `uv.x` of its corners (see `mark`). */
export const enum Made { Plain = 0, Shining = 1, Floor = 2, Cloth = 3, Gloss = 4 }
/** Height over the floor and what it is made of in one number: both must be known at every dot, and nothing else is in the texture coordinates of an unlit part. */
export const mark = (made: Made, up: number): number => made * 16 + 2 + Math.min(9, Math.max(-1.9, up));

/** A room as the shader needs to know it. Heights from the rail, z in the section's own frame. */
export interface Room {
  /** Half its width, its ceiling, how far to each side the lamps hang, and its floor (where that slopes, about the middle of it). */ wall: number; ceiling: number; lamp: number; floor: number;
  from: number; to: number; /** The windows' lower and upper edge. */ pane: readonly [number, number];
  map: THREE.DataTexture;
  /** A picture of what its floor and seats are made of, if not the usual one (`grain`). Besides that one's red and green it may have blue threads, in blue, and pale ones, where it is less than solid. */ grain?: () => THREE.DataTexture;
}
/** Rows of the picture: the first are what stands where, the rest how open the sides are, from close by them to right across. */
export const ROWS = 64, FAR = 32, LOW = 0.2, TALL = 1.6;

/** The sun as others see it: its shadows, for what no light of three.js reaches. Filled in by Sky. */
export const sunlight = { airShadeMap: { value: null as THREE.Texture | null }, airShadeAt: { value: new THREE.Matrix4() } };

/** How strongly the lamps on board burn, for all vehicles, as the switch in the cab has it. */
export const dimmer = new THREE.Color(1, 1, 1);

const n = (v: number) => v.toFixed(5), ALL = ROWS + FAR;

/** How wide a piece of floor or cloth the picture below shows before it starts again, metres, and its dots each way. */
export const PATCH = 0.5, DOTS = 512;
/**
 * What floors and seats are made of, drawn once, half grey for no change: in red chips strewn in the covering, in green the weave
 * of the seats with small slanted strokes on it, a pattern of the game's own. It joins up with itself on all sides.
 */
export function grain(dots = DOTS): Uint8Array {
  let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647, out = new Float32Array(dots * dots * 2).fill(1), mm = dots / (PATCH * 1000);
  const put = (x: number, y: number, c: number, by: number) => { const k = ((((y % dots) + dots) % dots) * dots + (((x % dots) + dots) % dots)) * 2 + c; out[k] *= 1 + by; };
  for (const [step, big] of [[10, 2.6], [5, 1.3]]) for (let y = 0; y < PATCH * 1000; y += step) for (let x = 0; x < PATCH * 1000; x += step) {
    const pick = rand(), cx = (x + step * (0.25 + 0.5 * rand())) * mm, cy = (y + step * (0.25 + 0.5 * rand())) * mm, r = big * (0.4 + 0.6 * rand()) * mm, by = pick > 0.62 ? 0.3 : pick < 0.4 ? -0.26 : 0;
    if (by) for (let v = Math.floor(cy - r - 1); v <= cy + r + 1; v++) for (let u = Math.floor(cx - r - 1); u <= cx + r + 1; u++) { const k = Math.min(1, Math.max(0, r + 0.5 - Math.hypot(u - cx, v - cy))); if (k) put(u, v, 0, by * k); }
  }
  const cells = 12, wide = dots / cells;
  for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) {
    const cx = (x + 0.5 + (rand() - 0.5) * 0.4) * wide, cy = (y + 0.5 + (rand() - 0.5) * 0.4) * wide, turn = rand() > 0.5 ? 1 : -1, by = rand() > 0.45 ? 0.4 : -0.32;
    for (let v = Math.floor(cy - wide / 3); v <= cy + wide / 3; v++) for (let u = Math.floor(cx - wide / 3); u <= cx + wide / 3; u++) {
      const a = (u - cx + turn * (v - cy)) * Math.SQRT1_2, b = (v - cy - turn * (u - cx)) * Math.SQRT1_2, k = Math.min(1, Math.max(0, 0.2 * wide + 0.5 - Math.abs(a))) * Math.min(1, Math.max(0, 0.05 * wide + 0.5 - Math.abs(b)));
      if (k) put(u, v, 1, by * k);
    }
  }
  const data = new Uint8Array(dots * dots * 4), turns = (2 * Math.PI * 80) / dots;
  for (let i = 0; i < dots * dots; i++) {
    const rib = 1 + 0.16 * Math.sin((i % dots) * turns) * Math.sin(Math.floor(i / dots) * turns);
    data[i * 4] = Math.min(255, out[i * 2] * 127.5); data[i * 4 + 1] = Math.min(255, out[i * 2 + 1] * rib * 127.5); data[i * 4 + 3] = 255;
  }
  return data;
}
let drawn: THREE.DataTexture | undefined;
function grainMap(): THREE.DataTexture {
  if (drawn) return drawn;
  return drawn = grainTexture(grain());
}
export function grainTexture(data: Uint8Array): THREE.DataTexture {
  const t = new THREE.DataTexture(data, DOTS, DOTS); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t;
}

/** The part of the way, metres, over which sun and shade glide in, and how many places along it are looked at. */
const GLIDE = 4, LOOKS = 6;
/**
 * How much of the sun gets past the houses and trees outside, seen from where a ray towards it leaves the vehicle, `off` metres on.
 * The mean along some metres of the way, not one place: under trees, each leaf's shade would else flash over a whole desk in a
 * single picture. `ahead`: it goes out at an end, where only what lies further on counts. Written out and not a loop, and here and
 * not at the corners: both of those took ten times as long.
 */
export const TOWN = /* glsl */`
  uniform highp sampler2DShadow airShadeMap; uniform mat4 airShadeAt;
  float townSun(float off, bool ahead) {
    if (airNookAt.w <= 0.) return 1.;
    vec3 s = (airShadeAt * vec4(cameraPosition + vAir + airSun * (off + .35), 1.)).xyz, way = (airShadeAt * vec4(modelMatrix[2].xyz * ${n(GLIDE)}, 0.)).xyz;
    if (any(lessThan(s.xy, vec2(.04))) || any(greaterThan(s, vec3(.96)))) return 1.;
    s.z -= .0004; if (airFull < .5) return texture(airShadeMap, s);
    if (ahead) s += way * (dot(modelMatrix[2].xyz, airSun) < 0. ? -.5 : .5);
    return (${Array.from({ length: LOOKS }, (_, i) => `texture(airShadeMap, s + way * ${n((i + 0.5) / LOOKS - 0.5)})`).join(' + ')}) * ${n(1 / LOOKS)};
  }`;

const DAY = /* glsl */`
  // How much of the day comes to this place: none underground. The whole height of the vehicle is one, or the floor would get dark before the ceiling.
  float roomDay(float y) {
    if (airNookAt.w <= 0.) return 1.;
    vec4 nook = texture2D(airNooks, vAir.xz * ${n(1 / WIDE)} + airNookAt.xy);
    float up = vAir.y - y + airRoofAt.z - nook.g;
    return (1. - min(nook.a * 3., 1.) * smoothstep(-1.4, -3., up)) * (1. - .45 * nook.r);
  }
`;
/** What both the walls and the panes need: the room's measures and its picture, how light it is outside, and what a ray through the room meets. */
const ROOM = /* glsl */`
  uniform sampler2D roomMap; uniform vec4 roomBox; uniform vec4 roomSpan; uniform vec2 roomSill;
  #define roomWall roomBox.x
  #define roomTop roomBox.y
  #define roomLamp roomBox.z
  #define roomFloor roomBox.w
  float roomZ(float z) { return (z - roomSpan.x) * roomSpan.y; }
  vec4 roomAt(float z, float q) { return texture2D(roomMap, vec2(roomZ(z), (.5 + clamp(q, 0., 1.) * ${n(ROWS - 1)}) / ${n(ALL)})); }
  // How open the sides are here, right and left, seen from so far off.
  float roomOpen(float z, float off, float side) { vec4 p = texture2D(roomMap, vec2(roomZ(z), (${n(ROWS + 0.5)} + clamp(off / (2. * roomWall), 0., 1.) * ${n(FAR - 1)}) / ${n(ALL)})); return side > 0. ? p.r : p.g; }
  // Whether a ray that leaves through a side at this height does so through a pane.
  float roomPane(float y, float z, float side) { vec4 p = roomAt(z, (y - ${n(LOW)}) * roomSpan.w); return side > 0. ? p.r : p.g; }
  // How strongly the lamps burn against the day: the same lamps look weak in daylight.
  float roomNight(float day) { return 1. - day * (1. - airNight); }
  // What is seen along a ray in the room, blurred: the lines of lamps, the panes and the floor. For gloss, and for what panes mirror.
  vec3 roomSee(vec3 at, vec3 way, float low, float soft, vec3 lamp, vec3 sky) {
    float side = way.x > 0. ? 1. : -1., tx = (side * roomWall - at.x) / (side * max(abs(way.x), 1e-3)), ty = (way.y > 0. ? roomTop - at.y : at.y - low) / max(abs(way.y), 1e-3);
    float wide = .07 + soft * min(ty, 6.), x = abs(at.x + way.x * ty), line = (x - roomLamp) / wide;
    vec3 over = way.y > 0. ? lamp * (.55 + min(.16 / wide, 2.2) * exp(-line * line)) : lamp * .16;
    float y = at.y + way.y * tx, z = at.z + way.z * tx, blur = .04 + soft * min(tx, 4.);
    float pane = smoothstep(roomSill.x - blur, roomSill.x + blur, y) * (1. - smoothstep(roomSill.y - blur, roomSill.y + blur, y)) * roomOpen(z, .1 + blur, side);
    return mix(over, mix(lamp * .42, sky, pane), smoothstep(-.12, .12, (ty - tx) / (ty + tx)));
  }`;

const VERTEX_HEAD = /* glsl */`
  varying vec3 vRoom, vRoomN; varying vec2 vRoomIs; varying float vRoomDay; uniform vec4 air[${FIELDS}]; uniform sampler2D airNooks;
  #define airNookAt air[12]
  #define airRoofAt air[11]
  ${DAY}`;
const VERTEX = /* glsl */`
  vRoom = position; vRoomN = normal; vRoomIs = uv; vRoomDay = roomDay(position.y);`;

/** Places and directions are in the section's own frame. */
const SEEN = 'varying vec3 vRoom, vRoomN; varying vec2 vRoomIs; varying float vRoomDay; uniform mat4 modelMatrix;';
/**
 * What stays as it is in a room is worked out once, for each corner of its parts, which lie close enough for that (lightRoom): the
 * share it gets of the light of the lamps, two long lines under the ceiling, and of that of the sky over the horizon, with what
 * the street throws back from below it. `slow` in the geometry.
 */
export function steady(g: THREE.BufferGeometry, m: THREE.Material): THREE.BufferGeometry {
  const r = m.userData.room as Room | undefined; if (!r || g.attributes.slow) return g;
  const { data, width } = r.map.image as unknown as { data: Uint8Array; width: number }, p = g.attributes.position, q = g.attributes.normal, out = new Float32Array(p.count * 2);
  // How open a side is at z, seen from `off` metres away.
  const open = (z: number, off: number, side: number) => {
    const u = Math.min(width - 1.001, Math.max(0, ((z - r.from) / (r.to - r.from)) * width - 0.5)), v = Math.min(1, off / (2 * r.wall)) * (FAR - 1.001), i = Math.floor(u), j = Math.floor(v), at = (di: number, dj: number) => data[((ROWS + j + dj) * width + i + di) * 4 + side] / 255;
    return (at(0, 0) * (1 - u + i) + at(1, 0) * (u - i)) * (1 - v + j) + (at(0, 1) * (1 - u + i) + at(1, 1) * (u - i)) * (v - j);
  };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), nx = q.getX(i), ny = q.getY(i), nz = Math.abs(q.getZ(i));
    for (const s of [-1, 1]) {
      const tx = s * r.lamp - x, ty = r.ceiling - 0.02 - y, l = Math.hypot(tx, ty) || 1e-3; out[i * 2] += (Math.max((nx * tx + ny * ty) / l, 0) + 0.45 * nz) / (l + 0.75);
      // The share of its sky that a long band of windows takes up, from one height to another over it, so far off.
      const off = Math.max(r.wall + 0.03 - s * x, 0.03), low = r.pane[0] - y, high = r.pane[1] - y, a = Math.hypot(off, low), b = Math.hypot(off, high), bx = off / b - off / a, by = high / b - low / a;
      out[i * 2 + 1] += (0.5 * Math.max(s * nx * by - ny * bx, 0) + 0.16 * nz * Math.abs(by)) * (0.45 + 0.55 * Math.min(1, Math.max(0, high / (high - low)))) * open(p.getZ(i), off, s > 0 ? 0 : 1);
    }
  }
  g.setAttribute('slow', new THREE.BufferAttribute(out, 2)); return g;
}
const LIGHT = /* glsl */`
  varying vec2 vRoomLit; uniform sampler2D roomGrain;
  #ifdef AIR_LIT
    ${TOWN}
    // The sun on a floor or a seat: through a pane, past what stands in between, and past the houses and trees outside.
    float roomSun(vec3 at, vec3 normal, float up) {
      vec3 ray = airSun * mat3(modelMatrix); float facing = dot(normal, ray); if (facing <= 0. || airRoomSun.w <= 0.) return 0.;
      float side = ray.x > 0. ? 1. : -1., go = (side * roomWall - at.x) / (side * max(abs(ray.x), .02));
      vec3 out_ = at + ray * go; if (out_.y > roomTop) return 0.;
      float in_ = roomPane(out_.y, out_.z, side); if (in_ < .02) return 0.;
      if (airFull > .5) {
        // Backs of seats, screens and poles stand in the way, no higher than ${TALL} m.
        float reach = min(go, max(${n(TALL)} - up, 0.) / max(ray.y, .05));
        for (int i = 0; i < 3; i++) {
          float t = .07 + (reach - .07) * (float(i) + .5) / 3.; vec3 q = at + ray * t;
          in_ *= 1. - smoothstep(.0, .1, roomAt(q.z, .5 + q.x / (2. * roomWall)).a * ${n(TALL)} - up - ray.y * t);
        }
      }
      if (in_ > .02) in_ *= townSun(go, false);
      return in_ * facing * airLight();
    }
  #endif
  // 1 close by, 0 from there on: the shade in a fold.
  float roomFold(float off, float reach) { float k = clamp(1. - off / reach, 0., 1.); return k * k * k; }
  vec3 roomLit(vec3 albedo, vec3 dimmer) {
    float made = floor(vRoomIs.x / 16.), up = vRoomIs.x - made * 16. - 2.;
    if (made > .5 && made < 1.5) return albedo * mix(vec3(1.), dimmer, step(.93, min(albedo.r, min(albedo.g, albedo.b)))); // a lamp, or on the outside
    vec3 at = vRoom, normal = normalize(vRoomN);
    float day = vRoomDay, night = roomNight(day), near = roomWall - abs(at.x), flat_ = abs(normal.y);
    // Contact: on the floor and just over it round whatever stands there, along the foot and the top of the walls.
    float shut = vRoomIs.y;
    if (up < .42) shut *= mix(1., roomAt(at.z, .5 + at.x / (2. * roomWall)).b, flat_ > .5 ? roomFold(up, .33) : .8 * roomFold(up, .42));
    if (flat_ > .5) shut *= 1. - .38 * roomFold(near, .34);
    else if (abs(normal.x) > .6 && near < .12) { // the wall behind the seats, as high as they reach
      float high = roomAt(at.z, .5 + sign(at.x) * (.5 - .14 / roomWall)).a * ${n(TALL)};
      shut *= 1. - .34 * smoothstep(-.16, .14, high - up) * step(.06, high);
    }
    if (flat_ <= .5) shut *= (1. - .4 * roomFold(up, .38)) * (1. - .3 * roomFold(roomTop - at.y, .28));
    // The lamps are two long lines under the ceiling. The ceiling itself only gets what comes back up.
    vec3 lamp = vec3(1., .965, .9) * dimmer * mix(.5, 1., night); float from = vRoomLit.x;
    if (normal.y < -.5) { float line = (abs(at.x) - roomLamp) / .24; from = roomTop - at.y < .3 ? .5 + .42 * exp(-line * line) : .3; }
    vec3 light = lamp * (.13 + .84 * from) * shut;
    // Daylight: sky over the horizon, and half as much thrown back by the street below it.
    if (day > .01) {
    light += airRoomSky * (day * (1.75 * vRoomLit.y + .1) * shut);
    #ifdef AIR_LIT
      light += airRoomSun.rgb * (day * roomSun(at, normal, up));
    #endif
    }
    #ifdef AIR_LIT
      if (airFull > .5 && made > 1.5) {
        // What things are made of, from a small picture (grain). Its smaller copies are even, so it fades out before it is finer than the dots on the screen.
        if (made < 3.5) { vec4 g = texture2D(roomGrain, (made < 2.5 || flat_ > .6 ? at.xz : abs(normal.x) > .6 ? at.zy : at.xy) * ${n(1 / PATCH)}); albedo *= 2. * (made < 2.5 ? g.r : g.g); if (made > 2.5) albedo = mix(albedo, vec3(.022, .07, .42), g.b) + (1. - g.a) * .22; }
        float shine = 0.;
        vec3 eye = -normalize(vAir) * mat3(modelMatrix);
        if (made > 3.5 || made < 2.5) { float graze = 1. - max(dot(normal, eye), 0.); graze *= graze; graze *= graze * graze; shine = made > 3.5 ? .035 + .5 * graze : max(.17 * graze - .014, 0.); }
        if (shine > 0.) {
          vec3 seen = roomSee(at, reflect(-eye, normal), at.y - up, made > 3.5 ? .1 : .16, lamp, airRoomSky * (day * 2.2));
          return albedo * light + seen * (shine * (.35 + .65 * shut));
        }
      }
    #endif
    return albedo * light;
  }`;


/** What a pane shows of the room when it is dark outside: the lamps, the far side with its black panes, the floor and the seats. */
const PANE = /* glsl */`
  vec3 roomGlass(vec3 dimmer) {
    float dark = roomNight(vRoomDay); if (dark < .03) return vec3(0.);
    vec3 eye = -normalize(vAir) * mat3(modelMatrix), normal = normalize(vRoomN), way = reflect(-eye, normal), lamp = vec3(1., .965, .9) * dimmer;
    vec3 seen = roomSee(vRoom, way, roomFloor, .03, lamp, vec3(.01));
    if (airFull > .5) {
      float go = min(roomWall * 2. / max(abs(way.x), .05), 5.), hit = 0.;
      for (int i = 0; i < 6; i++) { vec3 q = vRoom + way * go * (float(i) + .6) / 6.; hit = max(hit, smoothstep(-.03, .05, roomAt(q.z, .5 + q.x / (2. * roomWall)).a * ${n(TALL)} - (q.y - roomFloor))); }
      seen = mix(seen, lamp * vec3(.1, .12, .17), hit);
    }
    float graze = 1. - abs(dot(normal, eye)); graze *= graze * graze;
    return seen * (dark * dark * (.045 + .34 * graze));
  }`;

const uniformsOf = (r: Room) => ({
  roomGrain: { value: r.grain?.() ?? grainMap() }, roomMap: { value: r.map }, roomBox: { value: new THREE.Vector4(r.wall, r.ceiling, r.lamp, r.floor) },
  roomSpan: { value: new THREE.Vector4(r.from, 1 / (r.to - r.from), 0, 1 / (r.ceiling - LOW)) }, roomSill: { value: new THREE.Vector2(...r.pane) },
});
/** The haze of the town (chunks.ts), for a room seen from down the street. In the colour of the horizon, whichever way: from inside there is next to none. */
const HAZE = /* glsl */`
  #ifdef USE_FOG
    float airOff = vFogDepth; gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(airHaze, airHaze * airHaze, airLinear), 1. - (1. - smoothstep(fogNear, fogFar, airOff)) * exp(-airOff * airMist));
  #endif`;
function inRoom(m: THREE.MeshBasicMaterial, room: Room, key: string, code: string, put: string, slow = false): THREE.MeshBasicMaterial {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniformsOf(room), sunlight);
    s.vertexShader = s.vertexShader.replace('#include <fog_pars_vertex>', `#include <fog_pars_vertex>\n${VERTEX_HEAD}${slow ? 'varying vec2 vRoomLit; attribute vec2 slow;\n' : ''}`).replace('#include <fog_vertex>', `#include <fog_vertex>\n${VERTEX}${slow ? '\nvRoomLit = slow;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', `#include <fog_pars_fragment>\n${SEEN}\n${ROOM}\n${code}`).replace('#include <opaque_fragment>', `outgoingLight = ${put};\n#include <opaque_fragment>`);
    s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', slow ? HAZE : '');
  };
  m.customProgramCacheKey = () => key; m.userData.room = room;
  return m;
}
/** A material for the inside of a section. The colours of its parts are in their corners, `mark` and the share of light they get in `uv`. */
export function roomy(room: Room): THREE.MeshBasicMaterial {
  return inRoom(Object.assign(new THREE.MeshBasicMaterial({ vertexColors: true }), { color: dimmer }), room, 'room', LIGHT, 'roomLit(vColor.rgb, diffuse)', true);
}
/** For the panes seen from inside, laid just within them: adds what they mirror. */
export function mirroring(room: Room): THREE.MeshBasicMaterial {
  return inRoom(Object.assign(new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), { color: dimmer }), room, 'room glass', PANE, 'roomGlass(diffuse)');
}

/** People on board, whose material (stops/people.ts) has their clothes in `vCloth`, already a little darker below: lit by the lamps, and by day from the windows on both sides. */
export function aboard(m: THREE.Material): THREE.Material {
  const own = m.clone(); own.defines = { ...m.defines }; // clone() leaves those out
  own.onBeforeCompile = (s, r) => {
    m.onBeforeCompile(s, r);
    s.uniforms.roomDimmer = { value: dimmer };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSelf;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvSelf = vec3(transformed.y, length(vUp.xz), vUp.y);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSelf; uniform vec3 roomDimmer;')
      .replace('#include <fog_pars_fragment>', `#include <fog_pars_fragment>\n${DAY}`)
      .replace('diffuseColor.rgb = vCloth;', `{
        float day = roomDay(vSelf.x + .9), high = smoothstep(0., 1.3, vSelf.x);
        diffuseColor.rgb = vCloth * ((.62 + .38 * high) * (vec3(1., .965, .9) * roomDimmer * mix(.55, .96, 1. - day * (1. - airNight)) + airRoomSky * (day * (.2 + .3 * vSelf.y + .1 * vSelf.z))));
      }`);
  };
  own.customProgramCacheKey = () => 'room people';
  return own;
}

/** Outside parts of which some faces belong to the room: doors from behind, the folds between two sections. Those get lamplight besides the light of the town. `inner` is shader code, true for a corner (`position`, `normal`) in there. */
export function litWithin<M extends THREE.Material>(m: M, inner: string, back = false): M {
  m.onBeforeCompile = (s) => {
    s.uniforms.roomDimmer = { value: dimmer };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWithin;').replace('#include <fog_vertex>', `#include <fog_vertex>\nvWithin = vec2(${inner} ? 1. : 0., position.y);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vWithin; uniform vec3 roomDimmer;').replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
      #ifdef USE_FOG
        if (vWithin.x > .5${back ? ' || !gl_FrontFacing' : ''}) {
          float night = 1. - (1. - airBelow) * (1. - airNight);
          // From inside only a part of the sky and the street is seen.
          irradiance = irradiance * .28 + vec3(1., .965, .9) * roomDimmer * (3.1416 * mix(.36, .5, night) * (.45 + .55 * smoothstep(.3, 2.3, vWithin.y)));
          reflectedLight.directDiffuse *= .1; reflectedLight.directSpecular *= .1; // the roof keeps the sun off
        }
      #endif`);
  };
  m.customProgramCacheKey = () => `within ${inner} ${back}`;
  return m;
}
