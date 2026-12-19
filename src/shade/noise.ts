/**
 * The one small picture all the air and water is made from: clouds in red, puddles in green, and how steep little waves
 * are, east and south, in blue and alpha. It repeats without a seam.
 */
export const SIZE = 256;
const SEED = 7;

export function weatherMap(size = SIZE): Uint8Array {
  const clouds = level(layers(size, [[4, 1], [8, 0.6], [16, 0.34], [32, 0.2], [64, 0.1]], SEED)), puddles = level(layers(size, [[5, 1], [11, 0.7], [23, 0.3]], SEED + 40));
  const waves = layers(size, [[5, 1], [9, 0.8], [17, 0.5], [31, 0.28]], SEED + 80), out = new Uint8Array(size * size * 4);
  for (let y = 0, k = 0; y < size; y++) for (let x = 0; x < size; x++, k += 4) {
    const h = (i: number, j: number) => waves[((y + j + size) % size) * size + ((x + i + size) % size)], steep = size * 0.011;
    out[k] = clouds[y * size + x] * 255; out[k + 1] = puddles[y * size + x] * 255;
    out[k + 2] = 127.5 + 127.5 * clamp((h(1, 0) - h(-1, 0)) * steep); out[k + 3] = 127.5 + 127.5 * clamp((h(0, 1) - h(0, -1)) * steep);
  }
  return out;
}

const clamp = (v: number) => Math.max(-1, Math.min(1, v));
/** Waves of chance, each `n` to a side and `weight` strong. */
function layers(size: number, parts: [number, number][], seed: number): Float32Array {
  const out = new Float32Array(size * size);
  parts.forEach(([n, weight], part) => {
    const lean = Float32Array.from({ length: n * n }, (_, i) => hash(i + 1, seed + part) * Math.PI * 2), dot = (i: number, j: number, x: number, y: number) => { const a = lean[(j % n) * n + (i % n)]; return Math.cos(a) * x + Math.sin(a) * y; };
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = (x / size) * n, v = (y / size) * n, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = ease(a), t = ease(b);
      const top = dot(i, j, a, b) * (1 - s) + dot(i + 1, j, a - 1, b) * s, low = dot(i, j + 1, a, b - 1) * (1 - s) + dot(i + 1, j + 1, a - 1, b - 1) * s;
      out[y * size + x] += (top * (1 - t) + low * t) * weight;
    }
  });
  return out;
}
/** Spread evenly over 0 to 1, so that a threshold of 0.6 always leaves four tenths. */
function level(v: Float32Array): Float32Array {
  const order = Array.from(v.keys()).sort((a, b) => v[a] - v[b]), out = new Float32Array(v.length);
  order.forEach((k, i) => { out[k] = i / (v.length - 1); });
  return out;
}
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const hash = (a: number, b: number) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
