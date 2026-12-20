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
