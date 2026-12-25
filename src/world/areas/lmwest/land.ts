import { LAND, HALF, REACH, STAND, along, bowl } from './shape';
import { KOLLEN as K } from './plan';

/**
 * The land round Holmenkollbakken. The map knows one height every 10 m, smoothed, which fills the bowl of the hill by up to eight metres; here are the
 * survey's (Kartverket's terrain model of 1 m), in decimetres above the sea: a row for every 10 m down the hill from U0, and in it one for every
 * 10 m across from 80 m left of the slope to 80 m right of it.
 */
const U0 = 60, STEP = 10, WIDE = 80, ACROSS = 17;
const HEIGHTS = [
  3501, 3535, 3552, 3550, 3562, 3658, 3696, 3695, 3665, 3647, 3627, 3620, 3611, 3596, 3587, 3579, 3579,
  3499, 3511, 3549, 3551, 3553, 3620, 3685, 3683, 3672, 3666, 3637, 3619, 3606, 3595, 3586, 3576, 3569,
  3503, 3491, 3557, 3553, 3557, 3615, 3637, 3663, 3664, 3648, 3635, 3623, 3604, 3590, 3592, 3581, 3570,
  3494, 3485, 3565, 3588, 3597, 3590, 3588, 3614, 3636, 3655, 3631, 3593, 3588, 3587, 3584, 3573, 3568,
  3488, 3514, 3478, 3576, 3597, 3587, 3607, 3633, 3663, 3646, 3606, 3589, 3589, 3560, 3552, 3539, 3543,
  3485, 3520, 3474, 3484, 3579, 3570, 3596, 3701, 3702, 3701, 3586, 3580, 3558, 3530, 3517, 3519, 3510,
  3455, 3482, 3524, 3526, 3524, 3551, 3604, 3679, 3680, 3678, 3540, 3524, 3510, 3507, 3503, 3504, 3493,
  3410, 3460, 3484, 3524, 3525, 3525, 3642, 3646, 3643, 3647, 3483, 3472, 3471, 3472, 3477, 3478, 3477,
  3355, 3424, 3474, 3483, 3524, 3521, 3600, 3600, 3598, 3602, 3600, 3470, 3466, 3456, 3448, 3440, 3434,
  3352, 3383, 3431, 3483, 3484, 3484, 3548, 3547, 3549, 3544, 3547, 3482, 3480, 3456, 3447, 3440, 3428,
  3347, 3356, 3409, 3468, 3483, 3484, 3482, 3486, 3485, 3488, 3483, 3485, 3480, 3476, 3432, 3394, 3369,
  3330, 3341, 3394, 3444, 3463, 3440, 3407, 3426, 3424, 3424, 3405, 3444, 3475, 3454, 3399, 3344, 3330,
  3312, 3324, 3363, 3410, 3417, 3378, 3346, 3351, 3356, 3354, 3340, 3380, 3409, 3413, 3372, 3323, 3290,
  3295, 3291, 3330, 3362, 3353, 3310, 3276, 3285, 3283, 3282, 3279, 3313, 3357, 3367, 3339, 3291, 3253,
  3278, 3275, 3289, 3306, 3288, 3255, 3212, 3213, 3210, 3211, 3215, 3251, 3291, 3310, 3290, 3257, 3217,
  3269, 3265, 3243, 3250, 3221, 3185, 3151, 3140, 3142, 3147, 3145, 3188, 3223, 3262, 3235, 3213, 3205,
  3268, 3261, 3220, 3210, 3154, 3120, 3085, 3081, 3082, 3079, 3086, 3114, 3155, 3208, 3204, 3202, 3202,
  3264, 3250, 3241, 3184, 3141, 3065, 3035, 3026, 3024, 3028, 3037, 3063, 3140, 3187, 3199, 3202, 3203,
  3265, 3243, 3206, 3172, 3126, 3075, 3024, 2987, 2983, 2986, 3016, 3081, 3130, 3168, 3201, 3204, 3204,
  3267, 3242, 3205, 3161, 3110, 3064, 3011, 2954, 2955, 2955, 3021, 3069, 3118, 3152, 3201, 3207, 3207,
  3269, 3242, 3204, 3156, 3106, 3056, 3008, 2934, 2935, 2934, 2994, 3058, 3108, 3150, 3202, 3209, 3210,
  3270, 3241, 3204, 3158, 3108, 3055, 3005, 2925, 2925, 2924, 2991, 3058, 3092, 3153, 3202, 3212, 3212,
  3272, 3241, 3204, 3160, 3111, 3064, 3015, 2924, 2924, 2923, 3001, 3062, 3126, 3158, 3204, 3215, 3214,
  3275, 3240, 3208, 3172, 3128, 3076, 3027, 2933, 2932, 2933, 3010, 3071, 3125, 3173, 3208, 3218, 3216,
  3278, 3241, 3216, 3184, 3140, 3095, 3052, 2954, 2952, 2954, 3040, 3092, 3135, 3189, 3211, 3220, 3219,
  3284, 3241, 3223, 3204, 3160, 3121, 3080, 2988, 2990, 2987, 3073, 3125, 3163, 3203, 3216, 3223, 3221,
  3292, 3256, 3231, 3211, 3187, 3152, 3113, 3031, 3029, 3028, 3126, 3146, 3196, 3211, 3220, 3225, 3223,
  3297, 3278, 3239, 3221, 3208, 3183, 3144, 3072, 3070, 3075, 3145, 3188, 3209, 3217, 3229, 3227, 3225,
  3302, 3239, 3240, 3230, 3217, 3203, 3180, 3107, 3114, 3111, 3180, 3206, 3217, 3226, 3232, 3229, 3239,
  3309, 3300, 3242, 3238, 3225, 3216, 3202, 3150, 3152, 3154, 3204, 3217, 3227, 3237, 3235, 3240, 3254,
  3317, 3284, 3252, 3242, 3233, 3225, 3214, 3202, 3193, 3204, 3216, 3227, 3234, 3239, 3244, 3252, 3270,
  3296, 3283, 3273, 3266, 3244, 3237, 3229, 3222, 3220, 3225, 3230, 3238, 3240, 3241, 3243, 3256, 3256,
  3289, 3281, 3276, 3269, 3265, 3255, 3240, 3240, 3240, 3239, 3240, 3241, 3241, 3241, 3240, 3244, 3246,
  3299, 3278, 3273, 3270, 3267, 3263, 3260, 3255, 3250, 3243, 3241, 3240, 3238, 3237, 3234, 3229, 3237,
];
const ROWS = HEIGHTS.length / ACROSS, clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const survey = (u: number, v: number): number => {
  const a = clamp((u - U0) / STEP, 0, ROWS - 1.001), b = clamp((WIDE - v) / STEP, 0, ACROSS - 1.001), i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, k = i * ACROSS + j; // to the right is -v
  return ((HEIGHTS[k] * (1 - g) + HEIGHTS[k + 1] * g) * (1 - f) + (HEIGHTS[k + ACROSS] * (1 - g) + HEIGHTS[k + ACROSS + 1] * g) * f) / 10;
};
/** The lowest that the model lies at a spot: the slope, the stands, and the square that is open under the knoll, where the survey has the knoll itself. */
function under(u: number, v: number): number | undefined {
  const w = Math.abs(v);
  if (u > 95 && u < 157 && w < 28) { const f = (v + 28) / 56; return survey(u, 28) * f + survey(u, -28) * (1 - f); }
  if (u >= 157 && u < 374 && w < HALF(u) + 1) return LAND(u);
  if (u >= 157 && u < 241 && w < REACH(u)) return STAND(u, w);
  const y = bowl(u, v); if (y !== undefined || u < 157 || u > 374 || w > HALF(u) + 8) return y;
  return LAND(u) + (w - HALF(u)) * 0.25; // a strip of grass between the boards and the lowest row
}
/** How far to the side the survey counts in full: past the square and the stands the map's own smooth land is the better one, as steep banks between so few heights stand up in points. */
const SIDE = along([[60, 40], [150, 42], [170, 60], [200, 66], [370, 66]]);
/** The land there by the survey and under the model, or undefined where the map's stands. `mine` is how much of it counts, from 0 at the edge to 1. */
export function hillside(x: number, z: number): { y: number; mine: number } | undefined {
  const dx = x - K.x, dz = z - K.z, u = dx * K.ux + dz * K.uz, v = dx * K.uz - dz * K.ux;
  const mine = Math.min(1, (u - U0) / 15, (U0 + (ROWS - 1) * STEP - u) / 15, (SIDE(u) + 14 - Math.abs(v)) / 14); if (mine <= 0) return undefined;
  // A corner of the map's grid pulls up the land for up to fourteen metres round it, so it has to be as low as the lowest of the model there.
  let low = Infinity; for (const a of [-14, -7, 0, 7, 14]) for (const b of [-14, -7, 0, 7, 14]) low = Math.min(low, (under(u + a, v + b) ?? Infinity) - 0.45);
  const is = survey(u, v); return { y: under(u, v) !== undefined ? low : Math.min(is, Math.max(low, is - 3)), mine };
}
/** Puts it into the heights of a square of the map as that is loaded (terrain.ts). */
export function bowlOut(h: Float32Array, n: number, x0: number, z0: number, size: number): void {
  if (x0 > K.x + 420 || x0 + size < K.x - 60 || z0 > K.z + 320 || z0 + size < K.z - 120) return;
  for (let b = 0, k = 0; b <= n; b++) for (let a = 0; a <= n; a++, k++) { const s = hillside(x0 + (a / n) * size, z0 + (b / n) * size); if (s) h[k] += (s.y - h[k]) * s.mine; }
}
