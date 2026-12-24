import * as THREE from 'three';
import type { Weather } from '../../../sim/tram';
import { noise } from '../../landmarks/builder';
import { REACH_UNIFORM } from '../../../reach';

/** Metres above the sea every 125 m, two signs each in base 36, from Kartverket's model of the ground: rows from north to south. */
const STEP = 125, WEST = 2500, NORTH = -8500, WIDE = 30;
const HEIGHTS = (
  '4d4g4f4845444648464b4p4v535h5x6d6k6z7l86858a8e8e8p91998o7j7w4a4e4c464444474a464a4n4s4z5a5q686k6v7h7z7z80868e8s998v7w7m8i' +
  '454a494544444649474c4o4t4x545j606g6v7d7p7t858c8j8x8z817j8a974546464645444547454a4k4p4x575i5v696m6y7a7n848e8j8q897e7j8r9d' +
  '454545464544444544484f4l4x5a5j5r616b6n777o7z878b857k737o8u93454545454544454444464c4i4s555e5i5t6b6x7j7v7w82837p7772808w8p' +
  '45454545454545444444464f4o4w57595l69707r807z887t7c727i8f8t8j45444545454545444444454a4k4p4x545e656z7s84857w79727g838l8n8u' +
  '44444545444544444444454h4s4r4w51585w6p7j877u7g727e868c8k8m9f45444544444545444444464o525356565a606w7i7m7b77787y8k8p878l9q' +
  '45454544444545454444454n5a5f5e585j6c6w747573757i878l8i7x8e9d454545444445454544444a5862695r5d5k616h727e79797m838g8g7z838v' +
  '4545454545454545474c4j5l6c6g5u5n63686q7f7w7t7n7u818c8h8a818e44444545454545454d4o4s5r6a615v6e6k6m7b7q8a8f888d8f8b8m8q847v' +
  '44444545444545484k4v505s686h6m7b797g848a8i8p8k8l8e878j8r897j464444444445474i4z5e5j5x6n75787o7q848e8e8f8k8n8n8f86888h8e7w' +
  '464444444445464m585t5w646q797e7i7q858e88898e8m8i8c87868a8k8j464444444445454g545u606a6u747d7d7l7y8684888g8o8d88898a8g8u8v' +
  '494544444445454c545v606d6w7d7k7i7u8283898f8p8u8j8d8j8p90968x4a4544444445454c59605y6g787y837u868c8b8o8t959d978z999b9i9b8s' +
  '4b4745444445454c5c635x6h7e888h86888i8f8t929i9w9w9ta19y9r9b8g4c4845444444444c5d61606b7a838g8e868e8c8l979sa19za5a7a29n9285' +
  '4d4946454646454a545s5z5y6u7q8b8f888a8b8g9e9r9n9l9t9u9b8z8q7z4i4d4a4a4e4d494a4y5o65626n808s8r8h8a8e8d929c959a9v9k8w8p8a7r' +
  '4h4b4b4b4b4c484d525v6e6s778o9i9c8r868a878k8z919i9u978q8f7u7j4b43434342484c4h515v6i737m8p9m9q978c85858g8y959m9j8z8l877h7a' +
  '483y4045484d4i4m525v6i6y808e989n9j8s8d868k8z969i948m8c7s7872433x444c4e4h4m4m4y5u6g70858f8v9i9m918g8f8o8m8w968v8g837r7h76' +
  '3z41494f4j4m4q4p4t5m6c6x7v8d8o959g9d8l8j8x8i8l8r8v8s8j8c857v3z45484d4i4p4z4x4w59636o7k898p8u909b8p8c8n8a8d8i939a98938s8b' +
  '3y454a4f4i4o4z4z4x505r6m7k8j8y8y8r8y8i80847w818b969i9k9i948s42474f4m4o4q4w4v4u4x5n6t839b9n9a908t8b7t7o7j7n7u8q969f9n978r' +
  '4b4d4l4r4u4u4x4y4u4v5b6p8c9pa99x9o8u877o7h7b777d8b8q969r9a8n4k4n4r4v4w4w4y514y4x546e8b9ma4a09x927z767d7j726z7z8e969s9f8m' +
  '4x4z4x4x4y4y4y5050515662879k9wa09n8q7n6n737k706p7p86929n9b8g4y4z4z5051524z5154575e5u7t9a9l9r9687776c6i746q6l7e7v8r968u7z' +
  '4n4s4z5253515051545b5i607m8x989a8n7l6q695y6h6d6h717m8e8j8a784b4f4o4z52515152555c5l607h8m8v8s86796k665r5w5y676p7g7y7x7e6i' +
  '3w3x454j4u505254565b5l5x737y8c867t786j605m5i5j5v6i797g766f633h3l3u464g4q4v4y50555f5v6h787q7n7h756n5z5k5b5b5k696x6u6f615s' +
  '36393j3u424d4j4i4l4v555n696n6w70706s6k5y5k59595g626j6b68625u2z343d3m3t4149484e4o4t5d5x656c6k6h6b665r5k5a595l666a686m6p6j' +
  '2x353b3h3m3t4141474f4j515b5j5u5y5v5u5p5i5e56585m6460696o6r6l2y33373d3h3p3v3v3z464b4q545b5b5c5e5e5a595754555g5u5t636e6g68'
).match(/../g)!.map((s) => parseInt(s, 36));
/** The wood begins here; below it stand the houses. And how far off the hill can be seen at all. */
const WOOD = 202, REACH = 4200;

/** Height of the hills at any place in the table. */
export function hill(x: number, z: number): number {
  const u = Math.max(0, Math.min(WIDE - 1.001, (x - WEST) / STEP)), v = Math.max(0, Math.min(HEIGHTS.length / WIDE - 1.001, (z - NORTH) / STEP)), i = Math.floor(u), j = Math.floor(v), q = (a: number, b: number): number => HEIGHTS[(j + b) * WIDE + i + a], s = u - i, t = v - j;
  return (q(0, 0) * (1 - s) + q(1, 0) * s) * (1 - t) + (q(0, 1) * (1 - s) + q(1, 1) * s) * t;
}

/**
 * Grefsenkollen and the edge of the forest behind it, which close the view everywhere north of Storo. They lie far beyond where the fog hides the
 * town and the camera stops seeing, so each point is drawn in its own direction but no further off than the last houses, in the order it has in
 * truth, and with a haze of its own; what is nearer than that is land of the map. Only in clear weather: in rain and snow the clouds hang down over them.
 */
export function ridge(): { mesh: THREE.Mesh; update(camera: THREE.Vector3, w: Weather): void } {
  const step = STEP / 2, n = WIDE * 2 - 1, m = (HEIGHTS.length / WIDE) * 2 - 1, pos: number[] = [], col: number[] = [], idx: number[] = [], css = new THREE.Color(), green = [new THREE.Color('#2b4428'), new THREE.Color('#42602f')];
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const x = WEST + i * step, z = NORTH + j * step, r = noise(i * 3.1 + j * 17.7);
    pos.push(x, hill(x, z) + r * 9, z); css.lerpColors(green[0], green[1], noise(i * 7.7 + j * 2.3)); col.push(css.r, css.g, css.b);
    const top = Math.max(hill(x, z), hill(x + step, z), hill(x, z + step), hill(x + step, z + step));
    if (i < n - 1 && j < m - 1 && top > WOOD) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3)).setIndex(idx); g.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (s) => {
    s.uniforms.drawReach = REACH_UNIFORM; // all of it lies as much further off as the world is drawn
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFar; varying float vHigh; uniform float drawReach;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vFar = length(mvPosition.xyz); vHigh = position.y;
        float near = 560. * drawReach;
        if (vFar > near) { mvPosition.xyz *= (near + 60. * drawReach * (1. - exp((near - vFar) / 1400.))) / vFar; gl_Position = projectionMatrix * mvPosition; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFar; varying float vHigh; uniform float drawReach;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (vHigh < ${WOOD.toFixed(1)} || vFar < 540. * drawReach) discard;`)
      .replace('#include <fog_fragment>', `#ifdef USE_FOG
        vec3 airColor = airSky(normalize(vAir));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(airColor, airColor * airColor, airLinear), mix(.2, 1., smoothstep(400. * drawReach, ${REACH.toFixed(1)}, vFar)));
      #endif`);
  };
  mat.customProgramCacheKey = () => 'grefsenkollen';
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'grefsenkollen'; mesh.matrixAutoUpdate = false; mesh.visible = false;
  // What is drawn lies near the camera, not where the hill is, so it is never left out for being far away; update() decides.
  mesh.frustumCulled = false;
  return { mesh, update(camera, w) { mesh.visible = w === 'clear' && camera.x > 1200 && Math.hypot(camera.x - 4200, camera.z + 4700) < REACH; } };
}
