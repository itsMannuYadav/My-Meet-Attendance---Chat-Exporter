// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CaptureController } from '../../src/content/capture-controller';
import { MeetDetector } from '../../src/content/meet-detector';
import { fail, type CaptureBatch, type Reply, type ToWorker } from '../../src/shared/messages';
import { at, mockMeet, type MockMeet } from './helpers';

const full = fail('quota', 'Storage is full.');
let meet: MockMeet;
let capture: CaptureController;
let batchReply: Reply;
let sent: ToWorker[];

const batches = () => sent.filter((m) => m.type === 'session/batch').map((m) => (m as { batch: CaptureBatch }).batch);
const texts = (list: CaptureBatch[]) => list.flatMap((b) => b.messages.map((m) => m.text));

beforeEach(async () => {
  vi.useFakeTimers({ now: at('12:31') });
  document.body.replaceChildren();
  history.replaceState(null, '', '/abc-defg-hij');
  meet = mockMeet(document);
  meet.enter();
  meet.openChat();
  sent = [];
  batchReply = { ok: true, value: undefined };
  vi.stubGlobal('chrome', { runtime: { id: 'test', sendMessage: async (m: ToWorker) => {
    sent.push(structuredClone(m));
    if (m.type === 'session/open') {
      return { ok: true, value: { sessionId: 's1', startedAt: Date.now(), lastActivityAt: Date.now(), known: [], participants: [], gaps: m.gaps } };
    }
    return m.type === 'session/batch' ? batchReply : { ok: true, value: undefined };
  } } });
  const detector = new MeetDetector();
  detector.update(document, location.pathname, performance.now());
  capture = new CaptureController(document, detector, () => {});
  expect(await capture.start()).toMatchObject({ ok: true });
  await vi.advanceTimersByTimeAsync(500);
});
afterEach(() => {
  capture.discard();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('keeps everything from failed saves and stores it, in order and once, when saving works again', async () => {
  batchReply = full;
  meet.join('d9', 'Ravi Kumar');
  meet.say('Asha', 'one', '12:31 PM');
  await vi.advanceTimersByTimeAsync(1_000);
  expect(capture.state).toBe('error');
  expect(capture.error).toBe('Storage is full.');
  meet.say('Asha', 'two', '12:31 PM');
  await vi.advanceTimersByTimeAsync(7_000);

  batchReply = { ok: true, value: undefined };
  sent = [];
  await vi.advanceTimersByTimeAsync(7_000);
  expect(texts(batches())).toEqual(['one', 'two']);
  expect(batches().flatMap((b) => b.participants.map((p) => p.name))).toContain('Ravi Kumar');
  expect(capture.state).toBe('active');
  expect(capture.error).toBeNull();
});

it('does not hammer full storage', async () => {
  batchReply = full;
  meet.say('Asha', 'one', '12:31 PM');
  sent = [];
  await vi.advanceTimersByTimeAsync(30_000);
  expect(batches().length).toBeGreaterThan(2);
  expect(batches().length).toBeLessThanOrEqual(7);
});

it('holds the last batch if the meeting ends while saving fails, and closes the record on retry', async () => {
  batchReply = full;
  meet.say('Asha', 'last words', '12:31 PM');
  await capture.finish(true);
  expect(capture.state).toBe('error');

  batchReply = { ok: true, value: undefined };
  sent = [];
  expect(await capture.command('start')).toMatchObject({ ok: true });
  expect(texts(batches())).toEqual(['last words']);
  expect(capture.state).toBe('idle');
});
