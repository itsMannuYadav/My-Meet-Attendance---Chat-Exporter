import { expect, tab, test } from './harness';

test('nothing can be captured before the user agrees', async ({ ext }) => {
  const call = await ext.join();
  await expect(call.getByRole('button', { name: 'Set up' })).toBeVisible();
  await expect(call.getByRole('button', { name: 'Start capture' })).toHaveCount(0);
  const popup = await ext.open('popup');
  await expect(popup.getByText('read what is saved and agree')).toBeVisible();
  await expect(popup.getByRole('button', { name: 'Start capture' })).toHaveCount(0);
  await ext.agree();
  await expect(call.getByRole('button', { name: 'Start capture' })).toBeVisible();
  // Agreeing alone records nothing.
  const panel = await ext.open('sidepanel');
  await tab(panel, 'History');
  await expect(panel.getByText('No saved meetings')).toBeVisible();
});

test('captures chat and attendance, shows them live and exports both files', async ({ ext }) => {
  await ext.agree();
  const call = await ext.join();
  await ext.start(call);
  const panel = await ext.open('sidepanel');
  await expect(panel.getByText('Capture active')).toBeVisible();
  await expect(panel.getByText('Open the chat panel in Google Meet')).toBeVisible();

  await call.evaluate(() => {
    meet.openChat();
    meet.say('Asha Verma', 'Good morning sir.');
    meet.say('राहुल शर्मा', 'नमस्ते सर 🙏\nप्रश्न 4 समझाइए');
    meet.say(null, 'Yes, let me explain.');
  });
  await tab(panel, 'Live chats');
  await expect(panel.getByText('नमस्ते सर 🙏')).toBeVisible();
  await expect(panel.locator('.msg')).toHaveCount(3);
  await expect(panel.getByRole('button', { name: 'Anil Kapoor', exact: true })).toBeVisible();

  // Closing and reopening the chat re-renders everything; nothing may be duplicated.
  await call.evaluate(() => { meet.closePanel(); meet.say('Asha Verma', 'Sent while closed'); meet.openChat(); });
  await expect(panel.locator('.msg')).toHaveCount(4);

  // Someone joins with an announcement, another person leaves silently.
  await call.evaluate(() => { meet.openPeople(); meet.join('d/3', 'Ravi, "RK" Kumar', { announce: true }); });
  await tab(panel, 'Attendance');
  await expect(panel.locator('.person')).toHaveCount(3);
  await call.evaluate(() => meet.leave('d/2'));
  await expect(panel.locator('.person').filter({ hasText: 'Asha Verma' }).getByText('Present', { exact: true })).toHaveCount(0, { timeout: 20_000 });
  await expect(panel.locator('.person').filter({ hasText: 'Ravi' }).locator('.tag:visible')).toHaveText('Observed');
  await expect(panel.locator('.person').filter({ hasText: 'Asha Verma' }).locator('.tag:visible')).toHaveText('Estimated');

  const files = await ext.saveDownloads(panel);
  await panel.getByRole('button', { name: 'Download CSV' }).click();
  await expect.poll(files.names).toEqual([expect.stringMatching(/^MyMeet_Attendance_\d{4}-\d\d-\d\d\.csv$/)]);
  const csv = files.read('.csv');
  expect(csv.startsWith('\ufeffMeeting ID,Meeting Title,Participant Name')).toBe(true);
  expect(csv).toContain('"Ravi, ""RK"" Kumar"');
  expect(csv).toContain('Live meeting data');

  await tab(panel, 'Live chats');
  await panel.getByRole('button', { name: 'Download TXT' }).click();
  await expect(panel.getByText(/^Saved MyMeet_Chat_.*\. The meeting is still live/)).toBeVisible();
  expect(files.names()).toContainEqual(expect.stringMatching(/^MyMeet_Chat_\d{4}-\d\d-\d\d_\d\d-\d\d\.txt$/));
  const txt = files.read('.txt');
  expect(txt).toMatch(/\d\d:\d\d:\d\d \| राहुल शर्मा\r\nनमस्ते सर 🙏\r\nप्रश्न 4 समझाइए/);
  expect(txt).toMatch(/\| Anil Kapoor\r\nYes, let me explain\./);
  expect(txt).toContain('Messages captured: 4');
  // A second export never overwrites the first.
  await panel.getByRole('button', { name: 'Download TXT' }).click();
  await expect.poll(files.names).toContainEqual(expect.stringMatching(/^MyMeet_Chat_.* \(1\)\.txt$/));

  await panel.getByRole('button', { name: 'Copy all' }).click();
  await expect.poll(async () => (await panel.evaluate(() => navigator.clipboard.readText())).replaceAll('\r\n', '\n')).toContain('| Asha Verma\nGood morning sir.');
});

test('survives a refresh: records kept, capture continues, gap declared', async ({ ext }) => {
  await ext.agree();
  const call = await ext.join();
  await ext.start(call);
  await call.evaluate(() => { meet.openChat(); meet.say('Asha Verma', 'before refresh', undefined, 'm1'); });
  await expect(call.getByText('Capturing: 1 message, 2 present')).toBeVisible();
  await call.waitForTimeout(800);
  await call.reload();
  await expect(call.getByText(/^Capturing: 1 message, 2 present/)).toBeVisible({ timeout: 10_000 });
  await call.evaluate(() => {
    meet.say('Asha Verma', 'before refresh', undefined, 'm1');
    meet.say('Asha Verma', 'after refresh', undefined, 'm2');
    meet.openChat();
  });
  const panel = await ext.open('sidepanel');
  await expect(panel.getByText('Capture was paused or interrupted')).toBeVisible();
  await tab(panel, 'Live chats');
  await expect(panel.locator('.msg')).toHaveCount(2);
  await tab(panel, 'Attendance');
  await expect(panel.locator('.person')).toHaveCount(2);
  await tab(panel, 'History');
  await expect(panel.locator('.meeting-card')).toHaveCount(1);
});

test('keeps saving after the browser stops the service worker', async ({ ext }) => {
  await ext.agree();
  const call = await ext.join();
  await ext.start(call);
  const panel = await ext.open('sidepanel');
  const cdp = await ext.context.newCDPSession(panel);
  await cdp.send('ServiceWorker.enable');
  await cdp.send('ServiceWorker.stopAllWorkers');
  await call.evaluate(() => { meet.openChat(); meet.say('Asha Verma', 'worker was asleep'); });
  await tab(panel, 'Live chats');
  await expect(panel.getByText('worker was asleep')).toBeVisible();
});

test('pause, resume, stop, and a new record afterwards', async ({ ext }) => {
  await ext.agree();
  const call = await ext.join();
  const popup = await ext.open('popup');
  await popup.getByRole('button', { name: 'Start capture' }).click();
  await expect(popup.getByText('Capture active')).toBeVisible();
  await call.evaluate(() => { meet.openChat(); meet.say('Asha Verma', 'one'); });
  await expect(call.getByText(/^Capturing: 1 message/)).toBeVisible();
  await popup.getByRole('button', { name: 'Pause' }).click();
  await expect(call.getByText('Capture paused')).toBeVisible();
  await popup.getByRole('button', { name: 'Resume' }).click();
  await expect(call.getByText(/^Capturing:/)).toBeVisible();
  await popup.getByRole('button', { name: 'Stop capture' }).click();
  await expect(popup.getByText('Meeting active')).toBeVisible();
  await popup.getByRole('button', { name: 'Start capture' }).click();
  await expect(popup.getByText('Capture active')).toBeVisible();
  const panel = await ext.open('sidepanel');
  await tab(panel, 'History');
  await expect(panel.locator('.meeting-card')).toHaveCount(2);
});

test('closes the record when the call ends and keeps it in history', async ({ ext }) => {
  await ext.agree();
  const call = await ext.join();
  await ext.start(call);
  await call.evaluate(() => { meet.openChat(); meet.say('Asha Verma', 'bye'); });
  const panel = await ext.open('sidepanel');
  await expect(panel.locator('.figures dd').nth(1)).toHaveText('1');
  await call.evaluate(() => { delete sessionStorage.inCall; meet.end(); });
  await expect(panel.getByText('Meeting ended')).toBeVisible({ timeout: 10_000 });
  await tab(panel, 'Attendance');
  await expect(panel.getByText('Present', { exact: true })).toHaveCount(0);
  // Meet's empty end screen must not be mistaken for everyone leaving early.
  await expect(panel.locator('.person')).toHaveCount(2);

  await tab(panel, 'History');
  await panel.getByRole('button', { name: 'Open' }).click();
  await expect(panel.getByText('Saved meeting:')).toBeVisible();
  await panel.getByRole('button', { name: 'Rename this meeting' }).click();
  await panel.getByLabel('Meeting name').fill('Physics 12-B');
  await panel.getByRole('button', { name: 'Save name' }).click();
  await expect(panel.getByRole('heading', { name: 'Physics 12-B' })).toBeVisible();

  await tab(panel, 'Live chats');
  await panel.getByRole('button', { name: 'Asha Verma', exact: true }).click();
  await panel.getByLabel('Name to show in lists and exports').fill('Asha V. (Roll 7)');
  await panel.getByRole('button', { name: 'Save name' }).click();
  await expect(panel.getByRole('button', { name: 'Asha V. (Roll 7)', exact: true })).toBeVisible();
  await tab(panel, 'Attendance');
  await expect(panel.locator('.person').getByText('Asha V. (Roll 7)')).toBeVisible();

  await tab(panel, 'History');
  await panel.getByRole('button', { name: 'Delete Physics 12-B' }).click();
  await expect(panel.getByText('This cannot be undone')).toBeVisible();
  await panel.getByRole('button', { name: 'Delete meeting', exact: true }).click();
  await expect(panel.getByText('No saved meetings')).toBeVisible();
});
