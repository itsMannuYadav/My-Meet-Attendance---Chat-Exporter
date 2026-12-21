import { Check, ClipboardCheck, FileSpreadsheet, FileText, History, LayoutDashboard, MessageSquareText, Pause, Play, Settings, Square } from 'lucide-react';
import type { ReactNode } from 'react';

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
const TIMES = [['09:00', 52, 'Observed'], ['09:00', 51, 'Observed'], ['by 09:00', 47, 'Estimated'], ['09:01', 45, 'Observed']] as const;

const HISTORY = [['Chemistry 11-A: Bonding', '18 Dec 2026', '46 min', '9 seen', '21 messages'], ['Parent meeting', '15 Dec 2026', '31 min', '5 seen', '8 messages']] as const;
const SETTINGS = [
  ['Notice when I join a meeting', 'Shows an offer to start on the Meet page.'],
  ['Ask before starting capture', 'When off, capture begins as soon as you join.'],
  ['Save meeting history', 'Past meetings stay available under History.'],
] as const;

/** A control in the redrawn panel. It does nothing until `demo.ts` enables it. */
const Tap = ({ target, children }: { target: string; children: ReactNode }) => <button type="button" disabled data-target={target}>{children}</button>;

function Meeting({ title, facts, children }: { title: string; facts: readonly string[]; children: ReactNode }) {
  return <div className="pm-card pm-meeting"><b>{title}</b><small>{facts.join(', ')}</small>{children}</div>;
}

/** A redraw of the extension's own screens, with sample data. As it stands it is a full Overview; `demo.ts` plays it and lets visitors use it. */
export function PanelMock() {
  return (
    <div className="panel-mock" role="group" aria-label="Try the extension's dashboard with sample data from a lesson">
      <div className="pm-top"><img src="/logo.svg" alt="" width="26" height="26" /><b>My Meet Attendance &amp; Chat Exporter</b><span className="pm-status"><i /><span data-status>Capture active</span></span></div>
      <div className="pm-tabs">{TABS.map(([Icon, label], i) => <button key={label} type="button" disabled data-tab={label} aria-pressed={i === 0} className={i === 0 ? 'on' : ''}><Icon aria-hidden />{label}</button>)}</div>
      <div className="pm-views">
        <div className="pm-body" data-view="Overview">
          <p className="pm-title">Physics 12-B: Refraction</p>
          <div className="pm-switch">
            <div className="pm-start"><Tap target="start"><Play aria-hidden />Start capture</Tap></div>
            <div className="pm-controls"><Tap target="hold"><Pause className="when-on" aria-hidden /><Play className="when-held" aria-hidden /><span>Pause</span></Tap><Tap target="stop"><Square aria-hidden />Stop capture</Tap></div>
          </div>
          <div className="pm-figures"><div><small>Participants seen</small><b data-people>7</b></div><div><small>Messages captured</small><b data-messages>13</b></div></div>
          <div className="pm-card pm-lanes">
            <p className="pm-sub">Who was there</p>
            {PEOPLE.map((p) => <div key={p.name} className="lane-row"><span>{p.name}</span><Lane person={p} /></div>)}
            <div className="lane-row scale"><span /><span><small>09:00</small><small data-end>now</small></span></div>
          </div>
          <div className="pm-export"><Tap target="txt"><FileText aria-hidden />Chat TXT</Tap><Tap target="csv"><FileSpreadsheet aria-hidden />Attendance CSV</Tap></div>
        </div>
        <div className="pm-body" data-view="Live chats" hidden>
          {CHAT.map(([name, time, text]) => <Bubble key={time} name={name} time={time} text={text} self={name === 'Anil Kapoor'} />)}
          <p className="pm-empty"><b>No messages yet</b>Start capture under Overview, and messages appear here as they arrive.</p>
        </div>
        <div className="pm-body" data-view="Attendance" hidden>
          <div className="pm-card pm-people">
            {TIMES.map(([from, minutes, sure], i) => (
              <div key={i}>
                <div><b>{PEOPLE[i]!.name}</b><em className={sure === 'Estimated' ? 'unsure' : ''}>{sure}</em></div>
                <Lane person={PEOPLE[i]!} />
                <div><small>First joined {from}</small><small data-minutes={minutes}>{minutes} min</small></div>
              </div>
            ))}
          </div>
          <p className="pm-empty"><b>No participants yet</b>Start capture under Overview, and people appear here as Meet shows them.</p>
        </div>
        <div className="pm-body" data-view="History" hidden>
          <div className="pm-now"><Meeting title="Physics 12-B: Refraction" facts={['21 Dec 2026', '09:00']}><Tap target="open">Open</Tap></Meeting></div>
          {HISTORY.map(([title, ...facts]) => <Meeting key={title} title={title} facts={facts}><Tap target="both">Export</Tap></Meeting>)}
        </div>
        <div className="pm-body" data-view="Settings" hidden>
          <div className="pm-card pm-settings">
            {SETTINGS.map(([label, help]) => <button key={label} type="button" disabled role="switch" aria-checked="true"><span><b>{label}</b><small>{help}</small></span><i /></button>)}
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
