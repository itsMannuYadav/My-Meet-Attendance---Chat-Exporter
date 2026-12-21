/**
 * The product demo in the hero. A cursor plays it until the visitor taps a control; from then on the panel is theirs,
 * and "Play demo" hands it back. Everything here is sample data: nothing is captured or saved.
 */
interface Step { click?: string; say?: string; run?: () => void; wait: number }
type Capture = 'ready' | 'on' | 'paused' | 'done';

/** How the record grows during a capture: people seen, messages captured, and the time until the next change. */
const GROWTH = [[3, 1, 800], [5, 4, 1300], [6, 7, 900], [6, 10, 1300], [7, 13, 1700]] as const;
/** The message count at which each of the four sample messages has arrived. */
const ARRIVES = [1, 1, 4, 10];
const ABOUT: Record<string, string> = {
  Overview: 'The whole meeting at a glance.',
  'Live chats': 'Every captured message, with its sender and time.',
  Attendance: 'Who came, when they joined and how long they stayed.',
  History: 'Past meetings stay here, on your own computer.',
  Settings: 'You decide how capture behaves.',
};
const FILES = { txt: 'MyMeet_Chat_2026-12-21_09-00.txt', csv: 'MyMeet_Attendance_2026-12-21.csv' };

export function playDemo(demo: HTMLElement) {
  const find = <T extends Element = HTMLElement>(selector: string) => demo.querySelector<T>(selector)!;
  const all = (selector: string) => [...demo.querySelectorAll<HTMLElement>(selector)];
  const cursor = find<SVGElement>('.demo-cursor');
  const panel = find('.panel-mock');
  const playButton = find('.demo-bar button');
  const set = (selector: string, text: string) => { find(selector).textContent = text; };
  const say = (text: string) => set('[data-caption]', text);

  let grown: number = GROWTH.length;
  const count = (steps: number) => {
    grown = steps;
    const [people, messages] = GROWTH[steps - 1] ?? [0, 0];
    set('[data-people]', String(people));
    set('[data-messages]', String(messages));
    all('[data-view="Live chats"] .bubble').forEach((b, i) => b.classList.toggle('waiting', messages < ARRIVES[i]!));
    all('.hero-chat .bubble').forEach((b, i) => b.classList.toggle('waiting', messages < ARRIVES[i + 2]!));
    all('.pm-people > div').forEach((row, i) => row.classList.toggle('waiting', people <= i));
    all('[data-minutes]').forEach((m) => { m.textContent = `${Math.round((Number(m.dataset.minutes) * steps) / GROWTH.length)} min`; });
    demo.classList.toggle('empty', steps === 0);
  };
  const capture = (state: Capture) => {
    demo.dataset.capture = state;
    set('[data-status]', { ready: 'Meeting active', on: 'Capture active', paused: 'Capture paused', done: 'Meeting active' }[state]);
    set('[data-end]', state === 'done' ? '09:52' : 'now');
    set('[data-target=hold] span', state === 'paused' ? 'Resume' : 'Pause');
    if (state === 'ready') { demo.classList.remove('running'); count(0); }
    if (state === 'on') demo.classList.add('running');
  };
  const show = (name: string) => {
    all('[data-view]').forEach((v) => { v.hidden = v.dataset.view !== name; });
    all('[data-tab]').forEach((t) => {
      t.classList.toggle('on', t.dataset.tab === name);
      t.setAttribute('aria-pressed', String(t.dataset.tab === name));
    });
  };
  let toastTimer = 0;
  const toast = (text: string) => {
    clearTimeout(toastTimer);
    if (text) set('[data-toast]', text);
    find('.pm-toast').classList.toggle('show', !!text);
  };
  const ring = (x: number, y: number) => {
    const mark = Object.assign(document.createElement('i'), { className: 'demo-ring' });
    mark.style.cssText = `left:${x}px;top:${y}px`;
    demo.append(mark);
    setTimeout(() => mark.remove(), 600);
  };

  // The cursor's own run
  const reset = () => { capture('ready'); show('Overview'); toast(''); };
  const tab = (name: string) => ({ click: `[data-tab="${name}"]`, say: ABOUT[name]!, run: () => show(name) });
  const steps: Step[] = [
    { say: 'You are in a call. Press Start capture.', run: reset, wait: 900 },
    { click: '[data-target=start]', say: 'Chat and attendance are recorded as they happen.', run: () => capture('on'), wait: 500 },
    ...GROWTH.map(([, , wait], i) => ({ run: () => count(i + 1), wait })),
    { ...tab('Live chats'), wait: 2900 },
    { ...tab('Attendance'), wait: 2900 },
    { ...tab('Overview'), say: 'Class over? Stop the capture.', wait: 300 },
    { click: '[data-target=stop]', say: 'Now download your files.', run: () => capture('done'), wait: 700 },
    { click: '[data-target=txt]', run: () => toast(`Saved ${FILES.txt}`), wait: 1900 },
    { run: () => toast(''), wait: 300 },
    { click: '[data-target=csv]', run: () => toast(`Saved ${FILES.csv}`), wait: 2800 },
  ];

  /** The cursor's tip goes a little below the middle of the target, so its label stays readable. */
  const spot = (selector: string) => {
    const [area, target] = [demo.getBoundingClientRect(), find(selector).getBoundingClientRect()];
    return { x: target.left - area.left + target.width * 0.6, y: target.top - area.top + target.height * 0.72 };
  };
  const move = ({ x, y }: { x: number; y: number }) => { cursor.style.transform = `translate(${x - 6}px, ${y - 3}px)`; };

  let at = 0;
  let part: 'move' | 'press' | 'run' = 'move';
  let timer = 0;
  const next = () => {
    const step = steps[at]!;
    let wait = 0;
    if (step.click && part === 'move') {
      move(spot(step.click));
      [part, wait] = ['press', 950];
    } else if (step.click && part === 'press') {
      const { x, y } = spot(step.click);
      ring(x, y);
      find(step.click).classList.add('pressed');
      [part, wait] = ['run', 170];
    } else {
      demo.querySelector('.pressed')?.classList.remove('pressed');
      step.run?.();
      if (step.say) say(step.say);
      [part, wait] = ['move', step.wait];
      at = (at + 1) % steps.length;
    }
    timer = window.setTimeout(next, wait);
  };

  let wanted = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let visible = false;
  const update = () => {
    const playing = wanted && visible && !document.hidden;
    demo.classList.toggle('wanted', wanted);
    set('.demo-bar button span', wanted ? 'Pause demo' : 'Play demo');
    if (playing === demo.classList.contains('playing')) return;
    demo.classList.toggle('playing', playing);
    clearTimeout(timer);
    if (!playing) return;
    if (!demo.classList.contains('live')) {
      demo.classList.add('live');
      move({ x: demo.clientWidth * 0.8, y: demo.clientHeight * 0.55 });
    }
    next();
  };

  // The visitor's turn
  let growTimer = 0;
  const grow = () => {
    clearTimeout(growTimer);
    if (demo.dataset.capture !== 'on' || grown >= GROWTH.length) return;
    growTimer = window.setTimeout(() => { count(grown + 1); grow(); }, GROWTH[grown - 1]?.[2] ?? 500);
  };
  const takeOver = () => {
    if (demo.classList.contains('yours')) return;
    wanted = false;
    update();
    demo.classList.add('yours');
    demo.classList.remove('live');
    demo.querySelector('.pressed')?.classList.remove('pressed');
    find('[data-caption]').setAttribute('role', 'status');
    grow();
  };
  const tell = (text: string) => { toast(text); toastTimer = window.setTimeout(() => toast(''), 3200); };
  const press: Record<string, () => void> = {
    start() {
      capture('ready');
      void demo.offsetWidth; // lets the timeline start again from empty
      capture('on');
      say('Capture is on. Watch people and messages come in.');
    },
    hold() {
      const pausing = demo.dataset.capture === 'on';
      capture(pausing ? 'paused' : 'on');
      say(pausing ? 'Paused. Nothing is saved until you resume.' : 'Capture is on again.');
    },
    stop() { capture('done'); say('Stopped. Now download your files.'); },
    txt() { tell(`Saves ${FILES.txt}`); say('The whole chat as a text file.'); },
    csv() { tell(`Saves ${FILES.csv}`); say('Attendance, ready for Excel or Google Sheets.'); },
    open() { show('Overview'); say(ABOUT.Overview!); },
    both() { tell('Saves chat and attendance'); say('Past meetings can be exported at any time.'); },
  };
  panel.addEventListener('click', (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!button) return;
    takeOver();
    toast('');
    const area = demo.getBoundingClientRect();
    if (e.detail) ring(e.clientX - area.left, e.clientY - area.top); // 0 means the keyboard
    const { tab: name, target } = button.dataset;
    if (name) { show(name); say(ABOUT[name]!); }
    else if ((target === 'txt' || target === 'csv') && grown === 0) say('Nothing captured yet. Press Start capture first.');
    else if (target) press[target]!();
    else button.setAttribute('aria-checked', String(button.getAttribute('aria-checked') !== 'true'));
    grow();
    // Start and Stop replace each other, so keyboard focus moves to the control that took its place.
    if (target === 'start') find('[data-target=hold]').focus({ preventScroll: true });
    if (target === 'stop') find('[data-target=start]').focus({ preventScroll: true });
  });
  panel.querySelectorAll('button').forEach((b) => { b.disabled = false; });

  playButton.addEventListener('click', () => {
    wanted = !wanted;
    if (demo.classList.contains('yours')) {
      demo.classList.remove('yours');
      find('[data-caption]').removeAttribute('role');
      clearTimeout(growTimer);
      [at, part] = [0, 'move'];
    }
    update();
  });
  document.addEventListener('visibilitychange', update);
  new IntersectionObserver(([entry]) => { visible = entry!.isIntersecting; update(); }, { threshold: 0.15 }).observe(demo);
  if (wanted) reset();
  update();
}
