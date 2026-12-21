import { CHAT_GAPS, GAP_TEXT, PEOPLE_GAPS } from './constants';
import type { GapCode, MeetingSession } from './types';

export type Completeness = 'no-known-gaps' | 'partial' | 'limited';

export const COMPLETENESS_LABEL: Record<Completeness, string> = {
  'no-known-gaps': 'No known gaps',
  partial: 'Partial',
  limited: 'Limited',
};

const SEVERE: GapCode[] = ['chat-never-open', 'chat-structure', 'people-structure'];

/** Deliberately never says "complete": the extension cannot know about things Meet did not show. */
export function completeness(gaps: GapCode[]): Completeness {
  if (gaps.some((g) => SEVERE.includes(g))) return 'limited';
  return gaps.length > 0 ? 'partial' : 'no-known-gaps';
}

export function gapNotes(session: Pick<MeetingSession, 'gaps'>, scope: 'chat' | 'people' | 'all'): string[] {
  const wanted = scope === 'chat' ? CHAT_GAPS : scope === 'people' ? PEOPLE_GAPS : null;
  return session.gaps.filter((g) => !wanted || wanted.includes(g)).map((g) => GAP_TEXT[g]);
}

export function sessionTitle(s: Pick<MeetingSession, 'customTitle' | 'title' | 'code'>): string {
  return s.customTitle || s.title || s.code || 'Untitled meeting';
}
