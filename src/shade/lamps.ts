/**
 * Every light of the town that is no real three.js light: who throws how much where, without graphics. `pools.ts` draws what they
 * throw on their surroundings, and `glows.ts` the lamps themselves.
 */
export const enum Kind { /** A street lamp on its post. */ post, /** One on a wire between two houses. */ hung, /** A model of some part of town has its own lamp here. */ own, /** Light out of a shop, without a lamp to be seen. */ shop, /** At a stop, under the roof of its shelter. */ stop, /** In a tunnel: on all day, too. */ tunnel }
/** Numbers for each lamp: where its head is, which way it reaches out (or the shop window runs), its kind, and two more: height and arm of a post, the way to the wall on either side of a hung one, or half the length of a window. */
export const LAMP = 8;
/** Heights of lamps on posts over the street, and how far they reach in over it: along wide streets, and in lanes and parks. */
export const TALL = { high: 8, arm: 1.6 }, LOW = { high: 4.8, arm: 0 };

/** What the light of each kind reaches, in metres, and how strong it is right below. Posts and hung lamps reach further the higher they are. */
const THROW: Record<Kind, [reach: number, power: number]> = { [Kind.post]: [2, 1], [Kind.hung]: [2.05, 1.05], [Kind.own]: [9.5, 0.8], [Kind.shop]: [5, 0.5], [Kind.stop]: [7.5, 0.7], [Kind.tunnel]: [8, 0.6] };

/** Lamps come on one after the other as it gets dark: the first at 0.32, the last at 0.46. */
export const dusk = (x: number, z: number): number => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return 0.32 + 0.14 * (v - Math.floor(v)); };

/** One pool of light as the graphics card wants it: where from, how strong, half of its length as a vector, half its width, how far back its lamp is (0 in the middle, 1 at the end), and when it comes on. */
export const POOL = 9;
/** A lamp that is seen: where, how large, its colour, which way it shines (0, 0 for all ways), and when it comes on. */
export const GLOW = 10;

/** Numbers in a row, for buffers that are filled again and again without making new arrays. */
export class Rows {
  data: Float32Array; count = 0;
  constructor(readonly wide: number, room: number) { this.data = new Float32Array(wide * room); }
  /** Room for one more; says where it begins. */
  next(): number { if ((this.count + 1) * this.wide > this.data.length) { const more = new Float32Array(this.data.length * 2); more.set(this.data); this.data = more; } return this.count++ * this.wide; }
}

const WARM = [1, 0.74, 0.42] as const, WHITE = [1, 0.93, 0.8] as const, RED = [1, 0.07, 0.03] as const;

/** All lamps that stand still. Chunks of the town bring theirs from the worker, and models add their own as they are built. */
export class Lamps {
  /** Goes up whenever there is something new. */
  version = 0;
  private readonly chunks = new Map<string, Float32Array>();
  private readonly own = new Map<string, readonly [x: number, y: number, z: number, kind: Kind, power: number, reach: number]>();

  set(key: string, lamps: Float32Array): void { this.chunks.set(key, lamps); this.version++; }
  drop(key: string): void { if (this.chunks.delete(key)) this.version++; }
  /** A lamp that some model has: the middle of its light, on the map. Models drawn twice, fine and plain, may add it twice. */
  add(x: number, y: number, z: number, { kind = Kind.own, power = 1, reach = 1 }: { kind?: Kind; power?: number; reach?: number } = {}): void {
    const key = `${Math.round(x)}_${Math.round(z)}_${Math.round(y / 4)}`;
    if (!this.own.has(key)) { this.own.set(key, [x, y, z, kind, power, reach]); this.version++; }
  }

  /**
   * Fills `pools` and `glows` with what is within `near` and `far` metres, and `posts` and `hung` with the lamps that have to be drawn
   * close by. Where a model has lamps of its own, the street's are left out.
   */
  gather(x: number, z: number, near: number, far: number, show: number, to: { pools: Rows; glows: Rows; posts: Rows; hung: Rows }): void {
    for (const r of Object.values(to)) r.count = 0;
    const taken = new Set<number>(), cell = (a: number, b: number): number => Math.floor(a / 12) * 100003 + Math.floor(b / 12);
    for (const [ax, y, az, kind, power, reach] of this.own.values()) {
      const away = Math.hypot(ax - x, az - z);
      if (away > far + 12) continue;
      if (kind === Kind.own) taken.add(cell(ax, az));
      const [wide, strong] = THROW[kind];
      if (away < near) round(to.pools, ax, y, az, wide * reach, strong * power, kind === Kind.tunnel ? -1 : dusk(ax, az));
      if (kind === Kind.own) glow(to.glows, ax, y, az, 0.34, WARM, 0.9, 0, 0, dusk(ax, az));
      else if (kind === Kind.stop && power === 1) glow(to.glows, ax, y, az, 0.16, WARM, 0.5, 0, 0, dusk(ax, az));
    }
    const free = (a: number, b: number): boolean => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (taken.has(cell(a + i * 12, b + j * 12))) return false; return true; };
    for (const list of this.chunks.values()) for (let i = 0; i < list.length; i += LAMP) {
      const ax = list[i], y = list[i + 1], az = list[i + 2], kind = list[i + 5] as Kind, away = Math.hypot(ax - x, az - z);
      if (away > far) continue;
      const lamp = kind === Kind.post || kind === Kind.hung;
      if (lamp && !free(ax, az)) continue;
      const on = kind === Kind.tunnel ? -1 : dusk(ax, az), [wide, strong] = THROW[kind];
      if (away < near) {
        if (kind === Kind.shop) oblong(to.pools, ax, y, az, list[i + 3] * (list[i + 6] + 2.5), list[i + 4] * (list[i + 6] + 2.5), wide, strong, 0, on);
        else round(to.pools, ax, y, az, lamp ? wide * (kind === Kind.post ? list[i + 6] : 8) : wide, strong, on);
      }
      if (!lamp) continue;
      glow(to.glows, ax, y, az, kind === Kind.post && list[i + 6] < 6 ? 0.3 : 0.4, WARM, 1, 0, 0, on);
      if (away < show) { const r = kind === Kind.post ? to.posts : to.hung, k = r.next(); for (let n = 0; n < LAMP; n++) r.data[k + n] = list[i + n]; }
    }
  }
}
function oblong(to: Rows, x: number, y: number, z: number, ax: number, az: number, wide: number, power: number, back: number, on: number): void {
  const i = to.next(), d = to.data; d[i] = x; d[i + 1] = y; d[i + 2] = z; d[i + 3] = power; d[i + 4] = ax; d[i + 5] = az; d[i + 6] = wide; d[i + 7] = back; d[i + 8] = on;
}
const round = (to: Rows, x: number, y: number, z: number, reach: number, power: number, on: number): void => oblong(to, x, y, z, reach, 0, reach, power, 0, on);
function glow(to: Rows, x: number, y: number, z: number, size: number, c: readonly number[], k: number, dx: number, dz: number, on: number): void {
  const i = to.next(), d = to.data; d[i] = x; d[i + 1] = y; d[i + 2] = z; d[i + 3] = size; d[i + 4] = c[0] * k; d[i + 5] = c[1] * k; d[i + 6] = c[2] * k; d[i + 7] = dx; d[i + 8] = dz; d[i + 9] = on;
}

/**
 * Lights that move: whoever has some says so in every picture, and then they are forgotten. (x, z) is the middle of the vehicle,
 * y the street under it, and (dx, dz) the way it faces. By day nothing is kept.
 */
export class Moving {
  readonly pools = new Rows(POOL, 256); readonly glows = new Rows(GLOW, 512);
  /** 0 by day: then these cost nothing. */
  dark = 0;
  clear(): void { this.pools.count = this.glows.count = 0; }

  /** A car: two lamps in front, two behind, and what it throws ahead and, in red, a little behind. */
  car(x: number, y: number, z: number, dx: number, dz: number, long: number, half: number, high = 0.7): void {
    if (!this.dark) return;
    const { glows, pools } = this, l = long / 2;
    for (const s of [-half, half]) {
      glow(glows, x + dx * l - dz * s, y + high, z + dz * l + dx * s, 0.2, WHITE, 1, dx, dz, 0);
      glow(glows, x - dx * l - dz * s, y + high + 0.1, z - dz * l + dx * s, 0.16, RED, 0.8, -dx, -dz, 0);
    }
    oblong(pools, x + dx * (l + 7), y + 1, z + dz * (l + 7), dx * 8, dz * 8, 2.8, 0.75, 0.9, 0);
  }
  /** A bicycle or a scooter. */
  bike(x: number, y: number, z: number, dx: number, dz: number): void {
    if (!this.dark) return;
    glow(this.glows, x + dx * 0.6, y + 0.95, z + dz * 0.6, 0.1, WHITE, 0.8, dx, dz, 0); glow(this.glows, x - dx * 0.7, y + 0.65, z - dz * 0.7, 0.08, RED, 0.8, -dx, -dz, 0);
    oblong(this.pools, x + dx * 4, y + 0.9, z + dz * 4, dx * 3.6, dz * 3.6, 1.6, 0.35, 0.8, 0);
  }
  /** Out of the windows of a tram, on both sides of one of its sections. */
  windows(x: number, y: number, z: number, dx: number, dz: number, long: number): void {
    if (this.dark) oblong(this.pools, x, y + 1.7, z, dx * (long / 2 + 1.6), dz * (long / 2 + 1.6), 5.6, 0.42, 0, 0);
  }
  /** The front of a tram, with its headlights on or not, and then also the light they throw. The lamps are so far to each side, and so high. */
  front(x: number, y: number, z: number, dx: number, dz: number, beam: boolean, [side, up]: readonly [number, number] = [0.8, 0.9]): void {
    if (!this.dark) return;
    for (const s of [-side, side]) glow(this.glows, x - dz * s, y + up, z + dx * s, 0.26, WHITE, 1, dx, dz, 0);
    if (beam) oblong(this.pools, x + dx * 11, y + 1, z + dz * 11, dx * 12, dz * 12, 3.6, 0.95, 0.9, 0);
  }
  /** Its rear, facing (dx, dz). */
  rear(x: number, y: number, z: number, dx: number, dz: number, [side, up]: readonly [number, number] = [0.8, 0.9]): void { if (this.dark) for (const s of [-side, side]) glow(this.glows, x - dz * s, y + up, z + dx * s, 0.2, RED, 0.9, dx, dz, 0); }
}

/** The ones everybody uses. */
export const lamps = new Lamps(), moving = new Moving();
