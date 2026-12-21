import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium, expect, test as base, type BrowserContext, type Page } from '@playwright/test';
// @ts-expect-error plain JavaScript, shared with the build scripts
import { browserPath } from '../../scripts/browser.mjs';
import type { MockMeet } from '../unit/helpers';

const EXTENSION = resolve(process.env.MY_MEET_PACKAGE ?? 'dist/chrome');
const MOCK = readFileSync(resolve('tests/fixtures/mock-meet.js'), 'utf8');
export const CODE = 'abc-defg-hij';

/** The page Meet would serve: a waiting room first. `?in-call` starts inside the call, as after a refresh. */
const html = `<!doctype html><title>Meet - ${CODE}</title><body></body><script>${MOCK}
  window.meet = createMockMeet(document);
  if (sessionStorage.inCall) {
    meet.enter(); meet.join('d/1', 'Anil Kapoor', { self: true }); meet.join('d/2', 'Asha Verma');
  } else meet.lobby('Anil Kapoor');
</script>`;

export class Extension {
  readonly errors: string[] = [];
  id = '';
  private constructor(readonly context: BrowserContext, readonly profile: string) {}

  static async launch(profile = mkdtempSync(join(tmpdir(), 'my-meet-'))): Promise<Extension> {
    mkdirSync(join(profile, 'saved'), { recursive: true });
    mkdirSync(join(profile, 'Default'), { recursive: true });
    const preferences = join(profile, 'Default', 'Preferences');
    if (!existsSync(preferences)) {
      writeFileSync(preferences, JSON.stringify({ download: { default_directory: join(profile, 'saved'), prompt_for_download: false } }));
    }
    const context = await chromium.launchPersistentContext(profile, {
      executablePath: browserPath(), headless: true, acceptDownloads: true, viewport: { width: 400, height: 900 },
      permissions: ['clipboard-read', 'clipboard-write'], timezoneId: 'Asia/Kolkata',
      args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
    });
    const ext = new Extension(context, profile);
    context.on('page', (p) => ext.listen(p));
    context.pages().forEach((p) => ext.listen(p));
    await context.route('https://meet.google.com/**', (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    ext.id = new URL(worker.url()).host;
    return ext;
  }

  private listen(page: Page): void {
    page.on('pageerror', (e) => this.errors.push(`${page.url()}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) this.errors.push(`${page.url()}: ${m.text()}`); });
  }

  async open(page: 'sidepanel' | 'popup' | 'options' | 'onboarding'): Promise<Page> {
    const tab = await this.context.newPage();
    await tab.goto(`chrome-extension://${this.id}/src/${page}/index.html`);
    return tab;
  }

  async agree(): Promise<void> {
    const page = await this.open('onboarding');
    await page.getByRole('button', { name: 'I agree, allow capture' }).click();
    await expect(page.getByText('Capture is ready')).toBeVisible();
    await page.close();
  }

  /** Opens the simulated meeting and joins it with one other participant. */
  async join(): Promise<Page> {
    const page = await this.context.newPage();
    await page.setViewportSize({ width: 1100, height: 800 });
    await page.goto(`https://meet.google.com/${CODE}`);
    await page.waitForTimeout(1500);
    await page.evaluate(() => {
      sessionStorage.inCall = '1';
      meet.enter();
      meet.join('d/1', 'Anil Kapoor', { self: true });
      meet.join('d/2', 'Asha Verma');
    });
    return page;
  }

  /** Lets the browser write files itself, under the names the extension asked for. */
  async saveDownloads(page: Page) {
    const folder = join(this.profile, 'saved');
    const cdp = await this.context.newCDPSession(page);
    // Playwright's own download handling replaces file names, so hand control back to the browser.
    await cdp.send('Browser.setDownloadBehavior', { behavior: 'default' });
    const names = () => readdirSync(folder).filter((n) => !n.endsWith('.crdownload')).sort();
    return { names, read: (ending: string) => readFileSync(join(folder, names().find((n) => n.endsWith(ending))!), 'utf8') };
  }

  async start(page: Page): Promise<void> {
    await page.getByRole('button', { name: 'Start capture' }).click();
    await expect(page.getByText(/^Capturing:/)).toBeVisible();
  }

  async close(): Promise<void> {
    await this.context.close();
  }
}

declare global {
  // eslint-disable-next-line no-var
  var meet: MockMeet;
}

export const test = base.extend<{ ext: Extension }>({
  ext: async ({}, use) => {
    const ext = await Extension.launch();
    await use(ext);
    await ext.close();
    rmSync(ext.profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    expect(ext.errors).toEqual([]);
  },
});
export { expect };

export async function tab(page: Page, name: string): Promise<void> {
  await page.getByRole('navigation').getByRole('button', { name }).click();
}
