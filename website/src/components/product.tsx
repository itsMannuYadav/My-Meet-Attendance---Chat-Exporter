import { ClipboardCheck, FileSpreadsheet, FileText, History, LayoutDashboard, MessageSquareText, Pause, Settings, Square } from 'lucide-react';

/** Sample data, in percent of the meeting. `from` or `to` marks an end whose exact time is not known. */
export interface Sample { name: string; spans: Array<[number, number]>; hatch?: 'from' | 'to' }
export const PEOPLE: Sample[] = [
  { name: 'Anil Kapoor', spans: [[0, 100]] },
  { name: 'Priya Singh', spans: [[1, 100]] },
  { name: 'अर्जुन वर्मा', spans: [[0, 90]], hatch: 'from' },
  { name: 'Rahul Sharma', spans: [[2, 40], [50, 100]] },
  { name: 'Sana Ali', spans: [[3, 23], [29, 63], [71, 96]] },
  { name: 'Neha Joshi', spans: [[28, 100]] },
  { name: 'Vikram Rao', spans: [[6, 58]], hatch: 'to' },
];

export function Lane({ person: { spans, hatch } }: { person: Sample }) {
  return (
    <span className="lane">
      <span className="lane-ink">
        {spans.map(([a, b], i) => (
          <i key={a} className={`${hatch === 'from' && i === 0 ? 'hatch-from' : ''} ${hatch === 'to' && i === spans.length - 1 ? 'hatch-to' : ''}`} style={{ left: `${a}%`, width: `${b - a}%` }} />
        ))}
      </span>
    </span>
  );
}

const TABS = [[LayoutDashboard, 'Overview'], [MessageSquareText, 'Live chats'], [ClipboardCheck, 'Attendance'], [History, 'History'], [Settings, 'Settings']] as const;

/** A redraw of the extension's own Overview screen, with sample data. */
export function PanelMock() {
  return (
    <div className="panel-mock" role="img" aria-label="The extension's dashboard during a sample lesson: capture is active, 7 participants, 13 messages, and a timeline of when each person was present.">
      <div className="pm-top"><img src="/logo.svg" alt="" width="26" height="26" /><b>My Meet Attendance &amp; Chat Exporter</b><span className="pm-status"><i />Capture active</span></div>
      <div className="pm-tabs">{TABS.map(([Icon, label], i) => <span key={label} className={i === 0 ? 'on' : ''}><Icon aria-hidden />{label}</span>)}</div>
      <div className="pm-body">
        <h3>Physics 12-B: Refraction</h3>
        <div className="pm-controls"><span><Pause aria-hidden />Pause</span><span><Square aria-hidden />Stop capture</span></div>
        <div className="pm-figures"><div><small>Participants seen</small><b>7</b></div><div><small>Messages captured</small><b>13</b></div></div>
        <div className="pm-lanes">
          <h4>Who was there</h4>
          {PEOPLE.map((p) => <div key={p.name} className="lane-row"><span>{p.name}</span><Lane person={p} /></div>)}
          <div className="lane-row scale"><span /><span><small>09:00</small><small>now</small></span></div>
        </div>
        <div className="pm-export"><span><FileText aria-hidden />Chat TXT</span><span><FileSpreadsheet aria-hidden />Attendance CSV</span></div>
      </div>
    </div>
  );
}

export function Bubble({ name, time, text, self }: { name: string; time: string; text: string; self?: boolean }) {
  return <div className={`bubble ${self ? 'self' : ''}`}><div><b>{name}</b><time>{time}</time></div><p>{text}</p></div>;
}
