/** Rain and snow on the cab's windows, and the wiper that takes it off again. */
import * as THREE from 'three';
import type { Weather } from '../../sim/tram';
import { glassGeometry, within } from './model';

/** The wiper is hinged at the lower right of the windscreen, stands upright when parked, and sweeps to the left. */
const HINGE = { s: 0.985, y: 1.2 }, REACH = 1.4, SWEEP = 1.36, BINS = 48;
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
  private drawn = -1;
  private weather?: Weather;

  constructor() {
    this.panes = new THREE.Mesh(glassGeometry(), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, last: { value: this.last }, snow: { value: 0 }, wet: { value: 0 }, mist: { value: 0 } },
      vertexShader: 'varying vec2 p; void main(){ p = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `
        uniform float t, snow, wet, mist, last[${BINS}]; varying vec2 p;
        vec3 hash(vec3 q){ q = fract(q * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }
        float wiped(){ // when the wiper last went over this place
          vec2 d = vec2(${HINGE.s} - p.x, p.y - ${HINGE.y}); float r = length(d), a = atan(d.x, d.y) / ${SWEEP};
          if (abs(p.x) > 1.05 || r < .36 || r > ${REACH} || a < 0. || a > 1.) return -1e3;
          return last[int(a * ${BINS - 1}.)];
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
    this.blade.setAttribute('position', new THREE.BufferAttribute(new Float32Array((9 + 15) * 2 * 3), 3));
    const index: number[] = [];
    for (const [from, n] of [[0, 8], [18, 14]]) for (let i = 0; i < n; i++) { const a = from + i * 2; index.push(a, a + 1, a + 3, a, a + 3, a + 2); }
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
      const [a, b] = [before, this.angle].sort((x, y) => x - y).map((v) => (v / SWEEP) * (BINS - 1));
      for (let i = Math.max(0, Math.floor(a)); i <= Math.min(BINS - 1, Math.ceil(b)); i++) this.last[i] = u.t.value;
    }
    if (this.angle !== this.drawn) this.lay((this.drawn = this.angle));
  }

  private get angle(): number { return (SWEEP / 2) * (1 - Math.cos(this.phase * Math.PI * 2)); }

  /** Lays the arm and the blade along the curved glass. */
  private lay(angle: number): void {
    const a = this.blade.attributes.position as THREE.BufferAttribute, [x, y] = [-Math.sin(angle), Math.cos(angle)];
    const put = (i: number, r: number, side: number) => { const v = within(HINGE.s + x * r - y * side, HINGE.y + y * r + x * -side, -0.028); a.setXYZ(i, v.x, v.y, v.z); };
    for (let i = 0; i <= 8; i++) { const r = (i / 8) * 0.88, w = 0.013 - 0.006 * (i / 8), off = 0.02 * (1 - i / 8); put(i * 2, r, off - w); put(i * 2 + 1, r, off + w); }
    for (let i = 0; i <= 14; i++) { const r = 0.36 + (i / 14) * (REACH - 0.36); put(18 + i * 2, r, -0.006); put(19 + i * 2, r, 0.006); }
    a.needsUpdate = true;
  }
}
