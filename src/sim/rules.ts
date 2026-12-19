/**
 * Where the rules for suburban lines (forstadsbane) apply; everywhere else it is street tramway (sporvei).
 * From Sporveien's route descriptions, D02421 version 13.00, in local metres:
 * - Lilleaker line: Øraker to the roundabout at Thune.
 * - Sinsen: Kjelsåsveien to Sinsenterrassen.
 * - Ekeberg line: the start of Kongsveien to Ljabru.
 * The level crossings at Vækerøveien and Holtet are street tramway too, but too short to have speed signs of their own.
 */
export function suburban(x: number, z: number): boolean {
  return x < -2340 || (x > 2700 && z > -2535 && z < -1795) || z > 1805;
}
