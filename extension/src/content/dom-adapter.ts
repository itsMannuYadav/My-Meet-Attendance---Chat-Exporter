/**
 * Everything the extension knows about Google Meet's page. When Meet changes its markup, fix it here.
 *
 * Meet documents none of this. Data attributes and icon names are preferred over class names, and over visible
 * words, because they survive redesigns and work in every interface language.
 */
import type { ObservedPerson } from '../shared/attendance-tracker';
import type { SenderConfidence } from '../shared/types';
import { cleanName, isSelfLabel, nameKey, splitSelfMarker } from '../shared/utilities/names';
import { looksLikeTime } from '../shared/utilities/time';

/** Date the selectors were last checked against published descriptions of the live page. */
export const SELECTORS_CHECKED = '2026-12-21';

const S = {
  chatList: '[jsname="xySENc"]',
  message: '[data-message-id]:not(button):not([role="button"])',
  messageText: '[jsname="dTKtvb"]',
  messageTime: '[jsname="biJjHb"]',
  composer: 'textarea[jsname="YPqjbf"], textarea[aria-label^="Send a message" i], [aria-label^="Send a message" i][contenteditable]',
  participant: '[data-participant-id]',
  personRow: '[role="listitem"]',
  personRowName: '.zWGUib',
  selfName: '[data-self-name]',
  leaveLabel: 'button[aria-label*="Leave call" i]',
  live: '[aria-live], [role="alert"], [role="status"]',
  captions: '[aria-label*="caption" i], [jsname="dsyhDe"]',
  control: 'button, [role="button"], [aria-hidden="true"], script, style',
} as const;

const PEOPLE_ICONS = new Set(['people', 'people_alt', 'group', 'groups', 'supervisor_account']);
const PRESENTATION = /^(your )?presentation$/i;
const PRESENTING_NAME = /\((presenting|presentation)\b[^)]*\)$/i;

export interface RenderedMessage {
  element: Element;
  id: string | null;
  senderName: string | null;
  isSelf: boolean;
  senderConfidence: SenderConfidence;
  timeText: string | null;
  text: string;
}

/* ---------- Address and call state ---------- */

export function meetingCode(pathname: string): string | null {
  return /^\/(?:meet\/)?([a-z]{3}-[a-z]{4}-[a-z]{3})(?:$|[/?])/.exec(pathname)?.[1] ?? null;
}

/** The calendar title, when Meet shows one. Null when the tab only shows the meeting code. */
export function meetingTitle(doc: Document): string | null {
  const attribute = doc.querySelector('[data-meeting-title]')?.getAttribute('data-meeting-title');
  const raw = attribute || doc.title.replace(/^(google )?meet\s*[-–—:]\s*/i, '').replace(/\s*[-–—]\s*google meet$/i, '');
  const title = cleanName(raw);
  return !title || /^(google )?meet$/i.test(title) || meetingCode(`/${title}`) ? null : title;
}

/** The hang-up button exists only inside a call. Its icon name is the same in every language. */
export function isInCall(doc: Document): boolean {
  for (const icon of doc.querySelectorAll('button i, button span')) {
    if (icon.childElementCount === 0 && icon.textContent?.trim() === 'call_end') return true;
  }
  return doc.querySelector(S.leaveLabel) !== null;
}

/* ---------- Text extraction ---------- */

function isIcon(el: Element): boolean {
  if (el.matches('i, [class*="material-icons"], [class*="material-symbols"], [class*="google-symbols"]')) return true;
  return /^[a-z0-9]+(_[a-z0-9]+)+$/.test(el.textContent?.trim() ?? '');
}

const BLOCK = new Set(['DIV', 'P', 'LI', 'UL', 'OL', 'PRE', 'BLOCKQUOTE']);

/** Text as a person reads it: line breaks kept, emoji images turned back into emoji, controls left out. */
export function readText(root: Element): string {
  let out = '';
  const newline = () => { if (out && !out.endsWith('\n')) out += '\n'; };
  const walk = (node: Node): void => {
    if (node.nodeType === 3) {
      out += node.nodeValue ?? '';
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as Element;
    if (el.tagName === 'BR') { out += '\n'; return; }
    if (el.tagName === 'IMG') { out += el.getAttribute('data-emoji') ?? el.getAttribute('alt') ?? ''; return; }
    if (el !== root && (el.matches(S.control) || el.matches('i'))) return;
    const block = el !== root && BLOCK.has(el.tagName);
    if (block) newline();
    el.childNodes.forEach(walk);
    if (block) newline();
  };
  walk(root);
  return out.replace(/\u00a0/g, ' ').replace(/[ \t]+$/gm, '').replace(/^\n+|\n+$/g, '').trim();
}

/** Short visible labels inside `root`, in reading order. */
function labels(root: Element, skip?: string): string[] {
  const found: string[] = [];
  for (const el of root.querySelectorAll('*')) {
    if (el.childElementCount > 0 || el.closest(S.control) || (skip && el.closest(skip)) || isIcon(el)) continue;
    const text = cleanName(el.textContent ?? '');
    if (text && text.length <= 100) found.push(text);
  }
  return found;
}

/* ---------- Chat ---------- */

export function isChatOpen(doc: Document): boolean {
  return doc.querySelector(`${S.chatList}, ${S.composer}, ${S.message}`) !== null;
}

/** True when the chat is plainly showing something this adapter cannot read. */
export function isChatUnreadable(doc: Document): boolean {
  if (!isChatOpen(doc) || doc.querySelector(`${S.message}, ${S.messageText}`)) return false;
  const list = doc.querySelector(S.chatList);
  if (list) return labels(list).some(looksLikeTime);
  // A composer without any list this adapter knows: look for message times next to it.
  let panel: Element | null = doc.querySelector(S.composer);
  for (let i = 0; panel && i < 6; i++) panel = panel.parentElement;
  return panel !== null && panel !== doc.body && labels(panel).some(looksLikeTime);
}

interface Header {
  senderName: string | null;
  isSelf: boolean;
  confidence: SenderConfidence;
  timeText: string | null;
}

const NO_HEADER: Header = { senderName: null, isSelf: false, confidence: 'unknown', timeText: null };

/**
 * One header (name and time) covers a run of messages. Climb to the nearest ancestor holding one. An ancestor
 * holding several times spans several senders, so stop there: "unknown" is better than the wrong person.
 */
function headerOf(message: Element): Header {
  const list = message.closest(S.chatList);
  let el = message.parentElement;
  for (let depth = 0; el && el !== list && el !== el.ownerDocument.body && depth < 6; depth++, el = el.parentElement) {
    const tagged = el.getAttribute('data-sender-name');
    const texts = labels(el, `${S.message}, ${S.messageText}`);
    if (!tagged && texts.length === 0) continue;
    const times = texts.filter(looksLikeTime);
    if (times.length > 1) return NO_HEADER;
    const timeText = times[0] ?? null;
    const shown = tagged ? cleanName(tagged) : texts.find((t) => !looksLikeTime(t)) ?? null;
    if (shown) {
      const { name, isSelf } = splitSelfMarker(shown);
      if (isSelfLabel(name)) return { senderName: null, isSelf: true, confidence: 'self', timeText };
      return { senderName: name, isSelf, confidence: 'shown', timeText };
    }
    // Meet's own time element with no name beside it is how it draws the user's own messages.
    const own = el.querySelector(S.messageTime) !== null;
    return { senderName: null, isSelf: own, confidence: own ? 'self' : 'unknown', timeText };
  }
  return NO_HEADER;
}

/** Messages currently rendered, oldest first. */
export function* renderedMessages(doc: Document): Generator<{ element: Element; read: () => RenderedMessage | null }> {
  const nodes = doc.querySelectorAll(`${S.message}, ${S.chatList} ${S.messageText}`);
  for (const element of nodes) {
    // The text element and its message wrapper both match; keep the outermost.
    if (element.parentElement?.closest(S.message)) continue;
    yield {
      element,
      read: () => {
        const body = element.matches(S.messageText) ? element : element.querySelector(S.messageText) ?? element;
        const text = readText(body);
        if (!text) return null;
        const h = headerOf(element);
        return {
          element, text, id: element.getAttribute('data-message-id'), senderName: h.senderName, isSelf: h.isSelf,
          senderConfidence: h.confidence, timeText: h.timeText,
        };
      },
    };
  }
}

/* ---------- People ---------- */

function personName(el: Element): string | null {
  const isRow = el.matches(S.personRow);
  const candidates = [
    isRow ? el.getAttribute('aria-label') : null,
    el.querySelector(S.personRowName)?.textContent,
    ...labels(el),
  ];
  for (const raw of candidates) {
    const name = cleanName(raw ?? '');
    // Notices drawn over tiles read like sentences; names do not end in a full stop.
    if (name && name.length <= 80 && !/[.!?]$/.test(name) && !looksLikeTime(name)) return name;
  }
  return null;
}

/** Everyone rendered in the People panel or as a video tile, one entry per Meet participant id. */
export function renderedPeople(doc: Document): ObservedPerson[] {
  const people = new Map<string, ObservedPerson & { fromRow: boolean }>();
  const own = selfNameFromTiles(doc);
  for (const el of doc.querySelectorAll(S.participant)) {
    if (el.parentElement?.closest(S.participant)) continue;
    const id = el.getAttribute('data-participant-id');
    if (!id) continue;
    const texts = labels(el);
    if (texts.some((t) => PRESENTATION.test(t))) continue;
    const raw = personName(el);
    if (!raw || PRESENTING_NAME.test(raw)) continue;
    const marker = splitSelfMarker(raw);
    const saysYou = marker.isSelf || isSelfLabel(raw) || texts.some((t) => /^\(.+\)$/.test(t) && isSelfLabel(t.slice(1, -1)));
    const isSelf = saysYou || (own !== null && el.querySelector(S.selfName)?.getAttribute('data-self-name') === own);
    const name = isSelfLabel(marker.name) ? own : marker.name;
    if (!name) continue;
    const fromRow = el.matches(S.personRow);
    const isHost = texts.some((t) => /^meeting host$/i.test(t));
    const known = people.get(id);
    if (!known) people.set(id, { id, name, isSelf, isHost, fromRow });
    else {
      // The People panel names people more reliably than a tile covered in overlays.
      if (fromRow && !known.fromRow) Object.assign(known, { name, fromRow });
      known.isSelf ||= isSelf;
      known.isHost ||= isHost;
    }
  }
  return [...people.values()].map(({ fromRow: _, ...person }) => person);
}

/**
 * `data-self-name` holds the user's name on their own tile. Other Meet versions put the word "You" or everyone's
 * name in it, so it is trusted only when the page carries exactly one distinct real name.
 */
function selfNameFromTiles(doc: Document): string | null {
  const values = new Set([...doc.querySelectorAll(S.selfName)].map((el) => cleanName(el.getAttribute('data-self-name') ?? '')));
  const [only] = values;
  return values.size === 1 && only && !isSelfLabel(only) ? only : null;
}

/** The signed-in name, mostly on Meet's waiting screen. The address next to it is discarded, never stored. */
export function accountName(doc: Document): string | null {
  // "Google Account: Asha Verma (asha@…)"; the words around the name depend on the interface language.
  for (const el of doc.querySelectorAll('[aria-label*="Google"][aria-label*="@"]')) {
    const name = cleanName(/Google[^:：@]*[:：]\s*([^(（\n@]+?)\s*[(（]\s*\S+@/.exec(el.getAttribute('aria-label')!)?.[1] ?? '');
    if (name) return name;
  }
  return null;
}

export function selfName(doc: Document, people: ObservedPerson[]): string | null {
  return people.find((p) => p.isSelf)?.name ?? selfNameFromTiles(doc);
}

/**
 * The one person left once everyone else is known by their messages. Certain only if everybody is on screen, all
 * names differ, and Meet leaves the name off the user's own messages; otherwise null.
 */
export function selfByElimination(people: ObservedPerson[], reported: number | null, chat: { named: ReadonlySet<string>; ownAreNameless: boolean }): string | null {
  if (!chat.ownAreNameless || people.length !== reported || new Set(people.map((p) => nameKey(p.name))).size !== people.length) return null;
  const others = new Set([...chat.named].map(nameKey));
  const rest = people.filter((p) => !others.has(nameKey(p.name)));
  return rest.length === 1 ? rest[0]!.name : null;
}

function badgeNear(button: Element): number | null {
  const label = /(?:^|\D)(\d{1,4})(?:\D|$)/.exec(button.getAttribute('aria-label') ?? '');
  if (label) return Number(label[1]);
  for (let el: Element | null = button, i = 0; el && i < 3; el = el.parentElement, i++) {
    // Beyond a wrapper holding other buttons, a number would belong to something else.
    if (i > 0 && el.querySelectorAll('button').length > 1) return null;
    for (const leaf of el.querySelectorAll('*')) {
      const text = leaf.childElementCount === 0 ? leaf.textContent?.trim() ?? '' : '';
      if (/^\d{1,4}$/.test(text)) return Number(text);
    }
  }
  return null;
}

/** How many people Meet itself says are in the call, from the People button. */
export function reportedCount(doc: Document): number | null {
  for (const button of doc.querySelectorAll('button')) {
    const icon = [...button.querySelectorAll('i, span')].some((e) => e.childElementCount === 0 && PEOPLE_ICONS.has(e.textContent?.trim() ?? ''));
    const label = /^(people|participants|show everyone)\b/i.test(button.getAttribute('aria-label') ?? '');
    if (!icon && !label) continue;
    const count = badgeNear(button);
    if (count !== null && count > 0) return count;
  }
  return null;
}

/* ---------- Join and leave notices ---------- */

const NOTICE = /^(\S.{0,79}?) (?:has )?(joined|left)(?: the (?:meeting|call))?\.?$/i;

export interface Notice {
  kind: 'joined' | 'left';
  name: string;
}

/** Reads "Asha joined" from Meet's live regions. English interface only; other languages rely on the list. */
export function noticesIn(node: Node): Notice[] {
  const root = node.nodeType === 1 ? (node as Element) : node.parentElement;
  if (!root || (root.textContent?.length ?? 0) > 400) return [];
  const live = root.closest(S.live) ? [root] : [...root.querySelectorAll(S.live)];
  const notices = new Map<string, Notice>();
  for (const region of live) {
    // Chat and captions are also live regions, and people type and say "… left" in them.
    if (region.closest(`${S.chatList}, ${S.message}, ${S.captions}`)) continue;
    for (const el of [region, ...region.querySelectorAll('*')]) {
      if (el.childElementCount > 0 || el.closest(`${S.message}, ${S.captions}`)) continue;
      const m = NOTICE.exec(cleanName(el.textContent ?? ''));
      if (!m) continue;
      const name = m[1]!;
      // "Asha and 2 others joined" does not identify everyone it mentions.
      if (/\b(and|others?|people|someone)\b/i.test(name) || /^you('ve)?$/i.test(name) || name.split(' ').length > 6) continue;
      const kind = m[2]!.toLowerCase() as Notice['kind'];
      notices.set(`${kind}:${name}`, { kind, name });
    }
  }
  return [...notices.values()];
}
