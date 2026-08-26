import puppeteer from 'puppeteer-core';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 900 });
// replicate: login as patient -> appointments cancel -> providers -> pricing checkout -> admin
await p.goto('http://localhost:5173/patients', { waitUntil: 'networkidle0' }); await sleep(300);
await p.type('#li-email', 'alex@example.com');
await p.type('#li-pass', 'secret123');
await p.evaluate(() => document.querySelector('form button[type=submit]')?.click()); await sleep(1000);
await p.goto('http://localhost:5173/pricing', { waitUntil: 'networkidle0' }); await sleep(300);
await p.evaluate(() => [...document.querySelectorAll('.priceCard')].find(c=>c.className.includes('popular'))?.querySelector('button').click()); await sleep(300);
await p.type('#checkout-email', 'buyer@clinic.com');
await p.evaluate(() => [...document.querySelectorAll('.modalPanel button')].find(x=>x.textContent.includes('Pay $'))?.click()); await sleep(1500);
await p.keyboard.press('Escape'); await sleep(300);
await p.goto('http://localhost:5173/admin', { waitUntil: 'networkidle0' }); await sleep(400);
console.log('denial screen:', !!(await p.$('.notFound')));
// switch to admin role like audit does
await p.evaluate(() => [...document.querySelectorAll('a,button')].find(x => x.textContent.trim().toLowerCase() === 'switch account')?.click()); await sleep(500);
await p.evaluate(() => [...document.querySelectorAll('button')].find(x => x.textContent.toLowerCase().includes('continue as admin'))?.click()); await sleep(1200);
console.log('url:', p.url());
await p.evaluate(() => [...document.querySelectorAll('aside button')].find(x => x.textContent.trim().toLowerCase() === 'screenings')?.click()); await sleep(450);
const info = await p.evaluate(() => ({
  h1: document.querySelector('h1')?.textContent,
  allButtons: [...document.querySelectorAll('button')].map(b=>b.textContent.trim()).filter(t=>t.toLowerCase().includes('export')),
  screeningRows: document.querySelectorAll('.dashPanel .row').length,
}));
console.log(JSON.stringify(info, null, 1));
await b.close();
