/** Opens the built site in a browser and checks links, layout and behaviour. `--shots <folder>` also saves screenshots. */
import { createReadStream, existsSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { browserPath } from '../../extension/scripts/browser.mjs';

const dist = resolve(import.meta.dirname, '../dist');
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.zip': 'application/zip' };
const server = createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  const file = join(dist, path === '/' ? 'index.html' : path);
  if (!file.startsWith(dist) || !existsSync(file)) return response.writeHead(404).end();
  response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'text/plain' });
  createReadStream(file).pipe(response);
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
const pages = readdirSync(dist).filter((f) => f.endsWith('.html'));
const problems = [];
const expect = (ok, text) => { if (!ok) problems.push(text); };
const browser = await chromium.launch({ executablePath: browserPath() });

async function open(options, file) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${file}: console ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`${file}: ${e}`));
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`${file}: ${r.status()} ${r.url()}`); });
  page.on('request', (r) => { if (!r.url().startsWith(origin) && !r.url().startsWith('data:')) problems.push(`${file}: request to another site ${r.url()}`); });
  await page.goto(`${origin}/${file}`);
  return page;
}

/** Shows every scroll reveal and lazy image. */
async function scrollThrough(page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.7) { scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 60)); }
  });
}

async function links() {
  const ids = {};
  const found = [];
  for (const file of pages) {
    const page = await open({}, file);
    ids[file] = await page.$$eval('[id]', (all) => all.map((e) => e.id));
    found.push(...(await page.$$eval('a[href]', (all) => all.map((a) => a.href))).map((href) => [file, href]));
    expect((await page.locator('h1').count()) === 1, `${file}: needs exactly one h1`);
    expect(new Set(ids[file]).size === ids[file].length, `${file}: duplicate ids`);
    expect((await page.locator('img:not([alt])').count()) === 0, `${file}: image without alt`);
    await page.context().close();
  }
  for (const [file, href] of found) {
    const url = new URL(href);
    if (url.origin !== origin) { console.log(`external link in ${file}: ${href}`); continue; }
    const target = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    if (!existsSync(join(dist, target))) problems.push(`${file}: broken link ${href}`);
    else if (url.hash && !ids[target]?.includes(url.hash.slice(1))) problems.push(`${file}: no target for ${href}`);
  }
  return found.length;
}

async function layout(width, height) {
  for (const file of pages) {
    const page = await open({ viewport: { width, height } }, file);
    await scrollThrough(page);
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const outside = await page.evaluate(() => [...document.querySelectorAll('main :is(h1,h2,h3,p,li,dt,dd,a,img,button)')]
      .filter((e) => !e.closest('.hero-lanes, .sheet, .table, .preview-tabs, .file') && e.getClientRects().length && e.getBoundingClientRect().right > innerWidth + 1).slice(0, 3).map((e) => e.outerHTML.slice(0, 90)));
    expect(extra <= 0 && !outside.length, `${file} at ${width}px: wider than the screen by ${extra} ${outside}`);
    if (shots && (file === 'index.html' || file === 'docs.html')) {
      await page.waitForTimeout(3000);
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await page.screenshot({ path: join(shots, `${file}-${width}.png`), fullPage: true });
    }
    await page.context().close();
  }
}

/** Uses the demo panel the way a visitor would: every tab and button must answer, and the cursor must let go. */
async function visitorTurn(options) {
  const page = await open(options, 'index.html');
  const panel = page.locator('.panel-mock');
  const tap = (name) => panel.getByRole('button', { name, exact: true })[options.hasTouch ? 'tap' : 'click']();
  const see = (text, what) => page.locator('.demo').getByText(text).filter({ visible: true }).first().waitFor({ timeout: 8000 }).catch(() => problems.push(`demo panel: ${what}`));
  await page.waitForTimeout(1000);
  await tap('Settings');
  await panel.getByRole('switch').first().click();
  expect((await panel.getByRole('switch').first().getAttribute('aria-checked')) === 'false', 'demo panel: switch does not change');
  await page.waitForTimeout(3000);
  expect(await panel.getByRole('switch').first().isVisible(), 'demo panel: the cursor takes the panel back');
  await tap('Live chats');
  await see('No messages yet', 'chat should start empty');
  await tap('Overview');
  await tap('Chat TXT');
  await see('Nothing captured yet.', 'exports before a capture should explain themselves');
  await tap('Start capture');
  await see('Capture active', 'Start does not start');
  await tap('Pause');
  await see('Capture paused', 'Pause does not pause');
  const held = await panel.locator('[data-messages]').textContent();
  await page.waitForTimeout(1500);
  expect((await panel.locator('[data-messages]').textContent()) === held, 'demo panel: counts grow while paused');
  await tap('Resume');
  await tap('Live chats');
  await see('Correct, always from the normal.', 'messages do not arrive');
  await tap('Attendance');
  await see('Estimated', 'attendance is empty');
  await tap('History');
  await tap('Open');
  await tap('Stop capture');
  await tap('Chat TXT');
  await see(/MyMeet_Chat_/, 'no message for Chat TXT');
  await tap('Attendance CSV');
  await see(/MyMeet_Attendance_/, 'no message for Attendance CSV');
  await page.getByRole('button', { name: 'Play demo' }).click();
  await see('You are in a call. Press Start capture.', 'Play demo does not start again');
  await page.context().close();
}

async function behaviour() {
  let page = await open({ viewport: { width: 390, height: 800 } }, 'index.html');
  const link = page.locator('.nav-links a', { hasText: 'Features' });
  expect(!(await link.isVisible()), 'mobile menu should start closed');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.waitForTimeout(300);
  expect(await link.isVisible(), 'mobile menu does not open');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  expect(!(await link.isVisible()), 'Escape does not close the menu');
  await page.context().close();

  page = await open({ viewport: { width: 1280, height: 800 } }, 'index.html');
  const seen = [];
  for (const name of ['Dashboard', 'Chat timeline', 'Attendance table', 'Export']) {
    await page.getByRole('tab', { name }).click();
    const image = page.locator('.preview figure:not([hidden]) img');
    expect((await image.count()) === 1, `tab ${name}: one picture expected`);
    await image.evaluate((i) => i.decode());
    seen.push(await image.evaluate((i) => i.currentSrc));
  }
  expect(new Set(seen).size === 4, 'preview tabs show the same picture');
  await page.keyboard.press('ArrowRight');
  expect((await page.getByRole('tab', { name: 'Dashboard' }).getAttribute('aria-selected')) === 'true', 'arrow keys do not move between tabs');
  await page.locator('summary').first().click();
  expect(await page.locator('.faq details p').first().isVisible(), 'FAQ does not open');
  await page.context().close();

  page = await open({ viewport: { width: 1280, height: 900 } }, 'index.html');
  const demo = page.locator('.demo');
  const seenState = (selector, text) => page.locator(selector, { hasText: text }).waitFor({ timeout: 30_000 }).catch(() => problems.push(`demo never shows "${text}"`));
  await seenState('.demo .pm-status', 'Meeting active');
  await seenState('.demo .pm-status', 'Capture active');
  await seenState('.demo .pm-tabs .on', 'Live chats');
  await seenState('.demo .pm-tabs .on', 'Attendance');
  await page.getByRole('button', { name: 'Pause demo' }).click();
  await page.waitForTimeout(1000);
  const still = await demo.innerHTML();
  await page.waitForTimeout(4500);
  expect((await demo.innerHTML()) === still, 'demo keeps moving while paused');
  await page.getByRole('button', { name: 'Play demo' }).click();
  await seenState('.demo .pm-toast.show', 'MyMeet_Chat_');
  await seenState('.demo .pm-toast.show', 'MyMeet_Attendance_');
  await seenState('.demo .pm-status', 'Capture active');
  await page.context().close();
  await Promise.all([visitorTurn({ viewport: { width: 1280, height: 900 } }), visitorTurn({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })]);

  page = await open({ reducedMotion: 'reduce' }, 'index.html');
  expect(await page.getByRole('button', { name: 'Play demo' }).isVisible(), 'demo should wait for Play with reduced motion');
  expect((await page.evaluate(() => document.getAnimations().length)) === 0, 'animations run despite reduced motion');
  expect((await page.$$eval('[data-reveal]', (all) => all.every((e) => getComputedStyle(e).opacity === '1'))), 'content hidden with reduced motion');
  await page.context().close();

  page = await open({ javaScriptEnabled: false }, 'index.html');
  expect((await page.locator('.preview figure').count()) === 4 && (await page.locator('.preview figure').last().isVisible()), 'previews hidden without JavaScript');
  await page.context().close();
}

try {
  const [count] = await Promise.all([links(), layout(320, 640), layout(390, 844), layout(820, 1100), layout(1440, 900), behaviour()]);
  console.log(`${pages.length} pages, ${count} links, 4 screen widths checked`);
} finally {
  await browser.close();
  server.close();
}
if (problems.length) { console.error(`${problems.length} problems:\n- ${[...new Set(problems)].join('\n- ')}`); process.exitCode = 1; } else console.log('No problems found');
