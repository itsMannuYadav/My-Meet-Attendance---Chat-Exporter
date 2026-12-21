import { CircleAlert, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { CONFIDENCE_HELP, CONFIDENCE_LABEL, intervalEnd, type AttendanceConfidence, type AttendanceRow } from '../../shared/attendance';
import { completeness, COMPLETENESS_LABEL } from '../../shared/completeness';
import { PRODUCT_NAME } from '../../shared/constants';
import { phaseLabel } from '../../shared/messages';
import type { GapCode, TabState } from '../../shared/types';
import { duration } from '../../shared/utilities/time';

export function Brand() {
  return (
    <div className="brand">
      <img src="/icons/logo.svg" alt="" />
      <b>{PRODUCT_NAME}</b>
    </div>
  );
}

export function StatusPill({ tab }: { tab: TabState | null }) {
  const capture = tab?.capture ?? 'idle';
  return <span className={`status ${capture}`} role="status"><i aria-hidden />{phaseLabel(tab?.phase ?? null, capture)}</span>;
}

export function ConfidenceTag({ value }: { value: AttendanceConfidence }) {
  return <span className={`tag ${value}`} title={CONFIDENCE_HELP[value]}>{CONFIDENCE_LABEL[value]}</span>;
}

export function CompletenessTag({ gaps }: { gaps: GapCode[] }) {
  const value = completeness(gaps);
  return <span className={`tag ${value}`}>{COMPLETENESS_LABEL[value]}</span>;
}

export function Notice({ kind = 'warn', children }: { kind?: 'warn' | 'error' | 'info'; children: ReactNode }) {
  const Icon = { warn: TriangleAlert, error: CircleAlert, info: Info }[kind];
  return <div className={`notice ${kind}`} role={kind === 'error' ? 'alert' : undefined}><Icon aria-hidden /><div className="grow">{children}</div></div>;
}

export function Empty({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children: ReactNode; action?: ReactNode }) {
  return <div className="empty"><Icon aria-hidden /><h2>{title}</h2><p>{children}</p>{action}</div>;
}

export function Skeleton({ heights }: { heights: number[] }) {
  return <div className="stack" aria-busy="true" aria-label="Loading">{heights.map((h, i) => <div key={i} className="skeleton" style={{ height: h }} />)}</div>;
}

/** When someone was in the meeting. Hatched ends are times that are only approximate. */
export function PresenceLane({ row, from, to }: { row: AttendanceRow; from: number; to: number }) {
  const span = Math.max(1, to - from);
  const place = (at: number) => Math.min(100, Math.max(0, ((at - from) / span) * 100));
  const count = row.intervals.length;
  return (
    <div className="lane" role="img" aria-label={`Present for ${duration(row.durationMs)} in ${count} ${count === 1 ? 'period' : 'periods'}`}>
      {row.intervals.map((i) => {
        const left = place(i.start);
        const approxStart = i.startEvidence === 'first-seen';
        const approxEnd = i.endEvidence === 'last-seen' || i.endEvidence === 'interrupted';
        return (
          <span
            key={i.start}
            className={`${i.end === null ? 'now' : ''} ${approxStart ? 'approx-start' : ''} ${approxEnd ? 'approx-end' : ''}`}
            style={{ left: `${left}%`, width: `${place(intervalEnd(i)) - left}%` }}
          />
        );
      })}
    </div>
  );
}
