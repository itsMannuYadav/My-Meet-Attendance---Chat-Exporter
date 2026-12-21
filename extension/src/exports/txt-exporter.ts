import { chronological, correctionMap, displaySender, messageClock, messageTime } from '../shared/chat-record';
import { gapNotes, sessionTitle } from '../shared/completeness';
import { PRODUCT_NAME } from '../shared/constants';
import type { SessionBundle } from '../shared/types';
import { clock, duration, fileStamp, shortDate, type TimeFormat } from '../shared/utilities/time';

export const LIVE_NOTE = 'Live meeting data — this report may change as new information is captured.';
const RULE = '----------------------------------------';

export function isLive(bundle: Pick<SessionBundle, 'session'>): boolean {
  return bundle.session.status === 'active' || bundle.session.status === 'paused';
}

/** The message blocks alone, as used by Copy chat. */
export function chatBody(bundle: SessionBundle, f: TimeFormat): string {
  const fixes = correctionMap(bundle.corrections);
  return chronological(bundle.messages)
    .map((m) => {
      const edits = m.revisions.map((r) => `\n[Edited ${clock(r.at, f)}] ${r.text}`).join('');
      return `${messageClock(m, f)} | ${displaySender(m, bundle.session, fixes)}\n${m.text}${edits}`;
    })
    .join('\n\n');
}

export function chatTxt(bundle: SessionBundle, f: TimeFormat): string {
  const { session, messages } = bundle;
  const live = isLive(bundle);
  const end = session.endedAt ?? session.lastActivityAt;
  const lines = [
    PRODUCT_NAME.toUpperCase(),
    `Meeting: ${sessionTitle(session)}`,
    ...(session.code && sessionTitle(session) !== session.code ? [`Meeting code: ${session.code}`] : []),
    `Date: ${shortDate(session.startedAt, f)}`,
    `Capture started: ${clock(session.startedAt, f)}`,
    `Capture ended: ${live ? 'still running' : clock(end, f)}`,
    `Total duration: ${duration(end - session.startedAt)}`,
    `Messages captured: ${messages.length}`,
    `Time zone: ${f.zone}`,
  ];

  const notes = gapNotes(session, 'chat');
  if (live) notes.unshift(LIVE_NOTE);
  if (messages.some((m) => messageTime(m).basis === 'captured')) {
    notes.push('* Google Meet showed no time for this message, so the time it was captured is given.');
  }
  if (notes.length) lines.push('', 'Please note:', ...notes.map((n) => `- ${n}`));

  lines.push('', RULE, '', messages.length ? chatBody(bundle, f) : 'No messages were captured.', '', RULE, '', 'END OF CHAT RECORD', '');
  // The BOM and CRLF make Hindi text and line breaks open correctly in every version of Notepad.
  return '\ufeff' + lines.join('\n').replace(/\r?\n/g, '\r\n');
}

export function chatFilename(bundle: Pick<SessionBundle, 'session'>, f: TimeFormat): string {
  return `MyMeet_Chat_${fileStamp(bundle.session.startedAt, f)}.txt`;
}
