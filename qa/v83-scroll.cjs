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
  '.json': 'application/json',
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

  const shot = async (page, name) => {
    if (out) await page.screenshot({ path: path.join(out, name + '.png') });
  };

  try {
    // 1. Desktop Dark Cinematic Sequence -> Scroll into Workspace -> Reverse Scroll -> Routing
    const ctx = await browser.newContext({ reducedMotion: 'no-preference', viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    page.setDefaultTimeout(7000);

    await page.goto(base + 'index.html');
    await page.evaluate(() => document.fonts.ready);

    // Check split wordmarks built without HTML string hacks and intro counter runs to 100
    assert.equal(await page.locator('#wordmark .li').count(), 10);
    assert.equal(await page.locator('#foot-mark .li').count(), 10);
    await page.waitForFunction(() => document.getElementById('intro-n')?.textContent === '100' && document.getElementById('hero-section')?.classList.contains('go'));
    await page.waitForFunction(() => document.getElementById('intro-count')?.classList.contains('done'));
    await page.waitForTimeout(450);
    await shot(page, '01-dark-1440-hero-initial');

    // Mouse parallax updates --mx / --my on hero-stick
    await page.mouse.move(1150, 620);
    await page.waitForTimeout(180);
    const parallax = await page.evaluate(() => {
      const s = document.querySelector('.hero-stick').style;
      return [Math.abs(parseFloat(s.getPropertyValue('--mx') || '0')), Math.abs(parseFloat(s.getPropertyValue('--my') || '0'))];
    });
    assert(parallax[0] > 0.01 && parallax[1] > 0.01, 'mouse parallax active');

    // Mid-hero scroll drives --p & spreads wordmark & toggles away/solid
    await page.evaluate(() => {
      const t = document.getElementById('hero-track');
      window.scrollTo({ top: Math.round((t.offsetHeight - window.innerHeight) * 0.5), behavior: 'instant' });
    });
    await page.waitForTimeout(160);
    const midHero = await page.evaluate(() => ({
      p: parseFloat(document.getElementById('hero-track').style.getPropertyValue('--p') || '0'),
      solid: document.getElementById('nav').classList.contains('solid'),
      away: document.getElementById('hero-section').classList.contains('away'),
    }));
    assert(midHero.p > 0.35 && midHero.p < 0.7 && midHero.solid && midHero.away, 'mid-hero scroll state ' + JSON.stringify(midHero));
    await shot(page, '02-dark-1440-hero-mid');

    // End of hero scroll fade
    await page.evaluate(() => {
      const t = document.getElementById('hero-track');
      window.scrollTo({ top: Math.round((t.offsetHeight - window.innerHeight) * 0.9), behavior: 'instant' });
    });
    await page.waitForTimeout(160);
    const endP = await page.evaluate(() => parseFloat(document.getElementById('hero-track').style.getPropertyValue('--p') || '0'));
    assert(endP >= 0.85, 'end hero progress ' + endP);
    await shot(page, '03-dark-1440-hero-end');

    // Word-by-word manifesto highlights smoothly
    await page.evaluate(() => { document.getElementById('read').scrollIntoView({ block: 'center', behavior: 'instant' }); });
    await page.waitForTimeout(160);
    assert((await page.locator('#m-text .w.on').count()) >= 5, 'manifesto words light up on scroll');

    // Verify Workspace sits directly after Manifesto and before Product/Trust Engine
    const orderCheck = await page.evaluate(() => {
      const top = id => document.getElementById(id).getBoundingClientRect().top + window.scrollY;
      return top('hero-section') < top('read') && top('read') < top('workspace-view') &&
        top('workspace-view') < top('product') && top('product') < top('how') &&
        top('how') < top('proof') && top('proof') < top('privacy-section');
    });
    assert(orderCheck, 'page section order Hero -> Manifesto -> Workspace -> Capabilities -> Trust -> Proof -> Privacy');

    // Workspace transition reveal & natural scroll entry immediately after Manifesto
    await page.evaluate(() => { document.getElementById('ws-transition').scrollIntoView({ block: 'center', behavior: 'instant' }); });
    await page.waitForTimeout(250);
    assert(await page.evaluate(() => document.getElementById('ws-transition').classList.contains('in')), 'workspace transition active');
    await shot(page, '05-dark-1440-ws-transition');

    await page.evaluate(() => { window.scrollTo({ top: document.getElementById('workspace-view').offsetTop + 4, behavior: 'instant' }); });
    await page.waitForTimeout(200);
    const wsDocked = await page.evaluate(() => ({
      navAway: document.getElementById('nav').classList.contains('nav-away'),
      landingHidden: document.getElementById('landing-view').hidden,
      wsVisible: !document.getElementById('workspace-view').hidden,
    }));
    assert(wsDocked.navAway && !wsDocked.landingHidden && wsDocked.wsVisible, 'docked flow workspace ' + JSON.stringify(wsDocked));
    await shot(page, '06-dark-1440-ws-docked');

    // Run real analysis right inside scrolled Flow Workspace (never clicked #open-workspace!)
    assert.match(await page.textContent('#ws-ai-pill'), /Local-only/);
    await page.fill('#request', 'Studio website. Home page. Budget Rs 9000.');
    await page.click('#review-btn');
    await page.waitForSelector('#results:not([hidden])');
    await page.click('#ws-sidebar [data-tab="requirements"]');
    assert.match(await page.textContent('#points'), /Budget: Rs 9000/);
    assert.equal(await page.evaluate(() => document.getElementById('landing-view').hidden), false, 'stays in continuous flow while using workspace');
    assert(await page.evaluate(() => window.scrollY >= document.getElementById('workspace-view').offsetTop - 20), 'switching tab in flow mode does not jump back to hero y=0');

    // Continue scrolling below Workspace -> #nav reappears and pinned Trust Engine advances
    await page.evaluate(() => {
      const tr = document.getElementById('ch-track');
      const top = tr.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: Math.round(top + (tr.offsetHeight - window.innerHeight) * 0.5), behavior: 'instant' });
    });
    await page.waitForTimeout(200);
    const chState = await page.evaluate(() => ({
      navAwayAfterWs: document.getElementById('nav').classList.contains('nav-away'),
      pin: document.getElementById('how').classList.contains('pin'),
      activeIdx: Array.from(document.querySelectorAll('#ch-list button')).findIndex(b => b.getAttribute('aria-current') === 'true'),
    }));
    assert(!chState.navAwayAfterWs && chState.pin && chState.activeIdx >= 2 && chState.activeIdx <= 4, 'below workspace restores nav & runs pinned trust chapter ' + JSON.stringify(chState));
    await shot(page, '04-dark-1440-trust-mid');

    // Reverse scroll back to Hero top -> nav restores, --p resets to 0, ZERO project state lost
    const hashBeforeReverse = await page.evaluate(() => location.hash);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(200);
    const reversed = await page.evaluate(() => ({
      navAway: document.getElementById('nav').classList.contains('nav-away'),
      p: parseFloat(document.getElementById('hero-track').style.getPropertyValue('--p') || '0'),
      hash: location.hash,
      reqVal: document.getElementById('request').value,
      pts: document.getElementById('points').textContent,
    }));
    assert(!reversed.navAway && reversed.p === 0, 'reverse scroll restores hero nav cleanly');
    assert.equal(reversed.hash, hashBeforeReverse, 'zero scroll-triggered routing loop');
    assert.match(reversed.reqVal, /Budget Rs 9000/);
    assert.match(reversed.pts, /Budget: Rs 9000/);

    // Open Workspace shortcut CTA -> Dedicated Workspace Focus + Back/Forward + Direct hash
    await page.click('#open-workspace');
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => document.body.getAttribute('data-surface')), 'workspace');
    assert.equal(await page.evaluate(() => document.getElementById('landing-view').hidden), true);
    assert.equal(await page.evaluate(() => location.hash), '#/workspace/overview');
    await page.click('#ws-sidebar [data-tab="clarify"]');
    assert.equal(await page.evaluate(() => location.hash), '#/workspace/clarify');
    await page.goBack();
    await page.waitForTimeout(120);
    assert.equal(await page.evaluate(() => location.hash), '#/workspace/overview');
    await page.goBack();
    await page.waitForTimeout(120);
    assert.equal(await page.evaluate(() => document.body.getAttribute('data-surface')), 'story');
    assert.equal(await page.evaluate(() => document.getElementById('landing-view').hidden), false);
    await page.goForward();
    await page.waitForTimeout(120);
    assert.equal(await page.evaluate(() => document.body.getAttribute('data-surface')), 'workspace');

    // Back-to-site button keeps state
    await page.click('#back-to-site');
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(() => document.body.getAttribute('data-surface')), 'story');
    assert.match(await page.inputValue('#request'), /Budget Rs 9000/);

    // Verify private toggle & PDF generation still work cleanly after scrolling back down
    await page.click('#open-workspace');
    await page.click('#ws-sidebar [data-tab="export"]');
    const dlPromise = page.waitForEvent('download');
    await page.click('#pdf');
    await dlPromise;
    await page.waitForFunction(() => !/Preparing/.test(document.getElementById('pdf-status')?.textContent || ''));
    await page.click('#ws-sidebar [data-tab="settings"]');
    await page.uncheck('#remember');
    assert.equal(await page.evaluate(() => localStorage.getItem('briefready.v7')), null);

    // Direct workspace hash load skips landing with zero flash
    const directPage = await ctx.newPage();
    directPage.on('pageerror', e => errors.push('direct pageerror: ' + e.message));
    await directPage.goto(base + 'index.html#/workspace/scope');
    await directPage.waitForSelector('#ws-sidebar [data-tab="scope"][aria-current="page"]');
    assert.equal(await directPage.evaluate(() => document.getElementById('landing-view').hidden), true);
    assert.equal(await directPage.evaluate(() => !document.querySelector('[data-tab-panel="scope"]').hidden), true);
    assert.equal(await directPage.isVisible('#empty-project'), true);
    await directPage.goto(base + 'index.html#/workspace/settings');
    await directPage.waitForSelector('[data-tab-panel="settings"]:visible');
    await directPage.close();
    await page.close();
    await ctx.close();

    // 2. Responsive viewports (1440, 1280, 1024, 768, 375) across dark + light, zero overflow, zero hero overlap, axe WCAG
    for (const theme of ['dark', 'light']) {
      for (const [w, h] of [[1440, 900], [1280, 800], [1024, 768], [768, 1024], [375, 812]]) {
        const c2 = await browser.newContext({ reducedMotion: 'no-preference', viewport: { width: w, height: h } });
        const p2 = await c2.newPage();
        p2.on('pageerror', e => errors.push(`${theme}-${w}: ${e.message}`));
        p2.on('console', m => { if (m.type() === 'error') errors.push(`${theme}-${w} console: ${m.text()}`); });
        await p2.addInitScript(t => localStorage.setItem('briefready.theme', t), theme);
        await p2.goto(base + 'index.html');
        await p2.evaluate(() => document.fonts.ready);
        await p2.waitForTimeout(2100);

        const heroGeom = await p2.evaluate(() => {
          const ic = document.getElementById('intro-count').getBoundingClientRect();
          const hc = document.querySelector('.hero-copy').getBoundingClientRect();
          const wm = document.getElementById('wordmark').getBoundingClientRect();
          return {
            overflow: document.documentElement.scrollWidth > window.innerWidth,
            overlapIntro: getComputedStyle(document.getElementById('intro-count')).opacity !== '0' && ic.bottom > hc.top + 1,
            wmOut: wm.bottom > window.innerHeight + 2 || wm.right > window.innerWidth + 2 || wm.left < -2,
          };
        });
        assert(!heroGeom.overflow, `horizontal overflow hero ${theme} ${w}`);
        assert(!heroGeom.overlapIntro, `intro overlaps hero copy ${theme} ${w}`);
        assert(!heroGeom.wmOut, `wordmark clipped ${theme} ${w}: ${JSON.stringify(heroGeom)}`);
        if ((w === 1440 || w === 375 || w === 768) && out) {
          await shot(p2, `${theme}-${w}-hero`);
        }

        // Light theme WCAG contrast audit at 1440 & 375
        if (theme === 'light' && (w === 1440 || w === 375)) {
          const axe = await new AxeBuilder({ page: p2 }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
          assert.equal(axe.violations.length, 0, `${theme}-${w} axe: ${JSON.stringify(axe.violations.map(v => v.id))}`);
        }

        // Scroll cleanly into workspace at this responsive width and check overflow
        await p2.evaluate(() => window.scrollTo({ top: document.getElementById('workspace-view').offsetTop + 10, behavior: 'instant' }));
        await p2.waitForTimeout(150);
        const wsOv = await p2.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
        assert(!wsOv, `horizontal overflow workspace flow ${theme} ${w}`);
        if ((w === 1440 || w === 375) && theme === 'light' && out) {
          await shot(p2, `${theme}-${w}-ws-flow`);
        }
        await c2.close();
      }
    }

    // 3. Reduced motion compliance
    const rctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 840 } });
    const rp = await rctx.newPage();
    rp.on('pageerror', e => errors.push('reduce pageerror: ' + e.message));
    await rp.goto(base + 'index.html');
    const redState = await rp.evaluate(() => ({
      introHidden: document.getElementById('intro-count').hidden,
      wmGo: document.getElementById('wordmark').classList.contains('go'),
      howPinned: document.getElementById('how').classList.contains('pin'),
      transIn: document.getElementById('ws-transition').classList.contains('in'),
    }));
    assert(redState.introHidden && redState.wmGo && !redState.howPinned && redState.transIn, 'reduced motion ' + JSON.stringify(redState));
    await rctx.close();

    assert.equal(errors.length, 0, 'Errors: ' + errors.join('; '));
    console.log('V8.3 cinematic scroll, transition, state preservation, routing, and responsive checks passed');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
