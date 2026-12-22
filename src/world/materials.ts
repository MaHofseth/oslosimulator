import { FIELDS } from '../shade/chunks';
import * as THREE from 'three';
import { indexed } from '../lean';
import type { Weather } from '../sim/tram';
import { RIPPLES } from '../shade/air';
import { PICTURES } from './houses/fronts';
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
  readonly prop = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.1 });
  readonly rail = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.15 });
  readonly light = new THREE.MeshBasicMaterial({ vertexColors: true });
  readonly sea = new THREE.MeshStandardMaterial({ roughness: 0.16, side: THREE.DoubleSide });
  readonly tree = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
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

  constructor(private readonly anisotropy: number) {
    // Two layers of small waves pass through each other. Far off the picture they come from is blurred, so they cannot shimmer, and
    // the water gets rougher instead: that draws out the path of the sun. The sky it mirrors is added in src/shade/.
    this.sea.defines = { ...this.sea.defines, AIR_ROOFS: '.1', AIR_BELOW: '(airHaze * .6)' };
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
    // Trees sway a little, each in its own time. Trunks stand still.
    this.tree.onBeforeCompile = (s) => {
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
    const W = 1024, H = 256, pictures = [home, office, shopfront, undefined, ...PICTURES], data = new Uint8Array(W * H * 4 * pictures.length).fill(255);
    pictures.forEach((draw, layer) => {
      if (!draw) return; // bare walls
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const c = canvas.getContext('2d', { willReadFrequently: true })!;
      c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 4; i++) { c.save(); c.translate(i * 256, 0); draw(c, i); c.restore(); }
      const img = c.getImageData(0, 0, W, H).data;
      // Panes are bluish and nothing else is; shop windows have a warm light in them. Their alpha says how much they mirror.
      for (let i = 0; i < img.length; i += 4) if (img[i + 2] - img[i] > 8 || (layer === 2 && isPane((i / 4) % W, Math.floor(i / 4 / W)))) img[i + 3] = 0;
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
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vBay; uniform sampler2DArray facades; uniform vec3 roofTint;')
        .replace('#include <color_fragment>', `float layer = floor(vColor.a * 255. + .5);
          bool more = layer > 4.5; // one of houses/fronts.ts
          vec4 bay = texture(facades, vec3(vBay, more ? layer - 1. : min(layer, 3.)));
          diffuseColor.rgb *= more ? mix(vColor.rgb * bay.rgb, vec3(.8, .79, .75), clamp((bay.g - bay.r) * 3.2, 0., 1.) * bay.a) : vColor.rgb * bay.rgb; // greenish is the white of window frames
          float pane = layer < 2.5 || more ? 1. - bay.a : 0.;
          if (more) layer = layer > 5.5 && layer < 7.5 ? 1. : 0.; // bands and factories are lit like offices, the rest like homes
          if (layer > 3.5) diffuseColor.rgb = roofTint.r > 1.5 ? roofTint * clamp(dot(diffuseColor.rgb, vec3(.3, .6, .1)), .125, .16) : diffuseColor.rgb * roofTint; // snow is as white on red tiles as on slate
          else if (layer < 2.5) diffuseColor.rgb *= 1. - .3 * exp(-4. * max(vBay.y, 0.)); // less light gets down to the pavement`)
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
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec2 one = floor(vBay * vec2(4., 1.)); normal = normalize(normal + pane * .11 / (1. + length(vViewPosition) * .03) * (fract(sin(vec3(one.x * 7.3 + one.y * 3.1, one.x * 2.9 + one.y * 8.7, 0.)) * 43.7) - .5)); }')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = material.specularColorBlended = mix(material.specularColor, vec3(.13), pane);');
    };
    return m;
  }
}

/** Trunk and crown in one geometry. */
function treeShape(crown: THREE.BufferGeometry, trunk: number, upper?: THREE.BufferGeometry): THREE.BufferGeometry {
  const all = [new THREE.CylinderGeometry(0.14, 0.22, trunk, 6, 1, true).translate(0, trunk / 2, 0), crown, ...(upper ? [upper] : [])].map((g) => (g.index ? g.toNonIndexed() : g));
  const pos = all.flatMap((g) => [...g.attributes.position.array]), nor = all.flatMap((g) => [...g.attributes.normal.array]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.length), 3));
  const bark = all[0].attributes.position.count; indexed(g); // there are thousands of them
  g.userData.trunk = 1 + (g.index!.array as Uint16Array).subarray(0, bark).reduce((a, b) => Math.max(a, b), 0);
  return g;
}
/** The shapes of the trees, shared by all chunks. */
export function treeShapes() {
  return {
    leaf: treeShape(new THREE.IcosahedronGeometry(2.3, 1).scale(1, 1.25, 1).translate(0, 5.4, 0), 3.4),
    /** The round ones from far off, with a quarter of the sides and as wide. */
    leafFar: treeShape(new THREE.IcosahedronGeometry(2.48, 0).scale(1, 1.25, 1).translate(0, 5.4, 0), 3.4),
    /** An apple tree, a birch still young: few corners, as there are many of them in the gardens. */
    small: treeShape(new THREE.IcosahedronGeometry(1.75, 0).scale(1, 0.95, 1).translate(0.35, 3.25, 0.1), 2.3, new THREE.IcosahedronGeometry(1.35, 0).rotateY(0.6).translate(-0.75, 2.75, -0.3)),
    spruce: treeShape(new THREE.ConeGeometry(2, 5, 7).translate(0, 4.2, 0), 1.9, new THREE.ConeGeometry(1.35, 4.4, 7).translate(0, 7.4, 0)),
  };
}
/** Crowns in each weather. Every shape has a colour here, so none is left black. */
const CROWNS: Record<keyof ReturnType<typeof treeShapes>, Record<Weather, string>> = {
  leaf: { clear: '#6a8745', rain: '#50693a', snow: '#dde4ea' },
  leafFar: { clear: '#6a8745', rain: '#50693a', snow: '#dde4ea' }, // as near, or a wood turns colour 250 m off
  small: { clear: '#71903f', rain: '#567038', snow: '#dde4ea' },
  spruce: { clear: '#3f5f3a', rain: '#34502f', snow: '#b9c6c4' },
};
/** Paints bark and crowns of all the tree shapes for the weather. */
export function paintTrees(shapes: ReturnType<typeof treeShapes>, w: Weather): void {
  const bark = new THREE.Color('#5a4a3c');
  for (const k of Object.keys(CROWNS) as (keyof typeof CROWNS)[]) paintTree(shapes[k], bark, new THREE.Color(CROWNS[k][w]));
}
function paintTree(g: THREE.BufferGeometry, bark: THREE.Color, crown: THREE.Color): void {
  const c = g.attributes.color as THREE.BufferAttribute;
  for (let i = 0; i < c.count; i++) { const q = i < g.userData.trunk ? bark : crown; c.setXYZ(i, q.r, q.g, q.b); }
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
