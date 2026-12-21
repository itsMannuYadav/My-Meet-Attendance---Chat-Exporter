import { Check, ClipboardCheck, FileSpreadsheet, FileText, History, LayoutDashboard, MessageSquareText, Pause, Play, Settings, Square } from 'lucide-react';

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

const CHAT = [
  ['Sana Ali', '09:21:02', 'Can you repeat the last step?'],
  ['Rahul Sharma', '09:21:40', 'The ray bends towards the normal.'],
  ['Priya Singh', '09:22:15', 'Is the critical angle always measured from the normal?'],
  ['Anil Kapoor', '09:22:48', 'Correct, always from the normal.'],
] as const;
const TIMES = [['09:00', '52 min', 'Observed'], ['09:00', '51 min', 'Observed'], ['by 09:00', '47 min', 'Estimated'], ['09:01', '45 min', 'Observed']] as const;

/** A redraw of the extension's own screens, with sample data. As it stands it is a full Overview; `demo.ts` plays it. */
export function PanelMock() {
  return (
    <div className="panel-mock" role="img" aria-label="The extension's dashboard during a sample lesson: capture is active, 7 participants, 13 messages, and a timeline of when each person was present. The demo starts a capture, opens the chat and attendance screens, and downloads both files.">
      <div className="pm-top"><img src="/logo.svg" alt="" width="26" height="26" /><b>My Meet Attendance &amp; Chat Exporter</b><span className="pm-status"><i /><span data-status>Capture active</span></span></div>
      <div className="pm-tabs">{TABS.map(([Icon, label], i) => <span key={label} data-tab={label} className={i === 0 ? 'on' : ''}><Icon aria-hidden />{label}</span>)}</div>
      <div className="pm-views">
        <div className="pm-body" data-view="Overview">
          <h3>Physics 12-B: Refraction</h3>
          <div className="pm-switch">
            <div className="pm-start"><span data-target="start"><Play aria-hidden />Start capture</span></div>
            <div className="pm-controls"><span><Pause aria-hidden />Pause</span><span data-target="stop"><Square aria-hidden />Stop capture</span></div>
          </div>
          <div className="pm-figures"><div><small>Participants seen</small><b data-people>7</b></div><div><small>Messages captured</small><b data-messages>13</b></div></div>
          <div className="pm-lanes">
            <h4>Who was there</h4>
            {PEOPLE.map((p) => <div key={p.name} className="lane-row"><span>{p.name}</span><Lane person={p} /></div>)}
            <div className="lane-row scale"><span /><span><small>09:00</small><small data-end>now</small></span></div>
          </div>
          <div className="pm-export"><span data-target="txt"><FileText aria-hidden />Chat TXT</span><span data-target="csv"><FileSpreadsheet aria-hidden />Attendance CSV</span></div>
        </div>
        <div className="pm-body" data-view="Live chats" hidden>
          {CHAT.map(([name, time, text]) => <Bubble key={time} name={name} time={time} text={text} self={name === 'Anil Kapoor'} />)}
        </div>
        <div className="pm-body" data-view="Attendance" hidden>
          <div className="pm-people">
            {TIMES.map(([from, length, sure], i) => (
              <div key={i}>
                <div><b>{PEOPLE[i]!.name}</b><em className={sure === 'Estimated' ? 'unsure' : ''}>{sure}</em></div>
                <Lane person={PEOPLE[i]!} />
                <div><small>First joined {from}</small><small>{length}</small></div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="pm-toast"><Check aria-hidden /><span data-toast /></div>
    </div>
  );
}

export function Bubble({ name, time, text, self }: { name: string; time: string; text: string; self?: boolean }) {
  return <div className={`bubble ${self ? 'self' : ''}`}><div><b>{name}</b><time>{time}</time></div><p>{text}</p></div>;
}
