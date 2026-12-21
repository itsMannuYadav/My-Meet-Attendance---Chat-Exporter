import type {
  CapturedMessage, Epoch, GapCode, MeetPhase, ParticipantRecord, TabState, TimelineEvent,
} from './types';

/** Everything a content script has learned since its last acknowledged batch. */
export interface CaptureBatch {
  sessionId: string;
  at: Epoch;
  messages: CapturedMessage[];
  edits: Array<{ key: string; text: string; at: Epoch }>;
  participants: ParticipantRecord[];
  events: TimelineEvent[];
  gaps: GapCode[];
  selfName: string | null;
  hostName: string | null;
  title: string | null;
}

export interface ResumeData {
  sessionId: string;
  startedAt: Epoch;
  lastActivityAt: Epoch;
  gaps: GapCode[];
  participants: ParticipantRecord[];
  /** Enough to recognise messages that were already saved. */
  known: Array<Pick<CapturedMessage, 'key' | 'text' | 'senderName' | 'originalTimeText'>>;
}

export type PageReport = Omit<TabState, 'tabId' | 'updatedAt'>;

export type ToWorker =
  | { type: 'page/hello'; code: string | null }
  | { type: 'page/state'; state: PageReport }
  | { type: 'page/bye' }
  | { type: 'page/open'; target: 'panel' | 'setup' }
  | { type: 'session/open'; code: string | null; url: string; title: string | null; at: Epoch; gaps: GapCode[] }
  | { type: 'session/batch'; batch: CaptureBatch }
  | { type: 'session/status'; sessionId: string; status: 'active' | 'paused' | 'ended'; at: Epoch; stoppedByUser: boolean }
  | { type: 'capture/command'; tabId: number; command: CaptureCommand }
  | { type: 'data/delete-all' };

export type CaptureCommand = 'start' | 'pause' | 'resume' | 'stop' | 'discard';

export type ToPage = { type: 'command'; command: CaptureCommand } | { type: 'settings-changed' };

export interface HelloReply {
  detectMeet: boolean;
  autoStart: boolean;
  consented: boolean;
  resume: ResumeData | null;
}

export type Failure = { ok: false; code: 'no-consent' | 'no-session' | 'storage' | 'quota' | 'no-page' | 'not-in-call'; message: string };
export type Reply<T = undefined> = { ok: true; value: T } | Failure;

export function fail(code: Failure['code'], message: string): Failure {
  return { ok: false, code, message };
}

export function phaseLabel(phase: MeetPhase | null, capture: TabState['capture']): string {
  if (phase === null) return 'No meeting open';
  if (capture === 'error') return 'Capture error';
  if (capture === 'active') return 'Capture active';
  if (capture === 'paused') return 'Capture paused';
  return { landing: 'Meet detected', lobby: 'Waiting for meeting', 'in-call': 'Meeting active', ended: 'Meeting ended' }[phase];
}
