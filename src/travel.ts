import './travel.css';
import type { NetworkData, StopSite } from './map';
import { color, onColor, pairs } from './menu';
import type { Network } from './sim/network';
import type { Service } from './sim/service';
import { extent, places, search, spotOf, toPlace, toStop, type Place, type Platform, type Spot } from './sim/travel';

export type { Spot } from './sim/travel';
/** What the map needs from the game. */
export interface TravelHost {
  service(): Service;
  /** The car, while that is what the player drives. */
  car(): Spot | undefined;
  /** The map just opened: let go of everything held down. */
  opened(): void;
  /** Behind the curtain: the tram is at the new place already, a car is for the host to move. Resolves when the city there is loaded. */
  moved(to: Spot): void | Promise<void>;
  /** When nothing is missing from the picture. */
  drawn(): Promise<void>;
}

/** A row of the list and a dot on the map. On a line `index` is its place in the route. */
interface Entry extends Place { index?: number; note?: string }
/** `nx`, `nz`: to the side, in widths of a line, so that lines sharing a track lie side by side. */
interface Band { line: string; x: Float32Array; z: Float32Array; nx: Float32Array; nz: Float32Array }
type Box = [number, number, number, number];

const STEP = 15, SHARED = 14, APART = 30; // metres
const FADE = 220, ARRIVE = 500; // ms
const AT_STOP = 40; // metres from the marker that still count as standing at a stop
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const listed = (names: string[]) => names.join(', ').replace(/, ([^,]+)$/, ' or $1');
function make<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '', ...inside: (Node | string)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  el.append(text, ...inside);
  return el;
}

/** Metres: a train longer than this fits only at the metro's own platforms. */
const LONG = 60;
/** The map for jumping to another place. */
export class Travel {
  private readonly root = make('dialog');
  private readonly title = make('h1');
  private readonly sub = make('p', 'sub');
  private readonly input = make('input');
  private readonly back = make('button', 'back', '← All stops');
  private readonly list = make('ul');
  private readonly canvas = make('canvas');
  private readonly curtain = make('div', 'curtain');
  private readonly network: Network;
  private readonly all: Place[];
  private entries: Entry[] = [];
  private shown: Entry[] = [];
  /** The stop picked, while the direction is still to choose. */
  private picked?: Entry;
  private active = 0;
  private hover?: Entry;
  private here?: Spot;
  private going = false;
  /** Only the metro's stations, once they are asked for. */
  private metro?: Place[];
  private hint = '';
  /** Made when first opened. */
  private map?: TravelMap;

  constructor(private readonly net: NetworkData, private readonly host: TravelHost) {
    this.network = host.service().network;
    this.all = places(this.network);
    const { root, input, list, back, canvas } = this;
    root.id = 'travel';
    root.setAttribute('aria-label', 'Fast travel');
    Object.assign(input, { type: 'search', autocomplete: 'off', spellcheck: false });
    for (const [k, v] of Object.entries({ role: 'combobox', 'aria-label': 'Find a stop or depot', 'aria-controls': 'travel-list', 'aria-expanded': 'true', 'aria-autocomplete': 'list' })) input.setAttribute(k, v);
    list.id = 'travel-list'; list.tabIndex = -1; list.setAttribute('role', 'listbox'); list.setAttribute('aria-label', 'Places');
    canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'Map of the tram network. Use the list to choose by keyboard.');
    const close = make('button', 'close', 'Close', make('kbd', '', 'Esc'));
    const tool = (text: string, label: string, does: () => void) => { const b = make('button', '', text); b.title = label; b.setAttribute('aria-label', label); b.addEventListener('click', does); return b; };
    const tools = make('div', 'tools', '', tool('+', 'Zoom in', () => this.map!.zoom(1.6)), tool('−', 'Zoom out', () => this.map!.zoom(1 / 1.6)), tool('◎', 'Show where I am', () => this.map!.fly(this.here!, 0.35)));
    root.append(make('div', 'side', '', make('header', '', '', this.title, close), this.sub, input, back, list), make('div', 'map', '', canvas, tools), this.curtain);

    close.addEventListener('click', () => this.hide());
    back.addEventListener('click', () => this.unpick());
    root.addEventListener('cancel', (e) => { e.preventDefault(); this.hide(); });
    input.addEventListener('input', () => this.filter());
    list.addEventListener('click', (e) => this.choose(this.row(e)));
    list.addEventListener('pointermove', (e) => { const i = this.row(e); if (i >= 0 && i !== this.active) this.activate(i, false); });
    // The game listens on window too. While the map is open no key is for it.
    addEventListener('keydown', (e) => { if (this.open) { e.stopImmediatePropagation(); this.key(e); } }, true);
  }

  get open(): boolean { return this.root.open; }
  /** Whether the map hides the whole town. Not during a jump, as the new place is drawn behind the curtain. */
  get covers(): boolean { return this.root.open && !this.going; }

  show(): void {
    if (this.open) return;
    if (!this.map) { document.body.append(this.root); this.map = new TravelMap(this.network, this.canvas, () => this.view()); this.listen(this.map); }
    this.host.opened();
    const service = this.host.service(), car = this.host.car(), { mode, route, results, next } = service;
    this.here = car ?? service.path.pose(service.tram.s);
    const line = !car && mode.kind === 'line' ? { id: mode.line, ...this.net.lines.find((l) => l.id === mode.line)!.dirs[mode.dir] } : undefined;
    const stands = service.tram.v === 0 && Math.abs(service.toStop) < AT_STOP;
    if (line) {
      this.entries = route.map(({ site }, index) => {
        const r = results[index];
        const note = index === next ? (stands ? 'You are here' : 'Next stop') : r ? (r.skipped ? 'Skipped' : r.error === null ? 'Missed' : 'Served') : index === route.length - 1 ? 'End of the line' : '';
        return { name: site.name, ...spotOf(this.network, site), platforms: [], index, note };
      });
      this.hint = `Line ${line.id} to ${line.to}. The timetable moves with you. Stops you jump over do not count, and going back starts again from there.`;
    } else {
      const { x, z } = this.here, far = (p: Place) => Math.min(...(p.depot ? [p] : p.platforms.map((f) => spotOf(this.network, f.site))).map((s) => Math.hypot(s.x - x, s.z - z)));
      // The metro's six cars would not fit a tram stop, as in the start menu.
      const long = !car && service.tram.type.length > LONG, all = long ? (this.metro ??= places(this.network, (s) => !!this.net.edges[s.edge].third).filter((p) => !p.depot)) : this.all;
      this.entries = all.map((p) => ({ ...p, ...(far(p) < AT_STOP && { note: 'You are here' }) }));
      this.hint = car ? 'Pick a stop or depot: the car will stand on the nearest street.' : 'Pick a stop or depot, in the list or on the map.';
    }
    this.map.focus(line && { line: line.id, path: line.path });
    this.input.value = '';
    this.input.placeholder = line ? 'Find a stop' : 'Find a stop or depot';
    this.root.className = '';
    this.root.showModal();
    this.map.fit(this.entries);
    this.unpick();
    if (line) this.activate(Math.min(next + (stands ? 1 : 0), route.length - 1));
  }

  hide(): void { if (!this.going) this.root.close(); }

  // --- the list ---

  private row(e: Event): number { return [...this.list.children].indexOf((e.target as Element).closest('li')!); }

  private filter(): void {
    this.shown = search(this.entries, this.input.value);
    this.list.replaceChildren(...this.shown.map((p) => this.item(p.name, p.note ?? (p.depot ? 'Depot' : ''), [...new Set(p.platforms.flatMap((f) => f.lines))].sort())));
    if (!this.shown.length) this.list.append(make('p', 'none', 'No stop by that name here'));
    this.activate(this.input.value ? 0 : -1); // Enter does nothing until something is asked for
  }

  private item(name: string, small: string, lines: string[]): HTMLLIElement {
    const badges = lines.map((id) => { const b = make('b', 'badge', id); b.style.setProperty('--line', color(id)); b.style.setProperty('--on-line', onColor(color(id))); return b; });
    const li = make('li', '', '', make('span', '', name), make('small', '', small), make('div', 'badges', '', ...badges));
    li.setAttribute('role', 'option');
    return li;
  }

  private activate(i: number, follow = true): void {
    const rows = [...this.list.querySelectorAll('li')];
    this.active = Math.max(-1, Math.min(rows.length - 1, i));
    rows.forEach((li, k) => { li.id = `travel-${k}`; li.setAttribute('aria-selected', String(k === this.active)); });
    for (const el of [this.input, this.list]) if (rows[this.active]) el.setAttribute('aria-activedescendant', `travel-${this.active}`); else el.removeAttribute('aria-activedescendant');
    const at = this.picked ? undefined : this.shown[this.active];
    if (follow) rows[this.active]?.scrollIntoView({ block: 'nearest' });
    if (follow && at) this.map!.reveal(at);
    this.map!.redraw();
  }

  /** Enter or a click on a row. */
  private choose(i: number): void {
    const { picked } = this, platform = picked?.platforms[i], entry = this.shown[i];
    if (picked) { if (platform) void this.go(picked, platform.site); } else if (entry) this.pick(entry);
  }

  private pick(entry: Entry): void {
    if (entry.platforms.length < 2 || this.host.car()) return void this.go(entry, entry.platforms[0]?.site);
    this.picked = entry;
    this.input.hidden = true; this.back.hidden = false;
    this.title.textContent = entry.name;
    this.sub.textContent = 'Which way?';
    this.list.replaceChildren(...entry.platforms.map((f) => this.item(...this.says(f), f.lines)));
    this.list.focus();
    this.map!.fly(entry, 1.4);
    this.activate(0);
  }

  private says({ towards, next, lines }: Platform): [string, string] {
    if (!towards.length) return [`End of line ${lines.join(', ')}`, 'Where trams arrive'];
    return [`Towards ${listed(towards)}`, lines.length ? `Next stop ${next}` : 'No line stops here'];
  }

  private unpick(): void {
    const was = this.picked;
    this.sub.textContent = this.hint;
    this.picked = undefined;
    this.input.hidden = false; this.back.hidden = true;
    this.title.textContent = 'Fast travel';
    this.filter();
    if (was) this.activate(this.shown.indexOf(was));
    this.input.focus();
  }

  private key(e: KeyboardEvent): void {
    if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (this.going) return e.preventDefault();
    const by = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[e.key], typing = document.activeElement === this.input;
    if (e.key === 'Escape') this.hide();
    else if (by) this.activate(Math.max(0, this.active + by));
    else if (e.key === 'Enter' && !(document.activeElement instanceof HTMLButtonElement)) this.choose(this.active);
    else if (this.picked && (e.key === 'Backspace' || e.key === 'ArrowLeft')) this.unpick();
    else if (!typing && !this.picked && e.key.length === 1 && e.key !== ' ') return this.input.focus(); // the letter lands in the box
    else return;
    e.preventDefault();
  }

  // --- the jump ---

  private async go(to: Entry, site?: StopSite): Promise<void> {
    if (this.going) return;
    this.going = true;
    this.curtain.textContent = to.name;
    this.root.className = 'going';
    await wait(FADE);
    try {
      const service = this.host.service(), car = this.host.car(), at = site ?? to.depot!;
      if (!car) { if (to.index !== undefined) toStop(service, to.index); else toPlace(service, at); }
      await this.host.moved(car ? spotOf(this.network, 'start' in at ? at.start : at) : service.path.pose(service.tram.s));
      // The new place must be drawn before it is seen. A page in the background draws nothing, so do not wait for ever.
      for (let i = 0; i < 3; i++) await Promise.race([new Promise(requestAnimationFrame), wait(250)]);
      await this.host.drawn();
    } catch (e) { console.error(e); }
    this.root.className = 'arriving';
    await wait(ARRIVE);
    this.going = false;
    this.root.close();
  }

  // --- the map ---

  private view(): MapView {
    const lit = new Set(this.shown);
    return { entries: this.entries, lit: (e) => lit.has(e), active: this.picked ?? this.shown[this.active], hover: this.hover, here: this.here, platforms: this.picked && { of: this.picked.platforms, at: this.active } };
  }

  private listen(map: TravelMap): void {
    const { canvas } = this, down = new Map<number, { x: number; y: number }>();
    let moved = 0;
    const at = (e: MouseEvent) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      if (!down.size) moved = 0;
      down.set(e.pointerId, at(e));
      e.preventDefault(); // keeps the focus where it is
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = at(e), was = down.get(e.pointerId);
      if (!was) {
        const over = map.hit(p.x, p.y, 14);
        if (over?.platform !== undefined) this.activate(over.platform, false);
        this.hover = over?.platform === undefined ? over?.entry : undefined;
        canvas.style.cursor = over ? 'pointer' : '';
        return map.redraw();
      }
      moved += Math.hypot(p.x - was.x, p.y - was.y);
      const other = [...down].find(([id]) => id !== e.pointerId)?.[1];
      if (other) map.zoom(Math.hypot(p.x - other.x, p.y - other.y) / (Math.hypot(was.x - other.x, was.y - other.y) || 1), (p.x + other.x) / 2, (p.y + other.y) / 2);
      else if (moved > 4) { map.pan(p.x - was.x, p.y - was.y); canvas.style.cursor = 'grabbing'; }
      down.set(e.pointerId, p);
    });
    canvas.addEventListener('pointerup', (e) => {
      const p = at(e), over = down.size === 1 && moved <= 4 ? map.hit(p.x, p.y, e.pointerType === 'touch' ? 26 : 16) : undefined;
      down.delete(e.pointerId);
      canvas.style.cursor = '';
      if (over?.platform !== undefined) this.choose(over.platform); else if (over) this.pick(over.entry);
    });
    for (const end of ['pointercancel', 'lostpointercapture'] as const) canvas.addEventListener(end, (e) => down.delete(e.pointerId));
    canvas.addEventListener('pointerleave', () => { this.hover = undefined; map.redraw(); });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); const p = at(e); map.zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : e.ctrlKey ? 0.01 : 0.002)), p.x, p.y); }, { passive: false });
  }
}

interface MapView {
  entries: Entry[]; /** Found by the search. */ lit(e: Entry): boolean; active?: Entry; hover?: Entry; here?: Spot;
  platforms?: { of: Platform[]; at: number };
}

/** Draws the network. Places are in metres; `k` is pixels per metre. */
class TravelMap {
  private k = 0.05;
  private x = 0;
  private z = 0;
  private w = 0;
  private h = 0;
  private readonly base: Float32Array[];
  private readonly box: readonly [x0: number, z0: number, x1: number, z1: number];
  private readonly bands: Band[];
  private readonly ends: Set<string>;
  private readonly widths = new Map<string, number>();
  private readonly c: CanvasRenderingContext2D;
  private only?: { line: string; path: Float32Array };
  private queued = false;
  private flight?: { from: [number, number, number]; to: [number, number, number]; start: number };

  constructor(private readonly network: Network, private readonly canvas: HTMLCanvasElement, private readonly view: () => MapView) {
    const { data } = network;
    this.c = canvas.getContext('2d')!;
    this.base = data.edges.map((e) => thin(pairs(e.p), 10));
    this.box = extent(data);
    this.bands = bands(data);
    this.ends = new Set(data.lines.flatMap((l) => l.dirs.map((d) => d.to)));
    new ResizeObserver(() => this.resize()).observe(canvas);
  }

  private resize(): void {
    const { width, height } = this.canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio, 2);
    if (width < 20) return;
    this.w = width; this.h = height;
    this.canvas.width = Math.round(width * dpr); this.canvas.height = Math.round(height * dpr);
    this.c.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.draw();
  }

  /** One line alone in colour, the way it is being driven, or all of them. */
  focus(on?: { line: string; path: { edge: number; dir: 1 | -1 }[] }): void { this.only = on && { line: on.line, path: thin(along(this.network.data, on.path), STEP) }; }

  fit(to: { x: number; z: number }[]): void {
    this.resize();
    const xs = to.map((p) => p.x), zs = to.map((p) => p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    this.flight = undefined;
    this.x = (x0 + x1) / 2; this.z = (z0 + z1) / 2;
    this.k = Math.min((this.w - 130) / (x1 - x0 || 1), (this.h - 70) / (z1 - z0 || 1), 0.4);
    this.redraw();
  }

  pan(dx: number, dy: number): void { this.x -= dx / this.k; this.z -= dy / this.k; this.keep(); }
  zoom(by: number, px = this.w / 2, py = this.h / 2): void {
    const x = this.x + (px - this.w / 2) / this.k, z = this.z + (py - this.h / 2) / this.k;
    const [x0, z0, x1, z1] = this.box, least = Math.min(0.025, this.w / (x1 - x0), this.h / (z1 - z0)); // out to the whole network, on a small screen too
    this.k = Math.max(least, Math.min(3, this.k * by));
    this.x = x - (px - this.w / 2) / this.k; this.z = z - (py - this.h / 2) / this.k;
    this.keep();
  }
  /** Stays over the city. */
  private keep(): void { const [x0, z0, x1, z1] = this.box; this.flight = undefined; this.x = Math.max(x0, Math.min(x1, this.x)); this.z = Math.max(z0, Math.min(z1, this.z)); this.redraw(); }

  /** Glides to a place, at least as close in as `k`. */
  fly(to: { x: number; z: number }, k: number): void {
    const end: [number, number, number] = [to.x, to.z, Math.max(this.k, k)];
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) [this.x, this.z, this.k] = end;
    else this.flight = { from: [this.x, this.z, this.k], to: end, start: performance.now() };
    this.redraw();
  }
  /** Moves only if the place is out of sight. */
  reveal(to: { x: number; z: number }): void { const [x, y] = this.px(to.x, to.z); if (x < 50 || y < 40 || x > this.w - 50 || y > this.h - 40) this.fly(to, this.k); }

  private px(x: number, z: number): [number, number] { return [(x - this.x) * this.k + this.w / 2, (z - this.z) * this.k + this.h / 2]; }

  /** What is under the pointer: a platform, if the directions are showing, else a stop. */
  hit(px: number, py: number, reach: number): { entry: Entry; platform?: number } | undefined {
    const { entries, platforms, active } = this.view();
    let best = reach, found: { entry: Entry; platform?: number } | undefined;
    const ask = ([x, y]: number[], what: { entry: Entry; platform?: number }) => { const d = Math.hypot(x - px, y - py); if (d < best) { best = d; found = what; } };
    platforms?.of.forEach((f, platform) => ask(this.arrow(f.site), { entry: active!, platform }));
    if (!found) for (const entry of entries) if (!platforms || entry !== active) ask(this.px(entry.x, entry.z), { entry });
    return found;
  }

  /** Where the arrow for a platform goes: to the right of its track, clear of the one opposite. */
  private arrow(site: StopSite): [number, number, number] {
    const p = spotOf(this.network, site), [x, y] = this.px(p.x, p.z);
    return [x - p.dz * 15, y + p.dx * 15, Math.atan2(p.dz, p.dx)];
  }

  redraw(): void {
    if (this.queued) return;
    this.queued = true;
    requestAnimationFrame(() => { this.queued = false; this.draw(); });
  }

  private glide(): void {
    if (!this.flight) return;
    const { from, to, start } = this.flight, t = Math.min(1, (performance.now() - start) / 350), e = t * t * (3 - 2 * t);
    this.k = from[2] * (to[2] / from[2]) ** e;
    // The way over the ground follows the zoom, or the place would rush by at the end.
    const s = to[2] / from[2] < 1.01 ? e : (1 / this.k - 1 / from[2]) / (1 / to[2] - 1 / from[2]);
    this.x = from[0] + (to[0] - from[0]) * s; this.z = from[1] + (to[1] - from[1]) * s;
    if (t < 1) this.redraw(); else this.flight = undefined;
  }

  private draw(): void {
    this.glide();
    const { c, w, h } = this, view = this.view(), { entries, active, hover, here, platforms } = view;
    c.clearRect(0, 0, w, h);
    c.lineCap = c.lineJoin = 'round';
    const trace = (p: Float32Array) => { for (let i = 0; i < p.length; i += 2) { const at = this.px(p[i], p[i + 1]); if (i) c.lineTo(...at); else c.moveTo(...at); } };
    const thick = Math.max(2.6, Math.min(6, 2 + this.k * 9));
    c.beginPath(); this.base.forEach(trace);
    c.strokeStyle = '#42535d'; c.lineWidth = Math.max(1.6, Math.min(3, this.k * 6)); c.stroke();
    if (this.only) { c.beginPath(); trace(this.only.path); c.strokeStyle = color(this.only.line); c.lineWidth = thick + 2; c.stroke(); }
    else for (const { line, x, z, nx, nz } of this.bands) {
      c.beginPath();
      for (let i = 0; i < x.length; i++) { const [a, b] = this.px(x[i], z[i]); c.lineTo(a + nx[i] * thick, b + nz[i] * thick); }
      c.strokeStyle = color(line); c.lineWidth = thick + 0.3; c.stroke();
    }

    const r = Math.max(3, Math.min(6, 2.4 + this.k * 8)), dots: [number, number, Entry][] = [];
    for (const e of entries) {
      const [x, y] = this.px(e.x, e.z);
      if (x < -200 || y < -50 || x > w + 200 || y > h + 50) continue;
      dots.push([x, y, e]);
      c.globalAlpha = view.lit(e) || e === active ? 1 : 0.3;
      if (e.depot) {
        const on = e === active;
        c.fillStyle = on ? '#5aa9e6' : '#16242c'; c.strokeStyle = '#5aa9e6'; c.lineWidth = 2;
        c.beginPath(); c.roundRect(x - 9, y - 9, 18, 18, 4); c.fill(); c.stroke();
        c.strokeStyle = on ? '#071018' : '#5aa9e6'; c.lineWidth = 1.7;
        c.beginPath(); for (const [a, b] of [[-5, 5], [-5, -1.5], [0, -5], [5, -1.5], [5, 5]]) c.lineTo(x + a, y + b);
        c.stroke();
      } else {
        c.fillStyle = /Served|Missed|Skipped/.test(e.note ?? '') ? '#8b9aa3' : '#fff'; c.strokeStyle = '#0e161b'; c.lineWidth = 1.8;
        c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke();
      }
    }
    c.globalAlpha = 1;
    for (const e of [hover, active]) if (e) {
      const [x, y] = this.px(e.x, e.z);
      c.strokeStyle = '#ffc53d'; c.lineWidth = 3;
      c.beginPath(); if (e.depot) c.roundRect(x - 13, y - 13, 26, 26, 6); else c.arc(x, y, r + 4, 0, 7); c.stroke();
    }

    const taken: Box[] = [[0, h - 60, 150, h]]; // the buttons
    platforms?.of.forEach((f, i) => {
      const [x, y, turn] = this.arrow(f.site);
      c.save(); c.translate(x, y);
      c.fillStyle = i === platforms.at ? '#ffc53d' : '#f2f5f6'; c.strokeStyle = '#0e161b'; c.lineWidth = 2;
      c.beginPath(); c.arc(0, 0, 11, 0, 7); c.fill(); c.stroke();
      c.rotate(turn);
      c.strokeStyle = '#071018'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-5, 0); c.lineTo(5, 0); c.moveTo(1, -4); c.lineTo(5, 0); c.lineTo(1, 4); c.stroke();
      c.restore();
      taken.push([x - 12, y - 12, x + 12, y + 12]);
    });
    if (here) {
      const [x, y] = this.px(here.x, here.z);
      c.save(); c.translate(x, y); c.rotate(Math.atan2(here.dx, -here.dz));
      c.fillStyle = '#ffc53d'; c.strokeStyle = '#0e161b'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(0, -12); c.lineTo(8, 8); c.lineTo(0, 4); c.lineTo(-8, 8); c.closePath(); c.stroke(); c.fill();
      c.restore();
      taken.push([x - 10, y - 10, x + 10, y + 10]);
    }
    this.names(dots, view, taken, r);
  }

  /** As many names as there is room for, the most important first. */
  private names(dots: [number, number, Entry][], { active, hover, lit }: MapView, taken: Box[], r: number): void {
    const { c, w, h } = this, hits = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    const worth = (e: Entry) => (e === active ? 90 : 0) + (e === hover ? 95 : 0) + (lit(e) ? 20 : 0) + (e.depot || this.ends.has(e.name) ? 10 : 0) + (e.note ? 5 : 0) + new Set(e.platforms.flatMap((f) => f.lines)).size;
    c.font = '500 13px "Avenir Next", "Segoe UI", "Helvetica Neue", sans-serif'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    for (const [x, y, e] of dots.map((d) => ({ d, by: worth(d[2]) })).sort((a, b) => b.by - a.by).map(({ d }) => d)) {
      let tw = this.widths.get(e.name);
      if (!tw) this.widths.set(e.name, tw = c.measureText(e.name).width);
      const must = e === active || e === hover, g = (e.depot ? 14 : r + 4) + (must ? 4 : 0);
      let best: { cost: number; box: Box } | undefined;
      for (const [lx, ly] of [[x + g, y], [x - g - tw, y], [x - tw / 2, y - g - 8], [x - tw / 2, y + g + 8]]) {
        const box: Box = [lx - 3, ly - 9, lx + tw + 3, ly + 9];
        let cost = box[0] < 0 || box[1] < 0 || box[2] > w || box[3] > h ? 3 : 0;
        for (const t of taken) if (hits(box, t)) cost += 10;
        for (const [a, b, o] of dots) if (o !== e && hits(box, [a - r, b - r, a + r, b + r])) cost += 1;
        if (!best || cost < best.cost) best = { cost, box };
      }
      if (!best || (best.cost && !must)) continue;
      const { box } = best;
      taken.push(box);
      c.globalAlpha = lit(e) || must ? 1 : 0.45;
      c.lineWidth = 4; c.strokeStyle = '#111b21'; c.fillStyle = must ? '#ffc53d' : e.depot ? '#bcdcf5' : '#f2f5f6';
      c.strokeText(e.name, box[0] + 3, box[1] + 10); c.fillText(e.name, box[0] + 3, box[1] + 10);
    }
    c.globalAlpha = 1;
  }
}

const along = (net: NetworkData, path: { edge: number; dir: 1 | -1 }[]) => path.flatMap((l) => { const p = pairs(net.edges[l.edge].p); return l.dir === 1 ? p : p.reverse(); });

/** Leaves out points closer than `step` metres to the last one kept; both ends stay. */
function thin(p: [number, number][], step: number): Float32Array {
  const out: number[] = [...p[0]];
  for (const [x, z] of p) if (Math.hypot(x - out[out.length - 2], z - out[out.length - 1]) >= step) out.push(x, z);
  return Float32Array.from([...out, ...p[p.length - 1]]);
}

/**
 * The lines as coloured bands. Where several share a street they lie side by side in a fixed order, as on a printed
 * line map. One direction is drawn, midway between the tracks, and the other only where it takes another street.
 */
function bands(net: NetworkData): Band[] {
  const runs = net.lines.flatMap((l) => l.dirs.map((d, dir) => ({ line: l.id, dir, p: thin(along(net, d.path), STEP) })));
  const grid = new Map<string, { run: number; i: number }[]>(), cell = (x: number, z: number) => `${Math.floor(x / APART)},${Math.floor(z / APART)}`;
  runs.forEach(({ p }, run) => { for (let i = 0; i < p.length; i += 2) { const at = cell(p[i], p[i + 1]), list = grid.get(at); if (list) list.push({ run, i }); else grid.set(at, [{ run, i }]); } });
  const near = (x: number, z: number, reach: number) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].flatMap((b) => grid.get(cell(x + a * APART, z + b * APART)) ?? []))
    .filter(({ run, i }) => Math.hypot(runs[run].p[i] - x, runs[run].p[i + 1] - z) < reach);
  const way = (p: Float32Array, i: number): [number, number] => {
    const a = Math.max(0, i - 4), b = Math.min(p.length - 2, i + 4), dx = p[b] - p[a], dz = p[b + 1] - p[a + 1], l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l];
  };
  // Which side is "left" must be the same for all lines in a street, although some are listed the other way round.
  const sign = new Map<string, number>();
  for (const { line, dir, p } of runs) if (!dir) {
    let vote = 0;
    for (let i = 0; i < p.length; i += 8) for (const o of near(p[i], p[i + 1], SHARED)) {
      const r = runs[o.run], s = sign.get(r.line), [dx, dz] = way(p, i), [ex, ez] = way(r.p, o.i);
      if (s && !r.dir) vote += Math.sign(dx * ex + dz * ez) * s;
    }
    sign.set(line, vote < 0 ? -1 : 1);
  }
  const out: Band[] = [];
  for (const { line, dir, p } of runs) {
    const n = p.length / 2, side = new Float32Array(n), shift = new Float32Array(n), draw = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const x = p[i * 2], z = p[i * 2 + 1], [dx, dz] = way(p, i * 2), close = near(x, z, SHARED), lines = [...new Set([line, ...close.map((o) => runs[o.run].line)])].sort();
      const across = close.map((o) => (runs[o.run].p[o.i + 1] - z) * dx - (runs[o.run].p[o.i] - x) * dz);
      shift[i] = (Math.min(0, ...across) + Math.max(0, ...across)) / 2;
      // Lines that meet in two places may run the same way in one and opposite in the other, so ask the first of them here.
      const lead = close.filter((o) => runs[o.run].line === lines[0]).map((o) => { const [ex, ez] = way(runs[o.run].p, o.i); return (dx * ex + dz * ez) * (runs[o.run].dir ? -1 : 1); });
      side[i] = (lines.indexOf(line) - (lines.length - 1) / 2) * sign.get(lines[0])! * Math.sign(lead.reduce((a, b) => a + b, 0) || 1);
      if (!dir) draw[i] = 1;
      else if (!near(x, z, APART).some((o) => runs[o.run].line === line && !runs[o.run].dir)) draw.fill(1, Math.max(0, i - 3), i + 4);
    }
    for (let i = 0, end = 0; i < n; i = end + 1) {
      for (end = i; end < n && draw[end]; end++);
      if (end - i < 2) continue;
      const size = end - i, b: Band = { line, x: new Float32Array(size), z: new Float32Array(size), nx: new Float32Array(size), nz: new Float32Array(size) };
      for (let k = 0; k < size; k++) {
        // Averaged, so that it eases over where a line joins or leaves.
        const at = i + k, mean = (list: Float32Array) => { const some = list.subarray(Math.max(0, at - 5), at + 6); return some.reduce((sum, v) => sum + v, 0) / some.length; };
        const [dx, dz] = way(p, at * 2), off = mean(side), to = mean(shift);
        b.x[k] = p[at * 2] - dz * to; b.z[k] = p[at * 2 + 1] + dx * to; b.nx[k] = -dz * off; b.nz[k] = dx * off;
      }
      out.push(b);
    }
  }
  return out;
}
