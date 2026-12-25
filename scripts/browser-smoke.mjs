import { chromium } from 'playwright-core';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
if (process.env.IQLOCKER_DISPOSABLE_BROWSER !== '1')
  throw Error('Use a disposable local backend, Mongo replica and Azurite. See TESTING.md.');
const host = 'http://127.0.0.1:47300';
const api = 'http://127.0.0.1:47305/api/v1/';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
page.setDefaultTimeout(16000);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('response', (r) => {
  if (r.status() >= 400 && !r.url().includes('avatar')) console.log(r.status(), new URL(r.url()).pathname);
});
const call = async (method, path, data, token = '') => {
  const res = await fetch(api + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw Error(method + ' ' + path + ' ' + res.status());
  return res.json();
};
const button = (name) => page.getByRole('button', { name, exact: true });
const nav = async (name) => page.getByRole('link', { name, exact: true }).first().click();
const width = async () =>
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
try {
  const email = 'student' + randomUUID() + '@example.test',
    password = randomUUID();
  await call('POST', 'user/signup', { fullname: 'Test Student', email, password });
  const { token } = await call('POST', 'user/signin', { email, password });
  await call(
    'PUT',
    'user/setup',
    {
      school: 'Example School',
      major: 'Math',
      graduationYear: 2099,
      semester: 'Fall 2026',
      startDate: '2026-09-01',
    },
    token,
  );
  await call('POST', 'courses', { name: 'Graph theory', semester: 'Fall 2026', code: 'MATH 200' }, token);
  await page.goto(host + '/signin');
  await page.locator('[name=email]').fill(email);
  await page.locator('[name=password]').fill(password);
  await button('Sign in').click();
  await page.getByText('Welcome home, Test.').waitFor();
  await nav('Materials');
  const date = new Date().toISOString().slice(0, 10);
  await page
    .getByLabel('Upload materials')
    .setInputFiles({
      name: 'graphs.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(
        'Assignment 3: Trees\nMATH 200\nDue: ' +
          date +
          '\nTopics: Graph theory\nMust submit a proof.\nA tree is a connected graph without cycles.\n',
      ),
    });
  await button('Review').click({ timeout: 30000 });
  await button('Confirm & organize').click({ timeout: 30000 });
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  console.log('Organized uploaded file');
  await page.waitForTimeout(5500);
  await nav('Upcoming deadlines');
  await page
    .getByRole('button', { name: /Assignment 3.*Needs review/ })
    .first()
    .click();
  await button('Confirm date').click();
  await page.getByText('Confirmed', { exact: true }).first().waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('checkbox', { name: 'Complete Assignment 3: Trees' }).click();
  await button('Completed').click();
  await page.getByRole('checkbox', { name: 'Reopen Assignment 3: Trees' }).waitFor();
  await width();
  console.log('Confirmed and completed');
  await nav('Study assistant');
  await page.getByLabel('Question', { exact: true }).fill('What is a tree?');
  await button('Start activity').click();
  await button('Ask a follow-up').waitFor();
  assert.match(await page.locator('main').innerText(), /connected graph/);
  await width();
  await nav('Search');
  await page.getByLabel('Courses, files, folders, work or passages').fill('tree');
  await button('Search').click();
  await page
    .getByText(/connected graph/)
    .first()
    .waitFor();
  for (const path of ['study', 'upcoming', 'materials', 'search', '']) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(host + '/t_student/' + path);
    await page.locator('main h1').first().waitFor();
    await page.waitForTimeout(400);
    await width();
    console.log('Mobile', path || 'Home', 'passed');
  }
  assert.deepEqual(errors, []);
  console.log('Browser passed');
} catch (e) {
  console.error('Browser journey failed', e.message.split('\n')[0]);
  process.exitCode = 1;
} finally {
  await browser.close();
}
