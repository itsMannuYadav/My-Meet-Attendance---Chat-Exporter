import type { Epoch } from '../types';

/** A jump this large between ticks means the computer slept or the tab was frozen. */
export const SLEEP_GAP_MS = 120_000;

/**
 * Wall-clock time that does not move when the user changes the computer's clock mid-meeting: one wall reading
 * plus a monotonic counter.
 */
export class SteadyClock {
  private base: Epoch;
  private origin: number;
  private lastTick: number;
  private lastWall: Epoch;

  constructor(
    notBefore: Epoch = 0,
    private readonly wall: () => number = Date.now,
    private readonly monotonic: () => number = () => performance.now(),
  ) {
    this.base = Math.max(this.wall(), notBefore);
    this.origin = this.lastTick = this.monotonic();
    this.lastWall = this.wall();
  }

  now(): Epoch {
    return Math.round(this.base + (this.monotonic() - this.origin));
  }

  /**
   * Call regularly. Returns true after a sleep. Some systems freeze the monotonic counter while asleep, so a
   * forward wall jump counts too; it then becomes the new base. A backward jump is only a clock correction.
   */
  tick(): boolean {
    const mono = this.monotonic();
    const wall = this.wall();
    const monoGap = mono - this.lastTick;
    const wallGap = wall - this.lastWall;
    this.lastTick = mono;
    this.lastWall = wall;
    if (monoGap >= SLEEP_GAP_MS) return true;
    if (wallGap - monoGap >= SLEEP_GAP_MS) {
      this.base = Math.max(this.now() + (wallGap - monoGap), this.now());
      this.origin = mono;
      return true;
    }
    return false;
  }
}
