import type { ResumeData } from '../shared/messages';
import type { CapturedMessage, Epoch } from '../shared/types';
import { parseMeetTime } from '../shared/utilities/time';
import { renderedMessages, type RenderedMessage } from './dom-adapter';

type Known = ResumeData['known'][number];

export interface ChatScan {
  added: CapturedMessage[];
  edits: Array<{ key: string; text: string; at: Epoch }>;
}

/** FNV-1a. Only has to tell messages of one meeting apart. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

/** Finds messages that have not been recorded yet. Knows nothing about storage. */
export class ChatObserver {
  private readonly known = new Map<string, Known>();
  /** Skips elements whose content has not changed since they were last read. */
  private readonly read = new WeakMap<Element, string>();

  /** Names seen on messages, and whether the user's own messages come without one. Together they tell who is not the user. */
  readonly named = new Set<string>();
  ownAreNameless = false;

  constructor(known: Known[] = []) {
    for (const k of known) this.known.set(k.key, k);
  }

  get hasMessages(): boolean {
    return this.known.size > 0;
  }

  scan(doc: Document, now: Epoch): ChatScan {
    const result: ChatScan = { added: [], edits: [] };
    const unnumbered = new Map<string, number>();
    for (const { element, read } of renderedMessages(doc)) {
      const id = element.getAttribute('data-message-id');
      const fingerprint = `${id}\u0000${element.textContent}`;
      if (id && this.read.get(element) === fingerprint) continue;
      const message = read();
      if (!message) continue;
      if (message.senderName && !message.isSelf) this.named.add(message.senderName);
      else if (message.isSelf && !message.senderName) this.ownAreNameless = true;
      if (id) this.byId(id, message, now, result);
      else this.bySignature(message, unnumbered, now, result);
      this.read.set(element, fingerprint);
    }
    return result;
  }

  private byId(id: string, m: RenderedMessage, now: Epoch, out: ChatScan): void {
    for (let n = 1; ; n++) {
      const key = n === 1 ? `id:${id}` : `id:${id}~${n}`;
      const known = this.known.get(key);
      if (!known) return this.add(key, m, now, out);
      if (known.text === m.text) return;
      if (known.senderName === m.senderName && known.originalTimeText === m.timeText) {
        known.text = m.text;
        out.edits.push({ key, text: m.text, at: now });
        return;
      }
      // Same id, but another sender, time and text: Meet reused the id after a reload. Try the next key.
    }
  }

  /** Without an id, a message is its sender, time, text and position among identical ones on screen. */
  private bySignature(m: RenderedMessage, seen: Map<string, number>, now: Epoch, out: ChatScan): void {
    const signature = hash([m.senderName ?? (m.isSelf ? '\u0001self' : ''), m.timeText ?? '', m.text].join('\u0000'));
    const n = (seen.get(signature) ?? 0) + 1;
    seen.set(signature, n);
    const key = `sig:${signature}:${n}`;
    if (!this.known.has(key)) this.add(key, m, now, out);
  }

  private add(key: string, m: RenderedMessage, now: Epoch, out: ChatScan): void {
    const originalTime = m.timeText ? parseMeetTime(m.timeText, now) : null;
    this.known.set(key, { key, text: m.text, senderName: m.senderName, originalTimeText: m.timeText });
    out.added.push({
      key,
      senderName: m.senderName,
      isSelf: m.isSelf,
      senderConfidence: m.senderConfidence,
      text: m.text,
      originalTime,
      originalTimeText: m.timeText,
      capturedAt: now,
      source: 'meet-chat-panel',
      backlog: originalTime !== null && now - originalTime >= 65_000,
    });
  }
}
