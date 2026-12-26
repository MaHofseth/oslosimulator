import * as THREE from 'three';
import { afar } from '../../reach';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import { dark } from '../../shade';
import type { Area } from '../areas';
import { DECKS, type Deck } from '../decks';
import { DeckLook, Works, drawDeck } from '../decks/model';
import { Mesher, type RGB, type Vec } from '../mesh';
import { Terrain } from '../terrain';
import { canvas } from './karljohan/textures';
import { acrobat, island, nets, nordengaTruss } from './oslos/bridges';
import { Look, lid, outward } from './oslos/look';
import { BOLLARDS, BRIDGES, HALL, OSLOS, STAGES, akrobaten, fences, floor, nordenga, type Spot2 } from './oslos/plan';
import { concourse, fittings, paving, roofs, stairs } from './oslos/platform';
import { COLUMNS, MASSES, SOUTH, block, galleri, posthuset, station } from './oslos/station';
import { buffers, cuttings, overStreet, overhead, portalsOfTunnels, tracks, type Piece } from './oslos/track';
import { PARKED, Runner, parked } from './oslos/trains';
import { share } from '../turns';

const SIGHT: Record<Weather, number> = { clear: 950, rain: 500, snow: 350 }, MIDDLE = [1850, 1150] as const, SIZE = 640, MADE = 150;
/** Work for one frame in milliseconds: a little while it is all still far away, more once it is close. */
const FAR_WORK = 4, NEAR_WORK = 30, NEAR = 250;
/** How far away the nearest part of a thing may be and still be drawn: rails, benches and arms of the overhead line, railings. */
const RAILS = 150, FINE = 110, NETS = 230, /** Size of the squares of fine detail. */ PATCH = 125;
const CHUNKS = ['2_1', '2_2', '3_1', '3_2', '3_3', '4_2', '4_3'];

/** Bridges that are drawn together. */
const GROUPS = [['Nordenga'], ['Akrobaten'], ['Geitabru'], ['Roundabout', 'Nylandsveien', 'Nylandsbrua towards', 'Slip road']];

const WHITE: RGB = [255, 255, 255], DARK: RGB = [70, 74, 78];
type Solid = { pos: number[] };
const upright = (to: Solid, a: Vec, b: Vec, up: number): void => { to.pos.push(...a, ...b, b[0], b[1] + up, b[2], ...a, b[0], b[1] + up, b[2], a[0], a[1] + up, a[2]); };

/**
 * Oslo S: the station with its slab of offices, platforms 1 to 19 under their roofs, the railway yard out to Gamlebyen with rails, wires and
 * trains, and what goes over it: Nylandsbrua, Akrobaten, Nordenga bru and Geitabru. Its front to Jernbanetorget is in jernbanetorget/buildings.ts.
 * The railway is scenery: it has nothing to do with the tram's rails, and its trains hurt nobody.
 */
export class OsloS implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Mesh[] = [];
  private readonly look = new Look();
  private readonly decks = new DeckLook();
  private readonly wire = new THREE.LineBasicMaterial({ color: '#33383b' });
  private readonly mesh: THREE.MeshStandardMaterial;
  /** The light of lamps on what is near them, at night only. */
  private readonly glow = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  private shine?: THREE.Object3D;
  private readonly parts: { mesh: THREE.Object3D; at: THREE.Vector3; r: number; sight: number }[] = [];
  private runner?: Runner;
  private work?: Generator<void>;
  private started = false;
  /** Kept from one try to the next. */
  private terrain?: Terrain;
  private sight = SIGHT.clear;
  /** Milliseconds of work so far, and the longest piece of it. */
  readonly took = { all: 0, most: 0 };

  constructor(private readonly net: NetworkData) {
    const net1 = canvas(64, 64, (c) => { c.clearRect(0, 0, 64, 64); c.fillStyle = 'rgba(150,158,160,.3)'; for (let i = 0; i < 64; i += 8) { c.fillRect(i, 0, 2, 64); c.fillRect(0, i, 64, 2); } c.fillStyle = 'rgba(120,128,130,.95)'; c.fillRect(0, 0, 3, 64); c.fillRect(0, 0, 64, 3); });
    net1.wrapS = THREE.RepeatWrapping;
    this.mesh = new THREE.MeshStandardMaterial({ map: net1, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, roughness: 0.6, vertexColors: true });
    this.walls();
  }

  /** What the van, people and the camera cannot go through: houses, fences, and the edges of the platforms for whoever is up there. */
  private walls(): void {
    const s: Solid = { pos: [] };
    for (const { ring, y0, y1 } of MASSES) { const q = outward(ring); q.forEach((a, i) => { const b = q[(i + 1) % q.length]; upright(s, [a[0], y0, a[1]], [b[0], y0, b[1]], y1 - y0); }); for (const t of THREE.ShapeUtils.triangulateShape(q.map(([x, z]) => new THREE.Vector2(x, z)), [])) s.pos.push(...t.flatMap((i) => [q[i][0], y1, q[i][1]])); }
    for (const f of fences) for (let i = 1; i < f.length; i++) upright(s, [f[i - 1][0], 1, f[i - 1][1]], [f[i][0], 1, f[i][1]], f[i][1] > 1400 && Math.min(f[i][0], f[i - 1][0]) < 2215 ? 16 : f[i][0] > 2180 ? 22 : f[i][0] > 1990 ? 11 : 6);
    for (const { name, sections: q } of STAGES) {
      for (let i = 1; i < q.length; i++) { const a = q[i - 1], b = q[i]; upright(s, [a.l[0], a.y + 0.1, a.l[1]], [b.l[0], b.y + 0.1, b.l[1]], 1); if (name !== '19') upright(s, [a.r[0], a.y + 0.1, a.r[1]], [b.r[0], b.y + 0.1, b.r[1]], 1); }
      const e = q[q.length - 1]; upright(s, [e.l[0], e.y + 0.1, e.l[1]], [e.r[0], e.y + 0.1, e.r[1]], 1);
    }
    // Beside the ways from the hall to the platforms, and between them, where the tracks end.
    const p = HALL.p, edge: Spot2[] = [p[0], p[1]]; upright(s, [edge[0][0], HALL.y, edge[0][1]], [edge[1][0], HALL.y, edge[1][1]], 1.1);
    let from: Spot2 = p[1];
    for (const { from: f, to: t, half, y0, y1 } of BRIDGES) {
      const l = Math.hypot(t[0] - f[0], t[1] - f[1]), nx = -(t[1] - f[1]) / l, nz = (t[0] - f[0]) / l, at = (c: Spot2, o: number): Spot2 => [c[0] + nx * o, c[1] + nz * o], [a, b, c, d] = [at(f, -half), at(t, -half), at(f, half), at(t, half)], first = STAGES.find((g) => Math.hypot((g.sections[0].l[0] + g.sections[0].r[0]) / 2 - t[0], (g.sections[0].l[1] + g.sections[0].r[1]) / 2 - t[1]) < 0.1)!.sections[0];
      for (const [u, v, g, h] of [[from, a, y0, y0], [a, b, y0, y1], [b, first.l, y1, y1], [c, d, y0, y1], [d, first.r, y1, y1]] as const) upright(s, [u[0], g, u[1]], [v[0], h, v[1]], 1.1);
      from = c;
    }
    upright(s, [from[0], HALL.y, from[1]], [p[2][0], HALL.y, p[2][1]], 1.3);
    for (const [i, j] of [[2, 3], [4, 5]]) upright(s, [p[i][0], HALL.y, p[i][1]], [p[j][0], HALL.y, p[j][1]], 2); // beside the ramp
    const post = (x: number, z: number, r: number, y: number, up: number): void => { const c = [[-r, -r], [r, -r], [r, r], [-r, r]]; c.forEach(([a, b], i) => { const [d, e] = c[(i + 1) % 4]; upright(s, [x + a, y, z + b], [x + d, y, z + e], up); }); };
    for (const [x, z] of COLUMNS) post(x, z, 0.4, 2, 8); for (const [x, z] of BOLLARDS) post(x, z, 0.09, 4, 1.7);
    for (const p of STAGES) for (const h of p.stairs) { const r = outward(h), y = floor(...r[0]) ?? p.sections[0].y; r.forEach((a, i) => { const b = r[(i + 1) % r.length]; if (a[0] !== b[0] || a[1] !== b[1]) upright(s, [a[0], y, a[1]], [b[0], y, b[1]], 1.05); }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g); m.updateMatrixWorld(); this.solids.push(m);
  }

  setWeather(w: Weather): void { this.look.setWeather(w); this.decks.setWeather(w); this.sight = SIGHT[w]; this.wire.color.set(w === 'snow' ? '#7d868c' : '#33383b'); }

  private add(mesh: THREE.Object3D | undefined, sight = Infinity): void {
    if (!mesh) return;
    const m = mesh as THREE.Mesh; if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    const b = m.geometry.boundingSphere!; this.group.add(mesh); this.parts.push({ mesh, at: b.center.clone().add(mesh.position), r: b.radius, sight });
  }

  private async start(): Promise<void> {
    this.started = true;
    const terrain = this.terrain ??= new Terrain(this.net, import.meta.env.BASE_URL);
    try { await Promise.all(CHUNKS.filter((k) => this.net.chunks.includes(k)).map((k) => terrain.load(k))); } catch { this.started = false; return; } // tried again on the next frame
    this.work = this.build((x, z) => terrain.drawn(x, z) ?? 4); this.terrain = undefined;
  }

  private *build(land: (x: number, z: number) => number): Generator<void> {
    const { look } = this, out = (w: Works, sight = Infinity): void => { for (const m of this.decks.meshes(w)) { if (isFinite(sight)) m.castShadow = false; this.add(m, sight); } };
    // Railings, benches, arms of the overhead line: by squares, and only drawn from close by.
    const fine = new Map<string, Works>(), near = (x: number, z: number): Works => { const i = Math.floor(x / PATCH), j = Math.floor(z / PATCH), k = `${i}_${j}`; let w = fine.get(k); if (!w) fine.set(k, w = new Works((i + 0.5) * PATCH, (j + 0.5) * PATCH)); return w; };
    // What is seen first from Jernbanetorget: the houses.
    let to = new Works(1600, 800), fronts = new Mesher(1600, 800, true);
    for (const _ of station(fronts, to)) yield;
    posthuset(fronts, to); yield; block(fronts, to); galleri(fronts, to); yield;
    this.add(look.mesh(fronts, 1600, 800, 'front')); yield; out(to); yield;
    // The tracks.
    const pieces = new Map<string, Piece>(); for (const _ of tracks(pieces)) yield;
    for (const p of pieces.values()) { this.add(look.mesh(p.beds, p.x, p.z, 'track', false)); this.add(look.mesh(p.rails, p.x, p.z, this.decks.mats.steel, false), RAILS); yield; }
    // Platforms.
    to = new Works(1650, 930); const signs = new Mesher(1650, 930, true), flat = new Works(1650, 930), glow = new Mesher(1650, 930);
    for (const p of STAGES) { paving(flat, p); stairs(flat, p); for (const _ of roofs(to, glow, p)) void _; yield; fittings(near, signs, p); yield; }
    lid(glow, SOUTH, 10.16, [60, 46, 28], true); concourse(flat, near(1425, 950).steel, glow); const shine = look.mesh(glow, 1650, 930, this.glow, false); if (shine) { shine.renderOrder = 2; this.add(shine, 500); this.shine = shine; }
    out(to); for (const m of this.decks.meshes(flat)) { m.castShadow = false; this.add(m); } buffers((x, z) => near(x, z).steel); yield; this.add(look.mesh(signs, 1650, 930, 'sign', false), NETS); yield;
    // Bridges, by those that are seen together. Their railings count as detail, but their trusses are seen from far away.
    const groups = new Map<string, Deck[]>(), names = new Set(OSLOS.map((p) => p.name)); for (const d of DECKS) if (names.has(d.plan.name)) { const k = GROUPS.find((g) => g.some((n) => d.plan.name.includes(n)))?.[0] ?? ''; groups.set(k, [...(groups.get(k) ?? []), d]); }
    for (const [name, list] of groups) {
      const x = (list[0].box[0] + list[0].box[2]) / 2, z = (list[0].box[1] + list[0].box[3]) / 2, rails = new Works(x, z); to = new Works(x, z);
      const both = { ...to, steel: rails.steel, lamp: rails.lamp } as Works, net = new Mesher(x, z, true);
      for (const d of list) {
        drawDeck(both, Object.create(d, { plan: { value: { ...d.plan, rails: ['none', 'none'] } } }) as Deck, land); nets(net, rails.steel, d, d.plan.name.includes('Nordenga') ? WHITE : DARK);
        if (d.plan.name === akrobaten.name) acrobat(to, d, land); if (d.plan.name === nordenga.name) nordengaTruss(to, d); yield;
      }
      if (name === 'Nordenga') overStreet(to.stone, land); if (name === 'Roundabout') for (const d of list) island(to, d);
      out(to); out(rails, NETS); this.add(look.mesh(net, x, z, this.mesh, false), NETS); yield;
    }
    // Cuttings, tunnels and the overhead line.
    const lit = new THREE.MeshBasicMaterial({ vertexColors: true }), black = new THREE.MeshBasicMaterial({ color: '#08090b' });
    to = new Works(2000, 1200); const beds = new Mesher(2000, 1200, true), holes = new Mesher(2000, 1200), lights = new Mesher(2000, 1200), wires: number[] = [];
    for (const _ of cuttings(to.stone, beds, land)) yield;
    portalsOfTunnels(to.stone, holes, land); this.add(look.mesh(beds, 2000, 1200, 'track', false)); this.add(look.mesh(holes, 2000, 1200, black, false));
    for (const _ of overhead(to.steel, (x, z) => near(x, z).steel, wires, lights, land)) yield;
    for (const m of this.decks.meshes(to)) { m.castShadow = m.material !== this.decks.mats.steel; this.add(m); } // the masts are too thin for shadows
    this.add(look.mesh(lights, 2000, 1200, lit, false)); yield;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); this.add(new THREE.LineSegments(g, this.wire), 260); yield;
    for (const w of fine.values()) { out(w, FINE); yield; }
    // Fences.
    const wall = new Mesher(2000, 1200, true);
    for (const f of fences) for (let i = 1; i < f.length; i++) { const [a, b] = [f[i - 1], f[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 9)); for (let k = 0; k < n; k++) { const p = [k, k + 1].map((q) => [a[0] + ((b[0] - a[0]) * q) / n, a[1] + ((b[1] - a[1]) * q) / n] as const), [y0, y1] = p.map(([x, z]) => land(x, z) - 0.05); wall.quad([p[0][0], y0, p[0][1]], [p[1][0], y1, p[1][1]], [p[1][0], y1 + 1.85, p[1][1]], [p[0][0], y0 + 1.85, p[0][1]], [255, 255, 255], 255, [0, 0, Math.max(1, Math.round(l / n / 3)), 1]); } }
    this.add(look.mesh(wall, 2000, 1200, this.mesh, false)); yield;
    // Trains.
    for (const east of [false, true]) { const m = new Mesher(1800, 1100), lamps = new Mesher(1800, 1100); for (const t of PARKED) if ([4, 10, 22, 24, 35].includes(t.track) === east) { parked(m, lamps, t); yield; } this.add(look.mesh(m, 1800, 1100, 'plain')); this.add(look.mesh(lamps, 1800, 1100, lit, false)); }
    this.runner = new Runner((m, lamps) => [look.mesh(m, 0, 0, 'plain')!, look.mesh(lamps, 0, 0, lit, false)].filter((q) => !!q)); this.group.add(this.runner.group);
  }

  private toil(budget: number): void {
    const from = performance.now(); let more = true, last = from;
    while (more && last - from < budget) { more = !this.work!.next().done; const now = performance.now(); this.took.most = Math.max(this.took.most, now - last); last = now; }
    this.took.all += last - from; if (!more) this.work = undefined;
  }
  /** All of it at once, for the bench. */
  async finish(): Promise<void> { if (!this.started) await this.start(); while (this.work) this.toil(1e6); }

  update(camera: THREE.Vector3, dt = 0): void {
    const away = Math.max(0, Math.hypot(camera.x - MIDDLE[0], camera.z - MIDDLE[1]) - SIZE);
    this.group.visible = away < afar(this.sight);
    if (away > afar(this.sight) + MADE) return;
    if (!this.started) void this.start();
    if (this.work) this.toil(share(away < NEAR ? NEAR_WORK : FAR_WORK));
    for (const p of this.parts) p.mesh.visible = Math.hypot(camera.x - p.at.x, camera.y - p.at.y, camera.z - p.at.z) - p.r < Math.min(p.sight, afar(this.sight));
    this.glow.opacity = dark.value * 0.5; if (this.shine && dark.value < 0.05) this.shine.visible = false;
    if (this.group.visible) this.runner?.update(dt);
  }
}
