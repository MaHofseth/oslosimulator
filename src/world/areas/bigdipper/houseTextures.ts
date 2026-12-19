import * as THREE from 'three';
import { noise, type Cell } from '../../landmarks/builder';

type Pen = CanvasRenderingContext2D;
const board = (w: number, h = w) => { const el = document.createElement('canvas'); el.width = w; el.height = h; return el.getContext('2d')!; };
function texture(c: Pen, repeat: boolean, color = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c.canvas);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
const clamp = (x: number) => Math.max(0, Math.min(1, x));
/** Smooth noise on a grid that repeats every `px` by `py` steps. The grid is worked out once, as textures ask for it a million times. */
function soft(px: number, py: number, seed: number): (x: number, y: number) => number {
  const n = Float32Array.from({ length: px * py }, (_, i) => noise((i % px) * 1.37 + Math.floor(i / px) * 57.31 + seed * 13.7));
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), a = i % px, b = (i + 1) % px, c = (j % py) * px, d = ((j + 1) % py) * px;
    return (n[c + a] * (1 - s) + n[c + b] * s) * (1 - t) + (n[d + a] * (1 - s) + n[d + b] * s) * t;
  };
}

/** Size in metres of one repeat of the ceramic: six panels of four flutes, in two courses. */
export const CERAMIC = { wide: 2.28, panel: 0.38, course: 1.8 };
/**
 * Fluted ceramic with a dark green glaze that ran down: deep teal where it gathered in the flutes, thin and pale on the
 * ridges, brown in places near the top of a course. Colour and normals.
 */
export function ceramic(): { map: THREE.Texture; normalMap: THREE.Texture } {
  const S = 1024, a = board(S), b = board(S), A = a.createImageData(S, S), B = b.createImageData(S, S), streaks = soft(205, 15, 1), clouds = soft(18, 7, 2), tones = Float32Array.from({ length: 48 }, (_, i) => noise(((i % 24 >> 2) + (i > 23 ? 6 : 0)) * 3.3 + 1) * 0.5 + noise((i % 24) * 1.9 + (i > 23 ? 40 : 0)) * 0.5), c = [0, 0, 0];
  const mix = (to: readonly number[], t: number) => { for (let k = 0; k < 3; k++) c[k] += (to[k] - c[k]) * t; };
  const black = [24, 52, 47], teal = [36, 94, 88], moss = [68, 106, 92], pale = [156, 182, 166], brown = [160, 120, 76];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const px = (x / S) * 6, panel = Math.floor(px), along = (px - panel) * 4, flute = panel * 4 + Math.floor(along), s = (along % 1) * 2 - 1, d = Math.abs(s);
    const down = (y / S) * 2, row = Math.floor(down), f = down - row;
    const streak = streaks(x / 5, y / 70), cloud = clouds(x / 57, y / 146.3), tone = tones[flute + row * 24];
    c[0] = black[0]; c[1] = black[1]; c[2] = black[2]; mix(teal, clamp(tone * 0.75 + cloud * 0.8 - 0.25));
    mix(moss, clamp(d * d * 0.75 + (streak - 0.5) * 0.7));
    // The sky caught in the left side of each flute, broken up by the uneven glaze.
    mix(pale, 0.34 * Math.exp(-(((s + 0.42) / 0.13) ** 2)) * clamp(streak * 1.5 + cloud - 0.6));
    if (d > 0.84) mix(pale, clamp((d - 0.84) / 0.08) * (0.4 + 0.5 * streak));
    mix(brown, clamp((0.12 + cloud * 0.22 - f) * 6) * clamp(streak * 3 - 1.5) * (d > 0.5 ? 0.85 : 0.35));
    const edge = Math.min(px - panel, 1 - px + panel) * CERAMIC.panel, foot = (1 - f) * CERAMIC.course, joint = edge < 0.004 || foot < 0.007;
    if (joint) { c[0] = 7; c[1] = 11; c[2] = 10; }
    const i = (y * S + x) * 4;
    for (let k = 0; k < 3; k++) A.data[i + k] = c[k];
    const nx = joint ? 0 : (d < 0.86 ? -s * 0.62 : (-Math.sign(s) * 0.533 * (1 - d)) / 0.14) + (streak - 0.5) * 0.12, ny = f < 0.006 ? 0.22 : foot < 0.016 ? -0.4 : (cloud - 0.5) * 0.06;
    B.data[i] = 127.5 + nx * 127; B.data[i + 1] = 127.5 + ny * 127; B.data[i + 2] = 127.5 + Math.sqrt(Math.max(0.2, 1 - nx * nx - ny * ny)) * 127;
    A.data[i + 3] = B.data[i + 3] = 255;
  }
  a.putImageData(A, 0, 0); b.putImageData(B, 0, 0);
  return { map: texture(a, true), normalMap: texture(b, true, false) };
}

/** Cast concrete, almost white, tinted by vertex colour. 3 m square. */
export function concrete(): THREE.Texture {
  const S = 512, c = board(S), d = c.createImageData(S, S), big = soft(8, 8, 5), fine = soft(43, 13, 6);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const g = 226 + (big(x / 64, y / 64) - 0.5) * 26 + (fine(x / 12, y / 40) - 0.5) * 12 + (noise(x * 0.731 + y * 91.7) - 0.5) * 14, i = (y * S + x) * 4;
    d.data[i] = g + 2; d.data[i + 1] = g; d.data[i + 2] = g - 4; d.data[i + 3] = 255;
  }
  c.putImageData(d, 0, 0);
  for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(70,66,60,${0.1 + noise(i) * 0.25})`; c.beginPath(); c.arc(noise(i + 0.2) * S, noise(i + 0.6) * S, 0.5 + noise(i + 0.9) * 1.1, 0, 7); c.fill(); }
  return texture(c, true);
}

/** Streaks and shapes in clear glass: mostly see-through, the old house opposite only just there. */
export function reflection(): THREE.Texture {
  const c = board(512), g = c.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, 'rgba(205,220,228,.12)'); g.addColorStop(0.6, 'rgba(170,185,190,.05)'); g.addColorStop(1, 'rgba(150,160,165,.035)');
  c.fillStyle = g; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4; i++) { const x = 40 + i * 128; c.fillStyle = 'rgba(215,203,186,.055)'; c.fillRect(x, 0, 54, 512); c.fillStyle = 'rgba(225,235,240,.045)'; for (const y of [40, 250]) c.fillRect(x + 66, y, 46, 130); c.fillStyle = 'rgba(40,40,38,.05)'; for (let y = 10; y < 512; y += 34) c.fillRect(x, y, 54, 3); }
  for (const [x, w, a] of [[90, 60, 0.07], [180, 20, 0.06], [380, 90, 0.05]]) { c.fillStyle = `rgba(255,255,255,${a})`; c.beginPath(); c.moveTo(x, 512); c.lineTo(x + w, 512); c.lineTo(x + w + 110, 0); c.lineTo(x + 110, 0); c.fill(); }
  return texture(c, true);
}

const SIZE = 2048;
const cell = (x: number, y: number, w: number, h: number, pad = 2): Cell => [(x + pad) / SIZE, 1 - (y + h - pad) / SIZE, (x + w - pad) / SIZE, 1 - (y + pad) / SIZE];
export const PANE = {
  /** What an upper window shows, by floor: the higher, the more sky. [dark room, lit room]. */
  floor: Array.from({ length: 6 }, (_, i) => [cell((i % 2) * 1024, (i >> 1) * 512, 512, 512), cell((i % 2) * 1024 + 512, (i >> 1) * 512, 512, 512)] as const),
  street: cell(0, 1536, 512, 512), round: cell(512, 1536, 512, 512), boardLeft: cell(1024, 1536, 256, 448), boardRight: cell(1280, 1536, 256, 448),
  small: cell(1536, 1536, 256, 320), louvre: cell(1792, 1536, 256, 256), hours: cell(1536, 1856, 128, 160), sticker: cell(1664, 1856, 96, 128), white: cell(1984, 1984, 64, 64, 24), glow: cell(1952, 1984, 32, 64, 12), door: cell(1792, 1792, 160, 256),
};

/** Opaque window glass, doors, the chalk board and small signs; and what of it shines by itself. */
export function windows(): { map: THREE.Texture; emissiveMap: THREE.Texture } {
  const c = board(SIZE), e = board(SIZE / 2);
  c.fillStyle = '#20282c'; c.fillRect(0, 0, SIZE, SIZE); e.fillStyle = '#000'; e.fillRect(0, 0, SIZE, SIZE); e.scale(0.5, 0.5);
  const both = (f: (p: Pen) => void) => { f(c); f(e); };
  const within = (x: number, y: number, w: number, h: number, f: () => void) => { both((p) => { p.save(); p.beginPath(); p.rect(x, y, w, h); p.clip(); p.translate(x, y); }); f(); both((p) => p.restore()); };
  const rect = (p: Pen, x: number, y: number, w: number, h: number, css: string) => { p.fillStyle = css; p.fillRect(x, y, w, h); };

  /** A room seen from below: ceiling with strip lights, back wall, the odd plant, shelf or blind. */
  const room = (seed: number, lit: boolean) => {
    const g = c.createLinearGradient(0, 0, 0, 512);
    for (const [at, dark, bright] of [[0, '#2a3033', '#c9b98e'], [0.45, '#171d20', '#8f7b55'], [1, '#0e1315', '#463b2a']] as const) g.addColorStop(at, lit ? bright : dark);
    c.fillStyle = g; c.fillRect(0, 0, 512, 512);
    if (lit) { const h = e.createLinearGradient(0, 0, 0, 512); h.addColorStop(0, '#6e5a34'); h.addColorStop(0.5, '#3c2f1a'); h.addColorStop(1, '#120d07'); e.fillStyle = h; e.fillRect(0, 0, 512, 512); }
    for (let i = 0; i < 5; i++) {
      const x = 30 + i * 105 + noise(seed + i) * 30, y = 60 + noise(seed + i * 3) * 40;
      both((p) => { p.fillStyle = lit ? '#ffe9a8' : p === c ? '#5d6668' : '#000'; p.beginPath(); p.moveTo(x, y); p.lineTo(x + 12, y); p.lineTo(x + 42, y + 78); p.lineTo(x + 20, y + 78); p.fill(); });
    }
    for (let i = 0; i < 9; i++) { const x = noise(seed + i * 1.7) * 480, h = 40 + noise(seed + i * 2.3) * 130, w = 26 + noise(seed + i) * 50; for (const p of lit ? [c, e] : [c]) rect(p, x, 512 - h, w, h, lit ? `rgba(${40 + noise(seed + i) * 50},34,24,.7)` : 'rgba(44,52,54,.6)'); }
    const x = 60 + noise(seed + 9) * 340; c.fillStyle = lit ? '#2e4426' : '#1f2d22';
    for (let i = 0; i < 26; i++) { c.beginPath(); c.ellipse(x + (noise(seed + i) - 0.5) * 100, 400 + (noise(seed + i + 0.5) - 0.5) * 110, 26, 8, noise(seed + i * 5) * 3, 0, 7); c.fill(); }
    if (noise(seed + 4) > 0.55) { rect(c, 290, 0, 222, 150 + noise(seed) * 160, lit ? '#d8cba6' : '#7d8483'); if (lit) rect(e, 290, 0, 222, 150 + noise(seed) * 160, '#5e4c2c'); for (let y = 8; y < 150; y += 12) rect(c, 290, y, 222, 1.5, 'rgba(0,0,0,.25)'); }
  };
  /** The old stone house across the street with the sky above it. `roof` is where its eaves are: 0 top, beyond 1 out of sight below. */
  const opposite = (seed: number, roof: number, alpha: number) => {
    c.save(); c.globalAlpha = alpha; c.transform(1, 0.012, -0.02, 1, 0, 0);
    const line = roof * 512 - 60, g = c.createLinearGradient(0, -60, 0, 512);
    g.addColorStop(0, '#8fa6b6'); g.addColorStop(1, '#d5dee2'); c.fillStyle = g; c.fillRect(-20, -20, 560, 560);
    for (let i = 0; i < 16; i++) { c.fillStyle = `rgba(240,243,244,${0.12 + noise(seed + i) * 0.2})`; c.beginPath(); c.ellipse(noise(seed + i * 2.1) * 540, noise(seed + i * 4.1) * 460, 90 + noise(i + seed) * 110, 16 + noise(i) * 24, -0.1, 0, 7); c.fill(); }
    if (line < 512) {
      rect(c, -20, line, 560, 1300, '#6f675d'); rect(c, -20, line - 26, 560, 26, '#3c4144'); rect(c, -20, line, 560, 15, '#958b7d'); rect(c, -20, line + 15, 560, 6, '#453f38');
      for (let k = 0; k < 2; k++) rect(c, 70 + k * 250 + noise(seed) * 60, line - 62, 34, 44, '#5a4339');
      const shift = -noise(seed + 2) * 150;
      for (let i = 0; i < 5; i++) {
        const x = shift + i * 152;
        const p = c.createLinearGradient(x, 0, x + 48, 0); p.addColorStop(0, '#a3998a'); p.addColorStop(0.7, '#8a8072'); p.addColorStop(1, '#4d463e'); c.fillStyle = p; c.fillRect(x, line + 22, 48, 1300);
        for (let y = line + 40; y < 540; y += 230) {
          rect(c, x + 58, y, 84, 188, '#a0968a'); rect(c, x + 66, y + 10, 68, 170, '#1f2629'); rect(c, x + 98, y + 10, 5, 170, '#8c857a'); rect(c, x + 66, y + 62, 68, 5, '#8c857a');
          rect(c, x + 70, y + 14, 26, 46, 'rgba(150,170,180,.45)'); rect(c, x + 54, y + 188, 92, 9, '#b0a698'); rect(c, x + 52, y - 10, 96, 10, '#b0a698');
        }
      }
      for (let y = line + 34; y < 540; y += 27) rect(c, -20, y, 560, 2.5, 'rgba(45,40,34,.4)');
    }
    c.restore();
  };
  for (let i = 0; i < 6; i++) for (const lit of [0, 1]) within((i % 2) * 1024 + lit * 512, (i >> 1) * 512, 512, 512, () => {
    room(i * 11 + lit * 5 + 3, !!lit); opposite(i * 7 + lit * 3 + 1, [-1, -0.2, 0.22, 0.52, 0.84, 1.3][i], lit ? 0.34 : 0.72);
  });

  // Street level: the shop windows opposite, kerb, people passing.
  const street = () => {
    room(91, false); c.save(); c.globalAlpha = 0.6;
    rect(c, 0, 0, 512, 350, '#7b7266'); for (let i = 0; i < 4; i++) { rect(c, 12 + i * 130, 70, 92, 270, '#1d2326'); rect(c, 12 + i * 130, 70, 92, 9, '#b1a798'); rect(c, 56 + i * 130, 80, 4, 260, '#8d8375'); rect(c, 104 + i * 130, 0, 38, 350, '#978c7e'); }
    for (let y = 12; y < 350; y += 26) rect(c, 0, y, 512, 2, 'rgba(45,40,34,.35)');
    rect(c, 0, 350, 512, 162, '#878a89'); rect(c, 0, 372, 512, 5, '#b9bab7');
    c.globalAlpha = 0.3; c.filter = 'blur(4px)'; c.fillStyle = '#15181b'; for (const [x, w] of [[90, 20], [118, 17], [360, 19]]) { c.beginPath(); c.arc(x, 262, w * 0.45, 0, 7); c.fill(); c.beginPath(); c.roundRect(x - w, 274, w * 2, 66, 9); c.fill(); c.fillRect(x - w * 0.6, 330, w * 1.2, 62); }
    c.restore();
  };
  within(0, 1536, 512, 512, street);
  within(512, 1536, 512, 512, () => {
    street();
    // A round film on the glass, orange to violet with paler holes.
    const g = c.createLinearGradient(180, 100, 360, 380); g.addColorStop(0, '#f0b44c'); g.addColorStop(0.5, '#e2705e'); g.addColorStop(1, '#8c62b8');
    c.fillStyle = '#5a55a8'; c.beginPath(); c.arc(262, 236, 136, 0, 7); c.fill(); c.fillStyle = g; c.beginPath(); c.arc(262, 236, 126, 0, 7); c.fill();
    for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 24 + i * 5.6; c.fillStyle = ['#f6e3b8', '#f3c9c0', '#7fc4b4'][i % 3]; c.beginPath(); c.arc(262 + Math.cos(a) * r, 236 + Math.sin(a) * r, 7 + noise(i) * 11, 0, 7); c.fill(); }
  });

  // Both sides of the board on the pavement, chalked by hand; each arrow points to the door.
  for (const [x, dir, seed] of [[1024, -1, 1], [1280, 1, 60]]) within(x, 1536, 256, 448, () => {
    rect(c, 0, 0, 256, 448, '#17191a');
    for (let i = 0; i < 26; i++) { c.save(); c.translate(noise(seed + i) * 256, noise(seed + i * 3) * 448); c.rotate(noise(seed + i * 7) * 3); rect(c, -60, -8, 120, 16, 'rgba(205,210,205,.022)'); c.restore(); }
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineCap = c.lineJoin = 'round';
    const text = (s: string, y: number, size: number, css: string, tilt: number) => { c.save(); c.translate(128, y); c.rotate(tilt); c.font = `700 ${size}px "Chalkboard SE", "Marker Felt", "Comic Sans MS", cursive`; c.fillStyle = css; c.fillText(s, 0, 0, 226); c.restore(); };
    text('big', 48, 62, '#f4ef9c', -0.04); text('dipper', 106, 62, '#f4ef9c', -0.03);
    text('nytt', 172, 42, '#f5b8cb', 0.02); text('og brukt', 213, 42, '#f5b8cb', -0.02); text('kjøp', 270, 42, '#a9dcf0', -0.02); text('og salg', 311, 42, '#a9dcf0', 0.02);
    c.strokeStyle = '#eef0ea'; c.lineWidth = 7; c.beginPath(); c.moveTo(128 - dir * 84, 382); c.quadraticCurveTo(128, 366, 128 + dir * 84, 384); c.moveTo(128 + dir * 56, 360); c.lineTo(128 + dir * 86, 384); c.lineTo(128 + dir * 54, 408); c.stroke();
    for (let i = 0; i < 2600; i++) rect(c, noise(seed + i * 1.3) * 256, noise(seed + i * 2.9) * 448, 1.5, 1.5, 'rgba(23,25,26,.5)'); // chalk skips over the grain
  });

  // Plain window for sides and backs, plant louvres, steel door, paper with opening hours, sticker.
  within(1536, 1536, 256, 320, () => { rect(c, 0, 0, 256, 320, '#d6d3ca'); rect(c, 14, 14, 228, 292, '#39454c'); const g = c.createLinearGradient(0, 14, 90, 300); g.addColorStop(0, '#a9b9c3'); g.addColorStop(0.5, '#4c5a62'); g.addColorStop(1, '#262e33'); c.fillStyle = g; c.fillRect(18, 18, 220, 284); rect(c, 120, 14, 14, 292, '#d6d3ca'); rect(c, 24, 18, 92, 110, 'rgba(225,222,210,.35)'); });
  within(1792, 1536, 256, 256, () => { rect(c, 0, 0, 256, 256, '#8f9592'); for (let y = 8; y < 250; y += 20) { rect(c, 10, y, 236, 11, '#a7adaa'); rect(c, 10, y + 11, 236, 7, '#33383a'); } });
  within(1792, 1792, 160, 256, () => { rect(c, 0, 0, 160, 256, '#3b4144'); rect(c, 8, 8, 144, 248, '#5b6367'); rect(c, 132, 128, 12, 26, '#c8cbc9'); });
  within(1536, 1856, 128, 160, () => { rect(c, 0, 0, 128, 160, '#bfdcd8'); c.fillStyle = '#24302f'; c.font = '700 26px Futura, Avenir, sans-serif'; c.textAlign = 'center'; c.fillText('åpent', 64, 32); for (let i = 0; i < 6; i++) { rect(c, 14, 48 + i * 16, 30 + noise(i) * 14, 5, '#3c4c4a'); rect(c, 72, 48 + i * 16, 40, 5, '#3c4c4a'); } });
  within(1664, 1856, 96, 128, () => { rect(c, 0, 0, 96, 128, '#f0efec'); rect(c, 0, 0, 96, 84, '#d22f45'); c.fillStyle = '#fff'; c.beginPath(); c.arc(48, 40, 24, 0, 7); c.fill(); rect(c, 14, 98, 68, 6, '#555'); rect(c, 14, 110, 50, 6, '#555'); });
  both((p) => rect(p, 1984, 1984, 64, 64, '#ffffff')); rect(c, 1952, 1984, 32, 64, '#c4c9c6'); rect(e, 1952, 1984, 32, 64, '#3a3d3b'); // faces and edges of the sign
  return { map: texture(c, false), emissiveMap: texture(e, false) };
}
