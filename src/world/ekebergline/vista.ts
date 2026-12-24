import * as THREE from 'three';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { noise } from '../landmarks/builder';
import { REACH_UNIFORM } from '../../reach';

/** Metres above the sea, two signs each in base 36, from Kartverket's model of the ground: rows from north to south, the upper part of each square. */
interface Table { x: number; z: number; step: number; wide: number; h: number[] }
const table = (x: number, z: number, step: number, wide: number, s: string): Table => ({ x, z, step, wide, h: s.match(/../g)!.map((v) => parseInt(v, 36)) });
/** The islands off the town: Hovedøya, Lindøya, Nakkholmen, Bleikøya, Gressholmen, Ormøya, Malmøya and Ulvøya. */
const ISLANDS = table(-2400, 1700, 125, 33,
  '0o0p0l010a0a0402000000000000000000000000000000000303030000000005030m0i0e0a080d070000000000000000000000000000000000000302000000050602' +
  '0q0j060408030000000000000000000000000000000000000000000000000400030o0e07030000000000000000000000000000000000000000000000000000000008' +
  '0c0a0100020000000000000000000000000000000402010000000000000000030f070200030000000000000000000000000000060l0f090000000000000000000314' +
  '05010100000000000000000000000000000a0i0i0f0400000c0p000000000303110000000000000000000000000000000000010c0h0701030c0r0z0000000000020b' +
  '00000000000000000000000000000000000003080a0b0i0p0q000000000000020300000000000000000000000000080802000000020c0g0f08000000000000000202' +
  '0000000000010000000000030h0i0e02010000080c0b040000000000000000000000000005050400000000010b0l0i03020000000000000000000009020300000000' +
  '00000008080800000001090d0h04060300000000000000000c0h0800000000000300000006030500000007080403040407000000000000060f0h0700000000030404' +
  '000000000006000000020300000007000000000000000401000000030003040404000000000001000000010000000000000000040000000000000000030303030302' +
  '000000000000000000000000000000000i0f010000000000000000000000000000000000000000000000000000000b000i0g07000000000000000000000000000000' +
  '000000000000000000000000040203050301000000000000000000000000000000000000000000000000000000040002000004000000000000000000000000000000' +
  '000000000000000000000000000201050l0j0400000000000000000000000000000000000000000000000000000001070e0q02000000000000000000000000000000' +
  '000000000000000000000000000001000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000' +
  '00000000000000000000000000000000000000000000000000000000000000000k000000000000000000000000000000000000000000000000000000000000000003' +
  '0000000000000000000000000000000d0m0c00000000000000000000000000010400000000000000000000000000030k0u0h04000000000000000000000000000f11' +
  '000000000000000000000000000d0h050404000000000000000000000000000s150000000000000000000000000008010203060h06000000000000000000000a0p0t' +
  '000000000000000000000000000000030h0n030000000000000000000000000g0t0000000000000000000000000000000d0k0000000000000000000000000000000m' +
  '00000000000000000000000000000000000000000000000000000000000000000o00000000000000000000000000000000000000000000000000000000050003010j' +
  '00000000000000000000000000000000000000000000000000000b0e0303050y0y00000000000000000000000000000502000000000000000000080h0e000415180y');
/** Nesodden, Bygdøy, Fornebu, the town and the hills behind it up to Holmenkollen. */
const SHORES = table(-13000, -11000, 500, 31,
  'd9b7as7g6j6q6k676b6c5i4w4j4r4i5x6x9dadav9t908f827h7h9za9bjb39ybtby977j7t7e83888n9i896k5c4z4f4l5s7m9oajapaqa79c8m7k8c9ka69p8u' +
  'avb48y9ob19x9c9l9qaca67w6k5t4o4d5c6u9daeb4bxcabha28j7m7e8m7v6ob59z8baiasafa3aaa3ata68y6t6a4r4o6o8fahb4brc0d4cna88q8g7c666b59' +
  'c3ab9l9wa4a7aob69i9s99837l7k4i4o6qagbbbbcbclcic09x8i8l8a5w5n4xbwajakawaxa59s9x9maia47u807q4k4x7qbdc6cic6cgcmb59a858i8e5v4p4c' +
  'auarayc1c0bibbah9aamau7w7o784r4f7jabbrdxdrc2cjao937m857y664a459o9da0cccmbybdbdap929i7i6h5l4853728wcjeddvcxbhat8x797376624c45' +
  '9m8l83b9bwb9a7aual9q7t675d4o4n5e6z94cedldecub3b2916t636e5v4t4f967l6jambcaxae978t8m7j564n4647586nb4dbdickbialb78x6t555z5x5c4v' +
  '8c6s6ca5b2aub6aq8k776x6h5f45414r5yajcwczbi9x97b48t6f555v5y5q4v7v6u6d87b0apaxb39h6m656i6p4n43424w89ahb9a3817t9n7y6e565q61615e' +
  '656u6i7f8l8x8u967r62685x69524d4g4r678a9o95726o7y6t5w515n5r5v5i4i5e5d6m7p6s5x6n665a5v5e545a4g464k4o6e7v7r5y5l6m5r4x4x4t505c51' +
  '3i494k6g876t5k5y5i4o4j4v494h443v45474o5c564a4w4x4q4l453f3l4g3u3t3e3y647m715s4z58593u474343443u424a453u3n3l444a3t3l2y2w353631' +
  '4d3l3w7b877l6f58424k373h4a4e3z4042403u3j3c3g3m332z2x2q312v2q2k543c4i69827z795n2y373o4f484b3j3o3z4d3y3j2x2r2q2h2l2j2n2p2a2g2g' +
  '4j4k6k6l6i6v7q562q3a3n3x3p383d3e3i4w413i291v1v201y252f242420213c4p8x9b7i5a4q4a2r303334383a302m354h382a1g181e1l1l1m1y22231i1q' +
  '2n4f8c9i7e3a3o3g2x2u2o2l35322f232i2l1y1e0r0u161d1a1j1n1u1v0x152447818e4q2t332j2z2k222f2j282a1k1s1z1s0q0a0j0r0y131g181a1b0j0p' +
  '1r377o7q31352l2h2q221v241y1v1q1212190x0d05080c0r0z140x0p0v0c0e1i233k4c3b3e2h221x1k1p1u1q1g1u0s0h0j06060d0h0a0b0l0n0k0c0f0708' +
  '1c1g1y333b2m1n1n1j1k1a1g190u0r0s0t00040c0n0r0i000303030b050405101o1z2q2l1i1k141d120z100m0j0h0j0d00000n0o0n0j0100000007030209' +
  '15272a1z1a140v0z11120p0n040e0i0e000000020k0j07000000000000052n1q111j0o0z150l0k0p0o0m05060d0h0a000000000504010000000c0h000f3e' +
  '1c0t0g080r07020g0p0a0003090a0c0800000000000003000a04020402012n191i1o0f010701080200010103060e0d000000000000010103030003020308' +
  '1w1f190401050002000000000d0603010000000000000000010600000000021v0d0e0c09000206000104060j09060000000000000000000002000000010c' +
  '0k0m0p0f0k0c00020u0u090e010000000000000000000000000b0000000e010n0f0k0q0m08000o130p09000000000000000g010000000000060000000n03' +
  '0t120d0k0l040k0a0o0h08000000000000001i140000000000000000040q020g0m080l0j0l090003080000000000000000241y0r00000000000000000000' +
  '050200000d0d0301000003000000000000012f2i1f000000000001000000000g0000010306010200040a0000000000000e2b2b1v06000000000000000000' +
  '0o000000010100000000000000000000031z2p2b1u1506000000000000000000000000000000000000000000000000043x3c2x201t0x0000000000000000' +
  '0j0f03000000000000000000000000002q4d4i362q2h1j00000000000000000n00000000000000000000000000000042515045332s1p0000000000000000' +
  '040e06000000000000000000000000114j555f4a3c302e000000000000000h0000000000000000000000000000003b525e554d3j332k0000000000000x2e' +
  '00000000000000000000000001001y3s504u4l4o45332b0300000000001m2o00000000000000000000000000013b3m43484m4d3h322b0c000000000h2g2m' +
  '00000000000000000000000000023s353m443v3k2x2w2e0e000000001x2b2j05000000000000000000000000393q2z464c453n3c2y2h1l000000042z2v2j' +
  '0i0200000000000000000000002w2v38504x433x41362s1u000000183d3i2q110000000000000000000000002g2s3p4z4s444h4m3p2z1s0000001x3e3a2o' +
  '1b0100000000000000000000042s3a483w3u433r4d3s2w1n000000203c392x');
/** The towers of the town, as one sees them from the hillside: the middle, length and width, the ground and how high they are, and their colour. */
export const TOWERS: readonly (readonly [x: number, z: number, long: number, wide: number, ground: number, high: number, css: string])[] = [
  [1545, 690, 30, 24, 4, 117, '#8fa3b0'], [1471, 772, 52, 26, 4, 111, '#6d747a'], [318, 705, 84, 30, 4, 34, '#8a5a48'], [290, 722, 20, 34, 4, 66, '#8a5a48'], [346, 722, 20, 34, 4, 66, '#8a5a48'], [1654, 1113, 22, 70, 3, 67, '#7d8890'], [1689, 1127, 20, 66, 3, 64, '#b9c2c8'], [1620, 1095, 18, 66, 3, 46, '#59616a'],
  [1727, 1143, 20, 70, 3, 71, '#a7855f'], [1751, 1151, 18, 72, 3, 51, '#d8d8d4'], [1772, 1158, 20, 76, 3, 56, '#6b6259'], [1807, 1171, 26, 84, 3, 64, '#8b9298'], [1841, 1185, 22, 84, 3, 56, '#e2e0da'], [849, 351, 60, 40, 12, 59, '#b9bec0'], [869, 307, 60, 30, 14, 59, '#9aa2a6'], [1367, 647, 90, 60, 4, 47, '#a3a8a8'],
  [1019, 295, 60, 30, 14, 50, '#c9c6bd'], [1190, 164, 25, 43, 12, 46, '#9b938a'], [1290, 593, 40, 40, 8, 50, '#8d8f8e'], [917, 1012, 12, 12, 10, 43, '#8a5a48'], [1444, -513, 24, 40, 12, 58, '#c9c6bd'], [2005, 89, 24, 30, 10, 46, '#b0a490'],
];
/** Where it is seen from: the line from Middelalderparken up to Ljabru. */
const FROM = { x: 2500, z: 3800, reach: 4600, north: 900 };

/** One mesh of all that lies on the other side of the water. */
export function far(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], css = new THREE.Color(), green = [new THREE.Color('#2c4529'), new THREE.Color('#4b6636')], grey = new THREE.Color('#8f8c80');
  for (const t of [ISLANDS, SHORES]) {
    const first = pos.length / 3, deep = t.h.length / t.wide, isles = t === ISLANDS;
    for (let j = 0; j < deep; j++) for (let i = 0; i < t.wide; i++) {
      const x = t.x + i * t.step, z = t.z + j * t.step, h = t.h[j * t.wide + i], r = noise(i * 3.1 + j * 17.7);
      css.lerpColors(green[0], green[1], noise(i * 7.7 + j * 2.3)); if (!isles && x > -6500 && x < 3000 && z < 1200 && h < 170) css.lerp(grey, 0.35 + r * 0.4); // the town
      pos.push(x, h > 2 ? h + 5 + r * 8 : h - 2, z); col.push(css.r, css.g, css.b); // trees, or houses, stand on it
      // The land of the table with the larger squares is left out where the islands are, and where the map has land of its own.
      const own = !isles && ((x > -2900 && x < 1700 && z > 1300 && z < 6200) || (x >= 1000 && z > 800));
      const a = j * t.wide + i, high = i < t.wide - 1 && j < deep - 1 && Math.max(h, t.h[a + 1], t.h[a + t.wide], t.h[a + t.wide + 1]) > 3;
      if (high && !own) idx.push(first + a, first + a + t.wide, first + a + 1, first + a + 1, first + a + t.wide, first + a + t.wide + 1);
    }
  }
  for (const [x, z, long, wide, ground, high, tone] of TOWERS) {
    css.set(tone); const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + (a * long) / 2, z + (b * wide) / 2]);
    for (let i = 0; i < 5; i++) { // four walls and the roof, each with corners of its own so that they are lit by themselves
      const first = pos.length / 3, [p, q] = [c[i % 4], c[(i + 1) % 4]]; pos.push(...(i < 4 ? [p[0], ground + high, p[1], q[0], ground + high, q[1], q[0], ground, q[1], p[0], ground, p[1]] : c.flatMap(([u, v]) => [u, ground + high, v])));
      for (let k = 0; k < 4; k++) col.push(css.r, css.g, css.b); idx.push(first, first + 2, first + 1, first, first + 3, first + 2);
    }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3)).setIndex(idx); g.computeVertexNormals(); return g;
}

/**
 * The view over the fjord from the hillside at Ekeberg: the islands, Nesodden, Bygdøy, and the towers of the town before the hills in the north-west.
 * They lie beyond where the fog hides the land of the map, so, like Grefsenkollen (areas/north/hill.ts), each point is drawn in its own direction but
 * no further off than where that land ends, with a haze of its own. One mesh, and only in clear weather, as rain and snow hide it.
 */
export class Vista implements Area {
  readonly group = new THREE.Group();
  readonly solids: THREE.Object3D[] = [];
  private mesh?: THREE.Mesh;
  private weather: Weather = 'clear';

  private make(): THREE.Mesh {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, forceSinglePass: true });
    mat.onBeforeCompile = (s) => {
      s.uniforms.drawReach = REACH_UNIFORM; // as much further off as the world is drawn
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFar; varying float vHigh; uniform float drawReach;')
        .replace('#include <project_vertex>', `#include <project_vertex>
          vFar = length(mvPosition.xyz); vHigh = position.y;
          float near = 900. * drawReach;
          if (vFar > near) { mvPosition.xyz *= (near + 80. * drawReach * (1. - exp((near - vFar) / 4000.))) / vFar; gl_Position = projectionMatrix * mvPosition; }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFar; varying float vHigh; uniform float drawReach;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vHigh < 1. || vFar < 900. * drawReach) discard;')
        .replace('#include <fog_fragment>', `#ifdef USE_FOG
          vec3 airColor = airSky(normalize(vAir));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(airColor, airColor * airColor, airLinear), max(1. - smoothstep(900. * drawReach, 900. * drawReach + 1500., vFar), mix(.5, .86, smoothstep(1000., 12000., vFar))));
        #endif`);
    };
    mat.customProgramCacheKey = () => 'ekeberg-vista';
    const mesh = new THREE.Mesh(far(), mat); mesh.name = 'ekeberg-vista'; mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false; // what is drawn lies near the camera, not where the land is
    this.group.add(mesh); return mesh;
  }

  setWeather(w: Weather): void { this.weather = w; }
  update(camera: THREE.Vector3): void {
    const seen = this.weather === 'clear' && camera.z > FROM.north && camera.y > 9 && Math.hypot(camera.x - FROM.x, camera.z - FROM.z) < FROM.reach;
    if (seen) this.mesh ??= this.make();
    if (this.mesh) this.mesh.visible = seen;
  }
}
