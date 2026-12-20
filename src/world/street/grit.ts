/**
 * The small picture that the grain of all asphalt comes from: stones in red, larger blotches in green, and how the stones lean,
 * east and south, in blue and alpha. It repeats without a seam, and its mean is a half all over, so that far away nothing is left.
 */
export const SIZE = 512;

export function grit(size = SIZE): Uint8Array {
  const out = new Uint8Array(size * size * 4), h = new Float32Array(size * size), tone = new Float32Array(size * size), soft = new Float32Array(size * size); let seed = 5;
  const dice = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647, n = Math.round(size / 4.2), cell = size / n;
  // Stones of about a centimetre, one to each little square, each a bit light or dark. The nearest one covers a dot.
  const stones = Float32Array.from({ length: n * n * 4 }, () => dice());
  for (let y = 0, k = 0; y < size; y++) for (let x = 0; x < size; x++, k++) {
    const a = Math.floor(x / cell), b = Math.floor(y / cell); let best = 9, next = 9, own = 0;
    for (let j = b - 1; j <= b + 1; j++) for (let i = a - 1; i <= a + 1; i++) {
      const s = (((j + n) % n) * n + ((i + n) % n)) * 4, d = Math.hypot(x / cell - i - stones[s], y / cell - j - stones[s + 1]) / (0.65 + stones[s + 2] * 0.7);
      if (d < best) { next = best; best = d; own = stones[s + 3]; } else if (d < next) next = d;
    }
    const rim = Math.min(1, (next - best) * 2.4); // the tar between them
    h[k] = rim * (0.6 + 0.4 * own); tone[k] = rim * (0.35 + 0.65 * own * own + (own > 0.94 ? 0.5 : 0));
  }
  // Blotches a few centimetres to a few decimetres wide.
  for (const [m, weight] of [[8, 1], [16, 0.8], [34, 0.6], [70, 0.45]]) {
    const grid = Float32Array.from({ length: m * m }, () => dice() - 0.5), ease = (t: number): number => t * t * (3 - 2 * t);
    for (let y = 0, k = 0; y < size; y++) for (let x = 0; x < size; x++, k++) {
      const u = (x / size) * m, v = (y / size) * m, i = Math.floor(u), j = Math.floor(v), s = ease(u - i), t = ease(v - j), at = (p: number, q: number): number => grid[((q % m) * m) + (p % m)];
      soft[k] += weight * ((at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t);
    }
  }
  const level = (v: Float32Array, spread: number): ((k: number) => number) => { let sum = 0, all = 0; for (const q of v) sum += q; sum /= v.length; for (const q of v) all += (q - sum) ** 2; const dev = Math.sqrt(all / v.length) || 1; return (k) => Math.max(0, Math.min(255, 127.5 + ((v[k] - sum) / dev) * spread)); };
  const red = level(tone, 46), green = level(soft, 50);
  for (let y = 0, k = 0; y < size; y++) for (let x = 0; x < size; x++, k++) {
    const at = (i: number, j: number): number => h[((y + j + size) % size) * size + ((x + i + size) % size)];
    out[k * 4] = red(k); out[k * 4 + 1] = green(k);
    out[k * 4 + 2] = Math.max(0, Math.min(255, 127.5 + (at(-1, 0) - at(1, 0)) * 110)); out[k * 4 + 3] = Math.max(0, Math.min(255, 127.5 + (at(0, -1) - at(0, 1)) * 110));
  }
  return out;
}
