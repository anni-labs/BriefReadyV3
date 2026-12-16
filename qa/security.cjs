const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { AxeBuilder } = require('@axe-core/playwright');

(async () => {
  const browser = await chromium.launch({ channel: process.env.BR_BROWSER || undefined });
  try {
    const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 840 } });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(6500);

    let requests = [], mode = 'normal', release;
    await ctx.route('**/*', async route => {
      const req = route.request(), url = new URL(req.url());
      if (url.hostname === 'local.invalid') {
        const file = url.pathname.slice(1);
        if (file === 'config.js') return route.fulfill({ contentType: 'text/javascript', body: "BR.CONFIG={workerUrl:'https://mock.invalid/'};" });
        if (/^(?:fonts\/|vendor\/)?[\w.-]+$/.test(file) && fs.existsSync(file)) {
          const ext = file.split('.').at(-1);
          const ct = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', svg: 'image/svg+xml' }[ext];
          return route.fulfill({ contentType: ct, path: file });
        }
        return route.fulfill({ status: 204 });
      }
      if (url.hostname !== 'mock.invalid') return route.abort();
      const headers = { 'Access-Control-Allow-Origin': 'https://local.invalid', 'Access-Control-Allow-Headers': 'content-type' };
      if (req.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 });
      if (req.method() === 'GET') return route.fulfill({ headers, json: { ok: true, configured: true, challenge: false } });
      requests.push(req.postData());
      if (mode === 'delayed') await new Promise(r => release = r);
      if (mode === 'offline') return route.abort();
      if (mode === 'bad') return route.fulfill({ headers, body: '{' });
      if (mode === 'quota') return route.fulfill({ headers, status: 429, json: { ok: false, error: 'daily_quota' } });
      const points = [
        { clause: 1, category: 'deliverable', meaning: 'Website', quote: 'website' },
        { clause: 1, category: 'deliverable', meaning: 'Website with unlimited revisions', quote: 'website', status: 'confirmed' },
        { clause: 1, category: 'feature', meaning: '<img src=x onerror=alert(1)>', quote: 'bogus' }
      ];
      await route.fulfill({ headers, json: { ok: true, reply: JSON.stringify({ points }), model: 'synthetic' } }).catch(() => {});
    });

    await page.goto('https://local.invalid/index.html');
    // Audit Landing page WCAG dark 1440 before entering workspace
    await page.setViewportSize({ width: 1440, height: 900 });
    let axeLand = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    assert.equal(axeLand.violations.length, 0, 'Landing axe: ' + JSON.stringify(axeLand.violations.map(v => v.id)));

    await page.setViewportSize({ width: 1280, height: 840 });
    await page.click('#open-workspace');

    // Genuine Worker health verification via GET
    await page.click('[data-tab="settings"]');
    await page.click('#check-ai-health');
    await page.waitForFunction(() => /Worker verified/i.test(document.getElementById('ws-ai-pill')?.textContent || ''));
    assert.match(await page.innerText('#ws-ai-pill'), /Worker verified/i);

    await page.click('[data-tab="overview"]');
    await page.fill('#request', 'Need a website. PrivateName. user@example.org. Password: fake-test.');
    await page.click('[data-tab="settings"]');
    await page.check('#use-ai');
    await page.check('#consent');
    await page.fill('#sensitive', 'PrivateName');
    assert.equal(await page.isChecked('#consent'), false);

    await page.click('[data-tab="overview"]');
    await page.click('#review-btn');
    assert.equal(requests.length, 0);

    await page.click('[data-tab="settings"]');
    const exact = await page.textContent('#payload');
    assert.doesNotMatch(exact, /PrivateName|example.org|fake-test/);

    const submit = async () => {
      await page.click('[data-tab="settings"]');
      await page.check('#consent');
      await page.click('[data-tab="overview"]');
      await page.click('#review-btn');
      await page.waitForSelector('#review-btn:enabled');
    };
    await submit();
    assert.equal(exact, requests[0]);
    await page.click('[data-tab="settings"]');
    assert.equal(await page.isChecked('#consent'), false);
    await page.click('[data-tab="requirements"]');
    assert.equal(await page.locator('#checker img').count(), 0);
    assert.match(await page.innerText('#points'), /Both/);
    assert.match(await page.innerText('#points .status-unclear'), /unlimited revisions/);
    console.log('Payload, consent, synthetic hybrid and escaping passed');

    for (const [caseName, expected] of [['bad', /format/], ['quota', /quota/], ['offline', /reached/]]) {
      mode = caseName;
      await submit();
      assert.match(await page.innerText('#notice'), expected);
      await page.click('[data-tab="requirements"]');
      assert.match(await page.innerText('#points'), /Website/);
    }

    mode = 'delayed';
    await page.click('[data-tab="settings"]');
    await page.check('#consent');
    await page.click('[data-tab="overview"]');
    await page.click('#review-btn');
    await page.waitForFunction(() => document.querySelector('#review-btn').disabled);
    await page.click('#clear-btn');
    release?.();
    await page.waitForTimeout(250);
    assert.equal(await page.isVisible('#results'), false);
    assert.equal(await page.evaluate(() => localStorage.getItem('briefready.v7')), null);
    assert.deepEqual(errors, []);
    console.log('Invalid JSON, quota, offline and clear-during-request passed');

    await page.click('#judge');
    await page.waitForSelector('#guide');
    for (const width of [1280, 375]) {
      await page.setViewportSize({ width, height: 840 });
      if (width === 375) {
        await page.click('#ws-theme-btn');
        await page.waitForTimeout(300);
      }
      const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      assert.equal(audit.violations.length, 0, JSON.stringify(audit.violations.map(v => v.id)));
      console.log('axe', width, audit.violations.length, 'violations');
    }
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
