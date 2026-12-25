import { glide } from './glide';
/**
 * The recordings in public/sounds/rail, cut by hand out of free ones (CC0 or CC BY, all from freesound.org) into loops without a seam: only
 * the calmest stretches are in them, so no voice and no cough comes round again. Each is fetched when it is first needed: a drive in an SL18
 * never loads the metro. `CREDITS` says whose they are; README.md and the menu name those who ask for it.
 */
interface Recording { file: string; /** Seconds before it repeats, for a loop. */ loop?: number; /** The sound's number on freesound.org, its maker, and the licence. */ from: readonly [id: number, by: string, licence: 'CC0' | 'CC BY 4.0' | 'CC BY 3.0'] }
/** A loop goes on for this long before its start and after its end, so that the few milliseconds a decoder adds or drops do not matter. */
const MARGIN = 0.12;
const loop = (file: string, seconds: number, ...from: Recording['from']): Recording => ({ file: `${file}.m4a`, loop: seconds, from });
export const RECORDINGS = {
  /** An MX3000 at a platform with its fans running; in the open at about 47 km/h, Blindern to Majorstuen; and in the tunnel at about 67, Nationaltheatret to Majorstuen. */
  mxIdle: loop('mx-idle', 5.55, 719466, 'alexarje', 'CC BY 4.0'),
  mxRoll: loop('mx-roll', 6.24, 60955, 'muvee69', 'CC0'),
  mxTunnel: loop('mx-tunnel', 6.16, 752724, 'Synthmankris', 'CC0'),
  /** An SL79 standing with its converter whirring (2020), and rolling through Grünerløkka (2009). */
  sl79Idle: loop('sl79-idle', 5.4, 541488, 'Lydmakeren', 'CC0'),
  sl79Roll: loop('sl79-roll', 6, 79120, 'elnitter', 'CC0'),
  /** Trams of other towns, for the SL18 and the SL95, of which there is no free recording from inside: a modern one in Leipzig, a rumbling low floor in Helsinki. */
  tramIdle: loop('tram-idle', 5.2, 613303, 'Garuda1982', 'CC0'),
  tramRoll: loop('tram-roll', 5.2, 613303, 'Garuda1982', 'CC0'),
  tramLow: loop('tram-low', 5.7, 254656, 'YleArkisto', 'CC BY 4.0'),
  /** A tram of the SL18's own family (CAF Urbos 100) going by in Liège: any of them heard from outside. */
  outRoll: loop('out-roll', 3.5, 861335, 'Valerie-Vivegnis', 'CC0'),
  /** Wheels crying in a curve in Leipzig, and four single wheels over the gap of a switch. */
  squeal: loop('squeal', 3.8, 565057, 'Garuda1982', 'CC BY 4.0'),
  knocks: { file: 'knocks.wav', from: [698204, 'alexdarek', 'CC0'] },
  doorOpen: { file: 'door-open.m4a', from: [499133, 'KrystofJakobe', 'CC BY 3.0'] },
  doorClose: { file: 'door-close.m4a', from: [499132, 'KrystofJakobe', 'CC BY 3.0'] },
  air: { file: 'air.m4a', from: [388568, 'totalcult', 'CC0'] },
  /** The platforms at Jernbanetorget between two trains, a street in the middle of Oslo between two trams, and rain on a street and on a roof. */
  station: loop('station', 5.95, 60956, 'muvee69', 'CC0'),
  city: loop('city', 7, 586404, 'LarsErikErtzgaardRingen', 'CC0'),
  rain: loop('rain', 6.4, 470484, 'Biavone', 'CC0'),
  rainRoof: loop('rain-roof', 5.2, 679357, 'JohanHauskater', 'CC0'),
} satisfies Record<string, Recording>;
export type Name = keyof typeof RECORDINGS;

export class Shelf {
  private readonly has = new Map<Name, AudioBuffer>();
  private readonly asked = new Map<Name, Promise<void>>();
  /** `spare` is played instead of a loop that could not be had. */
  constructor(private readonly ctx: BaseAudioContext, private readonly spare: AudioBuffer, private readonly base = '/') {}

  /** The recording, or nothing as long as it is not here yet; asking for it sends for it. */
  get(name: Name): AudioBuffer | undefined { if (!this.asked.has(name)) void this.load(name); return this.has.get(name); }
  load(name: Name): Promise<void> {
    let p = this.asked.get(name);
    if (!p) {
      const r: Recording = RECORDINGS[name];
      this.asked.set(name, p = (async () => {
        try {
          const reply = await fetch(`${this.base}sounds/rail/${r.file}`);
          if (!reply.ok) throw new Error(`HTTP ${reply.status}`);
          this.has.set(name, await this.ctx.decodeAudioData(await reply.arrayBuffer()));
        } catch { if (r.loop) this.has.set(name, this.spare); }
      })());
    }
    return p;
  }
  /** From where to where a buffer of this loop repeats, seconds; the spare one as a whole. */
  span(name: Name, b: AudioBuffer): readonly [number, number] { const r: Recording = RECORDINGS[name]; return b === this.spare ? [0, b.duration] : [MARGIN, MARGIN + r.loop!]; }
}

/** One loop that is always on, louder and softer, faster and slower, and changed for another without a click. */
export class Bed {
  readonly gain: GainNode;
  private now?: { name: Name; src: AudioBufferSourceNode; fade: GainNode };
  constructor(private readonly ctx: BaseAudioContext, private readonly shelf: Shelf, to: AudioNode) { this.gain = ctx.createGain(); this.gain.gain.value = 0; this.gain.connect(to); }

  /** Which loop, how loud, and how fast next to the speed it was recorded at. Every frame. */
  play(name: Name, level: number, rate = 1, soon = 0.08): void {
    const { ctx } = this, t = ctx.currentTime;
    glide(this.gain.gain, level, t, soon);
    if (this.now?.name !== name && level > 0) {
      const buffer = this.shelf.get(name);
      if (buffer) {
        const src = ctx.createBufferSource(), fade = ctx.createGain(), [from, to] = this.shelf.span(name, buffer), old = this.now;
        src.buffer = buffer; src.loop = true; src.loopStart = from; src.loopEnd = to;
        fade.gain.setValueAtTime(0, t); fade.gain.linearRampToValueAtTime(1, t + 0.25);
        src.connect(fade).connect(this.gain); src.start(t, from + Math.random() * (to - from));
        if (old) { old.fade.gain.setTargetAtTime(0, t, 0.08); old.src.stop(t + 0.6); }
        this.now = { name, src, fade };
      }
    }
    glide(this.now?.src.playbackRate, rate, t, 0.05);
  }
}
