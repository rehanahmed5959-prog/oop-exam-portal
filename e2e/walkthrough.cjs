// End-to-end browser walkthrough of the student and instructor journeys (Playwright, Chromium).
// Usage: start the server with INSTRUCTOR_USERNAMES=teacher on a fresh database, then: node e2e/walkthrough.cjs
// Exits non-zero if any step fails or the browser logs a console error.
const { chromium } = require('playwright');
const BASE = process.env.BASE_URL || 'http://localhost:8787';
const SP = process.env.SHOTS_DIR || require('path').join(__dirname, 'screenshots');
require('fs').mkdirSync(SP + '/shots', { recursive: true });
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  const shot = (n) => page.screenshot({ path: `${SP}/shots/${n}.png`, fullPage: false });
  let failed = 0;
  const step = async (name, fn) => { try { await fn(); console.log('PASS', name); } catch (e) { failed++; console.log('FAIL', name, e.message.split('\n')[0]); await shot('fail-' + name.replace(/\W+/g, '_')); } };

  await page.goto(BASE);
  await step('auth page', async () => { await page.getByRole('heading', { name: 'Sign in' }).waitFor(); await shot('01-auth'); });
  await step('register', async () => {
    await page.getByRole('button', { name: 'Create an account' }).click();
    await page.getByLabel('Username').fill('student' + Date.now() % 100000);
    await page.getByLabel('Password', { exact: true }).fill('password123');
    await page.getByLabel('Confirm password').fill('password123');
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.getByRole('heading', { name: /Hello, student/ }).waitFor();
    await shot('02-dashboard-empty');
  });
  await step('practice list', async () => {
    await page.getByRole('link', { name: 'Topic practice' }).click();
    await page.getByRole('heading', { name: 'Matching questions' }).waitFor();
    await page.getByRole('button', { name: 'Lab exam', exact: false }).first().click();
    await page.getByRole('combobox', { name: 'Lab', exact: true }).selectOption('lab09');
    await page.waitForTimeout(500);
    await shot('03-practice');
  });
  await step('open programming question', async () => {
    await page.getByRole('button', { name: 'Start a question' }).click();
    await page.getByRole('button', { name: 'Compile and run' }).waitFor();
    await page.waitForTimeout(500);
    await shot('04-question');
  });
  await step('run starter code', async () => {
    await page.getByRole('button', { name: 'Compile and run' }).click();
    await page.locator('.console').first().waitFor({ timeout: 30000 });
    await page.waitForTimeout(300);
    await shot('05-run');
  });
  await step('submit wrong attempt', async () => {
    // type a small change so submit is enabled
    await page.locator('.cm-content').click();
    await page.keyboard.press('Control+End');
    await page.keyboard.type('\n// attempt\n');
    await page.getByRole('button', { name: 'Submit for marking' }).click();
    await page.locator('#result').waitFor({ timeout: 60000 });
    await page.locator('#result').scrollIntoViewIfNeeded();
    await shot('06-result');
  });
  await step('reveal solution', async () => {
    await page.getByRole('button', { name: 'Show solution…' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Show solution' }).click();
    await page.getByRole('heading', { name: 'Reference solution' }).waitFor();
  });
  await step('mcq practice', async () => {
    await page.goto(BASE + '/practice?track=theory&kind=mcq');
    await page.getByRole('button', { name: 'Start a question' }).click();
    await page.locator('.option').first().click();
    await page.getByRole('button', { name: 'Submit for marking' }).click();
    await page.locator('#result').waitFor();
    await shot('07-mcq');
  });
  await step('diagram practice', async () => {
    await page.goto(BASE + '/practice/DGM-CLS-01');
    await page.getByRole('button', { name: 'Class', exact: true }).click();
    await page.getByRole('button', { name: 'Class', exact: true }).click();
    await page.getByLabel('Name', { exact: true }).fill('Library');
    await page.getByRole('combobox', { name: 'From', exact: true }).selectOption({ index: 1 });
    await page.getByRole('combobox', { name: 'To', exact: true }).selectOption({ index: 2 });
    await page.getByRole('combobox', { name: 'Type', exact: true }).selectOption('composition');
    await page.getByRole('button', { name: 'Add relationship' }).click();
    await page.getByRole('button', { name: 'Submit for marking' }).click();
    await page.locator('#result').waitFor();
    await page.locator('.dgm').scrollIntoViewIfNeeded();
    await shot('08-diagram');
  });
  await step('furps practice', async () => {
    await page.goto(BASE + '/practice/FUR-SET-01');
    const selects = page.locator('.furps-row select');
    await selects.first().waitFor();
    const n = await selects.count();
    for (let i = 0; i < n; i++) await selects.nth(i).selectOption({ index: 1 + (i % 4) });
    await page.getByRole('button', { name: 'Submit for marking' }).click();
    await page.locator('#result').waitFor();
    await shot('09-furps');
  });
  await step('compiler status badge', async () => {
    await page.goto(BASE + '/ide');
    await page.locator('.cstatus.ok', { hasText: 'Compiler available' }).waitFor();
  });
  await step('ide', async () => {
    await page.goto(BASE + '/ide');
    await page.getByRole('button', { name: 'Compile and run' }).click();
    await page.getByText('Area: 12').first().waitFor({ timeout: 30000 });
    await shot('10-ide');
  });
  await step('start exam', async () => {
    await page.goto(BASE + '/exams?track=theory');
    await page.getByLabel('Duration (minutes)').fill('30');
    await page.getByRole('button', { name: 'Start exam' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Start the exam' }).click();
    await page.locator('.exam-room').waitFor();
    await page.locator('.option').first().click();
    await page.waitForTimeout(3000);
    await shot('11-exam');
  });
  await step('exam refresh recovers', async () => {
    const url = page.url();
    await page.reload();
    await page.locator('.exam-room').waitFor();
    const answered = await page.locator('.palette .cell.answered').count();
    if (answered < 1) throw new Error('answer lost after reload');
  });
  await step('exam navigate + programming', async () => {
    const cells = page.locator('.palette .cell');
    const n = await cells.count();
    await cells.nth(n - 1).click();
    await page.waitForTimeout(500);
    await shot('12-exam-prog');
    await page.getByRole('button', { name: 'Flag for review' }).click();
  });
  await step('submit exam', async () => {
    await page.getByRole('button', { name: 'Submit exam' }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Submit exam' }).click();
    await page.getByRole('heading', { name: 'Question by question' }).waitFor({ timeout: 120000 });
    await shot('13-exam-result');
    await page.getByRole('button', { name: 'Show feedback' }).first().click();
    await page.waitForTimeout(300);
  });
  await step('mistakes', async () => { await page.goto(BASE + '/mistakes'); await page.getByRole('button', { name: 'Retry' }).first().or(page.getByRole('link', { name: 'Retry' }).first()).waitFor(); await shot('14-mistakes'); });
  await step('history + attempt', async () => { await page.goto(BASE + '/history'); await page.locator('table.data a').first().click(); await page.getByText('Your answer').first().waitFor(); });
  await step('dashboard filled', async () => { await page.goto(BASE + '/'); await page.getByRole('heading', { name: 'Lab mastery' }).waitFor(); await page.getByRole('heading', { name: 'Theory exam readiness' }).waitFor(); await shot('15-dashboard'); });
  await step('mobile layout', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(BASE + '/');
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.waitForTimeout(300);
    await shot('16-mobile-menu');
    await page.getByRole('link', { name: 'Exams' }).click();
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    if (overflow) throw new Error('horizontal overflow on mobile');
    await shot('17-mobile-exams');
  });
  await step('logout', async () => { await page.setViewportSize({ width: 1400, height: 900 }); await page.goto(BASE + '/'); await page.getByRole('button', { name: 'Sign out' }).click(); await page.getByRole('heading', { name: 'Sign in' }).waitFor(); });
  await step('instructor bank', async () => {
    await page.getByRole('button', { name: 'Create an account' }).click();
    await page.getByLabel('Username').fill('teacher');
    await page.getByLabel('Password', { exact: true }).fill('password123');
    await page.getByLabel('Confirm password').fill('password123');
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.getByRole('link', { name: 'Question bank' }).click();
    await page.getByRole('button', { name: 'PRG-ABS-01' }).click();
    await page.getByRole('heading', { name: 'Validation' }).waitFor();
    await shot('18-bank');
  });
  await step('instructor template generation', async () => {
    await page.goto(BASE + '/bank');
    await page.getByRole('heading', { name: 'Generate from a template' }).waitFor();
    await page.getByRole('button', { name: 'Build and validate' }).click();
    await page.locator('.notice.ok', { hasText: 'Accepted and added to the bank' }).waitFor({ timeout: 60000 });
    await shot('19-template');
  });
  await step('instructor compiler service', async () => {
    await page.getByRole('link', { name: 'Compiler service' }).click();
    await page.getByRole('heading', { name: 'Compiler service', level: 1 }).waitFor();
    await page.getByRole('button', { name: 'Run a health check now' }).click();
    await page.locator('.cstatus.ok').first().waitFor();
    await shot('20-compiler-admin');
  });
  console.log('CONSOLE ERRORS:', JSON.stringify(errors, null, 1));
  await browser.close();
  process.exit(failed || errors.length ? 1 : 0);
})();
