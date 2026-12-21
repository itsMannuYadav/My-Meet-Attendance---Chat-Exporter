/** Every timestamp in the product is epoch milliseconds (UTC). Formatting happens at the edge. */
export type Epoch = number;

export type MeetPhase = 'landing' | 'lobby' | 'in-call' | 'ended';
export type CaptureState = 'idle' | 'active' | 'paused' | 'error';
export type SessionStatus = 'active' | 'paused' | 'ended' | 'interrupted';

/** Known gaps in a record. They drive the completeness label and the export disclaimers. */
export type GapCode =
  | 'late-start'
  | 'interrupted'
  | 'chat-never-open'
  | 'chat-closed-at-end'
  | 'chat-structure'
  | 'people-structure'
  | 'people-partial';

export interface ExportEntry {
  at: Epoch;
  kind: 'chat-txt' | 'attendance-csv' | 'json';
  filename: string;
}

export interface MeetingSession {
  id: string;
  code: string | null;
  url: string;
  title: string | null;
  /** Set only when the user renames the record; the detected title stays untouched. */
  customTitle: string | null;
  selfName: string | null;
  hostName: string | null;
  startedAt: Epoch;
  endedAt: Epoch | null;
  lastActivityAt: Epoch;
  status: SessionStatus;
  /** True when the user pressed Stop, which prevents a later start from continuing this session. */
  stoppedByUser: boolean;
  gaps: GapCode[];
  messageCount: number;
  participantCount: number;
  lastMessageAt: Epoch | null;
  exports: ExportEntry[];
}

export type SenderConfidence = 'shown' | 'self' | 'unknown';

/** What the page reader extracts for one message. */
export interface CapturedMessage {
  key: string;
  /** The name exactly as rendered, or null when Meet rendered none. Never guessed. */
  senderName: string | null;
  isSelf: boolean;
  senderConfidence: SenderConfidence;
  text: string;
  originalTime: Epoch | null;
  originalTimeText: string | null;
  capturedAt: Epoch;
  source: 'meet-chat-panel';
  /** Already on screen when capture (re)started, so its capture time is not when it was sent. */
  backlog: boolean;
}

export interface MessageRevision {
  at: Epoch;
  text: string;
}

export interface StoredMessage extends CapturedMessage {
  sessionId: string;
  seq: number;
  revisions: MessageRevision[];
}

export type StartEvidence = 'announced' | 'list-change' | 'first-seen' | 'resumed';
export type EndEvidence = 'announced' | 'list-change' | 'last-seen' | 'capture-ended' | 'interrupted';

export interface PresenceInterval {
  start: Epoch;
  startEvidence: StartEvidence;
  /** Null while the person is believed to be present. */
  end: Epoch | null;
  endEvidence: EndEvidence | null;
  lastSeen: Epoch;
}

export interface ParticipantRecord {
  key: string;
  ids: string[];
  name: string;
  aliases: string[];
  isSelf: boolean;
  isHost: boolean;
  intervals: PresenceInterval[];
}

export interface StoredParticipant extends ParticipantRecord {
  sessionId: string;
}

export type TimelineKind = 'joined' | 'left' | 'paused' | 'resumed' | 'interrupted' | 'started' | 'ended';

export interface TimelineEvent {
  at: Epoch;
  kind: TimelineKind;
  name?: string;
}

export interface StoredEvent extends TimelineEvent {
  id?: number;
  sessionId: string;
}

/** target is `name:<original name>` (every message and the attendance row) or `msg:<message key>`. */
export interface Correction {
  sessionId: string;
  target: string;
  name: string;
  at: Epoch;
}

export interface Settings {
  detectMeet: boolean;
  askBeforeStart: boolean;
  /** 'auto' or an IANA zone. */
  timezone: string;
  timeFormat: '24h' | '12h';
  saveHistory: boolean;
  /** 0 keeps records until they are deleted by hand. */
  retentionDays: number;
}

export interface Consent {
  version: number;
  at: Epoch;
}

/** Live state of one Meet tab, kept in storage.session. */
export interface TabState {
  tabId: number;
  code: string | null;
  title: string | null;
  phase: MeetPhase;
  capture: CaptureState;
  sessionId: string | null;
  startedAt: Epoch | null;
  chatPanelOpen: boolean;
  reportedCount: number | null;
  presentCount: number;
  gaps: GapCode[];
  error: string | null;
  updatedAt: Epoch;
}

export interface SessionBundle {
  session: MeetingSession;
  messages: StoredMessage[];
  participants: StoredParticipant[];
  events: StoredEvent[];
  corrections: Correction[];
}
