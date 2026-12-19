/**
 * Big Dipper, the record shop in Møllergata by Stortorvet: where it is and how it is laid out. Plain numbers, no three.js.
 *
 * Frame: u along the front, left to right for someone on the pavement looking at it; v into the house; y above the shop's
 * floor. Metres. In three.js terms x = u and z = -v inside a group that stands at ORIGIN and is turned by TURN.
 * tools/build-map.mjs cuts the terrain down to just below the floor.
 */
export const ORIGIN = { x: 969.2, y: 12.68, z: 538.6 };
const DU = 0.6273, DV = -0.7788; // along the front, in map directions (east, south)
/** For rotation.y. */
export const TURN = Math.atan2(-DV, DU);
export const toMap = (u: number, v: number) => ({ x: ORIGIN.x + DU * u + DV * v, z: ORIGIN.z + DV * u - DU * v });
export const toPlace = (x: number, z: number) => ({ u: DU * (x - ORIGIN.x) + DV * (z - ORIGIN.z), v: DV * (x - ORIGIN.x) - DU * (z - ORIGIN.z) });

/** The pavement at the door lies this far below the floor; it rises to the right. */
export const PAVEMENT = -0.14;
/** Outlines of the two houses as [u, v], counter-clockwise seen from above with v up. Green tiles and Big Dipper; white concrete. */
export const GREEN: [number, number][] = [[0, 0], [9.25, 0], [9.25, 26.65], [-1.9, 25.3], [-1.3, 18.3], [0, 18.3]];
export const WHITE: [number, number][] = [[9.25, 0], [40.95, 0], [40.05, 30.3], [9.25, 26.65]];
export const FLOORS = { green: 7, white: 6, ground: 4.5, upper: 3.35 };

/** Holes in the front of the shop: [u0, u1, y0, y1]. The rest of the ground floor is tiles. Measured off a photograph. */
export const WINDOW = [2.05, 4.4, 0.35, 3.2] as const;
/** The whole dark green door frame with its glass sides; DOOR is the way through it, with sliding leaves. */
export const PORCH = [5.36, 7.78, 0, 3.2] as const;
export const DOOR = [5.97, 7.17, 0, 2.55] as const;

/** Inside of the shop: free space between the walls. */
export const ROOM = { u0: 0.3, u1: 8.95, v0: 0.4, v1: 17, height: 3.5 };
/** Things on the floor that stop a person: [u0, v0, u1, v1, height]. */
export type Block = readonly [u0: number, v0: number, u1: number, v1: number, height: number];
export const FURNITURE = {
  display: [1.7, 0.4, 4.7, 1.35, 0.95], // steps with sleeves behind the window
  left: [0.3, 2.2, 0.95, 13.2, 0.95], // bins along the left wall, shelves with sleeves facing out above them
  right: [8.3, 2.0, 8.95, 10.6, 0.95],
  islandA: [2.75, 3.6, 3.95, 12.2, 0.95], // two rows of bins back to back
  islandB: [5.55, 3.6, 6.75, 9.4, 0.95],
  counter: [5.2, 12.1, 8.95, 12.8, 1.05], // the till, seen from the door
  listening: [0.3, 14.6, 2.6, 15.4, 0.9], // record player, amplifier and headphones
} satisfies Record<string, Block>;
/** The assistant stands behind the counter and looks towards the door (-v). */
export const CLERK = { u: 6.5, v: 13.45 };
/** Where the till is, on the counter. */
export const TILL = { u: 6.9, v: 12.45, y: 1.05 };

/** A bucket with a bouquet on the pavement, between the window and the door. */
export const BUCKET = { u: 4.92, v: -0.36, y: PAVEMENT - 0.015 };
/** Where the assistant puts flowers she is given: at her end of the counter, clear of the records and within her reach. */
export const VASE = { u: 5.98, v: 12.71, y: 1.05 };
/** Where she has moved them by the time she is given some more. */
export const OLDER = { u: 5.64, v: 12.7, y: 1.05 };

/** The way to the back office, a hole in the back wall of ROOM: [u0, u1, y0, y1]. Its leaf hangs on the u0 side and swings inwards. */
export const STAFF_DOOR = [4.52, 5.38, 0, 2.08] as const;
/** Inside of the office: free space between its walls. */
export const OFFICE = { u0: 3.4, u1: 6.9, v0: 17.2, v1: 20.3, height: 2.6 };
/** Middle of the boss's chair, seat at 0.46 m. Whoever sits there faces the door (-v) over the desk, whose top is at 0.75 m. */
export const BOSS = { u: 5.2, v: 19.2 };

export interface RecordInfo { id: number; artist: string; title: string; year: number; genre: string; /** Kroner. */ price: number }
