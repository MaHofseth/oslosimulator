import type { Spot } from './kit';

/**
 * Grønland: the square over the T-bane, the shops along Grønland, and up Grønlandsleiret the church, Politihuset and Botsfengselet.
 * Every place here is OpenStreetMap's, as data/raw/tiles and the map's chunks have it; heights of the houses are the map's.
 */
/** What it covers, x0, z0, x1, z1: from the river to the prison. */
export const BOX = [1630, 530, 2500, 1080] as const;
export const MIDDLE = [2060, 800] as const;
/** The map's houses drawn here instead, each by a spot inside its outline (chunk 4_1). */
export const POLITIHUSET: Spot = [2400, 866], KIRKE: Spot = [2222, 822], FENGSEL: Spot = [2441, 995];
export const OWN: readonly Spot[] = [POLITIHUSET, KIRKE, FENGSEL];

/**
 * Grønland kirke along its own axis: from the north-east corner of the nave, (ux, uz) runs south along it and the right hand points west.
 * The nave is 37 m long and 21 m wide; the tower stands before its north end, 10 m square. Found from the outline (way 111376996).
 */
export const CHURCH = { o: [2224.9, 805.1] as Spot, ux: 0.3798, uz: 0.9251, nave: [0, 37, 0, 21], tower: [-10.3, -0.1, 4.9, 15.1] } as const;

/** Middle lines of the pavements of Grønland (ways 1098578100 and the one opposite), and of Grønlands torg (480507002): where the shops are, and where people walk. */
export const WALKS: readonly (readonly Spot[])[] = [
  [[1757.9, 576.2], [1773.5, 581.1], [1838.6, 602.6], [1844.9, 605.7], [1873.9, 615.5]],
  [[1753, 591], [1830.9, 617.6], [1859.3, 627.3]], // short of the corner of the station house, where there are stalls
  [[1866.5, 648.3], [1874.7, 650.3], [1922.2, 664.2], [1931.9, 667.5]],
];
/** How far to each side of those lines people walk. */
export const ROOM = [0.7, 0.7, 4] as const;
/** The way down to the T-bane, in the front of the station house towards the square (undergrounds/gronland/): the stairs (way 333872004) go west under it. The stalls keep clear of it. */
export const ENTRANCE = { corner: [1861, 658.8] as Spot, along: [1870.2, 631.3] as Spot, at: 11.6, wide: 4.4 } as const;
/** The river through Vaterlandsparken, where a railing runs along it: the water's edge between these heights of z. */
export const RIVER = { x: [1630, 1700], z: [575, 700] } as const;
