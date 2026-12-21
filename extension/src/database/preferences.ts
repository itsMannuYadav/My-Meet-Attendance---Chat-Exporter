import { CONSENT_VERSION, DEFAULT_SETTINGS } from '../shared/constants';
import type { Consent, Settings, TabState } from '../shared/types';

export async function getSettings(): Promise<Settings> {
  const { settings } = await chrome.storage.local.get<{ settings?: Partial<Settings> }>('settings');
  return { ...DEFAULT_SETTINGS, ...settings };
}

export async function saveSettings(change: Partial<Settings>): Promise<Settings> {
  const settings = { ...(await getSettings()), ...change };
  await chrome.storage.local.set({ settings });
  return settings;
}

export async function hasConsent(): Promise<boolean> {
  const { consent } = await chrome.storage.local.get<{ consent?: Consent }>('consent');
  return consent?.version === CONSENT_VERSION;
}

export async function giveConsent(): Promise<void> {
  await chrome.storage.local.set({ consent: { version: CONSENT_VERSION, at: Date.now() } satisfies Consent });
}

export async function withdrawConsent(): Promise<void> {
  await chrome.storage.local.remove('consent');
}

const TAB = 'tab:';

export async function getTabs(): Promise<TabState[]> {
  const all = await chrome.storage.session.get(null);
  return Object.entries(all).filter(([k]) => k.startsWith(TAB)).map(([, v]) => v as TabState);
}

export async function getTab(tabId: number): Promise<TabState | null> {
  const key = TAB + tabId;
  return ((await chrome.storage.session.get(key))[key] as TabState | undefined) ?? null;
}

export async function setTab(state: TabState): Promise<void> {
  await chrome.storage.session.set({ [TAB + state.tabId]: state });
}

export async function removeTab(tabId: number): Promise<void> {
  await chrome.storage.session.remove(TAB + tabId);
}
