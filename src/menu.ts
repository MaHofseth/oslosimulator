import { bases, type Base } from './car/bases';
import type { NetworkData } from './map';
import { ACCENT, color, esc, METRO, NetworkMap, onColor, type View } from './menumap';
import { nameOf, typeOf, VEHICLES, vehicleOf, type Choosable, type Livery } from './livery';
import { GRAPHICS, type Graphics } from './frames';
import { CLOSED, along, anyOf, baseAt, board, boardsFrom, lineOf, metroLine, metroLineOf, metroOf, modeOf, onMetro, pickAny, pickStop, railOf, restore, siteOf, startIndex, startsOf, take, tramLine, tramLines, turn, type CarShift, type Start } from './pick';
import { Network } from './sim/network';
import { places, type Place, type Platform } from './sim/travel';
import type { Mode } from './sim/types';
import type { Weather } from './sim/tram';
import { carsFor, type Cars } from './sim/cars';
import { REACHES, reachOf, type Reach } from './reach';

export { color, onColor, pairs } from './menumap';
export type { CarShift } from './pick';
export type { Livery } from './livery';
const VAN = '#f0692b';
const WEATHER: [Weather, string][] = [['clear', 'Dry'], ['rain', 'Rain'], ['snow', 'Snow']];
/** How dark it is, as Sky.setTime wants it. */
export const DARK = { day: 0, evening: 0.5, night: 1 } as const;
export type Time = keyof typeof DARK;
const TIMES: [Time, string][] = [['day', 'Day'], ['evening', 'Evening'], ['night', 'Night']];
const FREE_NOTE: Record<View, string> = { tram: 'Any track in town, you set the points', metro: 'Any metro track, you set the points', both: 'From any tram stop or metro station' };
/** The T-bane's lines in Ruter's colours, end to end (OSM's route relations for 2 and 5, as for the trams; en.wikipedia's for the others). Those laid (src/sim/metroplan.ts) can be driven; the others are to come, and only roaming is open there. */
const TBANE: [id: string, color: string, ends: string][] = [['1', '#00a9ee', 'Frognerseteren – Bergkrystallen'], ['2', '#ec700c', 'Østerås – Ellingsrudåsen'], ['3', '#b800f1', 'Kolsås – Mortensrud'], ['4', '#004296', 'Bergkrystallen – Vestli'], ['5', '#32aa35', 'Sognsvann – Vestli']];
const SOON = 'Coming later';
const RAILS: [View, string][] = [['tram', 'Tram'], ['metro', 'Metro'], ['both', 'Both']];
/** Lines that do not run in real life. Their badge is an outline, as line 15 took over the colour of 11. */
const CLOSED_NOTE = 'Closed in real life, open here';
const STORE = 'oslo-tram-sim.choice';

/** What is picked now. The vehicle is the tram, unless `what` is the car. `last` is what the tram was to do, for coming back to it from the car. */
interface Choice extends Start { weather: Weather; time: Time; tram: Livery; last: string; graphics: Graphics; fov: number; reach: Reach; /** The MX3000 as one unit or two: what the player would like, where six fit. */ cars: Cars }
/** The two lengths of MX3000 to choose from. */
const CARS: [Cars, string][] = [[3, '3 cars'], [6, '6 cars']];
/** The cars last chosen, from what was saved with the rest of the choice: six unless it was three, as most of the metro's lines run six. */
export const savedCars = (saved: { cars?: unknown }): Cars => (saved.cars === 3 ? 3 : 6);
/** The field of view the player may choose, in degrees from top to bottom of the cab view; the other views widen or narrow with it. */
export const VIEW = { min: 55, max: 100, normal: 72 } as const;
/** The two pages: the vehicle, and then where to take it. */
type Page = 'vehicle' | 'drive';

const listed = (names: string[]) => names.join(', ').replace(/, ([^,]+)$/, ' or $1');
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const LOOK: [string, string] = ['N', 'First person, where the mouse looks around and a click uses what is in the middle, or mouse mode, with a free cursor and dragging to look'];

export class Menu {
  /** Shown under "Controls", for trams and for the van. */
  static controls: [keys: string, does: string][] = [
    ['W, S', 'Controller up or down one notch. The first notch of power is cruise control: it keeps the speed you have'],
    ['X', 'Coast'],
    ['Shift', 'Super boost while held. With the brake: super brake'],
    ['D', 'Open or close the doors'],
    ['I, K', 'The SL79\'s door switch up or down: up the doors are off, in the middle passengers open the doors they want, down all open'],
    ['Space', 'Emergency brake. Space again pulls the button back up, also while still rolling'],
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

  onStart: (mode: Mode | CarShift, weather: Weather, tram: Livery, cars: Cars) => void = () => {};
  /** These fire on every change and when the menu opens. */
  onWeather: (w: Weather) => void = () => {};
  onTime: (dark: number) => void = () => {};
  onGraphics: (g: Graphics) => void = () => {};
  onView: (fov: number) => void = () => {};
  /** How far the world is drawn. */
  onReach: (r: Reach) => void = () => {};
  /** Another vehicle stands in the showroom. */
  onVehicle: (id: Choosable, cars: Cars) => void = () => {};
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
  /** The settings: the time, the weather, and how it is drawn. */
  private readonly prefs: HTMLDialogElement;
  private page: Page = 'vehicle';
  /** Where the vehicle is drawn, behind the page. */
  readonly stage: HTMLElement;
  private choice: Choice;
  private readonly map: NetworkMap;
  /** The stops of the trams, and the stations of the metro. */
  private readonly stops: Place[];
  private readonly stations: Place[];
  private busyText = '';
  private readonly bases: Base[];
  /** The options of the field for where to, as they are on the page. */
  private offered = ''; private listed = '';
  /** The paint each vehicle was last seen in, for coming back to it. */
  private readonly worn = new Map<string, Choosable>();

  constructor(private readonly net: NetworkData) {
    this.root = document.getElementById('menu') ?? document.body.appendChild(Object.assign(document.createElement('main'), { id: 'menu' }));
    this.bases = bases(net);
    const network = new Network(net);
    this.stops = places(network, (s) => !onMetro(net, s)).filter((p) => !p.depot);
    this.stations = places(network, (s) => onMetro(net, s)).filter((p) => !p.depot);
    this.choice = this.restore();
    this.root.querySelector('#menu-loading')?.remove();
    for (const old of this.root.querySelectorAll('form, dialog')) old.remove();
    this.root.insertAdjacentHTML('afterbegin', this.markup());
    this.garage = this.root.querySelector('form.garage')!;
    this.form = this.root.querySelector('form.trip')!;
    this.list = this.root.querySelector('.key-list')!;
    this.prefs = this.root.querySelector('.prefs')!;
    this.stage = this.garage.querySelector('.stage')!;
    this.go = this.root.querySelector('#go')!;
    this.choices = this.root.querySelector('.choices')!;
    this.map = new NetworkMap(net, this.stops, this.stations, this.bases, this.root.querySelector('.map')!);

    this.garage.addEventListener('change', (e) => { const { name, value } = e.target as HTMLInputElement; if (name === 'cars') { this.choice.cars = Number(value) as Cars; this.refresh(false); this.onVehicle(this.vehicle, this.choice.cars); return; } this.take(name === 'skin' ? value as Choosable : this.worn.get(value) ?? VEHICLES.find((v) => v.id === value)!.skins[0].id); });
    this.garage.addEventListener('submit', (e) => { e.preventDefault(); this.turnTo('drive'); });
    this.garage.addEventListener('dblclick', (e) => { if ((e.target as Element).closest('.card')) this.turnTo('drive'); });
    this.form.querySelector('.back')!.addEventListener('click', () => this.turnTo('vehicle'));
    this.form.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !this.busyText) this.turnTo('vehicle'); });
    this.form.querySelector('select')!.addEventListener('change', (e) => this.startAt((e.target as HTMLSelectElement).value));
    this.form.addEventListener('change', (e) => { if (e.target instanceof HTMLInputElement) this.changed(e.target); });
    this.prefs.addEventListener('change', (e) => { if (e.target instanceof HTMLInputElement) this.changed(e.target); });
    this.prefs.addEventListener('input', (e) => { if (e.target instanceof HTMLInputElement && e.target.name === 'fov') this.changed(e.target); }); // while it is dragged
    this.prefs.addEventListener('close', () => this.save());
    this.form.addEventListener('submit', (e) => { e.preventDefault(); this.start(); });
    this.map.onStop = (name, metro) => this.pick(anyOf(net, this.choice) ? pickAny(net, this.choice, name, metro) : pickStop(net, this.choice, name));
    this.map.onDepot = (id) => this.pick({ ...this.choice, site: undefined, ...(this.choice.what === 'car' ? { base: id } : { what: 'free', metro: false, depot: id as Start['depot'] }) });
    const more = () => this.more(), sized = new ResizeObserver(more);
    for (const el of [this.root, this.choices]) { el.addEventListener('scroll', more, { passive: true }); sized.observe(el); }
    for (const [button, dialog] of [['.keys', this.list], ['.set', this.prefs]] as const) {
      for (const b of this.root.querySelectorAll(button)) b.addEventListener('click', () => { dialog.showModal(); dialog.scrollTop = 0; });
      dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); }); // beside it
    }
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
    this.onView(this.choice.fov);
    this.onReach(this.choice.reach);
    this.onChoice(this.mode());
  }

  private turnTo(page: Page): void {
    this.page = page;
    this.root.dataset.page = page;
    this.garage.hidden = page !== 'vehicle'; this.form.hidden = page !== 'drive';
    this.root.scrollTop = this.choices.scrollTop = 0;
    this.onPage(page, DARK[this.choice.time]);
    if (page === 'vehicle') { this.onVehicle(this.vehicle, this.choice.cars); this.garage.querySelector<HTMLElement>('.cards :checked')?.focus({ preventScroll: true }); return; }
    const thumb = this.form.querySelector<HTMLCanvasElement>('.chosen canvas')!, from = this.garage.querySelector<HTMLCanvasElement>(`.skins canvas[data-of="${this.vehicle}"]`)!;
    thumb.width = 104 * Math.min(2, Math.ceil(devicePixelRatio)); thumb.height = thumb.width / 2;
    const c = thumb.getContext('2d')!;
    c.imageSmoothingQuality = 'high'; c.drawImage(from, 0, 0, thumb.width, thumb.height);
    this.refresh(false); // the map has had no size until now
    this.more();
    this.go.focus({ preventScroll: true }); // Enter or one click repeats the last drive
  }

  /** Chooses a vehicle. What a tram was to do is kept while the car is looked at. Another vehicle opens on its own rails, another paint keeps them. */
  private take(id: Choosable): void {
    const c = this.choice, was = vehicleOf(this.vehicle).id, to = vehicleOf(id).id;
    if (c.what !== 'car') c.last = c.what;
    if (id !== 'car') c.tram = id;
    this.pick({ ...board(this.net, c, id === 'car', c.last), metro: to === was ? c.metro : railOf(to, c.metro) });
    this.onVehicle(id, c.cars);
  }

  /** An open dialog is closed first: hidden while it is open, it would keep the rest of the page from being clicked. */
  hide(): void { this.list.close(); this.prefs.close(); this.root.hidden = true; }

  /** Locks the page and puts a message on the start button, e.g. while the first streets load: the drive has its weather by then. Call without text to unlock. */
  busy(text = ''): void { this.busyText = text; this.form.inert = !!text; this.label(); }

  /** Fades the edge above the start button while there is something below it. The whole menu scrolls on phones, the left column elsewhere. */
  private more(): void {
    this.form.classList.toggle('more', [this.root, this.choices].some((el) => el.scrollHeight - el.scrollTop - el.clientHeight > 6 && getComputedStyle(el).overflowY === 'auto'));
  }

  private start(): void {
    if (this.busyText) return;
    this.save();
    this.onStart(this.mode(), this.choice.weather, this.choice.tram, this.choice.cars);
  }

  private save(): void {
    try { localStorage.setItem(STORE, JSON.stringify({ ...this.choice, stop: siteOf(this.net, this.choice.site)?.name, hall: siteOf(this.net, this.choice.station)?.name })); } catch { /* private browsing: just not remembered */ }
  }

  private mode(): Mode | CarShift { return modeOf(this.net, this.bases, this.choice, this.right); }
  /** Whether the tram chosen has doors on its right only. */
  private get right(): boolean { return typeOf(this.choice.tram) === 'sl79'; }

  private pick(to: Start): void { Object.assign(this.choice, to); this.refresh(true); }

  /** From the list of every place to start at: a depot or a base by its id, or a stop by its name. */
  private startAt(value: string): void {
    const c = this.choice, [kind, id] = [value.slice(0, value.indexOf(':')), value.slice(value.indexOf(':') + 1)];
    if (kind === 'stop' || kind === 'hall') this.pick(anyOf(this.net, c) ? pickAny(this.net, c, id, kind === 'hall') : pickStop(this.net, c, id));
    else this.pick({ ...c, site: undefined, metro: c.what === 'car' && c.metro, [kind]: id });
  }

  private restore(): Choice {
    let saved: Record<string, unknown> = {};
    try { saved = Object(JSON.parse(localStorage.getItem(STORE) ?? '{}')) as typeof saved; } catch { /* missing or damaged */ }
    // Free roam to begin with, once also for who last drove a line before that was so (their choice has no `both`).
    if (!('both' in saved)) saved = { ...saved, what: saved.what === 'car' ? 'car' : 'free', tbane: 'free', last: 'free' };
    const start = restore(this.net, this.bases, saved);
    return {
      ...start,
      last: start.what !== 'car' ? start.what : restore(this.net, this.bases, { what: saved.last === 'car' ? 'free' : saved.last }).what,
      weather: WEATHER.find(([w]) => w === saved.weather)?.[0] ?? 'clear',
      time: TIMES.find(([t]) => t === saved.time)?.[0] ?? 'day',
      graphics: GRAPHICS.find(([g]) => g === saved.graphics)?.[0] ?? 'balanced',
      fov: typeof saved.fov === 'number' && saved.fov >= VIEW.min && saved.fov <= VIEW.max ? Math.round(saved.fov) : VIEW.normal,
      reach: reachOf(saved.reach),
      tram: VEHICLES.flatMap((v) => v.skins.map((s) => s.id)).find((id): id is Livery => id !== 'car' && id === saved.tram) ?? 'standard',
      cars: savedCars(saved),
    };
  }

  /** The slider and the degrees beside it, as chosen. */
  private viewed(): void {
    const input = this.prefs.querySelector<HTMLInputElement>('input[name="fov"]'), out = input?.nextElementSibling;
    if (!input || !out) return;
    if (input.value !== String(this.choice.fov)) input.value = String(this.choice.fov);
    out.textContent = `${this.choice.fov}°`;
  }

  private changed(input: HTMLInputElement): void {
    const c = this.choice, { name, value } = input;
    if (name === 'weather') this.onWeather(c.weather = value as Weather);
    else if (name === 'time') this.onTime(DARK[c.time = value as Time]);
    else if (name === 'graphics') this.onGraphics(c.graphics = value as Graphics);
    else if (name === 'fov') { this.onView(c.fov = Number(value)); this.viewed(); }
    else if (name === 'reach') this.onReach(c.reach = value as Reach);
    else if (name === 'rail') this.pick({ ...c, both: value === 'both', metro: value === 'both' ? c.metro : value === 'metro' });
    else if (name === 'what') this.pick(take(this.net, c, value));
    else if (name === 'site') this.pick(metroOf(this.net, c) ? { ...c, station: Number(value) } : { ...c, site: Number(value) });
    else this.pick(name === 'dir' ? turn(this.net, c, Number(value) as 0 | 1) : { ...c, [name]: value, site: undefined });
  }

  private markup(): string {
    const row = (value: string, line: string, badge: string, title: string, note = '') => `<label class="row" style="--line:${line};--on-line:${onColor(line)}">
      <input type="radio" name="what" value="${esc(value)}">${badge}<span>${esc(title)}${note && `<small>${esc(note)}</small>`}</span></label>`;
    const icon = (shapes: string) => `<b class="badge icon" aria-hidden="true"><svg viewBox="0 0 24 16">${shapes}</svg></b>`;
    const rows = tramLines(this.net).map((l) => row(l.id, color(l.id), `<b class="badge${CLOSED.includes(l.id) ? ' closed' : ''}">${esc(l.id)}</b>`, `${l.dirs[0].from} – ${l.dirs[0].to}`, CLOSED.includes(l.id) ? CLOSED_NOTE : ''));
    const roam = icon('<path d="M2 14h20M6 14C12 14 12 3 21 3"/>'), metro = this.stations.length > 0;
    // The metro's lines that are laid, as far as they are, and the others dimmed, to come.
    const soon = TBANE.map(([id, line, ends]) => {
      const laid = metroLine(this.net, id), d = laid?.dirs[0], far = d && `${d.from} – ${d.to}`;
      if (far) return row(id, line, `<b class="badge">${esc(id)}</b>`, far, ends.split(' – ').every((n) => n === d.from || n === d.to) ? '' : `${ends} in real life`);
      return `<div class="row soon" style="--line:${line};--on-line:${onColor(line)}" aria-disabled="true"><b class="badge">${id}</b><span>${esc(ends)}<small>${SOON}</small></span></div>`;
    });
    const rails = `<div class="seg rail" role="radiogroup" aria-label="Tram or metro">${RAILS.map(([value, text]) => `<label><input type="radio" name="rail" value="${value}"><span>${text}</span></label>`).join('')}</div>`;
    const setting = (title: string, name: string, options: [string, string][]) => `<div class="setting" role="radiogroup" aria-label="${title}"><span aria-hidden="true">${title}</span>
      <div class="seg">${options.map(([value, text]) => `<label><input type="radio" name="${name}" value="${value}"><span>${text}</span></label>`).join('')}</div></div>`;
    const card = (group: string, value: string, skin: string, name: string, of = '') => `<label class="card"${of && ` data-for="${of}"`}><input type="radio" name="${group}" value="${value}"><canvas data-of="${skin}" width="2" height="1" aria-hidden="true"></canvas><span>${esc(name)}</span></label>`;
    const cards = VEHICLES.map(({ id, name, skins }) => card('vehicle', id, skins[0].id, name)), skins = VEHICLES.flatMap((v) => v.skins.map((s) => card('skin', s.id, s.id, s.name, v.id)));
    const tools = '<div class="tools"><button type="button" class="set quiet">Settings</button><button type="button" class="keys quiet">Controls</button></div>';
    return `<form class="garage">
      <header><h1>Oslo simulator</h1>${tools}</header>
      <div class="stage"></div>
      <div class="about"><h2></h2></div>
      <div class="cards" role="radiogroup" aria-label="Vehicle">${cards.join('')}</div>
      <div class="skins" role="radiogroup" aria-label="Paint">${skins.join('')}</div>
      <div class="skins cars" role="radiogroup" aria-label="Cars" hidden>${CARS.map(([n, text]) => `<label class="card"><input type="radio" name="cars" value="${n}"><span>${text}</span></label>`).join('')}</div>
      <div class="start"><button class="go">Select</button></div>
    </form>
    <form class="trip" hidden>
      <header><button type="button" class="back quiet"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5"/></svg>Vehicles</button>${tools}</header>
      <div class="choices">
        <div class="chosen"><canvas width="2" height="1" aria-hidden="true"></canvas><h2></h2></div>
        ${metro ? rails : ''}<div class="lines" role="radiogroup" aria-label="Free roam or a line">
          <div class="what">${row('free', ACCENT, roam, 'Free roam', FREE_NOTE.tram)}</div>
          <div class="what trams"><h3>Tram</h3>${rows.join('')}</div>
          ${metro ? `<div class="what metro"><h3>Metro</h3>${soon.join('')}</div>` : ''}</div>
      </div>
      <div class="origin"><p class="from"><label for="from-where"></label><select id="from-where"></select></p>
          <div class="seg where" role="radiogroup"></div><p class="tip-map">Or click a stop on the map.</p></div>
      <div class="map"></div>
      <div class="start"><button id="go" class="go"></button></div>
    </form>
    <dialog class="sheet prefs" aria-label="Settings"><form method="dialog"><h2>Settings</h2><button>Done</button></form>
      <div class="settings">${setting('Time', 'time', TIMES)}${setting('Weather', 'weather', WEATHER)}${setting('Graphics', 'graphics', GRAPHICS)}${setting('Distance', 'reach', REACHES)}
          <div class="setting view"><span>View</span><div class="slider"><input type="range" name="fov" min="${VIEW.min}" max="${VIEW.max}" step="1" aria-label="Field of view"><output></output></div></div></div>
    </dialog>
    <dialog class="sheet key-list" aria-label="Controls"><form method="dialog"><h2>Controls</h2><button>Close</button></form><dl></dl></dialog>`;
  }

  /** Brings the form, the button and the map in line with the choice. */
  private refresh(moved: boolean): void {
    const c = this.choice, metro = metroOf(this.net, c), line = metro ? metroLineOf(this.net, c) : tramLine(this.net, c.what), car = c.what === 'car', view: View = anyOf(this.net, c) ? 'both' : metro ? 'metro' : 'tram';
    /** The platform picked: on the metro the station's, or Majorstuen's; and the line's start and way. */
    const at = metro ? (line ? c.station : this.at()) : c.site, site = siteOf(this.net, at), way = metro ? c.tdir : c.dir;
    /** Two lines each, the same for every kind of drive, so that nothing below moves when another is picked. */
    const option = (name: string, value: string | number, above: string, title: string, below: string) =>
      `<label><input type="radio" name="${name}" value="${value}"><span>${above && `<small>${esc(above)} </small>`}${esc(title)}${below && `<small>${esc(below)}</small>`}</span></label>`;
    const leads = ({ site, towards, lines }: Platform) => (towards.length ? option('site', site.id, 'Towards', listed(towards), '') : option('site', site.id, 'End of line', listed(lines), ''));
    const platforms = !line && !car ? (metro ? this.stations : this.stops).find((p) => p.name === site?.name)?.platforms : undefined, where = this.form.querySelector<HTMLElement>('.where')!;
    const offer = line
      ? line.dirs.map((d, i) => { const at = along(this.net, d), from = boardsFrom(this.net, d, startIndex(this.net, d, metro ? c.station : c.site), !metro && this.right); return option('dir', i, '', `To ${d.to}`, `${((at.at(-1)! - at[from]) / 1000).toFixed(1)} km, ${at.length - from} stops`); }).join('')
      : platforms ? platforms.map(leads).join('')
      : car ? this.bases.map((b) => option('base', b.id, '', b.name.replace(/ trikkebase$/, ''), '')).join('')
      : ''; // roaming from a depot: they are in the list above and on the map
    if (offer !== this.offered) { // rebuilding on every change would drop keyboard focus
      this.offered = offer;
      where.dataset.for = line ? 'line' : platforms ? 'stop' : c.what;
      where.setAttribute('aria-label', line || platforms ? 'Direction' : 'Bases');
      where.innerHTML = offer; where.hidden = !offer;
    }
    const keys = this.list.querySelector('dl')!, list = car ? Menu.carControls : Menu.controls;
    keys.innerHTML = list.map(([k, d]) => `<dt>${esc(k)}</dt><dd>${esc(d)}</dd>`).join('');
    const base = car ? baseAt(this.net, this.bases, c)?.id ?? '' : c.base;
    for (const [name, value] of Object.entries({ what: line?.id ?? 'free', rail: view, dir: way, base, site: at, weather: c.weather, time: c.time, graphics: c.graphics, reach: c.reach, vehicle: vehicleOf(this.vehicle).id, skin: this.vehicle, cars: c.cars })) {
      for (const input of this.root.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)) input.checked = input.value === String(value);
    }
    this.places(base); this.viewed();
    const { id, skins, note } = vehicleOf(this.vehicle), only = skins.length < 2;
    this.worn.set(id, this.vehicle);
    const about = this.garage.querySelector('.about h2')!; // the note only there: the panel beside the map has no room for it
    about.textContent = nameOf(this.vehicle);
    // The MX3000 comes as one unit or two: the choice stands in the place of its one paint. Beside the map, the cars it will have.
    const mx = id === 'mx3000', mode = this.mode(), cars = mx && mode.kind !== 'car' ? carsFor(this.net, mode, c.cars).cars : 3;
    this.form.querySelector('.chosen h2')!.textContent = mx ? `${nameOf(this.vehicle)}, ${cars} cars` : nameOf(this.vehicle);
    this.garage.querySelector<HTMLElement>('.cars')!.hidden = !mx;
    if (note) about.append(Object.assign(document.createElement('small'), { textContent: note }));
    const row = this.garage.querySelector<HTMLElement>('.skins')!;
    row.classList.toggle('only', only); // keeps its place, or the rest would jump
    row.hidden = mx && only; // or the choice of cars takes it
    for (const el of row.querySelectorAll<HTMLElement>('.card')) el.hidden = el.dataset.for !== id;
    this.form.dataset.for = car ? 'car' : line ? 'line' : 'free';
    this.form.dataset.rail = view;
    const free = this.form.querySelector<HTMLElement>('.row:has([value="free"])')!;
    free.style.setProperty('--line', metro ? METRO : ACCENT); free.querySelector('small')!.textContent = FREE_NOTE[view];
    this.form.style.setProperty('--line', line ? color(line.id) : metro ? METRO : car ? VAN : ACCENT);
    this.label();
    if (moved && innerWidth >= 820) { if (line) this.choices.querySelector('.row:has(:checked)')?.scrollIntoView({ block: 'nearest' }); else this.choices.scrollTop = 0; } // it may have been picked on the map
    this.map.show(this.mode(), moved && !reduced(), view);
    if (moved) this.onChoice(this.mode());
  }

  /** Every place the drive can start at in one list, for those who would rather not look for it on the map. */
  private places(base: string): void {
    const c = this.choice, metro = metroOf(this.net, c), line = metro ? metroLineOf(this.net, c) : tramLine(this.net, c.what), car = c.what === 'car', select = this.form.querySelector('select')!;
    const name = siteOf(this.net, metro ? this.at() : c.site)?.name;
    const stops = startsOf(this.net, c), homes: [string, string][] = line || metro ? [] : car ? this.bases.filter((b) => !stops.includes(b.name)).map((b) => [`base:${b.id}`, b.name]) : this.net.depots.map((d) => [`depot:${d.id}`, d.name]);
    const option = ([value, text]: [string, string]) => `<option value="${esc(value)}">${esc(text)}</option>`, named = stops.map((s): [string, string] => [`stop:${s}`, s]);
    const both = !line && anyOf(this.net, c), hall = car ? !!siteOf(this.net, c.site) && onMetro(this.net, siteOf(this.net, c.site)!) : metro, of = (metro: boolean, kind: string) => startsOf(this.net, { ...c, metro, what: 'free', tbane: 'free' }).filter((s) => !car || metro || !homes.some(([, h]) => h === s)).map((s) => option([`${kind}:${s}`, s])).join('');
    const html = both ? `<optgroup label="${car ? 'Bases' : 'Depots'}">${homes.map(option).join('') || this.net.depots.map((d) => option([`depot:${d.id}`, d.name])).join('')}</optgroup><optgroup label="Tram stops">${of(false, 'stop')}</optgroup><optgroup label="Metro stations">${of(true, 'hall')}</optgroup>` : homes.length ? `<optgroup label="${car ? 'Bases' : 'Depots'}">${homes.map(option).join('')}</optgroup><optgroup label="Stops">${named.map(option).join('')}</optgroup>` : named.map(option).join('');
    if (html !== this.listed) select.innerHTML = this.listed = html;
    select.value = line ? `stop:${this.place()}` : car ? (homes.some(([v]) => v === `base:${base}`) ? `base:${base}` : `${hall ? 'hall' : 'stop'}:${name ?? this.place()}`) : name ? `${both && metro ? 'hall' : 'stop'}:${name}` : `depot:${c.depot}`;
    this.form.querySelector('.from label')!.textContent = car ? 'Drop in at' : 'Start at';
  }

  /** The platform a roam starts from, if any. */
  private at(): number | undefined { const mode = this.mode(); return mode.kind === 'line' ? undefined : mode.site; }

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
