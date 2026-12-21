import type { GapCode, Settings } from './types';

export const PRODUCT_NAME = 'My Meet Attendance & Chat Exporter';
export const TAGLINE = 'Every message. Every participant. One organised meeting record.';

/** Raise when the disclosure text changes in substance; everyone is asked again. */
export const CONSENT_VERSION = 1;

export const DEFAULT_SETTINGS: Settings = {
  detectMeet: true,
  askBeforeStart: true,
  timezone: 'auto',
  timeFormat: '24h',
  saveHistory: true,
  retentionDays: 0,
};

/** The same meeting code continues its session within this window; later it becomes a new session. */
export const RESUME_WINDOW_MS = 10 * 60_000;

export const UNKNOWN_SENDER = 'Unknown sender';
/** Stands in for the user's own name until it is known. Meet leaves it off their own messages. */
export const OWN_SENDER = 'You';

export const GAP_TEXT: Record<GapCode, string> = {
  'late-start': 'Capture started after the meeting began. Earlier messages may be unavailable.',
  interrupted: 'Capture was paused or interrupted. Anything that happened in the gap may be missing.',
  'chat-never-open': 'The chat panel was never opened, so no messages could be read.',
  'chat-closed-at-end': 'The chat panel was closed when capture ended. Messages sent after it closed may be missing.',
  'chat-structure': "Google Meet's chat layout was not recognised. Messages may be missing.",
  'people-structure': "Google Meet's participant layout was not recognised. Attendance may be missing.",
  'people-partial': 'Meet did not always show the full participant list, so some attendance times are minimums.',
};

export const CHAT_GAPS: GapCode[] = ['late-start', 'interrupted', 'chat-never-open', 'chat-closed-at-end', 'chat-structure'];
export const PEOPLE_GAPS: GapCode[] = ['interrupted', 'people-structure', 'people-partial'];
