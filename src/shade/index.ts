import * as THREE from 'three';
import type { Weather } from '../sim/tram';
import { airAt, CLOUDS, isSmall, Pace, RIPPLES, ROUND, WIND, within } from './air';
import { DOME, FIELDS, patch } from './chunks';
import { SIZE, weatherMap } from './noise';

/** The numbers every shader reads: one array for all materials, as three.js copies colours and vectors for each material but not this. */
const air = new Float32Array(FIELDS * 4), map = new THREE.DataTexture(weatherMap(), SIZE, SIZE);
map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter;
map.generateMipmaps = true; map.needsUpdate = true;
map.clone = () => map; // the same for everybody, too
const uniforms = { air: { value: air }, airMap: { value: map } };
const missed = patch(THREE.ShaderChunk as unknown as Record<string, string>);
if (missed.length) console.warn('Air and light stay plain, as three.js has changed:', missed);
for (const { uniforms: own } of Object.values(THREE.ShaderLib)) if ('fogColor' in own) Object.assign(own, uniforms);
Object.assign(THREE.UniformsLib.fog, uniforms); // for shaders written from scratch

/** 0 by day, 0.5 in the evening, 1 at night: for lamps and windows. A uniform as it is, and `airNight` in every shader with fog. Set it through Sky.setTime. */
export const dark = { value: 0 };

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
  private readonly lamp = new THREE.Vector3(); private power = 0;
  private time = 0; private readonly drift = [0, 0];

  constructor(scene: THREE.Scene) {
    const { sun, dome } = { sun: this.sun, dome: new THREE.Mesh(new THREE.SphereGeometry(2000, 24, 12), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, toneMapped: false, vertexShader: DOME.vertex, fragmentShader: DOME.fragment,
      uniforms: { ...uniforms, airCloud: this.cloud, airCloudShade: this.cloudShade, airStars: this.stars },
    })) };
    this.dome = dome; dome.frustumCulled = false; dome.renderOrder = 1e3; // after all that is solid, so that only the sky that shows costs anything
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 420 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
    scene.fog = this.fog;
    scene.add(dome, this.fill, sun, sun.target);
    this.simple = isSmall(innerWidth, innerHeight, matchMedia('(pointer: coarse)').matches);
    const eye = new THREE.Vector3();
    // Whoever looks, the window or a mirror: what depends on where they are is worked out just before.
    scene.onBeforeRender = (renderer, _scene, camera, target) => {
      renderer.toneMappingExposure = this.exposure;
      eye.setFromMatrixPosition(camera.matrixWorld);
      air[3] = target ? 1 : 0;
      air[20] = within(eye.x - this.drift[0], CLOUDS); air[21] = within(eye.z - this.drift[1], CLOUDS);
      air[32] = this.lamp.x - eye.x; air[33] = this.lamp.y - eye.y; air[34] = this.lamp.z - eye.z; air[35] = this.power;
      air[22] = within(eye.x, RIPPLES); air[23] = within(eye.z, RIPPLES);
    };
  }

  /** Without cloud shadows, puddles and the reflections in rough things. */
  get simple(): boolean { return !air[15]; }
  set simple(on: boolean) { air[15] = on ? 0 : 1; }

  setWeather(w: Weather): void { this.weather = w; this.light(); }
  /** The time of day, from 0 by day over 0.5 in the evening to 1 at night. May change all the time. */
  setTime(to: number): void { dark.value = Math.min(1, Math.max(0, to)); this.light(); }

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
    air[7] = a.mist; air[11] = a.shade; air[19] = a.sheen; air[25] = a.wet; air[27] = a.rim;
    air.set([a.clear, a.soft, a.clouds, dark.value], 28);
    asShown(this.cloud.value, a.cloud); asShown(this.cloudShade.value, a.cloudShade);
    this.stars.value = a.stars; this.exposure = a.exposure;
    Object.assign(this.fog, { near: a.fog[0], far: a.fog[1] }).color.set(a.haze);
    sun.intensity = a.sun; sun.color.set(a.sunlight);
    fill.intensity = a.fill; fill.color.set(a.above); fill.groundColor.set(a.below);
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
    // Snap the shadow area to whole metres so shadow edges do not shimmer as it follows the tram.
    this.sun.target.position.set(Math.round(at.x), Math.round(at.y), Math.round(at.z));
    this.sun.position.copy(this.sun.target.position).add(this.from);
  }
}
/** A colour as on the screen, kept as it is. */
function asShown(c: THREE.Color, color: string): void { c.setStyle(color, THREE.LinearSRGBColorSpace); }
