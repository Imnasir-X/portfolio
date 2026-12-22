#!/usr/bin/env node
/*
 * Opens the site the way GitHub Pages serves it (under /portfolio/) on a laptop
 * and a phone size, walks the whole wall and presses the things that can be
 * pressed. Fails on a script error, a missing file or sideways overflow.
 *
 *   npx playwright install chromium   # once
 *   npm run test:smoke                # CHROMIUM_PATH=... uses another Chromium
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.join(import.meta.dirname, '..'), BASE = '/portfolio/';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.pdf': 'application/pdf' };
const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  const file = path.normalize(path.join(ROOT, decodeURIComponent(pathname.slice(BASE.length)) || 'index.html'));
  if (!pathname.startsWith(BASE) || !file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const failures = [];
const expect = (ok, what) => { if (!ok) failures.push(what); };

const sizes = [{ name: 'laptop', viewport: { width: 1280, height: 720 } }, { name: 'phone', viewport: { width: 390, height: 700 }, hasTouch: true }];
for (const { name, ...size } of sizes) for (const reducedMotion of ['no-preference', 'reduce']) {
  const label = `${name}, ${reducedMotion === 'reduce' ? 'still' : 'moving'}`;
  const page = await browser.newPage({ ...size, reducedMotion });
  page.on('pageerror', (e) => failures.push(`${label}: ${e.message}`));
  page.on('response', (r) => { if (r.url().startsWith(origin) && r.status() >= 400) failures.push(`${label}: HTTP ${r.status()} ${r.url()}`); });
  await page.goto(`${origin}${BASE}?tier=0`, { waitUntil: 'load' });
  await page.waitForFunction(() => document.documentElement.classList.contains('flat') || document.querySelector('#wall').dataset.on, null, { timeout: 60000 });
  const click = (s) => page.$eval(s, (e) => e.click()), text = (s) => page.$eval(s, (e) => e.textContent);
  for (let y = 0, end = await page.evaluate(() => document.documentElement.scrollHeight); y < end; y += 1500) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(60); }
  await click('[data-pick="0"]'); expect(/Dead end/.test(await text('#agent-out')), `${label}: the left button should be the dead end`);
  await click('[data-o="2"]'); expect(/3\.9/.test(await text('#school-out')), `${label}: the friction question should accept গ`);
  await click('[data-step="pieces,50"]'); expect(/১১,৪০০/.test(await text('#pay')), `${label}: 950 pieces at 12 taka should be ১১,৪০০`);
  await click('[data-ask="2"]'); expect(/doesn't say/.test(await text('#ask-out')), `${label}: the story should not answer what it doesn't say`);
  await page.fill('#amount', '12500'); expect(/বারো হাজার পাঁচ শত টাকা মাত্র/.test(await text('#answer')), `${label}: 12500 should be written out`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${label}: sideways overflow`);
  await page.close();
}
await browser.close(); server.close();
if (failures.length) { console.error([...new Set(failures)].join('\n')); process.exit(1); }
console.log('OK: laptop and phone, moving and still.');
