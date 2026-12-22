/**
 * The metro's lines as the game runs them: no graphics and no imports, so that tools/voice.mjs can read it in Node.
 *
 * Stations each way as OSM's route relations list them (data/raw/metro/lines.json: 452520 and 2636244 for line 2, 453461 and
 * 2640903 for line 5), cut where the game's track ends for now: line 2 runs Ekraveien – Tøyen of Østerås – Ellingsrudåsen.
 * Running times and frequencies are Ruter's, roughly, from public sources (en.wikipedia "Røa Line", "Grorud Line" and
 * "Sognsvann Line"; Ruter's news): each line every 15 minutes through the day, every 30 early and late, Østerås – Majorstuen 16
 * minutes, Vestli – Stortinget 27 and Tøyen – Vestli 23. Night trains at weekends are left out.
 */
export interface MetroPlan {
  id: string;
  /** Ruter's colour for the line. */
  color: string;
  /** Where the line runs in real life. */
  ends: string;
  /** Its stations from one end to the other, as far as they are laid, by the names of the game's stops. A name may come twice (the Ring). */
  stations: string[];
  /** Minutes from the first station to the last, about, as Ruter runs it; the game's own track decides where it is slower. */
  minutes: number;
  /** Minutes between trains by the hour of the day (from 4 to 28, past midnight), for weekdays, Saturdays and Sundays. */
  every: [from: number, to: number, minutes: number][][];
}

const WEEKDAY: [number, number, number][] = [[5.5, 6.5, 30], [6.5, 23.5, 15], [23.5, 24.75, 30]];
const SATURDAY: [number, number, number][] = [[6, 9, 30], [9, 23.5, 15], [23.5, 24.75, 30]];
const SUNDAY: [number, number, number][] = [[7, 10, 30], [10, 23.5, 15], [23.5, 24.75, 30]];

const RING = ['Majorstuen', 'Blindern', 'Forskningsparken', 'Ullevål stadion', 'Nydalen', 'Storo', 'Sinsen', 'Carl Berners plass'];
const TUNNEL = ['Tøyen', 'Grønland', 'Jernbanetorget', 'Stortinget', 'Nationaltheatret', 'Majorstuen'];

export const METRO_PLAN: MetroPlan[] = [
  {
    id: '2', color: '#ec700c', ends: 'Østerås – Ellingsrudåsen',
    stations: ['Ekraveien', 'Røa', 'Hovseter', 'Holmen', 'Makrellbekken', 'Smestad', 'Borgen', ...[...TUNNEL].reverse()],
    minutes: 21, every: [WEEKDAY, SATURDAY, SUNDAY],
  },
  {
    id: '5', color: '#32aa35', ends: 'Vestli – Sognsvann',
    stations: [
      'Vestli', 'Stovner', 'Rommen', 'Romsås', 'Grorud', 'Ammerud', 'Kalbakken', 'Rødtvet', 'Veitvet', 'Linderud', 'Vollebekk', 'Risløkka', 'Økern', 'Hasle',
      'Carl Berners plass', ...TUNNEL, ...RING.slice(1), ...TUNNEL, 'Blindern', 'Forskningsparken', 'Ullevål stadion', 'Berg', 'Tåsen', 'Østhorn', 'Holstein', 'Kringsjå', 'Sognsvann',
    ],
    minutes: 68, every: [WEEKDAY, SATURDAY, SUNDAY],
  },
];

/** The stations where a metro line ends, either way, as far as it is laid. */
export const metroEnds = (): string[] => [...new Set(METRO_PLAN.flatMap((l) => [l.stations[0], l.stations.at(-1)!]))];
