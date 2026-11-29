// Gravity Yard playtest + screenshots: opens the game in real Chrome,
// checks for console/page errors, exercises tools, and captures 3 shots.
// 1-start.jpg — tower + bridge + dominoes + toolbar (cover).
// 2-play.jpg  — challenge tower mid-collapse after a bomb (explosion).
// 3-end.jpg   — yard after the collapse, gold crates scored in the zone.
// Usage: node shots.mjs  (serve.ts must be running on :8080)

import { chromium } from '/home/hatch/.npm/_npx/f0a362733743bae2/node_modules/playwright/index.mjs';

const errors = [];
const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome',
  args: ['--no-sandbox', '--disable-gpu', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('requestfailed', (r) => errors.push('reqfail: ' + r.url()));

// 1. Cover: full yard, tower + bridge + dominoes, toolbar on top.
await page.goto('http://localhost:8080/?shot=start&seed=7', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
await page.screenshot({ path: 'screenshots/1-start.jpg', type: 'jpeg', quality: 82 });
console.log('SHOT1 state', JSON.stringify(await page.evaluate(() => window.__yard.state())));

// 2. Mid-collapse: challenge tower, bomb goes off at 1.1s, shoot at ~2.2s.
await page.goto('http://localhost:8080/?shot=play&seed=7', { waitUntil: 'networkidle' });
await page.waitForTimeout(1700);
await page.screenshot({ path: 'screenshots/2-play.jpg', type: 'jpeg', quality: 82 });
console.log('SHOT2 state', JSON.stringify(await page.evaluate(() => window.__yard.state())));

// 3. Aftermath: scattered yard, gold crates in the zone, score shown.
await page.goto('http://localhost:8080/?shot=end&seed=7', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
await page.screenshot({ path: 'screenshots/3-end.jpg', type: 'jpeg', quality: 82 });
console.log('SHOT3 state', JSON.stringify(await page.evaluate(() => window.__yard.state())));

// 4. Interactivity check on the plain game: spawn, grab, flip gravity.
await page.goto('http://localhost:8080/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
await page.mouse.click(640, 300); // spawn a ball
await page.mouse.click(200, 200); // spawn another
await page.keyboard.press('7'); // bomb tool
await page.mouse.click(420, 500); // detonate near the tower
await page.keyboard.press(' '); // flip gravity
await page.waitForTimeout(1500);
const live = await page.evaluate(() => window.__yard.state());
console.log('LIVE state', JSON.stringify(live));
await page.keyboard.press(' '); // flip back

console.log('ERRORS', errors.length ? errors.join('\n') : 'none');
await browser.close();
