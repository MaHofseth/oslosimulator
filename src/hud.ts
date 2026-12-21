import { suburban } from './sim/rules';
import type { NetworkData } from './map';
import { Minimap } from './minimap';
import { kr, type Sale } from './shop/sale';
import { STOP_WINDOW, type Notice, type Service } from './sim/service';

const $ = <T extends HTMLElement = HTMLElement>(q: string) => document.querySelector<T>(q)!;
const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function text(el: HTMLElement, value: string): void { if (el.textContent !== value) el.textContent = value; }
/** The stretch that the row of dots covers: this trip, wherever on the line it starts. */
const span = ({ route }: Service) => { const first = route[0]?.s ?? 0; return { first, length: (route.at(-1)?.s ?? first + 1) - first || 1 }; };
const ARROW = { left: '↰', straight: '↑', right: '↱' } as const;

export class Hud {
  private el = {
    root: $('#hud'), line: $('#line'), next: $('#next'), name: $('#next-name'), info: $('#next-info'), speed: $('#speed'), kmh: $('#speed b'), limit: $('#limit'), ahead: $('#ahead'),
    notches: $('#notches'), clock: $('#clock'), delay: $('#delay'), score: $('#score'), pax: $('#pax'), notices: $('#notices'),
  };
  private points = document.createElement('section');
  private pointsShown = '';
  readonly map: Minimap;
  private company = document.createElement('section');
  private tip = document.createElement('p');
  private basket = document.createElement('section');
  private basketShown = '';
  private offer = document.createElement('p');
  private dot = $('#dot');
  private choice = document.createElement('p');
  /** Set by main: the player clicked an option. */
  onPoints: (option: number) => void = () => {};

  constructor(net: NetworkData) {
    for (let n = 5; n >= -5; n--) { const i = document.createElement('i'); if (n === 0) i.className = 'zero'; this.el.notches.append(i); }
    this.map = new Minimap(net);
    this.points.id = 'points';
    this.points.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (b) { this.onPoints(Number(b.dataset.option)); b.blur(); }
    });
    this.company.id = 'company';
    this.company.innerHTML = '<p><b></b><span></span></p><p><b></b><span></span></p>';
    this.tip.id = 'tip'; this.tip.hidden = true;
    this.basket.id = 'basket'; this.basket.hidden = true; this.offer.id = 'offer'; this.offer.hidden = true; this.choice.id = 'picked'; this.choice.hidden = true;
    this.choice.addEventListener('animationend', () => { this.choice.hidden = true; });
    this.el.root.append(this.map.canvas, this.points, this.company, this.basket, this.offer, this.choice, this.tip);
  }

  begin(service: Service): void {
    this.el.notices.replaceChildren();
    const { first, length } = span(service);
    this.el.line.hidden = service.mode.kind === 'free';
    this.el.line.replaceChildren(...service.route.map((r) => {
      const li = document.createElement('li');
      li.style.left = `${((r.s - first) / length) * 100}%`;
      li.title = r.site.name;
      return li;
    }));
    this.el.root.classList.remove('car'); this.walk(false);
    this.show(true);
  }

  /** The same for a shift in the van. */
  beginCar(): void {
    this.el.notices.replaceChildren();
    this.el.root.classList.remove('cab'); this.el.root.classList.add('car'); this.walk(false);
    this.points.hidden = true;
    this.show(true);
  }

  /** Which way to look and point is on. The dot stands in the middle while the mouse is locked. */
  look(first: boolean, locked: boolean): void {
    for (const b of document.querySelectorAll<HTMLElement>('.look-mode')) {
      b.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${first ? '<circle cx="8" cy="8" r="5"/><path d="M8 0v4M8 12v4M0 8h4M12 8h4"/>' : '<path d="M4 1.5v11l3-2.6 1.9 4.4 1.9-.8L8.9 9.2h4z"/>'}</svg>${first ? 'First person' : 'Mouse mode'} <kbd>N</kbd>`;
      b.title = first ? 'The mouse turns the view. Change to a free cursor' : 'The cursor is free, drag to look. Change to first person';
    }
    this.dot.hidden = !locked;
  }
  /** The dot grows while a click would do something. From outside there is nothing to click, so it is `shown` only by those who look with their own eyes. */
  ready(on: boolean, shown = true): void { this.dot.classList.toggle('on', on); this.dot.classList.toggle('off', !shown); }

  /** Says what the thing under the pointer is for. */
  label(text?: string, x = 0, y = 0): void {
    this.tip.hidden = !text;
    if (!text) return;
    if (this.tip.textContent !== text) this.tip.textContent = text;
    this.tip.style.translate = `${Math.min(x + 14, innerWidth - 220)}px ${Math.max(8, y - 38)}px`;
  }

  updateCar(car: { kmh: number; near: { name: string; away: number }; tram: { line: string; to: string; away: number; note: string } }, paused: boolean): void {
    const e = this.el, round = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`), [line, away] = this.company.children;
    text(e.kmh, String(Math.round(car.kmh)));
    e.speed.classList.remove('over');
    text(e.name, car.near.name);
    text(e.info, paused ? 'Paused' : car.near.away < 45 ? 'At the stop' : `${round(car.near.away)} to the stop`);
    e.next.classList.remove('here');
    text(line.children[0] as HTMLElement, car.tram.line ? `Line ${car.tram.line}` : 'Your tram'); text(line.children[1] as HTMLElement, car.tram.to && `to ${car.tram.to}`);
    text(away.children[0] as HTMLElement, car.tram.away ? round(car.tram.away) : 'On board'); text(away.children[1] as HTMLElement, car.tram.note);
  }

  /** Switches between the panels for the vehicle and those for going on foot, which are the van's with a few changes. */
  walk(on: boolean, tram = false): void { const { classList } = this.el.root; classList.toggle('foot', on); if (tram) { classList.toggle('car', on); classList.remove('cab'); } this.basket.hidden = this.offer.hidden = true; this.basketShown = ''; }
  /** On a bicycle or a scooter, or off it again: its speed, and buttons of its own. */
  ride(what?: string): void { this.el.root.classList.toggle('ride', !!what); if (what) { this.el.root.classList.add('foot'); text($('#ride-go'), what === 'bike' ? 'Pedal' : 'Go'); } }
  /** Something in the hand, with a button that says what using it does, and crosshairs if it is for aiming. */
  holds(what?: { id: string; use: string; aims: boolean }): void { const { classList } = this.el.root; classList.toggle('holds', !!what); classList.toggle('waves', what?.id === 'wave'); classList.toggle('gun', !!what?.aims); if (what) for (const s of document.querySelectorAll<HTMLElement>('.use span')) text(s, what.use); }
  /** The picture is what the player sees with their own eyes, so there is something to aim with. */
  eyes(on: boolean): void { this.el.root.classList.toggle('eyes', on); }
  /** Shows the name of what was picked for a moment. */
  picked(name: string): void { const { choice } = this; choice.textContent = name; const small = document.createElement('small'); small.textContent = 'Scroll, or hold the button, to change'; choice.append(small); choice.hidden = false; choice.style.animation = 'none'; void choice.offsetWidth; choice.style.animation = ''; }
  /** On foot: where one is, what E does right now, and the records in the hand. */
  updateWalk(place: string, offer: string | undefined, sale: Sale): void {
    if (place) { text(this.el.name, 'Big Dipper'); text(this.el.info, place); }
    this.offer.hidden = !offer;
    if (offer && this.offer.dataset.text !== offer) { this.offer.dataset.text = offer; const k = document.createElement('kbd'); k.textContent = 'E'; this.offer.replaceChildren(k, offer); }
    const key = `${sale.hand.map((r) => r.id)}|${sale.bought.length}|${sale.rung}`;
    if (key === this.basketShown) return;
    this.basketShown = key;
    this.basket.hidden = !sale.hand.length && !sale.bought.length;
    const row = (a: string, b: string, cls = '') => { const p = document.createElement('p'), s = document.createElement('span'), n = document.createElement('b'); p.className = cls; s.textContent = a; n.textContent = b; p.append(s, n); return p; };
    this.basket.replaceChildren(...sale.hand.map((r) => row(`${r.artist} – ${r.title}`, kr(r.price))), ...(sale.hand.length ? [row(sale.rung ? 'At the till' : 'To pay at the till', kr(sale.total), 'total')] : []), ...(sale.bought.length ? [row(`In your bag: ${sale.bought.length}`, `${kr(sale.spent)} paid`, 'bag')] : []));
  }

  show(on: boolean): void { this.el.root.hidden = !on; this.el.root.classList.remove('loose'); }

  notice({ text: t, tone }: Notice): void {
    const p = document.createElement('p');
    p.className = tone; p.textContent = t;
    p.addEventListener('animationend', () => p.remove());
    this.el.notices.append(p);
    while (this.el.notices.children.length > 3) this.el.notices.firstChild!.remove();
  }

  update(service: Service, autopilot: boolean, paused: boolean): void {
    const { tram, path, current: stop } = service, e = this.el, free = service.mode.kind === 'free', loose = !!service.loose;
    e.root.classList.toggle('loose', loose);
    text(e.kmh, String(Math.round(tram.kmh)));
    e.speed.classList.toggle('over', !loose && tram.kmh > service.limit + 4);
    text(e.limit, String(service.limit));
    const spot = path.pose(tram.s), metro = !!path.network.data.edges[path.locate(tram.s).edge]?.third;
    e.limit.classList.toggle('road', !metro && !suburban(spot.x, spot.z)); e.limit.classList.toggle('metro', metro);

    const coming = path.nextLimit(tram.s), sig = service.nextSignal, notes: string[] = [];
    if (coming && coming.s - tram.s < 200 && coming.v !== path.limit(tram.s)) notes.push(`${coming.v} in ${Math.round(coming.s - tram.s)} m`);
    if (sig && sig.s - tram.s < 200) notes.push(`Signal ${{ stop: 'at stop', ready: 'about to clear', go: 'clear', ending: 'about to stop' }[sig.aspect]} in ${Math.max(0, Math.round(sig.s - tram.s))} m`);
    if (path.deadEnd && path.end - tram.s < 150) notes.unshift(`Track ends in ${Math.max(0, Math.round(path.end - tram.s))} m`);
    if (loose) notes.length = 0;
    if (tram.superbrake && tram.v > 0) notes.unshift('Super brake');
    else if (tram.slipping) notes.unshift('Wheels slipping: ease off');
    else if (tram.sanding) notes.unshift('Sanding');
    text(e.ahead, notes.slice(0, 2).join(' · '));

    [...e.notches.children].forEach((c, i) => {
      const n = 5 - i;
      if (n === 0) return;
      const on = tram.emergency ? n < 0 : n > 0 ? tram.notch >= n : tram.notch <= n;
      c.className = !on ? '' : tram.emergency ? 'emergency' : n > 0 ? 'power' : 'brake';
    });

    const d = service.toStop, here = service.atStop && Math.abs(d) <= STOP_WINDOW;
    text(e.name, loose ? 'Off the tracks' : stop?.site.name ?? (free ? 'Free roam' : 'End of the line'));
    const info = paused ? 'Paused' : !tram.doorsOpen && tram.doors > 0 ? 'Doors closing' : tram.doorsOpen ? (loose ? 'Doors open' : service.boarding > 0 ? `Boarding, ${Math.ceil(service.boarding)} s` : 'Ready: close the doors')
      : loose ? 'Steer with A and D. J puts you back' : !stop ? 'No stop ahead on this track' : here ? 'Open the doors' : d < 0 ? `${Math.abs(d).toFixed(0)} m past the marker`
      : d < 100 ? `${d.toFixed(1)} m to the marker` : `${Math.round(d / 10) * 10} m`;
    text(e.info, [info, service.stopRequested && 'Stop requested', autopilot && 'Autopilot'].filter(Boolean).join(' · '));
    e.next.classList.toggle('here', here || (tram.doorsOpen && service.boarding === 0));

    text(e.clock, mmss(service.time));
    const late = Math.round(service.delay);
    text(e.delay, free ? 'free roam' : late > 20 ? `${mmss(late)} late` : late < -60 ? `${mmss(-late)} early` : 'on time');
    e.delay.className = late > 20 ? 'late' : 'ontime';
    text(e.score, String(service.score));
    text(e.pax, String(tram.passengers));
    e.line.hidden = free;
    if (!free) {
      const { first, length } = span(service);
      e.line.style.setProperty('--done', `${Math.max(0, Math.min(100, ((tram.s - first) / length) * 100)).toFixed(1)}%`);
      service.results.forEach((r, i) => { if (e.line.children[i]) e.line.children[i].className = r.skipped ? 'skipped' : r.error === null ? 'missed' : 'done'; });
    }
    this.drawPoints(service, free);
    this.map.drawTram(service);
  }

  /** The next points, with one button per way they can lie. On a line they matter less, so they show up later. */
  private drawPoints(service: Service, free: boolean): void {
    const ahead = service.points, p = ahead && (free || ahead.s - service.tram.s < 200) ? ahead : undefined;
    this.points.hidden = !p;
    if (!p) { this.pointsShown = ''; return; }
    const key = `${p.s}|${p.chosen}|${p.locked}|${p.options.length}`;
    if (key !== this.pointsShown) {
      this.pointsShown = key;
      // The same lamps as on the signal by the track: a slant for the way they lie, five for locked.
      const head = document.createElement('p'), lamps = document.createElement('i'), lit = p.locked ? [0, 2, 4, 6, 8] : p.chosen ? [2, 4, 6] : [0, 4, 8];
      for (let i = 0; i < 9; i++) { const l = document.createElement('i'); if (lit.includes(i)) l.className = 'lit'; lamps.append(l); }
      head.append(lamps, document.createElement('span'));
      const options = p.options.map((o, i) => {
        const b = document.createElement('button');
        b.dataset.option = String(i);
        b.disabled = p.locked;
        b.setAttribute('aria-pressed', String(i === p.chosen));
        const arrow = document.createElement('b'), to = document.createElement('span'), lines = document.createElement('small');
        arrow.textContent = ARROW[o.turn]; to.textContent = o.towards; lines.textContent = i === p.plan ? 'Your line' : o.lines.length ? `Line ${o.lines.join(', ')}` : 'No service';
        b.append(arrow, to, lines);
        return b;
      });
      const row = document.createElement('div');
      row.append(...options);
      this.points.replaceChildren(head, row);
    }
    const m = Math.max(0, Math.round((p.s - service.tram.s) / 5) * 5);
    text(this.points.firstElementChild!.lastElementChild as HTMLElement, p.locked ? `Points locked, ${m} m` : `Points in ${m} m: ← → to set`);
  }

  report(service: Service, usedAutopilot: boolean): void {
    const best = service.route.slice(1).filter((_, i) => !service.results[i + 1]?.skipped).length * 100;
    $('#summary').textContent = `${service.score} of ${best} points in ${mmss(service.time)}. ${Math.round(service.speeding)} s over the limit, ${service.redsPassed} signals passed at stop, ${service.rough} rough moments.${usedAutopilot ? ' The autopilot drove some of this.' : ''}${service.travelled ? ' Fast travel was used.' : ''}`;
    $('#report tbody').replaceChildren(...service.results.slice(1).map((r) => {
      const tr = document.createElement('tr'), late = Math.round(r.late);
      const cells = [r.name, r.skipped ? 'skipped' : r.error === null ? 'missed' : `${Math.abs(r.error).toFixed(1)} m`, r.error === null ? '' : late > 0 ? `${late} s late` : `${-late} s early`, r.skipped ? '' : String(r.points)];
      tr.append(...cells.map((c) => { const td = document.createElement('td'); td.textContent = c; return td; }));
      return tr;
    }));
    $<HTMLDialogElement>('#report').showModal();
  }
}
