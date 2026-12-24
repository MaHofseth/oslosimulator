/** What the cab's screens show. Laid out like the real ones, drawn for the game. */
import type { Ahead } from '../../sim/ahead';
import type { Tram } from '../../sim/tram';
import { FONT } from '../signs';
import { DIAL, HMI, HUD, KEYS, KEY_ROW, LIVE, SLOW, TETRA, TIMES, type Rect } from './layout';

type C = CanvasRenderingContext2D;
/** The text of a screen on the next stop, on amber when it is time to do as it says. */
export function next(c: C, a: Ahead, x: number, y: number, size: number, w: number, ink: string, dim: string): void {
  word(c, a.name, x, y, size, ink, 'left', 700, w);
  if (a.here) box(c, x - 6, y + size * 0.66, w + 12, size * 0.98, 5, '#f2b21a');
  word(c, a.info, x, y + size * 1.17, size * 0.74, a.here ? '#141414' : dim, 'left', a.here ? 700 : 600, w);
}
/** The next stops, with `at` and `time` in seconds from the start of the shift, and how many seconds late the tram is. */
export interface Trip { time: number; late: number; stops: { name: string; at: number }[] }
export interface Shown {
  limit: number; /** Street tramway: the limit is shown as a road sign. */ road: boolean; doorSide: number; line: string; text: string; fleet: string;
  points?: { right: boolean; locked: boolean }; trip?: Trip; /** The next stop, on a line or not. */ ahead?: Ahead;
}
/** Set with the switches in the cab. */
export interface Extras { stopView: boolean; high: boolean; indicator: number; blink: boolean; pantograph: boolean; talking: boolean }

const line = (c: C, ...pts: number[]) => { c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke(); };
const word = (c: C, t: string, x: number, y: number, size: number, colour: string, align: CanvasTextAlign = 'center', weight = 600, max?: number) => {
  c.fillStyle = colour; c.textAlign = align; c.textBaseline = 'middle'; c.font = `${weight} ${size}px ${FONT}`; c.fillText(t, x, y, max);
};
const box = (c: C, x: number, y: number, w: number, h: number, r: number, colour: string) => { c.fillStyle = colour; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const clock = (seconds: number) => new Date(seconds * 1000).toTimeString().slice(0, 5);
/** The wall clock when the shift began, so that the timetable shows times of day. */
let began = 0;

export const danger = (t: Tram) => t.emergency || !!t.farebrems;
export const shut = (t: Tram) => !t.doorsOpen && !t.doors;

function page(c: C, [x, y, w, h]: Rect, colour: string, draw: (w: number, h: number) => void): void {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); c.fillStyle = colour; c.fillRect(0, 0, w, h); c.lineCap = 'butt'; c.lineJoin = 'miter'; draw(w, h); c.restore();
}

export function paintLive(c: C, tram: Tram, s: Shown, e: Extras): void {
  const kmh = Math.round(tram.kmh);
  c.fillStyle = '#000'; c.fillRect(0, 0, ...LIVE);
  page(c, DIAL, '#0b0c0d', () => dial(c, tram, kmh, s.limit));
  page(c, HMI, '#07090c', (w, h) => main(c, w, h, tram, kmh, s, e));
  // The head-up display is drawn as light only: black is clear glass.
  page(c, HUD, '#000', (w) => {
    const far = kmh > 99 ? 134 : 92; // the boost goes past a hundred
    word(c, String(kmh), far, 50, kmh > 99 ? 80 : 92, '#b8ffcf', 'right', 700); word(c, 'km/h', far + 10, 68, 28, '#8fe0ac', 'left');
    word(c, s.trip?.stops[0]?.name ?? '', w - 6, 50, 34, '#b8ffcf', 'right', 600, 297 - far);
  });
}

/** The speedometer: a ring of light, three figures, the odometer, and a field for one short word. */
function dial(c: C, tram: Tram, kmh: number, limit: number): void {
  const a0 = Math.PI * 0.7, sweep = Math.PI * 1.6, cx = 200, cy = 200, r = 160, angle = (v: number) => a0 + (Math.min(v, 100) / 100) * sweep;
  const ray = (a: number, from: number, to: number) => line(c, cx + Math.cos(a) * from, cy + Math.sin(a) * from, cx + Math.cos(a) * to, cy + Math.sin(a) * to);
  for (const [k, colour] of [[198, '#26292b'], [190, '#101213'], [186, '#060708']] as const) { c.fillStyle = colour; c.beginPath(); c.arc(cx, cy, k, 0, 7); c.fill(); }
  for (let v = 0; v <= 100; v += 2) { const big = v % 10 === 0; c.strokeStyle = '#e6eaeb'; c.lineWidth = big ? 5 : 2.4; ray(angle(v), r - (big ? 16 : 8), r); }
  for (let v = 0; v <= 100; v += 10) word(c, String(v), cx + Math.cos(angle(v)) * (r - 38), cy + Math.sin(angle(v)) * (r - 38), 30, '#f1f4f4');
  // One lamp for each kilometre an hour.
  c.lineWidth = 6;
  for (let v = 0; v <= 100; v++) { c.strokeStyle = v <= kmh && kmh ? '#ff3a28' : '#2a0d0b'; ray(angle(v), r + 6, r + 21); }
  c.strokeStyle = '#ffd24a'; c.lineWidth = 34; c.beginPath(); c.arc(cx, cy, r + 10, angle(limit) - 0.022, angle(limit) + 0.022); c.stroke();
  const note = danger(tram) ? '_BRK' : kmh === 0 ? 'ZERO' : '';
  c.fillStyle = '#1a0807'; c.fillRect(140, 100, 120, 34); c.fillRect(118, 256, 164, 34);
  word(c, note, cx, 119, 32, '#ff4a36', 'center', 700);
  word(c, String(kmh), cx, 182, kmh > 99 ? 92 : 104, '#ff3a28', 'center', 700);
  word(c, 'km/h', cx, 238, 26, '#f1f4f4'); word(c, 'km', cx, 308, 26, '#f1f4f4');
  word(c, (Math.max(0, tram.s) / 1000).toFixed(2).padStart(7, '0'), cx, 274, 32, '#ff4a36', 'center', 700);
}

/** Little pictures for whatever is out of the ordinary, as on the real screen: white on red. */
function icons(c: C, tram: Tram, e: Extras, x: number, y: number): void {
  const cell = (draw: () => void, colour = '#d32626') => { box(c, x, y, 52, 36, 5, colour); c.save(); c.translate(x + 26, y + 18); c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = 3; draw(); c.restore(); x += 58; };
  if (!e.pantograph) cell(() => { line(c, -14, 12, 8, 4, -10, -2, 16, -8); });
  if (tram.holding ?? tram.v === 0) cell(() => { c.beginPath(); c.arc(0, 0, 11, 0, 7); c.stroke(); word(c, 'P', 0, 1, 16, '#fff', 'center', 800); c.beginPath(); c.arc(0, 0, 16, 2.4, 3.9); c.stroke(); c.beginPath(); c.arc(0, 0, 16, -0.75, 0.75); c.stroke(); });
  if (!shut(tram)) cell(() => { c.strokeRect(-11, -13, 10, 26); c.strokeRect(1, -13, 10, 26); });
  if (!shut(tram) || danger(tram)) cell(() => { word(c, 'kN', 0, 1, 20, '#fff', 'center', 800); line(c, -18, 12, 18, -12); });
  if (danger(tram)) cell(() => { word(c, 'BREMS', 0, -7, 13, '#fff', 'center', 800); word(c, 'SLØYFE', 0, 8, 13, '#fff', 'center', 800, 48); });
  if (tram.slipping) cell(() => { c.beginPath(); c.arc(0, -3, 10, 0, 7); c.stroke(); line(c, -18, 11, -6, 11, -2, 15, 4, 8, 8, 11, 18, 11); }, '#e08a12');
  if (tram.sanding) cell(() => { c.beginPath(); c.arc(5, -3, 9, 0, 7); c.stroke(); line(c, -18, 13, 18, 13); for (const [a, b] of [[-14, 2], [-9, 7], [-17, 8], [-6, 2]]) c.fillRect(a, b, 3, 3); }, '#2c63b8');
  if (e.high) cell(() => { c.beginPath(); c.moveTo(0, -11); c.bezierCurveTo(22, -11, 22, 11, 0, 11); c.closePath(); c.stroke(); for (const b of [-9, -3, 3, 9]) line(c, -20, b, -5, b); }, '#2c63b8');
  if (e.indicator && e.blink) for (const k of [-1, 1]) if (e.indicator === 2 || e.indicator === k) cell(() => { c.beginPath(); c.moveTo(k * 18, 0); c.lineTo(0, -13); c.lineTo(0, -5); c.lineTo(-k * 16, -5); c.lineTo(-k * 16, 5); c.lineTo(0, 5); c.lineTo(0, 13); c.fill(); }, '#1d8f3e');
}

function main(c: C, w: number, h: number, tram: Tram, kmh: number, s: Shown, e: Extras): void {
  const keyTop = h * (1 - KEY_ROW), stop = e.stopView || !shut(tram);
  // Header: number, line, destination, mode and speed, time.
  c.fillStyle = '#000'; c.fillRect(0, 0, w, 32);
  word(c, s.fleet, 10, 17, 21, '#fff', 'left'); word(c, `L: ${s.line || '–'}`, 78, 17, 21, '#fff', 'left'); word(c, `D: ${s.text}`, 160, 17, 21, '#fff', 'left', 600, 300);
  word(c, `MODUS: ${tram.notch === 0 ? 'N' : 'F'}  ${kmh} km/t`, 480, 17, 21, '#fff', 'left'); word(c, clock(Date.now() / 1000), w - 10, 17, 21, '#fff', 'right');
  c.fillStyle = '#0d1014'; c.fillRect(0, 32, w, 46);
  icons(c, tram, e, 10, 37);
  if (stop) stopView(c, w, tram, s); else drivingView(c, w, tram, kmh, s);

  // One line saying what needs attention.
  const [note, back, ink] = danger(tram) ? [tram.emergency ? 'NØDBREMS' : 'FAREBREMS', '#d3231b', '#fff'] : tram.slipping ? ['HJULSLIPP', '#ffa23c', '#111']
    : tram.doorsOpen ? ['DØRER ÅPNE', '#ffe14d', '#111'] : tram.doors ? ['DØRER LUKKES', '#ffa23c', '#111']
    : s.points && !s.points.locked ? ['VEKSEL KAN LEGGES', '#2f7fe0', '#fff'] : s.points ? ['VEKSEL LÅST', '#6b4d1d', '#ffd9a0'] : ['DØRER LUKKET', '#16202c', '#a9c3de'];
  c.fillStyle = back; c.fillRect(0, keyTop - 92, w, 86); word(c, note, w / 2, keyTop - 47, 70, ink, 'center', 700, w - 30);

  // Touch keys; the green one is the picture now showing.
  const k = w / KEYS.length;
  KEYS.forEach(([action, legend], i) => {
    const on = action === 'cab:view';
    const g = c.createLinearGradient(0, keyTop, 0, h); g.addColorStop(0, on ? '#22a13a' : '#4a5057'); g.addColorStop(1, on ? '#0f6b20' : '#23272b');
    c.fillStyle = g; c.beginPath(); c.roundRect(i * k + 2, keyTop + 2, k - 4, h - keyTop - 4, 6); c.fill();
    word(c, on && stop ? 'HOLDEPL.' : legend, (i + 0.5) * k, keyTop + (h - keyTop) / 2 + 1, 25, '#fff', 'center', 700, k - 12);
  });
}

/** The limit and the points, then a side view of the tram with the pull and the brake of each bogie under it. */
function drivingView(c: C, w: number, tram: Tram, kmh: number, s: Shown): void {
  const g = c.createLinearGradient(0, 78, 0, 290); g.addColorStop(0, '#2a2f35'); g.addColorStop(1, '#14171a'); c.fillStyle = g; c.fillRect(0, 78, w, 212);
  // Speed limit, as the sign beside the track.
  const over = kmh > s.limit + 3;
  if (s.road) {
    c.fillStyle = over ? '#ffd24a' : '#f7f5ee'; c.strokeStyle = '#d3222a'; c.lineWidth = 24; c.beginPath(); c.arc(112, 184, 82, 0, 7); c.fill(); c.stroke();
  } else { c.fillStyle = '#f2c81c'; c.fillRect(16, 88, 192, 192); c.strokeStyle = over ? '#e02a1c' : '#111'; c.lineWidth = 14; c.strokeRect(29, 101, 166, 166); }
  word(c, String(s.limit), 112, 192, s.road ? 98 : 122, '#111', 'center', 700, 150);
  pointsAhead(c, 236, 88, 192, s.points);
  // Pull of the motors, in kilowatts as felt by the rails.
  const pull = Math.round(Math.min(900, Math.max(0, tram.effort) * tram.mass * tram.v / 1000) / 10) * 10, cx = 620, cy = 196, r = 78, a = (v: number) => Math.PI * 0.75 + (v / 900) * Math.PI * 1.5;
  word(c, 'TREKKRAFT', cx, 98, 22, '#e8ecef'); c.lineWidth = 20; c.strokeStyle = '#5a6168'; c.beginPath(); c.arc(cx, cy, r, a(0), a(900)); c.stroke();
  if (pull) { c.strokeStyle = '#19b53c'; c.beginPath(); c.arc(cx, cy, r, a(0), a(pull)); c.stroke(); }
  for (let v = 0; v <= 900; v += 150) { c.strokeStyle = '#e8ecef'; c.lineWidth = 3; line(c, cx + Math.cos(a(v)) * 92, cy + Math.sin(a(v)) * 92, cx + Math.cos(a(v)) * 100, cy + Math.sin(a(v)) * 100); }
  word(c, String(pull), cx, cy - 6, 44, '#fff', 'center', 700); word(c, 'kW', cx, cy + 28, 22, '#c9d0d6');

  // Side view, driver's end to the left and blue.
  const x0 = 60, long = w - 120, y0 = 312, tall = 46, cuts = [0, 0.222, 0.431, 0.569, 0.778, 1].map((v) => x0 + v * long);
  c.fillStyle = '#0b0e12'; c.strokeStyle = '#e8ecef'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(x0 + 40, y0); c.lineTo(x0 + long - 40, y0); c.quadraticCurveTo(x0 + long - 6, y0 + 8, x0 + long, y0 + tall); c.lineTo(x0, y0 + tall); c.quadraticCurveTo(x0 + 6, y0 + 8, x0 + 40, y0); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#2f86ff'; c.beginPath(); c.moveTo(x0 + 42, y0 + 3); c.quadraticCurveTo(x0 + 10, y0 + 10, x0 + 4, y0 + 32); c.lineTo(x0 + 42, y0 + 32); c.closePath(); c.fill();
  for (const x of cuts.slice(1, -1)) line(c, x, y0, x, y0 + tall);
  ['C1', 'S1', 'R', 'S2', 'C2'].forEach((t, i) => { const x = (cuts[i] + cuts[i + 1]) / 2 + (i === 0 ? 16 : i === 4 ? -16 : 0); box(c, x - 19, y0 + 11, 38, 26, 4, '#cfd4d8'); word(c, t, x, y0 + 25, 20, '#111', 'center', 700); });
  { const x = w / 2; c.strokeStyle = '#28c04a'; c.lineWidth = 3; line(c, x - 14, y0 - 3, x + 10, y0 - 13, x - 4, y0 - 20); line(c, x - 18, y0 - 21, x + 12, y0 - 21); }
  // Bars: pull above the line, brake below it.
  const mid = 396, drive = Math.max(0, Math.min(1, tram.effort / 1.5)), brake = Math.max(0, Math.min(1, -tram.effort / 2.2), tram.v === 0 && tram.notch <= 0 ? 0.35 : 0);
  c.strokeStyle = '#59626a'; c.lineWidth = 2; line(c, 70, mid, w - 70, mid);
  for (const [x, motor] of [[cuts[0] + 92, true], [w / 2, false], [cuts[5] - 92, true]] as const) {
    c.strokeStyle = '#9aa3aa'; c.strokeRect(x - 13, mid - 30, 26, 60);
    if (motor && drive) { c.fillStyle = '#28c04a'; c.fillRect(x - 12, mid - 29 * drive, 24, 29 * drive); }
    if (brake) { c.fillStyle = danger(tram) ? '#ff4a35' : '#ffb04a'; c.fillRect(x - 12, mid, 24, 29 * brake); }
  }
  // Controller, as five steps either way.
  for (let n = 5; n >= -5; n--) {
    const on = n !== 0 && (n > 0 ? tram.notch >= n : tram.notch <= n);
    c.fillStyle = n === 0 ? '#9fb3c8' : danger(tram) && n < 0 ? '#ff4a35' : on ? (n > 0 ? '#28c04a' : '#ffb04a') : '#333a41';
    c.fillRect(446, 92 + (5 - n) * 17, 62, n === 0 ? 8 : 13);
  }
}

/** The fork ahead, with the way it lies lit, and a lock when it can no longer be set. */
function pointsAhead(c: C, x: number, y: number, size: number, points: Shown['points']): void {
  c.save(); c.translate(x, y); c.scale(size / 196, size / 196);
  box(c, 0, 0, 196, 196, 12, '#05070a');
  c.lineCap = 'round'; c.lineJoin = 'round';
  const way = (right: boolean, on: boolean) => { const k = right ? 1 : -1; c.strokeStyle = on ? (points!.locked ? '#ffb04a' : '#59b1ff') : '#3a424a'; c.lineWidth = on ? 26 : 16; line(c, 98, 174, 98, 120, 98 + k * 58, 56);
    if (on) line(c, 98 + k * 12, 40, 98 + k * 64, 36, 98 + k * 64, 86); };
  if (points) { way(!points.right, false); way(points.right, true); } else { c.strokeStyle = '#3a424a'; c.lineWidth = 16; line(c, 98, 174, 98, 30); }
  if (points?.locked) { c.fillStyle = '#ffb04a'; c.fillRect(16, 142, 40, 34); c.strokeStyle = '#ffb04a'; c.lineWidth = 7; c.beginPath(); c.arc(36, 142, 13, Math.PI, 0); c.stroke(); }
  c.restore();
}

/** The tram from above, driver's end to the left: a green line along the released side, doors that slide. */
function stopView(c: C, w: number, tram: Tram, s: Shown): void {
  const x0 = 40, long = w - 80, top = 150, tall = 150, gap = tram.doors ?? (tram.doorsOpen ? 1 : 0), cuts = [0.222, 0.431, 0.569, 0.778].map((v) => x0 + v * long);
  c.strokeStyle = '#eef2f4'; c.lineWidth = 4; c.fillStyle = '#12161a';
  c.beginPath(); c.roundRect(x0, top, long, tall, [60, 60, 60, 60]); c.fill(); c.stroke();
  c.save(); c.clip(); c.fillStyle = '#2f86ff'; c.fillRect(x0, top, 44, tall); c.restore();
  for (const x of cuts) line(c, x, top, x, top + tall);
  ['C1', 'S1', 'R', 'S2', 'C2'].forEach((t, i) => { const a = i ? cuts[i - 1] : x0 + 40, b = i < 4 ? cuts[i] : x0 + long; box(c, (a + b) / 2 - 26, top + 57, 52, 36, 6, '#cfd4d8'); word(c, t, (a + b) / 2, top + 76, 26, '#111', 'center', 700); });
  for (const side of [-1, 1]) { // facing left, its right side is on top
    const released = side === -s.doorSide && (tram.doorsOpen || gap > 0), y = side < 0 ? top + 4 : top + tall - 26;
    if (released) { c.fillStyle = '#19c93f'; c.fillRect(x0, side < 0 ? top - 26 : top + tall + 18, long, 8); }
    for (const at of [0.095, 0.272, 0.383, 0.617, 0.728, 0.905]) {
      const x = x0 + at * long, half = 30, open = released ? gap : 0;
      c.fillStyle = open ? '#19c93f' : '#05070a'; c.fillRect(x - half, y, half * 2, 22); c.strokeStyle = '#eef2f4'; c.lineWidth = 3; c.strokeRect(x - half, y, half * 2, 22);
      c.fillStyle = '#c3c9cd'; for (const k of [-1, 1]) c.fillRect(k < 0 ? x - half - open * half * 0.8 : x + open * half * 0.8, y + 5, half, 12);
    }
  }
  word(c, `${tram.passengers} om bord`, w / 2, 372, 30, '#c9d0d6');
  word(c, s.doorSide > 0 ? 'HØYRE SIDE' : 'VENSTRE SIDE', w / 2, s.doorSide > 0 ? 102 : 346, 24, '#19c93f', 'center', 700);
}

/** The radio and the timetable screen. */
export function paintSlow(c: C, tram: Tram, s: Shown, e: Extras): void {
  c.fillStyle = '#000'; c.fillRect(0, 0, ...SLOW);
  page(c, TETRA, '#8fa9c4', (w) => {
    box(c, 92, 12, 208, 92, 6, '#c9dbea');
    word(c, e.talking ? 'SENDER …' : `Linje ${s.line || '–'}`, 104, 34, 24, '#16222e', 'left', 700); word(c, s.text, 104, 62, 20, '#16222e', 'left', 600, 186); word(c, 'Trafikkledelsen', 104, 88, 17, '#3d5266', 'left');
    box(c, 310, 12, 96, 44, 6, '#e8722a'); word(c, '▲!', 358, 35, 26, '#fff', 'center', 800);
    for (let i = 0; i < 2; i++) box(c, 12 + i * 38, 12, 32, 44, 5, '#2b4258');
    for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) {
      if (i === 2 || i === 6) continue;
      const x = 12 + i * 56.5 + (i > 2 ? -28 : 0) + (i > 5 ? -10 : 0), y = 116 + j * 52;
      box(c, x, y, 50, 44, 6, '#2b4258'); if (i > 2 && i < 6) word(c, String(j * 3 + i - 2), x + 25, y + 23, 24, '#fff');
    }
    for (let j = 0; j < 3; j++) box(c, w - 70, 116 + j * 52, 56, 44, 6, j ? '#2b4258' : '#3a7a4c');
  });
  page(c, TIMES, '#101417', (w, h) => {
    const t = s.trip, bar = '#28343c';
    if (t && Math.abs(Date.now() / 1000 - t.time - began) > 600) began = Date.now() / 1000 - t.time;
    c.fillStyle = bar; c.fillRect(0, 0, w, 44); c.fillRect(0, h - 44, w, 44);
    const late = t ? Math.round(t.late / 10) * 10 : 0, m = Math.abs(late);
    word(c, t ? `${late < 0 ? '-' : '+'}${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` : '--:--', 14, 23, 30, late > 20 ? '#ff8a6b' : late < -60 ? '#ffd24a' : '#6fe08c', 'left', 700);
    word(c, s.line ? `Linje ${s.line}` : 'Ingen tur', w / 2, 23, 26, '#fff', 'center', 700); word(c, clock(t ? began + t.time : Date.now() / 1000), w - 14, 23, 26, '#dfe6ea', 'right');
    word(c, `${s.line} ${s.text}`.trim(), w / 2, h - 21, 24, '#dfe6ea', 'center', 600, w - 120); c.strokeStyle = '#dfe6ea'; c.lineWidth = 3; for (const y of [-30, -22, -14]) line(c, 16, h + y, 40, h + y);
    pointsAhead(c, 28, 66, 132, s.points);
    // The tram, with its front and rear doors red when open.
    c.strokeStyle = '#aab4ba'; c.lineWidth = 3; c.beginPath(); c.moveTo(14, 286); c.quadraticCurveTo(22, 246, 52, 244); c.lineTo(176, 244); c.lineTo(176, 286); c.closePath(); c.stroke();
    c.fillStyle = '#aab4ba'; for (let i = 0; i < 4; i++) c.fillRect(82 + i * 16, 252, 11, 12);
    for (const x of [54, 152]) { c.strokeStyle = shut(tram) ? '#6fe08c' : '#ff4a35'; c.strokeRect(x, 251, 18, 32); line(c, x + 9, 251, x + 9, 283); }
    // The next stop has room for how far it is as well.
    const a = s.ahead, row = 49, tall = a ? 88 : row;
    if (a && !t?.stops.length) { word(c, 'Neste stopp', 226, 96, 24, '#8fa3ae', 'left'); next(c, a, 226, 146, 40, w - 246, '#fff', '#cfe0ea'); return; }
    t?.stops.slice(0, a ? 5 : 6).forEach((stop, i) => {
      if (a && !i) {
        c.strokeStyle = '#3f7f9c'; c.lineWidth = 3; line(c, 210, 54, 210, 54 + tall); c.fillStyle = '#4fb0dc'; c.beginPath(); c.arc(210, 54 + tall / 2, 9, 0, 7); c.fill(); c.fillStyle = '#c3d3db'; c.fillRect(230, 57, w - 242, tall - 7);
        word(c, clock(began + stop.at), 240, 79, 25, '#111', 'left', 700); next(c, a, 320, 79, 31, w - 344, '#111', '#22323c'); return;
      }
      const y = 54 + (i ? tall - row : 0) + i * row; c.strokeStyle = '#3f7f9c'; c.lineWidth = 3; line(c, 210, y, 210, y + row); c.fillStyle = '#4fb0dc'; c.beginPath(); c.arc(210, y + row / 2, i ? 6 : 9, 0, 7); c.fill();
      c.fillStyle = i ? '#26323a' : '#c3d3db'; c.fillRect(230, y + 3, w - 242, row - 7);
      word(c, clock(began + stop.at), 240, y + row / 2, 25, i ? '#dfe6ea' : '#111', 'left', i ? 500 : 700); word(c, stop.name, 320, y + row / 2, 25, i ? '#dfe6ea' : '#111', 'left', i ? 500 : 700, w - 340);
    });
    if (!t?.stops.length) word(c, 'Ingen stopp', 400, 190, 28, '#7c8990');
  });
}
/** A short text that changes when the slow screens need painting again. */
export const slowKey = (tram: Tram, s: Shown, e: Extras): string => [s.line, s.text, e.talking, shut(tram), s.ahead && [s.ahead.name, s.ahead.info, s.ahead.here], s.points?.right, s.points?.locked, s.trip && [Math.round(s.trip.late / 10), Math.floor((began + s.trip.time) / 60), ...s.trip.stops.slice(0, 6).map((q) => q.name)]].join('|');
