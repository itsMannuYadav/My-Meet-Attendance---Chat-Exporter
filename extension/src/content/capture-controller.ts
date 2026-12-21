import { fail, type CaptureBatch, type CaptureCommand, type PageReport, type Reply, type ResumeData } from '../shared/messages';
import type { CapturedMessage, CaptureState, Epoch, GapCode, TimelineEvent } from '../shared/types';
import { SteadyClock } from '../shared/utilities/clock';
import { ChatObserver } from './chat-observer';
import { accountName, isChatOpen, isChatUnreadable, meetingTitle } from './dom-adapter';
import type { MeetDetector } from './meet-detector';
import { ParticipantObserver } from './participant-observer';
import { ask, isOrphaned } from './worker-link';

const SCAN_DELAY_MS = 300;
const TICK_MS = 2_000;
const HEARTBEAT_MS = 15_000;
const RETRY_MS = 5_000;
/** How long something may look wrong before the user is told. */
const PATIENCE_MS = 20_000;

/** Everything belonging to one capture. Replaced as a whole when a new one starts. */
interface Capture {
  sessionId: string;
  startedAt: Epoch;
  clock: SteadyClock;
  chat: ChatObserver;
  people: ParticipantObserver;
  gaps: Set<GapCode>;
  selfName: string | null;
  hostName: string | null;
  messageCount: number;
  chatOpen: boolean;
  chatUnreadableSince: Epoch | null;
  noPeopleSince: Epoch | null;
  partialSince: Epoch | null;
  reported: number | null;
  /** Collected but not yet acknowledged by the service worker. */
  pending: { messages: CapturedMessage[]; edits: CaptureBatch['edits']; events: TimelineEvent[] };
  lastSaved: Epoch;
}

/** Runs one tab's capture: watches the page, collects changes and hands them over until they are saved. */
export class CaptureController {
  state: CaptureState = 'idle';
  error: string | null = null;
  private capture: Capture | null = null;
  private observer: MutationObserver | null = null;
  private ticker: ReturnType<typeof setInterval> | null = null;
  private scanTimer: ReturnType<typeof setTimeout> | null = null;
  private saving: Promise<boolean> | null = null;
  private lobbyName: string | null = null;

  constructor(
    private readonly doc: Document,
    private readonly detector: MeetDetector,
    private readonly changed: () => void,
  ) {}

  get messageCount(): number {
    return this.capture?.messageCount ?? 0;
  }

  report(): PageReport {
    const c = this.capture;
    return {
      code: this.detector.code,
      title: meetingTitle(this.doc),
      phase: this.detector.phase,
      capture: this.state,
      sessionId: c?.sessionId ?? null,
      startedAt: c?.startedAt ?? null,
      chatPanelOpen: c?.chatOpen ?? isChatOpen(this.doc),
      reportedCount: c?.reported ?? null,
      presentCount: c?.people.tracker.presentCount() ?? 0,
      gaps: c ? [...c.gaps] : [],
      error: this.error,
    };
  }

  rememberLobbyName(): void {
    this.lobbyName ??= accountName(this.doc);
  }

  async command(command: CaptureCommand): Promise<Reply> {
    if (command === 'start') return this.start();
    if (command === 'resume') return this.resume();
    if (command === 'pause') await this.pause();
    if (command === 'stop') await this.finish(true);
    if (command === 'discard') this.discard();
    return { ok: true, value: undefined };
  }

  /** `saved` is passed after a refresh; otherwise the service worker decides between a new and a continued session. */
  async start(saved: ResumeData | null = null): Promise<Reply> {
    if (this.state === 'active') return { ok: true, value: undefined };
    if (this.state === 'paused') return this.resume();
    if (this.state === 'error' && this.capture) return this.retry();
    if (this.detector.phase !== 'in-call') return fail('not-in-call', 'Join the meeting first, then start capture.');

    const now = Date.now();
    const fresh = this.detector.justJoined(performance.now());
    let data = saved;
    if (!data) {
      const opened = await ask<ResumeData>({
        type: 'session/open', code: this.detector.code, url: location.origin + location.pathname,
        title: meetingTitle(this.doc), at: now, gaps: fresh ? ['chat-never-open'] : ['late-start', 'chat-never-open'],
      });
      if (!opened.ok) return opened;
      data = opened.value;
    }

    // Never earlier than what is already stored, even if the computer's clock was turned back in between.
    const clock = new SteadyClock(data.lastActivityAt);
    const continued = data.startedAt < now || data.participants.length > 0 || data.known.length > 0;
    this.capture = {
      sessionId: data.sessionId, startedAt: data.startedAt, clock, chat: new ChatObserver(data.known),
      people: new ParticipantObserver(data.participants), gaps: new Set(data.gaps), selfName: this.lobbyName, hostName: null,
      messageCount: data.known.length, chatOpen: false, chatUnreadableSince: null, noPeopleSince: null, partialSince: null,
      reported: null, pending: { messages: [], edits: [], events: [] }, lastSaved: clock.now(),
    };
    if (continued) {
      this.capture.gaps.add('interrupted');
      this.capture.pending.events.push({ at: clock.now(), kind: 'resumed' });
      await this.tellStatus('active', false);
    } else if (fresh) {
      this.capture.people.tracker.setSelfJoinedAt(now - Math.round(performance.now() - this.detector.joinedAt!));
    }
    this.setState('active');
    this.watch();
    this.scan();
    return { ok: true, value: undefined };
  }

  /** After a failed save: try again, and close the session if the meeting is already over. */
  private async retry(): Promise<Reply> {
    if (this.observer) await this.save();
    else await this.finish(false);
    return this.error ? fail('storage', this.error) : { ok: true, value: undefined };
  }

  async pause(): Promise<void> {
    if (this.state !== 'active' || !this.capture) return;
    this.scan();
    this.unwatch();
    const { clock, people, pending, gaps } = this.capture;
    people.tracker.interrupt(clock.now());
    gaps.add('interrupted');
    pending.events.push({ at: clock.now(), kind: 'paused' });
    this.setState('paused');
    await this.save();
    await this.tellStatus('paused', false);
  }

  async resume(): Promise<Reply> {
    if (this.state !== 'paused' || !this.capture) return this.start();
    if (this.detector.phase !== 'in-call') return fail('not-in-call', 'The meeting is over.');
    this.capture.clock.tick();
    this.capture.pending.events.push({ at: this.capture.clock.now(), kind: 'resumed' });
    this.setState('active');
    this.watch();
    this.scan();
    await this.tellStatus('active', false);
    return { ok: true, value: undefined };
  }

  /** The call ended, or the user pressed Stop. */
  async finish(byUser: boolean): Promise<void> {
    const capture = this.capture;
    if (!capture) return;
    if (this.observer) {
      if (byUser) this.scan();
      this.unwatch();
      const now = capture.clock.now();
      capture.people.tracker.finish(now);
      if (!capture.chatOpen && !capture.gaps.has('chat-never-open')) capture.gaps.add('chat-closed-at-end');
      capture.pending.events.push({ at: now, kind: 'ended' });
    }
    const saved = await this.save();
    if (!this.capture) return;
    await this.tellStatus('ended', byUser);
    if (saved) {
      this.capture = null;
      this.error = null;
      this.setState('idle');
    } else {
      this.setState('error');
    }
  }

  /** The user deleted the records: forget everything without saving. */
  discard(): void {
    this.unwatch();
    this.capture = null;
    this.error = null;
    this.setState('idle');
  }

  /** Last chance before the page goes away. Delivery is not guaranteed, hence the regular saves. */
  leavePage(): void {
    if (this.capture && this.observer) void this.save();
  }

  private watch(): void {
    if (this.observer) return;
    this.observer = new MutationObserver((mutations) => {
      const c = this.capture;
      if (!c) return;
      for (const m of mutations) if (m.addedNodes.length) c.people.readNotices(m.addedNodes, c.clock.now());
      // Trailing timer: a burst of page updates causes one scan.
      this.scanTimer ??= setTimeout(() => {
        this.scanTimer = null;
        this.scan();
      }, SCAN_DELAY_MS);
    });
    this.observer.observe(this.doc.body, { childList: true, characterData: true, subtree: true });
    this.ticker = setInterval(() => this.tick(), TICK_MS);
  }

  private unwatch(): void {
    this.observer?.disconnect();
    this.observer = null;
    if (this.ticker) clearInterval(this.ticker);
    if (this.scanTimer) clearTimeout(this.scanTimer);
    this.ticker = this.scanTimer = null;
  }

  private tick(): void {
    const c = this.capture;
    if (!c) return;
    if (isOrphaned()) {
      this.unwatch();
      this.fail('The extension was updated. Refresh this tab to continue. Everything captured so far is saved.');
      return;
    }
    if (c.clock.tick()) {
      c.people.tracker.interrupt(c.clock.now());
      c.gaps.add('interrupted');
      c.pending.events.push({ at: c.clock.now(), kind: 'interrupted' });
    }
    this.scan();
    if (c.clock.now() - c.lastSaved >= HEARTBEAT_MS) {
      c.people.tracker.touchPresent();
      void this.save();
    }
  }

  private scan(): void {
    const c = this.capture;
    // Once the call is gone the page shows nobody; reading it would look like everyone left.
    if (!c || this.state === 'paused' || this.detector.phase !== 'in-call' || !this.stillInCall()) return;
    const now = c.clock.now();

    const chat = c.chat.scan(this.doc, now);
    c.pending.messages.push(...chat.added);
    c.pending.edits.push(...chat.edits);
    c.messageCount += chat.added.length;
    c.chatOpen = isChatOpen(this.doc);
    if (c.chatOpen) c.gaps.delete('chat-never-open');
    c.chatUnreadableSince = isChatUnreadable(this.doc) ? c.chatUnreadableSince ?? now : null;
    // Closing an unreadable panel does not make it readable, so only real messages clear this.
    if (c.chatUnreadableSince !== null || c.chat.hasMessages) this.flag(c, 'chat-structure', c.chatUnreadableSince, now);

    const people = c.people.scan(this.doc, now, c.chat, c.selfName);
    c.reported = people.reported;
    c.selfName = people.selfName ?? accountName(this.doc);
    c.hostName = people.hostName ?? c.hostName;
    c.noPeopleSince = people.rendered === 0 ? c.noPeopleSince ?? now : null;
    this.flag(c, 'people-structure', c.noPeopleSince, now);
    c.partialSince = people.rendered > 0 && !people.complete ? c.partialSince ?? now : null;
    if (c.partialSince !== null && now - c.partialSince >= PATIENCE_MS) c.gaps.add('people-partial');

    const backingOff = this.state === 'error' && now - c.lastSaved < RETRY_MS;
    if ((c.pending.messages.length || c.pending.edits.length || c.people.tracker.hasChanges) && !backingOff) void this.save();
    this.changed();
  }

  /** Set while the problem lasts; cleared again if the layout turns out to be readable after all. */
  private flag(c: Capture, gap: GapCode, since: Epoch | null, now: Epoch): void {
    if (since === null) c.gaps.delete(gap);
    else if (now - since >= PATIENCE_MS) c.gaps.add(gap);
  }

  private stillInCall(): boolean {
    this.detector.update(this.doc, location.pathname, performance.now());
    return this.detector.phase === 'in-call' && !this.detector.isDoubtful;
  }

  /** One save at a time. A failed batch goes back in the queue, ahead of anything newer. */
  private async save(): Promise<boolean> {
    if (this.saving) {
      await this.saving;
      if (this.saving) return this.saving;
    }
    this.saving = this.saveNow().finally(() => { this.saving = null; });
    return this.saving;
  }

  private async saveNow(): Promise<boolean> {
    const c = this.capture;
    if (!c) return false;
    const { participants, events } = c.people.tracker.drain();
    const { messages, edits } = c.pending;
    const allEvents = [...c.pending.events, ...events];
    c.pending = { messages: [], edits: [], events: [] };
    const reply = await ask({
      type: 'session/batch',
      batch: {
        sessionId: c.sessionId, at: c.clock.now(), messages, edits, participants, events: allEvents, gaps: [...c.gaps],
        selfName: c.selfName, hostName: c.hostName, title: meetingTitle(this.doc),
      },
    });
    if (reply.ok) {
      c.lastSaved = c.clock.now();
      if (this.state === 'error') {
        this.error = null;
        this.setState('active');
      }
      return true;
    }
    if (reply.code === 'no-session') {
      this.discard();
      return false;
    }
    c.pending = { messages: [...messages, ...c.pending.messages], edits: [...edits, ...c.pending.edits], events: [...allEvents, ...c.pending.events] };
    c.people.tracker.restore(participants);
    c.lastSaved = c.clock.now();
    this.fail(reply.message);
    return false;
  }

  /** Capture keeps running and retries; only the message changes. */
  private fail(message: string): void {
    this.error = message;
    this.setState('error');
  }

  private setState(state: CaptureState): void {
    this.state = state;
    this.changed();
  }

  private async tellStatus(status: 'active' | 'paused' | 'ended', stoppedByUser: boolean): Promise<void> {
    if (this.capture) await ask({ type: 'session/status', sessionId: this.capture.sessionId, status, at: this.capture.clock.now(), stoppedByUser });
  }
}
