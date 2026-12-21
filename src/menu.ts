import { bases, type Base } from './car/bases';
import type { NetworkData } from './map';
import { ACCENT, color, esc, NetworkMap, onColor } from './menumap';
import { nameOf, VEHICLES, vehicleOf, type Choosable, type Livery } from './livery';
import { GRAPHICS, type Graphics } from './frames';
import { CLOSED, along, baseAt, board, drive, lineOf, modeOf, pickStop, restore, siteOf, startIndex, startsOf, turn, type CarShift, type Start } from './pick';
import { Network } from './sim/network';
import { places, type Place, type Platform } from './sim/travel';
import type { Mode } from './sim/types';
import type { Weather } from './sim/tram';

export { color, onColor, pairs } from './menumap';
export type { CarShift } from './pick';
export type { Livery } from './livery';
const VAN = '#f0692b';
const WEATHER: [Weather, string][] = [['clear', 'Dry'], ['rain', 'Rain'], ['snow', 'Snow']];
/** How dark it is, as Sky.setTime wants it. */
export const DARK = { day: 0, evening: 0.5, night: 1 } as const;
export type Time = keyof typeof DARK;
const TIMES: [Time, string][] = [['day', 'Day'], ['evening', 'Evening'], ['night', 'Night']];
const FREE_NOTE = 'Any track in town, you set the points';
/** Lines that do not run in real life. Their badge is an outline, as line 15 took over the colour of 11. */
const CLOSED_NOTE = 'Closed in real life, open here';
const STORE = 'oslo-tram-sim.choice';

/** What is picked now. The vehicle is the tram, unless `what` is the car. `last` is what the tram was to do, for coming back to it from the car. */
interface Choice extends Start { weather: Weather; time: Time; tram: Livery; last: string; graphics: Graphics }
/** The two pages: the vehicle, and then where to take it. */
type Page = 'vehicle' | 'drive';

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
  onGraphics: (g: Graphics) => void = () => {};
  /** Another vehicle stands in the showroom. */
  onVehicle: (id: Choosable) => void = () => {};
  /** Fires when one page gives way to the other. */
  onPage: (page: Page, dark: number) => void = () => {};
  /** Fires when anything about where or what to drive is picked, and when the menu opens. */
  onChoice: (mode: Mode | CarShift) => void = () => {};

  private readonly root: HTMLElement;
  private readonly form: HTMLFormElement;
  private readonly go: HTMLButtonElement;
  private readonly choices: HTMLElement;
  private readonly garage: HTMLFormElement;
  private readonly list: HTMLDialogElement;
  private page: Page = 'vehicle';
  /** Where the vehicle is drawn, behind the page. */
  readonly stage: HTMLElement;
  private choice: Choice;
  private readonly map: NetworkMap;
  private readonly stops: Place[];
  private busyText = '';
  private readonly bases: Base[];
  /** The options of the field for where to, as they are on the page. */
  private offered = ''; private listed = '';
  /** The paint each vehicle was last seen in, for coming back to it. */
  private readonly worn = new Map<string, Choosable>();

  constructor(private readonly net: NetworkData) {
    this.root = document.getElementById('menu') ?? document.body.appendChild(Object.assign(document.createElement('main'), { id: 'menu' }));
    this.bases = bases(net);
    this.stops = places(new Network(net)).filter((p) => !p.depot);
    this.choice = this.restore();
    this.root.querySelector('#menu-loading')?.remove();
    for (const old of this.root.querySelectorAll('form, dialog')) old.remove();
    this.root.insertAdjacentHTML('afterbegin', this.markup());
    this.garage = this.root.querySelector('form.garage')!;
    this.form = this.root.querySelector('form.trip')!;
    this.list = this.root.querySelector('dialog')!;
    this.stage = this.garage.querySelector('.stage')!;
    this.go = this.root.querySelector('#go')!;
    this.choices = this.root.querySelector('.choices')!;
    this.map = new NetworkMap(net, this.stops, this.bases, this.root.querySelector('.map')!);

    this.garage.addEventListener('change', (e) => { const { name, value } = e.target as HTMLInputElement; this.take(name === 'skin' ? value as Choosable : this.worn.get(value) ?? VEHICLES.find((v) => v.id === value)!.skins[0].id); });
    this.garage.addEventListener('submit', (e) => { e.preventDefault(); this.turnTo('drive'); });
    this.garage.addEventListener('dblclick', (e) => { if ((e.target as Element).closest('.card')) this.turnTo('drive'); });
    this.form.querySelector('.back')!.addEventListener('click', () => this.turnTo('vehicle'));
    this.form.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !this.busyText) this.turnTo('vehicle'); });
    this.form.querySelector('select')!.addEventListener('change', (e) => this.startAt((e.target as HTMLSelectElement).value));
    this.form.addEventListener('change', (e) => { if (e.target instanceof HTMLInputElement) this.changed(e.target); });
    this.form.addEventListener('submit', (e) => { e.preventDefault(); this.start(); });
    this.map.onStop = (name) => this.pick(pickStop(net, this.choice, name));
    this.map.onDepot = (id) => this.pick({ ...this.choice, site: undefined, ...(this.choice.what === 'car' ? { base: id } : { what: 'free', depot: id as Start['depot'] }) });
    const more = () => this.more(), sized = new ResizeObserver(more);
    for (const el of [this.root, this.choices]) { el.addEventListener('scroll', more, { passive: true }); sized.observe(el); }
    for (const b of this.root.querySelectorAll('.keys')) b.addEventListener('click', () => { this.list.showModal(); this.list.scrollTop = 0; });
    this.list.addEventListener('click', (e) => { if (e.target === this.list) this.list.close(); }); // beside it
    this.refresh(false);
  }

  /** The cards' pictures, to be drawn by whoever has the models. */
  get pictures(): { id: Choosable; to: HTMLCanvasElement }[] { return [...this.garage.querySelectorAll('canvas')].map((to) => ({ id: to.dataset.of as Choosable, to })); }
  /** Whether the vehicles are on show. */
  get choosing(): boolean { return !this.root.hidden && this.page === 'vehicle'; }
  private get vehicle(): Choosable { return this.choice.what === 'car' ? 'car' : this.choice.tram; }

  /** Opens on the vehicles, or where the last drive was set out from to do that again. */
  show(page: Page = 'vehicle'): void {
    this.root.hidden = false;
    this.refresh(false);
    this.turnTo(page);
    this.onWeather(this.choice.weather);
    this.onGraphics(this.choice.graphics);
    this.onChoice(this.mode());
  }

  private turnTo(page: Page): void {
    this.page = page;
    this.root.dataset.page = page;
    this.garage.hidden = page !== 'vehicle'; this.form.hidden = page !== 'drive';
    this.root.scrollTop = this.choices.scrollTop = 0;
    this.onPage(page, DARK[this.choice.time]);
    if (page === 'vehicle') { this.onVehicle(this.vehicle); this.garage.querySelector<HTMLElement>('.cards :checked')?.focus({ preventScroll: true }); return; }
    const thumb = this.form.querySelector<HTMLCanvasElement>('.chosen canvas')!, from = this.garage.querySelector<HTMLCanvasElement>(`.skins canvas[data-of="${this.vehicle}"]`)!;
    thumb.width = 104 * Math.min(2, Math.ceil(devicePixelRatio)); thumb.height = thumb.width / 2;
    const c = thumb.getContext('2d')!;
    c.imageSmoothingQuality = 'high'; c.drawImage(from, 0, 0, thumb.width, thumb.height);
    this.refresh(false); // the map has had no size until now
    this.more();
    this.go.focus({ preventScroll: true }); // Enter or one click repeats the last drive
  }

  /** Chooses a vehicle. What a tram was to do is kept while the car is looked at. */
  private take(id: Choosable): void {
    const c = this.choice;
    if (c.what !== 'car') c.last = c.what;
    if (id !== 'car') c.tram = id;
    this.pick(board(this.net, c, id === 'car', c.last));
    this.onVehicle(id);
  }

  hide(): void { this.root.hidden = true; }

  /** Locks the start button with a message, e.g. while the first streets load. Call without text to unlock. */
  busy(text = ''): void { this.busyText = text; this.label(); }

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

  /** From the list of every place to start at: a depot or a base by its id, or a stop by its name. */
  private startAt(value: string): void {
    const c = this.choice, [kind, id] = [value.slice(0, value.indexOf(':')), value.slice(value.indexOf(':') + 1)];
    this.pick(kind === 'stop' ? pickStop(this.net, c, id) : { ...c, site: undefined, [kind]: id });
  }

  private restore(): Choice {
    let saved: Record<string, unknown> = {};
    try { saved = Object(JSON.parse(localStorage.getItem(STORE) ?? '{}')) as typeof saved; } catch { /* missing or damaged */ }
    const first = this.net.lines.find((l) => !CLOSED.includes(l.id))?.id, start = restore(this.net, this.bases, { what: first, ...saved });
    return {
      ...start,
      last: start.what !== 'car' ? start.what : restore(this.net, this.bases, { what: saved.last === 'free' || this.net.lines.some((l) => l.id === saved.last) ? saved.last : first }).what,
      weather: WEATHER.find(([w]) => w === saved.weather)?.[0] ?? 'clear',
      time: TIMES.find(([t]) => t === saved.time)?.[0] ?? 'day',
      graphics: GRAPHICS.find(([g]) => g === saved.graphics)?.[0] ?? 'balanced',
      tram: VEHICLES.flatMap((v) => v.skins.map((s) => s.id)).find((id): id is Livery => id !== 'car' && id === saved.tram) ?? 'standard',
    };
  }

  private changed(input: HTMLInputElement): void {
    const c = this.choice, { name, value } = input;
    if (name === 'weather') this.onWeather(c.weather = value as Weather);
    else if (name === 'time') this.onTime(DARK[c.time = value as Time]);
    else if (name === 'graphics') this.onGraphics(c.graphics = value as Graphics);
    else this.pick(name === 'what' ? drive(this.net, c, value) : name === 'dir' ? turn(this.net, c, Number(value) as 0 | 1) : name === 'site' ? { ...c, site: Number(value) } : { ...c, [name]: value, site: undefined });
  }

  private markup(): string {
    const row = (value: string, line: string, badge: string, title: string, note = '') => `<label class="row" style="--line:${line};--on-line:${onColor(line)}">
      <input type="radio" name="what" value="${esc(value)}">${badge}<span>${esc(title)}${note && `<small>${esc(note)}</small>`}</span></label>`;
    const icon = (shapes: string) => `<b class="badge icon" aria-hidden="true"><svg viewBox="0 0 24 16">${shapes}</svg></b>`;
    const rows = this.net.lines.map((l) => row(l.id, color(l.id), `<b class="badge${CLOSED.includes(l.id) ? ' closed' : ''}">${esc(l.id)}</b>`, `${l.dirs[0].from} – ${l.dirs[0].to}`, CLOSED.includes(l.id) ? CLOSED_NOTE : ''));
    if (this.net.depots.length) rows.push(row('free', ACCENT, icon('<path d="M2 14h20M6 14C12 14 12 3 21 3"/>'), 'Free roam', FREE_NOTE));
    const setting = (title: string, name: string, options: [string, string][]) => `<div class="setting" role="radiogroup" aria-label="${title}"><span aria-hidden="true">${title}</span>
      <div class="seg">${options.map(([value, text]) => `<label><input type="radio" name="${name}" value="${value}"><span>${text}</span></label>`).join('')}</div></div>`;
    const card = (group: string, value: string, skin: string, name: string, of = '') => `<label class="card"${of && ` data-for="${of}"`}><input type="radio" name="${group}" value="${value}"><canvas data-of="${skin}" width="2" height="1" aria-hidden="true"></canvas><span>${esc(name)}</span></label>`;
    const cards = VEHICLES.map(({ id, name, skins }) => card('vehicle', id, skins[0].id, name)), skins = VEHICLES.flatMap((v) => v.skins.map((s) => card('skin', s.id, s.id, s.name, v.id)));
    const keys = '<button type="button" class="keys quiet">Controls</button>';
    return `<form class="garage">
      <header><h1>Oslo simulator</h1>${keys}</header>
      <div class="stage"></div>
      <div class="about"><h2></h2></div>
      <div class="cards" role="radiogroup" aria-label="Vehicle">${cards.join('')}</div>
      <div class="skins" role="radiogroup" aria-label="Paint">${skins.join('')}</div>
      <div class="start"><button class="go">Select</button></div>
    </form>
    <form class="trip" hidden>
      <header><button type="button" class="back quiet"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5"/></svg>Vehicles</button>${keys}</header>
      <div class="choices">
        <div class="chosen"><canvas width="2" height="1" aria-hidden="true"></canvas><h2></h2></div>
        <div class="what" role="radiogroup" aria-label="Line or free roam">${rows.join('')}</div>
        <div><p class="from"><label for="from-where"></label><select id="from-where"></select></p>
          <div class="seg where" role="radiogroup"></div><p class="tip-map">Or click a stop on the map.</p></div>
        <div class="settings">${setting('Time', 'time', TIMES)}${setting('Weather', 'weather', WEATHER)}${setting('Graphics', 'graphics', GRAPHICS)}</div>
      </div>
      <div class="map"></div>
      <div class="start"><button id="go" class="go"></button></div>
    </form>
    <dialog class="key-list" aria-label="Controls"><form method="dialog"><h2>Controls</h2><button>Close</button></form><dl></dl></dialog>`;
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
      : car ? this.bases.map((b) => option('base', b.id, '', b.name.replace(/ trikkebase$/, ''), '')).join('')
      : this.net.depots.map((d) => option('depot', d.id, 'From', d.name, '')).join('');
    if (offer !== this.offered) { // rebuilding on every change would drop keyboard focus
      this.offered = offer;
      where.dataset.for = line ? 'line' : platforms ? 'stop' : c.what;
      where.setAttribute('aria-label', line || platforms ? 'Direction' : car ? 'Bases' : 'Depots');
      where.innerHTML = offer;
    }
    const keys = this.list.querySelector('dl')!, list = car ? Menu.carControls : Menu.controls;
    keys.innerHTML = list.map(([k, d]) => `<dt>${esc(k)}</dt><dd>${esc(d)}</dd>`).join('');
    const base = car ? baseAt(this.net, this.bases, c)?.id ?? '' : c.base;
    for (const [name, value] of Object.entries({ what: c.what, dir: c.dir, depot: c.depot, base, site: c.site, weather: c.weather, time: c.time, graphics: c.graphics, vehicle: vehicleOf(this.vehicle).id, skin: this.vehicle })) {
      for (const input of this.root.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)) input.checked = input.value === String(value);
    }
    this.places(base);
    const { id, skins, note } = vehicleOf(this.vehicle), only = skins.length < 2;
    this.worn.set(id, this.vehicle);
    const about = this.garage.querySelector('.about h2')!; // the note only there: the panel beside the map has no room for it
    about.textContent = this.form.querySelector('.chosen h2')!.textContent = nameOf(this.vehicle);
    if (note) about.append(Object.assign(document.createElement('small'), { textContent: note }));
    const row = this.garage.querySelector<HTMLElement>('.skins')!;
    row.classList.toggle('only', only); // keeps its place, or the rest would jump
    for (const el of row.querySelectorAll<HTMLElement>('.card')) el.hidden = el.dataset.for !== id;
    this.form.dataset.for = car ? 'car' : line ? 'line' : 'free';
    this.form.style.setProperty('--line', line ? color(line.id) : car ? VAN : ACCENT);
    this.label();
    this.map.show(this.mode(), moved && !reduced());
    if (moved) this.onChoice(this.mode());
  }

  /** Every place the drive can start at in one list, for those who would rather not look for it on the map. */
  private places(base: string): void {
    const c = this.choice, line = lineOf(this.net, c.what), car = c.what === 'car', select = this.form.querySelector('select')!, name = siteOf(this.net, c.site)?.name;
    const stops = startsOf(this.net, c), homes: [string, string][] = line ? [] : car ? this.bases.filter((b) => !stops.includes(b.name)).map((b) => [`base:${b.id}`, b.name]) : this.net.depots.map((d) => [`depot:${d.id}`, d.name]);
    const option = ([value, text]: [string, string]) => `<option value="${esc(value)}">${esc(text)}</option>`, named = stops.map((s): [string, string] => [`stop:${s}`, s]);
    const html = homes.length ? `<optgroup label="${car ? 'Bases' : 'Depots'}">${homes.map(option).join('')}</optgroup><optgroup label="Stops">${named.map(option).join('')}</optgroup>` : named.map(option).join('');
    if (html !== this.listed) select.innerHTML = this.listed = html;
    select.value = line ? `stop:${stops[startIndex(this.net, line.dirs[c.dir], c.site)]}` : car ? (homes.some(([v]) => v === `base:${base}`) ? `base:${base}` : `stop:${name ?? this.place()}`) : name ? `stop:${name}` : `depot:${c.depot}`;
    this.form.querySelector('.from label')!.textContent = car ? 'Drop in at' : 'Start at';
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
