/**
 * The loudspeakers: those in the ceiling of a tram or a train, and those that speak to the platform. The recordings (public/voice, made by
 * tools/voice.mjs) are clear and equally loud; here they are given the narrow sound of small loudspeakers, the room of a car, and the walls
 * and doors between them and the ear. One message at a time, whichever of them speaks: another waits its turn, or is dropped when it has
 * come to be of no use.
 */
import type { Piece } from '../sim/calls';
import { fading } from './rail';
import { answer, type Room } from './space';

export type Where = 'inside' | 'platform';
export interface Message {
  where: Where; pieces: readonly Piece[]; /** With the chime before it. */ chime?: boolean;
  /** Asked when its turn comes: whether it is still worth saying. */ still?: () => boolean;
  /** How far off the loudspeaker is, m, when it is not our own train's. */ away?: () => number;
}
/** Where one listens. `out` and `open` from 0 to 1: how near a train heard from outside is, and how far its doors are open. */
export interface Heard { place: 'cab' | 'saloon' | 'out'; near: number; open: number }

/** The chime: three soft strokes, G5, D5 and E5, between a piano and a glass bar. Written for the game: Ruter's own has three notes too, but is Ruter's. */
export const CHIME = { notes: [[784, 0, 0.6], [587.3, 0.19, 0.7], [659.3, 0.38, 1.3]] as const, partials: [[1, 1, 1], [2.004, 0.32, 0.7], [3.02, 0.1, 0.45], [5.43, 0.045, 0.2]] as const, level: 0.17, words: 1.2 };
/** A car full of people and seats: small, and soon still. */
const CAR: Room = { rings: 0.32, first: [[0.004, 0.6], [0.009, 0.45], [0.016, 0.3]], dull: 0.55 };
/** Pause after a message, s; and how long one waits for a recording that does not come. */
const PAUSE = 0.8, PATIENCE = 4;
/** How many recordings are kept decoded. */
const KEEP = 40;

/** The loudspeakers on board speak up as the train gets louder, with its speed, m/s, and in a tunnel: about as recorded at 45 km/h in the open. */
export const spoken = (v: number, within: number): number => 0.6 + 0.9 * Math.min(1, within * 0.6 + Math.abs(v) / 28);
/** How loud each kind of loudspeaker is, and up to what pitch, for each place to hear it from. The driver hears the one in the car behind, through the door. */
export function heardAt(where: Where, { place, near, open }: Heard): { level: number; cut: number } {
  if (where === 'inside') return place === 'saloon' ? { level: 1, cut: 9000 } : place === 'cab' ? { level: 0.75, cut: 3600 } : { level: near * (0.05 + 0.3 * open), cut: 450 + 1100 * open };
  return place === 'out' ? { level: near, cut: 1500 + 7500 * near } : { level: (place === 'cab' ? 0.55 : 1) * (0.04 + 0.2 * open), cut: 500 + 1500 * open };
}

interface Way { in: GainNode; wall: BiquadFilterNode; out: GainNode; top: BiquadFilterNode }

export class Speakers {
  private readonly ways: Record<Where, Way>;
  private readonly kept = new Map<string, Promise<AudioBuffer | undefined>>();
  private waiting: Message[] = [];
  private playing: { stop(t?: number): void }[] = [];
  private now?: Message;
  /** Until when the present message lasts, on the clock of the sound. */
  private until = 0;
  private turn = 0;

  /** `echo`: where a station hall answers what the platform's loudspeakers say. */
  constructor(private readonly ctx: BaseAudioContext, to: AudioNode, echo: AudioNode, private readonly base = '/') {
    const way = (low: number, bright: number, top: number, room?: Room): Way => {
      const into = ctx.createGain(), hp = ctx.createBiquadFilter(), mid = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), wall = ctx.createBiquadFilter(), out = ctx.createGain();
      hp.type = 'highpass'; hp.frequency.value = low; mid.type = 'peaking'; mid.frequency.value = bright; mid.Q.value = 0.8; mid.gain.value = 5; lp.type = wall.type = 'lowpass'; lp.frequency.value = top; out.gain.value = 0;
      into.connect(hp).connect(mid).connect(lp).connect(wall).connect(out).connect(to);
      if (room) {
        const walls = ctx.createConvolver(), wet = ctx.createGain(), b = ctx.createBuffer(2, Math.floor(room.rings * ctx.sampleRate), ctx.sampleRate);
        for (const side of [0, 1]) b.getChannelData(side).set(answer(room, ctx.sampleRate));
        walls.normalize = false; walls.buffer = b; wet.gain.value = 0.28; lp.connect(walls).connect(wet).connect(wall);
      }
      return { in: into, wall, out, top: lp };
    };
    this.ways = { inside: way(280, 1900, 5600, CAR), platform: way(360, 2200, 4800) };
    this.ways.platform.out.connect(echo);
  }

  /** The loudspeakers in the ceiling, for a train that says something of its own. */
  get ceiling(): AudioNode { return this.ways.inside.in; }

  /** Every frame: where the ear is, and whose turn it is. `quiet`: paused, or not on show. `busy`: the train says something itself, "Dørene lukkes". `top`: how high its loudspeakers reach, Hz; `loud`: how loud they speak, see spoken(). */
  update(ear: Heard, quiet: boolean, busy = false, top = 5600, loud = 0.6): void {
    const t = this.ctx.currentTime;
    for (const where of ['inside', 'platform'] as const) {
      const away = where === 'platform' ? this.now?.away?.() : undefined, { level, cut } = heardAt(where, away === undefined ? ear : { place: 'out', near: fading(away), open: 1 }), w = this.ways[where];
      w.out.gain.setTargetAtTime(quiet ? 0 : level, t, 0.06); w.wall.frequency.setTargetAtTime(cut, t, 0.06);
    }
    this.ways.inside.top.frequency.setTargetAtTime(top, t, 0.06); this.ways.inside.in.gain.setTargetAtTime(loud, t, 0.3);
    if (quiet) return;
    if (busy && this.now?.where === 'platform') this.hush(); // it is about to leave
    if (busy) this.until = Math.max(this.until, t + PAUSE);
    if (t < this.until) return;
    this.now = undefined;
    for (let next = this.waiting.shift(); next; next = this.waiting.shift()) if (next.still?.() ?? true) return void this.say(next);
  }
  /** Says it now, or when what is being said is over. */
  async call(m: Message): Promise<void> {
    if (this.ctx.currentTime < this.until) { this.waiting = [...this.waiting.filter((o) => o.where !== m.where), m]; void this.need(m.pieces.map((p) => p.file)); return; }
    await this.say(m);
  }
  /** Sends for recordings ahead of time. */
  need(files: readonly string[]): Promise<(AudioBuffer | undefined)[]> { return Promise.all(files.map((f) => this.fetch(f))); }
  /** Not another word, and nothing in store. */
  hush(): void { this.turn++; this.waiting = []; for (const p of this.playing) p.stop(); this.playing = []; this.now = undefined; this.until = 0; }

  private async say(m: Message): Promise<void> {
    const turn = ++this.turn, { ctx } = this, t = ctx.currentTime;
    this.now = m; this.until = t + PATIENCE; this.playing = [];
    if (m.chime) this.chime(this.ways[m.where].in, t + 0.02);
    const found = await this.need(m.pieces.map((p) => p.file));
    if (turn !== this.turn) return; // hushed meanwhile
    let at = Math.max(ctx.currentTime + 0.02, t + (m.chime ? CHIME.words : 0));
    m.pieces.forEach(({ gap }, i) => {
      const buffer = found[i];
      if (!buffer) return;
      const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buffer; g.gain.value = 1;
      src.connect(g).connect(this.ways[m.where].in); src.start(at += gap); this.playing.push(src);
      at += buffer.duration || 0;
    });
    this.until = at + PAUSE;
  }
  private chime(to: AudioNode, t: number): void {
    for (const [f, d, rings] of CHIME.notes) for (const [k, l, short] of CHIME.partials) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(), at = t + d;
      o.frequency.value = f * k; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(CHIME.level * l, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + rings * short);
      o.connect(g).connect(to); o.start(at); o.stop(at + rings * short); this.playing.push(o);
    }
  }
  private fetch(file: string): Promise<AudioBuffer | undefined> {
    let p = this.kept.get(file);
    if (!p) {
      p = (async () => {
        try {
          const reply = await fetch(`${this.base}voice/${file}`);
          if (!reply.ok) throw new Error(`HTTP ${reply.status}`);
          return await this.ctx.decodeAudioData(await reply.arrayBuffer());
        } catch (e) { console.warn(`No recording ${file}:`, e); this.kept.delete(file); return undefined; }
      })();
      this.kept.set(file, p);
      if (this.kept.size > KEEP) this.kept.delete(this.kept.keys().next().value!);
    }
    return p;
  }
}
