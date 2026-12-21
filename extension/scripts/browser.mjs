import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

/**
 * The Chromium to test with: Playwright's own, or the newest one already downloaded. Branded Chrome no longer
 * accepts --load-extension, so it cannot be used. MY_MEET_BROWSER overrides the choice.
 */
export function browserPath() {
  if (process.env.MY_MEET_BROWSER) return process.env.MY_MEET_BROWSER;
  if (existsSync(chromium.executablePath())) return chromium.executablePath();
  const base = process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'ms-playwright') : join(homedir(), '.cache/ms-playwright');
  const versions = existsSync(base) ? readdirSync(base).filter((d) => /^chromium-\d+$/.test(d)) : [];
  for (const v of versions.sort((a, b) => Number(b.slice(9)) - Number(a.slice(9)))) {
    for (const exe of ['chrome-win64/chrome.exe', 'chrome-win/chrome.exe', 'chrome-linux64/chrome', 'chrome-linux/chrome']) {
      if (existsSync(join(base, v, exe))) return join(base, v, exe);
    }
  }
  throw new Error('No Chromium found. Run: npx playwright install chromium');
}
