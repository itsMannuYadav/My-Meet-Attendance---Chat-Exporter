import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Correction, MeetingSession, StoredEvent, StoredMessage, StoredParticipant } from '../shared/types';

export interface MyMeetSchema extends DBSchema {
  sessions: { key: string; value: MeetingSession; indexes: { startedAt: number } };
  messages: { key: [string, string]; value: StoredMessage; indexes: { bySeq: [string, number] } };
  participants: { key: [string, string]; value: StoredParticipant; indexes: { bySession: string } };
  events: { key: number; value: StoredEvent; indexes: { bySession: string } };
  corrections: { key: [string, string]; value: Correction; indexes: { bySession: string } };
}

export type Database = IDBPDatabase<MyMeetSchema>;
export const ALL_STORES = ['sessions', 'messages', 'participants', 'events', 'corrections'] as const;

let opening: Promise<Database> | null = null;

export function database(): Promise<Database> {
  opening ??= openDB<MyMeetSchema>('my-meet', 1, {
    upgrade(db) {
      db.createObjectStore('sessions', { keyPath: 'id' }).createIndex('startedAt', 'startedAt');
      db.createObjectStore('messages', { keyPath: ['sessionId', 'key'] }).createIndex('bySeq', ['sessionId', 'seq'], { unique: true });
      db.createObjectStore('participants', { keyPath: ['sessionId', 'key'] }).createIndex('bySession', 'sessionId');
      db.createObjectStore('events', { keyPath: 'id', autoIncrement: true }).createIndex('bySession', 'sessionId');
      db.createObjectStore('corrections', { keyPath: ['sessionId', 'target'] }).createIndex('bySession', 'sessionId');
    },
    // A newer version of the extension wants to upgrade: let go so it is not blocked.
    blocking: () => void closeDatabase(),
    terminated: () => { opening = null; },
  }).catch((error: unknown) => {
    opening = null;
    throw error;
  });
  return opening;
}

export async function closeDatabase(): Promise<void> {
  const current = opening;
  opening = null;
  (await current?.catch(() => null))?.close();
}

/** Every message key of one session: [id] sorts before any [id, string], and arrays sort after strings. */
export function sessionRange(sessionId: string): IDBKeyRange {
  return IDBKeyRange.bound([sessionId], [sessionId, []]);
}
