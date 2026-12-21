import { RESUME_WINDOW_MS } from '../../shared/constants';
import type { CaptureBatch, ResumeData } from '../../shared/messages';
import type { Epoch, ExportEntry, GapCode, MeetingSession, SessionBundle, SessionStatus, StoredMessage } from '../../shared/types';
import { ALL_STORES, database, sessionRange, type Database } from '../indexeddb';

export interface NewSession {
  code: string | null;
  url: string;
  title: string | null;
  at: Epoch;
  gaps: GapCode[];
}

export async function createSession(input: NewSession): Promise<MeetingSession> {
  const session: MeetingSession = {
    id: crypto.randomUUID(), code: input.code, url: input.url, title: input.title, customTitle: null, selfName: null,
    hostName: null, startedAt: input.at, endedAt: null, lastActivityAt: input.at, status: 'active', stoppedByUser: false,
    gaps: input.gaps, messageCount: 0, participantCount: 0, lastMessageAt: null, exports: [],
  };
  const db = await database();
  const tx = db.transaction(['sessions', 'events'], 'readwrite');
  void tx.objectStore('sessions').add(session);
  void tx.objectStore('events').add({ sessionId: session.id, at: input.at, kind: 'started' });
  await tx.done;
  return session;
}

/** The session a start with this code should continue, if it was cut off a moment ago. */
export async function findResumable(code: string | null, now: Epoch): Promise<MeetingSession | null> {
  if (!code) return null;
  const sessions = await listSessions();
  return sessions.find((s) => s.code === code && !s.stoppedByUser && now - s.lastActivityAt < RESUME_WINDOW_MS && now >= s.startedAt) ?? null;
}

export async function resumeData(sessionId: string): Promise<ResumeData | null> {
  const db = await database();
  const session = await db.get('sessions', sessionId);
  if (!session) return null;
  const [participants, messages] = await Promise.all([
    db.getAllFromIndex('participants', 'bySession', sessionId),
    db.getAll('messages', sessionRange(sessionId)),
  ]);
  return {
    sessionId,
    startedAt: session.startedAt,
    lastActivityAt: session.lastActivityAt,
    gaps: session.gaps,
    participants: participants.map(({ sessionId: _, ...record }) => record),
    known: messages.map((m) => ({
      key: m.key, text: m.revisions.at(-1)?.text ?? m.text, senderName: m.senderName, originalTimeText: m.originalTimeText,
    })),
  };
}

/**
 * Saves a batch in one transaction, so it is stored entirely or not at all. Safe to repeat: known message keys
 * are skipped. Returns false when the session has been deleted.
 */
export async function applyBatch(batch: CaptureBatch): Promise<boolean> {
  const db = await database();
  const tx = db.transaction(['sessions', 'messages', 'participants', 'events'], 'readwrite');
  const sessions = tx.objectStore('sessions');
  const session = await sessions.get(batch.sessionId);
  if (!session) {
    await tx.done;
    return false;
  }
  const messages = tx.objectStore('messages');
  for (const message of batch.messages) {
    if (await messages.getKey([session.id, message.key])) continue;
    session.messageCount += 1;
    session.lastMessageAt = message.capturedAt;
    await messages.add({ ...message, sessionId: session.id, seq: session.messageCount, revisions: [] });
  }
  for (const edit of batch.edits) {
    const stored = await messages.get([session.id, edit.key]);
    if (!stored || (stored.revisions.at(-1)?.text ?? stored.text) === edit.text) continue;
    stored.revisions.push({ at: edit.at, text: edit.text });
    await messages.put(stored);
  }
  const participants = tx.objectStore('participants');
  for (const p of batch.participants) await participants.put({ ...p, sessionId: session.id });
  if (batch.participants.length) session.participantCount = await participants.index('bySession').count(session.id);
  for (const event of batch.events) void tx.objectStore('events').add({ ...event, sessionId: session.id });

  session.gaps = batch.gaps;
  session.selfName = batch.selfName ?? session.selfName;
  session.hostName = batch.hostName ?? session.hostName;
  session.title = batch.title ?? session.title;
  session.lastActivityAt = Math.max(session.lastActivityAt, batch.at);
  await sessions.put(session);
  await tx.done;
  return true;
}

async function patch(id: string, change: (s: MeetingSession) => void): Promise<MeetingSession | null> {
  const db = await database();
  const tx = db.transaction('sessions', 'readwrite');
  const session = await tx.store.get(id);
  if (session) {
    change(session);
    await tx.store.put(session);
  }
  await tx.done;
  return session ?? null;
}

export function setStatus(id: string, status: SessionStatus, at: Epoch, stoppedByUser = false): Promise<MeetingSession | null> {
  return patch(id, (s) => {
    s.status = status;
    s.stoppedByUser = stoppedByUser;
    s.lastActivityAt = Math.max(s.lastActivityAt, at);
    s.endedAt = status === 'ended' || status === 'interrupted' ? s.lastActivityAt : null;
    if (status === 'interrupted' && !s.gaps.includes('interrupted')) s.gaps = [...s.gaps, 'interrupted'];
  });
}

export function renameSession(id: string, title: string): Promise<MeetingSession | null> {
  return patch(id, (s) => { s.customTitle = title.trim() || null; });
}

export function recordExport(id: string, entry: ExportEntry): Promise<MeetingSession | null> {
  return patch(id, (s) => { s.exports = [...s.exports, entry].slice(-50); });
}

export async function getSession(id: string): Promise<MeetingSession | null> {
  return (await (await database()).get('sessions', id)) ?? null;
}

/** Newest first. */
export async function listSessions(): Promise<MeetingSession[]> {
  return (await (await database()).getAllFromIndex('sessions', 'startedAt')).reverse();
}

export async function getMessages(id: string): Promise<StoredMessage[]> {
  return (await database()).getAllFromIndex('messages', 'bySeq', sessionRange(id));
}

export async function getBundle(id: string): Promise<SessionBundle | null> {
  const db = await database();
  const tx = db.transaction(ALL_STORES, 'readonly');
  const [session, messages, participants, events, corrections] = await Promise.all([
    tx.objectStore('sessions').get(id),
    tx.objectStore('messages').index('bySeq').getAll(sessionRange(id)),
    tx.objectStore('participants').index('bySession').getAll(id),
    tx.objectStore('events').index('bySession').getAll(id),
    tx.objectStore('corrections').index('bySession').getAll(id),
  ]);
  return session ? { session, messages, participants, events, corrections } : null;
}

export async function deleteSession(id: string): Promise<void> {
  await deleteSessions(await database(), [id]);
}

async function deleteSessions(db: Database, ids: string[]): Promise<void> {
  const tx = db.transaction(ALL_STORES, 'readwrite');
  for (const id of ids) {
    void tx.objectStore('sessions').delete(id);
    void tx.objectStore('messages').delete(sessionRange(id));
    void tx.objectStore('corrections').delete(sessionRange(id));
    void tx.objectStore('participants').delete(sessionRange(id));
    for (const key of await tx.objectStore('events').index('bySession').getAllKeys(id)) void tx.objectStore('events').delete(key);
  }
  await tx.done;
}

export async function deleteEverything(): Promise<void> {
  const tx = (await database()).transaction(ALL_STORES, 'readwrite');
  await Promise.all([...ALL_STORES.map((name) => tx.objectStore(name).clear()), tx.done]);
}

const isFinished = (s: MeetingSession) => s.status === 'ended' || s.status === 'interrupted';

/** Applies the retention period. Returns how many meetings were removed. */
export async function purgeExpired(retentionDays: number, now: Epoch): Promise<number> {
  if (retentionDays <= 0) return 0;
  const limit = now - retentionDays * 86_400_000;
  const expired = (await listSessions()).filter((s) => isFinished(s) && s.lastActivityAt < limit).map((s) => s.id);
  if (expired.length) await deleteSessions(await database(), expired);
  return expired.length;
}

/** With "Save meeting history" off, finished meetings are removed. */
export async function purgeFinished(exceptId: string | null): Promise<number> {
  const ids = (await listSessions()).filter((s) => isFinished(s) && s.id !== exceptId).map((s) => s.id);
  if (ids.length) await deleteSessions(await database(), ids);
  return ids.length;
}

/** After a crash, sessions still marked live have no tab. They end at their last saved moment. */
export async function closeOrphans(liveIds: Set<string>): Promise<string[]> {
  const orphans = (await listSessions()).filter((s) => !isFinished(s) && !liveIds.has(s.id));
  for (const s of orphans) await setStatus(s.id, 'interrupted', s.lastActivityAt);
  return orphans.map((s) => s.id);
}
