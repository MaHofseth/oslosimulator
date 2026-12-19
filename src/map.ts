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
  buildings: { p: number[]; o: number[][]; h: number; k: number; c?: string }[];
  /** Roads, areas and water that touch the chunk (repeated in every chunk they touch). x = zebra crossing. */
  roads: { t: 'r' | 'f' | 'x'; w: number; p: number[]; /** One way, in the order of the points. */ o?: 1 }[];
  /** w water, g grass or park, f forest, s sports or play, p paved. */
  areas: { t: 'w' | 'g' | 'f' | 's' | 'p'; p: number[]; o: number[][] }[];
  /** Sea polygons clipped to the chunk. */
  sea: number[][];
  trees: number[];
}
