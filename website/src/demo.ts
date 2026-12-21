/** Plays the product demo in the hero: a cursor starts a capture, looks through the screens and downloads the files. */
interface Step { click?: string; say?: string; run?: () => void; wait: number }

export function playDemo(demo: HTMLElement) {
  const find = <T extends Element = HTMLElement>(selector: string) => demo.querySelector<T>(selector)!;
  const cursor = find<SVGElement>('.demo-cursor');
  const button = find('.demo-bar button');
  const bubbles = [...demo.querySelectorAll('.hero-chat .bubble')];
  const set = (selector: string, text: string) => { find(selector).textContent = text; };

  const capture = (state: 'ready' | 'on' | 'done') => {
    demo.dataset.capture = state;
    set('[data-status]', state === 'on' ? 'Capture active' : 'Meeting active');
    set('[data-end]', state === 'done' ? '09:52' : 'now');
  };
  const count = (people: number, messages: number) => { set('[data-people]', String(people)); set('[data-messages]', String(messages)); };
  const show = (name: string) => {
    demo.querySelectorAll<HTMLElement>('[data-view]').forEach((v) => { v.hidden = v.dataset.view !== name; });
    demo.querySelectorAll<HTMLElement>('[data-tab]').forEach((t) => t.classList.toggle('on', t.dataset.tab === name));
  };
  const toast = (text: string) => {
    if (text) set('[data-toast]', text);
    find('.pm-toast').classList.toggle('show', !!text);
  };
  const reset = () => { capture('ready'); count(0, 0); show('Overview'); toast(''); bubbles.forEach((b) => b.classList.add('waiting')); };
  const tab = (name: string) => ({ click: `[data-tab="${name}"]`, run: () => show(name) });

  const steps: Step[] = [
    { say: 'You are in a call. Press Start capture.', run: reset, wait: 900 },
    { click: '[data-target=start]', say: 'Chat and attendance are recorded as they happen.', run: () => capture('on'), wait: 500 },
    { run: () => count(3, 1), wait: 800 },
    { run: () => { count(5, 4); bubbles[0]?.classList.remove('waiting'); }, wait: 1300 },
    { run: () => count(6, 7), wait: 900 },
    { run: () => { count(6, 10); bubbles[1]?.classList.remove('waiting'); }, wait: 1300 },
    { run: () => count(7, 13), wait: 1700 },
    { ...tab('Live chats'), say: 'Every captured message, with its sender and time.', wait: 2900 },
    { ...tab('Attendance'), say: 'Who came, when they joined and how long they stayed.', wait: 2900 },
    { ...tab('Overview'), say: 'Class over? Stop the capture.', wait: 300 },
    { click: '[data-target=stop]', say: 'Now download your files.', run: () => capture('done'), wait: 700 },
    { click: '[data-target=txt]', run: () => toast('Saved MyMeet_Chat_2026-12-21_09-00.txt'), wait: 1900 },
    { run: () => toast(''), wait: 300 },
    { click: '[data-target=csv]', run: () => toast('Saved MyMeet_Attendance_2026-12-21.csv'), wait: 2800 },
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
      const ring = Object.assign(document.createElement('i'), { className: 'demo-ring' });
      ring.style.cssText = `left:${x}px;top:${y}px`;
      ring.addEventListener('animationend', () => ring.remove());
      demo.append(ring);
      find(step.click).classList.add('pressed');
      [part, wait] = ['run', 170];
    } else {
      demo.querySelector('.pressed')?.classList.remove('pressed');
      step.run?.();
      if (step.say) set('[data-caption]', step.say);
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
  button.addEventListener('click', () => { wanted = !wanted; update(); });
  document.addEventListener('visibilitychange', update);
  new IntersectionObserver(([entry]) => { visible = entry!.isIntersecting; update(); }, { threshold: 0.15 }).observe(demo);
  if (wanted) reset();
  update();
}
