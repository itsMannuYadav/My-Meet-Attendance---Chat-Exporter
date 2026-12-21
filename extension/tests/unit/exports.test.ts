import { describe, expect, it } from 'vitest';
import { attendanceCsv, attendanceFilename, attendanceTsv, csvField, CSV_COLUMNS } from '../../src/exports/csv-exporter';
import { chatFilename, chatTxt, LIVE_NOTE } from '../../src/exports/txt-exporter';
import { displaySender } from '../../src/shared/chat-record';
import { at, bundle, IST, message, person, session } from './helpers';

/** A strict RFC 4180 reader, so the test does not share the exporter's assumptions. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [[]];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; } else if (c === '"') quoted = false; else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1)!.push(field); field = ''; }
    else if (c === '\r' && text[i + 1] === '\n') { rows.at(-1)!.push(field); field = ''; rows.push([]); i++; }
    else field += c;
  }
  return rows.slice(0, -1);
}

const present = (from: string, to: string) => ({
  start: at(from), startEvidence: 'announced' as const, end: at(to), endEvidence: 'announced' as const, lastSeen: at(to),
});

describe('TXT', () => {
  const messages = [
    message({ seq: 2, key: 'b', senderName: 'Priya Singh', text: 'Sir, could you explain\nquestion number 4?', originalTime: at('09:03'), capturedAt: at('09:03:21') }),
    message({ seq: 1, key: 'a' }),
    message({ seq: 3, key: 'c', senderName: null, isSelf: true, text: 'हाँ, समझाता हूँ 👍', originalTime: at('09:04'), capturedAt: at('09:04:10') }),
  ];

  it('orders messages and shows names, times and original text', () => {
    const txt = chatTxt(bundle({ messages }), IST).replaceAll('\r\n', '\n');
    expect(txt.startsWith('\ufeffMY MEET ATTENDANCE & CHAT EXPORTER\nMeeting: Physics, Class 12')).toBe(true);
    expect(txt).toContain('09:02:15 | Rahul Sharma\nGood morning sir.\n\n09:03:21 | Priya Singh\nSir, could you explain\nquestion number 4?\n\n09:04:10 | Anil Kapoor\nहाँ, समझाता हूँ 👍');
    expect(txt).toContain('Messages captured: 3');
    expect(txt).toContain('Total duration: 1 h 00 min');
    expect(txt.trimEnd().endsWith('END OF CHAT RECORD')).toBe(true);
  });

  it('shows only the minute when the second is unknown, and marks capture times', () => {
    const txt = chatTxt(bundle({ messages: [
      message({ key: 'a', seq: 1, capturedAt: at('09:30') }),
      message({ key: 'b', seq: 2, originalTime: null, originalTimeText: null, capturedAt: at('09:31:05'), senderName: null, senderConfidence: 'unknown' }),
    ] }), IST);
    expect(txt).toContain('09:02 | Rahul Sharma');
    expect(txt).toContain('09:31:05* | Unknown sender');
    expect(txt).toContain('* Google Meet showed no time');
  });

  it('calls the user "You" while their name is unknown, and one correction covers all their messages', () => {
    const own = [1, 2].map((seq) => message({ seq, key: `o${seq}`, senderName: null, isSelf: true }));
    const nameless = session({ selfName: null });
    expect(own.map((m) => displaySender(m, nameless, new Map()))).toEqual(['You', 'You']);
    expect(own.map((m) => displaySender(m, nameless, new Map([['name:You', 'Mannu Yadav']])))).toEqual(['Mannu Yadav', 'Mannu Yadav']);
    expect(displaySender(message({ senderName: null }), nameless, new Map())).toBe('Unknown sender');
  });

  it('applies corrections, keeps the edit history and lists known gaps', () => {
    const txt = chatTxt(bundle({
      session: session({ gaps: ['late-start', 'people-partial'], status: 'active' }),
      messages: [message({ revisions: [{ at: at('09:05'), text: 'Good morning ma’am.' }] })],
      corrections: [{ sessionId: 's1', target: 'name:Rahul Sharma', name: 'Rahul S. (Roll 14)', at: 0 }],
    }), IST);
    expect(txt).toContain('| Rahul S. (Roll 14)\r\nGood morning sir.\r\n[Edited 09:05:00] Good morning ma’am.');
    expect(txt).toContain('Capture started after the meeting began');
    expect(txt).not.toContain('full participant list');
    expect(txt).toContain(LIVE_NOTE);
  });

  it('names files after the meeting start', () => {
    expect(chatFilename(bundle(), IST)).toBe('MyMeet_Chat_2026-12-21_09-00.txt');
    expect(attendanceFilename(bundle(), IST)).toBe('MyMeet_Attendance_2026-12-21.csv');
  });
});

describe('CSV', () => {
  const participants = [
    person('Priya "PS" Singh, 12-B', [present('09:00', '09:35'), present('09:45', '10:00')]),
    person('=HYPERLINK("http://evil","x")', [present('09:01', '09:02')]),
    person('राहुल\nशर्मा', [present('09:02', '09:03')]),
  ].map((p) => ({ ...p, sessionId: 's1' }));

  it('round-trips through a strict parser with the agreed columns', () => {
    const csv = attendanceCsv(bundle({ participants }), IST);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const [head, ...rows] = parseCsv(csv.slice(1));
    expect(head).toEqual([...CSV_COLUMNS]);
    expect(rows).toHaveLength(3);
    for (const row of rows) expect(row).toHaveLength(12);
    expect(rows[0]!.slice(0, 8)).toEqual(['abc-defg-hij', 'Physics, Class 12', 'Priya "PS" Singh, 12-B',
      'spaces/x/devices/Priya "PS" Singh, 12-B', '2026-12-21 09:00:00', '2026-12-21 10:00:00', '50', '2']);
    expect(rows[0]![8]).toContain('joined 2026-12-21 09:45:00 to 2026-12-21 10:00:00 (15 min)');
    expect(rows[2]![2]).toBe('राहुल शर्मा');
  });

  it('neutralises formulas', () => {
    for (const bad of ['=1+1', '+91 98', '-2', '@SUM(A1)', '\t=1', ' =1', '＝1', '\r\n=1']) {
      expect(csvField(bad).replace(/^"/, '').startsWith("'"), JSON.stringify(bad)).toBe(true);
    }
    expect(csvField('Asha')).toBe('Asha');
    expect(attendanceTsv(bundle({ participants }), IST)).toContain("\n'=HYPERLINK");
  });

  it('never calls anything verified', () => {
    expect(attendanceCsv(bundle({ participants }), IST).toLowerCase()).not.toContain('verified');
  });
});
