/**
 * Houses that stand over the metro's track where it goes into a short tunnel, so that the track passes under them: at Røa, where Røabanen
 * runs under Vækerøveien and the houses by Røa senter, at Økern under the office block west of the station, at Hasle by the portal east of
 * the station, and in the east at Oppsal, Bogerud, Skullerud, Tveita and Trosterud. Outlines and heights as the map has them
 * (public/map/chunks: OpenStreetMap, ODbL); the chunk worker leaves them out (areas/own.ts), and structures.ts stands them on the lid of the
 * tunnel with a portal in the wall under them. No graphics.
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
  // WEST: Kolsåsbanen goes into its short tunnel under Bekkestua's centre west of the station.
  {
    name: 'Offices over the east portal at Bekkestua', h: 15, k: 1, spot: [-7815, 262],
    p: [-7807.8, 281.8, -7807.1, 282.3, -7807.4, 282.5, -7798.8, 289.8, -7801.8, 293.2, -7796.4, 297.8, -7793.1, 293.9, -7794.3, 292.8, -7793.5, 293, -7791.7, 293, -7790.8, 292.7, -7789.7, 292.2, -7788.5, 291.3, -7787.6, 290.3, -7786.3, 288.1, -7785.9, 287, -7785.7, 285, -7789.3, 258.9, -7789.4, 258.5, -7789.7, 257.8, -7791.9, 256, -7790.8, 254.7, -7793.7, 252.2, -7792.2, 250.6, -7821.6, 225.2, -7836.8, 243, -7839, 241.1, -7837.9, 239.8, -7850, 229.3, -7858.2, 238.5, -7846, 249, -7844.1, 246.8, -7841.8, 248.7, -7843.8, 251.1],
  },
  // EAST: the kiosk on the lid that carries Olaf Helsets vei over the north end of Skullerud's platforms, and the south wing of Trosterud
  // senter, which stands over the platforms of Trosterud where the line goes into its tunnel to Haugerud (lidded in tools/eastmetro.mjs).
  { name: 'The kiosk over the track at Skullerud', h: 4, k: 1, spot: [6265, 5830], p: [6273.1, 5821.4, 6258.8, 5819.7, 6256.6, 5838.5, 6270.9, 5840.2] },
  {
    name: 'Trosterud senter over the platforms at Trosterud', h: 12, k: 1, spot: [7690, -972],
    p: [7649.8, -949, 7678.8, -955.8, 7678.1, -958.8, 7732.1, -971.5, 7728.3, -987.3, 7694.8, -979.4, 7694.1, -982.6, 7629.8, -967.5, 7630.6, -964, 7620.2, -961.6, 7623.9, -946, 7649.1, -952],
  },
  // EAST: the kiosks over the tunnels' mouths by the platforms of Oppsal and Bogerud, and the works over the west mouth of the tunnel to Tveita.
  { name: 'The kiosk over the portal at Oppsal', h: 4, k: 1, spot: [6293.6, 2886.7], p: [6285.6, 2887.3, 6294, 2894.8, 6305.4, 2882.1, 6300, 2877.2, 6301.2, 2875.9, 6298.2, 2873.2, 6296.1, 2875.6, 6291.1, 2881, 6289.2, 2883.1] },
  { name: 'The kiosk over the portal at Bogerud', h: 4, k: 1, spot: [6374.2, 4773.6], p: [6382.5, 4766.1, 6368.3, 4764.1, 6365.7, 4782.7, 6379.9, 4784.7] },
  {
    name: 'The works over the west portal of the tunnel to Tveita', h: 12, k: 1, spot: [6550.1, 334.1],
    p: [6517.2, 311.5, 6516.9, 311.8, 6535.3, 328.1, 6536.6, 326.7, 6540.4, 330.1, 6513.1, 360.8, 6519.7, 366.5, 6514.8, 372, 6518.8, 375.6, 6523.7, 370.1, 6528.3, 374.2, 6564.7, 333.3, 6549.5, 319.8,
      6549.7, 319.6, 6527.5, 299.9, 6526, 301.6, 6523.8, 299.6, 6515, 309.6],
  },
  // L14: Lambertseterbanen goes into its tunnel to Bergkrystallen at Rabben under the corner of a block of flats.
  { name: 'Flats over the west portal of the tunnel at Rabben', h: 15, k: 0, spot: [4756, 5592], p: [4759.8, 5582, 4759.6, 5580, 4759.4, 5578.3, 4750, 5581.6, 4750.7, 5583.4, 4751.5, 5585.5, 4747.3, 5587.2, 4753.1, 5603, 4762.1, 5599.8] },
  // Grorudbanen's station halls at Ammerud and Rommen, one storey high over the end of the platforms (OSM: a kiosk, and `Rommen stasjon`).
  { name: 'The station hall over the track at Ammerud', h: 4, k: 1, spot: [8011, -4393], p: [8012.9, -4405.4, 7998.8, -4393.2, 8008.1, -4382.4, 8009.2, -4383.3, 8016.7, -4389.9, 8022.3, -4394.7, 8018.9, -4398.6, 8016.3, -4401.5] },
  { name: 'The station hall over the track at Rommen', h: 4, k: 1, spot: [10097, -4867], p: [10105, -4858.7, 10107.8, -4872.4, 10088, -4876.4, 10085.5, -4864, 10085.2, -4862.7, 10100.3, -4859.6] },
];

/** For areas/own.ts: the houses above, by their spots. */
export const OWN: readonly (readonly [number, number])[] = LIDS.map((l) => l.spot);
