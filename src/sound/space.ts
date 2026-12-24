/** Walls that answer: the tail of a tunnel and of a station hall, made as noise that dies away, duller as it goes, with the first few reflections clear. */
export interface Room { /** Seconds until it is 60 dB down. */ rings: number; /** The first reflections, seconds and how loud. */ first: readonly (readonly [number, number])[]; /** How fast the high tones go, 0 to 1. */ dull: number }
/** A tube some 5 m across: quick, hard and dull. A hall over a platform: larger, slower, brighter. */
export const TUBE: Room = { rings: 1.3, first: [[0.011, 0.7], [0.017, 0.55], [0.029, 0.4], [0.041, 0.3]], dull: 0.72 };
export const HALL: Room = { rings: 2.1, first: [[0.023, 0.5], [0.037, 0.42], [0.052, 0.35], [0.079, 0.28]], dull: 0.5 };

/** One side of the answer to a single clap, with as much energy whatever the room. */
export function answer(room: Room, rate: number, random: () => number = Math.random): Float32Array<ArrayBuffer> {
  const n = Math.floor(room.rings * rate), out = new Float32Array(n);
  let low = 0, sum = 0;
  for (let i = 0; i < n; i++) {
    const x = i / n, keep = room.dull * (0.55 + 0.45 * x); // it gets duller on the way
    low = low * keep + (random() * 2 - 1) * (1 - keep);
    out[i] = low * Math.exp(-6.9 * x) * Math.min(1, i / (0.012 * rate));
  }
  for (const [at, level] of room.first) { const i = Math.floor(at * rate * (0.94 + random() * 0.12)); if (i < n) out[i] += level * 0.25 * (random() < 0.5 ? -1 : 1); }
  for (const v of out) sum += v * v;
  const k = 1 / Math.sqrt(sum || 1);
  for (let i = 0; i < n; i++) out[i] *= k;
  return out;
}

/** A room to send sound into; what comes back goes to `to`. */
export function room(ctx: BaseAudioContext, kind: Room, to: AudioNode): { in: GainNode } {
  const into = ctx.createGain(), walls = ctx.createConvolver(), buffer = ctx.createBuffer(2, Math.floor(kind.rings * ctx.sampleRate), ctx.sampleRate);
  for (const side of [0, 1]) buffer.getChannelData(side).set(answer(kind, ctx.sampleRate));
  walls.normalize = false; walls.buffer = buffer; into.gain.value = 0;
  into.connect(walls).connect(to);
  return { in: into };
}
