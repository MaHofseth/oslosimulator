/** Rain and snow on the cab's windows, and the wiper that takes it off again. */
import * as THREE from 'three';
import type { Weather } from '../../sim/tram';
import { glassGeometry, within } from './model';
import { ARM, DOWN, GAP, HINGE, SWING, UP, tip } from './wiper';

/** The glass remembers in this many steps from left to right when the wiper last went by. */
const BINS = 64;
/** Points along each arm and along the blade. */
const ARMS = 10, BLADE = 16;
/** Seconds for one sweep there and back, and the wait before the next: off, interval, slow, fast. */
const MODES = [[2, 0], [2, 4], [2, 0], [1.1, 0]];

export class Glass {
  readonly group = new THREE.Group();
  /** Position of the switch: 0 off, 1 interval, 2 slow, 3 fast. */
  mode = 0;
  /** Heated windows keep the mist away. */
  heated = false;
  private readonly blade = new THREE.BufferGeometry();
  private readonly panes: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly last = new Float32Array(BINS).fill(-1e3);
  private phase = 0;
  private wait = 0;
  private sweeps = 0;
  private drawn = NaN;
  private weather?: Weather;

  constructor() {
    this.panes = new THREE.Mesh(glassGeometry(), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, last: { value: this.last }, snow: { value: 0 }, wet: { value: 0 }, mist: { value: 0 } },
      vertexShader: 'varying vec2 p; void main(){ p = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `
        uniform float t, snow, wet, mist, last[${BINS}]; varying vec2 p;
        vec3 hash(vec3 q){ q = fract(q * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }
        float wiped(){ // when the wiper last went over this place
          if (abs(p.x) > 1.) return -1e3;
          float a = asin(p.x / ${ARM}), off = p.y - ${HINGE} - ${ARM} * cos(a);
          if (off > ${UP} || off < -${DOWN}) return -1e3;
          return last[int(clamp(a / ${2 * SWING} + .5, 0., 1.) * ${BINS - 1}.)];
        }
        void main(){
          float w = wiped(), dark = 0., a = 0.; vec3 c = vec3(0.);
          for (int k = 0; k < 2; k++) {
            float size = (k == 0 ? .017 : .031) * (1. + .5 * snow);
            vec2 g = p / size, id = floor(g), f = fract(g); vec3 h = hash(vec3(id, float(k) * 17. + 3.));
            float life = 5. + 9. * h.z, n = floor(t / life + h.x), born = (n - h.x) * life; // a drop falls here now and then
            vec3 q = hash(vec3(id + 7., n + float(k) * 31.));
            if (q.z > wet || (w > born && w > -1e2)) continue;
            vec2 d = (f - .5 - (q.xy - .5) * .5) * size; float r = size * (.06 + .09 * h.y) * (1. + .5 * snow);
            float m = smoothstep(r, r * .55, length(d * vec2(1., 1. - .25 * (1. - snow))));
            // A drop shows the sky at its foot and the street at its top, upside down.
            vec3 drop = mix(mix(vec3(.22, .26, .3), vec3(.86, .9, .94), clamp(.5 - d.y / r * .6, 0., 1.)), vec3(.96), snow);
            c = mix(c, drop, m); a = max(a, m * mix(.45, .6, snow));
          }
          float edge = abs(p.x) > 1.2 ? smoothstep(.5, 0., p.y - 1.25) : smoothstep(.35, 0., p.y - 1.25) + smoothstep(.22, 0., 1. - abs(p.x));
          float m = mist * clamp(edge, 0., 1.) * .5;
          c = mix(c, vec3(.82, .86, .88), m * (1. - a)); a = max(a, m);
          if (a < .01) discard;
          gl_FragColor = vec4(c, a);
        }`,
    }));
    this.panes.renderOrder = 3;
    this.blade.setAttribute('position', new THREE.BufferAttribute(new Float32Array((ARMS * 2 + BLADE + 2) * 2 * 3), 3));
    const index: number[] = [];
    for (const [from, n] of [[0, ARMS - 1], [ARMS * 2, ARMS - 1], [ARMS * 4, BLADE - 1], [ARMS * 4 + BLADE * 2, 1]]) for (let i = 0; i < n; i++) { const a = from + i * 2; index.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    this.blade.setIndex(index);
    const wiper = new THREE.Mesh(this.blade, new THREE.MeshBasicMaterial({ color: '#15181a', side: THREE.DoubleSide }));
    wiper.frustumCulled = false;
    this.group.add(this.panes, wiper);
  }

  /** Washer: more water on the glass, then three sweeps and one more. */
  wash(): void { this.sweeps = Math.max(this.sweeps, 4); }

  update(weather: Weather, dt: number): void {
    const u = this.panes.material.uniforms;
    if (weather !== this.weather) {
      this.weather = weather;
      this.mode = { clear: 0, rain: 2, snow: 1 }[weather]; // as the driver would have set it
      u.snow.value = weather === 'snow' ? 1 : 0;
    }
    const spray = this.sweeps > 1 ? 0.85 : 0, falling = weather === 'clear' ? 0 : weather === 'rain' ? 0.45 : 0.3;
    u.wet.value += (Math.max(spray, falling) - u.wet.value) * Math.min(1, dt * 2);
    u.mist.value += ((falling && !this.heated ? 1 : 0) - u.mist.value) * Math.min(1, dt * 0.4);
    u.t.value += dt;
    this.panes.visible = u.wet.value > 0.01 || u.mist.value > 0.01;

    const [time, pause] = this.sweeps ? MODES[3] : MODES[this.mode], moving = this.phase > 0 || this.sweeps > 0 || (this.mode > 0 && this.wait <= 0);
    this.wait -= dt;
    if (moving) {
      const before = this.angle;
      this.phase += dt / time;
      if (this.phase >= 1) { this.phase = this.mode && !pause ? this.phase - 1 : 0; this.wait = pause; this.sweeps = Math.max(0, this.sweeps - 1); }
      const [a, b] = [before, this.angle].sort((x, y) => x - y).map((v) => (v / SWING / 2 + 0.5) * (BINS - 1));
      for (let i = Math.max(0, Math.floor(a)); i <= Math.min(BINS - 1, Math.ceil(b)); i++) this.last[i] = u.t.value;
    }
    if (this.angle !== this.drawn) this.lay((this.drawn = this.angle));
  }

  private get angle(): number { return -SWING * Math.cos(this.phase * Math.PI * 2); }

  /** Lays the two arms, the blade and the piece that joins them along the curved glass. */
  private lay(angle: number): void {
    const a = this.blade.attributes.position as THREE.BufferAttribute, [s, y] = tip(angle), [c, d] = [Math.cos(angle), Math.sin(angle)];
    let i = 0;
    const put = (s: number, y: number, out: number) => { const v = within(s, y, out); a.setXYZ(i++, v.x, v.y, v.z); };
    for (const side of [-GAP, GAP]) for (let k = 0; k < ARMS; k++) {
      const t = k / (ARMS - 1), w = 0.013 - 0.004 * t;
      for (const e of [-w, w]) put(side + s * t + c * e, HINGE + (y - HINGE) * t - d * e, -0.04);
    }
    for (let k = 0; k < BLADE; k++) { const t = k / (BLADE - 1), w = 0.004 + 0.006 * Math.sin(t * Math.PI); for (const e of [-w, w]) put(s + e, y - DOWN + t * (UP + DOWN), -0.028); }
    for (const e of [-GAP - 0.014, GAP + 0.014]) for (const h of [-0.013, 0.013]) put(s + e, y + h, -0.042);
    a.needsUpdate = true;
  }
}
