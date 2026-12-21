import { AttendanceTracker } from '../shared/attendance-tracker';
import type { Epoch, ParticipantRecord } from '../shared/types';
import { noticesIn, renderedPeople, reportedCount, selfName } from './dom-adapter';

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

  scan(doc: Document, now: Epoch): PeopleScan {
    const people = renderedPeople(doc);
    const reported = reportedCount(doc);
    const complete = reported !== null && people.length >= reported;
    this.tracker.observe({ at: now, people, complete });
    return {
      rendered: people.length,
      reported,
      complete,
      selfName: selfName(doc, people),
      hostName: people.find((p) => p.isHost)?.name ?? null,
    };
  }

  readNotices(nodes: Iterable<Node>, now: Epoch): void {
    for (const node of nodes) for (const n of noticesIn(node)) this.tracker.announce(n.kind, n.name, now);
  }
}
