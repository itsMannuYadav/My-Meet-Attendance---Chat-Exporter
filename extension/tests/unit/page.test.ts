// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ToWorker } from '../../src/shared/messages';
import { at, mockMeet, type MockMeet } from './helpers';

/** The whole content script, with only the browser's extension interface replaced. */
let meet: MockMeet;
let sent: ToWorker[];
const statuses = () => sent.filter((m) => m.type === 'session/status').map((m) => (m as { status: string }).status);

beforeEach(async () => {
  vi.useFakeTimers({ now: at('12:31') });
  vi.resetModules();
  document.body.replaceChildren();
  delete (window as { __myMeetLoaded?: boolean }).__myMeetLoaded;
  history.replaceState(null, '', '/abc-defg-hij');
  sent = [];
  vi.stubGlobal('chrome', { runtime: { id: 'test', onMessage: { addListener() {} }, sendMessage: async (m: ToWorker) => {
    sent.push(structuredClone(m));
    if (m.type === 'page/hello') return { ok: true, value: { detectMeet: true, autoStart: true, consented: true, resume: null } };
    if (m.type === 'session/open') {
      return { ok: true, value: { sessionId: 's1', startedAt: Date.now(), lastActivityAt: Date.now(), known: [], participants: [], gaps: m.gaps } };
    }
    return { ok: true, value: undefined };
  } } });
  meet = mockMeet(document);
  meet.lobby('Anil Kapoor');
  await import('../../src/content/index');
  await vi.advanceTimersByTimeAsync(2_000);
  meet.enter();
  meet.join('d1', 'Asha Verma');
  await vi.advanceTimersByTimeAsync(2_100);
  expect(sent.some((m) => m.type === 'session/open')).toBe(true);
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// The end can be noticed by the page poll or by a scan of the page, whichever happens to run first.
it.each([0, 150, 350, 550, 750, 950])('closes the record when the call ends, whoever notices it first (page changes %i ms later)', async (offset) => {
  await vi.advanceTimersByTimeAsync(offset);
  meet.end();
  for (let i = 0; i < 24; i++) {
    await vi.advanceTimersByTimeAsync(250);
    document.body.append(document.createElement('i'));
  }
  expect(statuses()).toEqual(['ended']);
  expect(sent.filter((m) => m.type === 'page/state').at(-1)).toMatchObject({ state: { phase: 'ended', capture: 'idle' } });
});
