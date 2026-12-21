import { FolderClock, HardDrive, PanelRight, UsersRound } from 'lucide-react';
import { Bubble, Lane, PEOPLE } from '../components/product';

const SMALL = [
  [UsersRound, 'Participant Records', 'Names, join and leave times, and every return. Correct a name once and it changes across the whole record.'],
  [FolderClock, 'Meeting History', 'Finished meetings stay listed by name and date. Search, rename, export or delete them later.'],
  [PanelRight, 'Live Dashboard', 'Opens beside your call in the browser’s side panel and updates as messages arrive.'],
  [HardDrive, 'Local Data Storage', 'Records are kept in your own browser profile. The extension sends them nowhere.'],
] as const;

const TXT = `Meeting: Physics 12-B: Refraction
Date: 21 Dec 2026
Capture started: 09:00:00
Messages captured: 13

----------------------------------------

09:01:12 | Rahul Sharma
Good morning sir

09:18:05 | अर्जुन वर्मा
सर, प्रश्न 4 फिर से समझा दीजिए 🙏`;

const ROWS = [
  ['Priya Singh', '09:00:40', '09:52:00', '51.3', '1', 'Observed'],
  ['Rahul Sharma', '09:01:10', '09:52:00', '45.8', '2', 'Observed'],
  ['अर्जुन वर्मा', '09:00:00', '09:47:00', '47', '1', 'Estimated'],
  ['Vikram Rao', '09:03:00', '09:30:05', '27.1', '1', 'Incomplete'],
];

export function Features() {
  return (
    <section id="features" className="features" aria-labelledby="features-title">
      <div className="wrap">
        <div className="section-head">
          <h2 id="features-title">One record of what was said and who was there</h2>
          <p>Everything here is in the extension today.</p>
        </div>
        <div className="feature-grid">
          <article className="feature chat" data-reveal>
            <div><h3>Chat Capture</h3><p>Saves each message with its sender and time while Meet’s chat panel is open. Messages that scroll away stay saved, and edits are kept next to the original.</p></div>
            <div className="feature-art bubbles" aria-hidden>
              <Bubble name="Neha Joshi" time="09:14:32" text="Sorry I am late sir, network issue" />
              <Bubble name="Anil Kapoor" time="09:42:02" text="Worksheet 9B, questions 1 to 12. Submit by Thursday." self />
              <Bubble name="Rahul Sharma" time="09:50:11" text="Thank you sir 👍" />
            </div>
          </article>
          <article className="feature time" data-reveal>
            <div><h3>Attendance Duration</h3><p>Adds up every stay, including people who leave and come back. A hatched end means that time is approximate, and the record says why.</p></div>
            <div className="feature-art lanes" aria-hidden>{PEOPLE.slice(2).map((p) => <div key={p.name} className="lane-row"><span>{p.name}</span><Lane person={p} /></div>)}</div>
          </article>
          <article className="feature txt" data-reveal>
            <div><h3>TXT Export</h3><p>A chat file anyone can open and read, in any language, with known gaps stated at the top.</p></div>
            <pre className="feature-art file" aria-hidden>{TXT}</pre>
          </article>
          <article className="feature csv" data-reveal>
            <div><h3>CSV Export</h3><p>One row per participant for Excel or Google Sheets, with the confidence of each record in its own column.</p></div>
            <div className="feature-art sheet" aria-hidden>
              <table>
                <thead><tr>{['Participant', 'First join', 'Last leave', 'Minutes', 'Sessions', 'Confidence'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>{ROWS.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
              </table>
            </div>
          </article>
          {SMALL.map(([Icon, title, text]) => (
            <article key={title} className="feature small" data-reveal><Icon aria-hidden /><h3>{title}</h3><p>{text}</p></article>
          ))}
        </div>
      </div>
    </section>
  );
}
