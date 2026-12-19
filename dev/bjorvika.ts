// Bench for src/world/areas/bjorvika.ts, in map coordinates (x east, z south, metres) with the real streets and terrain around.
// In the console: await city(); view(x, z, height above ground, lookX, lookZ, lookY, fov); weather('snow').
import * as THREE from 'three';
import type { NetworkData } from '../src/map';
import type { Weather } from '../src/sim/tram';
import { Bjorvika } from '../src/world/areas/bjorvika';
import { World } from '../src/world/world';

const SKY: Record<Weather, { haze: string; top: string; fog: [number, number]; sun: number; fill: number }> = {
  clear: { haze: '#cfdde6', top: '#4f8fc9', fog: [180, 900], sun: 2.6, fill: 1.5 }, rain: { haze: '#98a4ab', top: '#6f7d87', fog: [60, 480], sun: 0.5, fill: 1.7 }, snow: { haze: '#cdd5db', top: '#aab5be', fog: [40, 330], sun: 0.7, fill: 1.9 },
};
const net: NetworkData = await (await fetch('/map/network.json')).json();
const started = performance.now(), area = new Bjorvika(net), took = performance.now() - started;
const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas')!, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.15, 2500);
const fill = new THREE.HemisphereLight('#dfeaf2', '#8a8276', 1), sun = new THREE.DirectionalLight('#fff1da', 1);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 420 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
scene.fog = new THREE.Fog('#fff', 1, 2);
const sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 24, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { haze: { value: new THREE.Color() }, zenith: { value: new THREE.Color() } },
  vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'varying vec3 d; uniform vec3 haze, zenith; void main(){ gl_FragColor = vec4(mix(haze, zenith, smoothstep(0., .55, d.y)), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
}));
scene.add(sky, fill, sun, sun.target, area.group);
let world: World | undefined;

function render(): string {
  world?.update(camera.position, 0.016);
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  area.update(camera.position); sky.position.copy(camera.position);
  renderer.render(scene, camera);
  const own = { draws: 0, triangles: 0 };
  area.group.traverseVisible((o) => { if (o instanceof THREE.Mesh) { own.draws++; own.triangles += o.geometry.index!.count / 3; } });
  const text = `${own.draws} draws, ${own.triangles} triangles in Bjørvika; ${renderer.info.render.calls} draws in all; built in ${took.toFixed(0)} ms`;
  document.querySelector('#info')!.textContent = text;
  return text;
}
const bench = {
  view(x: number, z: number, up: number, lx: number, lz: number, ly: number, fov = 62): string {
    const g = world?.height(x, z) ?? 4;
    camera.position.set(x, Math.max(g, 0.3) + up, z); camera.fov = fov; camera.lookAt(lx, ly, lz);
    // As in the game, shadows cover 180 m around the point of interest.
    sun.target.position.set(lx, 3, lz); sun.position.set(lx - 90, 143, lz + 120);
    return render();
  },
  weather(w: Weather): string {
    const s = SKY[w];
    Object.assign(scene.fog as THREE.Fog, { near: s.fog[0], far: s.fog[1] }).color.set(s.haze);
    const u = (sky.material as THREE.ShaderMaterial).uniforms; u.haze.value.set(s.haze); u.zenith.value.set(s.top);
    sun.intensity = s.sun; fill.intensity = s.fill;
    world?.setWeather(w); area.setWeather(w);
    return render();
  },
  /** Loads the streets around a point. */
  async city(x = 1560, z = 1130): Promise<string> {
    if (!world) { world = new World(net, { anisotropy: 8, baseUrl: '/' }); scene.add(world.group); }
    world.update(new THREE.Vector3(x, 10, z), 0.016);
    await world.ready(x, z);
    return render();
  },
  area, scene, camera, renderer, THREE,
};
Object.assign(window, bench);
addEventListener('resize', render);
bench.weather('clear');
bench.view(1570, 1180, 3, 1680, 1130, 25);
