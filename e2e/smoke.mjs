// End-to-end smoke test (Playwright). Runs the whole evidence -> closure workflow in DEMO MODE through the real UI.
// Usage:  npm run build && npm run e2e         (serves ./dist)   |   DIST=dist-sandbox node e2e/smoke.mjs
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve(process.env.DIST ?? 'dist');
const shots = path.resolve('docs/screenshots');
fs.mkdirSync(shots, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const p = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  const file = fs.existsSync(p) && fs.statSync(p).isFile() ? p : path.join(dist, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(4173, '127.0.0.1', r));
const base = 'http://127.0.0.1:4173/';

const results = [];
const step = async (name, fn) => {
  try { await fn(); results.push([true, name]); console.log('PASS', name); }
  catch (e) { results.push([false, name, String(e.message).split('\n')[0]]); console.log('FAIL', name, '->', String(e.message).split('\n').slice(0, 3).join(' | ')); }
};

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
page.setDefaultTimeout(4000);
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') pageErrors.push('console: ' + m.text()); });
const expectText = async (t, opts) => page.getByText(t, opts).first().waitFor({ timeout: 4000 });
const persona = async (name) => { await page.locator('aside select').selectOption({ label: new RegExp(name).source ? (await page.locator('aside select option').allTextContents()).find((x) => x.includes(name)) : name }); await page.waitForTimeout(150); };
const shot = (n) => page.screenshot({ path: path.join(shots, n), fullPage: false });
const goCaseTab = async (label) => { await page.getByRole('tab', { name: label }).click(); };

await page.goto(base);
await page.evaluate(() => { localStorage.clear(); });
await page.reload();

await step('Landing explains the product and shows DEMO MODE notice', async () => {
  await expectText('From road-safety evidence to accountable action.');
  await expectText('Demo mode: no account needed');
  await expectText('DEMONSTRATION ONLY', { exact: false });
  await shot('01-landing.png');
});

await step('Sign in as Coordinator; Home shows four summary cards and Create Investigation', async () => {
  await page.getByRole('button', { name: /Rohan Mehta/ }).click();
  for (const t of ['Open investigations', 'Actions assigned to me', 'Overdue actions', 'Awaiting verification', 'Actions requiring attention', 'Upcoming deadlines', 'Recent investigations', 'Newly available evidence leads']) await expectText(t);
  await page.getByRole('link', { name: /Create Investigation/ }).first().waitFor();
  await expectText('DEMO MODE');
  await shot('02-home-coordinator.png');
});

await step('Evidence Leads: Nagaland lead shows real values, source and limits', async () => {
  await page.getByRole('link', { name: 'Evidence Leads' }).first().click();
  await expectText('Observed in the data');
  const card = page.locator('article', { hasText: 'Nagaland' }).first();
  await card.getByRole('link', { name: 'View evidence' }).click();
  await expectText('Accidents 746 (2021) -> 129 (2024); deaths 55 -> 62');
  for (const t of ['What was observed', 'Why it deserves examination', 'What this evidence cannot establish', 'Suggested verification', 'Data confidence and validation', 'Supporting source', 'road-accidents-2024-states-road-accidents.csv']) await expectText(t);
  const row = await page.locator('tr', { hasText: '2021' }).first().innerText();
  if (!/746/.test(row) || !/55/.test(row)) throw new Error('2021 row wrong: ' + row);
  await shot('03-lead-detail.png');
});

await step('State indicators: national totals, sortable state table, details and traceable source', async () => {
  await page.goto(base + '#/leads?view=states');
  await expectText('National totals');
  await expectText('487,707', { exact: false });
  await expectText('Ladakh included in Jammu & Kashmir', { exact: false });
  await expectText('national accident and death totals still reconcile', { exact: false });
  await page.getByPlaceholder('Search a state or UT…').fill('Nagaland');
  await page.getByRole('button', { name: 'Details' }).click();
  await expectText('Screening tier:', { exact: false });
  await expectText('-82.7%');
  await expectText('Accidents down, deaths up');
  await page.getByPlaceholder('Search a state or UT…').fill('');
  await page.getByRole('button', { name: /Reported deaths 2024/ }).click();
  const first = await page.locator('table').nth(1).locator('tbody tr').first().innerText();
  if (!first.includes('Uttar Pradesh')) throw new Error('sort by deaths: ' + first.slice(0, 60));
  await shot('15-state-indicators.png');
});

let caseUrl = '';
await step('Create investigation from the lead with owner, deadline and priority reason', async () => {
  await page.goto(base + '#/leads/EL-F09');
  await page.getByRole('button', { name: /Create investigation from this lead/ }).click();
  await expectText('Create investigation');
  await page.getByRole('button', { name: 'Create investigation' }).click(); // empty owner/reason -> validation
  await expectText('Choose who is responsible for this case.');
  await expectText('Reason for the priority is required.');
  await page.locator('main select').filter({ hasText: 'Choose a person' }).selectOption({ label: 'Neha Kapoor (demo) · Action Owner' });
  await page.getByLabel('Reason for this priority').fill('Affects whether state counts can be used.');
  await page.getByRole('button', { name: 'Create investigation' }).click();
  await expectText('INV-2026-0004');
  caseUrl = page.url();
  await expectText('Next step');
  await shot('04-case-created.png');
});

await step('Record a note, an information request, and a finding', async () => {
  await goCaseTab(/3. Findings/);
  await page.getByRole('textbox', { name: /^Note/ }).fill('Asked the state records unit for the registration procedure.');
  await page.getByRole('button', { name: 'Add note' }).click();
  await expectText('Asked the state records unit');
  await page.locator('main select').filter({ hasText: 'Investigation note' }).selectOption('information_request');
  await page.getByRole('textbox', { name: /^Note/ }).fill('Please send the 2021 registration format.');
  await page.getByRole('button', { name: 'Add note' }).click();
  await goCaseTab(/1. Case summary/);
  await expectText('Waiting for information');
  await goCaseTab(/3. Findings/);
  await page.getByRole('textbox', { name: /^Finding/ }).fill('The 2021 registration format is no longer on file in the state office.');
  await page.getByLabel('What it is based on').fill('Phone call with the records unit on the day of this entry.');
  await page.getByRole('button', { name: 'Save finding' }).click();
  await expectText('The 2021 registration format is no longer on file');
});

await step('Form validation: creating an action with empty fields is refused with messages', async () => {
  await goCaseTab(/4. Actions/);
  await page.getByRole('button', { name: '+ Create action' }).click();
  await page.locator('[role=dialog]').getByRole('button', { name: 'Create action' }).click();
  await expectText('Choose who will do this.');
  await expectText('Action title is required');
});

await step('Create a corrective action, assign owner and deadline', async () => {
  await page.getByLabel('Action title').fill('Obtain the written recording procedure');
  await page.getByLabel('What needs to be done').fill('Request the written procedure for 2021 and 2024 from the state unit.');
  await page.locator('[role=dialog] select').first().selectOption({ label: 'Neha Kapoor (demo)' });
  await page.locator('[role=dialog]').getByRole('button', { name: 'Create action' }).click();
  await expectText('ACT-0004');
  await shot('05-action-created.png');
});

await step('Owner cannot see Verify and cannot submit before starting', async () => {
  await persona('Neha Kapoor');
  await page.goto(caseUrl + '?tab=actions');
  const card = page.locator('article', { hasText: 'Obtain the written recording procedure' });
  await card.getByRole('button', { name: 'Start action' }).waitFor();
  if (await card.getByRole('button', { name: /Verify or return/ }).count()) throw new Error('owner sees verify');
  if (await card.getByRole('button', { name: /Submit completion/ }).count()) throw new Error('owner can submit before starting');
});

<<<<<<< HEAD
await step('AUTHORITY: a case-owning Action Owner cannot assign work upward to the Administrator or a Coordinator', async () => {
  await page.goto(caseUrl + '?tab=actions');
  await page.getByRole('button', { name: '+ Create action' }).click(); // she owns this case, so the form is available
  const opts = await page.locator('[role=dialog] select').first().locator('option').allTextContents();
  const has = (n) => opts.some((o) => o.includes(n));
  if (has('Asha Verma')) throw new Error('Administrator is offered as an assignee to an Action Owner');
  if (has('Rohan Mehta')) throw new Error('Coordinator is offered as an assignee to an Action Owner');
  if (has('Meera Nair')) throw new Error('Verifier is offered as an assignee');
  for (const n of ['Neha Kapoor', 'Vikram Rao', 'Imran Qureshi']) if (!has(n)) throw new Error(n + ' (peer) should be assignable; options: ' + opts.join(' | '));
  await page.locator('[role=dialog]').getByRole('button', { name: 'Cancel' }).click();
});

=======
>>>>>>> 8a3d709648c50fa255ca2816351dc93cb88dbec6
await step('Owner starts, then submission without evidence is refused, with evidence it is accepted', async () => {
  const card = page.locator('article', { hasText: 'Obtain the written recording procedure' });
  await card.getByRole('button', { name: 'Start action' }).click();
  await card.getByRole('button', { name: /Submit completion evidence/ }).click();
  const dlg = page.locator('[role=dialog]');
  await dlg.getByRole('button', { name: 'Submit for verification' }).click();
  await expectText('Attach at least one file as evidence');
  await dlg.getByLabel('What was done?').fill('Letter sent and the written procedure received by email.');
  await dlg.locator('input[type=file]').setInputFiles({ name: 'procedure-reply.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 demo evidence') });
  await dlg.getByText('procedure-reply.pdf').first().waitFor();
  await shot('06-submit-modal.png');
  await dlg.getByRole('button', { name: 'Submit for verification' }).click();
  await expectText('Waiting for a verifier');
});

await step('Owner cannot verify own work; case is "Awaiting verification"', async () => {
  const card = page.locator('article', { hasText: 'Obtain the written recording procedure' });
  if (await card.getByRole('button', { name: /Verify or return/ }).count()) throw new Error('owner can verify own work');
  await expectText('As the owner you cannot mark this verified');
  await goCaseTab(/1. Case summary/);
  await expectText('Awaiting verification');
});

await step('Coordinator cannot close the case before verification', async () => {
  await persona('Rohan Mehta');
  await page.goto(caseUrl + '?tab=summary');
  await page.getByRole('button', { name: 'Close case…' }).click();
  await page.getByLabel('Closing note').fill('Trying to close early to test the rule.');
  await page.getByRole('button', { name: 'Close case', exact: true }).click();
  await expectText('not verified yet');
  await page.keyboard.press('Escape');
});

await step('Verifier rejects with a reason (reason required)', async () => {
  await persona('Meera Nair');
  await page.goto(caseUrl + '?tab=actions');
  const card = page.locator('article', { hasText: 'Obtain the written recording procedure' });
  await card.getByRole('button', { name: 'Verify or return' }).click();
  await page.getByLabel('Return for correction.', { exact: false }).first().check().catch(() => {});
  await page.getByText('Return for correction.').first().click();
  await page.getByRole('button', { name: 'Return to owner' }).click();
  await expectText('Reason for returning the work is required');
  await page.getByLabel('Reason for returning').fill('The reply does not include the 2021 format. Attach it.');
  await page.getByRole('button', { name: 'Return to owner' }).click();
  await expectText('Returned for correction');
  await shot('07-returned.png');
});

await step('Owner sees the reason, resubmits corrected evidence', async () => {
  await persona('Neha Kapoor');
  await page.goto(caseUrl + '?tab=actions');
  await expectText('The reply does not include the 2021 format');
  const card = page.locator('article', { hasText: 'Obtain the written recording procedure' });
  await card.getByRole('button', { name: 'Resume work' }).click();
  await card.getByRole('button', { name: /Submit completion evidence/ }).click();
  const dlg = page.locator('[role=dialog]');
  await dlg.getByLabel('What was done?').fill('Attached the 2021 registration format received from the state unit.');
  await dlg.locator('input[type=file]').setInputFiles({ name: 'format-2021.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 format') });
  await dlg.getByText('format-2021.pdf').first().waitFor();
  await dlg.getByRole('button', { name: 'Submit for verification' }).click();
  await expectText('Waiting for a verifier');
});

await step('Verifier verifies; case becomes "Ready to close"', async () => {
  await persona('Meera Nair');
  await page.goto(caseUrl + '?tab=actions');
  const card = page.locator('article', { hasText: 'Obtain the written recording procedure' });
  await card.getByRole('button', { name: 'Verify or return' }).click();
  await page.getByRole('button', { name: 'Verify action' }).click();
  await expectText('Verified', { exact: true });
  await goCaseTab(/1. Case summary/);
  await expectText('Every action is verified. A coordinator or verifier can now close the case.');
});

await step('Coordinator closes the case after verification', async () => {
  await persona('Rohan Mehta');
  await page.goto(caseUrl + '?tab=summary');
  await page.getByRole('button', { name: 'Close case…' }).click();
  await page.getByLabel('Closing note').fill('Recording procedure obtained and verified. Reporting practice question answered.');
  await page.getByRole('button', { name: 'Close case', exact: true }).click();
  await expectText('Completed and verified');
  await shot('08-closed.png');
});

await step('History shows every important change in order, with actors', async () => {
  await goCaseTab(/5. History/);
  for (const t of ['created from evidence lead EL-F09', 'Finding recorded', 'Action ACT-0004 created', 'submitted for verification', 'returned for correction', 'verified', 'Case closed']) await expectText(t, { exact: false });
  await shot('09-history.png');
});

await step('Printable report opens with demo marking, evidence and verification', async () => {
  await page.goto(caseUrl + '/print');
  await expectText('DEMONSTRATION ONLY', { exact: false });
  await expectText('Independent verification recorded.');
  await expectText('Interpretation (hypothesis)');
  await shot('10-print-report.png');
  const pdf = await page.pdf({ format: 'A4' });
  if (pdf.length < 5000) throw new Error('pdf too small');
});

await step('CSV export of investigation register and action list', async () => {
  await page.goto(base + '#/investigations');
  const [d1] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Export register/ }).click()]);
  const t1 = fs.readFileSync(await d1.path(), 'utf8');
  if (!t1.includes('INV-2026-0004') || !t1.includes('DEMONSTRATION ONLY')) throw new Error('register csv content');
  await page.getByRole('tab', { name: 'Actions' }).click();
  const [d2] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Export actions/ }).click()]);
  const t2 = fs.readFileSync(await d2.path(), 'utf8');
  if (!t2.includes('ACT-0004') || !t2.includes('Verified')) throw new Error('actions csv content');
});

await step('Data survives a page refresh', async () => {
  await page.goto(base + '#/investigations');
  await page.reload();
  await expectText('Obtain', { exact: false }).catch(() => {});
  await page.getByRole('tab', { name: 'Cases' }).click();
  await expectText('Verify: Reported accidents in Nagaland');
  await expectText('Closed');
});

await step('Sites: inspector registers a site WITHOUT coordinates; stays unverified; no black spot', async () => {
  await persona('Imran Qureshi');
  await page.getByRole('link', { name: 'Sites & Field Reports' }).first().click();
  await expectText('not a certified Road Safety Audit', { exact: false });
  await page.getByRole('link', { name: /Register a site/ }).first().click();
  await page.getByRole('button', { name: 'Register site' }).click();
  await expectText('Site name is required');
  await page.getByLabel('Site name').fill('Footbridge approach at the bus stand');
  await page.getByLabel('Latitude (if known)').fill('73.9'); await page.getByLabel('Longitude (if known)').fill('15.4');
  await page.getByRole('button', { name: 'Register site' }).click();
  await expectText('outside India');
  await page.getByLabel('Latitude (if known)').fill(''); await page.getByLabel('Longitude (if known)').fill('');
  await page.locator('main select').selectOption('Goa');
  await page.getByRole('button', { name: 'Register site' }).click();
  await expectText('No coordinates recorded', { exact: false });
  await expectText('not designated', { exact: false });
  await shot('11-site.png');
});

await step('Sites: file a field report with checklist; shown as observation, not an audit', async () => {
  await page.getByRole('link', { name: 'File a field report' }).first().click();
  await page.getByRole('button', { name: 'Save field report' }).click();
  await expectText('Choose the type of concern.');
  await page.locator('main select').first().selectOption('lighting');
  await page.getByLabel('What did you observe?').fill('Street lights on the approach are not working after dark.');
  await page.getByLabel('Proposed corrective measures').fill('Repair the two lights nearest to the stairs.');
  await page.locator('input[type=file]').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from('89504e470d0a1a0a', 'hex') });
  await page.getByRole('button', { name: 'Save field report' }).click();
  await expectText('Field report: Lighting');
  globalThis.reportUrl = page.url();
  await expectText('Field observation');
  await expectText('photo.png');
  await shot('12-report.png');
});

await step('Coordinator turns the field report into an investigation (location not invented)', async () => {
  await persona('Rohan Mehta');
  await page.goto(globalThis.reportUrl);
  await page.getByRole('link', { name: /Create investigation from this report/ }).click();
  await expectText('Linked to site');
  await page.locator('main select').filter({ hasText: 'Choose a person' }).selectOption({ label: 'Imran Qureshi (demo) · Field Inspector' });
  await page.getByRole('textbox', { name: /^Investigation question/ }).fill('Can the lighting be repaired under the existing maintenance contract?');
  await page.getByRole('textbox', { name: /^Why further verification/ }).fill('The inspector observed dark approaches; a check is needed before choosing a fix.');
  await page.getByLabel('Reason for this priority').fill('Pedestrians use the approach after dark.');
  await page.getByRole('button', { name: 'Create investigation' }).click();
  await expectText('INV-2026-0005');
});

await step('Black-spot designation is refused without an official document', async () => {
  await page.goto(base + '#/sites');
  await page.getByRole('link', { name: 'Open site' }).first().click();
  const btn = page.getByRole('button', { name: /Record an official designation/ });
  await btn.click();
  await page.getByLabel('Official reference').fill('State notification 12/2026');
  await page.getByRole('button', { name: 'Record designation' }).click();
  await expectText('Upload and select the official supporting document.');
  await page.keyboard.press('Escape');
});

await step('Permissions: Action Owner cannot see Create Investigation or unrelated cases', async () => {
  await persona('Vikram Rao');
  await page.goto(base + '#/');
  if (await page.getByRole('link', { name: /\+ Create Investigation/ }).count()) throw new Error('owner sees create');
  await page.goto(base + '#/investigations/new');
  await expectText('You cannot create investigations');
});

await step('Mobile layout: bottom navigation with four sections, no horizontal scroll', async () => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(base + '#/');
  const nav = page.locator('nav[aria-label=Main]').last();
  const n = await nav.getByRole('link').count();
  if (n !== 4) throw new Error('nav links ' + n);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 2) throw new Error('horizontal overflow ' + overflow);
  await shot('13-mobile-home.png');
  await page.getByRole('link', { name: /Investigations/ }).last().click();
  const o2 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (o2 > 2) throw new Error('horizontal overflow on list ' + o2);
  await page.setViewportSize({ width: 1280, height: 900 });
});

await step('Demo data can be cleared to an empty desk with meaningful empty states', async () => {
  await persona('Rohan Mehta');
  await page.getByRole('button', { name: 'Demo data' }).click();
  await page.getByRole('button', { name: /Clear everything/ }).click();
  await expectText('No investigations yet');
  await expectText('Nothing needs your attention right now');
  await shot('14-empty-home.png');
});

await step('No uncaught page errors or console errors during the run', async () => {
  if (pageErrors.length) throw new Error(pageErrors.slice(0, 3).join(' || '));
});

await browser.close(); server.close();
const failed = results.filter((r) => !r[0]);
console.log(`\n${results.length - failed.length}/${results.length} steps passed`);
if (failed.length) { console.log(failed.map((f) => ` - ${f[1]}: ${f[2]}`).join('\n')); process.exit(1); }
