import '../fixtures/mock-meet.js';
import type { MeetingSession, ParticipantRecord, SessionBundle, StoredMessage } from '../../src/shared/types';

export interface MockMeet {
  maxTiles: number; maxMessages: number; chatListName: string;
  join(id: string, name: string, o?: { self?: boolean; host?: boolean; announce?: boolean }): void;
  leave(id: string, o?: { announce?: boolean }): void;
  rename(id: string, name: string): void;
  hideFromList(n: number): void;
  toast(text: string): void;
  say(sender: string | null, text: string, time?: string, id?: string): string;
  edit(id: string, text: string): void;
  openChat(): void; openPeople(): void; closePanel(): void; enter(): void; lobby(account: string): void; end(): void;
}

export const mockMeet = (doc: Document): MockMeet =>
  (globalThis as unknown as { createMockMeet(d: Document): MockMeet }).createMockMeet(doc);

/** 21 December 2026, India time. */
export const at = (time: string, day = 21): number =>
  Date.parse(`2026-12-${String(day).padStart(2, '0')}T${time.length === 5 ? `${time}:00` : time}+05:30`);
export const IST = { zone: 'Asia/Kolkata', hour12: false };

export function session(over: Partial<MeetingSession> = {}): MeetingSession {
  return {
    id: 's1', code: 'abc-defg-hij', url: 'https://meet.google.com/abc-defg-hij', title: 'Physics, Class 12', customTitle: null,
    selfName: 'Anil Kapoor', hostName: null, startedAt: at('09:00'), endedAt: at('10:00'), lastActivityAt: at('10:00'), status: 'ended',
    stoppedByUser: true, gaps: [], messageCount: 0, participantCount: 0, lastMessageAt: null, exports: [], ...over,
  };
}

export function message(over: Partial<StoredMessage> = {}): StoredMessage {
  return {
    sessionId: 's1', key: `id:${over.seq ?? 1}`, seq: 1, senderName: 'Rahul Sharma', isSelf: false, senderConfidence: 'shown',
    text: 'Good morning sir.', originalTime: at('09:02'), originalTimeText: '9:02 AM', capturedAt: at('09:02:15'),
    source: 'meet-chat-panel', backlog: false, revisions: [], ...over,
  };
}

export function person(name: string, intervals: ParticipantRecord['intervals'], over: Partial<ParticipantRecord> = {}): ParticipantRecord {
  return { key: `id:${name}`, ids: [`spaces/x/devices/${name}`], name, aliases: [], isSelf: false, isHost: false, intervals, ...over };
}

export function bundle(over: Partial<SessionBundle> = {}): SessionBundle {
  return { session: session(), messages: [], participants: [], events: [], corrections: [], ...over };
}
