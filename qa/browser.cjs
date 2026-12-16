const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');

const out = process.env.BR_OUTPUT;
const server = http.createServer((req, res) => {
  const match = /^\/briefready\/((?:fonts\/|vendor\/)?[\w.-]+\.(html|js|css|woff2|svg))$/.exec(req.url);
  if (!match || !fs.existsSync(match[1])) return res.writeHead(404).end();
  res.setHeader('content-type', ({
    html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', svg: 'image/svg+xml'
  })[match[1].split('.').at(-1)]);
  fs.createReadStream(match[1]).pipe(res);
});

async function verify(bytes, label) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdf = await pdfjs.getDocument({
    data: Uint8Array.from(bytes),
    standardFontDataUrl: path.resolve('node_modules/pdfjs-dist/standard_fonts') + '/'
  }).promise;
  let all = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i), view = page.getViewport({ scale: 1 });
    assert(Math.abs(view.width - 595.28) < .1 && Math.abs(view.height - 841.89) < .1);
    const text = await page.getTextContent();
    const content = text.items.map(t => t.str).join(' ');
    assert(content.includes('Page ' + i + ' / ' + pdf.numPages));
    all += content;
    for (const t of text.items) {
      assert(t.transform[4] + t.width < view.width - 34 && t.transform[5] > 20 && t.transform[5] < 810, 'overflow ' + t.str);
    }
    if (out && i <= 2) {
      const canvas = require('@napi-rs/canvas').createCanvas(596, 842);
      await page.render({ canvasContext: canvas.getContext('2d'), viewport: view }).promise;
      fs.writeFileSync(path.join(out, label + i + '.png'), canvas.toBuffer('image/png'));
    }
  }
  assert(pdf.numPages >= 2);
  assert.match(all, /Confirmed requirements and supporting evidence/);
  assert.match(all, /Approved acceptance criteria/);
  if (label === 'demo') {
    assert.match(all, /12000/);
    assert.match(all, /Approved locally/);
    assert.match(all, /reply-\d+/);
  }
  if (label === 'long') {
    assert.match(all, /LASTSENTINEL/);
    assert.match(all, /missing information/i);
  }
  if (out) fs.writeFileSync(path.join(out, label + '.pdf'), bytes);
  console.log('PDF', label, pdf.numPages, 'A4 pages, bounds checked');
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/briefready/';
  const b = await chromium.launch({ channel: process.env.BR_BROWSER || undefined });
  try {
    const ctx = await b.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 860 } });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.setDefaultTimeout(7000);

    const click = s => page.locator(s).first().click();
    const tab = async name => {
      const btn = page.locator('[data-tab="' + name + '"]').first();
      if ((await btn.getAttribute('aria-current')) === 'page') return;
      if (await page.evaluate(() => window.innerWidth <= 960 && !document.getElementById('ws-sidebar').classList.contains('open'))) {
        await click('#ws-menu-btn');
      }
      await btn.click();
    };
    const text = s => page.locator(s).innerText();
    const shot = async id => { if (out) await page.screenshot({ path: path.join(out, id + '.png') }); };

    await page.goto(base + 'index.html');
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.textContent('#live-checks'), '509/509');
    assert.equal(await page.textContent('#live-complete'), '42/42');
    const fonts = await page.evaluate(() => Array.from(document.fonts, f => [f.family.replaceAll('"', ''), f.status]));
    for (const name of ['Inter', 'Instrument Serif', 'Unbounded', 'JetBrains Mono']) {
      assert(fonts.some(f => f[0] === name && f[1] === 'loaded'), name + ' failed to load');
    }

    // Enter workspace via Judge Demo CTA
    await click('#hero-demo');
    await page.waitForSelector('#guide');
    assert.match(page.url(), /#\/workspace\/overview/);
    await shot('desktop');
    assert.equal(await text('#percent'), '63%');
    assert.match(await text('#next-action-title'), /clarification question/i);

    // Requirements filtering, sorting & density
    await tab('requirements');
    const initialCount = await page.locator('#points .point').count();
    assert(initialCount >= 5);
    await page.fill('#req-search', 'booking');
    assert.equal(await page.locator('#points .point').count(), 2);
    await page.fill('#req-search', 'contact page');
    assert.equal(await page.locator('#points .point').count(), 1);
    await page.fill('#req-search', '');
    await page.click('#req-density-btn');
    assert(await page.locator('#points .point.compact').count() > 0);

    // Clarification: verify invalid answers do NOT increase readiness
    await tab('clarify');
    await click('#snapshot');
    await page.fill('#reply', '1: 15 March, 2: 31 February, 3: I do not know');
    await click('#preview');
    assert.match(await text('#proposals'), /Invalid \/ Uncertain/);
    assert.equal(await page.locator('#proposals input[type=checkbox]:enabled').count(),0,'unclear answers are disabled');
    await click('#apply');
    await tab('overview');
    assert.equal(await text('#percent'), '63%');

    // Valid answers -> 100% readiness
    await tab('clarify');
    await click('#snapshot');
    await page.fill('#reply', '1: Rs 12000, 2: 15 March, 3A');
    await click('#preview');
    for (const c of await page.locator('#proposals input[type=checkbox]').all()) await c.check();
    await click('#apply');
    await tab('overview');
    assert.equal(await text('#percent'), '100%');

    await tab('requirements');
    assert.match(await text('#points'), /Client Reply/);

    // Scope grouped checklist & collapsed N/A
    await tab('scope');
    assert(await page.locator('.scope-group').count() >= 4);
    assert.equal(await page.isVisible('#na-details .checklist'), false);

    // Criteria + Final Brief Document Preview + Approval + Export PDF
    await tab('criteria');
    await click('#tests-list button:has-text("Approve criterion")');
    await tab('brief');
    assert.match(await text('#doc-preview'), /Studio booking website/i);
    await click('#approve');
    await page.reload();
    await page.waitForSelector('#doc-preview');
    assert.match(await text('#approval-status'), /Approved locally/);

    await tab('export');
    const [download] = await Promise.all([page.waitForEvent('download'), click('#pdf')]);
    await verify(fs.readFileSync(await download.path()), 'demo');

    // Visual Scope Changes: explicit removal, addition, renegotiation
    await tab('changes');
    await page.fill('#change', 'Remove booking. Add payments. Budget Rs 18000. Deliver by 30 April.');
    await click('#check-change');
    assert.match(await text('#delta'), /Proposed removal/i);
    assert.match(await text('#delta'), /Renegotiation/i);

    // Chronological Version History + Restore Confirmation + Undo
    await tab('history');
    assert(await page.locator('#history-timeline .tl-item').count() >= 2);
    await page.selectOption('#version', '0');
    await click('#restore');
    await page.waitForSelector('#confirm-dialog[open]');
    await click('#confirm-ok');
    await tab('overview');
    assert.equal(await text('#percent'), '63%');
    await tab('history');
    await click('#undo-restore');
    await tab('overview');
    assert.equal(await text('#percent'), '100%');
    await tab('history');
    await page.selectOption('#version', '0');
    await click('#restore');
    await click('#confirm-ok');
    await tab('overview');
    assert.equal(await text('#percent'), '63%');

    // Multiple clarification rounds
    await tab('clarify');
    await click('#snapshot');
    await page.fill('#reply', 'Budget Rs 9500.');
    await click('#preview');
    await page.locator('#proposals input').first().check();
    await click('#apply');
    await tab('overview');
    assert.equal(await text('#percent'), '75%');
    await tab('clarify');
    await click('#snapshot');
    await page.fill('#reply', '20 March tak.');
    await click('#preview');
    await page.locator('#proposals input').first().check();
    await click('#apply');
    await tab('overview');
    assert.equal(await text('#percent'), '88%');
    console.log('Approval, comparison, restore confirm, undo, multiple rounds passed');

    // Private session + draft recovery + XSS safety
    await tab('settings');
    await page.uncheck('#remember');
    await tab('overview');
    await click('#clear-btn');
    const review = async t => {
      await tab('overview');
      await page.fill('#request', t);
      await click('#review-btn');
      await page.waitForSelector('#results:not([hidden])');
    };
    await review('PrivateAlpha mobile app. <img src=x onerror=alert(1)> Admin login chahiye. No payment.');
    await tab('evidence');
    assert.equal(await page.locator('#request-view img').count(), 0);
    assert.doesNotMatch(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage])), /PrivateAlpha|briefready.v7/);
    await page.reload();
    await tab('overview');
    assert.equal(await page.inputValue('#request'), '');

    await tab('settings');
    await page.check('#remember');
    await page.evaluate(() => localStorage.setItem('briefready.v7', '{broken'));
    await page.reload();
    await tab('settings');
    assert.match(await text('#storage-message'), /unreadable/);

    await review('Online store. Budget 5000. Budget 7000. Deadline by Friday. Deadline by Monday. No booking.');
    await tab('scope');
    assert.match(await text('#blockers'), /critical\/high open decisions/i);
    await page.reload();
    await tab('overview');
    await page.waitForSelector('#results:not([hidden])');
    assert.match(await page.inputValue('#request'), /Online store/);

    // Responsive across 1440, 1024, 768, 375 + mobile drawer + zero mid-word break
    await page.click('#ws-theme-btn');
    for (const width of [1440, 1024, 768, 375]) {
      await page.setViewportSize({ width, height: 830 });
      await tab('overview');
      await shot('width' + width);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'horizontal overflow at ' + width);
      const brokenStat = await page.evaluate(() => Array.from(document.querySelectorAll('.stat .lab')).some(n => n.innerText.includes('\n') && /understoo\b/i.test(n.innerText)));
      assert.equal(brokenStat, false, 'mid-word break at ' + width);
    }

    // Mobile drawer toggle + Escape dismiss
    await page.setViewportSize({ width: 375, height: 812 });
    await click('#ws-menu-btn');
    assert.equal(await page.locator('#ws-sidebar.open').count(), 1);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#ws-sidebar.open').count(), 0);

    // Keyboard activation on request highlight syncs inspector
    await page.setViewportSize({ width: 1280, height: 840 });
    await tab('evidence');
    await page.locator('#request-view mark').first().focus();
    await page.keyboard.press('Enter');
    assert.match(await text('#evidence-inspector'), /Exact quotation/);

    // Stress PDF
    const bytes = await page.evaluate(async () => {
      const v = BR.scope(BR.makeView(BR.review('Website. ' + 'x'.repeat(4800) + ' LASTSENTINEL.')));
      return Array.from(await BR.makePDF(v, [], false, 1));
    });
    await verify(Buffer.from(bytes), 'long');
    console.log('Private, draft recovery, keyboard drawer and responsive checks passed', errors);

    // Corrections, contradictions, custom round after type change, criterion edit/reject
    await review('Website. Budget 5000. Deadline by Tuesday.');
    await tab('clarify');
    await page.fill('#reply', 'Correction, budget 7000.');
    await click('#preview');
    const selected = page.locator('#proposals .proposal-card').filter({ hasText: 'Budget: 7000' });
    await selected.locator('input').first().check();
    await click('#apply');
    await tab('scope');
    assert.match(await text('#checklist'), /Conflicting evidence/);

    await tab('clarify');
    await page.fill('#questions', '7. Preferred style?\n A) Copper\n B) Indigo');
    await click('#snapshot');
    await tab('overview');
    await page.selectOption('#project', 'saas');
    await tab('clarify');
    await page.fill('#reply', '7B');
    await click('#preview');
    assert.match(await text('#proposals'), /Indigo/);
    await page.locator('#proposals input').first().check();
    await click('#apply');
    await tab('requirements');
    assert.match(await text('#points'), /Indigo/);

    await tab('criteria');
    await page.fill('#tests-list textarea >> nth=0', 'Check the sample website.');
    await click('#tests-list button:has-text("Approve criterion")');
    await tab('brief');
    assert.match(await text('#final-review'), /Check the sample website/);
    await tab('criteria');
    await click('#tests-list button:has-text("Reject")');
    await tab('brief');
    assert.doesNotMatch(await text('#final-review'), /Check the sample website/);

    await page.goto(base + 'tests.html');
    assert.match(await text('#summary'), /509 of 509/);
    console.log('Corrections, contradictions, custom snapshot, criterion changes, fonts and tests page passed');
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => server.close());
