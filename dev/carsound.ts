/** Bench for the van's sound: a whole drive, drawn (time across, 40 Hz to 10 kHz upwards), measured, and there to be played. `?inside`, `?weather=rain`. */
import { CarSound } from '../src/car/sound';
import type { Weather } from '../src/sim/tram';

const q = new URLSearchParams(location.search), weather = (q.get('weather') ?? 'clear') as Weather, RATE = 44100;
/** What is done, for how long: gas or brake, metres per second squared, how much it slides. */
const PARTS: [name: string, seconds: number, work: number, a: number, slide: number, horn?: boolean][] = [
  ['start, idle', 3, 0, 0, 0], ['full gas', 8, 1, 4, 0], ['cruise', 3, 0.25, 0, 0], ['off the gas', 2, 0, -1, 0], ['brake', 5, -1, -5.5, 0],
  ['idle', 1.5, 0, 0, 0], ['gentle', 5, 0.35, 1.8, 0], ['slide', 2, 0.2, -1.5, 1], ['horn', 1, 0, 0, 0, true], ['brake', 3, -1, -5, 0], ['reverse', 2.5, -1, -1.2, 0],
];
const length = PARTS.reduce((n, p) => n + p[1], 0), ctx = new OfflineAudioContext(1, length * RATE, RATE);
const noise = ctx.createBuffer(1, RATE * 2, RATE), d = noise.getChannelData(0);
for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
const out = ctx.createGain(); out.gain.value = 0.6; out.connect(ctx.destination);
const sound = new CarSound(ctx, out, noise); sound.bus.gain.value = 1;
let v = 0; const trace: { t: number; rpm: number; gear: number; v: number }[] = [];
for (let i = 1; i < length * 60; i++) {
  const t = i / 60;
  void ctx.suspend(t).then(() => {
    let from = 0; const part = PARTS.find((p) => (from += p[1]) > t) ?? PARTS.at(-1)!, [name, , work, a, slide, horn] = part;
    v = name === 'reverse' ? Math.max(-5, v + a / 60) : Math.max(0, v + a / 60);
    sound.update({ v, vy: 0, work, slide, braking: work < 0 && v > 0.2, airborne: false, inside: q.has('inside'), horn: !!horn }, weather);
    trace.push({ t, rpm: sound.engine.rpm, gear: sound.engine.gear, v });
    void ctx.resume();
  });
}
const made = await ctx.startRendering(), pcm = made.getChannelData(0);

// A picture of it: 1024-point spectra, on a logarithmic scale.
const N = 4096, W = 1200, H = 480, canvas = document.querySelector('canvas')!, c = canvas.getContext('2d')!;
canvas.width = W; canvas.height = H + 90;
const img = c.createImageData(W, H), re = new Float64Array(N), im = new Float64Array(N);
for (let x = 0; x < W; x++) {
  const at = Math.floor((x / W) * (pcm.length - N));
  for (let i = 0; i < N; i++) { re[i] = pcm[at + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)); im[i] = 0; }
  fft(re, im);
  for (let y = 0; y < H; y++) {
    const f = 40 * Math.pow(250, 1 - y / H), k = Math.round((f * N) / RATE), db = 20 * Math.log10(Math.hypot(re[k], im[k]) / N + 1e-9), g = Math.max(0, Math.min(1, (db + 100) / 70));
    img.data.set([255 * Math.min(1, g * 1.6), 255 * g * g, 120 * Math.sin(g * Math.PI), 255], (y * W + x) * 4);
  }
}
c.putImageData(img, 0, 0);
c.strokeStyle = '#6fd08c'; c.beginPath(); for (const p of trace) c.lineTo((p.t / length) * W, H + 85 - p.rpm / 55); c.stroke();
c.fillStyle = '#fff'; c.font = '12px sans-serif';
let from = 0; const lines: string[] = [];
for (const [name, seconds] of PARTS) {
  const a = from * RATE, b = (from + seconds) * RATE; let peak = 0, sum = 0;
  for (let i = a; i < b; i++) { peak = Math.max(peak, Math.abs(pcm[i])); sum += pcm[i] ** 2; }
  lines.push(`${name.padEnd(12)} rms ${Math.sqrt(sum / (b - a)).toFixed(3)}  peak ${peak.toFixed(2)}  gears ${[...new Set(trace.filter((p) => p.t > from && p.t < from + seconds).map((p) => p.gear))].join(' ')}  to ${(trace.findLast((p) => p.t < from + seconds)!.v * 3.6).toFixed(0)} km/h`);
  c.fillText(name, (from / length) * W + 3, 14); c.fillRect((from / length) * W, 0, 1, H + 90); from += seconds;
}
document.querySelector('pre')!.textContent = lines.join('\n');
document.querySelector('audio')!.src = URL.createObjectURL(wav(pcm));

function fft(a: Float64Array, b: Float64Array): void {
  for (let i = 1, j = 0; i < N; i++) { let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [a[i], a[j]] = [a[j], a[i]]; [b[i], b[j]] = [b[j], b[i]]; } }
  for (let len = 2; len <= N; len <<= 1) for (let i = 0; i < N; i += len) for (let k = 0; k < len / 2; k++) {
    const w = (-2 * Math.PI * k) / len, p = i + k, r = p + len / 2, x = a[r] * Math.cos(w) - b[r] * Math.sin(w), y = a[r] * Math.sin(w) + b[r] * Math.cos(w);
    a[r] = a[p] - x; b[r] = b[p] - y; a[p] += x; b[p] += y;
  }
}
function wav(s: Float32Array): Blob {
  const v = new DataView(new ArrayBuffer(44 + s.length * 2)), text = (o: number, t: string) => [...t].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  text(0, 'RIFF'); v.setUint32(4, 36 + s.length * 2, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, s.length * 2, true);
  s.forEach((x, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true));
  return new Blob([v], { type: 'audio/wav' });
}
