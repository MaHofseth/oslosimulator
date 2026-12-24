/**
 * The metro's lines as the game runs them: no graphics and no imports, so that tools/voice.mjs can read it in Node.
 *
 * Stations each way as OSM's route relations list them (data/raw/metro/lines.json: 452520 and 2636244 for line 2, 453461 and
 * 2640903 for line 5), cut where the game's track ends for now; lines 2 and 3 are laid end to end.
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
// EAST: east of Tøyen (452520, 2636244 for line 2; 453207, 2635251 for line 3). Tøyen – Ellingsrudåsen about 19 minutes and Tøyen –
// Mortensrud 23 (en.wikipedia "Furuset Line": Ellingsrudåsen – Stortinget 23; "Østensjø Line": Mortensrud – Stortinget 27).
const COMMON_EAST = ['Ensjø', 'Helsfyr', 'Brynseng', 'Hellerud'];
const FURUSET = [...COMMON_EAST, 'Tveita', 'Haugerud', 'Trosterud', 'Lindeberg', 'Furuset', 'Ellingsrudåsen'];
const OSTENSJO = [...COMMON_EAST, 'Godlia', 'Skøyenåsen', 'Oppsal', 'Ulsrud', 'Bøler', 'Bogerud', 'Skullerud', 'Mortensrud'];
// End of EAST.

// WEST: west of Majorstuen (2636244 for line 2, 2635251 for line 3). Østerås – Majorstuen about 16 minutes and Kolsås – Stortinget 30
// (en.wikipedia "Kolsås Line"), with some 4 minutes from Majorstuen to Stortinget and 4 on to Tøyen.
const ROA = ['Østerås', 'Lijordet', 'Eiksmarka', 'Ekraveien', 'Røa', 'Hovseter', 'Holmen', 'Makrellbekken', 'Smestad', 'Borgen'];
const KOLSAS = ['Kolsås', 'Hauger', 'Gjettum', 'Avløs', 'Haslum', 'Gjønnes', 'Bekkestua', 'Ringstabekk', 'Jar', 'Bjørnsletta', 'Åsjordet', 'Ullernåsen', 'Montebello', 'Smestad', 'Borgen'];
// End of WEST.

// L14: line 1 from Frognerseteren down Holmenkollbanen through the shared tunnel to Bergkrystallen (2890636 and 451860; 6099199 and
// 6099200, the evening runs to Helsfyr, also call at Gulleråsen both ways, and so does the game), and line 4 from Bergkrystallen through
// the shared tunnel and round by Storo and Løren to Vestli (421527 and 2826133). Ruter runs line 1 to Bergkrystallen on weekdays only and
// to Helsfyr otherwise: the game runs it to Bergkrystallen throughout. Frognerseteren – Majorstuen about 23 minutes; Bergkrystallen –
// Stortinget 22 (en.wikipedia "Lambertseter Line"), Bergkrystallen – Brynseng 12; Majorstuen – Storo by the Ring about 9, and Storo – Vestli 20.
const HOLMENKOLL = [
  'Frognerseteren', 'Voksenkollen', 'Lillevann', 'Skogen', 'Voksenlia', 'Holmenkollen', 'Besserud', 'Midtstuen', 'Skådalen', 'Vettakollen', 'Gulleråsen',
  'Gråkammen', 'Slemdal', 'Ris', 'Gaustad', 'Vinderen', 'Steinerud', 'Frøen',
];
const LAMBERTSETER = ['Ensjø', 'Helsfyr', 'Brynseng', 'Høyenhall', 'Manglerud', 'Ryen', 'Brattlikollen', 'Karlsrud', 'Lambertseter', 'Munkelia', 'Bergkrystallen'];
const LOREN = ['Majorstuen', 'Blindern', 'Forskningsparken', 'Ullevål stadion', 'Nydalen', 'Storo', 'Sinsen', 'Løren', 'Økern', 'Risløkka', 'Vollebekk', 'Linderud', 'Veitvet', 'Rødtvet', 'Kalbakken', 'Ammerud', 'Grorud', 'Romsås', 'Rommen', 'Stovner', 'Vestli'];
// End of L14.

export const METRO_PLAN: MetroPlan[] = [
  // L14: line 1 (and line 4 after line 3).
  {
    id: '1', color: '#0073db', ends: 'Frognerseteren – Bergkrystallen',
    stations: [...HOLMENKOLL, ...TUNNEL.slice().reverse(), ...LAMBERTSETER],
    minutes: 23 + 5 + 22, every: [WEEKDAY, SATURDAY, SUNDAY], // Frognerseteren – Majorstuen, Majorstuen – Stortinget, Stortinget – Bergkrystallen
  },
  {
    id: '2', color: '#ec700c', ends: 'Østerås – Ellingsrudåsen',
    stations: [...ROA, ...[...TUNNEL].reverse(), ...FURUSET],
    minutes: 24 + 19, every: [WEEKDAY, SATURDAY, SUNDAY], // Østerås – Tøyen (WEST), Tøyen – Ellingsrudåsen
  },
  // EAST: line 3 east to Mortensrud; WEST: from Kolsås on Kolsåsbanen to Smestad, and with line 2 from there.
  {
    id: '3', color: '#b800f1', ends: 'Kolsås – Mortensrud',
    stations: [...KOLSAS, ...[...TUNNEL].reverse(), ...OSTENSJO],
    minutes: 34 + 23, every: [WEEKDAY, SATURDAY, SUNDAY], // Kolsås – Tøyen (WEST), Tøyen – Mortensrud
  },
  // L14: line 4.
  {
    id: '4', color: '#004a98', ends: 'Bergkrystallen – Vestli',
    stations: [...LAMBERTSETER.slice().reverse(), ...TUNNEL.slice(0, -1), ...LOREN],
    minutes: 22 + 5 + 9 + 20, every: [WEEKDAY, SATURDAY, SUNDAY], // Bergkrystallen – Stortinget, Stortinget – Majorstuen, Majorstuen – Storo, Storo – Vestli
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
