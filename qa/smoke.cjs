const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const url = require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href;

(async () => {
  const browser = await chromium.launch({ channel: process.env.BR_BROWSER || undefined });
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1280, height: 840 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(6000);
    await page.goto(url);
    await page.click('#open-workspace');
    await page.fill('#request', 'Need a website with login. No booking.');
    await page.click('#review-btn');
    await page.waitForSelector('#results:not([hidden])');
    await page.click('[data-tab="requirements"]');
    await page.click('#points button:has-text("Inspect") >> nth=0');
    assert.match(await page.innerText('#evidence-inspector'), /request-1/);
    await page.click('[data-tab="requirements"]');
    await page.click('#points button[id^=edit-] >> nth=0');
    await page.fill('#edit-input', 'Project portal');
    await page.press('#edit-input', 'Enter');
    await page.click('[data-tab="overview"]');
    await page.click('#review-btn');
    await page.click('[data-tab="requirements"]');
    await page.waitForSelector('#points .mine');
    assert.match(await page.innerText('#points'), /User-approved/);
    await page.click('[data-tab="overview"]');
    await page.click('#clear-btn');
    assert.equal(await page.isVisible('#results'), false);
    assert.deepEqual(errors, []);
    console.log('Chrome smoke passed', browser.version());
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
