import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onChange } from '../../database/changes';
import { getSettings, getTabs, hasConsent, saveSettings } from '../../database/preferences';
import { getBundle, listSessions } from '../../database/repositories/sessions';
import { DEFAULT_SETTINGS } from '../../shared/constants';
import type { MeetingSession, SessionBundle, Settings, TabState } from '../../shared/types';
import { timeFormatOf, type TimeFormat } from '../../shared/utilities/time';

/** Runs `load` now and after changes, at most every `gap` ms however fast a meeting produces them. */
function useLive<T>(load: () => Promise<T>, initial: T, concerns: (id: string | null) => boolean, gap = 300) {
  const [state, setState] = useState<{ value: T; loading: boolean; failed: boolean }>({ value: initial, loading: true, failed: false });
  const latest = useRef({ load, concerns });
  latest.current = { load, concerns };
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    setState((s) => ({ ...s, loading: true }));
    const run = () => {
      timer = null;
      latest.current.load().then(
        (value) => alive && setState({ value, loading: false, failed: false }),
        (error: unknown) => {
          console.error('My Meet:', error);
          if (alive) setState((s) => ({ ...s, loading: false, failed: true }));
        },
      );
    };
    run();
    const off = onChange(({ sessionId }) => {
      if (latest.current.concerns(sessionId)) timer ??= setTimeout(run, gap);
    });
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      off();
    };
  }, [load, gap]);
  return state;
}

export function useSessions(): { value: MeetingSession[]; loading: boolean; failed: boolean } {
  return useLive(listSessions, [], () => true, 600);
}

export function useBundle(id: string | null): { value: SessionBundle | null; loading: boolean; failed: boolean } {
  const load = useCallback(() => (id ? getBundle(id) : Promise.resolve(null)), [id]);
  const state = useLive<SessionBundle | null>(load, null, (changed) => changed === null || changed === id);
  // While switching meetings, never show the previous one's data under the new one's name.
  return state.value && state.value.session.id !== id ? { ...state, value: null, loading: true } : state;
}

export function useStored<T>(area: 'local' | 'session', load: () => Promise<T>, initial: T): T {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    let alive = true;
    const run = () => void load().then((v) => alive && setValue(v));
    const listener = (_: unknown, changed: string) => { if (changed === area) run(); };
    run();
    chrome.storage.onChanged.addListener(listener);
    return () => {
      alive = false;
      chrome.storage.onChanged.removeListener(listener);
    };
  }, [area, load]);
  return value;
}

export function useSettings(): { settings: Settings; format: TimeFormat; update: (change: Partial<Settings>) => Promise<Settings> } {
  const settings = useStored('local', getSettings, DEFAULT_SETTINGS);
  const format = useMemo(() => timeFormatOf(settings), [settings]);
  return { settings, format, update: saveSettings };
}

/** Null while unknown, so nothing flashes. */
export function useConsent(): boolean | null {
  return useStored<boolean | null>('local', hasConsent, null);
}

/** The Meet tab the user most likely means: the one in front, else one being captured, else any in a call. */
export function useMeetTab(): { tab: TabState | null; ready: boolean } {
  const tabs = useStored<TabState[] | null>('session', getTabs, null);
  const [front, setFront] = useState<number | null>(null);
  useEffect(() => {
    const look = () => void chrome.tabs.query({ active: true, currentWindow: true }).then(([t]) => setFront(t?.id ?? null));
    look();
    chrome.tabs.onActivated.addListener(look);
    return () => chrome.tabs.onActivated.removeListener(look);
  }, []);
  const tab = tabs?.find((t) => t.tabId === front) ?? tabs?.find((t) => t.capture !== 'idle') ?? tabs?.find((t) => t.phase === 'in-call') ?? tabs?.[0] ?? null;
  return { tab, ready: tabs !== null };
}

export function useNow(every: number, running = true): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [every, running]);
  return now;
}
