import { CalendarDays, Clock, Download, FolderOpen, History as HistoryIcon, MessageSquareText, Search, Trash2, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { announceChange } from '../../database/changes';
import { deleteSession, getBundle } from '../../database/repositories/sessions';
import { completeness, sessionTitle, type Completeness } from '../../shared/completeness';
import type { MeetingSession } from '../../shared/types';
import { clock, duration, shortDate, type TimeFormat } from '../../shared/utilities/time';
import { CompletenessTag, Empty, Notice, Skeleton } from '../components/Bits';
import { useFeedback } from '../components/Feedback';
import type { ExportActions } from '../hooks/actions';

const PAGE = 30;
type Sort = 'newest' | 'oldest' | 'longest' | 'people';

interface Props {
  sessions: { value: MeetingSession[]; loading: boolean; failed: boolean };
  format: TimeFormat;
  exports: ExportActions;
  onOpen: (id: string) => void;
}

const lengthOf = (s: MeetingSession) => (s.endedAt ?? s.lastActivityAt) - s.startedAt;

export function History({ sessions, format, exports, onOpen }: Props) {
  const { toast, confirm } = useFeedback();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('newest');
  const [filter, setFilter] = useState<Completeness | ''>('');
  const [shown, setShown] = useState(PAGE);
  const found = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    const list = sessions.value.filter((s) => (!filter || completeness(s.gaps) === filter)
      && (!q || `${sessionTitle(s)} ${s.code ?? ''} ${shortDate(s.startedAt, format)}`.toLocaleLowerCase().includes(q)));
    if (sort === 'oldest') list.reverse();
    if (sort === 'longest') list.sort((a, b) => lengthOf(b) - lengthOf(a));
    if (sort === 'people') list.sort((a, b) => b.participantCount - a.participantCount);
    return list;
  }, [sessions.value, query, sort, filter, format]);

  if (sessions.failed) return <Notice kind="error">Saved meetings could not be read. Restart the browser and try again.</Notice>;
  if (sessions.loading && sessions.value.length === 0) return <Skeleton heights={[36, 130, 130, 130]} />;
  if (sessions.value.length === 0) return <Empty icon={HistoryIcon} title="No saved meetings">Every meeting you capture is kept here, on this computer.</Empty>;

  const remove = async (s: MeetingSession) => {
    const yes = await confirm({
      title: 'Delete this meeting?', action: 'Delete meeting', danger: true,
      body: `${sessionTitle(s)}, ${shortDate(s.startedAt, format)}. Its ${s.messageCount} messages and ${s.participantCount} attendance records will be removed from this computer. This cannot be undone.`,
    });
    if (!yes) return;
    await deleteSession(s.id);
    announceChange(null);
    toast('Meeting deleted');
  };
  const exportBoth = async (s: MeetingSession) => {
    const bundle = await getBundle(s.id);
    if (bundle) await exports.both(bundle);
  };

  return (
    <div className="stack">
      <label className="search"><span className="sr">Search meetings</span><Search aria-hidden /><input className="field" type="search" placeholder="Search by name, code or date" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      <div className="row">
        <select className="field" aria-label="Sort meetings" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
          <option value="longest">Longest first</option><option value="people">Most participants</option>
        </select>
        <select className="field" aria-label="Filter by completeness" value={filter} onChange={(e) => setFilter(e.target.value as Completeness | '')}>
          <option value="">Any completeness</option><option value="no-known-gaps">No known gaps</option>
          <option value="partial">Partial</option><option value="limited">Limited</option>
        </select>
      </div>
      {found.length === 0 && <Empty icon={Search} title="No meetings match">Change the search or the filter.</Empty>}
      {found.slice(0, shown).map((s) => {
        const live = s.status === 'active' || s.status === 'paused';
        return (
          <article className="card meeting-card" key={s.id}>
            <div className="row between"><h2>{sessionTitle(s)}</h2>{live ? <span className="status active"><i aria-hidden />Live</span> : <CompletenessTag gaps={s.gaps} />}</div>
            <div className="meeting-meta num">
              <span><CalendarDays aria-hidden />{shortDate(s.startedAt, format)}, {clock(s.startedAt, format, false)}</span>
              <span><Clock aria-hidden />{duration(lengthOf(s))}</span>
              <span><Users aria-hidden />{s.participantCount} seen</span>
              <span><MessageSquareText aria-hidden />{s.messageCount} messages</span>
            </div>
            <div className="row">
              <button className="btn grow" onClick={() => onOpen(s.id)}><FolderOpen aria-hidden />Open</button>
              <button className="btn grow" onClick={() => void exportBoth(s)}><Download aria-hidden />Export</button>
              <button className="icon-btn" disabled={live} title={live ? 'Stop capture before deleting' : 'Delete meeting'} aria-label={`Delete ${sessionTitle(s)}`} onClick={() => void remove(s)}><Trash2 aria-hidden /></button>
            </div>
          </article>
        );
      })}
      {found.length > shown && <button className="btn" onClick={() => setShown((n) => n + PAGE)}>Show more ({found.length - shown})</button>}
    </div>
  );
}
