/** Those who drive the other trams: who looks how, and how they greet. No graphics here. */
import type { Manner } from './greet';

export interface Person extends Manner {
  skin: string; hair: string; woman?: boolean;
  style: 'crop' | 'short' | 'bald' | 'ring' | 'bob' | 'tail' | 'bun' | 'curls';
  hat?: 'cap' | 'scarf'; hatColour?: string; glasses?: boolean; beard?: 'stubble' | 'full' | 'moustache';
  /** Metres taller than most, how broad (1 is most), and years. */ tall: number; wide: number; age: number;
  /** All in dark blue, with something bright yellow on it: a jacket with a yoke, a vest over a jumper, or a soft jacket with bands on the sleeves. */
  wear: 'jacket' | 'vest' | 'bands';
}

export const CAST: readonly Person[] = [
  { skin: '#e2ac8d', hair: '#4a3222', style: 'short', tall: 0.02, wide: 1, age: 38, wear: 'jacket', habit: 'raise', near: true },
  { skin: '#7a4a31', hair: '#16110f', style: 'crop', beard: 'full', tall: 0.03, wide: 1.06, age: 34, wear: 'bands', habit: 'eager', near: false },
  { skin: '#ecbd9f', hair: '#b98f55', woman: true, style: 'tail', tall: -0.02, wide: 0.9, age: 29, wear: 'bands', habit: 'eager', near: true },
  { skin: '#e6b193', hair: '#b9b6b1', style: 'ring', glasses: true, beard: 'moustache', tall: 0, wide: 1.14, age: 61, wear: 'vest', habit: 'fingers', near: true },
  { skin: '#b97f59', hair: '#1b1513', woman: true, style: 'bun', hat: 'scarf', hatColour: '#26324c', tall: -0.03, wide: 0.92, age: 36, wear: 'bands', habit: 'raise', near: false },
  { skin: '#dfa686', hair: '#6b4a30', style: 'short', hat: 'cap', beard: 'stubble', tall: 0.03, wide: 1.05, age: 45, wear: 'jacket', habit: 'fingers', near: true },
  { skin: '#e9b698', hair: '#8f8b86', woman: true, style: 'bob', glasses: true, tall: -0.02, wide: 1, age: 57, wear: 'jacket', habit: 'nod', near: true },
  { skin: '#5c3a29', hair: '#120e0d', style: 'bald', glasses: true, tall: 0.01, wide: 1.1, age: 50, wear: 'vest', habit: 'raise', near: true },
  { skin: '#c08a62', hair: '#17120f', style: 'short', beard: 'stubble', tall: 0, wide: 0.97, age: 31, wear: 'bands', habit: 'fingers', near: false },
  { skin: '#efc2a6', hair: '#8e4526', style: 'short', beard: 'full', tall: 0.04, wide: 1.08, age: 41, wear: 'jacket', habit: 'raise', near: true },
  { skin: '#6a402c', hair: '#15100e', woman: true, style: 'curls', tall: -0.01, wide: 0.96, age: 33, wear: 'vest', habit: 'eager', near: true },
  { skin: '#e0a98a', hair: '#d5d1ca', style: 'crop', tall: -0.01, wide: 1.12, age: 63, wear: 'jacket', habit: 'nod', near: false },
  { skin: '#e7b496', hair: '#33231a', woman: true, style: 'bob', tall: 0, wide: 0.95, age: 42, wear: 'bands', habit: 'raise', near: true },
  { skin: '#d7a07a', hair: '#1d1714', style: 'crop', glasses: true, tall: -0.02, wide: 0.95, age: 39, wear: 'vest', habit: 'nod', near: true },
  { skin: '#a96f4a', hair: '#4b4744', style: 'ring', beard: 'full', tall: 0, wide: 1.09, age: 55, wear: 'bands', habit: 'raise', near: false },
  { skin: '#edbfa3', hair: '#d3b277', style: 'short', tall: 0.04, wide: 0.98, age: 26, wear: 'vest', habit: 'eager', near: false },
  { skin: '#8a573a', hair: '#1a1412', woman: true, style: 'bun', hat: 'scarf', hatColour: '#5a2f3a', glasses: true, tall: -0.03, wide: 1, age: 47, wear: 'vest', habit: 'fingers', near: true },
  { skin: '#e5ae90', hair: '#5d5a57', woman: true, style: 'tail', hat: 'cap', tall: 0, wide: 1.03, age: 51, wear: 'jacket', habit: 'eager', near: true },
];

/** Who has the shift with this name. Always the same one, but for those already out at that moment. */
export function onDuty(shift: string, taken: (person: number) => boolean): number {
  let h = 2166136261;
  for (let i = 0; i < shift.length; i++) h = Math.imul(h ^ shift.charCodeAt(i), 16777619) >>> 0;
  for (let i = 0; i < CAST.length; i++) if (!taken((h + i * 5) % CAST.length)) return (h + i * 5) % CAST.length;
  return h % CAST.length;
}
