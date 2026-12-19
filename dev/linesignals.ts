/** Test bench for src/world/linesignals.ts: jump to any signal and slide a tram past it. Open /dev/linesignals.html. */
import * as THREE from 'three';
import type { Link, NetworkData } from '../src/map';
import { flip, Network } from '../src/sim/network';
import { lineAspect, LineSignals } from '../src/world/linesignals';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const net: NetworkData = await (await fetch('/map/network.json')).json();
const network = new Network(net), signals = new LineSignals(network), list = signals.signals;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.15, 2500), sun = new THREE.DirectionalLight('#fff1da', 2.6);
scene.background = new THREE.Color('#cfdde6'); scene.fog = new THREE.Fog('#cfdde6', 180, 900);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.06;
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 10, far: 420 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#77796f' }));
floor.receiveShadow = true;
const pos: number[] = [];
for (const e of net.edges) for (const side of [-0.72, 0.72]) for (let k = 0, q = [0, 0, 0]; k < e.y.length; k++) {
  const p = network.pose(net.edges.indexOf(e), (k / (e.y.length - 1)) * e.length), n = [p.x - p.dz * side, p.y + 0.02, p.z + p.dx * side];
  if (k) pos.push(...q, ...n);
  q = n;
}
const rails = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), new THREE.LineBasicMaterial({ color: '#333' }));
const tram = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.4, 1), new THREE.MeshStandardMaterial({ color: '#2f6fb5' }));
scene.add(new THREE.HemisphereLight('#dfeaf2', '#8a8276', 1.5), sun, sun.target, floor, rails, tram, signals.group);

/** The place `d` metres along the normal direction from the track beside a signal. */
function along(i: number, d: number): { link: Link; s: number } {
  const g = list[i], first = g.when[0].spans[0];
  let best = Infinity, link = first.link, s = 0;
  const e = network.edge(link);
  for (let k = 0; k < e.y.length; k++) { const m = Math.hypot(e.p[k * 2] - g.x, e.p[k * 2 + 1] - g.z); if (m < best) { best = m; s = (k / (e.y.length - 1)) * e.length; } }
  const back = d < 0;
  if (back) { link = flip(link); d = -d; }
  for (;;) {
    const { length } = network.edge(link), room = link.dir === 1 ? length - s : s, on = network.exits(link).find((l) => network.edge(l).way !== (back ? l.dir : -l.dir));
    if (d <= room || !on) { s += link.dir * Math.min(d, room); break; }
    d -= room; link = on; s = on.dir === 1 ? 0 : network.edge(on).length;
  }
  return { link: back ? flip(link) : link, s };
}
let site = 0, calls = 0;
const value = (id: string) => Number($<HTMLInputElement>(id).value);
function frame(): void {
  const g = list[site], c = along(site, -value('away')), p = network.pose(c.link.edge, c.s, c.link.dir), front = along(site, value('tram'));
  camera.position.set(p.x, p.y + 2.2, p.z); camera.lookAt(g.x, g.y + 2.1, g.z);
  floor.position.set(g.x, g.y - 0.12, g.z); sun.target.position.set(g.x, g.y, g.z); sun.position.set(g.x - 90, g.y + 140, g.z + 120);
  const t = network.pose(front.link.edge, front.s, front.link.dir);
  tram.position.set(t.x, t.y + 1.7, t.z); tram.rotation.y = Math.atan2(-t.dx, -t.dz);
  signals.update(camera.position, [front]);
  renderer.info.autoReset = false; renderer.info.reset();
  signals.group.visible = false; renderer.render(scene, camera); const without = renderer.info.render.calls;
  signals.group.visible = true; renderer.info.reset(); renderer.render(scene, camera); calls = renderer.info.render.calls - without;
  $('m').textContent = `${value('away')} m`; $('t').textContent = `${value('tram')} m`;
  $('info').textContent = `${list.map((s, i) => (Math.abs(i - site) < 6 && s.letter === g.letter ? `${s.letter} ${s.name} ${lineAspect(s, [front])}` : '')).filter(Boolean).join(', ')}. ${calls} draw calls with shadows`;
}
function go(i: number): void { site = (i + list.length) % list.length; $<HTMLSelectElement>('site').value = String(site); }
list.forEach((s, i) => $('site').append(new Option(`${s.letter} ${s.name}`, String(i))));
$('site').onchange = () => go(value('site')); $('back').onclick = () => go(site - 1); $('next').onclick = () => go(site + 1);
const size = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', size); size();
Object.assign(window, { bench: { go, frame, list, set: (id: string, v: number) => { $<HTMLInputElement>(id).value = String(v); } } });
renderer.setAnimationLoop(frame);
