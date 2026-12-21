import { ClipboardList, FileSpreadsheet, Search, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { isLive, LIVE_NOTE } from '../../exports/txt-exporter';
import { attendanceRows, CONFIDENCE_HELP, CONFIDENCE_LABEL, type AttendanceConfidence } from '../../shared/attendance';
import { correctionMap } from '../../shared/chat-record';
import { gapNotes } from '../../shared/completeness';
import type { SessionBundle } from '../../shared/types';
import { clock, duration, type TimeFormat } from '../../shared/utilities/time';
import { ConfidenceTag, Empty, Notice, PresenceLane } from '../components/Bits';
import { RenameDialog, type RenameTarget } from '../components/RenameDialog';
import type { ExportActions } from '../hooks/actions';

const PAGE = 100;
type Sort = 'joined' | 'name' | 'longest' | 'shortest';

export function Attendance({ bundle, format, exports }: { bundle: SessionBundle | null; format: TimeFormat; exports: ExportActions }) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('joined');
  const [shown, setShown] = useState(PAGE);
  const [target, setTarget] = useState<RenameTarget | null>(null);
  const all = useMemo(() => (bundle ? attendanceRows(bundle.participants, correctionMap(bundle.corrections)) : []), [bundle]);
  const rows = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    const found = all.filter((r) => !q || [r.name, r.originalName, ...r.aliases].some((n) => n.toLocaleLowerCase().includes(q)));
    if (sort === 'name') found.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'longest') found.sort((a, b) => b.durationMs - a.durationMs);
    if (sort === 'shortest') found.sort((a, b) => a.durationMs - b.durationMs);
    return found;
  }, [all, query, sort]);

  if (!bundle || all.length === 0) {
    return (
      <Empty icon={Users} title="No participants yet">
        {bundle ? 'People appear here as Google Meet shows them. In larger meetings, keep the People panel open.' : 'Start capture in a meeting, or open a saved one from History.'}
      </Empty>
    );
  }

  const { session } = bundle;
  const end = Math.max(session.endedAt ?? session.lastActivityAt, ...all.map((r) => r.last));
  const notes = gapNotes(session, 'people');
  return (
    <div className="stack">
      <div className="row wrap">
        <label className="search"><span className="sr">Search participants</span><Search aria-hidden /><input className="field" type="search" placeholder="Search participants" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <select className="field half" aria-label="Sort participants" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="joined">First joined</option>
          <option value="name">Name</option>
          <option value="longest">Longest first</option>
          <option value="shortest">Shortest first</option>
        </select>
      </div>
      {isLive(bundle) && <p className="small muted">{LIVE_NOTE}</p>}
      {notes.length > 0 && <Notice>{notes.map((n) => <span key={n}>{n}</span>)}</Notice>}
      {rows.length === 0 ? <Empty icon={Search} title="Nobody matches">Check the spelling, or clear the search.</Empty> : (
        <div className="people">
          <div className="people-head" aria-hidden>
            <span>Participant</span><span>Presence</span>
            <div className="person-cells"><span>First joined</span><span>Last left</span><span>Duration</span><span>Sessions</span></div>
            <span>Confidence</span>
          </div>
          <ul>
            {rows.slice(0, shown).map((r) => {
              const approximate = r.intervals[0]!.startEvidence === 'first-seen';
              return (
                <li className="person" key={r.key}>
                  <div className="person-name">
                    <button className="sender clip" title={r.name === r.originalName ? 'Correct this name' : `Google Meet showed ${r.originalName}. Click to change.`} onClick={() => setTarget({ original: r.originalName, current: r.name })}>{r.name}</button>
                    {r.isSelf && <span className="small muted">You</span>}
                    {r.isHost && <span className="small muted">Host</span>}
                    <ConfidenceTag value={r.confidence} />
                  </div>
                  <PresenceLane row={r} from={session.startedAt} to={end} />
                  <div className="person-cells num">
                    <div><small>First joined</small><span title={approximate ? 'First seen at this time; may have joined earlier' : undefined}>{approximate ? 'by ' : ''}{clock(r.first, format, false)}</span></div>
                    <div><small>Last left</small><span>{r.present ? 'Present' : clock(r.last, format, false)}</span></div>
                    <div><small>Duration</small><span title={r.confidence === 'incomplete' ? 'At least this long' : undefined}>{r.confidence === 'incomplete' ? '≥ ' : ''}{duration(r.durationMs)}</span></div>
                    <div><small>Sessions</small><span>{r.sessions}</span></div>
                  </div>
                  <ConfidenceTag value={r.confidence} />
                  {r.aliases.length > 0 && <p className="small muted aliases">Also shown as {r.aliases.join(', ')}</p>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {rows.length > shown && <button className="btn" onClick={() => setShown((n) => n + PAGE)}>Show more ({rows.length - shown})</button>}
      <details className="card small">
        <summary><b>How reliable are these times?</b></summary>
        <dl className="stack tight" style={{ marginTop: 10 }}>
          {(Object.keys(CONFIDENCE_LABEL) as AttendanceConfidence[]).map((c) => <div key={c}><dt><ConfidenceTag value={c} /></dt><dd className="muted">{CONFIDENCE_HELP[c]}</dd></div>)}
        </dl>
        <p className="muted" style={{ marginTop: 10 }}>These records come from watching the Meet page. They are not Google&rsquo;s official attendance report.</p>
      </details>
      <div className="dock">
        <button className="btn" onClick={() => void exports.copyAttendance(bundle)}><ClipboardList aria-hidden />Copy</button>
        <button className="btn primary" onClick={() => void exports.attendance(bundle)}><FileSpreadsheet aria-hidden />Download CSV</button>
      </div>
      {target && <RenameDialog sessionId={session.id} target={target} onClose={() => setTarget(null)} />}
    </div>
  );
}
