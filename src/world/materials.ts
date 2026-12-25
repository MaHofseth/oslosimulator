import { FIELDS } from '../shade/chunks';
import * as THREE from 'three';
import { indexed } from '../lean';
import type { Weather } from '../sim/tram';
import { RIPPLES } from '../shade/air';
import { GLASS, windows as wares } from './areas/karljohansgate/textures';
import { HEDGE } from './gardens';
import { PICTURES, WORK } from './houses/fronts';
import { ROOFING, ROOFS } from './houses/roofing';
import { garages, LIT, pictures as streetfronts, STONED, STREET } from './houses/streetfront';
import { PALETTES } from './palette';
import { Paving } from './sidewalks/look';
import { Street } from './street/look';

/** Seconds that the waves on all water have run, set by whoever draws the harbour. */
export const waves = { value: 0 };
/** A material for streets and pavements: rain leaves puddles on it, except where it is green. */
export function paved(o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial(o);
  m.defines = { ...m.defines, AIR_PUDDLES: '' };
  return m;
}

/** One material per kind of surface, shared by all chunks. Colours come from the vertices. */
export class Materials {
  readonly roofTint = { value: new THREE.Color(1, 1, 1) };
  /** Where the alpha of the vertex colour is 0 it lies in a tunnel, in the light of its lamps and not of the sky (`lamplit` in tracks.ts). */
  readonly prop = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.1 });
  readonly rail = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.15 });
  readonly light = new THREE.MeshBasicMaterial({ vertexColors: true });
  readonly sea = new THREE.MeshStandardMaterial({ roughness: 0.16, side: THREE.DoubleSide });
  readonly tree = foliage(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  readonly wire = new THREE.LineBasicMaterial({ color: '#23272b' });
  readonly sign: THREE.MeshStandardMaterial;
  private readonly paving: Paving;
  readonly walk: THREE.MeshStandardMaterial;
  private readonly street = new Street();
  /** Paint, patches, lids and the strips round the rails. */
  readonly mark = this.street.marks;
  readonly facade: THREE.MeshStandardMaterial;
  private readonly trees = treeShapes();
  readonly leaf = this.trees.leaf;
  readonly leafFar = this.trees.leafFar;
  readonly small = this.trees.small;
  readonly spruce = this.trees.spruce;
  readonly wild = this.trees.wild;
  readonly tuft = this.trees.tuft;
  readonly smallFar = this.trees.smallFar;
  readonly spruceFar = this.trees.spruceFar;
  readonly wildFar = this.trees.wildFar;

  constructor(private readonly anisotropy: number) {
    // Two layers of small waves pass through each other. Far off the picture they come from is blurred, so they cannot shimmer, and
    // the water gets rougher instead: that draws out the path of the sun. The sky it mirrors is added in src/shade/.
    this.sea.defines = { ...this.sea.defines, AIR_SMOOTH: '', AIR_ROOFS: '.1', AIR_BELOW: '(airHaze * .6)' };
    this.sea.onBeforeCompile = (s) => {
      s.uniforms.clock = waves;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float clock;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor += .22 * smoothstep(15., 350., length(vViewPosition));\n#ifdef AIR_LIT\nroughnessFactor += .3 * airWetness;\n#endif')
        .replace('#include <normal_fragment_maps>', `
        #ifdef AIR_LIT
          vec2 sea = vAir.xz * ${(1 / RIPPLES).toFixed(6)} + airRippleAt;
          vec2 lean = (texture2D(airMap, sea + clock * vec2(.011, .006)).ba - .5) * .42 + (texture2D(airMap, mat2(3., 4., -4., 3.) * sea - clock * vec2(.05, -.04)).ba - .5) * .34;
          normal = normalize(viewMatrix[1].xyz - lean.x * viewMatrix[0].xyz - lean.y * viewMatrix[2].xyz);
        #endif`)
        .replace('#include <opaque_fragment>', `
        #ifdef USE_FOG
          // Light that comes back up out of the water; in the mirrors the haze stands for the sky as well.
          outgoingLight += diffuse * fogColor * .4;
          #ifndef AIR_LIT
            outgoingLight = mix(outgoingLight, fogColor, .6 * pow(1. - abs(dot(normalize(vViewPosition), normal)), 4.));
          #endif
        #endif
        #include <opaque_fragment>`);
    };
    this.prop.defines = { ...this.prop.defines, AIR_LAMPS: '4.4' };
    this.prop.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n#ifdef USE_COLOR_ALPHA\n  #define AIR_UNDER (1. - vColor.a)\n#endif'); };
    // Trees sway a little, each in its own time. Trunks stand still.
    const leaves = this.tree.onBeforeCompile; this.tree.customProgramCacheKey = () => 'tree';
    this.tree.onBeforeCompile = (s, r) => {
      leaves.call(this.tree, s, r);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec4 air[${FIELDS}];`).replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float own = dot(instanceMatrix[3].xz, vec2(.31, .47)), up = max(position.y - 1.5, 0.);
          transformed.xz += vec2(sin(air[6].x * 1.1 + own), cos(air[6].x * .9 + own * 1.7)) * up * up * .0032 + vec2(sin(air[6].x * 2.7 + own * 3. + position.y), 0.) * up * .004;
        #endif`);
    };
    this.sign = new THREE.MeshStandardMaterial({ map: this.numbers(), roughness: 0.7, alphaTest: 0.5 });
    this.facade = this.facades();
    this.paving = new Paving(anisotropy); this.walk = this.paving.material;
  }

  setWeather(w: Weather): void {
    this.sea.color.set(PALETTES[w].water);
    this.paving.setWeather(w); this.street.setWeather(w);
    // Roof colours are multiplied by this, so values above 1 lift dark roofs to snow white.
    if (w === 'snow') this.roofTint.value.setRGB(5.5, 6, 6.6); else this.roofTint.value.setRGB(1, 1, 1);
    paintTrees(this.trees, w);
  }

  private numbers(): THREE.Texture {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 1536;
    const c = canvas.getContext('2d')!;
    // The top third has the tramway's own signs, then the road signs used in the streets, then the metro's.
    for (let i = 0; i < 16; i++) {
      c.save(); c.translate((i % 4) * 128, Math.floor(i / 4) * 128);
      // Sign 30: tens of km/h on yellow, with a small raised 5 for the fives.
      const v = (i + 1) * 5, tens = Math.floor(v / 10);
      c.fillStyle = '#f2c81c'; c.fillRect(0, 0, 128, 128);
      c.strokeStyle = '#111'; c.lineWidth = 8; c.strokeRect(6, 6, 116, 116);
      c.fillStyle = '#111'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '700 104px "Helvetica Neue", Arial'; if (tens || v === 5) c.fillText(String(tens || 5), v % 10 && tens ? 52 : 64, 70);
      c.font = '700 46px "Helvetica Neue", Arial'; if (v % 10 && tens) c.fillText('5', 98, 36);
      // Road sign 362.
      c.translate(0, 512);
      c.fillStyle = '#d3222a'; c.beginPath(); c.arc(64, 64, 63, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(64, 64, 47, 0, 7); c.fill();
      c.fillStyle = '#111'; c.font = '700 60px "Helvetica Neue", Arial'; c.fillText(String(v), 64, 68);
      // The metro's: yellow, pointing down, tens of km/h as on the tramway's own.
      c.translate(0, 512);
      c.fillStyle = '#f2c81c'; c.strokeStyle = '#111'; c.lineWidth = 9; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(7, 10); c.lineTo(121, 10); c.lineTo(64, 120); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#111'; c.font = '700 64px "Helvetica Neue", Arial'; if (tens || v === 5) c.fillText(String(tens || 5), v % 10 && tens ? 56 : 64, 52);
      c.font = '700 30px "Helvetica Neue", Arial'; if (v % 10 && tens) c.fillText('5', 86, 32);
      c.restore();
    }
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.anisotropy;
    return t;
  }

  /** All facades in one array texture, so a block of houses is a single draw call. */
  private facades(): THREE.MeshStandardMaterial {
    const W = 1024, H = 256, shop = wares().image as HTMLCanvasElement, pictures = [home, office, shopfront, undefined, ...PICTURES, ...ROOFS, ...streetfronts((c, name) => { const [u0, , , v1] = GLASS[name]; c.drawImage(shop, Math.round(u0 * shop.width) + 2, Math.round((1 - v1) * shop.height) + 2, 250, 250, 0, 0, 256, 256); }), garages], data = new Uint8Array(W * H * 4 * pictures.length).fill(255);
    pictures.forEach((draw, layer) => {
      if (!draw) return; // bare walls
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const c = canvas.getContext('2d', { willReadFrequently: true })!;
      c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 4; i++) { c.save(); c.translate(i * 256, 0); draw(c, i); c.restore(); }
      const img = c.getImageData(0, 0, W, H).data;
      // Panes are bluish and nothing else is; shop windows have a warm light in them. Their alpha says how much they mirror.
      for (let i = 0; i < img.length; i += 4) if (((layer + 1 < ROOFING || (layer + 1 >= STREET && layer + 1 <= LIT[0])) && img[i + 2] - img[i] > 8) || (layer + 1 > LIT[0] && layer + 1 <= LIT[1]) || (layer === 2 && isPane((i / 4) % W, Math.floor(i / 4 / W)))) img[i + 3] = 0;
      for (let y = 0; y < H; y++) data.set(img.subarray(y * W * 4, (y + 1) * W * 4), (layer * H + H - 1 - y) * W * 4); // bottom row first
    });
    const tex = new THREE.DataArrayTexture(data, W, H, pictures.length);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true; tex.anisotropy = this.anisotropy; tex.needsUpdate = true;
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.87 });
    m.onBeforeCompile = (s) => {
      s.uniforms.facades = { value: tex }; s.uniforms.roofTint = this.roofTint;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vBay;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBay = uv;');
      // The alpha of the vertex colour says which layer to use: see LAYER in buildings.ts.
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vBay; uniform sampler2DArray facades; uniform vec3 roofTint;').replace('#include <clipping_planes_pars_fragment>', LEAVES + '\n#include <clipping_planes_pars_fragment>')
        .replace('#include <color_fragment>', `float layer = floor(vColor.a * 255. + .5);
          bool more = layer > 4.5, roof = layer > ${ROOFING}. - .5 && layer < ${STREET}. - .5; // one of houses/fronts.ts or houses/roofing.ts
          vec4 bay = texture(facades, vec3(vBay, more ? layer - 1. : min(layer, 3.)));
          vec3 paint = layer > ${STONED}. - .5 && layer < ${STONED}. + .5 && fract(vBay.y) < .2 ? vec3(.62, .6, .56) : vColor.rgb; // a foot of stone
          diffuseColor.rgb *= more && !roof ? mix(paint * bay.rgb, vec3(.8, .79, .75), clamp((bay.g - bay.r) * 3.2, 0., 1.) * bay.a) : vColor.rgb * bay.rgb; // greenish is the white of window frames
          float pane = layer < 2.5 || (more && !roof) ? 1. - bay.a : 0., niche = 0.;
          #ifdef AIR_LIT
            // Panes lie a hand's breadth inside the wall: whatever of it lies towards the sun, or above, throws its shade on them.
            if (pane > .01 && airNookAt.w > 0. && vFogDepth < 120.) {
              vec3 out_ = (vec4(normalize(vNormal), 0.) * viewMatrix).xyz; float facing = dot(out_, airSun);
              vec2 to = facing > .15 && airShadow > 0. ? clamp(vec2(dot(airSun.xz, vec2(out_.z, -out_.x)), airSun.y) * (.14 / facing), -.45, .45) : vec2(0., .2);
              niche = pane * textureGrad(facades, vec3(vBay + to * vec2(${(1 / 12.4).toFixed(5)}, ${(1 / 3.4).toFixed(5)}), more ? layer - 1. : min(layer, 3.)), dFdx(vBay), dFdy(vBay)).a * (1. - smoothstep(60., 120., vFogDepth));
              diffuseColor.rgb *= 1. - .6 * niche;
            }
          #endif
          if (roof) layer = 4.; else if (more) layer = layer > ${LIT[0]}. - .5 && layer < ${LIT[1]}. + .5 ? 2. : (layer > 5.5 && layer < 7.5) || (layer > ${WORK[0]}. - .5 && layer < ${WORK[1]}. + .5) ? 1. : 0.; // bands, factories and the like are lit like offices, the rest like homes
          if (layer > 3.5) diffuseColor.rgb = roofTint.r > 1.5 ? roofTint * clamp(dot(diffuseColor.rgb, vec3(.3, .6, .1)), .125, .16) : diffuseColor.rgb * roofTint; // snow is as white on red tiles as on slate
          else if (layer < 2.5) diffuseColor.rgb *= 1. - .3 * exp(-4. * max(vBay.y, 0.)); // less light gets down to the pavement
          #ifdef AIR_LIT
            // A hedge (gardens.ts) has leaves as the trees have, by its place on the map.
            float leafy = !roof && layer > 3.5 && vBay.y < ${HEDGE + 1}. ? airNookAt.w * airFull * (1. - smoothstep(30., 110., vFogDepth)) : 0.; vec4 leaf = vec4(.5);
            if (leafy > 0.) {
              vec3 side = abs((vec4(normalize(vNormal), 0.) * viewMatrix).xyz) + .001; side *= side; side *= side; side /= side.x + side.y + side.z;
              vec2 at = (vAir.xz * ${(1 / RIPPLES).toFixed(6)} + airRippleAt) * 13.;
              leaf = leavesAt(vec3(at.x, (vAir.y + airRoofAt.z) * ${(13 / RIPPLES).toFixed(6)}, at.y), side, vFogDepth);
              diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.55, .62, .6), vec3(1.34, 1.3, 1.05), smoothstep(.12, .85, leaf.r)), leafy);
            }
          #endif`)
        // Lamps are lit behind the panes one by one as it gets dark: in nearly every shop, in many homes and in a few offices.
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          #ifdef airNight
          if (airNight > .01 && pane > .01) {
            vec2 cell = vBay * vec2(4., 1.), room = floor(cell);
            float house = dot(floor(vColor.rgb * 255. + .5), vec3(.71, 1.13, .37)), any = fract(sin(dot(room, vec2(12.9898, 78.233)) + house) * 43758.5453);
            float many = (layer > 1.5 ? .9 : layer > .5 ? .24 : .46) * smoothstep(.1, .9, airNight);
            // Far away several rooms share a dot of the picture, which would flicker: there all glow a little instead.
            float on = mix(step(any, many), many, smoothstep(.35, 1.1, max(fwidth(cell.x), fwidth(cell.y))));
            vec3 lamp = layer > 1.5 ? vec3(1., .66, .34) * (.3 + 1.6 * bay.rgb) : layer > .5 ? vec3(1., .84, .6) : mix(vec3(1., .5, .18), vec3(1., .72, .4), fract(any * 37.));
            totalEmissiveRadiance += lamp * pane * on * (layer > 1.5 ? .4 : layer > .5 ? .14 + .14 * fract(any * 91.) : .22 + .26 * fract(any * 91.));
          }
          #endif`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .1, pane);')
        // No two panes hang quite alike, so each mirrors another bit of the sky.
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ vec2 one = floor(vBay * vec2(4., 1.)); normal = normalize(normal + pane * .11 / (1. + length(vViewPosition) * .03) * (fract(sin(vec3(one.x * 7.3 + one.y * 3.1, one.x * 2.9 + one.y * 8.7, 0.)) * 43.7) - .5)); }
          #ifdef AIR_LIT
          normal = normalize(normal + leafy * 1.3 * ((leaf.b - .5) * viewMatrix[0].xyz + (leaf.a - .5) * viewMatrix[1].xyz + (leaf.g - .5) * viewMatrix[2].xyz));
          { // What is light in the picture stands out, as mouldings and bricks do, and joints lie back: two centimetres at most.
            float seen = airNookAt.w * airFull * (1. - pane) * (1. - smoothstep(18., 60., vFogDepth)), tall = dot(bay.rgb, vec3(.02 / 3.));
            if (seen > 0.) {
              vec3 sx = -dFdx(vViewPosition), sy = -dFdy(vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
              vec3 lean = sign(det) * (dFdx(tall) * r1 + dFdy(tall) * r2) / max(abs(det), 1e-9); normal = normalize(normal - seen * lean / max(1., length(lean) * 1.6));
            }
          }
          #endif`)
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = material.specularColorBlended = mix(material.specularColor, vec3(.13) * (1. - .7 * niche), pane);')
        .replace('#include <opaque_fragment>', '#ifdef AIR_LIT\n  outgoingLight += diffuseColor.rgb * fogColor * (.3 * leafy); // light comes through a hedge as through a crown\n#endif\n#include <opaque_fragment>');
    };
    return m;
  }
}

/** Clumps of leaves as wide as a hand is long, on all three sides of a thing by `side`; from a few metres off the leaves in them too, or a crown close by would look smeared. */
const LEAVES = /* glsl */`
  #ifdef AIR_LIT
    vec4 leavesAt(vec3 p, vec3 side, float off) {
      vec4 all = texture2D(airMap, p.zy) * side.x + texture2D(airMap, p.xz) * side.y + texture2D(airMap, p.xy) * side.z;
      float close = 1. - smoothstep(7., 24., off);
      if (close > 0.) {
        vec3 q = p * 4.3 + .37; vec4 one = texture2D(airMap, q.zy) * side.x + texture2D(airMap, q.xz) * side.y + texture2D(airMap, q.xy) * side.z;
        all = mix(all, clamp(.5 + (all - .5) * .6 + (one - .5) * .85, 0., 1.), close);
      }
      return all;
    }
  #endif`;
/**
 * Leaves on the crowns of trees, in light and shade, from near; what is not green is bark and stays plain. A little of the light in the
 * air comes through them, so no crown is black from below.
 */
export function foliage<M extends THREE.MeshStandardMaterial>(m: M): M {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vLeaf; varying vec3 vLeafSide;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vLeaf = vec4(position * .55, 1.); vLeafSide = normal; // both in the tree's own axes, as each tree is turned another way
      #ifdef USE_INSTANCING
        vLeaf.xyz = (vLeaf.xyz + fract(instanceMatrix[3].zxz * vec3(.37, .11, .23))) * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); // as large on a narrow tree as on a wide one
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vLeaf; varying vec3 vLeafSide;\nfloat leafy = 0.;').replace('#include <clipping_planes_pars_fragment>', LEAVES + '\n#include <clipping_planes_pars_fragment>')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { // Snow is as white on one kind of tree as on another, whatever green each has.
        vec3 c = diffuseColor.rgb; float lie = smoothstep(.2, .4, min(min(c.r, c.g), c.b));
        diffuseColor.rgb = mix(c, dot(c, vec3(.3, .45, .25)) * vec3(.96, 1.01, 1.04), lie * .8);
      }
      #ifdef AIR_LIT
        leafy = step(diffuseColor.r, diffuseColor.g);
        float leafNear = leafy * airNookAt.w * airFull * (1. - smoothstep(30., 110., vFogDepth));
        if (leafNear > 0.) {
          vec3 side = abs(vLeafSide) + .001; side *= side; side *= side; side /= side.x + side.y + side.z;
          vec4 leaf = leavesAt(vLeaf.xyz, side, vFogDepth);
          float tone = smoothstep(.12, .85, leaf.r);
          #ifndef FLAT_SHADED
            // Between the leaves at the edge of a crown one sees the sky, so that it has no corners.
            if (vLeafSide.y > -.95 && dot(vLeafSide, vLeafSide) > .4 && dot(normal, normalize(vViewPosition)) < (.54 - .56 * leaf.r) * leafNear) discard;
          #endif
          diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.6, .66, .66), vec3(1.26, 1.2, 1.02), tone), leafNear);
          normal = normalize(normal + leafNear * 1.5 * ((leaf.b - .5) * viewMatrix[0].xyz + (leaf.a - .5) * viewMatrix[1].xyz + (leaf.g - .5) * .5 * viewMatrix[2].xyz));
        }
      #endif`)
      .replace('#include <opaque_fragment>', '#ifdef USE_FOG\n  outgoingLight += diffuseColor.rgb * fogColor * (.13 * leafy);\n#endif\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'foliage';
  return m;
}

/** Trunk and crown in one geometry. */
const ball = (r: number, detail: number, up: number, x: number, y: number, z: number, turn = 0): THREE.BufferGeometry => {
  const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i) / up, p.getZ(i)], l = Math.hypot(...v); n.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); }
  return g.rotateY(turn).scale(1, up, 1).translate(x, y, z);
};
/** The same as no two sides of a tree are: bulges and hollows, up to `by` of the way out, and widest below the middle. */
const uneven = (g: THREE.BufferGeometry, by: number, mid: number): THREE.BufferGeometry => {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) - mid, z = p.getZ(i), k = 1 + by * (Math.sin(x * 1.7 + y * 1.1 + 0.6) + Math.sin(z * 1.9 - y * 1.4 + x * 0.6)) * 0.7, w = k * (y > 0 ? 1 - 0.03 * y * y : 1);
    p.setXYZ(i, x * w, mid + y * (1 + (k - 1) * 0.4), z * w);
  }
  return g;
};
/** A trunk of no height is none. */
function treeShape(crown: THREE.BufferGeometry, trunk: number, ...upper: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const all = [...(trunk ? [new THREE.CylinderGeometry(0.14, 0.22, trunk, 6, 1, true).translate(0, trunk / 2, 0)] : []), crown, ...upper].map((g) => (g.index ? g.toNonIndexed() : g));
  const pos = all.flatMap((g) => [...g.attributes.position.array]), nor = all.flatMap((g) => [...g.attributes.normal.array]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.length), 3));
  const bark = trunk ? all[0].attributes.position.count : 0; indexed(g); // there are thousands of them
  g.userData.trunk = bark && 1 + (g.index!.array as Uint16Array).subarray(0, bark).reduce((a, b) => Math.max(a, b), 0);
  return g;
}
/**
 * A tuft of high grass: single blades, each seen from one side. Their normals point straight up, so that the grass is as light as the
 * ground, and are only half as long as others, by which the leaves (foliage) know not to tear holes in them.
 */
function grass(): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [], BLADES = 34, chance = (k: number): number => { const v = Math.sin(k * 78.233 + 4.1) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < BLADES; i++) {
    const a = i * 2.4, r = Math.sqrt((i + 0.4) / BLADES), x = Math.cos(a) * r, z = Math.sin(a) * r, turn = chance(i) * 6.28, c = Math.cos(turn) * 0.036, s = Math.sin(turn) * 0.036, lean = 0.08 + chance(i + 40) * 0.3, way = chance(i + 80) * 6.28;
    pos.push(x - c, 0, z - s, x + c, 0, z + s, x + Math.cos(way) * lean, 0.55 + chance(i + 120) * 0.45, z + Math.sin(way) * lean); idx.push(i * 3, i * 3 + 1, i * 3 + 2);
  }
  const g = new THREE.BufferGeometry(), n = pos.length / 3;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => (i % 3 === 1 ? 0.5 : 0)), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setIndex(idx); g.userData.trunk = 0; g.userData.grass = true;
  return g;
}
/** The shapes of the trees, shared by all chunks. */
export function treeShapes() {
  return {
    leaf: treeShape(ball(2.3, 1, 1.25, 0, 5.4, 0), 3.4),
    /** The round ones from far off, with a quarter of the sides and as wide. */
    leafFar: treeShape(ball(2.48, 0, 1.25, 0, 5.4, 0), 3.4),
    /** An apple tree, a birch still young: few corners, as there are many of them in the gardens. */
    small: treeShape(ball(1.75, 0, 0.95, 0.35, 3.25, 0.1), 2.3, ball(1.35, 0, 1, -0.75, 2.75, -0.3, 0.6)),
    /** Three skirts, of which one sees under the lowest alone. */
    spruce: treeShape(new THREE.ConeGeometry(2, 4.2, 7).translate(0, 3.8, 0), 1.9, new THREE.ConeGeometry(1.55, 3.7, 7, 1, true).rotateY(0.5).translate(0, 5.75, 0), new THREE.ConeGeometry(1.05, 3.5, 7, 1, true).rotateY(0.2).translate(0, 7.85, 0)),
    /** As trees grow in woods and gardens, 8 m high with the crown down to 1.1 m; a bush is one with its stem in the ground (trees.ts). */
    wild: treeShape(uneven(ball(2.3, 1, 1.5, 0, 4.55, 0), 0.16, 4.55), 1.9),
    /** High grass, of one metre each way, that is made higher and wider in verge.ts. */
    tuft: grass(),
    // From more than WOODS metres off (world.ts) in a chunk of thousands.
    smallFar: treeShape(ball(2.1, 0, 0.85, 0, 3.05, 0), 0),
    spruceFar: treeShape(new THREE.ConeGeometry(1.9, 7.9, 5, 1, true).translate(0, 5.6, 0), 0),
    wildFar: treeShape(uneven(ball(2.5, 0, 1.5, 0, 4.55, 0), 0.1, 4.55), 0),
  };
}
/** Crowns in each weather. Every shape has a colour here, so none is left black. */
const CROWNS: Record<keyof ReturnType<typeof treeShapes>, Record<Weather, string>> = {
  leaf: { clear: '#6a8745', rain: '#50693a', snow: '#dde4ea' },
  leafFar: { clear: '#6a8745', rain: '#50693a', snow: '#dde4ea' }, // as near, or a wood turns colour 250 m off
  small: { clear: '#71903f', rain: '#567038', snow: '#dde4ea' },
  spruce: { clear: '#3f5f3a', rain: '#34502f', snow: '#b9c6c4' },
  wild: { clear: '#66833f', rain: '#4d6636', snow: '#d6dee3' },
  tuft: { clear: '#6c7644', rain: '#525b35', snow: '#dfe2d8' },
  smallFar: { clear: '#71903f', rain: '#567038', snow: '#dde4ea' }, // those from far off as from near
  spruceFar: { clear: '#3f5f3a', rain: '#34502f', snow: '#b9c6c4' },
  wildFar: { clear: '#66833f', rain: '#4d6636', snow: '#d6dee3' },
};
/** Paints bark and crowns of all the tree shapes for the weather. */
export function paintTrees(shapes: ReturnType<typeof treeShapes>, w: Weather): void {
  const bark = new THREE.Color('#5a4a3c');
  for (const k of Object.keys(CROWNS) as (keyof typeof CROWNS)[]) paintTree(shapes[k], bark, new THREE.Color(CROWNS[k][w]));
}
function paintTree(g: THREE.BufferGeometry, bark: THREE.Color, crown: THREE.Color): void {
  const c = g.attributes.color as THREE.BufferAttribute;
  for (let i = 0; i < c.count; i++) { const q = i < g.userData.trunk ? bark : crown, k = g.userData.grass && i % 3 < 2 ? 0.7 : 1; c.setXYZ(i, q.r * k, q.g * k, q.b * k); } // grass is dark at the foot
  c.needsUpdate = true;
}

type Ctx = CanvasRenderingContext2D;
/** Is this within the big window of a shop? The last of the four bays is a door. */
const isPane = (x: number, y: number) => x < 768 && x % 256 >= 24 && x % 256 < 232 && y >= 78 && y < 218;
function glass(c: Ctx, x: number, y: number, w: number, h: number, shade: number): void {
  const g = c.createLinearGradient(x, y, x + w * 0.4, y + h);
  g.addColorStop(0, ['#8fa5b2', '#748893', '#a3b4bd', '#687a85'][shade % 4]);
  g.addColorStop(1, '#3d4a53');
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
}
function office(c: Ctx, i: number): void {
  glass(c, 14, 44, 228, 158, i);
  c.fillStyle = '#d8dadb'; c.fillRect(124, 44, 8, 158);
  c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(0, 202, 256, 6); c.fillRect(0, 38, 256, 6);
}
function home(c: Ctx, i: number): void {
  c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(66, 214, 124, 8); // shadow under the sill
  c.fillStyle = '#fff'; c.fillRect(64, 36, 128, 178);
  c.fillStyle = 'rgba(0,0,0,.10)'; c.fillRect(58, 28, 140, 8);
  glass(c, 76, 46, 104, 160, i);
  c.fillStyle = 'rgba(255,250,235,.5)';
  if (i % 2) { c.fillRect(76, 46, 22, 160); c.fillRect(158, 46, 22, 160); }
  c.fillStyle = '#f6f3ec'; c.fillRect(124, 46, 8, 160); c.fillRect(76, 96, 104, 7);
  c.fillStyle = 'rgba(0,0,0,.07)'; c.fillRect(0, 248, 256, 8);
}
function shopfront(c: Ctx, i: number): void {
  c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, 0, 256, 10);
  if (i === 3) { // a street door
    c.fillStyle = '#5a4030'; c.fillRect(82, 62, 92, 194);
    glass(c, 94, 74, 68, 70, i);
    return;
  }
  c.fillStyle = ['#39424a', '#4a3b34', '#2f4038'][i]; c.fillRect(18, 40, 220, 34);
  glass(c, 24, 78, 208, 140, i);
  c.fillStyle = 'rgba(255,214,150,.22)'; c.fillRect(24, 110, 208, 108);
  c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(0, 232, 256, 24);
}
