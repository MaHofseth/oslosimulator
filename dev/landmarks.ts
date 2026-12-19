// Bench for src/world/landmarks.ts. Pick a building with ?site=stortinget or site('nationaltheatret').
// In the console: view(u, v, height, lookU, lookV, lookY, fov), weather('snow'). await city() puts the real streets and terrain around it.
// u runs along the main front from its left corner, v into the building, both in metres.
import * as THREE from 'three';
import type { NetworkData } from '../src/map';
import type { Weather } from '../src/sim/tram';
import { Landmarks } from '../src/world/landmarks';

// OSM way 24900009 in the local frame. Used only until public/map/network.json has the landmark.
const FOOTPRINT = [272.92, 743.47, 294, 698.14, 292.92, 697.64, 306.55, 668.32, 320.98, 675.01, 312.43, 693.53, 316.5, 695.42, 320.58, 697.33, 324.36, 699.09, 326.18, 699.93, 330.73, 702.04, 340.85, 706.71, 349.41, 688.26, 355.33, 691, 357.68, 692.09, 363.8, 694.93, 350.2, 724.19, 349.13, 723.7, 328.05, 769.03];
interface Site { ground: number[][]; rails: [u0: number, v0: number, u1: number, v1: number]; look: [number, number, number]; from: [number, number, number] }
const SITES: Record<string, Site> = {
  // Kartverket spot heights (v, height), averaged across the front; enough ground to stand the model on.
  radhuset: { ground: [[-200, 2.5], [-30, 3.2], [-15, 3.3], [-9, 3.8], [0, 4], [30, 5.2], [60, 6.3], [90, 7.4], [118, 7.7], [142, 7], [300, 8]], rails: [-170, -25.5, 230, -25.5], look: [30, 0, 22], from: [30, -75, 5.4] },
  stortinget: { ground: [[-200, 8], [-40, 8.8], [-15, 9], [0, 9.6], [20, 10.8], [45, 12], [70, 13.4], [200, 14]], rails: [66.5, -150, 66.5, 150], look: [31, 5, 19], from: [31, -45, 10.5] },
  nationaltheatret: { ground: [[-200, 6.5], [-12, 6.8], [17, 7.2], [57, 7.8], [89, 8.7], [117, 9.5], [300, 11]], rails: [-6, -150, -6, 200], look: [21, 5, 17], from: [21, -45, 8.5] },
};
const SKY: Record<Weather, { haze: string; top: string; fog: [number, number]; sun: number; fill: number }> = {
  clear: { haze: '#cfdde6', top: '#4f8fc9', fog: [180, 900], sun: 2.6, fill: 1.5 }, rain: { haze: '#98a4ab', top: '#6f7d87', fog: [60, 480], sun: 0.5, fill: 1.7 }, snow: { haze: '#cdd5db', top: '#aab5be', fog: [40, 330], sun: 0.7, fill: 1.9 },
};

let net: Partial<NetworkData> = {};
try { net = await (await fetch('/map/network.json')).json(); } catch { /* not baked yet */ }
const baked = !!net.landmarks?.length;
if (!baked) net = { ...net, landmarks: [{ id: 'radhuset', p: FOOTPRINT, o: [], h: 66, y: 5 }] };

const started = performance.now(), landmarks = new Landmarks(net as NetworkData), took = performance.now() - started;
const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas')!, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.15, 2500);
const fill = new THREE.HemisphereLight('#dfeaf2', '#8a8276', 1), sun = new THREE.DirectionalLight('#fff1da', 1);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 420 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
scene.fog = new THREE.Fog('#fff', 1, 2);
const frame = new THREE.Group(); // the model's own frame: x = u, z = -v
let model: THREE.Object3D, place: Site;

const level = (v: number): number => {
  const k = Math.max(1, place.ground.findIndex(([at]) => at >= v)), [a, b] = [place.ground[k - 1], place.ground[k]];
  return a[1] + ((b[1] - a[1]) * Math.max(0, v - a[0])) / (b[0] - a[0]);
};
const ground = new THREE.PlaneGeometry(1200, 500, 1, 250).rotateX(-Math.PI / 2).translate(30, 0, -50), gp = ground.attributes.position;
const floor = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ color: '#8f8c86', roughness: 1 }));
floor.receiveShadow = true;
frame.add(floor);
const rails = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: '#555' });
frame.add(rails);
scene.add(fill, sun, sun.target, landmarks.group, frame);

let update = (): void => {};
function render(): void {
  update();
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  landmarks.update(camera.position);
  renderer.render(scene, camera);
  const { calls, triangles } = renderer.info.render;
  document.querySelector('#info')!.textContent = `${calls} draws, ${triangles} triangles incl. shadows and bench; built in ${took.toFixed(0)} ms${baked ? '; baked footprint' : ''}`;
}
const bench = {
  site(id: string): string {
    model = landmarks.group.getObjectByName(id)!; place = SITES[id];
    frame.position.copy(model.position); frame.rotation.copy(model.rotation); frame.updateMatrixWorld();
    for (let i = 0; i < gp.count; i++) gp.setY(i, level(-gp.getZ(i)));
    gp.needsUpdate = true; ground.computeVertexNormals();
    const [u0, v0, u1, v1] = place.rails, along = Math.hypot(u1 - u0, v1 - v0), n = Math.ceil(along / 10);
    rails.clear();
    for (const o of [-2.2, -0.8, 0.8, 2.2]) for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n, v = v0 + (v1 - v0) * k, rail = new THREE.Mesh(new THREE.BoxGeometry(u1 === u0 ? 0.07 : along / n, 0.05, u1 === u0 ? along / n : 0.07), steel);
      rail.position.set(u0 + (u1 - u0) * k + (u1 === u0 ? o : 0), level(v) + 0.03, -v + (u1 === u0 ? 0 : o)); rail.rotation.x = u1 === u0 ? Math.atan((level(v + 1) - level(v - 1)) / 2) : 0; rails.add(rail);
    }
    return bench.view(...place.from);
  },
  view(u: number, v: number, y: number, lu = place.look[0], lv = place.look[1], ly = place.look[2], fov = 62): string {
    camera.position.set(u, y, -v).applyMatrix4(frame.matrixWorld); camera.fov = fov;
    const target = new THREE.Vector3(lu, ly, -lv).applyMatrix4(frame.matrixWorld);
    camera.lookAt(target);
    // As in the game, shadows cover 180 m around the point of interest.
    sun.target.position.copy(target).setY(level(lv)); sun.position.copy(sun.target.position).add(new THREE.Vector3(-90, 140, 120));
    render();
    return document.querySelector('#info')!.textContent!;
  },
  weather(w: Weather): void {
    const s = SKY[w];
    scene.background = new THREE.Color(w === 'clear' ? '#a9c8de' : s.haze); Object.assign(scene.fog as THREE.Fog, { near: s.fog[0], far: s.fog[1] }).color.set(s.haze);
    sun.intensity = s.sun; fill.intensity = s.fill; (floor.material as THREE.MeshStandardMaterial).color.set(w === 'snow' ? '#e6ebef' : '#8f8c86');
    landmarks.setWeather(w); render();
  },
  async city(): Promise<string> {
    const { World } = await import('../src/world/world'), world = new World(net as NetworkData, { anisotropy: 8, baseUrl: '/' });
    const at = new THREE.Vector3(30, 10, -25).applyMatrix4(frame.matrixWorld);
    frame.visible = false; scene.add(world.group); update = () => world.update(camera.position, 0.016);
    camera.position.copy(at); update();
    await world.ready(at.x, at.z);
    render();
    return document.querySelector('#info')!.textContent!;
  },
  counts: () => model.children.map((m) => (m as THREE.Mesh).geometry.index!.count / 3),
  landmarks, frame, scene, camera, renderer, THREE,
};
Object.assign(window, bench);
addEventListener('resize', render);
bench.site(new URLSearchParams(location.search).get('site') ?? 'radhuset');
bench.weather('clear');
