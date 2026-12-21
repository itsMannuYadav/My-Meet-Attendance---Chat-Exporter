import { attendanceRows, CONFIDENCE_LABEL, intervalEnd, type AttendanceRow } from '../shared/attendance';
import { correctionMap } from '../shared/chat-record';
import { gapNotes, sessionTitle } from '../shared/completeness';
import type { SessionBundle } from '../shared/types';
import { isoDate, isoDateTime, type TimeFormat } from '../shared/utilities/time';
import { isLive } from './txt-exporter';

export const CSV_COLUMNS = [
  'Meeting ID', 'Meeting Title', 'Participant Name', 'Participant Identifier', 'First Join Time', 'Last Leave Time',
  'Total Duration Minutes', 'Number Of Sessions', 'Session Details', 'Attendance Source', 'Confidence', 'Record Status',
] as const;

/** Excel and Sheets run cells starting with these as formulas, even after leading whitespace. */
const FORMULA_START = /^\s*[=+\-@\uff1d\uff0b\uff0d\uff20]/;

/** One line, and never executable. */
export function safeText(value: string): string {
  const flat = value.replace(/[\r\n\t\u2028\u2029]+/g, ' ');
  return FORMULA_START.test(flat) ? `'${flat.trimStart()}` : flat;
}

export function csvField(value: string | number): string {
  const text = typeof value === 'number' ? String(value) : safeText(value);
  return /[",;]|^\s|\s$/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function minutes(ms: number): number {
  return Math.round(ms / 6000) / 10;
}

function details(row: AttendanceRow, f: TimeFormat): string {
  const spans = row.intervals.map((i) => {
    const end = intervalEnd(i);
    const from = i.startEvidence === 'first-seen' ? 'seen from' : i.startEvidence === 'resumed' ? 'capture resumed' : 'joined';
    return `${from} ${isoDateTime(i.start, f)} to ${isoDateTime(end, f)} (${minutes(end - i.start)} min)`;
  });
  return `${spans.join('; ')} [${f.zone}]`;
}

function rowsOf(bundle: SessionBundle, f: TimeFormat): Array<Array<string | number>> {
  const { session } = bundle;
  const state = isLive(bundle) ? 'Live meeting data, may change' : 'Final';
  const general = gapNotes(session, 'people').map((n) => n.replace(/\.$/, ''));
  return attendanceRows(bundle.participants, correctionMap(bundle.corrections)).map((row) => [
    session.code ?? session.id,
    sessionTitle(session),
    row.name,
    row.identifier ?? 'Unavailable',
    isoDateTime(row.first, f),
    row.present ? 'Still present' : isoDateTime(row.last, f),
    minutes(row.durationMs),
    row.sessions,
    details(row, f),
    'Google Meet page (browser observation)',
    CONFIDENCE_LABEL[row.confidence],
    [state, ...row.notes, ...general].join('. '),
  ]);
}

export function attendanceCsv(bundle: SessionBundle, f: TimeFormat): string {
  const lines = [[...CSV_COLUMNS], ...rowsOf(bundle, f)].map((r) => r.map(csvField).join(','));
  return '\ufeff' + lines.join('\r\n') + '\r\n';
}

/** Tab-separated, so it pastes into spreadsheet cells. */
export function attendanceTsv(bundle: SessionBundle, f: TimeFormat): string {
  const columns = [2, 4, 5, 6, 7, 10];
  return [[...CSV_COLUMNS], ...rowsOf(bundle, f)]
    .map((r) => columns.map((i) => (typeof r[i] === 'number' ? r[i] : safeText(String(r[i])))).join('\t'))
    .join('\n');
}

export function attendanceFilename(bundle: Pick<SessionBundle, 'session'>, f: TimeFormat): string {
  return `MyMeet_Attendance_${isoDate(bundle.session.startedAt, f)}.csv`;
}
