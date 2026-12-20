import { bases, type Base } from './car/bases';
import type { NetworkData } from './map';
import { ACCENT, color, esc, NetworkMap, onColor } from './menumap';
import { CLOSED, along, baseAt, drive, lineOf, modeOf, pickStop, restore, siteOf, startIndex, turn, type CarShift, type Start } from './pick';
import { Network } from './sim/network';
import { places, type Place, type Platform } from './sim/travel';
import type { Mode } from './sim/types';
import type { Weather } from './sim/tram';

export { color, onColor, pairs } from './menumap';
export type { CarShift } from './pick';
export type Livery = 'standard' | 'sl95' | 'sl79' | 'christmas';
const VAN = '#f0692b';
const WEATHER: [Weather, string][] = [['clear', 'Dry'], ['rain', 'Rain'], ['snow', 'Snow']];
/** How dark it is, as Sky.setTime wants it. */
export const DARK = { day: 0, evening: 0.5, night: 1 } as const;
export type Time = keyof typeof DARK;
const TIMES: [Time, string][] = [['day', 'Day'], ['evening', 'Evening'], ['night', 'Night']];
const TRAMS: [Livery, string][] = [['standard', 'SL18'], ['sl95', 'SL95'], ['sl79', 'SL79'], ['christmas', 'Juletrikken']];
const FREE_NOTE = 'Any track in town, you set the points', VAN_NOTE = 'Your own van, and a tram to look after';
/** Lines that do not run in real life. Their badge is an outline, as line 15 took over the colour of 11. */
const CLOSED_NOTE = 'Closed in real life, open here';
const STORE = 'oslo-tram-sim.choice';

/** What is picked now. */
interface Choice extends Start { weather: Weather; time: Time; tram: Livery }

const listed = (names: string[]) => names.join(', ').replace(/, ([^,]+)$/, ' or $1');
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const LOOK: [string, string] = ['N', 'First person, where the mouse looks around and a click uses what is in the middle, or mouse mode, with a free cursor and dragging to look'];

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
    ['J', 'Leave the tracks and drive the tram like a car: W, S, A, D, and Space for the handbrake. J again puts it back on the track it stands over, or else the nearest'],
    ['V', 'Leave the seat and walk through the tram (stop first), and take the seat again. Out by any open door; try the record shop Big Dipper by Stortorvet'],
    ['E', 'On foot: ride a bicycle or an e-scooter, wherever one stands. W, S, A, D to ride, Shift for speed, Space to brake hard, B or H for the bell, C for the view from behind, E to get off'],
    ['Q', 'The inventory, at the controls and on foot: a wave, the middle finger, a gun, a water gun, a cigarette or a beer. Pick with the mouse or the keys 1 to 6'],
    ['U, click', 'Use what is in your hand. On foot Space does it, too'],
    ['Y', 'Wave at once, to a tram that passes for example. Each wave is another one; hold Y, or scroll with the wave in your hand, to choose'],
    ['C', 'Change camera'],
    ['F', 'Free camera: fly with W, A, S, D, Q, E and Shift'],
    ['G', 'Fast travel: jump to any stop'],
    ['B, H, Z', 'Bell, horn while held, sand'],
    ['M, P, T', 'Mute, pause, autopilot'],
    LOOK,
    ['Click', 'Use the buttons in the cab. Hold the controller and move the mouse up or down'],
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
    ['E', 'On foot: ride a bicycle or an e-scooter, wherever one stands. W, S, A, D to ride, Shift for speed, Space to brake hard, B or H for the bell, C for the view from behind, E to get off'],
    ['Q', 'The inventory, at the controls and on foot: a wave, the middle finger, a gun, a water gun, a cigarette or a beer. Pick with the mouse or the keys 1 to 6'],
    ['U, click', 'Use what is in your hand. On foot Space does it, too'],
    ['Y', 'Wave at once, to a tram that passes for example. Each wave is another one; hold Y, or scroll with the wave in your hand, to choose'],
    ['R', 'Back on the nearest street'],
    ['G', 'Fast travel: jump to any stop'],
    ['C', 'Inside, behind or free camera'],
    LOOK,
    ['F', 'Free camera: fly with W, A, S, D, Q, E and Shift'],
    ['M, P', 'Mute, pause'],
    ['Esc', 'Pause, then Esc again for the menu'],
  ];

  onStart: (mode: Mode | CarShift, weather: Weather, tram: Livery) => void = () => {};
  /** These fire on every change and when the menu opens. */
  onWeather: (w: Weather) => void = () => {};
  onTime: (dark: number) => void = () => {};
  onTram: (tram: Livery) => void = () => {};
  /** Fires when anything about where or what to drive is picked, and when the menu opens. */
  onChoice: (mode: Mode | CarShift) => void = () => {};

  private readonly root: HTMLElement;
  private readonly form: HTMLFormElement;
  private readonly go: HTMLButtonElement;
  private readonly keys: HTMLButtonElement;
  private readonly choices: HTMLElement;
  private choice: Choice;
  private readonly map: NetworkMap;
  private readonly stops: Place[];
  private busyText = '';
  private readonly bases: Base[];
  /** The options of the field for where to, as they are on the page. */
  private offered = '';

  constructor(private readonly net: NetworkData) {
    this.root = document.getElementById('menu') ?? document.body.appendChild(Object.assign(document.createElement('main'), { id: 'menu' }));
    this.bases = bases(net);
    this.stops = places(new Network(net)).filter((p) => !p.depot);
    this.choice = this.restore();
    this.root.querySelector('#menu-loading')?.remove();
    this.root.querySelector('form')?.remove();
    this.root.insertAdjacentHTML('afterbegin', this.markup());
    this.form = this.root.querySelector('form')!;
    this.go = this.root.querySelector('#go')!;
    this.keys = this.root.querySelector('#keys')!;
    this.choices = this.root.querySelector('.choices')!;
    this.map = new NetworkMap(net, this.stops, this.bases, this.root.querySelector('.map')!);

    this.form.addEventListener('change', (e) => this.changed(e.target as HTMLInputElement));
    this.form.addEventListener('submit', (e) => { e.preventDefault(); this.start(); });
    this.map.onStop = (name) => this.pick(pickStop(net, this.choice, name));
    this.map.onDepot = (id) => this.pick({ ...this.choice, site: undefined, ...(this.choice.what === 'car' ? { base: id } : { what: 'free', depot: id as Start['depot'] }) });
    this.form.querySelector('.from button')!.addEventListener('click', () => { if (this.moved()) this.pick({ ...this.choice, site: undefined }); else this.map.focus(); });
    const more = () => this.more(), sized = new ResizeObserver(more);
    for (const el of [this.root, this.choices]) { el.addEventListener('scroll', more, { passive: true }); sized.observe(el); }
    this.keys.addEventListener('click', () => this.help(!this.form.classList.contains('help')));
    this.refresh(false);
  }

  show(): void {
    this.root.hidden = false;
    this.help(false);
    this.refresh(false);
    this.go.focus({ preventScroll: true }); // Enter or one click repeats the last drive
    this.onWeather(this.choice.weather);
    this.onTime(DARK[this.choice.time]);
    this.onTram(this.choice.tram);
    this.onChoice(this.mode());
  }

  hide(): void { this.root.hidden = true; }

  /** Locks the start button with a message, e.g. while the first streets load. Call without text to unlock. */
  busy(text = ''): void { this.busyText = text; this.label(); }

  /** Swaps the choices for the list of keys, and back. They take turns, so neither has to be scrolled past. */
  private help(on: boolean): void {
    this.form.classList.toggle('help', on);
    this.keys.setAttribute('aria-expanded', String(on));
    this.keys.textContent = on ? 'Close controls' : 'Controls';
    this.root.scrollTop = this.choices.scrollTop = 0;
    this.more();
  }

  /** Fades the edge above the start button while there is something below it. The whole menu scrolls on phones, the left column elsewhere. */
  private more(): void {
    this.form.classList.toggle('more', [this.root, this.choices].some((el) => el.scrollHeight - el.scrollTop - el.clientHeight > 6 && getComputedStyle(el).overflowY === 'auto'));
  }

  private start(): void {
    if (this.busyText) return;
    try { localStorage.setItem(STORE, JSON.stringify({ ...this.choice, stop: siteOf(this.net, this.choice.site)?.name })); } catch { /* private browsing: just not remembered */ }
    this.onStart(this.mode(), this.choice.weather, this.choice.tram);
  }

  private mode(): Mode | CarShift { return modeOf(this.net, this.bases, this.choice); }

  private pick(to: Start): void { Object.assign(this.choice, to); this.refresh(true); }

  /** Whether the drive starts elsewhere than it would by itself, with a button to go back to that. The van's bases are all on show already. */
  private moved(): boolean {
    const mode = this.mode();
    return mode.kind === 'line' ? !!mode.from : mode.kind === 'free' && mode.site !== undefined;
  }

  private restore(): Choice {
    let saved: Record<string, unknown> = {};
    try { saved = Object(JSON.parse(localStorage.getItem(STORE) ?? '{}')) as typeof saved; } catch { /* missing or damaged */ }
    return {
      ...restore(this.net, this.bases, { what: this.net.lines.find((l) => !CLOSED.includes(l.id))?.id, ...saved }),
      weather: WEATHER.find(([w]) => w === saved.weather)?.[0] ?? 'clear',
      time: TIMES.find(([t]) => t === saved.time)?.[0] ?? 'day',
      tram: TRAMS.find(([t]) => t === saved.tram)?.[0] ?? 'standard',
    };
  }

  private changed(input: HTMLInputElement): void {
    const c = this.choice, { name, value } = input;
    if (name === 'tram') this.onTram(c.tram = value as Livery);
    else if (name === 'weather') this.onWeather(c.weather = value as Weather);
    else if (name === 'time') this.onTime(DARK[c.time = value as Time]);
    else this.pick(name === 'what' ? drive(this.net, c, value) : name === 'dir' ? turn(this.net, c, Number(value) as 0 | 1) : name === 'site' ? { ...c, site: Number(value) } : { ...c, [name]: value, site: undefined });
  }

  private markup(): string {
    const row = (value: string, line: string, badge: string, title: string, note = '') => `<label class="row" style="--line:${line};--on-line:${onColor(line)}">
      <input type="radio" name="what" value="${esc(value)}">${badge}<span>${esc(title)}${note && `<small>${esc(note)}</small>`}</span></label>`;
    const icon = (shapes: string) => `<b class="badge icon" aria-hidden="true"><svg viewBox="0 0 24 16">${shapes}</svg></b>`;
    const rows = this.net.lines.map((l) => row(l.id, color(l.id), `<b class="badge${CLOSED.includes(l.id) ? ' closed' : ''}">${esc(l.id)}</b>`, `${l.dirs[0].from} – ${l.dirs[0].to}`, CLOSED.includes(l.id) ? CLOSED_NOTE : ''));
    if (this.net.depots.length) rows.push(row('free', ACCENT, icon('<path d="M2 14h20M6 14C12 14 12 3 21 3"/>'), 'Free roam', FREE_NOTE));
    rows.push(row('car', VAN, icon('<path d="M2 12V4.5H13.5L18 8.5 22 9.5V12ZM8.5 1.8H11.5"/><circle cx="7" cy="12.5" r="1.8"/><circle cx="17.5" cy="12.5" r="1.8"/>'), 'Fagleder', VAN_NOTE));
    const setting = (title: string, name: string, options: [string, string][]) => `<div class="setting" role="radiogroup" aria-label="${title}"><span aria-hidden="true">${title}</span>
      <div class="seg">${options.map(([value, text]) => `<label><input type="radio" name="${name}" value="${value}"><span>${text}</span></label>`).join('')}</div></div>`;
    return `<form>
      <header><h1>Oslo simulator</h1><button type="button" id="keys" aria-expanded="false" aria-controls="key-list">Controls</button></header>
      <div class="choices">
        <div class="what" role="radiogroup" aria-label="What to drive">${rows.join('')}</div>
        <div><p class="from"><span>Start</span><b aria-live="polite"></b><button type="button"></button></p>
          <div class="seg where" role="radiogroup"></div></div>
        <div class="settings">${setting('Time', 'time', TIMES)}${setting('Weather', 'weather', WEATHER)}${setting('Tram', 'tram', TRAMS)}</div>
        <dl id="key-list"></dl>
      </div>
      <div class="map"></div>
      <div class="start"><button id="go"></button></div>
    </form>`;
  }

  /** Brings the form, the button and the map in line with the choice. */
  private refresh(moved: boolean): void {
    const c = this.choice, line = lineOf(this.net, c.what), site = siteOf(this.net, c.site), car = c.what === 'car';
    /** Two lines each, the same for every kind of drive, so that nothing below moves when another is picked. */
    const option = (name: string, value: string | number, above: string, title: string, below: string) =>
      `<label><input type="radio" name="${name}" value="${value}"><span>${above && `<small>${esc(above)} </small>`}${esc(title)}${below && `<small>${esc(below)}</small>`}</span></label>`;
    const leads = ({ site, towards, lines }: Platform) => (towards.length ? option('site', site.id, 'Towards', listed(towards), '') : option('site', site.id, 'End of line', listed(lines), ''));
    const platforms = !line && !car ? this.stops.find((p) => p.name === site?.name)?.platforms : undefined, where = this.form.querySelector<HTMLElement>('.where')!;
    const offer = line
      ? line.dirs.map((d, i) => { const at = along(this.net, d), from = startIndex(this.net, d, c.site); return option('dir', i, '', `To ${d.to}`, `${((at.at(-1)! - at[from]) / 1000).toFixed(1)} km, ${at.length - from} stops`); }).join('')
      : platforms ? platforms.map(leads).join('')
      : car ? this.bases.map((b) => option('base', b.id, 'From', b.name.replace(/ trikkebase$/, ''), '')).join('')
      : this.net.depots.map((d) => option('depot', d.id, 'From', d.name, '')).join('');
    if (offer !== this.offered) { // rebuilding on every change would drop keyboard focus
      this.offered = offer;
      where.dataset.for = line ? 'line' : platforms ? 'stop' : c.what;
      where.setAttribute('aria-label', line || platforms ? 'Direction' : 'Start from');
      where.innerHTML = offer;
    }
    const keys = this.form.querySelector('dl')!, list = car ? Menu.carControls : Menu.controls;
    keys.innerHTML = list.map(([k, d]) => `<dt>${esc(k)}</dt><dd>${esc(d)}</dd>`).join('');
    const base = car ? baseAt(this.net, this.bases, c)?.id ?? '' : c.base;
    for (const [name, value] of Object.entries({ what: c.what, dir: c.dir, depot: c.depot, base, site: c.site, weather: c.weather, time: c.time, tram: c.tram })) {
      for (const input of this.form.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)) input.checked = input.value === String(value);
    }
    this.form.querySelector('.from b')!.textContent = this.place();
    this.form.querySelector('.from button')!.textContent = !this.moved() ? 'Pick on the map' : line ? 'First stop' : 'Use a depot';
    this.form.style.setProperty('--line', line ? color(line.id) : car ? VAN : ACCENT);
    this.label();
    this.map.show(this.mode(), moved && !reduced());
    if (moved) this.onChoice(this.mode());
  }

  /** The name of where the drive starts. */
  private place(): string {
    const mode = this.mode();
    if (mode.kind === 'line') return this.net.stops[lineOf(this.net, mode.line)!.dirs[mode.dir].stops[mode.from ?? 0]].name;
    const at = mode.site !== undefined ? siteOf(this.net, mode.site) : mode.kind === 'car' ? this.bases.find((b) => b.id === mode.from) : this.net.depots.find((d) => d.id === mode.depot);
    return at?.name ?? 'the depot';
  }

  private label(): void {
    const mode = this.mode(), from = this.place();
    this.go.disabled = !!this.busyText;
    this.go.textContent = this.busyText || (mode.kind === 'line' ? `Drive line ${mode.line} ${mode.from ? `from ${from} ` : ''}to ${lineOf(this.net, mode.line)!.dirs[mode.dir].to}` : `Drive ${mode.kind === 'car' ? 'the van ' : ''}from ${from}`);
  }
}
