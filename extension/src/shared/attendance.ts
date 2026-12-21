import type { CorrectionMap } from './chat-record';
import type { Epoch, ParticipantRecord, PresenceInterval } from './types';

export type AttendanceConfidence = 'observed' | 'estimated' | 'incomplete';

export const CONFIDENCE_LABEL: Record<AttendanceConfidence, string> = {
  observed: 'Observed',
  estimated: 'Estimated',
  incomplete: 'Incomplete',
};

export const CONFIDENCE_HELP: Record<AttendanceConfidence, string> = {
  observed: 'Every join and departure was seen as it happened, or the person was still there when capture ended.',
  estimated: 'At least one time is approximate, usually because the person was already there when capture started.',
  incomplete: 'Capture was interrupted or the person dropped out of view. The duration is a minimum.',
};

export interface AttendanceRow {
  key: string;
  name: string;
  originalName: string;
  identifier: string | null;
  isSelf: boolean;
  isHost: boolean;
  aliases: string[];
  first: Epoch;
  last: Epoch;
  present: boolean;
  durationMs: number;
  /** Times the person joined, as far as is known. A capture gap is not a new join. */
  sessions: number;
  intervals: PresenceInterval[];
  confidence: AttendanceConfidence;
  notes: string[];
}

export function intervalEnd(i: PresenceInterval): Epoch {
  return Math.max(i.start, i.end ?? i.lastSeen);
}

/** Total covered time. Overlaps count once. */
export function coveredMs(intervals: PresenceInterval[]): number {
  let total = 0;
  let reached = -Infinity;
  for (const i of [...intervals].sort((a, b) => a.start - b.start)) {
    const end = intervalEnd(i);
    if (end <= reached) continue;
    total += end - Math.max(i.start, reached);
    reached = end;
  }
  return total;
}

export function attendanceRow(record: ParticipantRecord, fixes: CorrectionMap = new Map()): AttendanceRow | null {
  const { intervals } = record;
  const firstInterval = intervals[0];
  const lastInterval = intervals.at(-1);
  if (!firstInterval || !lastInterval) return null;

  const interrupted = intervals.some((i) => i.endEvidence === 'interrupted');
  const lostSight = intervals.some((i) => i.endEvidence === 'last-seen');
  const approximate = intervals.some((i) => i.startEvidence === 'first-seen');

  const notes: string[] = [];
  if (firstInterval.startEvidence === 'first-seen') notes.push('Already present when first seen, may have joined earlier');
  else if (approximate) notes.push('A rejoin time is approximate');
  if (interrupted) notes.push('Capture was interrupted, time in the gap is not counted');
  if (lostSight) notes.push('Dropped out of view, the duration is a minimum');
  if (lastInterval.endEvidence === 'capture-ended') notes.push('Still present when capture ended');

  return {
    key: record.key,
    name: fixes.get(`name:${record.name}`) ?? record.name,
    originalName: record.name,
    identifier: record.ids.at(-1) ?? null,
    isSelf: record.isSelf,
    isHost: record.isHost,
    aliases: record.aliases,
    first: firstInterval.start,
    last: Math.max(...intervals.map(intervalEnd)),
    present: lastInterval.end === null,
    durationMs: coveredMs(intervals),
    sessions: Math.max(1, intervals.filter((i) => i.startEvidence !== 'resumed').length),
    intervals,
    confidence: interrupted || lostSight ? 'incomplete' : approximate ? 'estimated' : 'observed',
    notes,
  };
}

export function attendanceRows(records: ParticipantRecord[], fixes?: CorrectionMap): AttendanceRow[] {
  return records
    .map((r) => attendanceRow(r, fixes))
    .filter((r): r is AttendanceRow => r !== null)
    .sort((a, b) => a.first - b.first || a.name.localeCompare(b.name));
}
