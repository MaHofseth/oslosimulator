import type { RecordInfo } from '../world/areas/bigdipper/place';

/** As many records as one can carry. */
export const ARMFUL = 8;
export const kr = (n: number): string => `kr ${n.toLocaleString('nb-NO')}`;

/** Records on their way from the shelf to the bag. */
export class Sale {
  /** Picked up, not paid for. The last one is on top. */
  readonly hand: RecordInfo[] = [];
  readonly bought: RecordInfo[] = [];
  spent = 0;
  /** The assistant has added them up and waits for the card. */
  rung = false;

  get total(): number { return this.hand.reduce((sum, r) => sum + r.price, 0); }
  /** False when there are too many to carry. */
  pick(r: RecordInfo): boolean {
    if (this.hand.length >= ARMFUL) return false;
    this.rung = false; // then she has to start again
    this.hand.push(r);
    return true;
  }
  putBack(): RecordInfo | undefined { this.rung = false; return this.hand.pop(); }
  /** Adds them up. Nothing to add up gives 0. */
  ring(): number { this.rung = this.hand.length > 0; return this.total; }
  /** Pays what was added up, and says how many records that was. */
  pay(): number {
    if (!this.rung) return 0;
    this.spent += this.total;
    this.bought.push(...this.hand);
    this.rung = false;
    return this.hand.splice(0).length;
  }
  /** Leaves everything that has not been paid for. */
  drop(): void { this.rung = false; this.hand.length = 0; }
}
