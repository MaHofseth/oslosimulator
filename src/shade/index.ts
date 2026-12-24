import * as THREE from 'three';
import type { Weather } from '../sim/tram';
import { airAt, CLOUDS, isSmall, Pace, RIPPLES, ROUND, WIND, within } from './air';
import { DOME, FIELDS, patch } from './chunks';
import { sunlight } from './cabin';
import { atDusk, dark, darken } from './dark';
import { SIZE, weatherMap } from './noise';
import { Glows } from './glows';
import { nookMap, WIDE } from './nooks';
import { GLOW, LAMP, lamps, moving, POOL, Rows } from './lamps';
import { ACROSS, Pools } from './pools';
import { Posts } from './posts';
import { Roofs, SPAN } from './roofs';

/** The numbers every shader reads: one array for all materials, as three.js copies colours and vectors for each material but not this. */
const air = new Float32Array(FIELDS * 4), map = new THREE.DataTexture(weatherMap(), SIZE, SIZE);
map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter;
map.generateMipmaps = true; map.needsUpdate = true;
map.clone = () => map; // the same for everybody, too
const pools = new Pools(), roofs = new Roofs(), uniforms = { air: { value: air }, airMap: { value: map }, airPools: { value: pools.target.texture }, airRoofs: { value: roofs.texture }, airNooks: { value: nookMap.texture } };
const missed = patch(THREE.ShaderChunk as unknown as Record<string, string>);
if (missed.length) console.warn('Air and light stay plain, as three.js has changed:', missed);
for (const { uniforms: own } of Object.values(THREE.ShaderLib)) if ('fogColor' in own) Object.assign(own, uniforms);
Object.assign(THREE.UniformsLib.fog, uniforms); // for shaders written from scratch

export { atDusk, dark };

/** How bright the ground is right under a street lamp. */
const POWER = 6;
const dye = new THREE.Color();
/** A colour as on the screen, into three numbers. */
function put(at: number, color: string): void { dye.set(color).getRGB(dye, THREE.SRGBColorSpace); air[at] = dye.r; air[at + 1] = dye.g; air[at + 2] = dye.b; }

/**
 * The sky, the light and the air of the whole town. Importing this file changes the shaders of all materials with fog, so it
 * has to be in place before the first picture. See chunks.ts for what each effect does.
 */
export class Sky {
  readonly sun = new THREE.DirectionalLight('#fff', 1);
  private readonly fill = new THREE.HemisphereLight('#fff', '#fff', 1);
  private readonly fog = new THREE.Fog('#fff', 1, 2);
  private readonly dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private readonly cloud = { value: new THREE.Color() }; private readonly cloudShade = { value: new THREE.Color() };
  private readonly stars = { value: 0 };
  private readonly pace = new Pace(); private readonly from = new THREE.Vector3();
  private weather: Weather = 'clear'; private exposure = 1;
  /** How many times as far as at Medium the world is drawn (src/reach.ts): the fog, the haze and the sky go with it. */
  private reach = 1;
  private readonly lamp = new THREE.Vector3(); private power = 0;
  private time = 0; private readonly drift = [0, 0];
  /** All lamps but the headlights of what the player drives: what they throw, how they look, and their posts. */
  private readonly glows = new Glows(); private readonly posts = new Posts();
  private readonly near = { pools: new Rows(POOL, 1024), glows: new Rows(GLOW, 1024), posts: new Rows(LAMP, 256), hung: new Rows(LAMP, 256) };
  private readonly gathered = new THREE.Vector3(Infinity, 0, 0); private version = -1; private wait = 0;
  private readonly eye = new THREE.Vector3(); private fresh = false;

  constructor(scene: THREE.Scene) {
    const { sun, dome } = { sun: this.sun, dome: new THREE.Mesh(new THREE.SphereGeometry(2000, 24, 12), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, toneMapped: false, vertexShader: DOME.vertex, fragmentShader: DOME.fragment,
      uniforms: { ...uniforms, airCloud: this.cloud, airCloudShade: this.cloudShade, airStars: this.stars },
    })) };
    this.dome = dome; dome.frustumCulled = false; dome.renderOrder = 1e3; // after all that is solid, so that only the sky that shows costs anything
    sun.castShadow = true; sunlight.airShadeAt.value = sun.shadow.matrix;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 420 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
    scene.fog = this.fog;
    scene.add(dome, this.fill, sun, sun.target, this.glows.group, this.posts.group);
    this.simple = isSmall(innerWidth, innerHeight, matchMedia('(pointer: coarse)').matches);
    const eye = new THREE.Vector3();
    // Whoever looks, the window or a mirror: what depends on where they are is worked out just before.
    scene.onBeforeRender = (renderer, _scene, camera, target) => {
      renderer.toneMappingExposure = this.exposure;
      if (this.fresh) { this.fresh = false; pools.render(renderer, this.eye, dark.value, moving.pools); moving.clear(); }
      eye.setFromMatrixPosition(camera.matrixWorld);
      air[3] = target ? 1 : 0;
      air[20] = within(eye.x - this.drift[0], CLOUDS); air[21] = within(eye.z - this.drift[1], CLOUDS);
      air[32] = this.lamp.x - eye.x; air[33] = this.lamp.y - eye.y; air[34] = this.lamp.z - eye.z; air[35] = this.power;
      air[40] = (eye.x - pools.middle.x) / ACROSS + 0.5; air[41] = (eye.z - pools.middle.z) / ACROSS + 0.5; air[42] = pools.middle.y - eye.y;
      air[44] = within(eye.x, SPAN); air[45] = within(eye.z, SPAN); air[46] = eye.y;
      air[48] = (eye.x - nookMap.middle.x) / WIDE + 0.5; air[49] = (eye.z - nookMap.middle.z) / WIDE + 0.5; air[51] = nookMap.middle.x < Infinity ? 1 : 0;
      sunlight.airShadeMap.value = sun.shadow.map?.depthTexture ?? null;
      air[22] = within(eye.x, RIPPLES); air[23] = within(eye.z, RIPPLES);
    };
  }

  /**
   * Lights another scene like a studio, whatever the weather and the time out in town. The shaders read the same numbers for
   * both, so they are lent out for as long as that scene is being drawn. `from` is where the light comes from, and `reach` how
   * far from the middle it throws shadows, metres.
   */
  static studio(scene: THREE.Scene, backdrop: string): { from(x: number, y: number, z: number, reach?: number): void } {
    const sun = new THREE.DirectionalLight('#fff3e2', 3), fill = new THREE.HemisphereLight('#cfe2f2', '#59656c', 1.5), way = new THREE.Vector3(), own = new Float32Array(air.length), kept = new Float32Array(air.length);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
    Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 5, far: 90 });
    scene.fog = new THREE.Fog(backdrop, 1e5, 2e5); // none to be seen, but with it the shaders are those of the town
    scene.add(sun, sun.target, fill);
    const ink = (at: number, color: string) => { dye.set(color).getRGB(dye, THREE.SRGBColorSpace); own[at] = dye.r; own[at + 1] = dye.g; own[at + 2] = dye.b; };
    ink(0, '#8fb0c6'); ink(4, '#2b4657'); ink(8, '#2a2419'); ink(16, backdrop);
    own.set([0.62, 0.78, 0.92, 0, 0.9, 0.78, 0.6, 1], 52); own[19] = 1; own[27] = 1.2; own[28] = 1; own[29] = 1; // sheen and rim, and not a cloud
    scene.onBeforeRender = (renderer) => { kept.set(air); own[15] = air[15]; air.set(own); renderer.toneMappingExposure = 1; };
    scene.onAfterRender = () => air.set(kept);
    return {
      from(x, y, z, reach = 21) {
        way.set(x, y, z).normalize().toArray(own, 12); sun.position.copy(way).multiplyScalar(24 + reach);
        const eye = sun.shadow.camera;
        if (eye.right !== reach) { Object.assign(eye, { left: -reach, right: reach, top: reach, bottom: -reach, far: 48 + reach * 2 }); eye.updateProjectionMatrix(); }
      },
    };
  }

  /** Without cloud shadows, puddles and the reflections in rough things. */
  get simple(): boolean { return !air[15]; }
  set simple(on: boolean) { air[15] = on ? 0 : 1; }

  setWeather(w: Weather): void { this.weather = w; this.light(); }
  /** `scale` as in src/reach.ts, and `dome` how far off the sky is drawn, which must be nearer than the camera's far plane. */
  setReach(scale: number, dome: number): void { this.reach = scale; this.dome.scale.setScalar(dome / 2000); this.light(); }
  /** The time of day, from 0 by day over 0.5 in the evening to 1 at night. May change all the time. */
  setTime(to: number): void { darken(moving.dark = Math.min(1, Math.max(0, to))); this.light(); }

  /** Headlights: the middle of the front at street level, which way it faces, and how strong, 0 for off. They only show in the dark. */
  beam(at: { x: number; y: number; z: number; dx: number; dz: number }, strength: number): void {
    this.lamp.set(at.x, at.y + 1.1, at.z); this.power = strength * 7 * dark.value;
    const dip = -0.045, l = Math.hypot(at.dx, dip, at.dz) || 1;
    air[36] = at.dx / l; air[37] = dip / l; air[38] = at.dz / l;
  }

  /** All light comes from here. */
  private light(): void {
    const a = airAt(this.weather, dark.value), { from, sun, fill } = this;
    from.set(...a.from).normalize().toArray(air, 12);
    from.multiplyScalar(205); // the shadows' camera sees from 10 to 420 m
    put(0, a.haze); put(4, a.zenith); put(8, a.glow); put(16, a.ground);
    air[7] = a.mist / this.reach; air[11] = a.shade; air[19] = a.sheen; air[25] = a.wet; air[27] = a.rim;
    air.set([a.clear, a.soft, a.clouds, dark.value], 28);
    asShown(this.cloud.value, a.cloud); asShown(this.cloudShade.value, a.cloudShade);
    this.stars.value = a.stars; this.exposure = a.exposure;
    Object.assign(this.fog, { near: a.fog[0] * this.reach, far: a.fog[1] * this.reach }).color.set(a.haze);
    sun.shadow.radius = this.weather === 'clear' ? 1 : 5; // no edges under a grey sky
    sun.intensity = a.sun; sun.color.set(a.sunlight);
    fill.intensity = a.fill; fill.color.set(a.above); fill.groundColor.set(a.below);
    // Inside vehicles: little of the sky is left at night, and the moon does not show against the lamps.
    const day = 1 - 0.85 * dark.value, late = Math.max(0, 1 - Math.max(0, dark.value - 0.5) * 4), k = a.sun * 0.44 * late;
    air.set([fill.color.r * a.fill * day, fill.color.g * a.fill * day, fill.color.b * a.fill * day, 0, sun.color.r * k, sun.color.g * k, sun.color.b * k, k > 0.002 ? 1 : 0], 52);
  }

  /**
   * Call once a picture. `at` is what the shadows are drawn round, `inside` how many metres round the eyes belong to a room or a
   * vehicle, where neither rain nor the sky's reflection comes in, and `took` how long the last picture took, in seconds.
   */
  update(camera: THREE.Vector3, at: { x: number; y: number; z: number }, dt: number, inside = 0, took = 0): void {
    this.time = (this.time + dt) % ROUND;
    for (const i of [0, 1]) this.drift[i] = (this.drift[i] + WIND[i] * dt) % CLOUDS;
    air[24] = this.time; air[26] = inside;
    if (!this.simple && this.pace.tick(took)) this.simple = true;
    this.dome.position.copy(camera);
    this.lamplight(camera); nookMap.update(camera.x, camera.z);
    if (this.weather !== 'clear') roofs.update(camera.x, camera.z);
    air[47] = this.weather === 'clear' || !roofs.any ? 0 : this.weather === 'rain' ? 1 : 2;
    // Snap the shadow area to whole metres so shadow edges do not shimmer as it follows the tram.
    this.sun.target.position.set(Math.round(at.x), Math.round(at.y), Math.round(at.z));
    this.sun.position.copy(this.sun.target.position).add(this.from);
  }

  /** Lamps near and far, once a picture. By day there is nothing to do. */
  private lamplight(eye: THREE.Vector3): void {
    const on = dark.value > 0.02; this.eye.copy(eye); this.posts.group.visible = dark.value > 0.05;
    this.fresh = on && !this.simple; air[43] = this.fresh ? POWER * Math.min(1, dark.value * 1.6) : 0;
    this.wait--;
    const moved = this.gathered.distanceTo(eye);
    if (on && (moved > 150 || (this.wait < 0 && (moved > 35 || this.version !== lamps.version)))) {
      this.wait = 20; this.gathered.copy(eye); this.version = lamps.version;
      lamps.gather(eye.x, eye.z, ACROSS * 0.47 + 36, this.fog.far, 260, this.near);
      pools.set(this.near.pools); this.glows.set(this.near.glows); this.posts.set(this.near.posts, this.near.hung);
    }
    this.glows.update(dark.value, this.fog.far, this.weather === 'clear' ? 0 : 1, moving.glows);
    if (!this.fresh) moving.clear();
  }
}
/** Rain and snow: after dark they are seen where lamps and headlights shine on them, and hardly anywhere else. */
export function falling<M extends THREE.Material>(m: M): M {
  m.onBeforeCompile = (s) => {
    s.uniforms.fallAir = uniforms.air; s.uniforms.fallPools = uniforms.airPools;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec4 fallAir[${FIELDS}]; uniform sampler2D fallPools; varying float vFall;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vec3 fallAt = (modelMatrix * vec4(transformed, 1.)).xyz - cameraPosition, fallTo = fallAt - fallAir[8].xyz; float fallOff = length(fallTo);
      float fallLit = .1 + .5 * smoothstep(.8, .98, dot(fallTo, fallAir[9].xyz) / fallOff) * min(fallAir[8].w, 5.) / (1. + fallOff * fallOff * .02);
      if (fallAir[10].w > 0.) fallLit += .7 * min(texture2D(fallPools, fallAt.xz * ${(1 / ACROSS).toFixed(6)} + fallAir[10].xy).r, 1.2);
      vFall = mix(1., min(fallLit, 1.2), fallAir[7].w);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFall;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vFall;');
  };
  m.customProgramCacheKey = () => 'falling';
  return m;
}
/** A colour as on the screen, kept as it is. */
function asShown(c: THREE.Color, color: string): void { c.setStyle(color, THREE.LinearSRGBColorSpace); }
