import { bases, type Base } from './car/bases';
import type { DepotId, Link, NetworkData } from './map';
import type { Mode } from './sim/types';
import type { Weather } from './sim/tram';

export type Livery = 'standard' | 'christmas';
/** A shift in the fagleder's van, from one of `bases`. */
export interface CarShift { kind: 'car'; from: string }

/** Line colours as tagged on the OpenStreetMap route relations. A line that is not listed gets the interface accent. */
const COLORS: Record<string, string> = { 12: '#a066aa', 13: '#00b26b', 15: '#82c341', 17: '#ed1b2f', 18: '#fdb913', 19: '#f7942a' };
const ACCENT = '#5aa9e6', VAN = '#f0692b';
const WEATHER: [Weather, string][] = [['clear', 'Dry'], ['rain', 'Rain'], ['snow', 'Snow']];
const TRAMS: [Livery, string][] = [['standard', 'SL18'], ['christmas', 'Juletrikken']];
const STORE = 'oslo-tram-sim.choice';

/** What is picked now. The parts not in use are kept, so switching back and forth loses nothing. */
interface Choice { what: string; dir: 0 | 1; depot: DepotId; base: string; weather: Weather; tram: Livery }
type Point = [number, number];

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Menu {
  /** Shown under "Controls", for trams and for the van. */
  static controls: [keys: string, does: string][] = [
    ['W, S', 'Controller up or down one notch'],
    ['X', 'Coast'],
    ['Shift', 'Super boost while held. With the brake: super brake'],
    ['D', 'Open or close the doors'],
    ['Space', 'Emergency brake'],
    ['← / →', 'Set the points'],
    ['R', 'Change ends (free roam)'],
    ['J', 'Leave the tracks and drive the tram like a car: W, S, A, D, and Space for the handbrake. J again puts it back'],
    ['V', 'Get out and walk (stop first), and get back in. Try the record shop Big Dipper by Stortorvet'],
    ['Q', 'On foot: gun out or away. Click or Space to fire'],
    ['C', 'Change camera, drag to look around'],
    ['F', 'Free camera: fly with W, A, S, D, Q, E and Shift'],
    ['G', 'Fast travel: jump to any stop'],
    ['B, H, Z', 'Bell, horn while held, sand'],
    ['M, P, T', 'Mute, pause, autopilot'],
    ['Mouse', 'Click the buttons in the cab, drag the controller'],
    ['Esc', 'Pause, then Esc again for the menu'],
  ];
  static carControls: typeof Menu.controls = [
    ['W, S', 'Gas, brake and reverse'],
    ['A, D', 'Steer (the arrow keys work too)'],
    ['Space', 'Handbrake'],
    ['Shift', 'Super boost while held. With the brake: super brake'],
    ['L', 'Amber beacon: other cars make room'],
    ['H', 'Horn'],
    ['E', 'Get out and walk (stop first). Try the record shop Big Dipper by Stortorvet'],
    ['Q', 'On foot: gun out or away. Click or Space to fire'],
    ['R', 'Back on the nearest street'],
    ['G', 'Fast travel: jump to any stop'],
    ['C', 'Inside, behind or free camera. Drag to look around'],
    ['F', 'Free camera: fly with W, A, S, D, Q, E and Shift'],
    ['M, P', 'Mute, pause'],
    ['Esc', 'Pause, then Esc again for the menu'],
  ];

  onStart: (mode: Mode | CarShift, weather: Weather, tram: Livery) => void = () => {};
  /** Fires on every change and when the menu opens, so the scene behind always matches. */
  onWeather: (w: Weather) => void = () => {};
  onTram: (tram: Livery) => void = () => {};
  /** Optional: fires when another line, direction or depot is picked, and when the menu opens. */
  onChoice: (mode: Mode | CarShift) => void = () => {};

  private readonly root: HTMLElement;
  private readonly form: HTMLFormElement;
  private readonly svg: SVGSVGElement;
  private readonly go: HTMLButtonElement;
  private choice: Choice;
  private map: NetworkMap;
  private busyText = '';
  private readonly bases: Base[];

  constructor(private readonly net: NetworkData) {
    this.root = document.getElementById('menu') ?? document.body.appendChild(Object.assign(document.createElement('main'), { id: 'menu' }));
    this.bases = bases(net);
    this.choice = this.restore();
    this.root.querySelector('#menu-loading')?.remove();
    this.root.querySelector('form')?.remove();
    this.root.insertAdjacentHTML('afterbegin', this.markup());
    this.form = this.root.querySelector('form')!;
    this.svg = this.root.querySelector('svg')!;
    this.go = this.root.querySelector('#go')!;
    this.map = new NetworkMap(net, this.svg);

    this.form.addEventListener('change', (e) => this.changed(e.target as HTMLInputElement));
    this.form.addEventListener('submit', (e) => { e.preventDefault(); this.start(); });
    const depot = (e: Event) => (e.target as Element).closest<SVGElement>('[data-depot]')?.dataset.depot;
    const pick = (e: Event) => {
      const id = depot(e);
      if (!id) return;
      e.preventDefault(); // Enter would submit the form, Space would scroll
      Object.assign(this.choice, this.choice.what === 'car' ? { base: id } : { what: 'free', depot: id });
      this.refresh(true);
      this.svg.querySelector<SVGElement>(`[data-depot="${id}"]`)?.focus();
    };
    this.svg.addEventListener('click', pick);
    this.svg.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') pick(e); });
    new ResizeObserver(() => this.draw(false)).observe(this.svg);
    this.refresh(false);
  }

  show(): void {
    this.root.hidden = false;
    this.root.scrollTop = 0;
    this.refresh(false);
    this.go.focus({ preventScroll: true }); // Enter or one click repeats the last drive
    this.onWeather(this.choice.weather);
    this.onTram(this.choice.tram);
    this.onChoice(this.mode());
  }

  hide(): void { this.root.hidden = true; }

  /** Locks the start button with a message, e.g. while the first streets load. Call without text to unlock. */
  busy(text = ''): void { this.busyText = text; this.label(); }

  private start(): void {
    if (this.busyText) return;
    try { localStorage.setItem(STORE, JSON.stringify(this.choice)); } catch { /* private browsing: just not remembered */ }
    this.onStart(this.mode(), this.choice.weather, this.choice.tram);
  }

  private mode(): Mode | CarShift {
    const { what, dir, depot, base } = this.choice;
    return what === 'car' ? { kind: 'car', from: base } : what === 'free' ? { kind: 'free', depot } : { kind: 'line', line: what, dir };
  }

  /** The last choice if it still makes sense in this network, otherwise the first line. */
  private restore(): Choice {
    let saved: Partial<Choice> = {};
    try { saved = Object(JSON.parse(localStorage.getItem(STORE) ?? '{}')) as Partial<Choice>; } catch { /* missing or damaged */ }
    const { lines, depots } = this.net;
    const free = saved.what === 'free' && depots.length > 0;
    const line = lines.find((l) => l.id === saved.what) ?? lines[0];
    return {
      what: saved.what === 'car' && this.bases.length ? 'car' : free || !line ? 'free' : line.id,
      base: this.bases.find((b) => b.id === saved.base)?.id ?? this.bases[0]?.id ?? '',
      dir: saved.dir === 1 && line?.dirs.length > 1 ? 1 : 0,
      depot: depots.find((d) => d.id === saved.depot)?.id ?? depots[0]?.id ?? 'grefsen',
      weather: WEATHER.find(([w]) => w === saved.weather)?.[0] ?? 'clear',
      tram: TRAMS.find(([t]) => t === saved.tram)?.[0] ?? 'standard',
    };
  }

  private changed(input: HTMLInputElement): void {
    if (input.name === 'what') { this.choice.what = input.value; this.choice.dir = 0; }
    if (input.name === 'dir') this.choice.dir = Number(input.value) as 0 | 1;
    if (input.name === 'depot') this.choice.depot = input.value as DepotId;
    if (input.name === 'base') this.choice.base = input.value;
    if (input.name === 'tram') {
      this.choice.tram = input.value as Livery;
      this.onTram(this.choice.tram);
    } else if (input.name === 'weather') {
      this.choice.weather = input.value as Weather;
      this.onWeather(this.choice.weather);
    } else this.refresh(true);
  }

  private markup(): string {
    const rows = this.net.lines.map((l) => `<label class="row" style="--line:${color(l.id)};--on-line:${onColor(color(l.id))}">
      <input type="radio" name="what" value="${esc(l.id)}"><b class="badge">${esc(l.id)}</b><span>${esc(l.dirs[0].from)} to ${esc(l.dirs[0].to)}</span></label>`);
    if (this.net.depots.length) rows.push(`<label class="row" style="--line:${ACCENT};--on-line:#071018">
      <input type="radio" name="what" value="free"><b class="badge free" aria-hidden="true"><svg viewBox="0 0 24 16"><path d="M2 14h20M6 14C12 14 12 3 21 3"/></svg></b><span>Free roam</span></label>`);
    rows.push(`<label class="row" style="--line:${VAN};--on-line:#071018">
      <input type="radio" name="what" value="car"><b class="badge van" aria-hidden="true"><svg viewBox="0 0 24 16"><path d="M2 12V4.5H13.5L18 8.5 22 9.5V12ZM8.5 1.8H11.5"/><circle cx="7" cy="12.5" r="1.8"/><circle cx="17.5" cy="12.5" r="1.8"/></svg></b><span>Fagleder</span></label>`);
    return `<form>
      <h1>Oslo tram simulator</h1>
      <div class="map"><svg role="group" aria-label="Map of the tram network"></svg></div>
      <div class="choices">
        <fieldset class="what"><legend>What to drive</legend>${rows.join('')}</fieldset>
        <fieldset class="seg where"></fieldset>
        <fieldset class="seg rails"><legend>Rails</legend>${WEATHER.map(([w, name]) => `<label><input type="radio" name="weather" value="${w}"><span>${name}</span></label>`).join('')}</fieldset>
        <fieldset class="seg"><legend>Tram</legend>${TRAMS.map(([t, name]) => `<label><input type="radio" name="tram" value="${t}"><span>${name}</span></label>`).join('')}</fieldset>
        <details><summary>Controls</summary><dl></dl></details>
      </div>
      <div class="start"><button id="go"></button></div>
    </form>`;
  }

  /** Brings the form, the button and the map in line with the choice. */
  private refresh(moved: boolean): void {
    const c = this.choice, car = c.what === 'car', line = this.net.lines.find((l) => l.id === c.what);
    const option = (name: string, value: string | number, title: string, note: string) =>
      `<label><input type="radio" name="${name}" value="${value}"><span>${esc(title)}${note && `<small>${esc(note)}</small>`}</span></label>`;
    const where = this.form.querySelector('.where')!, key = line ? line.id : c.what;
    if (where.getAttribute('data-for') !== key) { // rebuilding on every change would drop keyboard focus
      where.setAttribute('data-for', key);
      where.innerHTML = line
        ? `<legend>Direction</legend>${line.dirs.map((d, i) => option('dir', i, `To ${d.to}`, `${(d.length / 1000).toFixed(1)} km, ${d.stops.length} stops`)).join('')}`
        : car ? `<legend>Start from</legend>${this.bases.map((b) => option('base', b.id, b.name.replace(/ trikkebase$/, '').replace('banetorget', 'bane\u00adtorget'), '')).join('')}<p>Your own van, every street and track in town, and a tram on the line to look after.</p>`
        : `<legend>Start from</legend>${this.net.depots.map((d) => option('depot', d.id, d.name, '')).join('')}<p>You set the points, so every track in the city is open to you.</p>`;
      const list = car ? Menu.carControls : Menu.controls;
      this.form.querySelector('dl')!.innerHTML = list.map(([k, d]) => `<dt>${esc(k)}</dt><dd>${esc(d)}</dd>`).join('');
    }
    for (const [name, value] of Object.entries({ what: c.what, dir: String(c.dir), depot: c.depot, base: c.base, weather: c.weather, tram: c.tram })) {
      const input = this.form.querySelector<HTMLInputElement>(`input[name="${name}"][value="${CSS.escape(value)}"]`);
      if (input) input.checked = true;
    }
    this.form.style.setProperty('--line', line ? color(line.id) : car ? VAN : ACCENT);
    this.label();
    this.draw(moved);
    if (moved) this.onChoice(this.mode());
  }

  private label(): void {
    const c = this.choice, line = this.net.lines.find((l) => l.id === c.what);
    this.go.disabled = !!this.busyText;
    this.go.textContent = this.busyText || (line ? `Drive line ${line.id} to ${line.dirs[c.dir].to}` : c.what === 'car' ? `Drive the van from ${this.bases.find((b) => b.id === c.base)?.name ?? 'the depot'}` : `Drive from ${this.net.depots.find((d) => d.id === c.depot)?.name ?? 'the depot'}`);
  }

  private draw(animate: boolean): void { this.map.draw(this.mode(), this.bases, animate && !reduced()); }
}

/** The network to scale, north up. Redrawn in pixels on resize so that text and strokes keep their size. */
class NetworkMap {
  private readonly base: Point[][];
  private readonly box: { x0: number; z0: number; x1: number; z1: number };
  private readonly text = document.createElement('canvas').getContext('2d')!;

  constructor(private readonly net: NetworkData, private readonly svg: SVGSVGElement) {
    this.base = net.edges.filter((e) => !e.depot).map((e) => simplify(pairs(e.p), 8));
    const all = [...this.base.flat(), ...net.depots.map((d) => this.at(d.start, d.start.s))];
    const xs = all.map((p) => p[0]), zs = all.map((p) => p[1]);
    const min = (v: number[]) => v.reduce((a, b) => Math.min(a, b), Infinity), max = (v: number[]) => v.reduce((a, b) => Math.max(a, b), -Infinity);
    this.box = { x0: min(xs), x1: max(xs), z0: min(zs), z1: max(zs) };
  }

  private at(link: Link, s: number): Point {
    const { p, length } = this.net.edges[link.edge], n = p.length / 2 - 1;
    const t = Math.max(0, Math.min(n, (s / length) * n)), i = Math.min(n - 1, Math.floor(t)), f = t - i;
    return [p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * f, p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * f];
  }

  draw(mode: Mode | CarShift, bases: Base[], animate: boolean): void {
    const { width: w, height: h } = this.svg.getBoundingClientRect();
    if (w < 50 || h < 50) return;
    const { x0, x1, z0, z1 } = this.box, small = w < 480;
    const padX = small ? 56 : 84, padY = small ? 26 : 40;
    const k = Math.min((w - 2 * padX) / (x1 - x0 || 1), (h - 2 * padY) / (z1 - z0 || 1));
    const ox = (w - (x1 - x0) * k) / 2, oy = (h - (z1 - z0) * k) / 2;
    const px = ([x, z]: Point): Point => [ox + (x - x0) * k, oy + (z - z0) * k];
    const d = (line: Point[]) => line.map((p, i) => `${i ? 'L' : 'M'}${px(p).map((v) => v.toFixed(1)).join(' ')}`).join('');
    const free = mode.kind !== 'line';
    const out = [`<path class="base${free ? ' lit' : ''}" d="${this.base.map(d).join('')}"/>`];

    const taken: [number, number, number, number][] = [], track: Point[] = [];
    const size = small ? 12 : 13;
    this.text.font = `500 ${size}px "Avenir Next", "Segoe UI", "Helvetica Neue", sans-serif`;
    /** Puts a name beside a point where it covers no other name, preferring spots clear of the route. */
    const name = (text: string, [x, y]: Point, cls: string, gap: number, must: boolean) => {
      const tw = this.text.measureText(text).width * (cls === 'stop' ? 1 : 1.08), hh = size * 0.62;
      let best: { cost: number; x: number; y: number; anchor: string; box: [number, number, number, number] } | undefined;
      for (const [anchor, lx, ly] of [['start', x + gap, y], ['end', x - gap, y], ['middle', x, y - gap - hh], ['middle', x, y + gap + hh]] as const) {
        const l = anchor === 'start' ? lx : anchor === 'end' ? lx - tw : lx - tw / 2;
        const box: [number, number, number, number] = [l - 3, ly - hh - 1, l + tw + 3, ly + hh + 1];
        let cost = box[0] < 2 || box[2] > w - 2 || box[1] < 2 || box[3] > h - 2 ? 50 : 0;
        for (const t of taken) if (box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1]) cost += 100;
        for (const [a, b] of track) if (a > box[0] && a < box[2] && b > box[1] && b < box[3]) cost += 1;
        if (!best || cost < best.cost) best = { cost, x: lx, y: ly, anchor, box };
      }
      if (!best || (!must && best.cost > 0)) return;
      taken.push(best.box);
      out.push(`<text class="${cls}" x="${best.x.toFixed(1)}" y="${best.y.toFixed(1)}" text-anchor="${best.anchor}" dy=".35em">${esc(text)}</text>`);
    };

    // Places to start from: the van has one more than trams do.
    const depots = mode.kind === 'car' ? bases.map((b) => ({ dep: b, p: px([b.x, b.z]) })) : this.net.depots.map((d) => ({ dep: d as Pick<Base, 'id' | 'name'>, p: px(this.at(d.start, d.start.s)) }));
    for (const { p: [x, y] } of depots) taken.push([x - 13, y - 13, x + 13, y + 13]);
    const line = mode.kind === 'line' ? this.net.lines.find((l) => l.id === mode.line) : undefined;
    if (line && mode.kind === 'line') {
      const dir = line.dirs[mode.dir], raw: Point[] = [];
      for (const link of dir.path) {
        const p = pairs(this.net.edges[link.edge].p);
        raw.push(...(link.dir === 1 ? p : p.reverse()));
      }
      const route = simplify(raw, 6);
      out.push(`<path class="route${animate ? ' draw' : ''}" pathLength="1" d="${d(route)}"/>`);
      // Points every 6 px, to keep names off the route and to space the direction arrows.
      const dots: Point[] = [];
      route.map(px).forEach((p, i, all) => {
        if (!i) return void dots.push(p);
        const q = all[i - 1], n = Math.max(1, Math.round(Math.hypot(p[0] - q[0], p[1] - q[1]) / 6));
        for (let j = 1; j <= n; j++) dots.push([q[0] + ((p[0] - q[0]) * j) / n, q[1] + ((p[1] - q[1]) * j) / n]);
      });
      track.push(...dots);
      const stops = dir.stops.map((i) => this.net.stops[i]).filter(Boolean).map((s) => ({ name: s.name, p: px(this.at({ edge: s.edge, dir: s.dir }, s.s)) }));
      const arrows = Math.max(2, Math.min(6, Math.round(dots.length / 16)));
      for (let i = 1; i <= arrows; i++) {
        const at = Math.round((dots.length * (i - 0.5)) / arrows), a = dots[Math.max(0, at - 2)], b = dots[Math.min(dots.length - 1, at + 2)];
        const turn = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
        out.push(`<path class="arrow" d="M-5-6L6 0-5 6Z" transform="translate(${dots[at][0].toFixed(1)} ${dots[at][1].toFixed(1)}) rotate(${turn.toFixed(0)}) scale(${dots.length < 45 ? 0.65 : 1})"/>`);
      }
      stops.forEach(({ name: n, p: [x, y] }, i) => {
        const end = i === 0 || i === stops.length - 1;
        out.push(`<circle class="${i === 0 ? 'end' : end ? 'end last' : 'halt'}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${end ? 6 : 2.6}"><title>${esc(n)}</title></circle>`);
      });
      const first = stops[0], last = stops[stops.length - 1];
      if (first) name(first.name, first.p, 'terminus', 12, true);
      if (last && last !== first) name(last.name, last.p, 'terminus', 12, true);
      for (const { dep, p } of depots) name(dep.name, p, 'depot', 18, true);
      for (const s of stops.slice(1, -1)) name(s.name, s.p, 'stop', 10, false);
    } else for (const { dep, p } of depots) name(dep.name, p, 'depot', 18, true);

    for (const { dep, p: [x, y] } of depots) {
      const on = mode.kind === 'free' ? mode.depot === dep.id : mode.kind === 'car' && mode.from === dep.id;
      out.push(`<g class="pin${on ? ' on' : ''}" data-depot="${dep.id}" role="button" tabindex="0" aria-pressed="${on}" aria-label="${mode.kind === 'car' ? 'Start' : 'Free roam'} from ${esc(dep.name)}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">
        <circle class="hit" r="22"/><rect x="-11" y="-11" width="22" height="22" rx="5"/><path d="M-6 6V-2L0-6 6-2V6M-2.5 6V0.5H2.5V6"/></g>`);
    }

    const km = [5, 2, 1, 0.5].find((v) => v * 1000 * k < w * 0.22) ?? 0.5, bar = km * 1000 * k;
    out.push(`<g class="scale" transform="translate(16 ${h - 14})"><path d="M0-4V0H${bar.toFixed(1)}V-4"/><text x="${(bar + 8).toFixed(1)}">${km} km</text></g>`);
    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    this.svg.innerHTML = out.join('');
  }
}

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
