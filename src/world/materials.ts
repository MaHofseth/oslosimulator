import * as THREE from 'three';
import type { Weather } from '../sim/tram';
import { PALETTES } from './palette';

/** One material per kind of surface, shared by all chunks. Colours come from the vertices. */
export class Materials {
  readonly roofTint = { value: new THREE.Color(1, 1, 1) };
  readonly prop = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.1 });
  readonly rail = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.15 });
  readonly light = new THREE.MeshBasicMaterial({ vertexColors: true });
  readonly sea = new THREE.MeshStandardMaterial({ roughness: 0.25, metalness: 0.3, side: THREE.DoubleSide });
  readonly tree = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  readonly wire = new THREE.LineBasicMaterial({ color: '#23272b' });
  readonly sign: THREE.MeshStandardMaterial;
  readonly facade: THREE.MeshStandardMaterial;
  readonly leaf = treeShape(new THREE.IcosahedronGeometry(2.3, 1).scale(1, 1.25, 1).translate(0, 5.4, 0), 3.4);
  readonly spruce = treeShape(new THREE.ConeGeometry(2, 5, 7).translate(0, 4.2, 0), 1.9, new THREE.ConeGeometry(1.35, 4.4, 7).translate(0, 7.4, 0));

  constructor(private readonly anisotropy: number) {
    // There is no environment map, so water fakes the sky's reflection: at low angles it turns the colour of the haze.
    this.sea.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
        #ifdef USE_FOG
          outgoingLight = mix(outgoingLight, fogColor, 0.6 * pow(1. - abs(dot(normalize(vViewPosition), normal)), 4.));
        #endif
        #include <opaque_fragment>`);
    };
    this.sign = new THREE.MeshStandardMaterial({ map: this.numbers(), roughness: 0.7, alphaTest: 0.5 });
    this.facade = this.facades();
  }

  setWeather(w: Weather): void {
    this.sea.color.set(PALETTES[w].water);
    // Roof colours are multiplied by this, so values above 1 lift dark roofs to snow white.
    if (w === 'snow') this.roofTint.value.setRGB(5.5, 6, 6.6); else this.roofTint.value.setRGB(1, 1, 1);
    const bark = new THREE.Color('#5a4a3c');
    paintTree(this.leaf, bark, new THREE.Color({ clear: '#6a8745', rain: '#50693a', snow: '#dde4ea' }[w]));
    paintTree(this.spruce, bark, new THREE.Color({ clear: '#3f5f3a', rain: '#34502f', snow: '#b9c6c4' }[w]));
  }

  private numbers(): THREE.Texture {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 1024;
    const c = canvas.getContext('2d')!;
    // The upper half has the tramway's own signs, the lower half the road signs used in the streets.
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
      c.restore();
    }
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.anisotropy;
    return t;
  }

  /** All facades in one array texture, so a block of houses is a single draw call. */
  private facades(): THREE.MeshStandardMaterial {
    const W = 1024, H = 256, data = new Uint8Array(W * H * 4 * 4).fill(255);
    [home, office, shopfront].forEach((draw, layer) => {
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const c = canvas.getContext('2d', { willReadFrequently: true })!;
      c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 4; i++) { c.save(); c.translate(i * 256, 0); draw(c, i); c.restore(); }
      const img = c.getImageData(0, 0, W, H).data;
      for (let y = 0; y < H; y++) data.set(img.subarray(y * W * 4, (y + 1) * W * 4), (layer * H + H - 1 - y) * W * 4); // bottom row first
    });
    const tex = new THREE.DataArrayTexture(data, W, H, 4);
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
          diffuseColor.rgb *= vColor.rgb * texture(facades, vec3(vBay, min(layer, 3.))).rgb;
          if (layer > 3.5) diffuseColor.rgb *= roofTint;`);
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
  g.userData.trunk = all[0].attributes.position.count;
  return g;
}
function paintTree(g: THREE.BufferGeometry, bark: THREE.Color, crown: THREE.Color): void {
  const c = g.attributes.color as THREE.BufferAttribute;
  for (let i = 0; i < c.count; i++) { const q = i < g.userData.trunk ? bark : crown; c.setXYZ(i, q.r, q.g, q.b); }
  c.needsUpdate = true;
}

type Ctx = CanvasRenderingContext2D;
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
