/** The inside of Big Dipper: bins and shelves of records to take, the counter, the listening corner and a small stage. Everything that shines is baked into vertex colours. */
import * as THREE from 'three';
import { office, officeGlass, staffLeaf } from './office';
import { DOOR, FURNITURE, OFFICE, ROOM, STAFF_DOOR, TILL, WINDOW, type Block, type RecordInfo } from './place';
import { drawSleeves, GENRES, PER_GENRE, RECORDS, seeded, sleeveColours, sleeveUv, type Genre } from './records';
import { Bake, poster, room, SIZE, spineRow, STRIP, STRIPS, type P } from './shopBake';
import { card, cell, LINES, prints, sign, STARS, worn } from './shopTextures';

const THICK = 0.0035, QUADS = 5, Q = Math.PI / 2; // a sleeve: front, top, two sides and back
const BLACK = '#37332f', WHITE = '#efeae0', PLY = '#c99a63', OAK = '#a97444', STEEL = '#8d8b86', PAPER = '#f4f1e8';
/** How the bins and shelves run: [genre, crates] from v0 on. `yaw` turns +z towards the customer. */
interface Run { u: number; v0: number; length: number; yaw: number; depth: number; wall?: boolean; parts: [Genre, number][] }
const run = ([u0, v0, u1, v1]: Block, side: 1 | -1, depth: number, parts: [Genre, number][], wall = false): Run => ({ u: side > 0 ? u1 : u0, v0, length: v1 - v0, yaw: side * Q, depth, wall, parts });
const A: [Genre, number][] = [['Punk', 8], ['Metal', 8], ['Pop & rock', 7]], B: [Genre, number][] = [['Hip-hop', 8], ['Indie', 7]];
const RUNS: Run[] = [
  run(FURNITURE.left, 1, 0.65, [['Pop & rock', 5], ['Indie', 5], ['Norsk', 5], ['Jazz', 5], ['Soul', 5], ['Metal', 5]], true),
  run(FURNITURE.right, -1, 0.65, [['Soul', 6], ['Jazz', 6], ['Norsk', 6], ['Hip-hop', 5]], true),
  run(FURNITURE.islandA, -1, 0.6, A), run(FURNITURE.islandA, 1, 0.6, A), run(FURNITURE.islandB, -1, 0.6, B), run(FURNITURE.islandB, 1, 0.6, B),
];
const ROWS = [1.36, 1.76, 2.16], BASE = 0.7; // wall shelves; where the crates stand

/** Foot of a sleeve in the shop: a frame that faces the customer, and how far the sleeve leans back. */
interface Slot { m: THREE.Matrix4; lean: number; wall: boolean; genre: Genre; id: number; lift: number }
const SIGN = { u: 6.95, v: 14.5, y: 2.3, w: 2.4, h: 0.86 }, DECK = { u: 0.85, v: 14.98, y: 1.006 };

/** Corners of the five quads of a sleeve that stands on y = 0 with its front at z = 0. */
const CORNERS: P[] = (() => {
  const h = SIZE / 2, t = SIZE, b = -THICK;
  return [[-h, 0, 0], [h, 0, 0], [h, t, 0], [-h, t, 0], [-h, t, 0], [h, t, 0], [h, t, b], [-h, t, b], [-h, 0, b], [-h, 0, 0], [-h, t, 0], [-h, t, b], [h, 0, 0], [h, 0, b], [h, t, b], [h, t, 0], [h, 0, b], [-h, 0, b], [-h, t, b], [h, t, b]];
})();
/** Prints for those quads: the art in front, its rim on the edges. */
function sleevePrint(id: number, to: number[] | Float32Array, at: number): void {
  const [u0, v0, u1, v1] = sleeveUv(id), e = (u1 - u0) * 0.012, f = (v1 - v0) * 0.012, boxes = [[u0, v0, u1, v1], [u0, v1 - f, u1, v1], [u0, v0, u0 + e, v1], [u1 - e, v0, u1, v1], [u0, v0, u0 + e, v0 + f]];
  boxes.forEach(([a, b, c, d], i) => { [a, b, c, b, c, d, a, d].forEach((x, k) => { to[at + i * 8 + k] = x; }); });
}
const quadIndex = (quads: number) => Array.from({ length: quads * 6 }, (_, i) => Math.floor(i / 6) * 4 + [0, 1, 2, 0, 2, 3][i % 6]);

export class Shop {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  readonly sleeves: THREE.Mesh;
  /** Around the staff door, to point at. Never drawn, and not in `solids`. */
  readonly staff = new THREE.Mesh(new THREE.BoxGeometry(1.06, 2.2, 0.36).translate((STAFF_DOOR[0] + STAFF_DOOR[1]) / 2, 1.1, -ROOM.v1 + 0.02), new THREE.MeshBasicMaterial({ visible: false }));
  private readonly leaf: THREE.Mesh; private readonly back = new THREE.Group(); // the office, drawn while the door is open
  private readonly slots: Slot[] = [];
  private readonly lit: Float32Array; // colours of `sleeves` at rest
  private readonly art: THREE.MeshBasicMaterial; private readonly print: THREE.MeshBasicMaterial;
  private readonly disc: THREE.Mesh; private readonly halo: THREE.MeshBasicMaterial; private readonly pile: THREE.Mesh;
  private readonly moving = new Set<number>(); private chosen?: number;
  private readonly held = new Map<number, THREE.BufferGeometry>();
  private time = 0;

  constructor() {
    const atlas = new THREE.CanvasTexture(drawSleeves()); atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 8;
    this.art = new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true });
    this.print = new THREE.MeshBasicMaterial({ map: prints(), vertexColors: true });
    const things = new Bake(), stock = new Bake(); // furniture and prints; sleeves nobody can take
    for (const r of RUNS) this.bins(r, things, stock);
    furniture(things); front(things, stock); counter(things); listening(things, stock); stage(things); ceiling(things); backShelves(things, stock); starSign(things);
    this.sleeves = this.stand(things);
    this.lit = (this.sleeves.geometry.getAttribute('color').array as Float32Array).slice();

    const d = DECK, vinyl = new Bake().at(d.u, d.y, -d.v); vinyl.add(new THREE.CylinderGeometry(0.15, 0.15, 0.004, 40), '#ffffff', { cell: cell('vinyl'), k: 1.2 });
    this.disc = new THREE.Mesh(vinyl.geometry().translate(-d.u, -d.y, d.v), this.print); this.disc.position.set(d.u, d.y, -d.v);
    this.halo = new THREE.MeshBasicMaterial({ map: this.print.map, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false });
    const halo = new THREE.Mesh(halos(), this.halo); halo.renderOrder = 3;
    this.pile = new THREE.Mesh(new THREE.BufferGeometry(), this.art); this.pile.visible = false;
    this.group.add(new THREE.Mesh(room(), new THREE.MeshBasicMaterial({ map: worn(), vertexColors: true })), new THREE.Mesh(things.geometry(), this.print), new THREE.Mesh(stock.geometry(), this.art), this.sleeves, this.disc, halo, this.pile);
    const inside = new Bake(), glass = new Bake(); office(inside); officeGlass(glass);
    const shine = new THREE.Mesh(glass.geometry(), this.halo); shine.renderOrder = 3;
    this.back.add(new THREE.Mesh(inside.geometry(), this.print), shine);
    this.leaf = new THREE.Mesh(staffLeaf(), this.print); this.leaf.position.set(STAFF_DOOR[0], 0, -OFFICE.v0);
    this.group.add(this.back, this.leaf, this.staff);
    this.staffDoor(0);
    this.walls();
  }

  /** The door to the office: 0 shut, 1 open. */
  staffDoor(open: number): void { this.leaf.rotation.y = open * 1.75; this.back.visible = open > 0.001; }

  slotOf(faceIndex: number): number { return Math.floor(faceIndex / (QUADS * 2)); }
  recordAt(slot: number): RecordInfo | undefined { const s = this.slots[slot]; return s && RECORDS[s.id]; }
  /** Takes the record; another of the same genre stands behind it. */
  take(slot: number): RecordInfo | undefined {
    const s = this.slots[slot];
    if (!s) return undefined;
    const got = RECORDS[s.id], first = GENRES.indexOf(s.genre) * PER_GENRE, uv = this.sleeves.geometry.getAttribute('uv') as THREE.BufferAttribute;
    s.id = first + ((s.id - first + 1) % PER_GENRE);
    sleevePrint(s.id, uv.array as Float32Array, slot * QUADS * 8); uv.addUpdateRange(slot * QUADS * 8, QUADS * 8); uv.needsUpdate = true;
    return got;
  }
  highlight(slot?: number): void { if (slot === this.chosen) return; for (const s of [slot, this.chosen]) if (s !== undefined && this.slots[s]) this.moving.add(s); this.chosen = slot; }
  /** A sleeve to hold. The geometry is kept per record: do not dispose of it. */
  sleeve(id: number): THREE.Mesh {
    let g = this.held.get(id);
    if (!g) {
      const uv: number[] = [], h = SIZE / 2, pos = CORNERS.flatMap(([x, y, z]) => [x, y - h, (z + THICK / 2) * 1.3]), [ground] = sleeveColours(id), tint = new THREE.Color(ground).lerp(new THREE.Color('#ffffff'), 0.35);
      sleevePrint(id, uv, 0); const [a, b, c, d] = cell('back'); uv.splice(32, 8, a, b, c, b, c, d, a, d);
      const shade = [1.12, 0.85, 0.8, 0.8, 1], col = CORNERS.flatMap((_, i) => { const q = i >> 2, k = shade[q]; return q === 4 ? [tint.r, tint.g, tint.b] : [k, k * 0.97, k * 0.92]; });
      g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(quadIndex(QUADS)); g.addGroup(0, 24, 0); g.addGroup(24, 6, 1); this.held.set(id, g);
    }
    return new THREE.Mesh(g, [this.art, this.print]);
  }
  /** Lies in a fan in front of the assistant, the last one on top, to be read by the customer. */
  onCounter(ids: readonly number[]): void {
    this.pile.geometry.dispose(); this.pile.visible = ids.length > 0;
    const b = new Bake(), step = Math.min(0.07, 0.36 / ids.length), r = seeded(4);
    ids.forEach((id, i) => {
      b.at(TILL.u - 0.46 - (ids.length - 1 - i) * step, TILL.y + 0.001 + i * 0.0045, -TILL.v + 0.13 + (r() - 0.5) * 0.03, (r() - 0.5) * 0.16, -Q);
      const h = SIZE / 2, t = 0.0035, [u0, v0, u1, v1] = sleeveUv(id), e = (u1 - u0) * 0.012, z = t;
      b.quad([-h, 0, z], [h, 0, z], [h, SIZE, z], [-h, SIZE, z], '#ffffff', { cell: [u0, v0, u1, v1] }).quad([-h, 0, 0], [h, 0, 0], [h, 0, z], [-h, 0, z], '#ffffff', { cell: [u0, v0, u1, v0 + e] })
        .quad([-h, 0, 0], [-h, 0, z], [-h, SIZE, z], [-h, SIZE, 0], '#ffffff', { cell: [u0, v0, u0 + e, v1] }).quad([h, 0, z], [h, 0, 0], [h, SIZE, 0], [h, SIZE, z], '#ffffff', { cell: [u1 - e, v0, u1, v1] });
    });
    this.pile.geometry = b.geometry();
  }
  update(dt: number): void {
    this.time += dt; this.disc.rotation.y -= dt * 3.49; // 33 1/3 a minute
    this.halo.color.setScalar(0.9 + 0.1 * Math.sin(this.time * 1.3) + 0.03 * Math.sin(this.time * 7.1));
    for (const i of this.moving) {
      const s = this.slots[i], to = i === this.chosen ? 1 : 0;
      s.lift += Math.sign(to - s.lift) * Math.min(Math.abs(to - s.lift), dt * 6);
      this.pose(i);
      if (s.lift === to) this.moving.delete(i);
    }
  }

  /** Puts the corners of a slot's sleeve where its lift says. */
  private pose(i: number): void {
    const s = this.slots[i], g = this.sleeves.geometry, pos = g.getAttribute('position') as THREE.BufferAttribute, col = g.getAttribute('color') as THREE.BufferAttribute, e = s.lift * s.lift * (3 - 2 * s.lift);
    matrix.makeRotationX(-s.lean + e * (s.wall ? 0.24 : 0.26)).setPosition(0, e * (s.wall ? 0.004 : 0.065), e * (s.wall ? 0.012 : 0.004)).premultiply(s.m);
    const n = CORNERS.length, k = 1 + 0.45 * e;
    for (let c = 0; c < n; c++) { const j = i * n + c; corner.set(...CORNERS[c]).applyMatrix4(matrix); pos.setXYZ(j, corner.x, corner.y, corner.z); col.setXYZ(j, this.lit[j * 3] * k, this.lit[j * 3 + 1] * k, this.lit[j * 3 + 2] * k); }
    for (const a of [pos, col]) { a.addUpdateRange(i * n * 3, n * 3); a.needsUpdate = true; }
  }

  /** One mesh of all sleeves that can be taken. */
  private stand(things: Bake): THREE.Mesh {
    const b = new Bake(), n = this.slots.length, uv = new Float32Array(n * QUADS * 8), r = seeded(21);
    this.slots.forEach((s, i) => {
      b.m.makeRotationX(-s.lean).premultiply(s.m);
      // The foot of a sleeve in a crate stands in shadow; those on the shelves are lit all over.
      for (let q = 0; q < QUADS; q++) { const [A0, B0, C0, D0] = CORNERS.slice(q * 4, q * 4 + 4); b.quad(A0, B0, C0, D0, '#ffffff', { k: q ? 0.8 : 1.02, k0: q ? 0.6 : s.wall ? 0.98 : 0.62 }); }
      sleevePrint(s.id, uv, i * QUADS * 8);
      if (s.wall && r() < 0.11) { things.m.copy(s.m); things.quad([-0.06, -0.046, 0.0285], [0.04, -0.046, 0.0285], [0.04, 0.008, 0.0285], [-0.06, 0.008, 0.0285], '#ffffff', { cell: cell(`note${Math.floor(r() * 6)}`) }); }
    });
    const g = b.geometry();
    for (const name of ['position', 'color']) { // Bake lays the corners of a quad in rows; CORNERS goes round
      const a = g.getAttribute(name).array as Float32Array;
      for (let i = 6; i < a.length; i += 12) for (let k = 0; k < 3; k++) [a[i + k], a[i + k + 3]] = [a[i + k + 3], a[i + k]];
    }
    g.setIndex(quadIndex(n * QUADS)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeBoundingSphere(); g.boundingSphere!.radius += 0.2;
    return new THREE.Mesh(g, this.art);
  }

  /** A row of crates on black units, and for the walls the shelves and signs above. */
  private bins({ u, v0, length, yaw, depth, wall, parts }: Run, b: Bake, stock: Bake): void {
    const count = parts.reduce((s, [, n]) => s + n, 0), pitch = length / count, r = seeded(Math.round(u * 100 + v0)), side = Math.sign(yaw), back = u - side * depth;
    /** Frames along the run: middle at v, facing the customer. */
    const here = (t: Bake, v: number, y = 0, out = 0) => t.at(u + side * out, y, -v, yaw);
    let i = 0, first = v0;
    for (const [genre, n] of parts) {
      const g0 = GENRES.indexOf(genre) * PER_GENRE, wide = n * pitch, mid = first + wide / 2;
      // The unit below: a plinth, and bays with more records where nobody has tidied.
      here(b, mid); b.box(0, 0, -depth / 2 - 0.04, wide, 0.08, depth - 0.08, '#0d0c0c', { faces: 'f' });
      for (let k = 0, bays = Math.round(wide / 1.05); k < bays; k++) unit(here(b, first + ((k + 0.5) * wide) / bays), wide / bays, depth, r);
      // Crates: lip, sloping sides, back.
      here(b, mid); b.box(0, BASE, -0.008, wide, 0.062, 0.014, WHITE, { faces: 'ufb' }); b.box(0, BASE, -depth + 0.012, wide, wall ? 0.24 : 0.285, 0.018, WHITE, { faces: 'ufb', k0: 0.6 });
      b.quad([-wide / 2, BASE + 0.004, -0.015], [wide / 2, BASE + 0.004, -0.015], [wide / 2, BASE + 0.004, -depth + 0.02], [-wide / 2, BASE + 0.004, -depth + 0.02], '#14110f', { k: 0.4 });
      for (let k = 0; k <= n; k++) { // a wall between two crates
        here(b, first + k * pitch, BASE); const x = 0.006, z0 = -0.015, z1 = -depth + 0.02, h0 = 0.062, h1 = 0.14;
        b.quad([x, 0, z0], [x, 0, z1], [x, h1, z1], [x, h0, z0], WHITE, { k0: 0.45 }).quad([-x, 0, z1], [-x, 0, z0], [-x, h0, z0], [-x, h1, z1], WHITE, { k0: 0.45 }).quad([-x, h0, z0], [x, h0, z0], [x, h1, z1], [-x, h1, z1], WHITE, { k: 1.05 });
      }
      for (let k = 0; k < n; k++, i++) {
        const v = first + (k + 0.5) * pitch, m = here(b, v, BASE + 0.008, -0.032).m.clone(), order = (k * 5 + (side > 0 ? 0 : 3)) % PER_GENRE, many = 13 + Math.floor(r() * 9), gap = 5 + Math.floor(r() * 6);
        this.slots.push({ m, lean: 0.42, wall: false, genre, id: g0 + order, lift: 0 });
        if (k % 3 === 1) b.quad([-0.07, 0.004, 0.0325], [0.07, 0.004, 0.0325], [0.07, 0.0445, 0.0325], [-0.07, 0.0445, 0.0325], '#ffffff', { cell: card(genre, k % 2 === 0) });
        // The ones behind: only what shows of them, the top of the front and the upper edge.
        let z = 0;
        for (let q = 1; q <= many; q++) {
          z -= 0.016 + r() * 0.004 + (q === gap ? 0.03 : 0); const lean = 0.4 - 0.012 * q - (q > gap ? 0.07 : 0), id = g0 + ((order + q) % PER_GENRE), [u0, v1, u1, w1] = sleeveUv(id), x = (r() - 0.5) * 0.012, top = SIZE - r() * 0.006, low = top - 0.1, V = (y: number) => v1 + ((w1 - v1) * y) / SIZE, h = SIZE / 2;
          if (z < -depth + 0.15) break;
          const tilt = matrix.makeRotationX(-lean).setPosition(x, 0, z);
          if (q === gap + 1 && k % 2 === 0) { b.m.copy(m).multiply(tilt); const black = k % 4 === 0; b.quad([-0.155, 0.2, 0.005], [0.155, 0.2, 0.005], [0.155, 0.36, 0.005], [-0.155, 0.36, 0.005], black ? '#191919' : '#f4f1ea', { k0: 0.6 }).quad([-0.12, 0.288, 0.0062], [0.12, 0.288, 0.0062], [0.12, 0.357, 0.0062], [-0.12, 0.357, 0.0062], '#ffffff', { cell: card(genre, black) }).quad([0.155, 0.2, 0.004], [-0.155, 0.2, 0.004], [-0.155, 0.36, 0.004], [0.155, 0.36, 0.004], black ? '#191919' : '#f4f1ea'); }
          stock.m.copy(m).multiply(tilt);
          stock.quad([-h, low, 0], [h, low, 0], [h, top, 0], [-h, top, 0], '#ffffff', { cell: [u0, V(low), u1, V(top)], k0: 0.25, k: 0.95 }).quad([-h, top, 0], [h, top, 0], [h, top, -0.0045], [-h, top, -0.0045], '#ffffff', { cell: [u0, w1 - 0.0015, u1, w1], k: 1.5 });
          const e = -side * h, [near, far] = side > 0 ? [-0.009, 0] : [0, -0.009]; // the edge towards the door
          stock.quad([e, low - 0.06, near], [e, low - 0.06, far], [e, top, far], [e, top, near], '#ffffff', { cell: [u0, V(low), u0 + 0.0015, V(top)], k0: 0.25, k: 1 });
        }
      }
      if (wall) {
        const at = (y: number) => b.at(back, y, -mid, yaw);
        at(0); b.quad([-wide / 2 + 0.02, 1.2, 0.006], [wide / 2 - 0.02, 1.2, 0.006], [wide / 2 - 0.02, 2.52, 0.006], [-wide / 2 + 0.02, 2.52, 0.006], '#6e4a33', { wood: true, step: 0.5 });
        ROWS.forEach((y, row) => {
          at(0); b.box(0, y - 0.024, 0.04, wide - 0.02, 0.02, 0.07, PLY, { wood: true, faces: 'udfrl', step: 0.6 }).box(0, y - 0.004, 0.0715, wide - 0.02, 0.014, 0.007, PLY, { faces: 'ufb' });
          for (let k = 0; k < n; k++) this.slots.push({ m: new Bake().at(back + side * 0.05, y - 0.003, -(first + (k + 0.5) * pitch), yaw).m, lean: 0.11, wall: true, genre, id: g0 + ((k * 5 + row * 2 + 1 + (side > 0 ? 0 : 1)) % PER_GENRE), lift: 0 });
        });
        b.at(back + side * 0.06, 2.63, -mid, yaw, 0.12); b.box(0, 0, 0, 0.96, 0.21, 0.022, BLACK, { front: sign(genre), k: 1.15, faces: 'ulrfbd' });
        for (const s of [-1, 1]) if (wide > 1.7) { b.at(back + side * 0.012, 2.74, -mid + s * 0.72, yaw); b.add(new THREE.CylinderGeometry(0.15, 0.15, 0.006, 28).rotateX(Q), '#ffffff', { cell: cell('vinyl') }); }
      } else if (side > 0) {
        // One board over both rows, across the aisles.
        const c = u - side * depth, v = first + 0.5; b.at(c, 2.3, -v); b.box(0, 0, 0, 0.98, 0.215, 0.024, BLACK, { front: sign(genre), k: 1.2, faces: 'ulrfd' }); b.at(c, 2.3, -v, Math.PI); b.box(0, 0, 0, 0.98, 0.215, 0.024, BLACK, { front: sign(genre), k: 1.2, faces: 'f' });
        b.at(c, 0, -v); for (const s of [-0.42, 0.42]) b.bar([s, 2.5, 0], [s, ROOM.height, 0], 0.003, '#9a968c', 3);
      }
      first += wide;
    }
  }

  private walls(): void {
    const { u0, u1, v0, v1, height: h } = ROOM, wide = 0.2, put = (a: number, b: number, c: number, d: number, y0: number, y1: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(c - a, y1 - y0, d - b).translate((a + c) / 2, (y0 + y1) / 2, -(b + d) / 2), this.print); m.visible = false; this.solids.push(m); this.group.add(m); };
    // What stands about: shelves and cartons behind the counter, the ladder, the stage, both front corners and the stool.
    for (const [a, b, c, d, top] of [[5.6, 16.6, 8.95, 17, 2], [8.6, 13.1, 8.95, 16.45, 2], [5.5, 15.8, 6.1, 16.4, 2], [7.95, 15.6, 8.45, 16.2, 1], [0.5, 15.8, 4.4, 17, 1], [0.3, 0.7, 1.45, 2.1, 1.2], [8.05, 0.45, 8.8, 1.25, 1.2], [0.4, 13.5, 0.8, 13.95, 0.8]]) put(a, b, c, d, 0, top);
    put(u0 - wide, 0, u0, v1, 0, h); put(u1, 0, u1 + wide, v1, 0, h); put(u0, v1, u1, v1 + wide, 0, h); // the back wall is solid across the staff door too
    put(u0, v0 - 0.3, DOOR[0], v0, 0, h); put(DOOR[1], v0 - 0.3, u1, v0, 0, h); put(DOOR[0], v0 - 0.3, DOOR[1], v0, DOOR[3], h);
    for (const [a, b, c, d, top] of Object.values(FURNITURE)) put(a, b, c, d, 0, top);
  }
}
const matrix = new THREE.Matrix4(), corner = new THREE.Vector3();

/** One bay of a black unit, front at z = 0: closed, or open with spines or cartons inside. */
function unit(b: Bake, w: number, depth: number, r: () => number): void {
  const x = w / 2, kind = r(), y0 = 0.08, rim = 0.035, inner = { l: -x + rim, r: x - rim, y0: y0 + rim, y1: BASE - 0.05 };
  b.quad([-x, BASE, 0], [x, BASE, 0], [x, BASE, -depth], [-x, BASE, -depth], BLACK, { step: 0.7 });
  if (kind < 0.35) { b.quad([-x, y0, 0], [x, y0, 0], [x, BASE, 0], [-x, BASE, 0], BLACK, { step: 0.4 }); b.quad([x - 0.004, y0, 0.001], [x, y0, 0.001], [x, BASE, 0.001], [x - 0.004, BASE, 0.001], '#0a0a0a'); return; }
  b.quad([-x, y0, 0], [x, y0, 0], [x, inner.y0, 0], [-x, inner.y0, 0], BLACK).quad([-x, inner.y1, 0], [x, inner.y1, 0], [x, BASE, 0], [-x, BASE, 0], BLACK).quad([-x, inner.y0, 0], [inner.l, inner.y0, 0], [inner.l, inner.y1, 0], [-x, inner.y1, 0], BLACK).quad([inner.r, inner.y0, 0], [x, inner.y0, 0], [x, inner.y1, 0], [inner.r, inner.y1, 0], BLACK);
  const z = -0.3; // the bay
  b.quad([inner.l, inner.y0, z], [inner.r, inner.y0, z], [inner.r, inner.y1, z], [inner.l, inner.y1, z], BLACK, { k: 0.35 }).quad([inner.l, inner.y0, 0], [inner.r, inner.y0, 0], [inner.r, inner.y0, z], [inner.l, inner.y0, z], BLACK, { k0: 0.9, k: 0.3 })
    .quad([inner.l, inner.y0, 0], [inner.l, inner.y0, z], [inner.l, inner.y1, z], [inner.l, inner.y1, 0], BLACK, { k: 0.5 }).quad([inner.r, inner.y0, z], [inner.r, inner.y0, 0], [inner.r, inner.y1, 0], [inner.r, inner.y1, z], BLACK, { k: 0.5 });
  const wide = inner.r - inner.l, full = wide * (0.6 + r() * 0.38);
  if (kind < 0.8) spineRow(b, inner.l + full / 2, inner.y0, -0.17, full, 0.2, r() < 0.5 ? 0 : 1, 0.62);
  else for (let k = 0; k < 2; k++) b.box(inner.l + wide * (0.26 + k * 0.48), inner.y0, -0.17, 0.42, 0.26 + r() * 0.08, 0.24, '#e8d3b4', { front: cell('carton'), faces: 'ulrf', k: 0.6, k0: 0.4 });
}
/** A sleeve nobody can take, standing on the current frame's y = 0 and leaning back. */
function shown(stock: Bake, x: number, y: number, z: number, id: number, yaw = 0, lean = 0.2, k = 1.15): void {
  stock.at(x, y, z, yaw, -lean); const h = SIZE / 2, [a, b, c, d] = sleeveUv(id);
  stock.quad([-h, 0, 0], [h, 0, 0], [h, SIZE, 0], [-h, SIZE, 0], '#ffffff', { cell: [a, b, c, d], k }).quad([-h, SIZE, 0], [h, SIZE, 0], [h, SIZE, -THICK], [-h, SIZE, -THICK], '#ffffff', { cell: [a, d - 0.002, c, d], k }).quad([h, 0, -THICK], [-h, 0, -THICK], [-h, SIZE, -THICK], [h, SIZE, -THICK], '#ffffff', { cell: [a, b, a + 0.002, b + 0.002], k: 0.8 });
}

function plant(b: Bake, x: number, y: number, z: number, size: number, pot: string, seed: number, leaves = 16): void {
  const r = seeded(seed), green = ['#4f8f49', '#3d7a42', '#6ba352', '#43835a'];
  b.at(x, y, z); b.rod(0, 0, 0, 0.085 * size, 0.12 * size, 0.2 * size, pot, 14, { open: true }).rod(0, 0.17 * size, 0, 0.112 * size, 0.112 * size, 0.006, '#2a1d14', 14);
  for (let i = 0; i < leaves; i++) {
    const yaw = i * 2.4 + r(), up = 0.35 + r() * 0.75, sx = Math.sin(yaw), cz = Math.cos(yaw), free = Math.min(((sx > 0 ? ROOM.u1 : ROOM.u0) - x) / sx, ((cz > 0 ? -ROOM.v0 : -ROOM.v1) - z) / cz) - 0.06; // to the nearest wall
    const long = Math.min(size * (0.28 + r() * 0.3), free / 1.3), w = long * 0.21, css = green[i % 4];
    b.at(x, y + 0.18 * size, z, yaw);
    /** Middle rib of the leaf and its edges, a bit higher than the rib; it rises and then hangs. */
    const rib = (t: number, q = 0): P => [q * w * Math.sin(Math.PI * Math.min(1, t * 0.97 + 0.03) ** 0.75), long * (up * (1 + 1.5 * t - 1.5 * t * t) - 0.12 * t) + Math.abs(q) * 0.16 * w, long * (0.3 + 0.95 * t)];
    b.bar([0, 0, 0], rib(0), 0.004 * size, '#4c6b35', 3);
    for (let j = 0; j < 4; j++) { const s = j / 4, t = (j + 1) / 4; for (const [l, r2, k] of [[-1, 0, 1], [0, 1, 1.25]] as const) b.quad(rib(s, l), rib(s, r2), rib(t, r2), rib(t, l), css, { k }).quad(rib(s, r2), rib(s, l), rib(t, l), rib(t, r2), css, { k: k * 0.75 }); }
  }
}
function stool(b: Bake, x: number, z: number, h: number, seat: string): void {
  b.at(x, 0, z); b.rod(0, h - 0.035, 0, 0.16, 0.165, 0.035, seat, 20);
  for (let i = 0; i < 4; i++) { const a = i * Q + 0.78, c = Math.cos(a), s = Math.sin(a); b.bar([c * 0.19, 0, s * 0.19], [c * 0.11, h - 0.03, s * 0.11], 0.012, BLACK, 5); b.bar([c * 0.165, h * 0.35, s * 0.165], [-s * 0.165, h * 0.35, c * 0.165], 0.007, BLACK, 4); }
}

/** Ends of the bins, posters, and the things that stand about along the walls. */
function furniture(b: Bake): void {
  for (const [[u0, v0, u1, v1], w] of [[FURNITURE.islandA, 1.2], [FURNITURE.islandB, 1.2]] as const) for (const back of [false, true]) {
    b.at((u0 + u1) / 2, 0, back ? -v1 : -v0, back ? Math.PI : 0);
    b.quad([-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, BASE, 0], [-w / 2, BASE, 0], BLACK, { step: 0.35 }); b.box(0, BASE, -0.006, w, 0.15, 0.012, WHITE, { faces: 'ufb' });
    const p = u0 < 3 ? 4 : 0; poster(b, `poster${back ? p + 2 : p}`, -0.28, 0.14, 0.34, 0.488); poster(b, `sheet${u0 < 3 ? 0 : back ? 3 : 1}`, 0.26, 0.34, 0.2, 0.28);
  }
  for (const [[, v0, , v1], u, s] of [[FURNITURE.left, ROOM.u0, 1], [FURNITURE.right, ROOM.u1, -1]] as const) for (const back of [false, true]) { b.at(u + s * 0.325, 0, back ? -v1 : -v0, back ? Math.PI : 0); b.quad([-0.325, 0, 0], [0.325, 0, 0], [0.325, BASE, 0], [-0.325, BASE, 0], BLACK, { step: 0.4 }); b.box(0, BASE, -0.006, 0.65, 0.15, 0.012, WHITE, { faces: 'ufb' }); }
  // Posters on the side walls and at the back, some skirting below.
  const wall = (u: number, v: number, name: string, y: number, w: number) => { b.at(u, 0, -v, u < 1 ? Q : u > 8 ? -Q : 0); poster(b, name, 0, y, w, w * 1.435); };
  wall(ROOM.u0, 0.95, 'poster5', 1.25, 0.6); wall(ROOM.u0, 1.68, 'poster6', 1.45, 0.5); wall(ROOM.u1, 0.8, 'poster4', 1.35, 0.5); wall(ROOM.u1, 1.5, 'poster0', 1.2, 0.62);
  wall(ROOM.u1, 11.0, 'poster3', 1.3, 0.62); wall(ROOM.u1, 11.75, 'poster7', 1.45, 0.5); wall(ROOM.u0, 13.75, 'poster0', 1.15, 0.55);
  wall(1.15, 16.995, 'poster1', 1.75, 0.6); wall(2.0, 16.995, 'poster2', 1.6, 0.7); wall(2.85, 16.995, 'poster7', 1.8, 0.56); wall(3.65, 16.995, 'poster4', 1.65, 0.66);
  for (const [u, v0, v1] of [[ROOM.u0, 0.4, 2.2], [ROOM.u0, 13.2, 17], [ROOM.u1, 0.4, 2], [ROOM.u1, 10.6, 12.1]] as const) { b.at(u, 0, -(v0 + v1) / 2, u < 1 ? Q : -Q); b.box(0, 0, 0.008, v1 - v0, 0.12, 0.016, BLACK, { faces: 'uf' }); }
  b.at(2.4, 0, -17); b.box(0, 0, 0.008, 4.1, 0.12, 0.016, BLACK, { faces: 'uf' });
  // The way to the office: lining of the hole, and a frame on this side. The leaf is a mesh of its own.
  const [a, c, , top] = STAFF_DOOR, deep = OFFICE.v0 - ROOM.v1, rim = 0.06; b.at((a + c) / 2, 0, -ROOM.v1); const x = (c - a) / 2;
  b.quad([-x, 0, 0], [-x, 0, -deep], [-x, top, -deep], [-x, top, 0], BLACK).quad([x, 0, -deep], [x, 0, 0], [x, top, 0], [x, top, -deep], BLACK).quad([-x, top, -deep], [x, top, -deep], [x, top, 0], [-x, top, 0], BLACK).quad([-x, 0.003, 0.01], [x, 0.003, 0.01], [x, 0.003, -deep], [-x, 0.003, -deep], '#8a5a32', { wood: true });
  for (const s of [-1, 1]) b.box(s * (x + rim / 2), 0, 0.02, rim, top, 0.04, BLACK, { faces: 'lrf', step: 0.5 }); b.box(0, top, 0.02, 2 * (x + rim), rim, 0.04, BLACK, { faces: 'ulrfd' });
  // Corner left of the window: a big plant, a stool, cartons just come in.
  plant(b, 0.8, 0, -0.98, 1.65, '#b8573a', 3, 17); stool(b, 1.25, -1.72, 0.46, '#d9a03a');
  b.at(0.58, 0, -1.78, 0.12); b.box(0, 0, 0, 0.36, 0.34, 0.36, '#caa06a', { front: cell('carton'), top: cell('carton') }); b.at(0.6, 0.341, -1.76, -0.2); b.box(0, 0, 0, 0.34, 0.2, 0.34, '#caa06a', { front: cell('carton'), top: cell('carton') });
  // Right of the door: flyers on the wall, a plant, umbrellas.
  plant(b, 8.55, 0, -1.02, 1.5, '#2f4a6e', 8, 15); b.at(8.2, 0, -0.62); b.rod(0, 0, 0, 0.11, 0.12, 0.5, '#4a4d50', 16, { open: true }).rod(0, 0.02, 0, 0.1, 0.1, 0.01, '#111', 12);
  for (const [x, z, css] of [[0.04, 0.02, '#b32030'], [-0.04, 0.04, '#23406b'], [0, -0.05, '#e0a52c']] as const) { b.bar([x * 0.5, 0.03, z * 0.5], [x * 1.6, 0.72, z * 1.6], 0.02, css, 7); b.tube([[x * 1.6, 0.72, z * 1.6], [x * 1.8, 0.86, z * 1.8], [x * 1.8 + 0.04, 0.9, z * 1.8], [x * 1.8 + 0.07, 0.85, z * 1.8]], 0.009, '#3a2415', 8, 5); }
  // A doormat, and a stool for who waits to listen.
  b.at((DOOR[0] + DOOR[1]) / 2, 0, -1.15); b.box(0, 0, 0, 1.5, 0.012, 0.75, '#1c1b1a', { top: cell('mat'), faces: 'ufblr', k: 1.2 });
  stool(b, 0.6, -13.72, 0.62, '#b5402c');
}

/** Steps with two rows of sleeves towards the street, and what hangs above them. */
function front(b: Bake, stock: Bake): void {
  const [u0, v0, u1, v1, h] = FURNITURE.display, mid = (u0 + u1) / 2, w = u1 - u0, steps: [v0: number, v1: number, y: number][] = [[v0, 0.66, 0.35], [0.66, 0.92, 0.67], [0.92, v1, h]];
  for (const [a, c, y] of steps) { b.at(mid, 0, -(a + c) / 2); b.box(0, 0, 0, w, y, c - a, c === v1 ? '#2d4a41' : '#35564b', { faces: 'uflr', step: 0.4 }); }
  b.at(mid, 0, -v1, Math.PI); b.quad([-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0], BLACK, { step: 0.4 }); poster(b, 'sheet1', 0.95, 0.42, 0.24, 0.336); poster(b, 'poster3', -0.9, 0.16, 0.46, 0.66); poster(b, 'poster6', -0.3, 0.16, 0.46, 0.66);
  const faces = [0, 26, 12, 44, 35, 8, 24]; // the same seven below and above, as in the photograph
  faces.forEach((id, i) => { const u = WINDOW[0] + 0.19 + i * 0.329; shown(stock, u, 0.352, -0.545, id, 0, 0.24, 1.3); shown(stock, u, 0.672, -0.805, id, 0, 0.24, 1.3); });
  const hang = (u: number, y: number, v: number, w2: number, top: number) => { b.at(u, 0, -v); for (const s of [-1, 1]) b.bar([s * w2 * 0.42, y, 0], [s * w2 * 0.42, top, 0], 0.0014, '#cfc9bb', 3); };
  for (const [u, y, v, id] of [[2.28, 2.5, 0.62, 4], [2.28, 2.06, 0.62, 18], [2.72, 2.68, 0.78, 47], [3.62, 2.72, 0.78, 33], [4.16, 2.46, 0.62, 37], [4.16, 2.02, 0.62, 15], [3.62, 2.3, 0.78, 10]] as const) { shown(stock, u, y, -v, id, 0, 0, 1.25); hang(u, y + SIZE, v, 0.2, ROOM.height); if (y < 2.2) hang(u, y + SIZE, v, 0.2, 2.5); }
  b.at(3.17, 0, -0.7); for (const [name, y] of [['poster1', 2.36]] as const) { poster(b, name, 0, y, 0.44, 0.632, 0, 1.25); b.quad([0.22, y, -0.002], [-0.22, y, -0.002], [-0.22, y + 0.632, -0.002], [0.22, y + 0.632, -0.002], PAPER, { k: 0.8 }); hang(3.17, y + 0.632, 0.7, 0.44, ROOM.height); }
  // On the top step, seen from the shop as well.
  plant(b, 1.92, h, -1.12, 0.95, '#d9cfb8', 12); plant(b, 4.5, h, -1.12, 0.75, '#c9613a', 19);
  b.at(2.75, h, -1.14, 0.2); b.box(0, 0, 0, 0.42, 0.22, 0.13, '#b5402c', { faces: 'ulrfb' }); for (const s of [-1, 1]) for (const z of [0.066, -0.066]) b.add(new THREE.CylinderGeometry(0.065, 0.065, 0.006, 18).rotateX(Q).translate(s * 0.125, 0.1, z), '#1a1a1a'); b.box(0, 0.09, 0, 0.09, 0.06, 0.136, '#e9e2d0', { faces: 'fb' }).tube([[-0.17, 0.22, 0], [-0.17, 0.29, 0], [0.17, 0.29, 0], [0.17, 0.22, 0]], 0.008, STEEL, 12, 5);
  b.at(3.55, h, -1.14, -0.1); b.box(0, 0, 0, 0.36, 0.17, 0.36, WHITE, { faces: 'ulrfb' }); for (let i = 0; i < 7; i++) shown(stock, 3.55 + i * 0.002, h + 0.1 + i * 0.001, -1.06 - i * 0.032, (i * 11 + 5) % 48, -0.1, 0.2, 1);
}

function counter(b: Bake): void {
  const [u0, v0, u1, v1, h] = FURNITURE.counter, w = u1 - u0, d = v1 - v0;
  b.at((u0 + u1) / 2, 0, -(v0 + v1) / 2);
  b.box(0, 0, -0.02, w - 0.04, 0.09, d - 0.1, '#0d0c0c', { faces: 'flb' }).box(0, h - 0.045, 0, w, 0.045, d, '#d8a868', { wood: true, faces: 'ulfbd', step: 0.5 });
  b.box(0, 0.09, 0, w - 0.05, h - 0.135, d - 0.06, BLACK, { faces: 'lb', step: 0.5 }).quad([-w / 2 + 0.025, 0.09, d / 2 - 0.045], [w / 2, 0.09, d / 2 - 0.045], [w / 2, h - 0.045, d / 2 - 0.045], [-w / 2 + 0.025, h - 0.045, d / 2 - 0.045], '#1a1512', { step: 0.6 });
  for (let x = -w / 2 + 0.06, i = 0; x < w / 2 - 0.02; x += 0.085, i++) b.box(x, 0.09, d / 2 - 0.035, 0.06, h - 0.135, 0.022, i % 5 === 2 ? '#8d5c34' : OAK, { wood: true, faces: 'flr', k0: 0.8 });
  // Open shelves on the assistant's side.
  for (let i = 0; i < 3; i++) spineRow(b.at(6.2 + i * 1.05, 0, -v1, Math.PI), 0, 0.4, -0.03 + 0.035, 0.8, 0.05, i % 2, 0.6);
  b.at(0, 0, -v0); poster(b, 'sheet0', 5.75, 0.46, 0.24, 0.336, -0.012); poster(b, 'sheet1', 8.35, 0.44, 0.24, 0.336, -0.012); poster(b, 'stickers', 7.25, 0.5, 0.42, 0.314, -0.012);
  for (const [x, m] of [[6.35, 'poster0'], [6.8, 'poster7']] as const) poster(b, m, x, 0.3, 0.34, 0.488, -0.012);

  const y = TILL.y, on = (u: number, v: number, yaw = 0, pitch = 0, up = 0) => b.at(u, y + up, -v, yaw, pitch);
  // The till: a tablet for the assistant with a small display behind it for the customer.
  on(TILL.u + 0.08, TILL.v + 0.1, 0.12); b.box(0, 0, 0, 0.22, 0.02, 0.17, '#e7e6e2', { faces: 'ulrfb' }).bar([0, 0.02, 0], [0, 0.18, 0], 0.016, '#c9c8c4', 8);
  on(TILL.u + 0.08, TILL.v + 0.1, 0.12 + Math.PI, -0.35, 0.16); b.box(0, 0, 0, 0.3, 0.205, 0.014, '#17181a', { faces: 'ulrfbd' }).quad([-0.14, 0.01, 0.0085], [0.14, 0.01, 0.0085], [0.14, 0.195, 0.0085], [-0.14, 0.195, 0.0085], '#ffffff', { cell: cell('till'), glow: true, k: 1.1 });
  on(TILL.u + 0.08, TILL.v + 0.02, 0.12, -0.3, 0.13); b.box(0, 0, 0, 0.2, 0.09, 0.014, '#17181a').quad([-0.094, 0.006, 0.0085], [0.094, 0.006, 0.0085], [0.094, 0.084, 0.0085], [-0.094, 0.084, 0.0085], '#ffffff', { cell: cell('welcome'), glow: true, k: 1.5 });
  // Card terminal on its foot.
  on(TILL.u - 0.15, TILL.v - 0.22, 0.12); b.rod(0, 0, 0, 0.055, 0.05, 0.012, '#26282b', 16).bar([0, 0.01, -0.01], [0, 0.07, -0.015], 0.012, '#26282b');
  on(TILL.u - 0.15, TILL.v - 0.22, 0.12, -0.95, 0.055); b.box(0, -0.03, 0, 0.078, 0.15, 0.024, '#1d1f22', { faces: 'ulrfbd' }).quad([-0.035, -0.023, 0.0125], [0.035, -0.023, 0.0125], [0.035, 0.086, 0.0125], [-0.035, 0.086, 0.0125], '#ffffff', { cell: cell('terminal'), glow: true, k: 0.95 });
  b.at(0, 0, 0); b.tube([[TILL.u - 0.15, y + 0.01, -TILL.v + 0.16], [TILL.u - 0.12, y + 0.006, -TILL.v + 0.02], [TILL.u - 0.02, y + 0.006, -TILL.v - 0.08]], 0.004, '#111', 12, 4);
  // Stickers and badges on a stand; the rows of badges have thickness.
  on(7.5, 12.42, -0.12, -0.16); b.box(0, 0, 0, 0.32, 0.02, 0.14, PLY, { wood: true, faces: 'ulrfb' }).box(0, 0.02, 0, 0.3, 0.224, 0.01, '#201d1b', { front: cell('stickers'), faces: 'ulrfb', k: 1.25 });
  for (let i = 0; i < 9; i++) b.add(new THREE.CylinderGeometry(0.014, 0.014, 0.006, 10).rotateX(Q).translate(-0.12 + (i % 9) * 0.03, 0.028, 0.05), ['#f2b134', '#e2572b', '#f6f2e6', '#2aa39a', '#4d84b8'][i % 5]);
  // Bell.
  on(5.52, 12.36); b.rod(0, 0, 0, 0.045, 0.045, 0.012, '#2a2826', 18).add(new THREE.SphereGeometry(0.04, 18, 8, 0, Math.PI * 2, 0, Q).scale(1, 0.8, 1).translate(0, 0.014, 0), '#f0c35a', { k: 1.3 }).rod(0, 0.044, 0, 0.004, 0.004, 0.014, '#f6dda0', 6).ball(0, 0.06, 0, 0.008, '#f6dda0', {}, 8);
  on(5.36, 12.55, 0.3, -0.25); b.box(0, 0, 0, 0.1, 0.14, 0.004, PAPER, { front: cell('sheet2'), faces: 'fb' });
  // Paper bags in a holder, a mug, a pen pot, a cactus, flyers and a crate of singles.
  on(8.02, 12.5, -0.08); b.box(0, 0, -0.04, 0.36, 0.3, 0.1, '#c89c68', { front: cell('tote'), k: 1.05 }); for (let i = 0; i < 4; i++) b.quad([-0.17, 0.3, 0.004 - i * 0.02], [0.17, 0.3, 0.004 - i * 0.02], [0.17, 0.34 - i * 0.004, 0.002 - i * 0.02], [-0.17, 0.34 - i * 0.004, 0.002 - i * 0.02], '#d9b27e').quad([0.17, 0.3, 0.002 - i * 0.02], [-0.17, 0.3, 0.002 - i * 0.02], [-0.17, 0.34 - i * 0.004, 0.001 - i * 0.02], [0.17, 0.34 - i * 0.004, 0.001 - i * 0.02], '#b98f5d');
  b.tube([[-0.2, 0.004, 0.03], [-0.2, 0.16, 0.03], [0.2, 0.16, 0.03], [0.2, 0.004, 0.03]], 0.004, STEEL, 14, 4);
  on(7.28, 12.68); b.rod(0, 0, 0, 0.038, 0.042, 0.09, '#2f7d8a', 16, { open: true }).rod(0, 0.075, 0, 0.038, 0.038, 0.002, '#4a2512', 14).add(new THREE.TorusGeometry(0.026, 0.006, 6, 12).translate(0.056, 0.045, 0), '#2f7d8a');
  on(7.74, 12.66); b.rod(0, 0, 0, 0.035, 0.035, 0.1, '#f2b134', 14, { open: true }).rod(0, 0.01, 0, 0.033, 0.033, 0.002, '#222', 10); for (const [x, z, css] of [[0.02, 0.01, '#c33'], [-0.02, 0.012, '#234'], [0.004, -0.02, '#eee'], [-0.01, -0.005, '#2f7d66']] as const) b.bar([x * 0.4, 0.015, z * 0.4], [x * 1.5, 0.16, z * 1.5], 0.004, css, 5);
  on(8.42, 12.3); b.rod(0, 0, 0, 0.045, 0.058, 0.075, '#d8d2c4', 14).add(new THREE.SphereGeometry(0.045, 12, 9).scale(0.85, 1.5, 0.85).translate(0, 0.13, 0), '#4c8a4a').add(new THREE.SphereGeometry(0.02, 8, 6).scale(1, 1.5, 1).translate(0.05, 0.14, 0), '#4c8a4a').ball(0, 0.205, 0, 0.012, '#f2688a', {}, 7);
  on(8.68, 12.55, -0.15); b.box(0, 0, 0, 0.22, 0.12, 0.3, '#7c3030', { faces: 'ulrfb' }); for (let i = 0; i < 12; i++) b.box(0, 0.11, 0.12 - i * 0.021, 0.18, 0.075, 0.004, ['#e9e2d0', '#e2572b', '#1f5fa8', '#f2b134', '#1a1a1a', '#2f7d66'][(i * 5) % 6], { faces: 'ufb' });
}

/** Record player, amplifier and headphones on a long cabinet, towards the door. */
function listening(b: Bake, stock: Bake): void {
  const [u0, v0, u1, v1, h] = FURNITURE.listening, w = u1 - u0, d = v1 - v0, c = (u0 + u1) / 2, z = -(v0 + v1) / 2;
  b.at(c, 0, z); b.box(0, h - 0.03, 0, w, 0.03, d, OAK, { wood: true, faces: 'ulrfbd', step: 0.5 }).box(0, 0.14, 0, w - 0.02, 0.03, d - 0.02, OAK, { wood: true, faces: 'ufbr' }).box(0, 0.17, -d / 2 + 0.02, w - 0.02, h - 0.2, 0.02, '#8a5a32', { wood: true, faces: 'fb', step: 0.5 });
  for (const x of [-w / 2 + 0.015, -0.4, 0.4, w / 2 - 0.015]) b.box(x, 0.14, 0, 0.026, h - 0.17, d - 0.02, OAK, { wood: true, faces: 'lrf' });
  for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) for (const q of [-0.3, 0.3]) b.rod(x, 0, q, 0.014, 0.022, 0.14, BLACK, 8);
  [-0.77, 0, 0.75].forEach((x, i) => { spineRow(b.at(c, 0, z), x - 0.05 * i, 0.17, 0.16, 0.62 - 0.06 * i, 0.3, i % 2, 0.85); });
  b.at(c, 0, z); b.box(0, 0.5, 0.0, w - 0.04, 0.02, d - 0.06, OAK, { wood: true, faces: 'ufd' }); b.box(-0.75, 0.52, 0.2, 0.44, 0.26, 0.3, '#caa06a', { front: cell('carton'), faces: 'ulrf', k: 0.8 }); spineRow(b, 0.02, 0.52, 0.16, 0.7, 0.3, 1, 0.85); b.box(0.75, 0.52, 0.2, 0.4, 0.2, 0.3, '#23406b', { faces: 'ulrf', k: 0.8 });
  // Turntable: plinth, platter (the record on it is a mesh of its own), arm.
  const { u, v, y } = DECK; b.at(u, h, -v); b.box(0.05, 0.012, 0, 0.46, 0.065, 0.36, '#6b3f22', { wood: true, faces: 'ulrfb' }).box(0.05, 0.077, 0, 0.45, 0.004, 0.35, '#22201f', { faces: 'ulrfb' }); for (const x of [-0.13, 0.23]) for (const q of [-0.13, 0.13]) b.rod(x, 0, q, 0.02, 0.018, 0.013, '#111', 8);
  b.rod(0, 0.08, 0, 0.152, 0.155, y - h - 0.0835, '#c7c4bd', 40).rod(0, y - h, 0, 0.003, 0.003, 0.012, '#eeeeee', 6);
  b.rod(0.205, 0.08, -0.1, 0.026, 0.024, 0.03, '#b9b6af', 14).tube([[0.205, 0.122, -0.14], [0.205, 0.122, -0.1], [0.2, 0.122, 0.02], [0.165, 0.12, 0.08], [0.1, 0.113, 0.085]], 0.0045, '#e4e2dc', 18, 6).rod(0.205, 0.108, -0.145, 0.016, 0.016, 0.028, '#3a3a3a', 10); b.box(0.095, 0.107, 0.086, 0.03, 0.01, 0.018, '#181818'); b.rod(-0.13, 0.08, 0.14, 0.013, 0.012, 0.012, '#d8d5ce', 10).rod(0.22, 0.08, 0.14, 0.009, 0.008, 0.01, '#ff5a3c', 8, { glow: true });
  b.at(u + 0.05, h + 0.08, -v - 0.18, 0, -0.28); b.quad([-0.22, 0, 0], [0.22, 0, 0], [0.22, 0.34, 0], [-0.22, 0.34, 0], '#57534e', { k: 0.8 }).quad([0.22, 0, -0.004], [-0.22, 0, -0.004], [-0.22, 0.34, -0.004], [0.22, 0.34, -0.004], '#57534e'); // lid, smoked
  // Amplifier with lit meters; headphones on a stand and on the hook; what is playing.
  b.at(1.5, h, -15.0); b.box(0, 0.012, 0, 0.44, 0.135, 0.34, '#7b4a28', { wood: true, faces: 'ulrb' }).box(0, 0.012, 0.172, 0.44, 0.135, 0.004, STEEL, { front: cell('hifi'), faces: 'fu', k: 1.25 }); for (const x of [-0.17, 0.17]) b.rod(x, 0, 0.1, 0.02, 0.02, 0.013, '#111', 8);
  const phones = (x: number, y0: number, q: number, yaw: number, css: string) => { b.at(x, y0, q, yaw); b.add(new THREE.TorusGeometry(0.085, 0.009, 6, 20, Math.PI), '#1d1d1d').add(new THREE.TorusGeometry(0.078, 0.008, 5, 16, Math.PI * 0.7).rotateZ(0.47), css); for (const s of [-1, 1]) { b.bar([s * 0.085, 0.01, 0], [s * 0.083, -0.04, 0], 0.006, STEEL, 5); b.add(new THREE.CylinderGeometry(0.038, 0.038, 0.026, 16).rotateZ(Q).translate(s * 0.08, -0.045, 0), css); b.add(new THREE.CylinderGeometry(0.036, 0.03, 0.016, 16).rotateZ(s * Q).translate(s * 0.06, -0.045, 0), '#151515'); } };
  b.at(2.22, h, -14.95); b.rod(0, 0, 0, 0.075, 0.075, 0.015, OAK, 20).rod(0, 0.015, 0, 0.009, 0.009, 0.235, OAK, 8).bar([-0.035, 0.25, 0], [0.035, 0.25, 0], 0.014, OAK, 8); phones(2.22, h + 0.185, -14.95, 0, '#b5402c');
  b.at(0, 0, 0); b.bar([2.32, 0.72, -14.6], [2.32, 0.72, -14.53], 0.008, STEEL); phones(2.32, 0.64, -14.545, Q, '#e9e2d0'); b.at(0, 0, 0); b.tube([[2.24, 0.55, -14.545], [2.2, 0.4, -14.54], [2.05, 0.42, -14.53], [1.95, 0.6, -14.54], [1.8, 0.92, -14.6], [1.7, 0.93, -14.8]], 0.004, '#111', 26, 4);
  b.tube([[2.15, h + 0.12, -14.95], [2.08, h + 0.02, -14.85], [1.9, h + 0.006, -14.78], [1.72, h + 0.02, -14.82]], 0.004, '#111', 18, 4);
  shown(stock, 1.9, h + 0.001, -15.22, 0, -0.1, 0.16, 1.2); shown(stock, 0.5, h + 0.001, -15.28, 24, 0.15, 0.2, 1);
  // Speakers on the wall, and a sign over it all.
  for (const [q, turn] of [[14.15, 0.18], [15.85, -0.18]] as const) { b.at(0.44, 1.72, -q, Q + turn, 0.12); b.box(0, 0, 0, 0.27, 0.42, 0.23, '#6b3f22', { wood: true, front: cell('speaker'), faces: 'ulrfbd', k: 1.1 }); b.at(0.3, 1.86, -q, Q); b.box(0, 0, 0.02, 0.1, 0.12, 0.04, BLACK); b.at(0, 0, 0); b.tube([[0.33, 1.8, -q], [0.315, 1.4, -q], [0.315, 1.05, -q + (q > 15 ? 0.3 : -0.4)], [0.4, 0.92, -15.1]], 0.004, '#111', 18, 4); }
  b.at(1.45, 2.2, -14.75); b.box(0, 0, 0, 0.82, 0.24, 0.024, BLACK, { front: cell('here'), k: 1.15, faces: 'ulrfbd' }); for (const s of [-0.36, 0.36]) b.bar([s, 0.24, 0], [s, ROOM.height - 2.2, 0], 0.003, '#9a968c', 3);
}

/** A rug, an amplifier, a guitar and a microphone: room for a small concert. */
function stage(b: Bake): void {
  b.at(2.75, 0.004, -16.2, 0.03); b.box(0, 0, 0, 2.9, 0.007, 1.35, '#7a2420', { top: cell('rug'), faces: 'ulrfb', k: 1.15, step: 0.35 });
  b.at(1.75, 0.012, -16.62, 0.22, -0.1); b.box(0, 0.015, 0, 0.62, 0.52, 0.27, BLACK, { front: cell('combo'), faces: 'ulrfb', k: 1.15 }).tube([[-0.11, 0.535, 0], [-0.08, 0.562, 0], [0.08, 0.562, 0], [0.11, 0.535, 0]], 0.011, '#2d2a27', 8, 5); for (const x of [-0.25, 0.25]) for (const z of [-0.1, 0.1]) b.rod(x, -0.005, z, 0.016, 0.018, 0.022, '#111', 8);
  // Microphone on a boom stand.
  b.at(2.95, 0.012, -15.95, 0.3); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; b.bar([0, 0.12, 0], [Math.cos(a) * 0.3, 0.01, Math.sin(a) * 0.3], 0.008, '#1c1c1c', 6); b.ball(Math.cos(a) * 0.3, 0.01, Math.sin(a) * 0.3, 0.012, '#111', {}, 6); }
  b.bar([0, 0.08, 0], [0, 0.95, 0], 0.011, '#1c1c1c', 8).bar([0, 0.9, 0], [0, 1.32, 0], 0.008, STEEL, 8).rod(0, 0.9, 0, 0.016, 0.016, 0.06, '#1c1c1c', 8).ball(0, 1.33, 0, 0.018, '#1c1c1c').bar([0, 1.29, -0.2], [0, 1.45, 0.4], 0.007, STEEL, 6).bar([0, 1.45, 0.38], [0, 1.43, 0.55], 0.016, '#26262a', 10).ball(0, 1.428, 0.575, 0.028, '#a9a7a2', {}, 12);
  b.at(0, 0, 0); b.tube([[3.09, 1.42, -15.43], [3.0, 1.1, -15.85], [2.97, 0.5, -15.94], [3.02, 0.03, -15.9], [3.2, 0.018, -16.2], [2.7, 0.018, -16.55], [2.3, 0.02, -16.4], [2.02, 0.12, -16.55]], 0.005, '#141414', 44, 4);
  // An electric guitar on its stand.
  b.at(2.42, 0.012, -16.72, -0.15, -0.16); const body = new THREE.Shape(); body.moveTo(0, 0); body.bezierCurveTo(0.17, -0.01, 0.2, 0.13, 0.14, 0.2); body.bezierCurveTo(0.1, 0.25, 0.2, 0.33, 0.13, 0.4); body.bezierCurveTo(0.09, 0.42, 0.06, 0.37, 0.03, 0.34); body.lineTo(-0.03, 0.34); body.bezierCurveTo(-0.06, 0.43, -0.13, 0.46, -0.16, 0.42); body.bezierCurveTo(-0.18, 0.33, -0.1, 0.26, -0.14, 0.2); body.bezierCurveTo(-0.2, 0.12, -0.16, -0.01, 0, 0);
  const solid = new THREE.ExtrudeGeometry(body, { depth: 0.04, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1, curveSegments: 7 }).translate(0, 0.1, 0); if (!solid.index) solid.setIndex([...Array(solid.getAttribute('position').count).keys()]); b.add(solid, '#3f9a8f', { k: 1.1 });
  b.box(0, 0.4, 0.052, 0.052, 0.6, 0.02, '#4a2c1a', { faces: 'lrfub' }).box(0.005, 1.0, 0.044, 0.075, 0.16, 0.014, '#d9b27e', { faces: 'ulrfb' }).box(0.015, 0.16, 0.048, 0.16, 0.2, 0.006, '#f2ecdc', { faces: 'ulrf' }); for (const y of [0.2, 0.26, 0.32]) b.box(0, y, 0.054, 0.08, 0.02, 0.008, '#1a1a1a', { faces: 'uf' }); for (let i = 0; i < 6; i++) b.quad([-0.0185 + i * 0.007, 0.18, 0.0665], [-0.0175 + i * 0.007, 0.18, 0.0665], [-0.0175 + i * 0.007, 1.02, 0.0665], [-0.0185 + i * 0.007, 1.02, 0.0665], '#d8d4cc', { k: 1.3 }); for (let i = 0; i < 6; i++) b.ball(i < 3 ? -0.045 : 0.055, 1.03 + (i % 3) * 0.045, 0.045, 0.01, '#c9c5bb', {}, 6);
  b.at(2.42, 0.012, -16.72, -0.15); for (const s of [-1, 1]) b.bar([s * 0.12, 0, 0.14], [s * 0.06, 0.42, -0.07], 0.008, '#1c1c1c').bar([s * 0.07, 0.1, 0.0], [s * 0.07, 0.1, 0.1], 0.008, '#1c1c1c'); b.bar([0, 0, -0.2], [0, 0.6, -0.1], 0.008, '#1c1c1c');
  stool(b, 3.55, -16.2, 0.7, '#8d5c34');
  // A lamp in the corner: its light is in SPOTS of shopBake.ts.
  b.at(0.72, 0, -16.5); b.rod(0, 0, 0, 0.14, 0.13, 0.025, BLACK, 18).bar([0, 0.02, 0], [0, 1.5, 0], 0.011, '#c79a45', 8); b.add(new THREE.CylinderGeometry(0.13, 0.2, 0.26, 20, 1, true).translate(0, 1.52, 0), '#ffc27a', { glow: true, k: 1.25 }).rod(0, 1.64, 0, 0.12, 0.12, 0.004, '#ffe0a8', 16, { glow: true, k: 1.2 }).add(new THREE.CylinderGeometry(0.185, 0.185, 0.004, 16).translate(0, 1.4, 0), '#fff0cc', { glow: true, k: 1.3 });
  plant(b, 3.86, 0, -16.62, 1.15, '#e2d8c4', 31, 18);
}

/** Dark slab with pipes, a duct, trays and the light strips. */
function ceiling(b: Bake): void {
  const { u0, u1, v0, v1, height: h } = ROOM, grey = '#6d6964';
  b.at(0, 0, 0);
  const along = (u: number, y: number, r: number, css: string, sides = 9) => { b.bar([u, y, -v0], [u, y, -v1], r, css, sides, { k: 1.2 }); for (let v = 1.2; v < v1; v += 3.1) { b.box(u, y - r - 0.004, -v, r * 2 + 0.02, 0.008, 0.03, '#a5a19a', { faces: 'fbd' }); for (const s of [-1, 1]) b.box(u + s * (r + 0.007), y - r, -v, 0.006, h - y + r, 0.03, '#a5a19a', { faces: 'lrfb' }); } };
  along(0.62, 3.36, 0.055, grey); along(0.8, 3.39, 0.03, '#a03a2c'); along(8.55, 3.34, 0.065, grey); along(8.36, 3.4, 0.028, '#b79a5a', 7);
  // The ventilation duct, with a seam every 60 cm and grilles.
  b.bar([3.32, 3.24, -0.9], [3.32, 3.24, -v1], 0.19, '#8f8d88', 18, { k: 1.25 }).add(new THREE.CircleGeometry(0.19, 18).translate(3.32, 3.24, -0.9), '#8f8d88', { k: 1.1 }); for (let v = 0.9; v < v1; v += 0.62) b.add(new THREE.CylinderGeometry(0.197, 0.197, 0.018, 18, 1, true).rotateX(Q).translate(3.32, 3.24, -v), '#a8a6a0', { k: 1.25 });
  for (const v of [2.8, 7.2, 11.6]) b.box(3.32, 3.035, -v, 0.16, 0.03, 0.6, '#3a3836', { faces: 'lrfbd' });
  for (const v of [2.6, 7.4, 12.4]) b.bar([u0, 3.43, -v], [u1, 3.43, -v], 0.035, grey, 7, { k: 1.2 }); // into the side walls
  for (const v of [5.1, 10.1, 15]) b.box((u0 + u1) / 2, h - 0.16, -v - 0.001, u1 - u0, 0.16, 0.22, '#79716a', { faces: 'fbd', step: 0.5 }); // beams
  b.box(6.2, 3.3, -(v0 + v1) / 2, 0.22, 0.012, v1 - v0, '#57534e', { faces: 'ud', step: 0.6 }); for (const s of [-1, 1]) b.box(6.2 + s * 0.11, 3.3, -(v0 + v1) / 2, 0.006, 0.05, v1 - v0, '#57534e', { faces: 'lr', step: 0.8 }); // cable tray
  for (const [x, css] of [[6.14, '#1a1a1a'], [6.18, '#c9c5bb'], [6.24, '#2b4f86']] as const) b.bar([x, 3.325, -v0], [x, 3.325, -v1], 0.012, css, 4);
  for (const [u, v] of STRIPS) {
    b.at(u, STRIP.y, -v, STRIP.turn); b.box(0, 0.0, 0, STRIP.length, 0.055, 0.062, '#dedbd4', { faces: 'ulrfb', k: 1.1 }).box(0, -0.012, 0, STRIP.length - 0.03, 0.012, 0.05, '#fff2d8', { faces: 'dfblr', glow: true, k: 2.6 });
    for (const s of [-0.45, 0.45]) b.bar([s, 0.05, 0], [s, h - STRIP.y, 0], 0.0025, '#a5a19a', 3);
  }
}

/** Tall shelves behind the counter. */
function backShelves(b: Bake, stock: Bake): void {
  const r = seeded(44), depth = 0.34, top = 2.32, levels = [0.1, 0.52, 0.94, 1.36, 1.78];
  const shelf = (u: number, v: number, yaw: number, w: number, bays: number, cover: number[]) => {
    const here = () => b.at(u, 0, -v, yaw), bay = w / bays; here();
    b.box(0, 0, depth / 2, w, 0.1, depth - 0.03, '#17120e', { faces: 'f' }).quad([-w / 2, 0.1, 0.01], [w / 2, 0.1, 0.01], [w / 2, top, 0.01], [-w / 2, top, 0.01], '#5f4029', { wood: true, k: 0.55, step: 0.5 });
    for (const y of [...levels, top - 0.02]) b.box(0, y - 0.022, depth / 2, w, 0.022, depth, '#b5824d', { wood: true, faces: 'ufd', step: 0.5 });
    for (let i = 0; i <= bays; i++) b.box(-w / 2 + i * bay, 0, depth / 2, 0.026, top, depth, '#b5824d', { wood: true, faces: 'lrf', step: 0.6 });
    let n = 0;
    for (const y of levels) for (let i = 0; i < bays; i++) {
      const x0 = -w / 2 + i * bay + 0.02, room0 = bay - 0.04, kind = r(); here();
      if (y > 1.3 && kind < 0.36) { for (const s of [-0.24, 0.24]) { const id = cover[n++ % cover.length], x = x0 + room0 / 2 + s * (room0 / 0.8), c = Math.cos(yaw), q = Math.sin(yaw), z = 0.2; shown(stock, u + x * c + z * q, y + 0.001, -v - x * q + z * c, id, yaw, 0.16, 1.05); } }
      else if (kind > 0.82) for (let k = 0; k < 2; k++) b.box(x0 + room0 * (0.26 + k * 0.48), y, 0.17, room0 * 0.44, 0.2 + r() * 0.14, 0.28, '#caa06a', { front: cell('carton'), faces: 'ulrf', k: 0.85 });
      else { const full = room0 * (0.62 + r() * 0.36); spineRow(b, x0 + full / 2, y, 0.16, full, 0.29, r() < 0.5 ? 0 : 1, 0.95); if (room0 - full > 0.16) b.box(x0 + full + 0.09, y, 0.17, 0.12, 0.1 + r() * 0.1, 0.16, ['#b5402c', '#2f7d8a', '#e0b23c', '#e9e2d0'][Math.floor(r() * 4)], { faces: 'ulrf' }); }
    }
    here(); for (let i = 0; i < bays; i++) if (r() < 0.75) b.box(-w / 2 + (i + 0.5) * bay + (r() - 0.5) * 0.2, top, 0.17, 0.36 + r() * 0.16, 0.2 + r() * 0.16, 0.3, '#caa06a', { front: cell('carton'), faces: 'ulrf' });
  };
  shelf(7.1, ROOM.v1, 0, 2.94, 4, [29, 9, 21, 46, 2, 33, 14]); shelf(ROOM.u1, 14.78, -Q, 3.3, 4, [4, 40, 27, 19, 35, 7]);
  // The step ladder leans where the assistant reaches for the top shelf.
  b.at(5.78, 0, -16.1, Q * 0.9); for (const s of [-1, 1]) b.bar([s * 0.2, 0, 0.22], [s * 0.15, 1.12, -0.02], 0.016, '#c9c6bf', 6).bar([s * 0.19, 0, -0.3], [s * 0.15, 1.1, -0.06], 0.013, '#b5402c', 6);
  for (let i = 1; i < 5; i++) { const y = i * 0.265, f = y / 1.12; b.box(0, y, 0.22 - 0.24 * f, 0.39 - 0.1 * f, 0.02, 0.1, i === 4 ? '#b5402c' : '#c9c6bf', { faces: 'ulrfbd' }); }
  b.at(8.2, 0, -15.9, 0.5); b.box(0, 0, 0, 0.4, 0.34, 0.36, '#caa06a', { front: cell('carton'), top: cell('carton') }); b.at(8.18, 0.341, -15.92, 0.2); b.box(0, 0, 0, 0.38, 0.3, 0.34, '#caa06a', { front: cell('carton'), top: cell('carton') });
}

/** Where the stars of the sign are, in its own frame. */
const stars: P[] = STARS.map(([x, y]) => [-SIGN.w / 2 + 1.04 + x * 1.2, 0.12 + y * 1.2, 0.03]);
/** The Big Dipper over the counter: the seven stars, joined up. */
function starSign(b: Bake): void {
  const { u, v, y, w, h } = SIGN; b.at(u, y, -v);
  b.box(0, 0, 0, w, h, 0.03, '#0a0d18', { faces: 'ulrbd' }).quad([-w / 2, 0, 0.0155], [w / 2, 0, 0.0155], [w / 2, h, 0.0155], [-w / 2, h, 0.0155], '#ffffff', { cell: cell('board'), glow: true, k: 0.95 });
  for (const [x, y0, a, c] of [[0, 0, w + 0.04, 0.02], [0, h - 0.02, w + 0.04, 0.02]] as const) b.box(x, y0, 0.0, a, c, 0.05, OAK, { wood: true, faces: 'ulrfbd' }); for (const s of [-1, 1]) { b.box((s * w) / 2, 0.02, 0, 0.02, h - 0.04, 0.05, OAK, { wood: true, faces: 'lrfb' }); b.bar([s * 1.0, h, 0], [s * 1.0, ROOM.height - y, 0], 0.005, STEEL, 5); }
  for (const [i, j] of LINES) b.bar(stars[i], stars[j], 0.0045, '#ffdf9e', 5, { glow: true, k: 1.15 });
  stars.forEach(([x, y0, z], i) => b.ball(x, y0, z, i === 3 ? 0.017 : 0.023, '#fff0c9', { glow: true, k: 2.6 }, 12));
}
/** Soft light around what shines. */
function halos(): THREE.BufferGeometry {
  const b = new Bake(), o = (k: number) => ({ cell: cell('glow'), glow: true, k }), card2 = (x: number, y: number, z: number, r: number, css: string, k: number) => b.quad([x - r, y - r, z], [x + r, y - r, z], [x + r, y + r, z], [x - r, y + r, z], css, o(k));
  b.at(SIGN.u, SIGN.y, -SIGN.v); stars.forEach(([x, y], i) => card2(x, y, 0.058 + i * 0.0004, 0.17, '#ffcf7d', 0.85));
  b.at(0, 0, 0); card2(0.72, 1.52, -16.27, 0.62, '#ff9d45', 0.35);
  for (const [u, v] of STRIPS) { b.at(u, STRIP.y - 0.02, -v, STRIP.turn); b.quad([-0.75, 0, 0.2], [-0.75, 0, -0.2], [0.75, 0, -0.2], [0.75, 0, 0.2], '#ffe2b0', o(0.3)); }
  return b.geometry();
}
