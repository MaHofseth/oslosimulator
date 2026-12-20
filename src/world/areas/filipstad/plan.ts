/**
 * E18 below the junction at Filipstad, in Framnestunnelen: down a ramp from each side, and 120 m between them with a wall in the middle. The line is
 * OpenStreetMap's, midway between the carriageways; the ramps and the land on top are Kartverket's dtm1, and the floor is drawn straight from one mouth to the other.
 */
export const FLOOR = [
  [-1209, 862.4, 2.6], [-1200, 865.3, 2.38], [-1192, 867.9, 2.12], [-1182, 871, 1.8], [-1173, 873.8, 1.48], [-1163, 876.8, 1.08], [-1153, 879.6, 0.62], [-1144, 882.1, 0.14], [-1134, 884.9, -0.35], [-1124, 887.5, -0.8], [-1115, 889.9, -1.33], [-1105, 892.5, -1.83], [-1095, 895, -2.3],
  [-1080, 898.8, -2.42], [-1035, 909.9, -2.46], [-990, 921.2, -2.4], [-976.6, 924.55, -2.22], [-969, 926.4, -1.86], [-959, 928.9, -1.27], [-950, 931.1, -0.69], [-940, 933.6, -0.05], [-930, 936, 0.52], [-921, 938.3, 1.07], [-911, 940.8, 1.55], [-901, 943.2, 1.9], [-895, 944.6, 2.08],
] as const;
/** How far off the middle the walls stand, inside and outside the tunnel. */
export const HALF = 11.9, INNER = 11.5;
/** Round the ramps, where no sidewalks are laid. */
export const NO_WALK = [[[-1210, 850], [-1173, 861], [-1096, 882], [-1094, 886], [-1085.8, 888], [-1090.2, 905.4], [-1096, 907], [-1140, 896.5], [-1208, 875]], [[-977, 912], [-921, 925.5], [-896, 931.5], [-893, 957.5], [-921, 951], [-978, 937.5], [-984.2, 931.9], [-979.8, 914.5]]] as const;
