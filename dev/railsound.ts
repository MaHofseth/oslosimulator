/**
 * Bench for the sound of the trams and the metro: a whole drive through the game's own Sound, made in memory without a sound, drawn
 * (time across, 40 Hz to 10 kHz upwards), measured, and there to be played. `?kind=sl18|sl95|sl79|mx3000|mx6`, `?ear=cab|saloon|out`,
 * `?steady=30` for ten seconds at one speed, `?tunnel`, `?hall`, `?town`, `?curve=25` (metres of radius), `?weather=rain`, `?pass=mx3000` for one that goes by at 50 km/h while this one stands.
 * `?say=Røa` has the loudspeakers call that stop after two seconds, with `&last` and `&gap` as at the last one and at a curved platform, or, with `&line=2`, tell the
 * platform the line and where it goes; `&stand` keeps the train at the stop with its doors open.
 */
import { Sound } from '../src/audio';
import { MX3000, MX6, SL79, SL95 } from '../src/sim/drives';
import { nextStop, thisIs } from '../src/sim/calls';
import { Tram, TRAM, type Drive, type Weather } from '../src/sim/tram';
import type { RailView } from '../src/sim/types';

const KINDS = { sl18: TRAM, sl95: SL95, sl79: SL79, mx3000: MX3000, mx6: MX6 };
const q = new URLSearchParams(location.search), kind = (q.get('kind') ?? 'sl18') as keyof typeof KINDS, weather = (q.get('weather') ?? 'clear') as Weather, RATE = 44100;
const type: Drive = KINDS[kind], pass = KINDS[q.get('pass') as keyof typeof KINDS], by = {}, steady = Number(q.get('steady')), radius = Number(q.get('curve')), tunnel = q.has('tunnel'), ear = (q.get('ear') ?? 'cab') as 'cab' | 'saloon' | 'out';
type Part = [name: string, seconds: number, notch: number, doors?: boolean, bell?: boolean];
const DRIVE: Part[] = [['stand', 3, -3], ['doors open', 5, -3, true], ['doors shut', 5, -3], ['pull away', 16, 5], ['coast', 5, 0], ['brake', 18, -4], ['stand', 3, -3], ['bell or horn', 3, -3, false, true]];
const say = q.get('say'), pieces = say ? (q.has('line') ? thisIs(q.get('line')!, say) : nextStop(say, { last: q.has('last'), gap: q.has('gap'), metro: kind.startsWith('mx') })) : [];
const PARTS: Part[] = q.has('stand') ? [['doors open', 10, -3, true]] : pass ? [['another goes by', 12, -3]] : steady ? [['steady', 10, 0]] : DRIVE;
const length = PARTS.reduce((n, p) => n + p[1], 0), ctx = new OfflineAudioContext(2, length * RATE, RATE), pause = ctx.suspend.bind(ctx), go = ctx.resume.bind(ctx);
// The game's sound makes its own context: it gets this one, which it can neither stop nor start.
Object.assign(ctx, { suspend: () => Promise.resolve(), resume: () => Promise.resolve() });
Object.assign(window, { AudioContext: class { constructor() { return ctx; } } });

const track: RailView = { pose: (s) => ({ x: s, y: 0, z: 0, dx: 1, dz: 0 }), height: () => 0, grade: () => 0, curvature: () => (radius ? 1 / radius : 0), limit: () => 99, limitOver: () => 99, nextLimit: () => undefined, end: 1e6 };
const sound = new Sound(), tram = new Tram(track, weather, type), trace: { t: number; v: number }[] = [];
tram.s = 5000; tram.setNotch(-3);
sound.start();
if (pass) await sound.ready(pass); await sound.ready(type, ['rain', 'rainRoof', 'city', 'station']);
await sound['speakers']!.need(pieces.map((p) => p.file));
let doing = -1, told = !say;
for (let i = 1; i < length * 60; i++) {
  const t = i / 60;
  void pause(t).then(() => {
    let from = 0; const k = PARTS.findIndex((p) => (from += p[1]) > t), part = PARTS[k];
    if (k !== doing) {
      doing = k; tram.setNotch(part[2]);
      if (tram.doorsOpen !== !!part[3]) { tram.doorsOpen = !!part[3]; sound.doors(tram.doorsOpen); }
      if (part[4]) sound.bell();
    }
    if (!told && t >= 2) { told = true; void sound.call({ where: q.has('line') ? 'platform' : 'inside', chime: !q.has('line'), pieces }); }
    if (steady) { tram.v = steady / 3.6; tram.effort = 0.15; tram.s += tram.v / 60; } else tram.step(1 / 60);
    sound.update(tram, track.curvature(tram.s), weather === 'rain', false, false, tunnel ? 1 : 0, kind.startsWith('mx'), { ear: { place: ear, away: 12 }, ground: tunnel ? 'tunnel' : kind.startsWith('mx') ? 'ballast' : 'street', gaps: [tram.s > 5060 ? 5060 : -1], snow: weather === 'snow', hall: q.has('hall') ? 1 : 0, town: q.has('town') ? 1 : 0 });
    if (pass) { const x = (t - 6) * 13.9, far = Math.max(0, Math.abs(x) - pass.length / 2), away = Math.hypot(far, 4); sound.passes([{ id: by, type: pass, v: 13.9, work: 0.3, away, side: Math.sign(x) * far / Math.max(6, away) }], false, ear !== 'out'); }
    trace.push({ t, v: tram.v });
    void go();
  });
}
const made = await ctx.startRendering(), pcm = made.getChannelData(0), side = made.getChannelData(1);

// A picture of it: 4096-point spectra, on a logarithmic scale.
const N = 4096, W = 1400, H = 520, canvas = document.querySelector('canvas')!, c = canvas.getContext('2d')!;
canvas.width = W; canvas.height = H + 70;
const img = c.createImageData(W, H), re = new Float64Array(N), im = new Float64Array(N);
for (let x = 0; x < W; x++) {
  const at = Math.floor((x / W) * (pcm.length - N));
  for (let i = 0; i < N; i++) { re[i] = pcm[at + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)); im[i] = 0; }
  fft(re, im);
  for (let y = 0; y < H; y++) {
    const f = 40 * Math.pow(250, 1 - y / H), k = Math.round((f * N) / RATE), db = 20 * Math.log10(Math.hypot(re[k], im[k]) / N + 1e-9), g = Math.max(0, Math.min(1, (db + 105) / 70));
    img.data.set([255 * Math.min(1, g * 1.6), 255 * g * g, 120 * Math.sin(g * Math.PI), 255], (y * W + x) * 4);
  }
}
c.putImageData(img, 0, 0);
c.strokeStyle = '#6fd08c'; c.beginPath(); for (const p of trace) c.lineTo((p.t / length) * W, H + 65 - p.v * 2.8); c.stroke();
c.fillStyle = '#fff'; c.font = '12px sans-serif';
let from = 0; const lines: string[] = [];
const dB = (x: number) => (20 * Math.log10(x + 1e-9)).toFixed(1).padStart(6);
for (const [name, seconds] of PARTS) {
  const a = from * RATE, b = (from + seconds) * RATE; let peak = 0, sum = 0, step = 0;
  for (let i = a; i < b; i++) { peak = Math.max(peak, Math.abs(pcm[i]), Math.abs(side[i])); sum += pcm[i] ** 2; if (i) step = Math.max(step, Math.abs(pcm[i] - pcm[i - 1])); }
  lines.push(`${name.padEnd(13)} rms ${dB(Math.sqrt(sum / (b - a)))} dB  peak ${dB(peak)} dB  steepest ${step.toFixed(3)}  to ${(trace.findLast((p) => p.t < from + seconds)!.v * 3.6).toFixed(0)} km/h`);
  c.fillText(name, (from / length) * W + 3, 14); c.fillRect((from / length) * W, 0, 1, H + 70); from += seconds;
}
document.querySelector('pre')!.textContent = lines.join('\n');
document.querySelector('nav')!.innerHTML = Object.keys(KINDS).map((k) => `<a href="?kind=${k}">${k}</a>`).join(' · ');
const file = wav(pcm, side);
document.querySelector('audio')!.src = URL.createObjectURL(file);
Object.assign(window, { made: file });

function fft(a: Float64Array, b: Float64Array): void {
  for (let i = 1, j = 0; i < N; i++) { let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [a[i], a[j]] = [a[j], a[i]]; [b[i], b[j]] = [b[j], b[i]]; } }
  for (let len = 2; len <= N; len <<= 1) for (let i = 0; i < N; i += len) for (let k = 0; k < len / 2; k++) {
    const w = (-2 * Math.PI * k) / len, p = i + k, r = p + len / 2, x = a[r] * Math.cos(w) - b[r] * Math.sin(w), y = a[r] * Math.sin(w) + b[r] * Math.cos(w);
    a[r] = a[p] - x; b[r] = b[p] - y; a[p] += x; b[p] += y;
  }
}
function wav(l: Float32Array, r: Float32Array): Blob {
  const v = new DataView(new ArrayBuffer(44 + l.length * 4)), text = (o: number, t: string) => [...t].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  text(0, 'RIFF'); v.setUint32(4, 36 + l.length * 4, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, RATE, true); v.setUint32(28, RATE * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, l.length * 4, true);
  l.forEach((x, i) => { v.setInt16(44 + i * 4, Math.max(-1, Math.min(1, x)) * 32767, true); v.setInt16(46 + i * 4, Math.max(-1, Math.min(1, r[i])) * 32767, true); });
  return new Blob([v], { type: 'audio/wav' });
}
