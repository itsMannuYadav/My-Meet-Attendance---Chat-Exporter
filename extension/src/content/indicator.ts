import type { CaptureState, MeetPhase } from '../shared/types';

export interface IndicatorView {
  phase: MeetPhase;
  capture: CaptureState;
  messages: number;
  present: number;
  error: string | null;
  consented: boolean;
  /** Whether to offer capture when a meeting is joined. */
  offer: boolean;
}

export interface IndicatorActions {
  start(): void;
  setUp(): void;
  pause(): void;
  resume(): void;
  openPanel(): void;
}

const CSS = `
:host { all: initial; }
.box { position: fixed; left: 16px; top: 16px; z-index: 2147483000; font: 500 13px/1.45 system-ui, "Segoe UI", sans-serif;
  color: #202124; background: #fff; border-radius: 12px; box-shadow: 0 1px 2px rgb(32 33 36 / .2), 0 6px 20px rgb(32 33 36 / .22); }
.pill { display: flex; align-items: center; gap: 8px; padding: 4px 4px 4px 12px; border-radius: 20px; }
.card { width: 296px; padding: 16px; }
.card p { margin: 4px 0 14px; font-weight: 400; color: #5f6368; }
.card strong { font-size: 14px; font-weight: 650; }
.dot { width: 9px; height: 9px; border-radius: 50%; background: #188038; flex: none; }
.dot.paused { background: #f9ab00; } .dot.error { background: #d93025; }
.row { display: flex; gap: 8px; }
button { all: unset; box-sizing: border-box; cursor: pointer; padding: 6px 12px; border-radius: 16px; color: #1a73e8; font-weight: 600; text-align: center; }
button:hover { background: #e8f0fe; } button:focus-visible { outline: 2px solid #1a73e8; outline-offset: 2px; }
button.primary { background: #1a73e8; color: #fff; } button.primary:hover { background: #1765cc; }
.error-text { max-width: 260px; color: #b3261e; }
`;

/**
 * The visible sign on the Meet page itself. While anything is being recorded it cannot be dismissed, so capture
 * is never hidden from the person running it.
 */
export class Indicator {
  private readonly host: HTMLElement;
  private readonly root: ShadowRoot;
  private declined = false;
  private drawn = '';

  constructor(doc: Document, private readonly actions: IndicatorActions) {
    this.host = doc.createElement('my-meet-indicator');
    this.root = this.host.attachShadow({ mode: 'open' });
    const style = doc.createElement('style');
    style.textContent = CSS;
    this.root.append(style);
    doc.documentElement.append(this.host);
  }

  resetOffer(): void {
    this.declined = false;
  }

  render(v: IndicatorView): void {
    const signature = JSON.stringify([v, this.declined]);
    if (signature === this.drawn) return;
    this.drawn = signature;
    this.root.querySelector('.box')?.remove();
    const box = v.capture !== 'idle' ? this.pill(v) : v.phase === 'in-call' && v.offer && !this.declined ? this.card(v) : null;
    if (box) this.root.append(box);
  }

  private pill(v: IndicatorView): HTMLElement {
    const box = this.el('div', 'box pill');
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', 'My Meet capture status');
    const dot = this.el('span', `dot ${v.capture}`);
    if (v.capture === 'error') {
      box.append(dot, this.el('span', 'error-text', v.error ?? 'Capture error'), this.button('Details', () => this.actions.openPanel()));
      return box;
    }
    const paused = v.capture === 'paused';
    const counts = `${v.messages} message${v.messages === 1 ? '' : 's'}, ${v.present} present`;
    box.append(
      dot,
      this.el('span', '', paused ? 'Capture paused' : `Capturing: ${counts}`),
      this.button(paused ? 'Resume' : 'Pause', () => (paused ? this.actions.resume() : this.actions.pause())),
      this.button('Open', () => this.actions.openPanel()),
    );
    return box;
  }

  private card(v: IndicatorView): HTMLElement {
    const box = this.el('div', 'box card');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Start capturing this meeting');
    const row = this.el('div', 'row');
    row.append(
      v.consented
        ? this.button('Start capture', () => this.actions.start(), 'primary')
        : this.button('Set up', () => this.actions.setUp(), 'primary'),
      this.button('Not now', () => { this.declined = true; this.render({ ...v }); }),
    );
    box.append(
      this.el('strong', '', 'Keep a record of this meeting?'),
      this.el('p', '', 'Saves chat messages and who attended, on this computer only. Let participants know you are keeping a record.'),
      row,
    );
    return box;
  }

  private el(tag: string, className: string, text?: string): HTMLElement {
    const node = this.host.ownerDocument.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  private button(label: string, onClick: () => void, className = ''): HTMLElement {
    const b = this.el('button', className, label);
    b.addEventListener('click', onClick);
    return b;
  }
}
