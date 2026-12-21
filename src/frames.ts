/** How much work the graphics card is given: light for a cool, quiet laptop, sharp for the most a screen can show. */
export type Graphics = 'light' | 'balanced' | 'sharp';
export const GRAPHICS: [Graphics, string][] = [['light', 'Light'], ['balanced', 'Balanced'], ['sharp', 'Sharp']];
/**
 * Pixels per point of the page, at most, and pictures a second, at most (0 for as many as the screen shows). A Retina screen at 2
 * has four times the pixels of 1, and a 120 Hz screen asks for twice the pictures of 60, which hardly shows in a tram.
 */
export const SETTINGS: Record<Graphics, { dots: number; fps: number }> = { light: { dots: 1, fps: 30 }, balanced: { dots: 1.5, fps: 60 }, sharp: { dots: 2, fps: 0 } };

/** The pixel ratio to draw at on a screen with `dpr` pixels a point. */
export const sharpness = (dpr: number, g: Graphics): number => Math.max(1, Math.min(dpr, SETTINGS[g].dots));

/**
 * Lets through about `fps` frames a second of those the screen offers, evenly spaced: a 120 Hz screen draws every other one at 60.
 * A frame goes once a little over half the time of one has passed since the last, so that a 60 Hz screen, early or late by a
 * millisecond or two, never loses one, and a 90 Hz screen keeps all of its own rather than stumbling between one and two.
 */
export class Limit {
  private last = -Infinity;
  constructor(public fps = 60) {}
  /** Whether to draw the frame the screen offers at `now`, in ms. */
  due(now: number): boolean {
    if (this.fps > 0 && now - this.last < 550 / this.fps) return false;
    this.last = now;
    return true;
  }
}

/** When the player last did anything, and whether a key or a finger is still down: while paused, only they can change the picture. */
export class Stir {
  private at = -Infinity;
  private readonly down = new Set<string>();
  constructor(on: EventTarget, private readonly clock: () => number = () => performance.now()) {
    const stir = () => { this.at = this.clock(); }, opts = { capture: true, passive: true };
    for (const type of ['mousemove', 'pointermove', 'wheel', 'resize', 'focus']) on.addEventListener(type, stir, opts);
    const press = (key: string, held: boolean) => { stir(); if (held) this.down.add(key); else this.down.delete(key); };
    on.addEventListener('keydown', (e) => press((e as KeyboardEvent).code, true), opts);
    on.addEventListener('keyup', (e) => press((e as KeyboardEvent).code, false), opts);
    on.addEventListener('pointerdown', (e) => press(`p${(e as PointerEvent).pointerId}`, true), opts);
    for (const type of ['pointerup', 'pointercancel']) on.addEventListener(type, (e) => press(`p${(e as PointerEvent).pointerId}`, false), opts);
    on.addEventListener('blur', () => { this.down.clear(); stir(); }, opts); // a key let go of elsewhere is never told
  }
  /** Whether nothing has been touched for `ms`, and nothing is held. */
  still(ms: number): boolean { return !this.down.size && this.clock() - this.at > ms; }
}
