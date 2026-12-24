import { Backdrop } from './backdrop';
import type { Base } from './car/bases';
import type { Link, NetworkData, StopSite } from './map';
import { along, lineOf, nearest, siteOf, step, type CarShift } from './pick';
import type { Place } from './sim/travel';
import { METRO_PLAN } from './sim/metroplan';
import type { Mode } from './sim/types';

/** Line colours as tagged on the OpenStreetMap route relations. A line that is not listed gets the interface accent. */
const COLORS: Record<string, string> = { 11: '#82c341', 12: '#a066aa', 13: '#00b26b', 15: '#82c341', 17: '#ed1b2f', 18: '#fdb913', 19: '#f7942a', ...Object.fromEntries(METRO_PLAN.map((l) => [l.id, l.color])) };
export const ACCENT = '#5aa9e6';
/** The metro's track on the map, and its colour in the menu. */
export const METRO = '#f08a3c';
/** How far from a stop, in px, one can point and still mean it. Fingers are less exact than a mouse. */
const REACH = 18, TOUCH = 22;
const ZOOM = 8;

type Point = [number, number];
export type Box = [number, number, number, number];
type Spot = { x: number; y: number };
export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** The middle of the view along one axis, kept on the network, so that it can be moved at any zoom but never lost. */
export const within = (mid: number, from: number, to: number) => Math.max(from, Math.min(to, mid));
/** The same after zooming out: the middle of the network if there is room for all of it, otherwise no further than its edge. `size` and `pad` in pixels, `k` pixels per metre. */
export function settled(mid: number, from: number, to: number, size: number, pad: number, k: number): number {
  const room = (size / 2 - pad) / k;
  return from + room >= to - room ? (from + to) / 2 : Math.max(from + room, Math.min(to - room, mid));
}

/** The edges of the tram network, or of the metro, as drawn: from Jar to Bekkestua, under the trams' wire, both have the same track. */
const drawn = (net: NetworkData, metro: boolean) => net.edges.filter((e) => !e.depot && (!!e.third === metro || (!metro && !!e.wire))).map((e) => simplify(pairs(e.p), 8));
/** The whole T-bane as public/map/backdrop.json draws it, from Kolsås to Vestli and Frognerseteren to Mortensrud: the metro's map shows all of it, the part still to come grey. */
export const TBANE = { x0: -12700, z0: -7086, x1: 11282, z1: 7849 } as const;
/**
 * What the map is fitted to: the track the trams run on and their depots, or the whole T-bane with the metro's track.
 */
export function boxOf(net: NetworkData, metro: boolean): { x0: number; z0: number; x1: number; z1: number } {
  const own = drawn(net, metro).flat();
  const all = [...own, ...(metro ? [] : net.depots.map((d) => spot(net, d.start, d.start.s)))], xs = all.map((p) => p[0]), zs = all.map((p) => p[1]);
  const min = (v: number[]) => v.reduce((a, b) => Math.min(a, b), Infinity), max = (v: number[]) => v.reduce((a, b) => Math.max(a, b), -Infinity);
  if (metro) { xs.push(TBANE.x0, TBANE.x1); zs.push(TBANE.z0, TBANE.z1); }
  return { x0: min(xs), x1: max(xs), z0: min(zs), z1: max(zs) };
}
function spot(net: NetworkData, link: Link, s: number): Point {
  const { p, length } = net.edges[link.edge], n = p.length / 2 - 1;
  const t = Math.max(0, Math.min(n, (s / length) * n)), i = Math.min(n - 1, Math.floor(t)), f = t - i;
  return [p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * f, p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * f];
}

/** What the map can show: either network, or both together. */
export type View = 'tram' | 'metro' | 'both';
/** What each of the maps shows: its stops, whether each is the metro's, the lines there, and what it is fitted to. */
interface Sheet { stops: Place[]; deep: boolean[]; lines: string[][]; box: ReturnType<typeof boxOf> }

/**
 * The network to scale, north up, for picking where to start. Redrawn in pixels on every change so that text and strokes
 * keep their size. On the metro its track and stations come to the front, and the trams' network stays faint behind.
 * With both, each network has its own colour, and any stop of either can be picked.
 */
export class NetworkMap {
  /** A stop of the trams, or a station of the `metro`: some names are both. */
  onStop: (name: string, metro: boolean) => void = () => {};
  onDepot: (id: string) => void = () => {};

  private readonly svg: SVGSVGElement;
  /** The fjord, the forest and the streets, under everything else. */
  private readonly land: Backdrop;
  private readonly world: SVGGElement;
  /** The name of the stop pointed at, above everything else. */
  private readonly tip: SVGGElement;
  private readonly zooms: HTMLButtonElement[];
  private readonly base: Point[][];
  /** The metro's own track. */
  private readonly tube: Point[][];
  private readonly sheets: Record<View, Sheet>;
  private readonly text = document.createElement('canvas').getContext('2d')!;
  private mode?: Mode | CarShift;
  private view: View = 'tram';
  /** Where the stops are on the screen, then the pins of the depots. */
  private spots: Spot[] = [];
  private pins: { id: string; name: string }[] = [];
  /** The stops of the line being driven, in order, as indices into `stops`. */
  private route: number[] = [];
  private chosen = -1;
  private hover = -1;
  /** The stop the keyboard was at last. */
  private roam = -1;
  private zoom = 1;
  private middle?: Point;
  private scale = 1;
  private frame = 0;

  /** `trams` and `stations` are the places of the two networks, without the depots. */
  constructor(private readonly net: NetworkData, trams: Place[], stations: Place[], private readonly bases: Base[], private readonly root: HTMLElement) {
    root.innerHTML = `<svg role="group" aria-label="Map of the tram network"><g></g><g class="tip"></g></svg>
      <div class="zoom"><button type="button" aria-label="Zoom in" title="Zoom in">+</button><button type="button" aria-label="Zoom out" title="Zoom out">−</button></div>`;
    this.svg = root.querySelector('svg')!;
    [this.world, this.tip] = this.svg.querySelectorAll('g');
    this.zooms = [...root.querySelectorAll('button')];
    this.land = new Backdrop(root, (text, font) => { this.text.font = `${font} "Avenir Next", "Segoe UI", "Helvetica Neue", sans-serif`; return this.text.measureText(text).width; }, () => this.draw());
    const sheet = (stops: Place[], metro: boolean): Sheet => ({ stops, deep: stops.map(() => metro), lines: stops.map((p) => [...new Set(p.platforms.flatMap((f) => f.lines))].sort()), box: boxOf(net, metro) });
    const tram = sheet(trams, false), metro = sheet(stations, true), a = tram.box, b = metro.box;
    this.sheets = { tram, metro, both: { stops: [...trams, ...stations], deep: [...tram.deep, ...metro.deep], lines: [...tram.lines, ...metro.lines], box: { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), z0: Math.min(a.z0, b.z0), z1: Math.max(a.z1, b.z1) } } };
    this.base = drawn(net, false); this.tube = drawn(net, true);
    this.listen();
    new ResizeObserver(() => this.draw()).observe(this.svg);
  }

  /** Another `view` than before is a fresh one of the whole of it. */
  show(mode: Mode | CarShift, animate: boolean, view: View = 'tram'): void {
    if (view !== this.view) { this.view = view; this.zoom = 1; this.middle = undefined; this.roam = this.hover = -1; }
    this.mode = mode; this.draw(animate); this.reveal(this.chosen);
  }

  private get stops(): Place[] { return this.sheets[this.view].stops; }
  private get lines(): string[][] { return this.sheets[this.view].lines; }
  private get box(): Sheet['box'] { return this.sheets[this.view].box; }
  private at(link: Link, s: number): Point { return spot(this.net, link, s); }

  // --- pointing at it ---

  private listen(): void {
    const { svg } = this, down = new Map<number, Spot>();
    let moved = 0;
    const at = (e: MouseEvent): Spot => { const r = svg.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const over = (e: MouseEvent, reach: number) => { const { x, y } = at(e); return nearest(this.spots, x, y, reach); };
    const on = (e: Event) => Number((e.target as Element).closest('[data-at]')?.getAttribute('data-at') ?? -1);
    const look = (i: number) => { if (i !== this.hover) { this.hover = i; this.point(); } };

    svg.addEventListener('pointerdown', (e) => { if (!down.size) moved = 0; down.set(e.pointerId, at(e)); });
    svg.addEventListener('pointermove', (e) => {
      const p = at(e), was = down.get(e.pointerId);
      if (e.pointerType !== 'touch') look(down.size ? -1 : over(e, REACH));
      if (!was) return;
      const other = [...down].find(([id]) => id !== e.pointerId)?.[1], by = Math.hypot(p.x - was.x, p.y - was.y);
      moved += by;
      if (!other && moved < 6) return;
      if (other) this.magnify(Math.hypot(p.x - other.x, p.y - other.y) / (Math.hypot(was.x - other.x, was.y - other.y) || 1), (p.x + other.x) / 2, (p.y + other.y) / 2);
      else this.pan(p.x - was.x, p.y - was.y);
      svg.setPointerCapture(e.pointerId);
      down.set(e.pointerId, p);
    });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) svg.addEventListener(end, (e) => down.delete(e.pointerId));
    svg.addEventListener('pointerleave', (e) => { down.delete(e.pointerId); look(-1); });
    svg.addEventListener('click', (e) => {
      if (moved >= 6) return void (moved = 0); // that was a drag
      const i = on(e); // only from a screen reader, as the marks let the pointer through
      this.pick(i >= 0 ? i : over(e, (e as PointerEvent).pointerType === 'touch' ? TOUCH : REACH));
    });
    // Where the page itself scrolls, on phones, the wheel is for that.
    svg.addEventListener('wheel', (e) => { if (e.ctrlKey || innerWidth >= 820) { e.preventDefault(); const p = at(e); this.magnify(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : e.ctrlKey ? 0.01 : 0.002)), p.x, p.y); } }, { passive: false });
    this.zooms.forEach((b, i) => b.addEventListener('click', () => {
      const { width, height } = svg.getBoundingClientRect(), c = this.spots[this.chosen], seen = c && c.x > 0 && c.x < width && c.y > 0 && c.y < height;
      this.magnify(i ? 1 / 1.8 : 1.8, seen ? c.x : width / 2, seen ? c.y : height / 2);
    }));

    svg.addEventListener('keydown', (e) => {
      const i = on(e);
      if (i < 0 || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Enter' || e.key === ' ') this.pick(i);
      else if (i < this.stops.length && e.key.startsWith('Arrow')) {
        this.roam = step(this.spots.slice(0, this.stops.length), i, e.key, this.route);
        this.reveal(this.roam);
        this.world.querySelector(`[data-at="${i}"]`)?.setAttribute('tabindex', '-1');
        const to = this.world.querySelector<SVGElement>(`[data-at="${this.roam}"]`)!;
        to.setAttribute('tabindex', '0');
        to.focus({ preventScroll: true });
      } else return;
      e.preventDefault(); // Enter would submit the form, the others scroll
    });
    for (const move of ['focusin', 'focusout']) this.root.addEventListener(move, () => this.point()); // on the map itself they would let it take the focus
  }

  private pick(i: number): void {
    const pin = this.pins[i - this.stops.length];
    if (pin) this.onDepot(pin.id); else if (i >= 0) { this.roam = i; this.onStop(this.stops[i].name, this.sheets[this.view].deep[i]); }
  }

  private magnify(by: number, x: number, y: number): void {
    const { width: w, height: h } = this.svg.getBoundingClientRect(), zoom = Math.max(1, Math.min(ZOOM, this.zoom * by)), k = this.scale, to = (k * zoom) / this.zoom;
    if (!this.middle || (zoom === this.zoom && by >= 1)) return;
    // What is under the pointer stays there, but zooming out brings the whole network back into view.
    this.middle = [this.middle[0] + (x - w / 2) * (1 / k - 1 / to), this.middle[1] + (y - h / 2) * (1 / k - 1 / to)];
    if (by < 1) {
      const { x0, x1, z0, z1 } = this.box, [padX, padY] = this.pads(w, h);
      this.middle = [settled(this.middle[0], x0, x1, w, padX, to), settled(this.middle[1], z0, z1, h, padY, to)];
    }
    this.scale = to; this.zoom = zoom;
    this.later();
  }
  private pan(x: number, y: number): void {
    if (this.middle) { this.middle = [this.middle[0] - x / this.scale, this.middle[1] - y / this.scale]; this.later(); }
  }
  private pads(w: number, h: number): Point { return pads(w, h); }
  /** Brings a stop into view. */
  private reveal(i: number): void {
    const { width: w, height: h } = this.svg.getBoundingClientRect(), { x, y } = this.spots[i] ?? {}, edge = 16;
    if (w < 50 || h < 50) return; // on the page that is not up
    if (x === undefined || !this.middle || (x > edge && x < w - edge && y > edge && y < h - edge)) return;
    this.middle = [this.middle[0] + (x - w / 2) / this.scale, this.middle[1] + (y - h / 2) / this.scale];
    this.draw();
  }
  private later(): void { this.frame ||= requestAnimationFrame(() => { this.frame = 0; this.draw(); }); }

  /** Rings the stop or depot pointed at, or else the one the keyboard is at, and says its name at once. */
  private point(): void {
    const focus = this.world.querySelector(':focus-visible')?.getAttribute('data-at'), i = this.hover >= 0 ? this.hover : Number(focus ?? -1);
    const at = this.spots[i], { width: w } = this.svg.getBoundingClientRect();
    this.svg.style.cursor = this.hover >= 0 ? 'pointer' : '';
    if (!at) return void (this.tip.innerHTML = '');
    const stop = this.stops[i], name = stop?.name ?? this.pins[i - this.stops.length].name, lines = stop ? this.lines[i].join(' ') || (this.sheets[this.view].deep[i] ? '' : 'no line') : ''; // the metro's stations still to come have no line
    const size = (text: string, font: string) => { this.text.font = `${font} "Avenir Next", "Segoe UI", "Helvetica Neue", sans-serif`; return this.text.measureText(text).width; };
    const a = size(name, '600 15px'), b = lines ? size(lines, '500 13px') + 10 : 0, width = a + b + 20, gap = stop ? 14 : 18;
    const x = Math.max(4, Math.min(w - width - 4, at.x - width / 2)), y = at.y - gap - 28 < 4 ? at.y + gap : at.y - gap - 28;
    this.tip.innerHTML = `${stop ? `<circle cx="${at.x.toFixed(1)}" cy="${at.y.toFixed(1)}" r="10"/>` : ''}<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><rect width="${width.toFixed(1)}" height="28" rx="6"/>
      <text x="10" y="14" dy=".35em">${esc(name)}</text>${lines && `<text class="lines" x="${(a + 20).toFixed(1)}" y="14" dy=".35em">${esc(lines)}</text>`}</g>`;
  }

  // --- drawing ---

  private draw(animate = false): void {
    const { width: w, height: h } = this.svg.getBoundingClientRect(), { mode, net, view } = this, { deep } = this.sheets[view];
    /** The metro is on the map, and both are. */
    const metro = view !== 'tram', both = view === 'both';
    if (w < 50 || h < 50 || !mode) return;
    const { x0, x1, z0, z1 } = this.box, small = w < 400 || h < 400, [padX, padY] = this.pads(w, h);
    const k = this.zoom * Math.min((w - 2 * padX) / (x1 - x0 || 1), (h - 2 * padY) / (z1 - z0 || 1));
    this.middle ??= [(x0 + x1) / 2, (z0 + z1) / 2];
    this.middle = [within(this.middle[0], x0, x1), within(this.middle[1], z0, z1)];
    const ox = w / 2 - (this.middle[0] - x0) * k, oy = h / 2 - (this.middle[1] - z0) * k;
    this.scale = k;
    this.land.draw(k, ox - x0 * k, oy - z0 * k);
    const px = ([x, z]: Point): Point => [ox + (x - x0) * k, oy + (z - z0) * k];
    const path = (line: Point[]) => line.map((p, i) => `${i ? 'L' : 'M'}${px(p).map((v) => v.toFixed(1)).join(' ')}`).join('');
    const inside = (x: number, y: number) => x > -10 && x < w + 10 && y > -10 && y < h + 10;
    /** Points every 6 px of what is in sight, to keep names off it. */
    const dotted = (line: Point[]) => {
      const dots: Point[] = [];
      line.map(px).forEach((p, i, all) => {
        if (!i) return void dots.push(p);
        const q = all[i - 1], n = Math.max(1, Math.round(Math.hypot(p[0] - q[0], p[1] - q[1]) / 6));
        for (let j = 1; j <= n; j++) { const x = q[0] + ((p[0] - q[0]) * j) / n, y = q[1] + ((p[1] - q[1]) * j) / n; if (inside(x, y)) dots.push([x, y]); }
      });
      return dots;
    };

    const line = mode.kind === 'line' ? lineOf(net, mode.line) : undefined, dir = line && mode.kind === 'line' ? line.dirs[mode.dir] : undefined, from = mode.kind === 'line' ? mode.from ?? 0 : 0;
    const named = (name: string | undefined) => this.stops.findIndex((p) => p.name === name);
    /** By its platform, as both networks may have a stop of the name. */
    const index = (site: StopSite | undefined) => { const i = site ? this.stops.findIndex((p) => p.platforms.some((f) => f.site.id === site.id)) : -1; return i < 0 ? named(site?.name) : i; };
    this.route = dir?.stops.map((i) => index(net.stops[i])) ?? [];
    this.chosen = dir ? this.route[from] : mode.kind === 'line' ? -1 : mode.site !== undefined ? index(siteOf(net, mode.site)) : named(mode.kind === 'car' ? this.bases.find((b) => b.id === mode.from)?.name : undefined);
    const last = this.route.at(-1) ?? -1;
    const marks = this.stops.map((p) => px([p.x, p.z]));
    dir?.stops.forEach((i, n) => { const s = net.stops[i]; marks[this.route[n]] = px(this.at(s, s.s)); }); // on the route exactly, not between the platforms

    const out = [`<path class="base${dir ? '' : view === 'metro' ? ' faint' : ' lit'}" d="${this.base.map(path).join('')}"/>`], rails = (both ? [...this.base, ...this.tube] : metro ? this.tube : this.base).flatMap(dotted);
    if (metro) out.push(`<path class="tube${both ? ` own${dir ? ' quiet' : ''}` : ''}"${both ? ` style="--line:${METRO}"` : ''} d="${this.tube.map(path).join('')}"/>`);
    let track: Point[] = [];
    if (dir) {
      const raw: Point[] = [];
      for (const link of dir.path) { const p = pairs(net.edges[link.edge].p); raw.push(...(link.dir === 1 ? p : p.reverse())); }
      // From stop to stop: the loops before the first and after the last are not part of the trip.
      const stops = along(net, dir), [whole] = cut(raw, stops.at(-1)!), [before, after] = cut(whole, stops[from]);
      const route = simplify(after, 6), dots = dotted(route);
      if (from) { const past = simplify(before, 6); track.push(...dotted(past)); out.push(`<path class="route past" d="${path(past)}"/>`); }
      out.push(`<path class="route${animate ? ' draw' : ''}" pathLength="1" d="${path(route)}"/>`);
      track = track.concat(dots);
      // A few arrows, where the stops leave most room for them.
      const room = dots.map((p, i) => ({ i, r: Math.min(...marks.map((q, n) => Math.hypot(p[0] - q[0], p[1] - q[1]) - (n === this.chosen || n === last ? 8 : 0))) })).filter(({ r }) => r > 7).sort((a, b) => b.r - a.r), arrows: number[] = [];
      for (const { i } of room) if (arrows.length < (small ? 3 : 5) && arrows.every((j) => Math.abs(i - j) > Math.max(14, dots.length / 7))) arrows.push(i);
      for (const at of arrows) {
        const a = dots[Math.max(0, at - 2)], b = dots[Math.min(dots.length - 1, at + 2)], turn = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
        out.push(`<path class="arrow" d="M-4-5L5 0-4 5Z" transform="translate(${dots[at][0].toFixed(1)} ${dots[at][1].toFixed(1)}) rotate(${turn.toFixed(0)})"/>`);
      }
    }

    // The depots stand beside the rails with a stroke to where they are, as both are next to a stop and one must be able to point at either.
    const taken: Box[] = [], depots = (view === 'metro' ? [] : net.depots).map((d) => ({ id: d.id as string, name: d.name, p: px(this.at(d.start, d.start.s)) }));
    const pinned = depots.map((d): Spot => {
      let best = Infinity, spot = { x: d.p[0], y: d.p[1] };
      for (const r of [24, 30, 38]) for (let i = 0; i < 16; i++) {
        const x = d.p[0] + Math.cos((i * Math.PI) / 8) * r, y = d.p[1] + Math.sin((i * Math.PI) / 8) * r, near = (p: Point, d: number) => Math.abs(p[0] - x) < d && Math.abs(p[1] - y) < d;
        let cost = r / 10 + (x < 14 || x > w - 14 || y < 14 || y > h - 14 ? 50 : 0);
        for (const m of marks) if (near(m, 20)) cost += 10;
        for (const m of rails) if (near(m, 14)) cost += 0.5;
        for (const m of track) if (near(m, 16)) cost += 1;
        if (cost < best) { best = cost; spot = { x, y }; }
      }
      return spot;
    });
    this.pins = depots;
    this.spots = [...marks.map(([x, y]) => ({ x, y })), ...pinned];
    // One tab stop for all the stops: where the keyboard was last, or the one chosen.
    const onRoute = new Set(this.route), tab = [this.roam, this.chosen, this.route[0], 0].find((i) => i !== undefined && i >= 0);
    const order = marks.map((_, i) => i).sort((a, b) => Number(a === this.chosen) - Number(b === this.chosen) || Number(onRoute.has(a)) - Number(onRoute.has(b)));
    out.push(`<g role="listbox" aria-label="Stops to start from">${order.map((i) => {
      const on = i === this.chosen, [x, y] = marks[i];
      return `<circle class="${on ? 'on' : i === last ? 'last' : dir && !onRoute.has(i) ? 'far' : 'halt'}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${on ? 7.5 : i === last ? 6 : deep[i] ? (both ? 4 : 4.5) : small || both ? 2.8 : 3.4}" data-at="${i}" role="option" aria-selected="${on}" tabindex="${i === tab ? 0 : -1}" aria-label="${esc(this.stops[i].name)}${on ? ', chosen' : ''}"/>`;
    }).join('')}</g>`);
    depots.forEach(({ id, name, p }, i) => {
      const { x, y } = pinned[i], on = this.chosen < 0 && (mode.kind === 'free' ? mode.depot === id : mode.kind === 'car' && mode.from === id);
      taken.push([x - 13, y - 13, x + 13, y + 13]);
      out.push(`<path class="lead" d="M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}"/><g class="pin${on ? ' on' : ''}" data-at="${this.stops.length + i}" role="button" tabindex="0" aria-pressed="${on}" aria-label="${mode.kind === 'car' ? 'Start' : 'Free roam'} from ${esc(name)}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><rect x="-11" y="-11" width="22" height="22" rx="5"/><path d="M-6 6V-2L0-6 6-2V6M-2.5 6V0.5H2.5V6"/></g>`);
    });

    const km = [5, 2, 1, 0.5, 0.2, 0.1].find((v) => v * 1000 * k < Math.min(140, w * 0.22)) ?? 0.1, bar = km * 1000 * k;
    taken.push([8, h - 34, bar + 70, h], [0, h - 84, 108, h - 34]); // the scale, and the buttons above it
    /** Sizes of the names. They must agree with style.css, where `small` is the class on the map. The whole T-bane on a smaller window gets the small names too. */
    const fine = small || tight(w, h, metro), sizes = { main: fine ? 14 : 16, stop: fine ? 12 : 14, depot: fine ? 12 : 14, other: fine ? 11 : 12.5 };
    const said = new Set<string>();
    /** Puts a name beside a point where it covers no other name, preferring spots clear of the route. Left out if it would cover more than `most`: a bit of the route or a stop is 1, the edge 50, another name 100. */
    const name = (text: string, { x, y }: Spot, cls: keyof typeof sizes, gap: number, most = Infinity, far = false) => {
      if (!inside(x, y) || (both && said.has(text))) return; // once for the tram stop and the station of the same name
      this.text.font = `${cls === 'main' ? 700 : 500} ${sizes[cls]}px "Avenir Next", "Segoe UI", "Helvetica Neue", sans-serif`;
      const best = beside(x, y, this.text.measureText(text).width, sizes[cls] * 0.62, gap, w, h, taken, (box) => {
        const covers = ([a, b]: Point) => a > box[0] && a < box[2] && b > box[1] && b < box[3];
        let cost = 0;
        for (const p of track) if (covers(p)) cost += 1;
        for (const p of rails) if (covers(p)) cost += 0.1;
        if (far) return cost + covered(box, marks, x, y, 12); // and keeps clear of the stations beside it, which need room for their own
        marks.forEach((p, i) => { if ((p[0] !== x || p[1] !== y) && covers(p)) cost += dir && !onRoute.has(i) && cls !== 'other' ? 0.3 : 1; });
        return cost;
      }, far);
      if (!best || best.cost > most) return;
      taken.push(best.box); said.add(text);
      out.push(`<text class="${cls}" x="${best.x.toFixed(1)}" y="${best.y.toFixed(1)}" text-anchor="${best.anchor}" dy=".35em">${esc(text)}</text>`);
    };
    for (const i of [this.chosen, last]) if (i >= 0) name(this.stops[i].name, this.spots[i], 'main', 13, Infinity, metro);
    depots.forEach((d, i) => name(d.name, pinned[i], 'depot', 17, dir ? 3 : 30));
    // Then as many stops as there is room for: those of the line first, then where lines end, and those with most lines.
    const weight = (i: number) => this.lines[i].length + (net.lines.some((l) => l.dirs[0].from === this.stops[i].name || l.dirs[0].to === this.stops[i].name) ? 9 : 0);
    // L14: on the metro the ends of its lines and the stations where they part come first, so that they are named at every zoom; the rest as
    // there is room, more of them the further in it is zoomed (tests/menu.test.ts).
    const keys = metro ? keyStations(net) : new Set<string>(), key = (i: number) => Number(keys.has(this.stops[i].name));
    const rest = order.filter((i) => i !== this.chosen && i !== last).sort((a, b) => key(b) - key(a) || Number(onRoute.has(b)) - Number(onRoute.has(a)) || (view === 'metro' ? crowd(marks, b) - crowd(marks, a) : weight(b) - weight(a)));
    // The stations of the metro all get their names, unless one would cover another or run off the map.
    // With both networks there are too many for that: the ends and the partings, then what there is room for.
    for (const i of rest) { const all = view === 'metro' || (both && deep[i] && !!key(i)); name(this.stops[i].name, this.spots[i], dir && !onRoute.has(i) ? 'other' : 'stop', deep[i] ? 10 : 9, all ? 49 : dir ? 0.9 : 1.5, all); }

    const clear = (b: Box) => b[0] > 6 && b[2] < w - 6 && b[1] > 6 && b[3] < h - 6 && !taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1])
      && ![...rails, ...marks].some(([x, y]) => x > b[0] - 6 && x < b[2] + 6 && y > b[1] - 6 && y < b[3] + 6);
    const laid = new Set(this.stops.map((p) => p.name)), more = metro && this.land.waits(laid);
    this.land.metro(more);
    if (more) {
      // The rest of the T-bane, grey, as coming: its stations under everything else, their names where there is room, and a word on what grey means.
      const key: Box = [w - 152, 10, w - 10, 30];
      if (clear(key)) { taken.push(key); out.push(`<g class="coming-key" transform="translate(${w - 146} 20)"><path d="M0 0h18"/><text x="26" dy=".35em">Coming later</text></g>`); }
      const { dots, names } = this.land.coming(px, laid, fine ? 10 : 11, clear, taken);
      out.unshift(dots); out.push(names);
    }
    // Last of all the words of the land behind, where nothing at all is in their way.
    out.push(this.land.words(px, fine ? 10.5 : 12, clear));
    out.push(`<g class="scale" transform="translate(16 ${h - 14})"><path d="M0-4V0H${bar.toFixed(1)}V-4"/><text x="${(bar + 8).toFixed(1)}">${km < 1 ? `${km * 1000} m` : `${km} km`}</text></g>`);
    const focus = this.world.contains(document.activeElement) ? document.activeElement!.getAttribute('data-at') : null;
    this.svg.setAttribute('class', `${fine ? 'small ' : ''}${mode.kind} ${view}`);
    this.svg.setAttribute('aria-label', both ? 'Map of the trams and the metro' : metro ? 'Map of the metro' : 'Map of the tram network');
    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    this.svg.style.touchAction = this.zoom > 1 || innerWidth >= 820 ? 'none' : 'pan-y'; // on phones the page scrolls under a finger until the map is zoomed in
    this.world.innerHTML = out.join('');
    if (focus !== null) this.world.querySelector<SVGElement>(`[data-at="${focus}"]`)?.focus({ preventScroll: true });
    this.zooms[0].disabled = this.zoom >= ZOOM; this.zooms[1].disabled = this.zoom <= 1 && Math.hypot(this.middle[0] - (x0 + x1) / 2, this.middle[1] - (z0 + z1) / 2) * k < 1; // moved, it brings the map back
    this.point();
  }
}

/**
 * Where to put a name `tw` px long and `hh` px half high, `gap` px beside a point in a `w` by `h` view: of eight places
 * around it, the one that covers least. The edge costs 50, any of `taken` 100, and `under` says what else it covers.
 * `far` adds six more, a line further away, for stations close in a row where every one must have its name.
 */
export function beside(x: number, y: number, tw: number, hh: number, gap: number, w: number, h: number, taken: Box[], under: (box: Box) => number, far = false): { cost: number; x: number; y: number; anchor: string; box: Box } | undefined {
  const up = gap * 0.7 + hh * 0.6, mid = Math.max(tw / 2 + 6, Math.min(w - tw / 2 - 6, x)); // above and below there is room to slide in from the edge
  let best: ReturnType<typeof beside>;
  const around = [['start', x + gap, y], ['end', x - gap, y], ['middle', mid, y - gap - hh], ['middle', mid, y + gap + hh],
    ['start', x + gap * 0.7, y - up], ['start', x + gap * 0.7, y + up], ['end', x - gap * 0.7, y - up], ['end', x - gap * 0.7, y + up]] as const;
  const away = gap + hh * 3.4, aside = up + hh * 2.2;
  const further = [['middle', mid, y - away], ['middle', mid, y + away], ['start', x + gap * 0.5, y - aside], ['start', x + gap * 0.5, y + aside], ['end', x - gap * 0.5, y - aside], ['end', x - gap * 0.5, y + aside]] as const;
  for (const [anchor, lx, ly] of far ? [...around, ...further] : around) {
    const l = anchor === 'start' ? lx : anchor === 'end' ? lx - tw : lx - tw / 2, box: Box = [l - 4, ly - hh - 2, l + tw + 4, ly + hh + 2];
    let cost = box[0] < 2 || box[2] > w - 2 || box[1] < 2 || box[3] > h - 2 ? 50 : 0;
    for (const t of taken) if (box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1]) cost += 100;
    if (best && cost >= best.cost) continue;
    cost += under(box) + (Math.abs(ly - y) > (gap + hh) * 2 ? 2 : 0); // a line away only where it must
    if (!best || cost < best.cost) best = { cost, x: lx, y: ly, anchor, box };
  }
  return best;
}

/** What a name's box covers of the points but the one at `x`, `y` that it names: 1 each, and half for each less than `room` px beside it. */
export function covered(box: Box, points: readonly Point[], x: number, y: number, room = 0): number {
  const within = ([a, b]: Point, r: number) => a > box[0] - r && a < box[2] + r && b > box[1] - r && b < box[3] + r;
  return points.reduce((n, p) => (p[0] === x && p[1] === y ? n : n + (within(p, 0) ? 1 : within(p, room) ? 0.5 : 0)), 0);
}

/** How many other points lie within 60 px of one: the most crowded stations are named first, while there is room. */
export const crowd = (points: readonly Point[], i: number): number => points.filter((p, j) => j !== i && Math.hypot(p[0] - points[i][0], p[1] - points[i][1]) < 60).length;

// L14: the stations whose names the metro's map shows at every zoom.
/** Where a metro line ends, and where lines part: a station with more than two neighbours along the lines. By name. */
export function keyStations(net: NetworkData): Set<string> {
  const near = new Map<string, Set<string>>(), out = new Set<string>();
  for (const l of net.lines) {
    if (!net.edges[l.dirs[0]?.path[0]?.edge]?.third) continue; // the trams' lines
    for (const d of l.dirs) {
      const n = d.stops.map((i) => net.stops[i].name);
      out.add(n[0]); out.add(n.at(-1)!);
      n.forEach((s, i) => { const set = near.get(s) ?? new Set<string>(); near.set(s, set); if (i) set.add(n[i - 1]); if (i < n.length - 1) set.add(n[i + 1]); });
    }
  }
  for (const [s, set] of near) if (set.size > 2) out.add(s);
  return out;
}
// End of L14.

/** The metro's map, the whole T-bane, on a window smaller than this has the small names, as on a phone. */
export const tight = (w: number, h: number, metro: boolean): boolean => metro && (w < 1000 || h < 760);

/** The room left round the network when it is fitted to the map. */
export const pads = (w: number, h: number): Point => (w < 400 || h < 400 ? [30, 22] : [48, 40]);

export const color = (line: string) => COLORS[line] ?? ACCENT;
/** Dark or white text, whichever reads better on the line colour. */
export function onColor(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.19 ? '#071018' : '#fff';
}

export function pairs(p: number[]): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < p.length; i += 2) out.push([p[i], p[i + 1]]);
  return out;
}

/** A line in two, `at` metres from its start. */
function cut(p: Point[], at: number): [Point[], Point[]] {
  for (let i = 1, s = 0; i < p.length; i++) {
    const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (s + d >= at && d) { const f = (at - s) / d, m: Point = [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f]; return [[...p.slice(0, i), m], [m, ...p.slice(i)]]; }
    s += d;
  }
  return [[], p];
}

/** Douglas-Peucker: drops points that are closer than `tolerance` metres to the simplified line. */
function simplify(p: Point[], tolerance: number): Point[] {
  const keep = new Uint8Array(p.length), todo: [number, number][] = [[0, p.length - 1]];
  keep[0] = keep[p.length - 1] = 1;
  while (todo.length) {
    const [a, b] = todo.pop()!, dx = p[b][0] - p[a][0], dz = p[b][1] - p[a][1], len = Math.hypot(dx, dz);
    let far = tolerance, at = 0;
    for (let i = a + 1; i < b; i++) {
      const ex = p[i][0] - p[a][0], ez = p[i][1] - p[a][1];
      const off = len < 1 ? Math.hypot(ex, ez) : Math.abs(ex * dz - ez * dx) / len;
      if (off > far) { far = off; at = i; }
    }
    if (at) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  return p.filter((_, i) => keep[i]);
}
