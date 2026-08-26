// Headless audit: visits every route, captures console errors + page crashes,
// and exercises key interactive flows (login, booking, admin actions).
import puppeteer from 'puppeteer-core';

const BASE = 'http://localhost:5173';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const ROUTES = ['/', '/scan', '/features', '/pricing', '/providers', '/contact', '/about', '/services',
  '/enterprises', '/testimonials', '/resources', '/help', '/careers', '/privacy', '/terms',
  '/hipaa', '/gdpr', '/login', '/register', '/forgot-password', '/nope-404'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });

const issues = [];
page.on('console', (m) => { if (['error'].includes(m.type())) issues.push(`[console.${m.type()}] ${page.url()} :: ${m.text()}`); });
page.on('pageerror', (e) => issues.push(`[pageerror] ${page.url()} :: ${e.message}`));
page.on('requestfailed', (r) => issues.push(`[requestfailed] ${r.url()} :: ${r.failure()?.errorText}`));

const clickByText = async (text, tag = 'a,button') => {
  const ok = await page.evaluate((t, tg) => {
    const els = [...document.querySelectorAll(tg)];
    const norm = (b) => (b.textContent + ' ' + (b.getAttribute('aria-label') || '')).trim().toLowerCase();
    const el = els.find((b) => norm(b) === t) || els.find((b) => norm(b).includes(t));
    if (el) { el.click(); return true; }
    return false;
  }, text.toLowerCase(), tag);
  if (!ok) issues.push(`[flow] could not find ${tag} "${text}" on ${page.url()}`);
  return ok;
};

try {
  // 1. Static routes
  for (const r of ROUTES) {
    await page.goto(BASE + r, { waitUntil: 'networkidle0' });
    await sleep(250);
    const h1 = await page.$eval('h1', (h) => h.textContent).catch(() => '(NO H1 — page failed to render?)');
    console.log(`OK  ${r.padEnd(20)} → ${h1.slice(0, 60)}`);
  }

  // 2. Login flow (patient)
  await page.goto(BASE + '/patients', { waitUntil: 'networkidle0' }); // should redirect to /login
  await sleep(300);
  console.log('RBAC redirect →', new URL(page.url()).pathname);
  await page.type('#li-email', 'alex@example.com');
  await page.type('#li-pass', 'secret123');
  await page.evaluate(() => document.querySelector('form button[type="submit"]').click());
  await sleep(1000);
  console.log('After login →', new URL(page.url()).pathname, '| h1:', await page.$eval('h1', (h) => h.textContent));

  // 3. Portal tabs
  for (const t of ['Book appointment', 'Health records', 'Prescriptions', 'Profile']) {
    await clickByText(t);
    await sleep(350);
    console.log(`Portal tab "${t}" →`, await page.$eval('h1', (h) => h.textContent));
  }

  // 4. Booking flow end-to-end
  await clickByText('Book appointment');
  await sleep(300);
  await page.evaluate(() => [...document.querySelectorAll('.slot')][0]?.click());
  await clickByText('confirm booking');
  await sleep(1200);
  console.log('Booking result toast:', await page.$$eval('.toast', (ts) => ts.map((t) => t.textContent)).catch(() => []));

  // 5. Appointments CRUD
  await page.goto(BASE + '/appointments', { waitUntil: 'networkidle0' });
  await sleep(400);
  const cardsBefore = (await page.$$('.apptCard')).length;
  await clickByText('reschedule');
  await sleep(300);
  await page.evaluate(() => document.querySelectorAll('.modalPanel .slot')[1]?.click());
  await page.evaluate(() => [...document.querySelectorAll('.modalPanel .button')].find((b) => b.textContent.includes('Confirm'))?.click());
  await sleep(1000);
  await clickByText('cancel');
  await sleep(300);
  await clickByText('yes, cancel it');
  await sleep(900);
  const cardsAfter = (await page.$$('.apptCard')).length;
  console.log(`Appointments CRUD: reschedule+cancel done (cards visible now: ${cardsAfter})`);

  // 6. Providers directory + detail modal
  await page.goto(BASE + '/providers', { waitUntil: 'networkidle0' });
  await sleep(300);
  await page.type('#prov-q', 'chen');
  await sleep(300);
  console.log('Provider search results:', await page.$$eval('.providerCard', (c) => c.length));
  await page.evaluate(() => document.querySelector('#prov-q').value = '');
  await clickByText('view & book');
  await sleep(500);
  console.log('Provider modal open:', !!(await page.$('.modalPanel')));
  await page.keyboard.press('Escape');
  await sleep(200);

  // 7. Pricing checkout
  await page.goto(BASE + '/pricing', { waitUntil: 'networkidle0' });
  await sleep(300);
  const popularBtns = await page.evaluate(() => {
    const card = [...document.querySelectorAll('.priceCard')].find((c) => c.className.includes('popular'));
    card.querySelector('button').click();
    return true;
  });
  await sleep(300);
  await page.type('#checkout-email', 'buyer@clinic.com');
  await clickByText('pay $');
  await sleep(1600);
  console.log('Checkout success view:', !!(await page.$('.successBox')));
  await page.keyboard.press('Escape');

  // 8. Admin flows
  await page.goto(BASE + '/admin', { waitUntil: 'networkidle0' });
  await sleep(300);
  console.log('Admin as patient → denial screen:', !!(await page.$('.notFound')));
  await clickByText('switch account');
  await sleep(300);
  await clickByText('continue as admin');
  await sleep(900);
  console.log('Admin login lands on →', new URL(page.url()).pathname);
  for (const t of ['Screenings', 'Users', 'Appointments', 'Revenue', 'Content']) {
    await clickByText(t, 'aside button');
    await sleep(350);
    console.log(`Admin tab "${t}" rendered:`, (await page.$$('.dashPanel, .tableWrap, .apptList')).length > 0);
  }
  // screenings tab shows trend/chart + CSV export button
  await clickByText('screenings', 'aside button');
  await sleep(450);
  await sleep(300);
  const dbg = await page.evaluate(() => ({
    rows: document.querySelectorAll('.dashPanel .row').length,
    exports: [...document.querySelectorAll('button')].filter(b => b.textContent.includes('Export CSV')).length,
  }));
  console.log('Admin screenings analytics:', !!(await page.$('.barChart')), '| recent rows:', dbg.rows, '| export btn:', dbg.exports > 0);
  await clickByText('content', 'aside button');
  await sleep(350);

  // publish an announcement
  await page.type('#cms-banner', 'Flu shots available — book this week!');
  await clickByText('publish');
  await sleep(1000);
  console.log('Banner live:', await page.$eval('.banner span', (b) => b.textContent).catch(() => 'NOT FOUND'));

  // 9. Contact form validation + chat
  await page.goto(BASE + '/contact', { waitUntil: 'networkidle0' });
  await sleep(300);
  await clickByText('send message');
  await sleep(200);
  console.log('Contact validation errors shown:', (await page.$$('.fieldError')).length);
  await page.type('#ct-name', 'Test User');
  await page.type('#ct-email', 't@e.com');
  await page.type('#ct-msg', 'This is a sufficiently long test message.');
  await clickByText('send message');
  await sleep(1300);
  console.log('Contact success:', !!(await page.$('.successBox')));
  await clickByText('open live chat');
  await sleep(300);
  await page.type('.chatInput input', 'how much does it cost?');
  await page.keyboard.press('Enter');
  await sleep(1200);
  const bubbles = await page.$$eval('.chatBubble', (b) => b.map((x) => x.textContent));
  console.log('Chat bot replied:', bubbles[bubbles.length - 1]?.slice(0, 50));

  // 10. Flagship: anemia scan end-to-end via sample image
  await page.goto(BASE + '/scan', { waitUntil: 'networkidle0' });
  await sleep(300);
  await clickByText('try sample image');
  await sleep(400);
  await clickByText('analyze image');
  await sleep(2200);
  const hb = await page.$eval('.hbNumber', (el) => el.textContent).catch(() => null);
  console.log('Anemia scan result:', hb, '| band badge:', !!(await page.$('.resultCard .badge')));
  await clickByText('download report');
  await sleep(400);
  console.log('Report download triggered');

  // 11. Dark mode toggle
  await clickByText('switch to dark theme', 'header button');
  await sleep(300);
  console.log('Dark class applied:', await page.$eval('.app', (a) => a.className.includes('dark')));
} catch (e) {
  issues.push(`[fatal] ${e.message}`);
}

console.log('\n════════ ISSUES FOUND ════════');
if (!issues.length) console.log('NONE ✔');
else [...new Set(issues)].forEach((i) => console.log(i));
await browser.close();
process.exit(issues.length ? 1 : 0);
