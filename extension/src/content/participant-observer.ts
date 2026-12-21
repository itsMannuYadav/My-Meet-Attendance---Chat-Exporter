import { AttendanceTracker } from '../shared/attendance-tracker';
import type { Epoch, ParticipantRecord } from '../shared/types';
import type { ChatObserver } from './chat-observer';
import { noticesIn, renderedPeople, reportedCount, selfByElimination, selfName } from './dom-adapter';

export interface PeopleScan {
  rendered: number;
  reported: number | null;
  complete: boolean;
  selfName: string | null;
  hostName: string | null;
}

export class ParticipantObserver {
  readonly tracker: AttendanceTracker;

  constructor(saved: ParticipantRecord[] = []) {
    this.tracker = new AttendanceTracker(saved);
  }

  /** `ownName` is what is already believed about the user; the page is trusted more. */
  scan(doc: Document, now: Epoch, chat: Pick<ChatObserver, 'named' | 'ownAreNameless'>, ownName: string | null): PeopleScan {
    const people = renderedPeople(doc);
    const reported = reportedCount(doc);
    const complete = reported !== null && people.length >= reported;
    const own = selfName(doc, people) ?? selfByElimination(people, reported, chat) ?? ownName;
    const mine = own === null ? [] : people.filter((p) => p.name === own);
    if (mine.length === 1 && !people.some((p) => p.isSelf)) mine[0]!.isSelf = true;
    this.tracker.observe({ at: now, people, complete });
    return {
      rendered: people.length,
      reported,
      complete,
      selfName: own,
      hostName: people.find((p) => p.isHost)?.name ?? null,
    };
  }

  readNotices(nodes: Iterable<Node>, now: Epoch): void {
    for (const node of nodes) for (const n of noticesIn(node)) this.tracker.announce(n.kind, n.name, now);
  }
}
