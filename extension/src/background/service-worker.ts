import { announceChange } from '../database/changes';
import { getSettings, getTab, getTabs, hasConsent, removeTab, setTab } from '../database/preferences';
import {
  applyBatch, closeOrphans, createSession, deleteEverything, findResumable, getSession, purgeExpired, purgeFinished,
  resumeData, setStatus,
} from '../database/repositories/sessions';
import { fail, type HelloReply, type Reply, type ToPage, type ToWorker } from '../shared/messages';
import { openDashboard, openPage } from '../shared/platform';
import type { TabState } from '../shared/types';

/*
 * The browser stops this worker after about 30 idle seconds, so it holds no state of its own: tabs are in
 * storage.session, records in IndexedDB. A reply is sent only after the data is committed.
 */

const ONBOARDING = 'src/onboarding/index.html';

function describe(error: unknown): Reply<never> {
  if (error instanceof DOMException && error.name === 'QuotaExceededError') {
    return fail('quota', 'Storage is full. Delete old meetings in Meeting history, then capture continues by itself.');
  }
  return fail('storage', 'The record could not be saved. The extension keeps trying; do not close the meeting tab.');
}

async function housekeeping(): Promise<void> {
  const live = new Set((await getTabs()).map((t) => t.sessionId).filter((id): id is string => id !== null));
  const closed = await closeOrphans(live);
  const settings = await getSettings();
  const removed = await purgeExpired(settings.retentionDays, Date.now());
  if (closed.length || removed) announceChange(null);
}

async function showBadge(state: TabState): Promise<void> {
  const badge = { active: ['REC', '#188038'], paused: ['II', '#F9AB00'], error: ['!', '#D93025'], idle: ['', '#5F6368'] } as const;
  const [text, color] = badge[state.capture];
  try {
    await chrome.action.setBadgeText({ tabId: state.tabId, text });
    await chrome.action.setBadgeBackgroundColor({ tabId: state.tabId, color });
  } catch {
    // The tab closed in the meantime.
  }
}

async function endTab(tabId: number): Promise<void> {
  const tab = await getTab(tabId);
  await removeTab(tabId);
  if (!tab?.sessionId) return;
  const session = await getSession(tab.sessionId);
  if (session && (session.status === 'active' || session.status === 'paused')) {
    await setStatus(session.id, 'interrupted', session.lastActivityAt);
    announceChange(session.id);
  }
}

async function hello(tabId: number, code: string | null): Promise<HelloReply> {
  const [settings, consented] = await Promise.all([getSettings(), hasConsent()]);
  // Only a capture that this very tab was running resumes unasked, after a refresh.
  const key = `resume:${tabId}`;
  let pending = (await chrome.storage.session.get(key))[key] as { sessionId: string } | undefined;
  await chrome.storage.session.remove(key);
  const tab = await getTab(tabId);
  if (!pending && tab?.sessionId && (tab.capture === 'active' || tab.capture === 'error')) {
    // The page crashed without saying goodbye.
    pending = { sessionId: tab.sessionId };
    await endTab(tabId);
  }
  const session = pending ? await findResumable(code, Date.now()) : null;
  return {
    detectMeet: settings.detectMeet,
    autoStart: consented && settings.detectMeet && !settings.askBeforeStart,
    consented,
    resume: consented && session && session.id === pending?.sessionId ? await resumeData(session.id) : null,
  };
}

async function toPage(tabId: number, message: ToPage): Promise<Reply> {
  try {
    return (await chrome.tabs.sendMessage(tabId, message)) as Reply;
  } catch {
    return fail('no-page', 'The Meet tab is not responding. Refresh it and try again.');
  }
}

async function handle(message: ToWorker, sender: chrome.runtime.MessageSender): Promise<Reply<unknown>> {
  const tabId = sender.tab?.id;
  switch (message.type) {
    case 'page/hello':
      return tabId === undefined ? fail('no-page', 'No tab.') : { ok: true, value: await hello(tabId, message.code) };

    case 'page/state': {
      if (tabId === undefined) return fail('no-page', 'No tab.');
      const state: TabState = { ...message.state, tabId, updatedAt: Date.now() };
      await setTab(state);
      await showBadge(state);
      return { ok: true, value: undefined };
    }

    case 'page/bye': {
      if (tabId === undefined) return fail('no-page', 'No tab.');
      const tab = await getTab(tabId);
      if (tab?.sessionId && (tab.capture === 'active' || tab.capture === 'error')) {
        await chrome.storage.session.set({ [`resume:${tabId}`]: { sessionId: tab.sessionId } });
      }
      await endTab(tabId);
      return { ok: true, value: undefined };
    }

    case 'page/open':
      // openDashboard must run before anything is awaited, or the browser no longer counts it as the user's click.
      await (message.target === 'setup' ? openPage(ONBOARDING) : openDashboard(tabId, sender.tab?.windowId));
      return { ok: true, value: undefined };

    case 'session/open': {
      if (!(await hasConsent())) return fail('no-consent', 'Accept the data notice before capturing.');
      const settings = await getSettings();
      const existing = await findResumable(message.code, message.at);
      const session = existing ?? (await createSession(message));
      if (!settings.saveHistory) await purgeFinished(session.id);
      const data = await resumeData(session.id);
      announceChange(session.id);
      return data ? { ok: true, value: data } : fail('storage', 'The session could not be opened.');
    }

    case 'session/batch': {
      const saved = await applyBatch(message.batch);
      if (saved) announceChange(message.batch.sessionId);
      return saved ? { ok: true, value: undefined } : fail('no-session', 'This record was deleted.');
    }

    case 'session/status':
      await setStatus(message.sessionId, message.status, message.at, message.stoppedByUser);
      announceChange(message.sessionId);
      return { ok: true, value: undefined };

    case 'capture/command':
      if (message.command === 'start' && !(await hasConsent())) return fail('no-consent', 'Accept the data notice before capturing.');
      return toPage(message.tabId, { type: 'command', command: message.command });

    case 'data/delete-all': {
      const tabs = await getTabs();
      await Promise.all(tabs.filter((t) => t.sessionId).map((t) => toPage(t.tabId, { type: 'command', command: 'discard' })));
      await deleteEverything();
      announceChange(null);
      return { ok: true, value: undefined };
    }
  }
}

chrome.runtime.onMessage.addListener((message: ToWorker, sender, respond) => {
  if (sender.id !== chrome.runtime.id) return false;
  handle(message, sender).then(respond, (error: unknown) => {
    console.error('My Meet:', error);
    respond(describe(error));
  });
  return true;
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void chrome.storage.session.remove(`resume:${tabId}`);
  void endTab(tabId);
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !(changes.settings || changes.consent)) return;
  void getTabs().then((tabs) => tabs.forEach((t) => void toPage(t.tabId, { type: 'settings-changed' })));
});

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') void openPage(ONBOARDING);
  void housekeeping();
});

chrome.runtime.onStartup.addListener(() => {
  void housekeeping().then(async () => {
    if (!(await getSettings()).saveHistory) await purgeFinished(null);
  });
});
