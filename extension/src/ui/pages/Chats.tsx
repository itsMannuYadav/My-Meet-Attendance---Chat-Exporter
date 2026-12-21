import { Copy, FileText, MessageSquareText, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { isLive, LIVE_NOTE } from '../../exports/txt-exporter';
import { chronological, correctionMap, displaySender, messageClock, messageTime, originalSender } from '../../shared/chat-record';
import { gapNotes } from '../../shared/completeness';
import { UNKNOWN_SENDER } from '../../shared/constants';
import type { SessionBundle, StoredMessage } from '../../shared/types';
import { clock, type TimeFormat } from '../../shared/utilities/time';
import { Empty, Notice } from '../components/Bits';
import { RenameDialog, type RenameTarget } from '../components/RenameDialog';
import type { ExportActions } from '../hooks/actions';

const PAGE = 150;

interface Item { message: StoredMessage; sender: string; original: string }

/** Consecutive messages from one person within two minutes share a header. */
function grouped(items: Item[]): Item[][] {
  const groups: Item[][] = [];
  for (const item of items) {
    const group = groups.at(-1);
    const last = group?.at(-1);
    const together = last && last.sender === item.sender && last.sender !== UNKNOWN_SENDER
      && messageTime(item.message).at - messageTime(last.message).at < 120_000;
    if (group && together) group.push(item);
    else groups.push([item]);
  }
  return groups;
}

export function Chats({ bundle, format, exports }: { bundle: SessionBundle | null; format: TimeFormat; exports: ExportActions }) {
  const [query, setQuery] = useState('');
  const [who, setWho] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [target, setTarget] = useState<RenameTarget | null>(null);
  const end = useRef<HTMLDivElement>(null);

  const items = useMemo<Item[]>(() => {
    if (!bundle) return [];
    const fixes = correctionMap(bundle.corrections);
    return chronological(bundle.messages).map((message) => ({
      message, sender: displaySender(message, bundle.session, fixes), original: originalSender(message, bundle.session),
    }));
  }, [bundle]);
  const senders = useMemo(() => [...new Set(items.map((i) => i.sender))].sort((a, b) => a.localeCompare(b)), [items]);
  const found = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return items.filter((i) => (!who || i.sender === who)
      && (!q || [i.sender, i.message.text, ...i.message.revisions.map((r) => r.text)].some((t) => t.toLocaleLowerCase().includes(q))));
  }, [items, query, who]);

  // Follow a live chat, but only for someone already reading the newest messages.
  useEffect(() => {
    const page = document.documentElement;
    if (page.scrollHeight - page.scrollTop - page.clientHeight < 260) end.current?.scrollIntoView({ block: 'end' });
  }, [found.length]);

  if (!bundle || bundle.messages.length === 0) {
    return (
      <Empty icon={MessageSquareText} title="No messages yet">
        {bundle ? 'Open the chat panel in Google Meet while capture is on. Messages appear here as they arrive.' : 'Start capture in a meeting, or open a saved one from History.'}
      </Empty>
    );
  }

  const visible = found.slice(-shown);
  const notes = gapNotes(bundle.session, 'chat');
  return (
    <div className="stack">
      <div className="row wrap">
        <label className="search"><span className="sr">Search messages</span><Search aria-hidden /><input className="field" type="search" placeholder="Search messages" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <select className="field half" aria-label="Filter by sender" value={who} onChange={(e) => setWho(e.target.value)}>
          <option value="">Everyone</option>
          {senders.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      {isLive(bundle) ? <p className="small muted">{LIVE_NOTE}</p> : notes.length > 0 && <Notice>{notes.map((n) => <span key={n}>{n}</span>)}</Notice>}
      {found.length > visible.length && <button className="btn" onClick={() => setShown((n) => n + PAGE)}>Show earlier messages ({found.length - visible.length})</button>}
      {found.length === 0 && <Empty icon={Search} title="Nothing matches">Try another word or choose Everyone.</Empty>}
      <ol className="messages">
        {grouped(visible).map((group) => {
          const { sender, original, message } = group[0]!;
          return (
            <li key={message.key} className={`bubble-group ${message.isSelf ? 'self' : ''}`}>
              <header>
                <button
                  className={`sender ${sender === UNKNOWN_SENDER ? 'unknown' : ''}`}
                  title={sender === original ? 'Correct this name' : `Google Meet showed ${original}. Click to change.`}
                  onClick={() => setTarget({ original: original === UNKNOWN_SENDER ? null : original, current: sender, message })}
                >{sender}</button>
                <time className="small muted num" title={messageTime(message).basis === 'captured' ? 'Meet showed no time, so this is when the message was captured' : undefined}>{messageClock(message, format)}</time>
              </header>
              {group.map(({ message: m }) => (
                <div className="msg" key={m.key}>
                  <div className="msg-text" dir="auto">
                    {m.text}
                    {m.revisions.map((r) => <div key={r.at} className="edited"><span className="small muted">Edited {clock(r.at, format)}</span>{'\n'}{r.text}</div>)}
                  </div>
                  <button className="icon-btn" aria-label={`Copy message from ${sender}`} title="Copy message" onClick={() => void exports.copyText(m.revisions.at(-1)?.text ?? m.text, 'Message copied')}><Copy aria-hidden /></button>
                </div>
              ))}
            </li>
          );
        })}
      </ol>
      <div ref={end} />
      <div className="dock">
        <button className="btn" onClick={() => void exports.copyChat(bundle)}><Copy aria-hidden />Copy all</button>
        <button className="btn primary" onClick={() => void exports.chat(bundle)}><FileText aria-hidden />Download TXT</button>
      </div>
      {target && <RenameDialog sessionId={bundle.session.id} target={target} onClose={() => setTarget(null)} />}
    </div>
  );
}
