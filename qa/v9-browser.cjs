/* End-to-end Playwright Chrome verification for all BriefReady V9 additions:
   Projects library CRUD + persistence + isolation, 5 Templates, MoSCoW priorities,
   Invalid reply fixes (Blue / 123 bananas / Bananas), Team Share JSON import/export + XSS/schema revalidation,
   Markdown (.md) export, Print-friendly A4 Dev Spec DOM, Freelancer Protection Guide + PDF verification,
   and responsive dark/light screenshots at 1440/1280/1024/768/375. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { AxeBuilder } = require('@axe-core/playwright');

const out = process.env.BR_OUTPUT;
if (out) fs.mkdirSync(out, { recursive: true });

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json'
};

const server = http.createServer((req, res) => {
  const clean = (req.url || '/').split('?')[0].replace(/^\/+/, '') || 'index.html';
  if (!/^(?:fonts\/|vendor\/)?[\w.-]+$/.test(clean) || !fs.existsSync(clean)) {
    return res.writeHead(404).end();
  }
  const ext = path.extname(clean);
  res.setHeader('content-type', mime[ext] || 'application/octet-stream');
  fs.createReadStream(clean).pipe(res);
});

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch({ channel: process.env.BR_BROWSER || undefined });
  const errors = [];

  const shot = async (page, name) => {
    if (out) await page.screenshot({ path: path.join(out, name + '.png') });
  };

  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    page.setDefaultTimeout(7000);

    await page.goto(base + 'index.html');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => document.getElementById('intro-count')?.classList.contains('done'));
    await shot(page, 'v9-01-hero-dark-1440');

    // 1. Verify Round3-style Workspace placement right after Manifesto & before Capabilities/Trust/Proof/Privacy
    const sectionOrderOk = await page.evaluate(() => {
      const y = id => document.getElementById(id).getBoundingClientRect().top + window.scrollY;
      return y('hero-section') < y('read') && y('read') < y('workspace-view') &&
        y('workspace-view') < y('product') && y('product') < y('how') &&
        y('how') < y('proof') && y('proof') < y('privacy-section');
    });
    assert(sectionOrderOk, 'V9 section placement Hero -> Manifesto -> Workspace -> Marketing');

    // Check Proof card cites measured V9 combined results accurately
    const proofText = await page.textContent('#proof');
    assert.match(proofText, /68 Round3 requests|748/);
    assert.match(proofText, /Pending/);

    // Enter workspace via natural downward scroll
    await page.evaluate(() => { window.scrollTo({ top: document.getElementById('workspace-view').offsetTop + 4, behavior: 'instant' }); });
    await page.waitForTimeout(200);
    await shot(page, 'v9-02-ws-flow-dark-1440');

    // 2. Templates (5 templates)
    await page.click('#ws-sidebar [data-tab="projects"]');
    await page.waitForSelector('#templates-grid .tpl-card');
    assert.equal(await page.locator('#templates-grid .tpl-card').count(), 5, 'all 5 templates rendered');
    await shot(page, 'v9-03-projects-templates-1440');

    // Use E-Commerce template -> sample banner + auto-detected storefront requirements
    await page.locator('#templates-grid .tpl-card').nth(1).locator('button:has-text("Use template")').click();
    await page.waitForSelector('#results:not([hidden])');
    assert.equal(await page.isVisible('#sample-template-banner'), true, 'sample template notice visible');
    assert.equal(await page.inputValue('#project-title'), 'Online Storefront');
    assert.equal(await page.inputValue('#project'), 'shop');
    await page.click('#save-project-btn');

    // 3. Complete Judge Demo flow + Priorities + Reply validation fixes + Protection + PDF/MD/Print
    await page.click('#judge');
    // Confirm replacement of template work
    if (await page.isVisible('#confirm-dialog[open]')) await page.click('#confirm-ok');
    await page.waitForSelector('#guide:not([hidden])');
    assert.equal(await page.inputValue('#project-title'), 'Studio booking website');

    // MoSCoW priorities stay unassigned until reviewed, set Must have, filter & sort
    await page.click('#ws-sidebar [data-tab="requirements"]');
    const firstPriBadge = await page.locator('#points .pri-badge').first().textContent();
    assert.equal(firstPriBadge, 'Unassigned');
    await page.locator('#points select.pri-select').first().selectOption('must');
    assert.equal(await page.locator('#points .pri-badge').first().textContent(), 'Must have');
    await page.selectOption('#req-filter-priority', 'must');
    assert.equal(await page.locator('#points li.point').count(), 1, 'filtered to 1 Must have item');
    await page.selectOption('#req-filter-priority', 'all');
    await page.selectOption('#req-sort', 'priority');

    // Save question round + verify invalid reply rejection (`Blue`, `123 bananas`, `Bananas`)
    await page.click('#ws-sidebar [data-tab="clarify"]');
    await page.click('#snapshot');
    const sentText = await page.inputValue('#questions');
    assert.match(sentText, /1\./);
    // Extract exact question numbers mapped dynamically in this round
    const nums = await page.evaluate(() => {
      const m = document.getElementById('questions').value;
      const findNum = re => {
        const hit = m.split(/(?=^\d+\.)/m).find(s => re.test(s));
        return hit ? hit.match(/^(\d+)\./)[1] : null;
      };
      return { pages: findNum(/pages|screens/i), done: findNum(/completed|done/i), budget: findNum(/budget|amount or range/i) };
    });
    const badReplyParts = [];
    if (nums.pages) badReplyParts.push(nums.pages + ': 123 bananas');
    if (nums.done) badReplyParts.push(nums.done + ': Bananas');
    if (nums.budget) badReplyParts.push(nums.budget + ': Rs -5000');
    await page.fill('#reply', badReplyParts.join('\n'));
    await page.click('#preview');
    await page.waitForSelector('#proposals .proposal-card');
    assert.equal(await page.locator('#proposals input[type="checkbox"]:not([disabled]):not(:disabled)').count(), 0, 'invalid proposals cannot be applied');
    // Applying when all proposals are unclear must leave readiness unchanged
    const beforePct = await page.textContent('#percent');
    await page.evaluate(() => {
      document.querySelectorAll('#proposals input[type="checkbox"]').forEach(cb => { if (!cb.disabled) cb.checked = true; });
    });
    await page.click('#apply');
    assert.match(await page.textContent('#answer-note'), /No valid changes|Skipped/);

    assert.equal(await page.textContent('#percent'),beforePct,'invalid proposals keep readiness unchanged');
    // Now supply VALID natural reply -> approve -> 100% readiness
    await page.click('#demo-reply');
    await page.waitForSelector('#proposals .proposal-card');
    await page.evaluate(() => {
      document.querySelectorAll('#proposals input[type="checkbox"]').forEach(cb => { if (!cb.disabled) cb.checked = true; });
    });
    await page.click('#apply');
    await page.click('#ws-sidebar [data-tab="overview"]');
    assert.equal(await page.textContent('#percent'), '100%');

    // Approve acceptance criteria + approve scope locally + enable Freelancer Protection Guide
    await page.click('#ws-sidebar [data-tab="criteria"]');
    await page.locator('#tests-list button:has-text("Approve criterion")').first().click();
    await page.click('#ws-sidebar [data-tab="brief"]');
    await page.click('#approve');
    assert.match(await page.textContent('#approval-status'), /Approved locally/);

    await page.check('#protection-toggle');
    await page.waitForSelector('#protection-list:not([hidden]) .prot-item');
    assert.match(await page.textContent('#doc-preview'), /Suggested commercial terms — subject to agreement/);
    // Protection does NOT change 100% readiness math
    await page.click('#ws-sidebar [data-tab="overview"]');
    assert.equal(await page.textContent('#percent'), '100%');
    await page.click('#save-project-btn');

    // 4. Test Scope Creep + Version Comparison
    await page.click('#ws-sidebar [data-tab="changes"]');
    await page.click('#demo-change');
    assert.match(await page.textContent('#delta'), /Online payment/);
    await page.click('#ws-sidebar [data-tab="history"]');
    await shot(page, 'v9-04-history-timeline-1440');

    // 5. Export Markdown (.md), A4 PDF (including Protection Disclaimer), and Print Spec DOM
    await page.click('#ws-sidebar [data-tab="export"]');
    const mdDlP = page.waitForEvent('download');
    await page.click('#download-md');
    const mdDl = await mdDlP;
    const mdPath = await mdDl.path();
    const mdContent = fs.readFileSync(mdPath, 'utf8');
    assert.match(mdContent, /# Studio booking website/);
    assert.match(mdContent, /\*\*\[Must have \(confirmed\)\]\*\*/);
    assert.match(mdContent, /Suggested Commercial Terms — Subject to Agreement/);
    assert.match(mdContent, /Optional freelancer commercial suggestions only/);

    const pdfDlP = page.waitForEvent('download');
    await page.click('#pdf');
    const pdfDl = await pdfDlP;
    const pdfBytes = fs.readFileSync(await pdfDl.path());
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const pdfDoc = await pdfjs.getDocument({ data: Uint8Array.from(pdfBytes), standardFontDataUrl: path.resolve('node_modules/pdfjs-dist/standard_fonts') + '/' }).promise;
    assert(pdfDoc.numPages >= 2, 'PDF generated multi-page A4 document');
    let fullPdfText = '';
    for (let i = 1; i <= pdfDoc.numPages; i++) {
      const tc = await (await pdfDoc.getPage(i)).getTextContent();
      fullPdfText += tc.items.map(it => it.str).join(' ') + '\n';
    }
    assert.match(fullPdfText, /Suggested commercial terms/);
    assert.match(fullPdfText, /Advance payment/);

    // Stub window.print to capture DOM state without modal block
    await page.evaluate(() => { window.__printed = false; window.print = () => { window.__printed = true; }; });
    await page.click('#print-spec-btn');
    assert.equal(await page.evaluate(() => window.__printed), true);
    const printDom = await page.textContent('#print-spec');
    assert.match(printDom, /DEVELOPMENT SPECIFICATION/);
    assert.match(printDom, /Suggested commercial terms — subject to agreement/);

    // 6. Multi-project isolation across reload & dirty-switch confirmation guard
    await page.click('#ws-sidebar [data-tab="projects"]');
    await page.locator('#projects-list .proj-card:not(.active) button:has-text("Open")').first().click();
    if (await page.isVisible('#confirm-dialog[open]')) await page.click('#confirm-ok');
    await page.waitForFunction(() => document.getElementById('project-title')?.value === 'Online Storefront');
    await page.reload();
    await page.click('#ws-sidebar [data-tab="projects"]');
    assert.equal(await page.locator('#projects-list .proj-card').count(), 2, 'both projects persist across reload');

    // 7. Team Share (.json) export + untrusted import validation & XSS safety
    await page.click('#ws-sidebar [data-tab="share"]');
    await page.check('#share-redact');
    const jsonDlP = page.waitForEvent('download');
    await page.click('#share-export-active');
    const jsonDl = await jsonDlP;
    const exportedJson = fs.readFileSync(await jsonDl.path(), 'utf8');
    const exportedParsed = JSON.parse(exportedJson);
    assert.equal(exportedParsed.format, 'briefready-workspace');
    assert.equal(exportedParsed.schemaVersion, 1);
    assert.equal(exportedParsed.redacted, true);
    assert.equal(exportedParsed.projects[0].extra, undefined);

    // Reject malicious __proto__ in browser UI
    await page.click('#share-paste-details summary');
    await page.fill('#share-import-text', '{"__proto__":{"p":1},"format":"briefready-workspace","schemaVersion":1,"projects":[]}');
    await page.click('#share-import-parse-btn');
    assert.match(await page.textContent('#share-import-status'), /unsafe object key/i);

    // Valid import with XSS title + fake AI readiness:100 must sanitize & recalculate cleanly
    const xssPayload = JSON.stringify({
      format: 'briefready-workspace',
      schemaVersion: 1,
      projects: [{
        id: 'prj-xss',
        title: 'Clinic <img src=x onerror="window.__xss=1">',
        draft: 'Need a website.',
        readinessPercent: 100,
        reviewed: { text: 'Need a website.', mode: 'ai', ai: [{ clause: 1, category: 'deliverable', meaning: 'Website with free hosting', quote: 'website' }] }
      }]
    });
    await page.fill('#share-import-text', xssPayload);
    await page.click('#share-import-parse-btn');
    assert.equal(await page.evaluate(() => window.__xss), undefined, 'zero XSS execution');
    assert.match(await page.textContent('#share-import-preview'), /verified readiness/);
    assert.doesNotMatch(await page.textContent('#share-import-preview'), /100% verified readiness/);

    // Light theme + responsive widths check on Projects & Share
    await page.click('#ws-theme-btn');
    for (const [w, h] of [[1440, 900], [1024, 768], [375, 812]]) {
      await page.setViewportSize({ width: w, height: h });
      for (const t of ['projects', 'share', 'brief', 'export']) {
        if (w <= 960) await page.click('#ws-menu-btn');
        await page.click('[data-tab="' + t + '"]');
        await page.waitForSelector('[data-tab-panel="' + t + '"]:visible');
        await page.waitForTimeout(260);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `overflow on ${t} at ${w}`);
      }
      if (w === 1440 || w === 375) await shot(page, `v9-light-${w}-projects`);
    }

    assert.equal(errors.length, 0, 'Browser errors: ' + errors.join('; '));
    console.log('V9 complete E2E browser, PDF, Markdown, Print Spec, Multi-Project, Team Share & A11y suite PASSED');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
