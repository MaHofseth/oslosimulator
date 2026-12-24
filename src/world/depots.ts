import * as THREE from 'three';
import { afar } from '../reach';
import type { DepotData, DepotId, NetworkData } from '../map';
import type { Weather } from '../sim/tram';
import { cottage, hall, office, type HallStyle, type Opening } from './depots/building';
import { Kit, toRing, type Ring } from './depots/kit';
import { Materials, signboard } from './depots/materials';
import { parkTrams } from './depots/parked';
import { Rails } from './depots/rails';
import { clutter, fence, grooves, markings, masts, paving, sign, signSpots, type Yard } from './depots/yard';

/** Distance at which a depot, and what is inside its halls, stop being drawn. */
const FAR = 1000, INSIDE = 320;

/**
 * Grefsen (1957): long low hall of red brick with steel-framed window bands, a flat roof with rooflights and a
 * concrete-framed doorway, as photographs show it. Interior fittings are guesses.
 */
const GREFSEN: HallStyle = {
  wall: 'brick', color: '#95594a', trim: '#33302e', plinth: '#8b8780', roof: 'flat', roofColor: '#54534f', eave: 7.4,
  door: 'roll', doorColor: '#8d969b', portal: '#b9b4a7', window: { pane: 0, w: 1.5, h: 2.5, sill: 2.1, gap: 0.45, group: 1 },
  inner: { wall: '#d9d6cb', dado: '#8e9a9a', floor: '#a3a19b', steel: '#5f7f8c' },
};
/** Holtet's older halls (from 1917): pale render, gabled roof, tall small-paned windows in pairs, green folding doors. */
const HOLTET: HallStyle = {
  wall: 'plain', color: '#e6dfcb', trim: '#2f3336', plinth: '#a9a698', roof: 'gable', roofColor: '#6d7275', eave: 6.9,
  door: 'fold', doorColor: '#2f5a43', window: { pane: 1, w: 0.95, h: 3.3, sill: 1.5, gap: 2.1, group: 2 },
  inner: { wall: '#e4e1d6', dado: '#9fae9f', floor: '#a7a39b', steel: '#4f6a78' },
};
/** Holtet's small hall from the 2020 rebuild. Its look is a guess: no photograph was found. */
const HOLTET_NEW: HallStyle = {
  wall: 'plain', color: '#b9bec0', trim: '#3a4044', plinth: '#8c8d8b', roof: 'flat', roofColor: '#5c6063', eave: 7.2,
  door: 'roll', doorColor: '#7d868b', window: { pane: 2, w: 2.2, h: 1.1, sill: 4.2, gap: 1.2, group: 1 },
  inner: { wall: '#dfe2e2', dado: '#93a0a6', floor: '#a9aaa8', steel: '#6d7a82' },
};
/** Grefsen's hall as outlined in OpenStreetMap (way 59566031), where it lacks a building tag. Used if the map data leaves it out. */
const GREFSEN_HALL = [3060.5, -2754.4, 3052.5, -2788.4, 2964.8, -2767.6, 3000.7, -2616.3, 2998.5, -2615.8, 2999.5, -2611.7, 3001.6, -2612.2, 3005.6, -2594.6, 3034.4, -2601.4, 3040.5, -2596.5, 3077.8, -2642.4, 3051.9, -2752.4];

interface Site { id: DepotId; center: THREE.Vector2; near: THREE.Group; inside: THREE.Object3D[]; group: THREE.Group }

/** The depots at Grefsen and Holtet: halls to drive through, offices, yards and parked trams. */
export class Depots {
  readonly group = new THREE.Group();
  /** Simplified walls and roofs for ray tests, such as keeping a camera out of them. Not drawn. */
  readonly solids: THREE.Object3D[] = [];
  private readonly materials = new Materials();
  private readonly sites: Site[];

  constructor(net: NetworkData) {
    const yards: Yard[] = [];
    this.sites = net.depots.map((d) => this.build(net, d, yards));
    parkTrams(yards, this.sites.map((s) => s.group));
    this.setWeather('clear');
  }

  private build(net: NetworkData, d: DepotData, yards: Yard[]): Site {
    const list = d.buildings.map((b) => ({ ...b, ring: toRing(b.p) })).filter((b) => b.ring.length > 2);
    if (d.id === 'grefsen' && !list.some((b) => b.hall)) list.push({ p: GREFSEN_HALL, o: [], h: 8, hall: true, ring: toRing(GREFSEN_HALL) });
    const area = d.area && d.area.length > 5 ? toRing(d.area) : undefined;
    const points = [...list.flatMap((b) => b.ring), ...(area ?? []), ...d.tracks.flatMap((i) => toRing(net.edges[i].p))];
    const xs = points.map((p) => p.x), zs = points.map((p) => p.y);
    const box = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
    const rails = new Rails(net, d, box), start = rails.sample(d.start.edge, d.start.s);
    const origin = new THREE.Vector3(Math.round((box.x0 + box.x1) / 2), Math.round(start.y), Math.round((box.z0 + box.z1) / 2));
    const out = new Kit(origin), inner = new Kit(origin), solid = new Kit(origin), group = new THREE.Group();
    group.name = d.name;

    const halls = list.filter((b) => b.hall).sort((a, b) => size(b.ring) - size(a.ring));
    const openings: Opening[] = [], boards: THREE.Mesh[] = [], board = signboard(d.name);
    halls.forEach((b) => {
      const style = d.id === 'grefsen' ? GREFSEN : size(b.ring) < 600 ? HOLTET_NEW : HOLTET;
      openings.push(...hall(out, inner, solid, rails, b.ring, { ...style, eave: Math.max(style.eave, Math.min(style.roof === 'flat' ? b.h : 0, 9)) }).openings);
    });
    for (const b of list) if (!b.hall) {
      const area = size(b.ring);
      if (area < 25) continue;
      if (d.id === 'holtet' && area < 400 && b.h < 8) {
        // The wooden house beside the 1917 hall is red in photographs; the colour of the other is a guess.
        const beside = halls.some((h) => h.ring.some((p) => b.ring.some((q) => p.distanceTo(q) < 8)));
        cottage(out, solid, rails, b.ring, b.h, beside ? '#8e2a22' : '#cfc4a4', beside ? '#93402f' : '#5f6467');
        continue;
      }
      const f = office(out, solid, rails, b.ring, b.h, d.id === 'grefsen' ? '#c9c8c0' : '#e0dac8');
      if (d.id === 'grefsen' && area > 250 && boards.length === 0) boards.push(sign(d.name, board, f.x, f.y, f.z, f.nx, f.nz, Math.min(1.2, (f.width * 0.8) / board.aspect)));
    }
    for (const spot of signSpots(openings, start.x, start.z)) {
      const h = Math.min(1.05, spot.wallTop - spot.top - 0.15, (spot.width * 0.95) / board.aspect);
      boards.push(sign(d.name, board, spot.x + spot.nx * 0.46, spot.top + 0.12 + h / 2, spot.z + spot.nz * 0.46, spot.nx, spot.nz, h));
    }

    const yard: Yard = { rails, halls: halls.map((b) => b.ring), buildings: list.map((b) => b.ring), area, surface: d.id === 'grefsen' ? 'setts' : 'asphalt', tint: d.id === 'grefsen' ? '#a39c92' : '#77787a' };
    yards.push(yard);
    paving(out, yard);
    grooves(out, yard);
    fence(out, yard);
    masts(out, yard);
    clutter(out, inner, yard);
    markings(inner, yard);

    const near = new THREE.Group(), insides = inner.meshes(this.materials.all);
    for (const m of out.meshes(this.materials.all)) {
      m.receiveShadow = !['glow', 'glass'].includes(m.name);
      m.castShadow = ['plain', 'brick', 'small'].includes(m.name);
      group.add(m);
    }
    for (const m of insides) { m.castShadow = m.name === 'inner'; near.add(m); }
    group.add(near, ...boards);
    this.group.add(group);
    for (const m of solid.meshes({ solid: SOLID })) this.solids.push(m);
    return { id: d.id, center: new THREE.Vector2(origin.x, origin.z), near, inside: insides, group };
  }

  setWeather(w: Weather): void { this.materials.setWeather(w); }

  update(camera: THREE.Vector3): void {
    for (const s of this.sites) {
      const d = Math.hypot(camera.x - s.center.x, camera.z - s.center.y);
      s.group.visible = d < afar(FAR);
      s.near.visible = d < INSIDE;
    }
  }
}

const SOLID = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const size = (r: Ring) => Math.abs(THREE.ShapeUtils.area(r));
