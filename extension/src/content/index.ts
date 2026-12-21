import type { CaptureCommand, HelloReply, Reply, ToPage } from '../shared/messages';
import { CaptureController } from './capture-controller';
import { Indicator } from './indicator';
import { MeetDetector } from './meet-detector';
import { ask, isOrphaned } from './worker-link';

const POLL_MS = 1_000;

async function main(): Promise<void> {
  const detector = new MeetDetector();
  const controller = new CaptureController(document, detector, () => refresh());
  let hello: HelloReply = { detectMeet: true, autoStart: false, consented: false, resume: null };
  let reported = '';
  /** Set while a refreshed page waits for the user to be back in the call. */
  let resume: HelloReply['resume'] = null;
  let autoStarted = false;
  /** What step() last acted on. The detector is shared with the capture scan, which may notice a change first. */
  let handled = { phase: detector.phase, code: detector.code };

  const run = (command: CaptureCommand) => void controller.command(command).then(refresh);
  const indicator = new Indicator(document, {
    start: () => run('start'),
    pause: () => run('pause'),
    resume: () => run('resume'),
    setUp: () => void ask({ type: 'page/open', target: 'setup' }),
    openPanel: () => void ask({ type: 'page/open', target: 'panel' }),
  });

  function refresh(): void {
    const state = controller.report();
    indicator.render({
      phase: state.phase, capture: state.capture, messages: controller.messageCount, present: state.presentCount,
      error: state.error, consented: hello.consented, offer: hello.detectMeet && !resume,
    });
    const signature = JSON.stringify(state);
    if (signature === reported || isOrphaned()) return;
    reported = signature;
    void ask({ type: 'page/state', state });
  }

  async function greet(): Promise<void> {
    const reply = await ask<HelloReply>({ type: 'page/hello', code: detector.code });
    if (reply.ok) hello = reply.value;
  }

  async function step(): Promise<void> {
    detector.update(document, location.pathname, performance.now());
    const before = handled;
    handled = { phase: detector.phase, code: detector.code };
    if (detector.phase === 'lobby') controller.rememberLobbyName();
    if (before.phase === 'in-call' && (handled.phase !== 'in-call' || handled.code !== before.code)) {
      resume = null;
      autoStarted = false;
      indicator.resetOffer();
      await controller.finish(false);
    }
    if (detector.phase === 'in-call' && controller.state === 'idle') {
      if (resume) {
        const saved = resume;
        resume = null;
        await controller.start(saved);
      } else if (hello.autoStart && !autoStarted) {
        autoStarted = true;
        await controller.start();
      }
    }
    refresh();
  }

  chrome.runtime.onMessage.addListener((message: ToPage, _sender, respond: (r: Reply) => void) => {
    if (message.type === 'settings-changed') {
      void greet().then(refresh);
      respond({ ok: true, value: undefined });
      return false;
    }
    if (message.command === 'start') autoStarted = true;
    void controller.command(message.command).then((reply) => {
      refresh();
      respond(reply);
    });
    return true;
  });

  window.addEventListener('pagehide', () => {
    controller.leavePage();
    void ask({ type: 'page/bye' });
  });

  detector.update(document, location.pathname, performance.now());
  await greet();
  resume = hello.resume;

  let busy = false;
  const timer = setInterval(() => {
    if (isOrphaned() && controller.state === 'idle') return clearInterval(timer);
    if (busy) return;
    busy = true;
    void step().finally(() => { busy = false; });
  }, POLL_MS);
  await step();
}

// A reinstalled extension could inject a second copy into the same page.
const marker = window as Window & { __myMeetLoaded?: boolean };
if (window.top === window && !marker.__myMeetLoaded) {
  marker.__myMeetLoaded = true;
  void main();
}
