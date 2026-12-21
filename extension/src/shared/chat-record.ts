import { OWN_SENDER, UNKNOWN_SENDER } from './constants';
import type { Correction, Epoch, MeetingSession, StoredMessage } from './types';
import { clock, type TimeFormat } from './utilities/time';

export type CorrectionMap = ReadonlyMap<string, string>;

export function correctionMap(corrections: Correction[]): CorrectionMap {
  return new Map(corrections.map((c) => [c.target, c.name]));
}

/** The name Meet showed, before any manual correction. */
export function originalSender(m: StoredMessage, session: Pick<MeetingSession, 'selfName'>): string {
  return m.senderName ?? (m.isSelf ? session.selfName ?? OWN_SENDER : UNKNOWN_SENDER);
}

/** Correction for this message, then for this sender, then what Meet showed. */
export function displaySender(m: StoredMessage, session: Pick<MeetingSession, 'selfName'>, fixes: CorrectionMap): string {
  const original = originalSender(m, session);
  // Unknown senders may be different people, so they are only ever corrected one message at a time.
  const bySender = original === UNKNOWN_SENDER ? undefined : fixes.get(`name:${original}`);
  return fixes.get(`msg:${m.key}`) ?? bySender ?? original;
}

export type TimeBasis = 'sent' | 'sent-minute' | 'captured';
type Timed = Pick<StoredMessage, 'originalTime' | 'capturedAt'>;

/**
 * Meet shows a message's time to the minute. When capture happened within that same minute the capture
 * second is accurate enough to show; otherwise only the minute is known.
 */
export function messageTime(m: Timed): { at: Epoch; basis: TimeBasis } {
  if (m.originalTime === null) return { at: m.capturedAt, basis: 'captured' };
  const delta = m.capturedAt - m.originalTime;
  return delta >= 0 && delta < 65_000 ? { at: m.capturedAt, basis: 'sent' } : { at: m.originalTime, basis: 'sent-minute' };
}

/** An asterisk marks a capture time standing in for a missing original. */
export function messageClock(m: Timed, f: TimeFormat): string {
  const { at, basis } = messageTime(m);
  return clock(at, f, basis !== 'sent-minute') + (basis === 'captured' ? '*' : '');
}

export function chronological(messages: StoredMessage[]): StoredMessage[] {
  return [...messages].sort((a, b) => messageTime(a).at - messageTime(b).at || a.seq - b.seq);
}
