/**
 * Formats written by tools/build-map.mjs. Local frame: metres, x = east, y = up, z = south.
 * Flat arrays are x,z pairs. This file is the contract between the map builder and the game.
 */

/** public/map/network.json: everything about the railway, loaded once at start. */
export interface NetworkData {
  /** Distance between consecutive edge samples is length / (samples - 1), close to 2 m. */
  edges: EdgeData[];
  /** Graph nodes: junctions, line ends and places where two edges meet. */
  nodes: { x: number; y: number; z: number }[];
  stops: StopSite[];
  lines: LineData[];
  depots: DepotData[];
  /** Tram signals. They govern travel in `dir` only. */
  signals: { edge: number; s: number; dir: 1 | -1 }[];
  /** Buildings with their own model in src/world/landmarks.ts, src/world/jernbanetorget.ts or src/world/areas/; left out of the world chunks. */
  landmarks?: { id: string; p: number[]; o: number[][]; h: number; /** Ground height at the site. */ y: number }[];
  /** 500 m world chunks that exist, as "i_j" keys. */
  chunks: string[];
  chunkSize: number;
  /** Wide streets besides the tracks (PLACES in tools/places.mjs): the line of each, and how many metres to each side the town is mapped. */
  places?: { reach: number; p: number[]; /** One of the lines that cover a part of town that is there all over, and no street. */ all?: 1 }[];
  /** Where wide streets go down into tunnels, six numbers each: see tools/mouths.mjs and src/world/mouths.ts. */
  mouths?: number[];
  /** Roads and paths over a cutting, each a bridge as wide as `w` along the line through x, z in the direction dx, dz (tools/metro.mjs, bridgesOver). */
  over?: { x: number; z: number; dx: number; dz: number; w: number }[];
}

/** A piece of track between two nodes. `dir` 1 means travel from a to b, -1 from b to a. */
export interface EdgeData {
  a: number;
  b: number;
  length: number;
  /** Evenly spaced centreline, first sample at node a, last at node b. */
  p: number[];
  /** Rail height per sample. */
  y: number[];
  /** Speed limits by distance from a; the first entry is at s = 0. km/h. */
  limits: { s: number; v: number }[];
  /** Normal running direction, 0 if used both ways. Driving against it is allowed. */
  way: 1 | -1 | 0;
  /** Lines that run here in service, e.g. ["11", "12"]. */
  lines: string[];
  depot?: DepotId;
  tunnel?: boolean;
  bridge?: boolean;
  /** Metro track, off the street: the metro's own (`third`), and Kolsåsbanen to Jar with the link to it from Øraker, where the game hangs the trams' wire. */
  metro?: boolean;
  /** The metro's own track (tools/metro.mjs): a third rail and no wire. Trams on their lines never come here. */
  third?: boolean;
  /** Samples, as pairs of first and last, where the scenery draws this track itself (see tools/metro.mjs). */
  own?: number[];
  /** Samples, as pairs of first and last, where the track lies in a cutting between walls (CUTTING in tools/metro.mjs, world/metro/cutting.ts). */
  cut?: number[];
  /** A crossover between two tracks in a cutting: the walls are theirs. */
  between?: boolean;
  /**
   * Edges a tram can physically continue onto at each end; anything else is a crossing or too sharp.
   * Ordered left to right as seen by a driver arriving at that end.
   */
  next: { a: Link[]; b: Link[] };
}
export interface Link { edge: number; dir: 1 | -1 }

/** One platform for one direction of travel. A named stop has at least two of these. */
export interface StopSite {
  id: number;
  name: string;
  edge: number;
  /** Trams travelling in this direction along the edge stop here. */
  dir: 1 | -1;
  /** Stopping marker for the FRONT of the tram, distance from node a. */
  s: number;
  /** Platform extent as distances from node a, from < to. Clamped to this edge. */
  from: number;
  to: number;
  /** Platform side seen in the direction of travel: 1 right, -1 left. */
  side: 1 | -1;
  /** Mapped platform outline if OSM has one (closed ring, or open line). */
  outline?: number[];
  shelter?: boolean;
  lines: string[];
  /** On the metro, where the scenery has the platform by hand (Majorstuen, Storo). */
  own?: boolean;
}

/** One line; `dirs` holds both directions. */
export interface LineData {
  id: string;
  dirs: { from: string; to: string; length: number; path: Link[]; /** Indices into stops, in order. */ stops: number[] }[];
}

export type DepotId = 'grefsen' | 'holtet';
export interface DepotData {
  id: DepotId;
  name: string;
  /** Where a tram waits, and the way it faces when leaving. The front of the tram is at s. */
  start: Link & { s: number };
  /** Depot edges. */
  tracks: number[];
  /** Site outline if mapped. */
  area?: number[];
  /** Depot halls and offices. These are left out of the world chunks, as src/world/depots.ts models them. */
  buildings: { p: number[]; o: number[][]; h: number; name?: string; /** Tracks run inside. */ hall: boolean }[];
}

/** public/map/chunks/{i}_{j}.json covers x in [i, i+1) * chunkSize, z in [j, j+1) * chunkSize. */
export interface ChunkData {
  /** Heights in cm on a (n+1) x (n+1) grid covering the chunk edge to edge, row by row (z outer, x inner). */
  terrain: { n: number; h: number[] };
  /** Whole buildings, in the chunk of their first point. k: 0 home, 1 office/public, 2 shed. */
  buildings: {
    p: number[]; o: number[][]; h: number; k: number; c?: string;
    /** Kind of front, see FRONTS in src/world/houses/fronts.ts; without it as size and `k` suggest. */
    f?: number;
    /** Ground floor: 1 without shops, 2 with, else by the place; `gc` is its colour. */
    g?: 1 | 2; gc?: string;
    /** Metres the roof rises over the eaves at `h`, sloping on all sides or (`rs`) with a ridge along the house (1) or across it (2), and its colour. */
    r?: number; rs?: 1 | 2; rc?: string;
    /** Balconies at every nth bay, their colour, and the compass bearing of the walls that have them. */
    b?: [number, string, number?];
    /** What stands on the roof: 1 dome, 2 spire, 3 box such as a chimney, 4 gable with steps; then place, width, height, colour, the compass bearing it faces, and metres from the eaves up to its foot. */
    t?: [number, number, number, number, number, string, number?, number?][];
  }[];
  /** Roads, areas and water that touch the chunk (repeated in every chunk they touch). x = zebra crossing. */
  roads: { t: 'r' | 'f' | 'x'; w: number; p: number[]; /** One way, in the order of the points. */ o?: 1; /** A crossing without stripes. */ u?: 1; /** A street with kerbs all the same, though it is narrower than 5.5 m. */ k?: 1; /** Where the lanes are if not as usual: metres to the right of the middle for those who drive along the points, and for those who come towards them. */ l?: number[][]; /** Of stone setts. */ q?: 1 }[];
  /** Streets in a cutting or a tunnel below those of `roads`: for traffic only, as their cutting is drawn by hand. */
  low?: { t: 'r'; w: number; p: number[]; o?: 1 }[];
  /** Paint on the streets, as far as the lanes are mapped. Each piece is in the one chunk its middle lies in. */
  marks?: {
    /** Lines between lanes and between directions: both ends of each stroke. */
    white?: number[]; yellow?: number[];
    /** Stop lines at traffic lights, from end to end. */
    stops?: number[];
    /** Lines between a bike lane and the rest of the street: both ends, how wide the lane is, below nought without red asphalt, and 1 if it lies to the right of the line, else -1. */
    bikes?: number[];
    /** Place, direction of driving, and where it points: 1 left, 2 ahead, 4 right, added up. */
    arrows?: number[];
    /** Words on the street: place, direction of driving, and what it says. */
    letters?: [x: number, z: number, dx: number, dz: number, text: string][];
    /** Between two parked cars: a place on the side of the traffic, the way along the street with the kerb to its right, and metres to the kerb. */
    bays?: number[];
  };
  /** w water, g grass or park, f forest, s sports or play, p paved. */
  areas: { t: 'w' | 'g' | 'f' | 's' | 'p'; p: number[]; o: number[][] }[];
  /** Sea polygons clipped to the chunk. */
  sea: number[][];
  trees: number[];
  /** Trees in gardens, three numbers each: the place, and how high it is in metres, below nought for a spruce. Where there are any, none are made up. */
  garden?: number[];
  /** 1: the trees of the woods within 60 m of the tracks are in `garden`, too. */
  groves?: 1;
  /** Hedges between a street and the gardens beside it, so many metres high; or (`k`) 1 a wall, 2 a picket fence, 3 a fence of boards, and what colour it has. */
  hedges?: { p: number[]; h: number; k?: 1 | 2 | 3; c?: string }[];
}
