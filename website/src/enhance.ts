import { playDemo } from './demo';

/**
 * The mobile menu, the preview tabs and the reveal on scroll. Without JavaScript the page shows everything instead;
 * the `js` class is set in the page head, before the first paint, so nothing flashes.
 */
const toggle = document.querySelector<HTMLButtonElement>('.menu-toggle');
const setMenu = (open: boolean) => {
  toggle?.setAttribute('aria-expanded', String(open));
  document.querySelector('.site-nav')?.classList.toggle('open', open);
};
toggle?.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
document.querySelector('.nav-links')?.addEventListener('click', (e) => { if ((e.target as Element).closest('a')) setMenu(false); });
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && toggle?.getAttribute('aria-expanded') === 'true') { setMenu(false); toggle.focus(); }
});

const tabs = [...document.querySelectorAll<HTMLButtonElement>('[role=tab]')];
const select = (chosen: HTMLButtonElement) => {
  for (const tab of tabs) {
    const on = tab === chosen;
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')!)!.hidden = !on;
  }
};
tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => select(tab));
  tab.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = tabs[(i + step + tabs.length) % tabs.length]!;
    select(next);
    next.focus();
  });
});
if (tabs[0]) select(tabs[0]);

const watcher = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add('seen');
    watcher.unobserve(entry.target);
  }
}, { rootMargin: '0px 0px -12% 0px' });
document.querySelectorAll('[data-reveal]').forEach((el) => watcher.observe(el));

const demo = document.querySelector<HTMLElement>('.demo');
if (demo) playDemo(demo);

const nav = document.querySelector('.site-nav');
const onScroll = () => nav?.classList.toggle('scrolled', scrollY > 8);
addEventListener('scroll', onScroll, { passive: true });
onScroll();
