/** Renders the PNG icons from logo.svg. The 128 px store icon has the 16 px transparent margin Chrome asks for. */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { browserPath } from './browser.mjs';

const file = (name) => fileURLToPath(new URL(`../public/icons/${name}`, import.meta.url));
const svg = await readFile(file('logo.svg'), 'utf8');
const browser = await chromium.launch({ executablePath: browserPath() });
const page = await browser.newPage();
for (const [size, margin] of [[16, 0], [32, 1], [48, 2], [128, 16]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:${margin}px}svg{display:block;width:${size - margin * 2}px}</style>${svg}`);
  await page.screenshot({ path: file(`icon-${size}.png`), omitBackground: true });
}
await browser.close();
