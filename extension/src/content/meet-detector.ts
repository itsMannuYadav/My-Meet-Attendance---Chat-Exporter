import type { MeetPhase } from '../shared/types';
import { isInCall, meetingCode } from './dom-adapter';

/** Meet rebuilds its toolbar now and then; only a sustained absence means the call is over. */
export const LEAVE_CONFIRM_MS = 3_000;
/** Joining this recently still counts as capturing from the start. */
export const FRESH_JOIN_MS = 15_000;

/** Follows landing → lobby → in-call → ended, using monotonic milliseconds. */
export class MeetDetector {
  phase: MeetPhase = 'landing';
  code: string | null = null;
  /** When the user was seen entering the call; null if the extension arrived when it was already running. */
  joinedAt: number | null = null;
  private missingSince: number | null = null;
  private sawOutside = false;

  /** Returns true when the phase or meeting changed. */
  update(doc: Document, pathname: string, now: number): boolean {
    const before = `${this.phase}|${this.code}`;
    const code = meetingCode(pathname);
    if (isInCall(doc)) {
      if (this.phase !== 'in-call') this.joinedAt = this.sawOutside ? now : null;
      this.phase = 'in-call';
      this.code = code ?? this.code;
      this.missingSince = null;
    } else {
      this.missingSince ??= now;
      if (this.phase === 'in-call') {
        if (now - this.missingSince < LEAVE_CONFIRM_MS) return false;
        this.phase = 'ended';
        this.joinedAt = null;
      } else if (this.phase !== 'ended' || code !== this.code) {
        this.phase = code ? 'lobby' : 'landing';
        this.code = code;
      }
      // A page still loading is not evidence that the user was outside the call.
      if (now - this.missingSince >= 1_000) this.sawOutside = true;
    }
    return `${this.phase}|${this.code}` !== before;
  }

  /** The hang-up button just vanished; the call may be ending, so the page should not be read. */
  get isDoubtful(): boolean {
    return this.phase === 'in-call' && this.missingSince !== null;
  }

  justJoined(now: number): boolean {
    return this.joinedAt !== null && now - this.joinedAt <= FRESH_JOIN_MS;
  }
}
