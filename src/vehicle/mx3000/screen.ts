/**
 * The big touch screen on the right console of the MX3000: the speed in large figures over a bar with the limit on it, and
 * beside it the line, where the train is going and the next stops. Laid out as such screens are, not copied from the real one.
 */
import type { Tram } from '../../sim/tram';
import { danger, type Shown } from '../cab/screens';
import { SLOW, type DeskPlan } from '../old/desk';
import { radioKey } from '../old/print';
import { FONT } from '../signs';

type C = CanvasRenderingContext2D;
const word = (c: C, t: string, x: number, y: number, size: number, colour: string, align: CanvasTextAlign = 'center', weight = 600, max?: number) => { c.fillStyle = colour; c.textAlign = align; c.textBaseline = 'middle'; c.font = `${weight} ${size}px ${FONT}`; c.fillText(t, x, y, max); };
const box = (c: C, x: number, y: number, w: number, h: number, colour: string, r = 6) => { c.fillStyle = colour; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };

/** It is drawn again whenever one of these changes. */
export const screenKey = (t: Tram, s: Shown): string => [Math.round(t.kmh), s.limit, danger(t), t.doorsOpen, Math.sign(t.notch), radioKey(s)].join('|');

export function paintScreen(c: C, t: Tram, s: Shown, p: DeskPlan): void {
  const [w, h] = SLOW, { trip } = s, kmh = Math.round(t.kmh), over = kmh > s.limit + 1, stopped = danger(t);
  c.fillStyle = '#0a1117'; c.fillRect(0, 0, w, h);
  // Along the top: the line, where to, and the time.
  c.fillStyle = '#16222c'; c.fillRect(0, 0, w, 44);
  if (s.line) { box(c, 10, 7, 46, 30, '#2f6fb3', 5); word(c, s.line, 33, 23, 22, '#fff', 'center', 700); }
  word(c, s.text, s.line ? 66 : 12, 23, 20, '#e4ecf2', 'left', 600, 300); word(c, new Date().toTimeString().slice(0, 5), w - 12, 23, 20, '#a9bccb', 'right');
  // The speed, and the bar with the limit marked on it.
  box(c, 10, 54, 236, 196, '#111b24', 8);
  word(c, String(kmh), 176, 122, 92, over ? '#ff6a4d' : '#f4f8fa', 'right', 700); word(c, 'km/h', 184, 150, 22, '#8fa6b8', 'left');
  const left = 24, bar = 208, at = (v: number) => left + (Math.min(p.scale, Math.max(0, v)) / p.scale) * bar;
  box(c, left, 196, bar, 14, '#26333f', 4); box(c, left, 196, Math.max(4, at(kmh) - left), 14, over ? '#e0412f' : '#3d95e8', 4);
  for (let v = 0; v <= p.scale; v += 20) { c.fillStyle = '#5d7182'; c.fillRect(at(v) - 1, 214, 2, 6); word(c, String(v), at(v), 230, 13, '#7d93a5'); }
  const l = at(s.limit); c.fillStyle = '#ffb21c'; c.beginPath(); c.moveTo(l, 194); c.lineTo(l - 8, 182); c.lineTo(l + 8, 182); c.fill();
  c.lineWidth = 5; c.strokeStyle = '#d8281e'; c.fillStyle = '#f6f6f2'; c.beginPath(); c.arc(52, 92, 25, 0, 7); c.fill(); c.stroke(); word(c, String(s.limit), 52, 93, 21, '#111', 'center', 700);
  word(c, stopped ? 'NØDBREMS' : t.notch > 0 ? 'KJØR' : t.notch < 0 ? 'BREMS' : t.doorsOpen ? 'DØRER ÅPNE' : '', 128, 70, 15, stopped ? '#ff5a48' : '#8fd0a0', 'center', 700);
  // The next stops, and how late the train is.
  box(c, 256, 54, 246, 196, '#111b24', 8);
  if (!trip) word(c, 'Ikke på linje', 379, 150, 22, '#7f9ab0');
  else {
    trip.stops.slice(0, 4).forEach((q, i) => { word(c, q.name, 268, 80 + i * 36, i ? 17 : 20, i ? '#b5c7d6' : '#fff', 'left', i ? 500 : 700, 170); word(c, `${Math.max(0, Math.round((q.at + Math.max(0, trip.late) - trip.time) / 60))} min`, 492, 80 + i * 36, 16, '#8fa6b8', 'right'); });
    const late = Math.round(trip.late / 60);
    box(c, 264, 222, 230, 22, late > 1 ? '#8e2a1f' : late < 0 ? '#7a5f12' : '#1d5c36', 4);
    word(c, late > 0 ? `${late} min for sen` : late < 0 ? `${-late} min for tidlig` : 'I rute', 379, 233, 15, '#fff', 'center', 700);
  }
  // The touch keys along the foot.
  for (let i = 0; i < 6; i++) { box(c, 10 + i * 83.5, 262, 75, 48, '#1b2833', 6); c.fillStyle = '#5f7486'; c.fillRect(30 + i * 83.5, 283, 35, 6); }
}
