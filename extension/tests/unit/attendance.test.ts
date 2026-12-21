import { describe, expect, it } from 'vitest';
import { attendanceRow } from '../../src/shared/attendance';
import { AttendanceTracker, type ObservedPerson } from '../../src/shared/attendance-tracker';
import type { ParticipantRecord } from '../../src/shared/types';
import { at, person } from './helpers';

const S = 1000;
const p = (name: string, id: string | null = `d/${name}`, isSelf = false): ObservedPerson => ({ id, name, isSelf, isHost: false });

/** Observes the same scene every 2 s for the inclusive range of seconds. */
function hold(t: AttendanceTracker, from: number, to: number, people: ObservedPerson[], complete = true) {
  for (let s = from; s <= to; s += 2) t.observe({ at: s * S, people, complete });
}

/** drain() returns changes only, so accumulate them as the database would. */
const saved = new WeakMap<AttendanceTracker, Map<string, ParticipantRecord>>();
function all(t: AttendanceTracker): ParticipantRecord[] {
  const map = saved.get(t) ?? new Map<string, ParticipantRecord>();
  saved.set(t, map);
  t.touchPresent();
  for (const r of t.drain().participants) map.set(r.key, r);
  return [...map.values()];
}
function only(t: AttendanceTracker, name: string): ParticipantRecord {
  const found = all(t).filter((r) => r.name === name);
  expect(found).toHaveLength(1);
  return found[0]!;
}

describe('duration', () => {
  it('adds separate sessions: 09:00–09:35 and 09:45–10:00 is 50 minutes', () => {
    const row = attendanceRow(person('Priya', [
      { start: at('09:00'), startEvidence: 'announced', end: at('09:35'), endEvidence: 'announced', lastSeen: at('09:35') },
      { start: at('09:45'), startEvidence: 'announced', end: at('10:00'), endEvidence: 'announced', lastSeen: at('10:00') },
    ]))!;
    expect(row.durationMs).toBe(50 * 60 * S);
    expect(row.sessions).toBe(2);
    expect(row.confidence).toBe('observed');
  });

  it('counts overlapping presence once and works across midnight', () => {
    const row = attendanceRow(person('Priya', [
      { start: at('23:30'), startEvidence: 'announced', end: at('00:30', 22), endEvidence: 'announced', lastSeen: at('00:30', 22) },
      { start: at('00:15', 22), startEvidence: 'announced', end: at('00:45', 22), endEvidence: 'announced', lastSeen: at('00:45', 22) },
    ]))!;
    expect(row.durationMs).toBe(75 * 60 * S);
  });

  it('does not count a capture gap, nor treat it as a rejoin', () => {
    const row = attendanceRow(person('Priya', [
      { start: 0, startEvidence: 'first-seen', end: 600 * S, endEvidence: 'interrupted', lastSeen: 600 * S },
      { start: 900 * S, startEvidence: 'resumed', end: 1200 * S, endEvidence: 'capture-ended', lastSeen: 1200 * S },
    ]))!;
    expect(row).toMatchObject({ durationMs: 900 * S, sessions: 1, confidence: 'incomplete' });
  });
});

describe('tracker', () => {
  it('never presents someone found in the first list as a witnessed join', () => {
    const t = new AttendanceTracker();
    hold(t, 0, 10, [p('Asha')]);
    t.finish(10 * S);
    const row = attendanceRow(only(t, 'Asha'))!;
    expect(row.intervals[0]!.startEvidence).toBe('first-seen');
    expect(row.confidence).toBe('estimated');
  });

  it('records a late join and an early leave seen in complete lists', () => {
    const t = new AttendanceTracker();
    hold(t, 0, 10, [p('Asha')]);
    hold(t, 12, 60, [p('Asha'), p('Ravi')]);
    hold(t, 62, 80, [p('Asha')]);
    expect(attendanceRow(only(t, 'Ravi'))).toMatchObject({ first: 12 * S, last: 60 * S, durationMs: 48 * S, confidence: 'observed', present: false });
  });

  it('ignores a brief disappearance', () => {
    const t = new AttendanceTracker();
    hold(t, 0, 10, [p('Asha'), p('Ravi')]);
    hold(t, 12, 14, [p('Asha')]);
    hold(t, 16, 30, [p('Asha'), p('Ravi')]);
    expect(only(t, 'Ravi').intervals).toHaveLength(1);
  });

  it('does not infer leaving from a partial list, as in virtualised or large meetings', () => {
    const t = new AttendanceTracker();
    hold(t, 0, 10, [p('Asha'), p('Ravi')], false);
    hold(t, 12, 300, [p('Asha')], false);
    expect(t.presentCount()).toBe(2);
    t.finish(300 * S);
    expect(attendanceRow(only(t, 'Ravi'))).toMatchObject({ last: 10 * S, confidence: 'incomplete' });
  });

  it('joins a rejoin under a new id to the same person', () => {
    const t = new AttendanceTracker();
    hold(t, 0, 10, [p('Asha'), p('Ravi', 'd/1')]);
    hold(t, 12, 30, [p('Asha')]);
    hold(t, 32, 50, [p('Asha'), p('Ravi', 'd/2')]);
    const r = only(t, 'Ravi');
    expect(r.ids).toEqual(['d/1', 'd/2']);
    expect(attendanceRow(r)!.sessions).toBe(2);
  });

  it('handles a rejoin faster than the leave grace period', () => {
    const t = new AttendanceTracker();
    hold(t, 0, 10, [p('Asha'), p('Ravi', 'd/1')]);
    hold(t, 12, 30, [p('Asha'), p('Ravi', 'd/2')]);
    expect(only(t, 'Ravi').intervals).toHaveLength(2);
  });

  it('keeps two present people with the same name apart', () => {
    const t = new AttendanceTracker();
    hold(t, 0, 10, [p('Rahul Sharma', 'd/1'), p('Rahul Sharma', 'd/2')]);
    t.announce('left', 'Rahul Sharma', 11 * S);
    expect(all(t)).toHaveLength(2);
    expect(t.presentCount()).toBe(2);
  });

  it('follows a changed display name', () => {
    const t = new AttendanceTracker();
    hold(t, 0, 10, [p('iPhone', 'd/1')]);
    hold(t, 12, 20, [p('Ravi Kumar', 'd/1')]);
    expect(only(t, 'Ravi Kumar').aliases).toEqual(['iPhone']);
  });

  it('uses announcements, and tolerates a tile that lingers after leaving', () => {
    const t = new AttendanceTracker();
    hold(t, 0, 10, [p('Asha')]);
    t.announce('joined', 'Ravi', 11 * S);
    hold(t, 12, 20, [p('Asha'), p('Ravi')]);
    t.announce('left', 'Ravi', 21 * S);
    hold(t, 22, 24, [p('Asha'), p('Ravi')]);
    hold(t, 26, 60, [p('Asha')]);
    expect(only(t, 'Ravi').intervals).toEqual([
      expect.objectContaining({ start: 11 * S, startEvidence: 'announced', end: 21 * S, endEvidence: 'announced' }),
    ]);
  });

  it('undoes an announced departure when the person plainly stayed', () => {
    const t = new AttendanceTracker();
    hold(t, 0, 10, [p('Asha'), p('Ravi')]);
    t.announce('left', 'Ravi', 11 * S);
    hold(t, 12, 40, [p('Asha'), p('Ravi')]);
    expect(only(t, 'Ravi').intervals).toEqual([expect.objectContaining({ start: 0, end: null })]);
  });

  it('accepts an announced person who is not rendered only when the list is known to be partial', () => {
    const hidden = new AttendanceTracker();
    hold(hidden, 0, 10, [p('Asha')], false);
    hidden.announce('joined', 'Ravi', 11 * S);
    hold(hidden, 12, 20, [p('Asha')], false);
    expect(only(hidden, 'Ravi').intervals[0]!.startEvidence).toBe('announced');

    const visible = new AttendanceTracker();
    hold(visible, 0, 10, [p('Asha')]);
    visible.announce('joined', 'Ravi', 11 * S);
    hold(visible, 12, 20, [p('Asha')]);
    expect(all(visible)).toHaveLength(1);
  });

  it('continues from storage after a refresh without inventing the gap', () => {
    const before = new AttendanceTracker();
    hold(before, 0, 60, [p('Asha')]);
    const after = new AttendanceTracker(all(before));
    hold(after, 90, 120, [p('Asha')]);
    after.finish(120 * S);
    const row = attendanceRow(only(after, 'Asha'))!;
    expect(row.intervals.map((i) => [i.startEvidence, i.endEvidence])).toEqual([['first-seen', 'interrupted'], ['resumed', 'capture-ended']]);
    expect(row.durationMs).toBe(90 * S);
  });

  it('uses the moment the user was seen joining as their own join time', () => {
    const t = new AttendanceTracker();
    t.setSelfJoinedAt(1 * S);
    hold(t, 4, 10, [p('Anil', 'd/me', true), p('Asha')]);
    expect(only(t, 'Anil').intervals[0]).toMatchObject({ start: 1 * S, startEvidence: 'list-change' });
  });
});
