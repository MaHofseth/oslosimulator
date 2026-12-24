import { TRAM, type Drive } from './tram';

/**
 * How the two older trams drive. Lengths, masses, room and driven wheels are the real ones (sporveismuseet.no, the makers' lists).
 * The rest is tuned for the game the way the SL18's is: some more power than the real tram had, and a top speed of 80 km/h as it was.
 * The heavy SL95 has a motor on every axle, so it pulls best on wet rails; the light SL79 picks up and brakes a little slower.
 */
export const SL95: Drive = {
  ...TRAM, length: 33.12, emptyMass: 64_980, capacity: 212,
  maxPower: 1_200_000, maxAccel: 1.55, jerk: 2.3, topSpeed: 80 / 3.6, drivenShare: 1,
};
export const SL79: Drive = {
  ...TRAM, length: 22.18, emptyMass: 32_800, capacity: 163,
  maxPower: 640_000, maxAccel: 1.4, maxBrake: 1.7, emergencyWheel: 2, farebremsWheel: 2.2, jerk: 2.4, topSpeed: 80 / 3.6, drivenShare: 2 / 3,
};
/**
 * The MX3000, Oslo's metro train (Siemens 2005-14), as one unit of three cars: 54.34 m, 98 t empty, 493 in all, twelve motors of
 * 140 kW on every axle, 1.27 m/s2 to pull away and 1.35 m/s2 of service brake (Wikipedia). It brakes on its motors back into the
 * line; only its middle car got rail brakes, later, so the emergency stop gets a third of theirs. Driving it on tram track at all is
 * the game's own idea, and so is a little more power than 1.68 MW, as for the trams. Its top speed is the 70 km/h it runs at.
 */
export const MX3000: Drive = {
  ...TRAM, length: 54.34, emptyMass: 98_000, capacity: 493,
  maxPower: 2_000_000, maxAccel: 1.25, maxBrake: 1.25, emergencyWheel: 1.5, farebremsWheel: 1.6, magneticBrake: 0.4, jerk: 1.4, topSpeed: 70 / 3.6, drivenShare: 1,
};
/** Between the noses of two MX3000 units coupled together: their couplers' heads, which meet. */
export const COUPLING = 0.3;
/**
 * Two MX3000 units coupled, six cars, as most of the metro's lines run them: twice the length (and the coupling), the mass, the
 * room and the power, so that it pulls and brakes just as one unit does. With twice the doors a stop takes half as long a person.
 */
export const MX6: Drive = { ...MX3000, length: 2 * MX3000.length + COUPLING, emptyMass: 2 * MX3000.emptyMass, capacity: 2 * MX3000.capacity, maxPower: 2 * MX3000.maxPower, boardTime: MX3000.boardTime / 2 };
/** An MX3000, of one unit or of two. */
export const isMX = (d: Drive): boolean => d === MX3000 || d === MX6;
/** Its cars: 3 a unit. */
export const carsOf = (d: Drive): 3 | 6 => (d === MX6 ? 6 : 3);
