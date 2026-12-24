/** The look of a stop that has its own design. All sizes in metres. */
export interface Design {
  /** One glass shelter in the middle of the platform: its length, the deepest its roof may be, and post spacing. */
  length: number; roof: number; bay: number;
  glass: string; ribs: string; steel: string;
  /** Distance between the steel portals that carry wires and climbing plants before and after the shelter. */
  portals: number;
  /** Lamp post height. */
  lamp: number;
}

/**
 * Stops with their own design, by name. Every other stop gets one of the shelters below.
 *
 * Bjørvika (Dronning Eufemias gate): taken from photos on Wikimedia Commons from 2014 to 2022. One long shelter of
 * striped orange glass on each platform, with light grey posts, grey portals with climbers and a railing along the street.
 * Sizes are estimated from the photos.
 */
export const DESIGNS: Record<string, Design> = {
  Bjørvika: { length: 10.6, roof: 2.2, bay: 1.06, glass: '#ff7200', ribs: '#ff7d12', steel: '#a3a8aa', portals: 3, lamp: 8 },
};

/**
 * Oslo's shelters, as photos on Wikimedia Commons show them:
 * steel: grey portal along the platform with a glass roof hung below it. The usual one in town.
 * wing: round columns and a white roof that rises towards the track, with a board under it. Frogner, Vika, Ullevål.
 * dark: the older one, charcoal with chamfered front and yellow corner posts. `blue` is the same in blue.
 * pillar: flat white roof carried by an information pillar, on the rebuilt Lilleaker line.
 * modern: frosted panels, lit posters and a black totem, from 2020 on.
 * hut: the red wooden house of the Ekeberg line. `shed` is the one of masonry with a lean-to roof at Ekebergparken. Which
 * platform there has what is in ekeberg.ts.
 */
export type Look = 'steel' | 'wing' | 'dark' | 'blue' | 'pillar' | 'modern' | 'hut' | 'shed';
interface Size {
  along: number;
  /** Depth of the roof, if there is room, and how much of it lies behind the back wall. */
  roof: number; behind: number;
  /** How far the end walls reach from the back wall towards the track. */
  ends: number;
}
export const SHELTERS: Record<Look, Size> = {
  steel: { along: 4.5, roof: 2.4, behind: 0.6, ends: 1.15 },
  wing: { along: 6.2, roof: 2.5, behind: 0.45, ends: 0.1 },
  dark: { along: 3.7, roof: 1.5, behind: 0.05, ends: 1.2 },
  blue: { along: 4.2, roof: 1.5, behind: 0.05, ends: 1.2 },
  pillar: { along: 4.4, roof: 1.6, behind: 0.05, ends: 0.55 },
  modern: { along: 5.4, roof: 2.1, behind: 0.25, ends: 1.2 },
  hut: { along: 5.1, roof: 3.2, behind: 0.34, ends: 2.52 },
  shed: { along: 5.4, roof: 3.1, behind: 0.15, ends: 2.4 },
};

const list = <T extends string>(names: Record<T, string>): Map<string, T> => new Map(Object.entries<string>(names).flatMap(([k, v]) => v.split(', ').map((n) => [n, k as T] as const)));
/** Every stop not named here has steel shelters. */
const LOOKS = list<Look>({
  steel: '',
  wing: 'Vigelandsparken, Frogner stadion, Frogner plass, Kontraskjæret, Aker brygge, Ruseløkka, Ullevål sykehus, Universitetet Blindern, Forskningsparken, Gaustadalléen, John Colletts plass, Adamstuen, Bislett',
  dark: 'Nobels gate, Skarpsno, Skillebekk, Solli, Thune, Lille Frogner allé, Niels Juels gate, Doktor Smiths vei, Glads vei, Grefsenplatået, Grefsen stadion, Kjelsåsalleen, Kjelsås, Lakkegata skole, Sinsenterrassen, Briskeby, Rosenborg, Ullern',
  blue: 'Elisenberg, Grefsen stasjon, Sinsenkrysset, Rosenhoff, Disen, Tinghuset',
  pillar: 'Skøyen, Hoff, Abbediengen, Furulund, Sollerud, Lilleaker, Øraker',
  modern: 'Middelalderparken, Storgata, Nybrua',
  hut: 'Ljabru, Sæter, Bråten, Kastellet, Sørli, Holtet, Sportsplassen, Jomfrubråten',
  shed: 'Ekebergparken',
});
export const look = (name: string): Look => LOOKS.get(name) ?? 'steel';
/** Stops that have shelters although the map has none. */
export const SHELTERED = new Set(['Jar', 'Bekkestua', 'Gaustadalléen', 'Sinsenterrassen', 'Disen']);

/** Where a house wall stands closer to the track than the platform would reach: metres from the track's centreline. */
export const WALLS: Record<string, number> = { Tinghuset: 3.6, 'Oslo Hospital': 3.85, 'Biermanns gate': 4.4, Rosenborg: 3.3, Stortorvet: 5.2, 'Niels Juels gate': 4.8 };

/** Stops where every platform has a letter. */
export const LETTERED = new Set(['Jernbanetorget', 'Stortorvet', 'Storgata', 'Nybrua', 'Middelalderparken']);

/** Surfaces. `warn` is the tactile strip along the edge, `gap` its distance from the kerb. */
export interface Floor { paving: string; slabs: boolean; kerb: string; kerbWidth: number; warn: 'studs' | 'ribs' | 'line'; strip: string; width: number; gap: number }
const FLOORS = {
  /** Warm granite with a dark cast strip: the squares and streets in the centre. */
  granite: { paving: '#b3a898', slabs: true, kerb: '#c2bcb0', kerbWidth: 0.34, warn: 'ribs', strip: '#45423f', width: 0.34, gap: 0 },
  /** Asphalt with a pale granite kerb and pale studs: Grünerløkka and Torshov. */
  street: { paving: '#767471', slabs: false, kerb: '#cdcac2', kerbWidth: 0.36, warn: 'studs', strip: '#bcbab4', width: 0.34, gap: 0.34 },
  /** Grey concrete pavers with a dark ribbed strip. */
  pavers: { paving: '#a19f9b', slabs: true, kerb: '#d3d0c8', kerbWidth: 0.36, warn: 'ribs', strip: '#5d6064', width: 0.34, gap: 0 },
  /** Asphalt, broad concrete kerb and a yellow line: lines on their own track outside town. */
  suburb: { paving: '#7d7c7b', slabs: false, kerb: '#d8d5cc', kerbWidth: 0.42, warn: 'line', strip: '#e2b422', width: 0.1, gap: 0.06 },
  /** Asphalt with a white concrete kerb and pale studs right behind it: the Ekeberg line since it was rebuilt. */
  garden: { paving: '#6f6f70', slabs: false, kerb: '#d5d3ca', kerbWidth: 0.38, warn: 'studs', strip: '#b7b4aa', width: 0.36, gap: 0 },
  quay: { paving: '#c3c1bb', slabs: true, kerb: '#cfccc4', kerbWidth: 0.3, warn: 'ribs', strip: '#5a5c5e', width: 0.34, gap: 0.2 },
} satisfies Record<string, Floor>;
const GROUND = list<keyof typeof FLOORS>({
  granite: 'Jernbanetorget, Nationaltheatret, Stortorvet, Øvre Slottsgate, Dronningens gate, Tinghuset, Tullinløkka, Bogstadveien, Majorstuen, Storgata, Nybrua, Middelalderparken, Aker brygge, Kontraskjæret',
  garden: 'Sportsplassen, Holtet, Sørli, Kastellet, Bråten, Sæter, Ljabru',
  quay: 'Bjørvika', street: '', pavers: '', suburb: '',
});
export const floor = (name: string): Floor => {
  const l = look(name);
  return FLOORS[GROUND.get(name) ?? (l === 'steel' ? 'street' : l === 'hut' || l === 'shed' || l === 'pillar' ? 'suburb' : 'pavers')];
};

/** Platforms between the track and a road or a slope have a railing along the back: galvanised, or painted dark green. */
const RAILS = list<'plain' | 'green'>({
  plain: 'Jernbanetorget, Vigelandsparken, Frogner stadion, Frogner plass, Ullevål sykehus, Heimdalsgata, Carl Berners plass, Middelalderparken, Sollerud, Kontraskjæret, Gaustadalléen, Grefsen stadion',
  green: 'Nationaltheatret, Storo, Solli, Skarpsno, Skillebekk, Adamstuen, Sinsenkrysset, Sinsenterrassen, Rosenhoff, Thune, Skøyen, Kastellet, Bråten, Sørli',
});
export const railing = (name: string): string | undefined => { const r = RAILS.get(name); return r && (r === 'green' ? '#3f5550' : '#8f979b'); };

/** Where the platform is too short for the rear door of an SL18, and to where the trams there go. */
export const SHORT: [stop: string, to?: string][] = [['Ekebergparken'], ['Ullevål sykehus', 'Grefsen stasjon'], ['Welhavens gate', 'Gaustadalléen'], ['Tinghuset', 'Gaustadalléen']];
