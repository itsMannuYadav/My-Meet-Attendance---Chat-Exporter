import { ClipboardList, Copy, Download, ExternalLink, FileSpreadsheet, FileText, Pause, Pencil, Play, Radio, Square } from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import { announceChange } from '../../database/changes';
import { renameSession } from '../../database/repositories/sessions';
import { isLive, LIVE_NOTE } from '../../exports/txt-exporter';
import { attendanceRows } from '../../shared/attendance';
import { correctionMap } from '../../shared/chat-record';
import { completeness, COMPLETENESS_LABEL, gapNotes, sessionTitle } from '../../shared/completeness';
import type { SessionBundle, TabState } from '../../shared/types';
import { clock, duration, shortDate, stopwatch, type TimeFormat } from '../../shared/utilities/time';
import { Empty, Notice, PresenceLane } from '../components/Bits';
import { Dialog } from '../components/Feedback';
import { useCapture, type ExportActions } from '../hooks/actions';
import { useNow } from '../hooks/data';

export function CaptureControls({ tab }: { tab: TabState }) {
  const capture = useCapture();
  const [busy, setBusy] = useState(false);
  const run = (command: 'start' | 'pause' | 'resume' | 'stop') => async () => {
    setBusy(true);
    await capture(tab.tabId, command);
    setBusy(false);
  };
  if (tab.capture === 'idle') {
    return <button className="btn primary wide" disabled={busy || tab.phase !== 'in-call'} onClick={run('start')}><Play aria-hidden />Start capture</button>;
  }
  return (
    <div className="row">
      {tab.capture === 'active' && <button className="btn grow" disabled={busy} onClick={run('pause')}><Pause aria-hidden />Pause</button>}
      {tab.capture === 'paused' && <button className="btn primary grow" disabled={busy} onClick={run('resume')}><Play aria-hidden />Resume</button>}
      {tab.capture === 'error' && <button className="btn primary grow" disabled={busy} onClick={run('start')}><Play aria-hidden />Try again</button>}
      <button className="btn grow" disabled={busy} onClick={run('stop')}><Square aria-hidden />Stop capture</button>
    </div>
  );
}

function NoRecord({ tab }: { tab: TabState | null }) {
  if (!tab) {
    return (
      <Empty
        icon={Radio}
        title="No meeting open"
        action={<a className="btn primary" href="https://meet.google.com/" target="_blank" rel="noreferrer"><ExternalLink aria-hidden />Open Google Meet</a>}
      >
        Join a meeting, then start capture here. If Meet was already open when you installed the extension, refresh that tab.
      </Empty>
    );
  }
  const text = {
    landing: 'Open or join a meeting in the Meet tab to begin.',
    lobby: 'You are in the waiting room. Capture can start once you have joined.',
    'in-call': 'You are in the meeting. Messages and attendance are saved from the moment you start.',
    ended: 'That meeting is over. Find its record under History.',
  }[tab.phase];
  return (
    <div className="card stack">
      <div className="stack tight"><h1>{tab.title ?? tab.code ?? 'Google Meet'}</h1><p className="muted">{text}</p></div>
      <CaptureControls tab={tab} />
    </div>
  );
}

function RenameMeeting({ bundle, onClose }: { bundle: SessionBundle; onClose: () => void }) {
  const [title, setTitle] = useState(sessionTitle(bundle.session));
  const save = async () => {
    await renameSession(bundle.session.id, title);
    announceChange(bundle.session.id);
    onClose();
  };
  return (
    <Dialog title="Name this meeting" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <input className="field" aria-label="Meeting name" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} autoFocus />
        <p className="small muted" style={{ marginTop: 8 }}>Leave it empty to use the name from Google Meet.</p>
        <div className="actions"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn primary">Save name</button></div>
      </form>
    </Dialog>
  );
}

/** Its own component so the ticking clock re-renders nothing else. */
function Duration({ bundle: { session } }: { bundle: SessionBundle }) {
  const running = session.status === 'active';
  const now = useNow(1000, running);
  return <>{running ? stopwatch(now - session.startedAt) : duration((session.endedAt ?? session.lastActivityAt) - session.startedAt)}</>;
}

interface Props { bundle: SessionBundle | null; tab: TabState | null; format: TimeFormat; exports: ExportActions }

export function Overview({ bundle, tab, format, exports }: Props) {
  const [renaming, setRenaming] = useState(false);
  const rows = useMemo(() => (bundle ? attendanceRows(bundle.participants, correctionMap(bundle.corrections)) : []), [bundle]);
  if (!bundle) return <NoRecord tab={tab} />;

  const { session, messages } = bundle;
  const live = isLive(bundle);
  const ownTab = tab?.sessionId === session.id ? tab : null;
  const end = Math.max(session.endedAt ?? session.lastActivityAt, ...rows.map((r) => r.last));
  const notes = gapNotes(session, 'all');
  const lanes = [...rows].sort((a, b) => b.durationMs - a.durationMs).slice(0, 8);

  return (
    <div className="stack">
      <section className="stack tight">
        <div className="now-title">
          <h1 className="grow break">{sessionTitle(session)}</h1>
          <button className="icon-btn" title="Rename this meeting" aria-label="Rename this meeting" onClick={() => setRenaming(true)}><Pencil aria-hidden /></button>
        </div>
        {ownTab?.error && <Notice kind="error">{ownTab.error}</Notice>}
        {ownTab && <CaptureControls tab={ownTab} />}
        {ownTab?.capture === 'active' && !ownTab.chatPanelOpen && <Notice kind="info">Open the chat panel in Google Meet. Messages can only be saved while it is open.</Notice>}
      </section>

      <dl className="card figures num">
        <div><dt>Participants seen</dt><dd>{rows.length}</dd></div>
        <div><dt>Messages captured</dt><dd>{messages.length}</dd></div>
        <div><dt>{live ? 'Capturing for' : 'Duration'}</dt><dd><Duration bundle={bundle} /></dd></div>
        <div><dt>Completeness</dt><dd className="word">{COMPLETENESS_LABEL[completeness(session.gaps)]}</dd></div>
      </dl>

      {notes.length > 0 && <Notice><b>What may be missing</b>{notes.map((n) => <span key={n}>{n}</span>)}</Notice>}

      {lanes.length > 0 && (
        <section className="card stack tight">
          <h2>Who was there</h2>
          <div className="lanes">
            {lanes.map((r) => (
              <Fragment key={r.key}><span className="clip" title={r.name}>{r.name}</span><PresenceLane row={r} from={session.startedAt} to={end} /></Fragment>
            ))}
            <div className="lane-scale num"><span>{clock(session.startedAt, format, false)}</span><span>{live ? 'now' : clock(end, format, false)}</span></div>
          </div>
          {rows.length > lanes.length && <p className="small muted">{rows.length - lanes.length} more under Attendance.</p>}
        </section>
      )}

      <section className="card stack tight">
        <h2>Export</h2>
        {live && <p className="small muted">{LIVE_NOTE}</p>}
        <div className="export-list">
          <button className="btn primary both" onClick={() => void exports.both(bundle)}><Download aria-hidden />Download both</button>
          <button className="btn" onClick={() => void exports.chat(bundle)}><FileText aria-hidden />Chat TXT</button>
          <button className="btn" onClick={() => void exports.attendance(bundle)}><FileSpreadsheet aria-hidden />Attendance CSV</button>
          <button className="btn" onClick={() => void exports.copyChat(bundle)}><Copy aria-hidden />Copy chat</button>
          <button className="btn" onClick={() => void exports.copyAttendance(bundle)}><ClipboardList aria-hidden />Copy attendance</button>
        </div>
      </section>

      <section className="card stack tight">
        <h2>Meeting details</h2>
        <dl className="facts num">
          <dt>Date</dt><dd>{shortDate(session.startedAt, format)}</dd>
          <dt>Capture started</dt><dd>{clock(session.startedAt, format)}</dd>
          <dt>Capture ended</dt><dd>{live ? 'Still running' : clock(session.endedAt ?? session.lastActivityAt, format)}</dd>
          <dt>Last message</dt><dd>{session.lastMessageAt ? clock(session.lastMessageAt, format) : 'None yet'}</dd>
          <dt>Meeting code</dt><dd>{session.code ?? 'Unavailable'}</dd>
          <dt>Host</dt><dd className="break">{session.hostName ?? 'Not shown by Meet'}</dd>
          <dt>Last export</dt><dd className="break">{session.exports.at(-1)?.filename ?? 'None yet'}</dd>
        </dl>
      </section>
      {renaming && <RenameMeeting bundle={bundle} onClose={() => setRenaming(false)} />}
    </div>
  );
}
