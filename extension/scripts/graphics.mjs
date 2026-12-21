/**
 * Turns the screenshots into website images (WebP) and store artwork (exact PNG sizes). Run screenshots.mjs first.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { browserPath } from './browser.mjs';

const screens = resolve('../store/screens');
const store = resolve('../store/assets');
const images = resolve('../website/public/images');
await Promise.all([mkdir(store, { recursive: true }), mkdir(images, { recursive: true })]);
const data = async (file, type) => `data:${type};base64,${(await readFile(file)).toString('base64')}`;
const screen = (name) => data(resolve(screens, `${name}.png`), 'image/png');
const font = await data(resolve('../node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2'), 'font/woff2');
const logo = await readFile(resolve('public/icons/logo.svg'), 'utf8');

const browser = await chromium.launch({ executablePath: browserPath() });

async function webp(name, file, height) {
  const page = await browser.newPage();
  const encoded = await page.evaluate(async ({ url, height }) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = Math.min(height ?? image.height, image.height);
    canvas.getContext('2d').drawImage(image, 0, 0);
    return canvas.toDataURL('image/webp', 0.86);
  }, { url: await screen(name), height });
  await writeFile(resolve(images, `${file}.webp`), Buffer.from(encoded.split(',')[1], 'base64'));
  await page.close();
}

const CSS = `
@font-face { font-family: Figtree; src: url(${font}); font-weight: 300 900; }
* { box-sizing: border-box; margin: 0; } body { font-family: Figtree, 'Nirmala UI', sans-serif; color: #202124; background: #eaf0f9; overflow: hidden; position: relative; }
h1 { letter-spacing: -.035em; line-height: 1.04; font-weight: 750; } svg { display: block; }
.lane { position: absolute; height: 14px; border-radius: 7px; background: #d8e4f7; } .lane.on { background: #1a73e8; }
.lane.hatch::after { content: ''; position: absolute; right: 0; top: 0; bottom: 0; width: 26px; background: repeating-linear-gradient(115deg, #eaf0f9 0 3px, transparent 3px 8px); }
.shot { display: block; box-shadow: 0 0 0 1px rgb(40 62 100 / .12), 0 26px 60px -18px rgb(32 60 110 / .4); }`;

async function art(file, width, height, body, folder = store) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<style>${CSS} body { width: ${width}px; height: ${height}px; }</style>${body}`);
  await page.evaluate(async () => { await document.fonts.load('700 20px Figtree'); await Promise.all([...document.images].map((i) => i.decode())); });
  await page.screenshot({ path: resolve(folder, file) });
  await page.close();
}

const lanes = (list, scale = 1) => list.map(([x, y, w, on, hatch]) => `<i class="lane ${on ? 'on' : ''} ${hatch ? 'hatch' : ''}" style="left:${x}px;top:${y}px;width:${w}px;height:${14 * scale}px"></i>`).join('');
const slide = async (file, name, title) => art(file, 1280, 800, `
  <div style="display:flex;align-items:center;gap:22px;padding:38px 70px 0"><div style="width:52px;flex:none">${logo}</div><h1 style="font-size:42px">${title}</h1></div>
  <img class="shot" src="${await screen(name)}" style="position:absolute;left:70px;top:132px;width:1140px;border-radius:14px 14px 0 0">`);
const title = 'My Meet Attendance &amp; Chat Exporter';

const wide = [['overview-wide', 'dashboard-wide'], ['chats-wide', 'chat-wide'], ['attendance-wide', 'attendance-wide'], ['export-wide', 'export-wide']];
const narrow = [['overview', 'dashboard-narrow'], ['chats', 'chat-narrow'], ['attendance', 'attendance-narrow'], ['export', 'export-narrow']];
await Promise.all([
  ...wide.map(([from, to]) => webp(from, to)),
  ...narrow.map(([from, to]) => webp(from, to, 1500)),
  slide('screenshot-1-overview.png', 'overview-wide', 'See who was there, and when'),
  slide('screenshot-2-chat.png', 'chats-wide', 'Keep the chat, with names and times'),
  slide('screenshot-3-attendance.png', 'attendance-wide', 'Attendance that says how sure it is'),
  slide('screenshot-4-export.png', 'export-wide', 'Export chat as TXT and attendance as CSV'),
  slide('screenshot-5-history.png', 'history-wide', 'Find past meetings on your own computer'),
  art('promo-small-440x280.png', 440, 280, `${lanes([[-20, 216, 190, 1], [196, 216, 130, 1, 1], [352, 216, 120, 0], [60, 244, 250, 1], [334, 244, 130, 1]])}
    <div style="padding:34px 32px"><div style="width:52px">${logo}</div><h1 style="font-size:31px;margin-top:20px">My Meet Attendance<br>&amp; Chat Exporter</h1></div>`),
  art('promo-marquee-1400x560.png', 1400, 560, `${lanes([[-40, 454, 260, 1], [256, 454, 330, 1, 1], [90, 494, 240, 1], [360, 494, 300, 1]], 1.3)}
    <div style="position:absolute;left:84px;top:84px;width:600px"><div style="width:74px">${logo}</div><h1 style="font-size:58px;margin-top:30px">${title}</h1><p style="font-size:25px;line-height:1.4;color:#4b5057;margin-top:20px">Save meeting chat and attendance on your own computer</p></div>
    <img class="shot" src="${await screen('attendance-wide')}" style="position:absolute;left:760px;top:78px;width:900px;border-radius:16px">`),
  art('social.png', 1200, 630, `${lanes([[-40, 536, 300, 1], [296, 536, 380, 1, 1], [720, 536, 200, 0], [120, 580, 420, 1], [580, 580, 700, 1]], 1.4)}
    <div style="padding:90px 84px"><div style="width:92px">${logo}</div><h1 style="font-size:74px;margin-top:36px">My Meet Attendance<br>&amp; Chat Exporter</h1><p style="font-size:30px;color:#4b5057;margin-top:22px">Save Google Meet chat and attendance. Export TXT and CSV.</p></div>`, images),
]);
await browser.close();
console.log('Artwork saved to', store, 'and', images);
