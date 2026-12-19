/** The wheel from which one picks what to have in the hand: with the mouse, a finger, the keys 1 to 6, or the arrow keys and Enter. */
import { THINGS, type ThingId } from './kit';

export const PARTS = THINGS.length;
/** Which place lies in a direction from the middle, the first at the top and on clockwise, or `middle` when closer to it than `hole`. */
export function placeAt(dx: number, dy: number, hole: number): number | 'middle' {
  if (Math.hypot(dx, dy) < hole) return 'middle';
  return (Math.round((Math.atan2(dx, -dy) / (Math.PI * 2)) * PARTS) + PARTS) % PARTS;
}
/**
 * What a key does while the wheel is open: takes the thing at a place, or goes round it. Nothing at all means that it does what it always does, and
 * with `leave` that the wheel closes for it. While driving, the arrow keys and Space are for the vehicle.
 */
export function pressed(code: string, driving: boolean, shift = false): number | 'middle' | 'choose' | 'close' | 'on' | 'back' | 'none' | 'leave' | undefined {
  if (driving && /^(Space|Arrow\w+)$/.test(code)) return undefined;
  const digit = /^(?:Digit|Numpad)([0-9])$/.exec(code);
  if (digit) { const n = Number(digit[1]); return n > PARTS ? 'none' : n ? n - 1 : 'middle'; }
  if (/^(KeyQ|Escape)$/.test(code)) return 'close';
  if (/^(Enter|NumpadEnter|Space)$/.test(code)) return 'choose';
  if (/^(Backspace|Delete)$/.test(code)) return 'middle';
  if (/^Arrow(Right|Down)$/.test(code) || (code === 'Tab' && !shift)) return 'on';
  if (/^Arrow(Left|Up)$/.test(code) || code === 'Tab') return 'back';
  return /^Key[EVGPCFRJ]$/.test(code) ? 'leave' : undefined;
}
/** How long Q is held before letting go of it picks what is pointed at; a shorter press leaves the wheel open. */
export const HOLD = 280;

const ICONS: Record<ThingId | 'away', string> = {
  wave: '<path d="M11.500 18.500 9.200 10.800a1.600 1.600 0 0 1 3.050-.9l1.750 5.700-.9-8.700a1.600 1.600 0 0 1 3.200-.3l.9 8.500 1.200-7.800a1.600 1.600 0 0 1 3.150.5l-1 8.200 2.100-4.700a1.500 1.500 0 0 1 2.750 1.200L22.600 21c-1 3.500-3 6-6.600 6-3.200 0-5-1.400-6.600-4l-3.700-5.300a1.600 1.600 0 0 1 2.500-1.950z"/><path d="M5.200 11.500a9 9 0 0 1 1.600-5M2.600 10a12 12 0 0 1 1.700-5M27.600 8.500a9 9 0 0 1 .9 5"/>',
  finger: '<path d="M14.2 17.5V5a1.8 1.8 0 0 1 3.6 0v12.5"/><path d="M10.6 24v-5.6a1.8 1.8 0 0 1 3.6-.4M17.8 18a1.8 1.8 0 0 1 3.6.2v1M21.4 19.4a1.7 1.7 0 0 1 3.3.4V23c0 3-2 5.2-4.7 5.200h-4.500c-2 0-3.3-1-4.2-2.700l-2.5-4.300a1.6 1.6 0 0 1 2.6-1.800l1.2 1.6"/>',
  gun: '<path d="M4 9h23v5.500H16.500l-1.2 2H12L10 25H5l2-10.500H4z"/><path d="M16.5 14.500v2.300a1.5 1.5 0 0 1-1.5 1.500h-2.500M24 9V7.3"/>',
  water: '<path d="M4 13h18v5H14l-1 1.500h-1.600L10 26H5.500L7 18H4z"/><rect x="7" y="6.5" width="11" height="5" rx="2.5"/><path d="M22 14.500h2.500v2H22M27 12.500l1.5-1M27.5 15.500h2M27 18.500l1.5 1"/>',
  cigarette: '<path d="M4 20h19v4H4zM10 20v4M26 20v4"/><path d="M25.8 16.500c0-2.3-3.3-2.2-3.3-4.7 0-2 2.2-2.2 2.2-4.6"/>',
  beer: '<path d="M8.5 8.5 10 27h10.500L22 8.500z"/><path d="M8.8 12.500h12.900M8 8.500a2.7 2.7 0 0 1 3-3.6 3.7 3.7 0 0 1 6.5-.2A2.8 2.8 0 0 1 22.3 8.5"/><path d="M13 16.500v6.500M17.5 16.500v6.5"/>',
  away: '<path d="M9 9l14 14M23 9 9 23"/>',
};
const icon = (id: ThingId | 'away') => `<svg viewBox="0 0 32 32" aria-hidden="true">${ICONS[id]}</svg>`;
const R = 100, HOLE = 37, GAP = 1.6; // of the drawing
function slice(i: number): string {
  const half = Math.PI / PARTS, mid = (i / PARTS) * Math.PI * 2, at = (r: number, side: number) => { const a = mid + side * (half - GAP / r); return `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`; };
  return `M${at(HOLE + GAP, -1)}L${at(R, -1)}A${R} ${R} 0 0 1 ${at(R, 1)}L${at(HOLE + GAP, 1)}A${HOLE + GAP} ${HOLE + GAP} 0 0 0 ${at(HOLE + GAP, -1)}Z`;
}

export class Wheel {
  readonly el = document.createElement('section');
  open = false;
  private readonly face: HTMLElement;
  private readonly title: HTMLElement;
  private readonly slices: SVGPathElement[];
  private readonly places: HTMLButtonElement[];
  private readonly middle: HTMLButtonElement;
  private held?: ThingId;
  private at?: number | 'middle';
  private since = 0;
  /** Q has been down since it opened. */
  private holding = false;
  private start?: { x: number; y: number };
  private sx = 0; private sy = 0;
  /** A vehicle goes on being driven meanwhile. */
  private driving = false;

  /** `pick` gets what was chosen, or nothing for empty hands; `why` says why something cannot be had here. */
  constructor(private readonly pick: (id?: ThingId) => void, private readonly why: (id: ThingId) => string | undefined) {
    this.el.id = 'wheel'; this.el.hidden = true;
    this.el.tabIndex = -1; this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-modal', 'true'); this.el.setAttribute('aria-label', 'Inventory');
    this.el.innerHTML = `<div class="face"><svg viewBox="-102 -102 204 204" aria-hidden="true">${THINGS.map((_, i) => `<path d="${slice(i)}"/>`).join('')}</svg>${THINGS.map((t, i) => {
      const a = (i / PARTS) * Math.PI * 2, far = 34.5;
      return `<button type="button" style="left:${(50 + Math.sin(a) * far).toFixed(2)}%;top:${(50 - Math.cos(a) * far).toFixed(2)}%">${icon(t.id)}<span>${t.name}</span><kbd>${i + 1}</kbd></button>`;
    }).join('')}<button type="button" class="middle">${icon('away')}<span>Empty hands</span></button></div><p></p>`;
    this.face = this.el.querySelector('.face')!; this.title = this.el.querySelector('p')!;
    this.slices = [...this.el.querySelectorAll<SVGPathElement>('.face > svg path')];
    const all = [...this.el.querySelectorAll('button')];
    this.middle = all.pop()!; this.places = all;
    this.el.addEventListener('pointermove', (e) => { this.start ??= { x: e.clientX, y: e.clientY }; if (this.at !== undefined || Math.hypot(e.clientX - this.start.x, e.clientY - this.start.y) > 5) this.point(this.under(e)); });
    this.el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!e.detail) { const i = this.places.indexOf((e.target as Element).closest('button')!); this.point(i < 0 ? 'middle' : i); return this.choose(); } // a screen reader presses the button itself
      const r = this.face.getBoundingClientRect();
      if (Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2) > r.width * 0.62) return this.close();
      this.point(this.under(e)); this.choose();
    });
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
    // Before anybody else hears of them: these keys mean something else while it is open.
    addEventListener('keydown', (e) => { if (this.open && !e.metaKey && !e.ctrlKey && !e.altKey && this.key(e)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    addEventListener('keyup', (e) => {
      if (!this.open || e.code !== 'KeyQ' || !this.holding) return;
      this.holding = false;
      if (performance.now() - this.since < HOLD) return;
      if (this.at === undefined) this.close(); else this.choose();
    }, true);
  }

  /** `byKey`: Q is down, and may be held and let go of. `driving`: the arrow keys and Space are for the vehicle. */
  show(held: ThingId | undefined, byKey = false, driving = false): void {
    this.driving = driving;
    this.open = true; this.held = held; this.at = undefined; this.start = undefined; this.sx = this.sy = 0;
    this.since = performance.now(); this.holding = byKey;
    this.el.hidden = false;
    this.places.forEach((b, i) => {
      const { id, name } = THINGS[i], no = this.why(id);
      b.setAttribute('aria-pressed', String(id === held)); b.setAttribute('aria-label', no ? `${name}. ${no}` : name);
      b.classList.toggle('no', !!no); this.slices[i].classList.toggle('held', id === held);
    });
    this.middle.classList.toggle('no', !held);
    this.mark();
    (driving ? this.el : this.middle).focus({ preventScroll: true }); // Space presses a button that has the focus
  }
  close(): void {
    if (!this.open) return;
    this.open = this.holding = false; this.el.hidden = true;
    if (this.el.contains(document.activeElement)) (document.activeElement as HTMLElement).blur(); // or Space would press it again
  }
  /** Picks what is pointed at, if anything is, and closes. */
  choose(): void {
    const { at } = this;
    this.close();
    if (at !== undefined) this.pick(at === 'middle' ? undefined : THINGS[at].id);
  }
  /** The mouse has moved by so many pixels while it has no cursor. */
  steer(dx: number, dy: number): void {
    this.sx += dx; this.sy += dy;
    const l = Math.hypot(this.sx, this.sy), most = 90;
    if (l > most) { this.sx *= most / l; this.sy *= most / l; }
    if (this.at !== undefined || l > 12) this.point(placeAt(this.sx, this.sy, 26));
  }

  private under(e: MouseEvent): number | 'middle' { const r = this.face.getBoundingClientRect(); return placeAt(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2, (r.width / 2) * (HOLE / 102)); }
  private point(at: number | 'middle'): void { if (at === this.at) return; this.at = at; this.mark(); }
  private mark(): void {
    const { at } = this, t = typeof at === 'number' ? THINGS[at] : undefined;
    this.slices.forEach((s, i) => s.classList.toggle('at', i === at)); this.places.forEach((b, i) => b.classList.toggle('at', i === at)); this.middle.classList.toggle('at', at === 'middle');
    this.title.textContent = t ? this.why(t.id) ?? (t.id === this.held && t.id !== 'beer' ? 'Put it away' : t.name) : at === 'middle' ? (this.held ? 'Put everything away' : 'Nothing in your hands') : 'What do you want in your hand?';
  }

  /** Says whether the key was for the wheel. */
  private key(e: KeyboardEvent): boolean {
    const does = pressed(e.code, this.driving, e.shiftKey);
    if (does === 'leave') this.close();
    if (does === undefined || does === 'leave') return false;
    if (does === 'on' || does === 'back') {
      const by = does === 'on' ? 1 : -1, i = THINGS.findIndex((t) => t.id === this.held), from = typeof this.at === 'number' ? this.at : i >= 0 && this.at === undefined ? i - by : by > 0 ? -1 : 0;
      this.point((from + by + PARTS) % PARTS);
      if (!this.driving) this.places[this.at as number].focus({ preventScroll: true });
    } else if (does === 'close') { if (!e.repeat) this.close(); } else if (does === 'choose') { if (!e.repeat) this.choose(); } else if (does !== 'none') { this.point(does); this.choose(); }
    return true;
  }
}
