import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import { closeDatabase } from '../../src/database/indexeddb';
import { setCorrection } from '../../src/database/repositories/corrections';
import {
  applyBatch, closeOrphans, createSession, deleteEverything, deleteSession, findResumable, getBundle, getMessages, listSessions,
  purgeExpired, purgeFinished, renameSession, resumeData, setStatus,
} from '../../src/database/repositories/sessions';
import type { CaptureBatch } from '../../src/shared/messages';
import { at, message, person } from './helpers';

beforeEach(async () => {
  await closeDatabase();
  globalThis.indexedDB = new IDBFactory();
});

const open = (time = at('09:00'), code = 'abc-defg-hij') => createSession({ code, url: 'https://meet.google.com/abc', title: null, at: time, gaps: [] });
const batch = (sessionId: string, over: Partial<CaptureBatch> = {}): CaptureBatch => ({
  sessionId, at: at('09:10'), messages: [], edits: [], participants: [], events: [], gaps: [], selfName: null, hostName: null, title: null, ...over,
});
const { sessionId: _s, seq: _q, revisions: _r, ...raw } = message();

describe('records', () => {
  it('stores messages once even when a batch is delivered twice', async () => {
    const s = await open();
    const b = batch(s.id, { messages: [{ ...raw, key: 'a' }, { ...raw, key: 'b', text: 'दूसरा संदेश' }] });
    expect(await applyBatch(b)).toBe(true);
    await applyBatch(b);
    expect((await getMessages(s.id)).map((m) => [m.seq, m.key])).toEqual([[1, 'a'], [2, 'b']]);
    expect((await listSessions())[0]!.messageCount).toBe(2);
  });

  it('keeps the original text and sender when edited or corrected', async () => {
    const s = await open();
    await applyBatch(batch(s.id, { messages: [{ ...raw, key: 'a' }] }));
    await applyBatch(batch(s.id, { edits: [{ key: 'a', text: 'changed', at: 5 }] }));
    await setCorrection(s.id, 'name:Rahul Sharma', 'Rahul', 1);
    const b = (await getBundle(s.id))!;
    expect(b.messages[0]).toMatchObject({ senderName: 'Rahul Sharma', text: 'Good morning sir.', revisions: [{ at: 5, text: 'changed' }] });
    expect(b.corrections).toHaveLength(1);
    await setCorrection(s.id, 'name:Rahul Sharma', ' ', 2);
    expect((await getBundle(s.id))!.corrections).toHaveLength(0);
  });

  it('separates meetings, including the same code on another day', async () => {
    const first = await open();
    await setStatus(first.id, 'ended', at('10:00'));
    expect(await findResumable('abc-defg-hij', at('09:00', 22))).toBeNull();
    const second = await open(at('09:00', 22));
    await applyBatch(batch(first.id, { messages: [{ ...raw, key: 'a' }] }));
    await applyBatch(batch(second.id, { messages: [{ ...raw, key: 'a' }] }));
    expect(await getMessages(first.id)).toHaveLength(1);
    expect((await listSessions()).map((s) => s.id)).toEqual([second.id, first.id]);
  });

  it('continues a recently interrupted session, but not one the user stopped', async () => {
    const s = await open();
    await setStatus(s.id, 'interrupted', at('09:20'));
    expect((await findResumable('abc-defg-hij', at('09:25')))?.id).toBe(s.id);
    expect(await findResumable('abc-defg-hij', at('09:45'))).toBeNull();
    await setStatus(s.id, 'ended', at('09:26'), true);
    expect(await findResumable('abc-defg-hij', at('09:27'))).toBeNull();
  });

  it('recovers after a crash: data intact, session marked interrupted at its last saved moment', async () => {
    const s = await open();
    await applyBatch(batch(s.id, { at: at('09:30'), messages: [{ ...raw, key: 'a' }], participants: [person('Asha', [])] }));
    await closeDatabase();
    expect(await closeOrphans(new Set())).toEqual([s.id]);
    const b = (await getBundle(s.id))!;
    expect(b.session).toMatchObject({ status: 'interrupted', endedAt: at('09:30'), gaps: ['interrupted'], participantCount: 1 });
    expect((await resumeData(s.id))!.known).toEqual([expect.objectContaining({ key: 'a' })]);
  });

  it('refuses batches for a deleted session', async () => {
    const s = await open();
    await deleteSession(s.id);
    expect(await applyBatch(batch(s.id, { messages: [{ ...raw, key: 'a' }] }))).toBe(false);
    expect(await getMessages(s.id)).toHaveLength(0);
  });

  it('deletes one meeting completely and leaves the others', async () => {
    const a = await open();
    const b = await open(at('11:00'), 'xyz-abcd-efg');
    for (const s of [a, b]) {
      await applyBatch(batch(s.id, { messages: [{ ...raw, key: 'k' }], participants: [person('Asha', [])], events: [{ at: 1, kind: 'joined' }] }));
      await setCorrection(s.id, 'msg:k', 'X', 1);
    }
    await deleteSession(a.id);
    expect(await getBundle(a.id)).toBeNull();
    const rest = (await getBundle(b.id))!;
    expect([rest.messages, rest.participants, rest.corrections, rest.events].map((l) => l.length)).toEqual([1, 1, 1, 2]);
    await deleteEverything();
    expect(await listSessions()).toEqual([]);
  });

  it('applies retention only to finished meetings', async () => {
    const old = await open(at('09:00', 1));
    await setStatus(old.id, 'ended', at('10:00', 1));
    const running = await open(at('09:00', 1), 'run-ning-now');
    expect(await purgeExpired(0, at('09:00'))).toBe(0);
    expect(await purgeExpired(7, at('09:00'))).toBe(1);
    expect((await listSessions()).map((s) => s.id)).toEqual([running.id]);
    expect(await purgeFinished(null)).toBe(0);
  });

  it('renames without touching the detected title', async () => {
    const s = await open();
    expect(await renameSession(s.id, ' Physics ')).toMatchObject({ customTitle: 'Physics', title: null });
  });
});
