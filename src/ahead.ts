import * as THREE from 'three';

/** What has been put somewhere since the last look, whether that is in the scene yet or not. */
let added: THREE.Object3D[] = [];
const { add } = THREE.Object3D.prototype;
const rootOf = (o: THREE.Object3D): THREE.Object3D => { while (o.parent) o = o.parent; return o; };
/** In the menu nobody looks, and what has been taken away again must not be kept for that: what is in no scene goes, as look() would have it. */
let most = 4000;
THREE.Object3D.prototype.add = function (...things) {
  add.apply(this, things); added.push(...things);
  if (added.length > most) { added = added.filter((o) => (rootOf(o) as THREE.Scene).isScene); most = Math.max(4000, added.length * 2); }
  return this;
};

const LONGEST = 1500; // ms until something is shown whatever its shader says
/** Milliseconds of a picture that go to making shaders and sending pictures over, and how many layers of a stack go at once. */
const PICTURE = 3, LAYERS = 4;
type Drawn = THREE.Object3D & { material?: THREE.Material | THREE.Material[]; geometry?: THREE.BufferGeometry; instanceColor?: unknown; isInstancedMesh?: boolean; isSkinnedMesh?: boolean };
/** What decides which shader a thing gets, apart from the material itself. */
const kindOf = (o: Drawn) => { const color = o.geometry?.attributes.color; return `${o.isInstancedMesh ? 'i' : ''}${o.instanceColor ? 'c' : ''}${o.isSkinnedMesh ? 's' : ''}${o.receiveShadow ? 'r' : ''}${color ? color.itemSize : ''}${o.type}`; };

/** The pictures a thing wears: in its material's own fields, and in what has been added to its shader. */
function worn(renderer: THREE.WebGLRenderer, o: Drawn): THREE.Texture[] {
  const all = new Set<THREE.Texture>(), take = (v: unknown) => { const t = v as THREE.Texture | null; if (t?.isTexture && !t.isRenderTargetTexture && t.version) all.add(t); };
  for (const m of Array.isArray(o.material) ? o.material : [o.material!]) {
    Object.values(m).forEach(take);
    const { uniforms } = renderer.properties.get(m) as { uniforms?: Record<string, { value: unknown }> };
    for (const u of Object.values(uniforms ?? {})) take(u?.value);
  }
  return [...all];
}

/**
 * Shaders made in the background, and pictures sent to the graphics card ahead of time. The first thing of a new kind would otherwise stop the
 * picture until both are there. Here it stays out of the picture instead, for a moment, and as parts of town are put up well before one gets to
 * them, nobody sees it.
 */
export class Ahead {
  private readonly met = new WeakSet<THREE.Object3D>();
  private readonly kinds = new WeakMap<THREE.Material, Set<string>>();
  private begun = false;
  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly scene: THREE.Scene, private readonly camera: THREE.Camera) {}

  /** Before every picture: looks for what is new. */
  look(): void {
    if (!added.length && this.begun) { this.work(PICTURE); return; }
    // Only what is new, as the whole town is thousands of things. What is still in pieces outside the scene comes with whatever it is put in there with.
    const roots = this.begun ? added.filter((o) => rootOf(o) === this.scene) : [this.scene], fresh: Drawn[] = [];
    added = []; this.begun = true;
    for (const root of roots) root.traverse((o: Drawn) => {
      if (!o.material || this.met.has(o)) return;
      this.met.add(o);
      const kind = kindOf(o); let fits = true;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        let known = this.kinds.get(m); if (!known) this.kinds.set(m, (known = new Set()));
        if (!known.has(kind)) { known.add(kind); fits = false; }
      }
      if (!fits) fresh.push(o);
    });
    for (const o of fresh) { this.queue.push({ o, mask: o.layers.mask }); o.layers.mask = 0; }
    this.work(PICTURE);
  }
  /** When everything there is now has its shader and its pictures. */
  async ready(): Promise<void> {
    this.look();
    this.work(Infinity); await Promise.all(this.making);
    this.work(Infinity);
  }

  private readonly queue: { o: Drawn; mask: number }[] = [];
  private readonly making = new Set<Promise<unknown>>();
  /** Has its shader, but not yet all of its pictures. */
  private readonly dressing: { o: Drawn; mask: number; wears: THREE.Texture[] }[] = [];
  /** How many layers of a stack have been sent. */
  private readonly sent = new WeakMap<THREE.Texture, number>();

  private work(ms: number): void {
    const until = performance.now() + ms;
    if (this.queue.length) {
      const { scene } = this, lights: THREE.Object3D[] = [];
      scene.traverseVisible((o) => { if ((o as THREE.Light).isLight) lights.push(o); });
      scene.traverseVisible = (f) => lights.forEach(f); // it would look for them all over town again for each
      try { do this.make(this.queue.shift()!); while (this.queue.length && performance.now() < until); }
      finally { delete (scene as Partial<THREE.Scene>).traverseVisible; }
    }
    while (this.dressing.length && performance.now() < until) {
      const first = this.dressing[0], t = first.wears[0];
      if (!t || this.send(t, ms === Infinity)) first.wears.shift();
      if (!first.wears.length) { this.dressing.shift(); this.show(first); }
    }
  }
  private show({ o, mask }: { o: Drawn; mask: number }): void { if (!o.layers.mask) o.layers.mask = mask; }

  /** Sends a picture, or some more of a stack. Says whether all of it is there now. */
  private send(t: THREE.Texture, whole: boolean): boolean {
    if ((t.image as { width?: number } | null)?.width === 0) return true; // let go of meanwhile, with what wore it
    const { renderer } = this, there = () => (renderer.properties.get(t) as { __version?: number }).__version === t.version, stack = t as THREE.DataArrayTexture;
    const from = this.sent.get(t);
    if (from === undefined && there()) return true;
    if (!stack.isDataArrayTexture || (whole && from === undefined)) { renderer.initTexture(t); return true; }
    const { depth } = stack.image, start = from ?? 0, end = whole ? depth : Math.min(depth, start + LAYERS);
    if (start >= depth) return true;
    for (let i = start; i < end; i++) stack.addLayerUpdate(i);
    stack.needsUpdate = true; renderer.initTexture(stack); this.sent.set(t, end);
    return end >= depth;
  }

  private make(one: { o: Drawn; mask: number }): void {
    // Only this one, as if it were a scene of its own in the light of the real one.
    const few = { traverse: (f: (o: THREE.Object3D) => void) => f(one.o), traverseVisible: () => {} } as unknown as THREE.Object3D;
    const made: Promise<unknown> = Promise.race([(async () => this.renderer.compileAsync(few, this.camera, this.scene))(), new Promise((done) => setTimeout(done, LONGEST))]).catch(() => {})
      .then(() => { this.making.delete(made); this.dressing.push({ ...one, wears: worn(this.renderer, one.o) }); });
    this.making.add(made);
  }
}
