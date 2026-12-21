import type { EndEvidence, Epoch, ParticipantRecord, StartEvidence, TimelineEvent } from './types';
import { nameKey } from './utilities/names';

export interface ObservedPerson {
  /** Meet's own participant id when it is on the page. */
  id: string | null;
  name: string;
  isSelf: boolean;
  isHost: boolean;
}

export interface Snapshot {
  at: Epoch;
  people: ObservedPerson[];
  /** True only when as many people are rendered as Meet itself reports. Absence means nothing otherwise. */
  complete: boolean;
}

/** Missing this long from complete lists before it counts as leaving; Meet re-renders rows constantly. */
export const LEAVE_GRACE_MS = 6_000;
/** An appearance counts as a witnessed join only if a complete list was seen without them this recently. */
export const JOIN_WINDOW_MS = 15_000;
const ANNOUNCE_WINDOW_MS = 20_000;
const ANNOUNCE_SETTLE_MS = 4_000;
/** After "X left", their tile can linger briefly; that is not a rejoin. */
const LINGER_MS = 8_000;

interface Live {
  missingSince: Epoch | null;
  lingerUntil: Epoch;
}

/**
 * Turns page observations into presence intervals, each boundary labelled with the evidence behind it.
 * Pure: the caller supplies every timestamp.
 */
export class AttendanceTracker {
  private readonly records = new Map<string, ParticipantRecord>();
  private readonly live = new Map<string, Live>();
  private readonly dirty = new Set<string>();
  private readonly announcedJoins = new Map<string, { name: string; at: Epoch }>();
  private events: TimelineEvent[] = [];
  private lastCompleteAt: Epoch | null = null;
  private selfJoinedAt: Epoch | null = null;

  constructor(saved: ParticipantRecord[] = []) {
    for (const record of saved) {
      const copy = structuredClone(record);
      const last = copy.intervals.at(-1);
      // Still open in storage means capture stopped without warning.
      if (last && last.end === null) {
        last.end = last.lastSeen;
        last.endEvidence = 'interrupted';
        this.dirty.add(copy.key);
      }
      this.records.set(copy.key, copy);
    }
  }

  /** The extension watched the user enter the call, so their own join time is known. */
  setSelfJoinedAt(at: Epoch): void {
    this.selfJoinedAt = at;
  }

  observe({ at, people, complete }: Snapshot): void {
    const renderedIds = new Set(people.map((p) => p.id).filter((id): id is string => id !== null));
    const seen = new Set<string>();
    for (const person of people) {
      const record = this.resolve(person, seen, complete ? renderedIds : null);
      seen.add(record.key);
      this.markPresent(record, person, at);
    }
    for (const record of this.records.values()) {
      if (!seen.has(record.key)) this.markAbsent(record, at, complete);
    }
    this.settleAnnouncements(at, !complete);
    if (complete) this.lastCompleteAt = at;
  }

  /** Meet displayed "<name> joined" or "<name> left". */
  announce(kind: 'joined' | 'left', name: string, at: Epoch): void {
    const matches = [...this.records.values()].filter((r) => nameKey(r.name) === nameKey(name) && this.isOpen(r));
    if (kind === 'left') {
      // Two present people share this name: the notice does not say which one left.
      if (matches.length !== 1) return;
      this.close(matches[0]!, at, 'announced');
      this.liveOf(matches[0]!.key).lingerUntil = at + LINGER_MS;
      return;
    }
    const recent = matches.find((r) => at - r.intervals.at(-1)!.start < ANNOUNCE_WINDOW_MS);
    if (recent) {
      const interval = recent.intervals.at(-1)!;
      if (interval.startEvidence === 'first-seen' || interval.startEvidence === 'list-change') {
        interval.startEvidence = 'announced';
        this.dirty.add(recent.key);
      }
      return;
    }
    this.announcedJoins.set(nameKey(name), { name, at });
  }

  /** Capture stopped observing (pause, refresh, sleep). Nobody is claimed to have left. */
  interrupt(at: Epoch): void {
    this.closeAll(at, 'interrupted');
    this.lastCompleteAt = null;
    this.selfJoinedAt = null;
    this.announcedJoins.clear();
  }

  finish(at: Epoch): void {
    const recentlyComplete = this.lastCompleteAt !== null && at - this.lastCompleteAt <= JOIN_WINDOW_MS;
    this.settleAnnouncements(at + ANNOUNCE_WINDOW_MS, !recentlyComplete);
    this.closeAll(at, 'capture-ended');
  }

  presentCount(): number {
    return [...this.records.values()].filter((r) => this.isOpen(r)).length;
  }

  drain(): { participants: ParticipantRecord[]; events: TimelineEvent[] } {
    const participants = [...this.dirty].map((key) => structuredClone(this.records.get(key)!));
    const events = this.events;
    this.dirty.clear();
    this.events = [];
    return { participants, events };
  }

  get hasChanges(): boolean {
    return this.dirty.size > 0 || this.events.length > 0;
  }

  /** Marks records from a failed save so the next one includes them again. */
  restore(participants: ParticipantRecord[]): void {
    for (const p of participants) this.dirty.add(p.key);
  }

  /** Periodic persistence: refreshes the last-seen time of everyone present. */
  touchPresent(): void {
    for (const r of this.records.values()) if (this.isOpen(r)) this.dirty.add(r.key);
  }

  private resolve(person: ObservedPerson, taken: Set<string>, completeIds: Set<string> | null): ParticipantRecord {
    const free = [...this.records.values()].filter((r) => !taken.has(r.key));
    const byId = person.id ? free.find((r) => r.ids.includes(person.id!)) : undefined;
    if (byId) return byId;

    // Meet issues a new id on every join, so a rejoin is recognised by name, but only against someone who is
    // no longer present. Two people present at once with one name always stay separate.
    const sameName = free.filter((r) => nameKey(r.name) === nameKey(person.name));
    let match = sameName.find((r) => !person.id || r.ids.length === 0) ?? sameName.find((r) => !this.isOpen(r));
    if (!match && completeIds) {
      match = sameName.find((r) => !r.ids.some((id) => completeIds.has(id)));
      // Came back faster than the leave grace period: the old presence ended when it was last rendered.
      if (match) this.close(match, match.intervals.at(-1)!.lastSeen, 'list-change');
    }
    if (match) {
      if (person.id && !match.ids.includes(person.id)) {
        match.ids.push(person.id);
        this.dirty.add(match.key);
      }
      return match;
    }

    const base = person.id ? `id:${person.id}` : `name:${nameKey(person.name)}`;
    const record: ParticipantRecord = {
      key: this.records.has(base) ? `${base}#${this.records.size}` : base,
      ids: person.id ? [person.id] : [],
      name: person.name,
      aliases: [],
      isSelf: person.isSelf,
      isHost: person.isHost,
      intervals: [],
    };
    this.records.set(record.key, record);
    return record;
  }

  private markPresent(record: ParticipantRecord, person: ObservedPerson, at: Epoch): void {
    const live = this.liveOf(record.key);
    live.missingSince = null;
    if (person.name !== record.name) {
      record.aliases = [...new Set([...record.aliases, record.name])].filter((a) => a !== person.name);
      record.name = person.name;
      this.dirty.add(record.key);
    }
    if ((person.isSelf && !record.isSelf) || (person.isHost && !record.isHost)) {
      record.isSelf ||= person.isSelf;
      record.isHost ||= person.isHost;
      this.dirty.add(record.key);
    }
    const last = record.intervals.at(-1);
    if (last && last.end === null) {
      last.lastSeen = Math.max(last.lastSeen, at);
      return;
    }
    if (live.lingerUntil) {
      if (at < live.lingerUntil) return;
      live.lingerUntil = 0;
      // Still listed long after "X left": the notice was wrong or about someone else. Undo the departure.
      if (last?.endEvidence === 'announced') {
        last.end = null;
        last.endEvidence = null;
        last.lastSeen = at;
        this.dirty.add(record.key);
        return;
      }
    }
    const { start, evidence } = this.startFor(record, at);
    this.open(record, start, evidence, at);
  }

  private startFor(record: ParticipantRecord, at: Epoch): { start: Epoch; evidence: StartEvidence } {
    const previous = record.intervals.at(-1);
    const announced = this.announcedJoins.get(nameKey(record.name));
    if (announced && at - announced.at < ANNOUNCE_WINDOW_MS) {
      this.announcedJoins.delete(nameKey(record.name));
      return { start: Math.max(Math.min(announced.at, at), previous?.end ?? 0), evidence: 'announced' };
    }
    if (previous?.endEvidence === 'interrupted') return { start: at, evidence: 'resumed' };
    if (record.isSelf && !previous && this.selfJoinedAt !== null) {
      return { start: Math.min(this.selfJoinedAt, at), evidence: 'list-change' };
    }
    const witnessed = this.lastCompleteAt !== null && at - this.lastCompleteAt <= JOIN_WINDOW_MS;
    return { start: at, evidence: witnessed ? 'list-change' : 'first-seen' };
  }

  private markAbsent(record: ParticipantRecord, at: Epoch, complete: boolean): void {
    const live = this.liveOf(record.key);
    live.lingerUntil = 0;
    if (!this.isOpen(record)) return;
    if (!complete) {
      live.missingSince = null;
      return;
    }
    if (live.missingSince === null) {
      live.missingSince = at;
      return;
    }
    if (at - live.missingSince < LEAVE_GRACE_MS) return;
    const { lastSeen } = record.intervals.at(-1)!;
    // Unseen for a while before the list became complete: they left at some unknown moment since.
    this.close(record, lastSeen, live.missingSince - lastSeen <= JOIN_WINDOW_MS ? 'list-change' : 'last-seen');
  }

  /** `peopleHidden`: Meet is not rendering everyone, so an announced person may legitimately be invisible. */
  private settleAnnouncements(at: Epoch, peopleHidden: boolean): void {
    for (const [key, join] of [...this.announcedJoins]) {
      if (at - join.at < ANNOUNCE_SETTLE_MS) continue;
      this.announcedJoins.delete(key);
      if (!peopleHidden) continue;
      if ([...this.records.values()].some((r) => nameKey(r.name) === key && this.isOpen(r))) continue;
      // Announced but not rendered, as happens in large meetings: the notice alone is evidence of joining.
      const record = this.resolve({ id: null, name: join.name, isSelf: false, isHost: false }, new Set(), null);
      this.open(record, join.at, 'announced', join.at);
    }
  }

  private open(record: ParticipantRecord, start: Epoch, startEvidence: StartEvidence, seen: Epoch): void {
    record.intervals.push({ start, startEvidence, end: null, endEvidence: null, lastSeen: Math.max(start, seen) });
    this.dirty.add(record.key);
    if (startEvidence === 'announced' || startEvidence === 'list-change') {
      this.events.push({ at: start, kind: 'joined', name: record.name });
    }
  }

  private close(record: ParticipantRecord, at: Epoch, endEvidence: EndEvidence): void {
    const interval = record.intervals.at(-1)!;
    interval.end = Math.max(interval.start, at);
    interval.lastSeen = Math.min(interval.lastSeen, interval.end);
    interval.endEvidence = endEvidence;
    this.liveOf(record.key).missingSince = null;
    this.dirty.add(record.key);
    if (endEvidence === 'announced' || endEvidence === 'list-change') {
      this.events.push({ at: interval.end, kind: 'left', name: record.name });
    }
  }

  private closeAll(at: Epoch, evidence: 'interrupted' | 'capture-ended'): void {
    for (const record of this.records.values()) {
      if (!this.isOpen(record)) continue;
      const { lastSeen } = record.intervals.at(-1)!;
      const current = at - lastSeen <= JOIN_WINDOW_MS;
      this.close(record, lastSeen, current || evidence === 'interrupted' ? evidence : 'last-seen');
    }
  }

  private isOpen(record: ParticipantRecord): boolean {
    return record.intervals.at(-1)?.end === null;
  }

  private liveOf(key: string): Live {
    let live = this.live.get(key);
    if (!live) this.live.set(key, (live = { missingSince: null, lingerUntil: 0 }));
    return live;
  }
}
