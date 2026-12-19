/** Metres from the door at which nobody sees a new bouquet being put out. */
const GONE = 45;

/** Where the bouquet from outside the shop is. No graphics here. */
export class Flowers {
  at: 'bucket' | 'hand' | 'given' = 'bucket';
  /** How many the assistant has been given. */
  given = 0;

  take(): boolean { if (this.at !== 'bucket') return false; this.at = 'hand'; return true; }
  give(): boolean { if (this.at !== 'hand') return false; this.at = 'given'; this.given++; return true; }
  /** Whoever goes away without having given them leaves them where they were. */
  putBack(): boolean { if (this.at !== 'hand') return false; this.at = 'bucket'; return true; }
  /** Somebody is so far from the door. True when a new one has just been put out. */
  step(away: number): boolean { if (this.at !== 'given' || away < GONE) return false; this.at = 'bucket'; return true; }
}
