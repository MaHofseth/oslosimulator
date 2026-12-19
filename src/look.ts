/**
 * Two ways to look and point. First person: the browser hides the cursor (pointer lock), the mouse turns the view, and the
 * middle of the picture is what a click uses. Mouse: the cursor is free, and the view turns by dragging. No graphics here.
 */

/** What is needed of the page, so that this can be tested without one. */
interface Page { pointerLockElement: unknown; exitPointerLock?(): void; addEventListener(type: string, does: () => void): void }
interface Picture { requestPointerLock?(): unknown }
export interface LookHost {
  /** Is somebody playing, with nothing open that needs a cursor? */
  wants(): boolean;
  /** The player took the cursor back, with Esc or by going to another window. */
  lost(): void;
  /** Another way to look than before, or the lock has come or gone. */
  changed(): void;
  tell(text: string): void;
}

const STORE = 'oslo-tram-sim.look';
/** Browsers refuse to lock again so soon after Esc. And some never say no, they just do nothing. */
const COOL = 1400, PATIENCE = 1500; // ms
const SPIKE = 250; // px in one go: now and then a locked mouse jumps by half a screen, which no hand does

export class Look {
  /** What was chosen. `first` is what holds: a browser without pointer lock has only the mouse. */
  private chosen: boolean;
  private refused = false;
  private seen = false;
  locked = false;
  private wanted = false;
  private giving = false;
  private lostAt = -Infinity;
  /** The next thing to happen if nothing else does: giving up on an answer, or asking again. `asked` while an answer is due. */
  private timer?: ReturnType<typeof setTimeout>;
  private asked = false;
  private tries = 0;
  /** Whether the player did something just now that lets a page lock the mouse. */
  private active = () => globalThis.navigator?.userActivation?.isActive ?? true;

  constructor(private readonly picture: Picture, private readonly page: Page, private readonly host: LookHost, mouse: boolean, private readonly now = () => performance.now()) {
    let saved: { first?: unknown; seen?: unknown } = {};
    try { saved = Object(JSON.parse(localStorage.getItem(STORE) ?? '{}')) as typeof saved; } catch { /* missing or damaged */ }
    this.chosen = typeof saved.first === 'boolean' ? saved.first : mouse;
    this.seen = saved.seen === true;
    this.refused = !picture.requestPointerLock;
    page.addEventListener('pointerlockchange', () => this.turned());
    page.addEventListener('pointerlockerror', () => this.failed());
  }

  get first(): boolean { return this.chosen && !this.refused; }
  /** For texts that tell how to look around. */
  get how(): string { return this.first ? 'mouse' : 'drag'; }
  /** Esc that only gave the cursor back must not count as Esc in the game too, where a browser passes it on. */
  get justLost(): boolean { return this.now() - this.lostAt < 300; }

  toggle(): void {
    this.chosen = !this.first;
    this.refused = false; this.tries = 0;
    if (this.chosen && !this.picture.requestPointerLock) this.refuse(); else this.save();
    if (this.first) { if (this.host.wants()) this.take(); } else this.give();
    this.host.changed();
  }

  /** Every frame: the mouse goes to the picture when the game goes on, and back to the player for menus, maps and pauses. */
  update(): void {
    const wants = this.host.wants(), rose = wants && !this.wanted;
    this.wanted = wants;
    if (this.locked && !(wants && this.first)) this.give();
    else if (rose) { this.tries = 0; this.take(); }
  }

  /** A click into the picture while it does not have the mouse. True if the click was for that. */
  click(): boolean {
    if (!this.first || this.locked || !this.host.wants()) return false;
    this.take();
    return true;
  }

  private take(): void {
    if (!this.first || this.locked || this.timer !== undefined) return;
    const wait = this.lostAt + COOL - this.now();
    if (wait > 0) { this.later(wait); return; }
    this.asked = true;
    this.timer = setTimeout(() => this.failed(), PATIENCE);
    // Old browsers give no promise. Where there is one, the event tells the same.
    try { void Promise.resolve(this.picture.requestPointerLock!()).catch(() => {}); } catch { this.failed(); }
  }
  private later(ms: number): void {
    this.timer = setTimeout(() => { this.timer = undefined; if (this.host.wants()) this.take(); }, ms);
  }
  private give(): void {
    this.stop();
    if (!this.locked || this.giving) return;
    this.giving = true;
    this.page.exitPointerLock?.();
  }
  private stop(): void { clearTimeout(this.timer); this.timer = undefined; this.asked = false; }

  private turned(): void {
    const was = this.locked;
    this.locked = this.page.pointerLockElement === this.picture;
    if (this.locked) {
      this.stop(); this.tries = 0; this.giving = false;
      if (!this.seen) { this.seen = true; this.save(); this.host.tell('Move the mouse to look, and click to use what is in the middle. N gives you the cursor back'); }
    } else if (was && !this.giving) {
      this.lostAt = this.now();
      if (this.host.wants()) this.host.lost();
    }
    if (!this.locked) this.giving = false;
    if (was !== this.locked) this.host.changed();
  }
  private failed(): void {
    if (!this.asked) return; // told twice, or too late
    this.stop();
    if (!this.host.wants()) return;
    if (!this.active()) return this.host.tell('Click in the picture to look around with the mouse');
    if (!this.tries++) return this.later(COOL); // it may only have been too soon
    this.refuse();
    this.host.changed();
  }
  private refuse(): void { this.refused = true; this.host.tell('This window does not let the game have the mouse, so drag to look around'); }
  private save(): void { try { localStorage.setItem(STORE, JSON.stringify({ first: this.chosen, seen: this.seen })); } catch { /* private browsing: just not remembered */ } }
}

/** Movement of a locked mouse, without the jumps. */
export const steady = (px: number): number => Math.max(-SPIKE, Math.min(SPIKE, px || 0));

/** A view turned by so much, up and down no further than `low` to `high`, and to the sides `aside`. */
export function turn(view: { yaw: number; pitch: number }, yaw: number, pitch: number, low: number, high: number, aside = Infinity): void {
  view.yaw = Math.max(-aside, Math.min(aside, view.yaw + yaw));
  view.pitch = Math.max(low, Math.min(high, view.pitch + pitch));
}
