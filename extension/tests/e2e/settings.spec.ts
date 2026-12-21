import { readFileSync, rmSync } from 'node:fs';
import { expect, Extension, tab, test } from './harness';

test('settings: automatic start, 12-hour times, export everything, delete everything while capturing', async ({ ext }) => {
  await ext.agree();
  const options = await ext.open('options');
  await options.getByLabel('Ask before starting capture').click();
  await options.getByRole('button', { name: 'Start automatically' }).click();
  await expect(options.getByLabel('Ask before starting capture')).not.toBeChecked();
  await options.getByLabel('Time format').selectOption('12h');

  const call = await ext.join();
  await expect(call.getByText(/^Capturing:/)).toBeVisible({ timeout: 10_000 });
  await call.evaluate(() => { meet.openChat(); meet.say('Asha Verma', 'hello'); });
  const panel = await ext.open('sidepanel');
  await tab(panel, 'Live chats');
  await expect(panel.locator('time').first()).toHaveText(/^\d{1,2}:\d\d:\d\d (AM|PM)$/);

  const download = options.waitForEvent('download');
  await options.getByRole('button', { name: 'Export', exact: true }).click();
  const backup = JSON.parse(readFileSync(await (await download).path(), 'utf8'));
  expect(backup.meetings[0].messages[0].text).toBe('hello');

  await options.getByRole('button', { name: 'Delete', exact: true }).click();
  await options.getByRole('button', { name: 'Delete everything' }).click();
  await expect(options.getByText('All records deleted')).toBeVisible();
  await expect(call.getByText(/^Capturing:/)).toHaveCount(0);
  await tab(panel, 'History');
  await expect(panel.getByText('No saved meetings')).toBeVisible();
});

test('withdrawing agreement blocks new captures', async ({ ext }) => {
  await ext.agree();
  const call = await ext.join();
  await expect(call.getByRole('button', { name: 'Start capture' })).toBeVisible();
  const options = await ext.open('options');
  await options.getByRole('button', { name: 'Withdraw my agreement' }).click();
  await options.getByRole('button', { name: 'Turn off' }).click();
  await expect(call.getByRole('button', { name: 'Set up' })).toBeVisible();
});

test('records survive a browser restart in the middle of a capture', async () => {
  const first = await Extension.launch();
  await first.agree();
  const call = await first.join();
  await first.start(call);
  await call.evaluate(() => { meet.openChat(); meet.say('Asha Verma', 'saved before the crash'); });
  await expect(call.getByText(/^Capturing: 1 message/)).toBeVisible();
  await call.waitForTimeout(1000);
  await first.close();

  const second = await Extension.launch(first.profile);
  const panel = await second.open('sidepanel');
  await tab(panel, 'History');
  await expect(panel.locator('.meeting-card')).toHaveCount(1);
  await expect(panel.locator('.meeting-card').getByText('Live')).toHaveCount(0);
  await panel.getByRole('button', { name: 'Open' }).click();
  await tab(panel, 'Live chats');
  await expect(panel.getByText('saved before the crash')).toBeVisible();
  await second.close();
  rmSync(first.profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});
