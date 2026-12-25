/**
 * Whose turn it is to build. The special places (areas/) put themselves up piece by piece as one comes near, and each used to take its own share
 * of a picture. Driving fast one reaches several at once, and then their shares together held the picture up. Now all of them live on one.
 */
/** Milliseconds of a picture that go to building, all places together. */
export const PICTURE = 4;
let left = Infinity, asked = 0;

/** How many of the milliseconds that a place would like it gets now: none if the others have used them up. All, for one that is on its own (tests, benches). */
export function share(wish: number): number { asked = Math.max(asked, wish); return Math.max(0, Math.min(wish, left)); }

/** Lets everybody work for `ms` together. Those who asked for most the last time, as they are nearest, come first. */
export class Turns<T extends object> {
  private readonly wishes = new Map<T, number>();
  constructor(private readonly all: readonly T[]) {}
  /** Whether some place near by is not finished yet. */
  get busy(): boolean { return this.wishes.size > 0; }
  take(ms: number, update: (one: T) => void): void {
    left = ms;
    const order = this.wishes.size ? [...this.all].sort((a, b) => (this.wishes.get(b) ?? 0) - (this.wishes.get(a) ?? 0)) : this.all;
    try {
      for (const one of order) {
        const from = performance.now();
        asked = 0; update(one);
        if (asked) { left -= performance.now() - from; this.wishes.set(one, asked); } else this.wishes.delete(one);
      }
    } finally { left = Infinity; }
  }
}
