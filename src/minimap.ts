import type { NetworkData } from './map';
import type { Service } from './sim/service';
import type { Street } from './world/traffic/drivers';

const CELL = 250, RANGE = 420; // metres
interface Place { x: number; z: number; dx: number; dz: number }
interface Dot { x: number; z: number; r: number; color: string }

/** Heading-up track map. The line ahead is drawn the way the points are set, so a choice shows before it is taken. */
/** Milliseconds between drawings. */
const EVERY = 30;

export class Minimap {
  readonly canvas = document.createElement('canvas');
  /** The other trams about, as places along each. */
  others: { p: number[]; color: string }[] = [];
  /** Places worth a visit. */
  marks: Dot[] = [];
  private cells = new Map<string, Set<number>>();
  private size = 200;
  private known = new WeakMap<readonly Street[], Path2D>();
  private drawn = -Infinity;

  constructor(private readonly net: NetworkData) {
    this.canvas.id = 'minimap';
    this.canvas.width = this.canvas.height = this.size * 2;
    net.edges.forEach((e, i) => {
      for (let k = 0; k < e.p.length; k += 20) this.cell(e.p[k], e.p[k + 1]).add(i);
      this.cell(e.p[e.p.length - 2], e.p[e.p.length - 1]).add(i);
    });
  }

  private cell(x: number, z: number): Set<number> {
    const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    let set = this.cells.get(key);
    if (!set) this.cells.set(key, (set = new Set()));
    return set;
  }

  /** So small a picture need not be made anew for every one of the game's. */
  private get due(): boolean { const now = performance.now(); if (now - this.drawn < EVERY) return false; this.drawn = now; return true; }

  /** The tram being driven, with the way its points are set. */
  drawTram(service: Service): void {
    if (!this.due) return;
    const { path, tram } = service, at = path.pose(tram.s), ahead: number[] = [at.x, at.z], dots: Dot[] = [];
    if (!service.loose) for (let s = tram.s + 8; s < Math.min(path.end, tram.s + RANGE); s += 8) { const p = path.pose(s); ahead.push(p.x, p.z); }
    if (service.points) { const p = path.pose(service.points.s); dots.push({ x: p.x, z: p.z, r: 9, color: '#ffc53d' }); }
    if (service.current && service.toStop < RANGE) { const p = path.pose(service.current.s); dots.push({ x: p.x, z: p.z, r: 8, color: '#f2f5f6' }); }
    this.draw(at, [], { p: ahead, color: '#5aa9e6' }, dots);
  }

  /** The van, with the streets around it and the tram it looks after. */
  drawCar(at: Place, streets: readonly (readonly Street[])[], tram: { p: number[]; color: string }): void { if (this.due) this.draw(at, streets, tram, this.marks); }

  private streets(list: readonly Street[]): Path2D {
    let path = this.known.get(list);
    if (!path) {
      this.known.set(list, path = new Path2D());
      for (const { p } of list) for (let i = 0; i < p.length; i += 2) if (i) path.lineTo(p[i], p[i + 1]); else path.moveTo(p[0], p[1]);
    }
    return path;
  }

  private draw(at: Place, streets: readonly (readonly Street[])[], line: { p: number[]; color: string }, dots: Dot[]): void {
    const c = this.canvas.getContext('2d')!, px = this.canvas.width, k = px / (RANGE * 1.25);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, px, px);
    // Rotate so travel points up, with the tram low in the frame: what lies ahead matters most.
    c.translate(px / 2, px * 0.78);
    c.rotate(-Math.atan2(at.dx, -at.dz));
    c.scale(k, k);
    c.translate(-at.x, -at.z);
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = '#3a4a53'; c.lineWidth = 7;
    for (const s of streets) c.stroke(this.streets(s));

    const seen = new Set<number>(), r = Math.ceil(RANGE / CELL) + 1, cx = Math.floor(at.x / CELL), cz = Math.floor(at.z / CELL);
    for (let i = cx - r; i <= cx + r; i++) for (let j = cz - r; j <= cz + r; j++) this.cells.get(`${i},${j}`)?.forEach((e) => seen.add(e));
    c.strokeStyle = '#6d818c'; c.lineWidth = 3;
    c.beginPath();
    for (const i of seen) {
      const p = this.net.edges[i].p;
      for (let q = 0; q < p.length; q += 6) if (q) c.lineTo(p[q], p[q + 1]); else c.moveTo(p[0], p[1]);
      c.lineTo(p[p.length - 2], p[p.length - 1]);
    }
    c.stroke();

    c.strokeStyle = line.color; c.lineWidth = streets.length ? 11 : 6;
    c.beginPath();
    for (let i = 0; i < line.p.length; i += 2) if (i) c.lineTo(line.p[i], line.p[i + 1]); else c.moveTo(line.p[0], line.p[1]);
    c.stroke();

    c.lineWidth = 11;
    for (const o of this.others) { c.strokeStyle = o.color; c.beginPath(); for (let i = 0; i < o.p.length; i += 2) if (i) c.lineTo(o.p[i], o.p[i + 1]); else c.moveTo(o.p[0], o.p[1]); c.stroke(); }

    for (const d of dots) { c.fillStyle = d.color; c.beginPath(); c.arc(d.x, d.z, d.r, 0, 7); c.fill(); }
    c.translate(at.x, at.z); c.rotate(Math.atan2(at.dx, -at.dz));
    c.fillStyle = '#f2f5f6'; c.beginPath(); c.moveTo(0, -14); c.lineTo(9, 10); c.lineTo(-9, 10); c.fill();
  }
}
