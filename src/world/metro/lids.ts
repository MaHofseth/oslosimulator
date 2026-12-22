/**
 * Houses that stand over the metro's track where it goes into a short tunnel, so that the track passes under them: at Røa, where Røabanen
 * runs under Vækerøveien and the houses by Røa senter, at Økern under the office block west of the station, and at Hasle by the portal
 * east of the station. Outlines and heights as the map has them (public/map/chunks: OpenStreetMap, ODbL); the chunk worker leaves them
 * out (areas/own.ts), and structures.ts stands them on the lid of the tunnel with a portal in the wall under them. No graphics.
 */

export interface Lid {
  name: string;
  /** The outline, x and z pairs, as the map's building has it. */
  p: readonly number[];
  /** Height, and kind as in the map: 0 a dwelling, 1 offices. */
  h: number; k: 0 | 1;
  /** A spot well inside the outline, by which the chunk worker knows the house. */
  spot: readonly [number, number];
}

export const LIDS: readonly Lid[] = [
  { name: 'Over the portal east of Hasle', h: 15, k: 0, spot: [3657, -629.1], p: [3645.5, -635.6, 3654.9, -642.1, 3667.5, -624.1, 3658.1, -617.5] },
  {
    name: 'The office block over the line west of Økern', h: 15, k: 1, spot: [4256.7, -1055.4],
    p: [4261.7, -1088, 4257.8, -1088.2, 4256.3, -1086.6, 4254.9, -1088, 4252.8, -1086, 4250.4, -1083.7, 4251.8, -1082.4, 4250.3, -1080.9, 4250.3, -1076.9, 4183.9, -1077.1, 4183.7, -1045.8, 4214.6, -1046.1,
      4214.6, -1049.7, 4214.6, -1052.1, 4220.1, -1052.1, 4223.4, -1052.1, 4225.5, -1052.1, 4225.5, -1049.2, 4225.4, -1034.4, 4225.9, -1033.9, 4297.8, -1033.7, 4298.5, -1034.2, 4298.6, -1052.2, 4298.6, -1052.4,
      4298, -1052.4, 4298.2, -1059.8, 4309.1, -1060.6, 4318.5, -1061.3, 4312.6, -1086.9, 4307.6, -1085.6, 4303.1, -1084.5, 4302.2, -1087.9, 4302.3, -1087.9, 4302.4, -1089.6, 4301.1, -1089.6, 4300.8, -1089.5,
      4300.6, -1089.1, 4300.5, -1088.7, 4300.6, -1088.3, 4300.8, -1088, 4300.6, -1088, 4299.8, -1088.9, 4298.2, -1088.9, 4298.2, -1093.7, 4316.2, -1093.6, 4316.8, -1094.3, 4316.9, -1142.3, 4316.3, -1142.9,
      4298.2, -1142.9, 4297.6, -1142.2, 4297.5, -1137.1, 4292.3, -1137.1, 4292.3, -1127.3, 4281.6, -1118.2, 4280.8, -1118.2, 4280.6, -1076.6, 4261.6, -1076.5],
  },
  { name: 'Over the east portal of the tunnel at Røa, by the platforms', h: 15, k: 0, spot: [-4731.4, -3162.9], p: [-4740.7, -3154.9, -4740.9, -3154, -4729.9, -3151.4, -4723.8, -3167.3, -4729.7, -3169.8, -4726.2, -3181, -4732.4, -3182.4, -4733.1, -3179.5, -4739, -3154.5] },
  { name: 'Flats over the tunnel at Røa', h: 7.8, k: 0, spot: [-4742.1, -3166.7], p: [-4733.1, -3179.5, -4744.4, -3182.2, -4749.4, -3161, -4750, -3161.1, -4750.6, -3158.5, -4750.2, -3158.4, -4750.5, -3157.2, -4740.7, -3154.9, -4739, -3154.5] },
  {
    name: 'Offices over the west portal at Røa', h: 7.8, k: 1, spot: [-4781.5, -3206.9],
    p: [-4773.1, -3218.9, -4772.5, -3221.1, -4777.4, -3222.3, -4777.4, -3222.5, -4781.4, -3223.4, -4782, -3221, -4787.6, -3222.4, -4789.6, -3213.8, -4795.5, -3208.6, -4791.8, -3204.7, -4792.7, -3200.6, -4789.2,
      -3198.1, -4792.8, -3182.4, -4777.2, -3178.7, -4767.9, -3217.7],
  },
];

/** For areas/own.ts: the houses above, by their spots. */
export const OWN: readonly (readonly [number, number])[] = LIDS.map((l) => l.spot);
