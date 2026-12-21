/**
 * Takes the store and website screenshots from the real, built extension filled with sample data.
 * The names and messages are invented; no real meeting is involved.
 */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { browserPath } from './browser.mjs';

const extension = resolve('dist/chrome');
const out = resolve('../store/screens');
mkdirSync(out, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'my-meet-shots-'));
const context = await chromium.launchPersistentContext(profile, {
  executablePath: browserPath(), headless: true, viewport: { width: 400, height: 860 }, deviceScaleFactor: 2, timezoneId: 'Asia/Kolkata',
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
});
const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
const id = new URL(worker.url()).host;

/** Runs inside the extension: writes one lesson and a few older meetings straight into its database. */
function seed() {
  const day = new Date();
  day.setHours(9, 0, 0, 0);
  if (day.getTime() > Date.now() - 3_600_000) day.setDate(day.getDate() - 1);
  const t0 = day.getTime();
  const T = (min, sec = 0) => t0 + (min * 60 + sec) * 1000;
  const span = (a, b, start = 'announced', end = 'announced') => ({ start: a, startEvidence: start, end: b, endEvidence: end, lastSeen: b });
  const people = [
    ['Anil Kapoor', [span(T(0), T(52), 'list-change', 'capture-ended')], { isSelf: true, isHost: true }],
    ['Priya Singh', [span(T(0, 40), T(52), 'announced', 'capture-ended')]],
    ['Rahul Sharma', [span(T(1, 10), T(21)), span(T(26), T(52), 'announced', 'capture-ended')]],
    ['Fatima Khan', [span(T(2), T(52), 'announced', 'capture-ended')]],
    ['अर्जुन वर्मा', [span(T(0), T(47), 'first-seen', 'list-change')]],
    ['Neha Joshi', [span(T(14, 20), T(52), 'list-change', 'capture-ended')]],
    ['Vikram Rao', [span(T(3), T(30, 5), 'announced', 'last-seen')]],
    ['Sana Ali', [span(T(1, 45), T(12)), span(T(15), T(33)), span(T(37), T(50))]],
  ];
  const chat = [
    [1, 12, 'Rahul Sharma', 'Good morning sir'], [1, 30, 'Priya Singh', 'Good morning sir!'], [2, 21, 'Fatima Khan', 'Good morning. Is today’s class on refraction?'],
    [2, 50, null, 'Yes, chapter 9. Please keep your notebooks ready.'], [14, 32, 'Neha Joshi', 'Sorry I am late sir, network issue'],
    [18, 5, 'अर्जुन वर्मा', 'सर, प्रश्न 4 फिर से समझा दीजिए 🙏'], [18, 40, null, 'ज़रूर, अभी बोर्ड पर दिखाता हूँ।'],
    [22, 15, 'Priya Singh', 'Is the critical angle always measured from the normal?'], [22, 48, null, 'Correct, always from the normal.'],
    [31, 3, 'Fatima Khan', 'Got it, thank you'], [41, 20, 'Sana Ali', 'Could you share the worksheet link?'],
    [42, 2, null, 'Worksheet 9B, questions 1 to 12.\nSubmit by Thursday.'], [50, 11, 'Rahul Sharma', 'Thank you sir 👍'],
  ];
  const base = { code: null, url: 'https://meet.google.com/', title: null, customTitle: null, selfName: 'Anil Kapoor', hostName: 'Anil Kapoor', status: 'ended', stoppedByUser: true, gaps: [], exports: [] };
  const sessions = [
    { ...base, id: 's1', code: 'phy-twlb-ref', customTitle: 'Physics 12-B: Refraction', startedAt: t0, endedAt: T(52), lastActivityAt: T(52), gaps: ['people-partial'], messageCount: chat.length, participantCount: people.length, lastMessageAt: T(50, 11) },
    ...[['Physics 12-A: Lenses', 1, 58, 31, 24, []], ['Parent meeting, Class 12', 3, 35, 9, 18, ['late-start']], ['Doubt session', 4, 41, 22, 11, []], ['Staff planning', 7, 27, 6, 5, ['interrupted']]]
      .map(([title, ago, length, messages, present, gaps], i) => ({
        ...base, id: `o${i}`, code: `abc-defg-h${'ijkl'[i]}m`, customTitle: title, startedAt: t0 - ago * 86_400_000, endedAt: t0 - ago * 86_400_000 + length * 60_000,
        lastActivityAt: t0 - ago * 86_400_000 + length * 60_000, gaps, messageCount: messages, participantCount: present, lastMessageAt: null,
      })),
  ];
  return new Promise((done, fail) => {
    const open = indexedDB.open('my-meet');
    open.onsuccess = () => {
      const tx = open.result.transaction(['sessions', 'messages', 'participants'], 'readwrite');
      sessions.forEach((s) => tx.objectStore('sessions').put(s));
      chat.forEach(([m, s, name, text], i) => tx.objectStore('messages').put({
        sessionId: 's1', key: `id:${i}`, seq: i + 1, senderName: name, isSelf: name === null, senderConfidence: name ? 'shown' : 'self', text,
        originalTime: T(m), originalTimeText: '', capturedAt: T(m, s), source: 'meet-chat-panel', backlog: false, revisions: [],
      }));
      people.forEach(([name, intervals, over = {}], i) => tx.objectStore('participants').put({
        sessionId: 's1', key: `id:${i}`, ids: [`d/${i}`], name, aliases: [], isSelf: false, isHost: false, intervals, ...over,
      }));
      tx.oncomplete = () => done();
      tx.onerror = () => fail(tx.error);
    };
  });
}

const url = (name) => `chrome-extension://${id}/src/${name}/index.html`;
const page = await context.newPage();
await page.goto(url('sidepanel'));
const tab = (name) => page.getByRole('navigation').getByRole('button', { name }).click();
await tab('History');
await page.waitForTimeout(400);
await page.evaluate(seed);
await page.reload();
await tab('History');
await page.waitForTimeout(500);
await page.screenshot({ path: join(out, 'history.png') });
await page.getByRole('button', { name: 'Open' }).first().click();
await page.waitForTimeout(500);
await page.screenshot({ path: join(out, 'overview.png') });
await page.screenshot({ path: join(out, 'overview-full.png'), fullPage: true });
await tab('Live chats');
await page.waitForTimeout(400);
await page.screenshot({ path: join(out, 'chats.png') });
await tab('Attendance');
await page.waitForTimeout(400);
await page.screenshot({ path: join(out, 'attendance.png') });
const WIDE = { width: 1180, height: 760 };
const NARROW = { width: 400, height: 860 };
const shot = async (name, size, tabName, scroll) => {
  await page.setViewportSize(size);
  await tab(tabName);
  await page.waitForTimeout(400);
  await page.evaluate((heading) => {
    const target = heading && [...document.querySelectorAll('h2')].find((h) => h.textContent === heading)?.closest('.card');
    if (target) scrollTo({ top: target.getBoundingClientRect().bottom + scrollY - innerHeight + 24 });
    else scrollTo(0, 0);
  }, scroll);
  await page.waitForTimeout(150);
  await page.screenshot({ path: join(out, `${name}.png`) });
};
await shot('attendance-wide', WIDE, 'Attendance');
await shot('chats-wide', WIDE, 'Live chats');
await shot('overview-wide', WIDE, 'Overview');
await shot('export-wide', WIDE, 'Overview', 'Export');
await shot('export', { width: 400, height: 750 }, 'Overview', 'Export');
await shot('history-wide', WIDE, 'History');
await page.setViewportSize(NARROW);
await tab('Settings');
await page.waitForTimeout(400);
await page.screenshot({ path: join(out, 'settings.png'), fullPage: true });
await page.setViewportSize({ width: 340, height: 420 });
await page.goto(url('popup'));
await page.waitForTimeout(500);
await page.screenshot({ path: join(out, 'popup.png') });
await page.setViewportSize({ width: 1180, height: 800 });
await page.goto(url('onboarding'));
await page.waitForTimeout(500);
await page.screenshot({ path: join(out, 'onboarding.png'), fullPage: true });
await context.close();
rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
console.log('Screenshots saved to', out);
