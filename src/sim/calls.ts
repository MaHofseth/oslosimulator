/**
 * What the loudspeakers say, and when: no sound and no graphics.
 *
 * Ruter's trams (from 2012) and trains (from September 2014) sound a chime and say the name of the stop, and nothing more: the chime took the
 * place of "Neste stasjon er" (NRK, 12 February 2013; dittOslo, 20 September 2014). On board the metro one is also warned of the gap, on
 * line 1 among others (Journalen, OsloMet, September 2023). Outside, the trains (from 2019) and the new trams tell those who wait which line it is
 * and where it goes (Ruter, "Tilgjengelighet om bord"). No source has the exact words for the last stop and for outside, nor how long
 * before the stop it is said: those are guesses.
 */
import type { NetworkData } from '../map';
import { lineVoice, voiceFile, type Phrase } from '../voicefile';

/** A recording, and the seconds of quiet before it. */
export interface Piece { file: string; gap: number }
const phrase = (file: Phrase, gap: number): Piece => ({ file, gap });

/** On board, before a stop. `metro`: a station of the metro's own; `gap`: its platform curves away from the doors. */
export const nextStop = (name: string, { last = false, metro = false, gap = false } = {}): Piece[] => [
  { file: voiceFile(name), gap: 0 },
  ...(last ? [phrase(metro ? 'siste-stasjon.m4a' : 'siste-holdeplass.m4a', 0.45)] : []),
  ...(gap ? [phrase('avstand.m4a', 0.9)] : []),
];
/** To those on the platform, once the doors have opened with their own chime. */
export const thisIs = (line: string, to: string): Piece[] => [{ file: lineVoice(line), gap: 1.6 }, { file: voiceFile(to), gap: 0.2 }];
/** On the platforms at Majorstuen, where the crowd is told to spread out (Avisa Oslo, 22 May 2025), in words of our own. */
export const CROWDED = 'Majorstuen', SPREAD: Piece[] = [phrase('hele-plattformen.m4a', 0)];

/** Seconds from the chime until the train stands, braking as one does, so many m/s², and the least time from the chime until the brakes go on. */
export const TRAM = 14, METRO = 20, BRAKES = 1.2, BEFORE_BRAKES = 3;
/** Harder than this, m/s², nobody brakes for a stop: whoever still comes so fast is going past, and it is not called. */
const HARDEST = 2.6;
/** Whether it is time to call the stop so many metres ahead. */
export function due(toStop: number, v: number, metro: boolean): boolean {
  if (toStop <= 0 || v < 0.5 || (v * v) / (2 * toStop) > HARDEST) return false;
  const braking = (v * v) / (2 * BRAKES);
  return toStop <= Math.max(v * (metro ? METRO : TRAM) - braking, braking + v * BEFORE_BRAKES);
}

/** A metro car is 18 m long and straight: where the track curves, its middle or its ends stand this far from the platform, m. */
const CAR = 18, WIDE = 0.15;
/** The metro's stops where the gap is so wide that one is warned of it, by id. */
export function wideGaps(net: Pick<NetworkData, 'stops' | 'edges'>): Set<number> {
  const out = new Set<number>();
  for (const s of net.stops) {
    const e = net.edges[s.edge];
    if (!e?.third) continue;
    const n = e.p.length / 2;
    const at = (d: number): [number, number] => {
      for (let i = 1, l = 0; ; i++) {
        const dx = e.p[2 * i] - e.p[2 * i - 2], dz = e.p[2 * i + 1] - e.p[2 * i - 1], h = Math.hypot(dx, dz);
        if (l + h >= d || i >= n - 1) { const k = h ? (d - l) / h : 0; return [e.p[2 * i - 2] + dx * k, e.p[2 * i - 1] + dz * k]; }
        l += h;
      }
    };
    for (let c = s.from + CAR / 2; c <= s.to - CAR / 2; c += 3) {
      const [ax, az] = at(c - CAR / 2), [mx, mz] = at(c), [bx, bz] = at(c + CAR / 2), long = Math.hypot(bx - ax, bz - az);
      if (long && Math.abs((bx - ax) * (mz - az) - (bz - az) * (mx - ax)) / long >= WIDE) { out.add(s.id); break; }
    }
  }
  return out;
}
