/**
 * Den norske Amerikalinjes hovedkontor at Jernbanetorget 2, now the hotel Amerikalinjen: Andreas Bjercke and Georg Eliassen,
 * 1916 to 1919. The south wall of the square, between it and Fred. Olsens gate. Its outline is the map's (way 112195499), with
 * the light well at the back left out; the heights are read off photographs taken from the square.
 */

/** Corners in map metres, round from Fred. Olsens gate: the west front, the cut corner, the long front on the square with the door in its middle, the other cut corner, the east front, and the back. */
export const OUTLINE: readonly (readonly [number, number])[] = [[1180.4, 877.9], [1190.5, 856], [1198.5, 853.3], [1224.4, 865.2], [1227, 872.8], [1219.2, 890.2], [1192.9, 884.1]];
/** The ground along the fronts, which rises a little to the back. */
export const GROUND = 2.52;
/** Floor heights above the ground: the shops, the three floors behind tall granite pilasters, the red floor over the main cornice, the balustrade and the attic in the roof, the top of the roof. */
export const LEVELS = { shops: 4.8, order: 15.2, red: 18.9, attic: 22.1, ridge: 29.6 };
/** A spot inside the map's own house, which the chunks leave out. */
export const OWN: readonly (readonly [number, number])[] = [[1210, 866]];
