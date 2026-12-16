/* site.js - V7 cinematic desk/scroll animations, continuous workspace portal, router & live proof. */
(function () {
  'use strict';
  var BR = window.BR = window.BR || {};
  var root = document.documentElement;
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function $(id) { return document.getElementById(id); }
  function smooth() { return reduce ? 'instant' : 'smooth'; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- Confirm modal helper ---------- */
  var pendingConfirm = null;
  var dlg = $('confirm-dialog');
  function askConfirm(title, desc, confirmLabel, onConfirm) {
    if (!dlg || typeof dlg.showModal !== 'function') { onConfirm(); return; }
    $('confirm-title').textContent = title || 'Confirm action';
    $('confirm-desc').textContent = desc || '';
    $('confirm-ok').textContent = confirmLabel || 'Confirm';
    pendingConfirm = onConfirm;
    dlg.showModal();
  }
  if (dlg) {
    $('confirm-cancel').addEventListener('click', function () { pendingConfirm = null; dlg.close(); });
    $('confirm-ok').addEventListener('click', function () {
      var cb = pendingConfirm; pendingConfirm = null; dlg.close();
      if (typeof cb === 'function') cb();
    });
    dlg.addEventListener('cancel', function () { pendingConfirm = null; });
  }

  /* ---------- Theme with color-scheme meta sync ---------- */
  var themeBtns = [$('theme-btn'), $('ws-theme-btn'), $('settings-theme-btn')].filter(Boolean);
  function applyTheme(t, remember) {
    root.setAttribute('data-theme', t);
    var meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute('content', t === 'light' ? 'light dark' : 'dark light');
    var label = t === 'light' ? 'Switch to dark theme' : 'Switch to light theme';
    [$('theme-btn'), $('ws-theme-btn')].forEach(function (b) { if (b) b.setAttribute('aria-label', label); });
    if (remember) { try { localStorage.setItem('briefready.theme', t); } catch (e) {} }
  }
  applyTheme(root.getAttribute('data-theme') === 'light' ? 'light' : 'dark', false);
  themeBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      applyTheme(root.getAttribute('data-theme') === 'light' ? 'dark' : 'light', true);
    });
  });

  /* ---------- Landing mobile menu ---------- */
  var menuBtn = $('menu-btn'), links = $('nav-links');
  function setMenu(open) {
    if (!links || !menuBtn) return;
    links.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
  }
  if (menuBtn && links) {
    menuBtn.addEventListener('click', function () { setMenu(!links.classList.contains('open')); });
    links.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && links.classList.contains('open')) { setMenu(false); menuBtn.focus(); }
    });
  }

  /* ---------- V7 animated split wordmarks (#wordmark & #foot-mark) ---------- */
  function splitLetters(el) {
    var label = el.textContent.replace(/\s+/g, ' ').trim();
    var spec = el.getAttribute('data-text');
    if (!spec) return;
    var words = spec.split('|');
    var total = words.join('').length, n = 0;
    el.textContent = '';
    var sr = document.createElement('span'); sr.className = 'sr-only'; sr.textContent = label; el.appendChild(sr);
    words.forEach(function (w) {
      var wordEl = document.createElement('span'); wordEl.className = 'wm-word'; wordEl.setAttribute('aria-hidden', 'true');
      w.split('').forEach(function (ch) {
        var l = document.createElement('span'); l.className = 'l'; l.style.setProperty('--o', (n - (total - 1) / 2).toFixed(2));
        var li = document.createElement('span'); li.className = 'li'; li.style.setProperty('--i', String(n)); li.textContent = ch;
        l.appendChild(li); wordEl.appendChild(l); n++;
      });
      el.appendChild(wordEl);
    });
  }
  var wordmark = $('wordmark'), footMark = $('foot-mark');
  [wordmark, footMark].forEach(function (el) { if (el) splitLetters(el); });

  /* ---------- Hero intro sequence + counter + parallax ---------- */
  var heroSec = $('hero-section'), heroTrack = $('hero-track'), introN = $('intro-n'), introBox = $('intro-count');
  var isDirectWs = root.classList.contains('ws-direct') || (location.hash || '').indexOf('#/workspace') === 0;
  function startHero() {
    if (heroSec) heroSec.classList.add('go');
    if (wordmark) wordmark.classList.add('go');
  }
  if (reduce || isDirectWs || !heroSec || !introBox || !introN) {
    if (introBox) introBox.hidden = true;
    startHero();
  } else {
    var t0 = null, DUR = 1500;
    introN.textContent = '0';
    var kick = setTimeout(startHero, 250);
    var count = function (t) {
      if (t0 === null) t0 = t;
      var p = Math.min(1, (t - t0) / DUR);
      introN.textContent = String(Math.round(100 * (1 - Math.pow(1 - p, 2))));
      if (p < 1) requestAnimationFrame(count);
      else {
        introN.textContent = '100';
        setTimeout(function () { if (introBox) introBox.classList.add('done'); }, 500);
      }
    };
    requestAnimationFrame(count);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { clearTimeout(kick); startHero(); }
    });
  }

  if (footMark) {
    if ('IntersectionObserver' in window && !reduce) {
      var fo = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { footMark.classList.add('go'); fo.disconnect(); }
      }, { threshold: 0.25 });
      fo.observe(footMark);
    } else {
      footMark.classList.add('go');
    }
  }

  var stick = heroTrack ? heroTrack.querySelector('.hero-stick') : null;
  var mx = 0, my = 0, tx = 0, ty = 0, mouseRaf = false;
  function mouseStep() {
    if (!stick) { mouseRaf = false; return; }
    mx += (tx - mx) * 0.08; my += (ty - my) * 0.08;
    stick.style.setProperty('--mx', mx.toFixed(3));
    stick.style.setProperty('--my', my.toFixed(3));
    if (Math.abs(tx - mx) > 0.002 || Math.abs(ty - my) > 0.002) requestAnimationFrame(mouseStep);
    else mouseRaf = false;
  }
  if (!reduce && stick) {
    stick.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      tx = (e.clientX / window.innerWidth - 0.5) * 2;
      ty = (e.clientY / window.innerHeight - 0.5) * 2;
      if (!mouseRaf) { mouseRaf = true; requestAnimationFrame(mouseStep); }
    });
    stick.addEventListener('pointerleave', function () {
      tx = 0; ty = 0;
      if (!mouseRaf) { mouseRaf = true; requestAnimationFrame(mouseStep); }
    });
  }

  /* ---------- Manifesto word-by-word scroll reveal ---------- */
  var mText = $('m-text'), mWords = [];
  function splitWords(p) {
    function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (c) {
        if (c.nodeType === 3) {
          var parts = c.nodeValue.split(/(\s+)/), frag = document.createDocumentFragment();
          parts.forEach(function (s) {
            if (!s) return;
            if (/^\s+$/.test(s)) { frag.appendChild(document.createTextNode(s)); return; }
            var w = document.createElement('span'); w.className = 'w'; w.textContent = s; frag.appendChild(w); mWords.push(w);
          });
          node.replaceChild(frag, c);
        } else if (c.nodeType === 1) {
          if (c.classList.contains('mk')) { c.classList.add('w'); mWords.push(c); } else walk(c);
        }
      });
    }
    walk(p);
  }
  if (mText && !reduce) splitWords(mText);
  var litCount = -1;
  function setLit(n) {
    n = Math.min(n, mWords.length);
    if (n === litCount) return;
    for (var i = 0; i < mWords.length; i++) mWords[i].classList.toggle('on', i < n);
    litCount = n;
  }
  function updateWords() {
    if (!mWords.length || !mText) return;
    var vh = window.innerHeight, r = mText.getBoundingClientRect();
    if (r.bottom < -100 || r.top > vh + 100) {
      if (r.top > vh) setLit(0); else setLit(mWords.length);
      return;
    }
    var t = clamp((vh * 0.82 - r.top) / (vh * 0.34 + r.height), 0, 1);
    setLit(Math.floor(t * mWords.length * 1.04));
  }

  /* ---------- Scroll reveal elements & workspace portal ---------- */
  var reveals = document.querySelectorAll('.reveal');
  var wsTransition = $('ws-transition');
  if ('IntersectionObserver' in window && !reduce) {
    var ro = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); ro.unobserve(en.target); }
      });
    }, { threshold: 0.04, rootMargin: '0px 0px 40px 0px' });
    Array.prototype.forEach.call(reveals, function (n, i) { n.style.transitionDelay = (i % 3) * 55 + 'ms'; ro.observe(n); });
    if (wsTransition) {
      var wso = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) wsTransition.classList.add('in');
        else if (entries[0].boundingClientRect.top > window.innerHeight * 0.9) wsTransition.classList.remove('in');
      }, { threshold: 0.15 });
      wso.observe(wsTransition);
    }
  } else {
    Array.prototype.forEach.call(reveals, function (n) { n.classList.add('in'); });
    if (wsTransition) wsTransition.classList.add('in');
  }

  /* ---------- Trust Engine: pinned 6-stage scroll storytelling ---------- */
  var chapters = $('how'), chTrack = $('ch-track'), chPanels = Array.prototype.slice.call(document.querySelectorAll('#ch-stage .ch-panel'));
  var chButtons = Array.prototype.slice.call(document.querySelectorAll('#ch-list button')), chFill = $('ch-bar-fill');
  var pinned = false, chActive = -1;
  function isDedicatedWs() { return document.body.getAttribute('data-surface') === 'workspace'; }
  function canPin() { return !reduce && !isDedicatedWs() && !!chapters && !!chTrack && window.innerHeight >= 560 && window.innerWidth >= 360; }
  function setPin(on) {
    if (!chapters || on === pinned) return;
    pinned = on;
    chapters.classList.toggle('pin', on);
    if (!on) { chPanels.forEach(function (p) { p.classList.remove('active'); }); chActive = -1; }
  }
  function setChapter(i) {
    if (i === chActive) return;
    chActive = i;
    chPanels.forEach(function (p, k) { p.classList.toggle('active', k === i); });
    chButtons.forEach(function (b, k) { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  }
  function updateChapters() {
    var want = canPin();
    if (want !== pinned) setPin(want);
    if (!pinned || !chTrack || !chFill) return;
    var r = chTrack.getBoundingClientRect(), vh = window.innerHeight, span = r.height - vh;
    var p = span > 0 ? clamp(-r.top / span, 0, 1) : 0;
    chFill.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    setChapter(Math.min(chPanels.length - 1, Math.floor(p * chPanels.length)));
  }
  chButtons.forEach(function (b) {
    b.addEventListener('click', function () {
      var i = Number(b.getAttribute('data-i')) || 0;
      if (pinned && chTrack) {
        var r = chTrack.getBoundingClientRect(), top = r.top + window.pageYOffset, span = r.height - window.innerHeight;
        window.scrollTo({ top: top + ((i + 0.5) / chPanels.length) * span, behavior: smooth() });
      } else {
        setChapter(i);
        if (chPanels[i]) chPanels[i].scrollIntoView({ behavior: smooth(), block: 'center' });
      }
    });
  });

  /* ---------- Workspace navigation, accessible sidebar drawer & unified router ---------- */
  var navBar = $('nav'), progressBar = $('progress-bar'), landingView = $('landing-view'), storyAfter = $('story-after'), workspaceView = $('workspace-view'), siteFooter = $('site-footer');
  var wsShell = $('ws-shell'), wsSidebar = $('ws-sidebar'), wsBackdrop = $('ws-backdrop'), wsMenuBtn = $('ws-menu-btn'), wsDrawerClose = $('ws-drawer-close'), wsCollapseBtn = $('ws-collapse-btn'), wsContent = $('ws-content');
  var navTabs = Array.prototype.slice.call(document.querySelectorAll('#ws-sidebar [data-tab]'));
  var tabPanels = Array.prototype.slice.call(document.querySelectorAll('#ws-content [data-tab-panel]'));
  var currentTab = 'overview';

  navTabs.forEach(function (btn) {
    var lbl = btn.querySelector('.ws-nav-label');
    if (lbl) btn.title = lbl.textContent;
  });

  function isMobileDrawer() { return window.innerWidth <= 960; }
  function closeDrawer(restoreFocus) {
    if (!wsSidebar) return;
    var wasOpen = wsSidebar.classList.contains('open');
    wsSidebar.classList.remove('open');
    if (wsBackdrop) wsBackdrop.hidden = true;
    if (wsContent) wsContent.inert = false;
    var tb = document.querySelector('.ws-topbar');
    if (tb) tb.inert = false;
    if (wsMenuBtn) {
      wsMenuBtn.setAttribute('aria-expanded', 'false');
      if (restoreFocus && wasOpen) wsMenuBtn.focus();
    }
  }
  function openDrawer() {
    if (!wsSidebar || !isMobileDrawer()) return;
    wsSidebar.classList.add('open');
    if (wsBackdrop) wsBackdrop.hidden = false;
    if (wsContent) wsContent.inert = true;
    var tb = document.querySelector('.ws-topbar');
    if (tb) tb.inert = true;
    if (wsMenuBtn) wsMenuBtn.setAttribute('aria-expanded', 'true');
    var active = wsSidebar.querySelector('[aria-current="page"]') || navTabs[0];
    if (active) active.focus();
  }
  if (wsMenuBtn) wsMenuBtn.addEventListener('click', function () {
    if (wsSidebar.classList.contains('open')) closeDrawer(true); else openDrawer();
  });
  if (wsBackdrop) wsBackdrop.addEventListener('click', function () { closeDrawer(true); });
  if (wsDrawerClose) wsDrawerClose.addEventListener('click', function () { closeDrawer(true); });
  if (wsCollapseBtn && wsShell) {
    wsCollapseBtn.addEventListener('click', function () {
      var collapsed = wsShell.classList.toggle('collapsed');
      wsCollapseBtn.setAttribute('aria-pressed', collapsed ? 'true' : 'false');
      wsCollapseBtn.setAttribute('aria-label', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && wsSidebar && wsSidebar.classList.contains('open')) closeDrawer(true);
  });

  /* Unified scroll handler (zero pushState/hash mutation on passive scroll) */
  var lastP = -1, navLinks = Array.prototype.slice.call(document.querySelectorAll('#nav-links a[href^="#"]'));
  var spyTargets = navLinks.map(function (a) { return $(a.getAttribute('href').slice(1)); });
  var queued = false;

  function spy() {
    var best = -1, bestTop = -Infinity;
    spyTargets.forEach(function (t, i) {
      if (!t || t.hidden) return;
      var r = t.getBoundingClientRect();
      if (r.top <= 140 && r.bottom > 120 && r.top > bestTop) { best = i; bestTop = r.top; }
    });
    navLinks.forEach(function (a, i) {
      if (i === best) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }

  function frame() {
    queued = false;
    if (isDedicatedWs()) return;
    var vh = window.innerHeight, y = window.pageYOffset;
    if (progressBar) {
      var max = document.documentElement.scrollHeight - vh;
      progressBar.style.transform = 'scaleX(' + (max > 0 ? clamp(y / max, 0, 1) : 0).toFixed(4) + ')';
    }
    if (navBar) {
      navBar.classList.toggle('solid', y > 40);
      var wsRect = workspaceView ? workspaceView.getBoundingClientRect() : null;
      navBar.classList.toggle('nav-away', !!wsRect && wsRect.top <= 64 && wsRect.bottom > 72);
    }
    if (heroTrack && heroSec) {
      var hr = heroTrack.getBoundingClientRect();
      var hp = reduce ? 0 : clamp(-hr.top / Math.max(1, hr.height - vh), 0, 1);
      if (Math.abs(hp - lastP) > 0.0004) {
        heroTrack.style.setProperty('--p', hp.toFixed(4));
        lastP = hp;
        heroSec.classList.toggle('away', hp > 0.4);
      }
    }
    updateWords();
    updateChapters();
    spy();
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', function () {
    if (!isMobileDrawer() && wsSidebar && wsSidebar.classList.contains('open')) closeDrawer(false);
    queue();
  });

  function setTab(tabName, opts) {
    var target = tabPanels.some(function (p) { return p.getAttribute('data-tab-panel') === tabName; }) ? tabName : 'overview';
    currentTab = target;
    tabPanels.forEach(function (p) { p.hidden = p.getAttribute('data-tab-panel') !== target; });
    navTabs.forEach(function (btn) {
      if (btn.getAttribute('data-tab') === target) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
    if (isMobileDrawer()) closeDrawer(false);
    if (!opts || !opts.noHash) {
      var wantHash = '#/workspace/' + target;
      var surf = isDedicatedWs() ? 'workspace' : 'story';
      if (location.hash !== wantHash || !history.state || history.state.surface !== surf) {
        try { history.pushState({ surface: surf, tab: target }, '', wantHash); } catch (e) { location.hash = wantHash; }
      }
    }
    if (!opts || !opts.keepScroll) {
      if (!landingView || landingView.hidden) {
        window.scrollTo({ top: 0, behavior: 'instant' });
      } else if (workspaceView) {
        var topGap = workspaceView.getBoundingClientRect().top;
        if (topGap > 24 || topGap < -60) {
          window.scrollTo({ top: workspaceView.offsetTop, behavior: 'instant' });
        }
      }
    }
    document.dispatchEvent(new CustomEvent('briefready:tabchange', { detail: { tab: target } }));
  }

  function focusWorkspace(tabName, opts) {
    root.classList.remove('ws-direct');
    setMenu(false);
    if (landingView) landingView.hidden = true;
    if (storyAfter) storyAfter.hidden = true;
    if (navBar) { navBar.hidden = true; navBar.classList.remove('nav-away'); }
    if (siteFooter) siteFooter.hidden = true;
    if (workspaceView) workspaceView.hidden = false;
    document.body.setAttribute('data-surface', 'workspace');
    setPin(false);
    setTab(tabName || currentTab || 'overview', opts);
  }

  function openWorkspace(tabName, opts) {
    var inStoryWorkspace = landingView && !landingView.hidden && workspaceView && workspaceView.getBoundingClientRect().top < window.innerHeight * 0.9;
    if (inStoryWorkspace) {
      setTab(tabName || currentTab || 'overview', opts);
    } else {
      focusWorkspace(tabName, opts);
    }
  }

  function openLanding(opts) {
    closeDrawer(false);
    root.classList.remove('ws-direct');
    if (landingView) landingView.hidden = false;
    if (storyAfter) storyAfter.hidden = false;
    if (navBar) navBar.hidden = false;
    if (siteFooter) siteFooter.hidden = false;
    if (workspaceView) workspaceView.hidden = false;
    document.body.setAttribute('data-surface', 'story');
    if ((!opts || !opts.noHash) && location.hash.indexOf('#/workspace') === 0) {
      try { history.pushState({ surface: 'story' }, '', '#top'); } catch (e) { location.hash = '#top'; }
    }
    window.scrollTo({ top: 0, behavior: opts && opts.instant ? 'instant' : smooth() });
    queue();
  }

  navTabs.forEach(function (btn) {
    btn.addEventListener('click', function () { setTab(btn.getAttribute('data-tab')); });
  });
  document.addEventListener('click', function (e) {
    var jumpBtn = e.target.closest('[data-jump-tab]');
    if (jumpBtn) openWorkspace(jumpBtn.getAttribute('data-jump-tab'));
  });
  ['open-workspace', 'open-workspace-nav'].forEach(function (id) {
    var btn = $(id);
    if (btn) btn.addEventListener('click', function () { focusWorkspace('overview'); });
  });
  var gotoSettings = $('goto-settings-btn');
  if (gotoSettings) gotoSettings.addEventListener('click', function () { openWorkspace('settings'); });
  var backBtn = $('back-to-site');
  if (backBtn) backBtn.addEventListener('click', function () { openLanding(); });

  var heroDemo = $('hero-demo');
  if (heroDemo) {
    heroDemo.addEventListener('click', function () {
      focusWorkspace('overview');
      var judgeBtn = $('judge');
      if (judgeBtn) judgeBtn.click();
    });
  }

  function syncFromHash(isInit, popEv) {
    var h = location.hash || '';
    var st = (popEv && popEv.state) || history.state;
    if (h.indexOf('#/workspace') === 0) {
      var part = h.slice('#/workspace'.length).replace(/^\/+/, '');
      if (st && st.surface === 'story') {
        if (isDedicatedWs()) openLanding({ noHash: true, instant: true });
        setTab(part || st.tab || 'overview', { noHash: true, keepScroll: true });
      } else if (isInit || isDedicatedWs() || (st && st.surface === 'workspace')) {
        focusWorkspace(part || 'overview', { noHash: true });
      } else {
        openWorkspace(part || 'overview', { noHash: true });
      }
    } else if (isDedicatedWs() && (!h || /^#(?:top|read|product|how|proof|privacy-section|ws-transition|workspace-view)$/.test(h))) {
      openLanding({ noHash: true, instant: true });
      var elTarget = h && h !== '#top' ? $(h.slice(1)) : null;
      if (elTarget) elTarget.scrollIntoView({ behavior: 'instant' });
    }
  }
  window.addEventListener('popstate', function (e) { syncFromHash(false, e); });
  window.addEventListener('hashchange', function () { syncFromHash(false, null); });
  if (isDirectWs) syncFromHash(true, null);

  /* ---------- Live example readiness pill inside #product ---------- */
  var previewSource = $('preview-source');
  if (previewSource && BR.review && BR.makeView && BR.scope) {
    var score = BR.scope(BR.makeView(BR.review(previewSource.textContent))).score;
    if ($('preview-readiness')) $('preview-readiness').textContent = score.percent + '% ready (' + score.confirmed + '/' + score.total + ')';
  }

  /* ---------- Live proof metrics (synchronous totals + scroll countUp) ---------- */
  function countUp(node, to, suffix) {
    if (!node) return;
    var final = to + (suffix || '');
    if (reduce || !('requestAnimationFrame' in window)) { node.textContent = final; return; }
    var start = null, ms = 900;
    function step(t) {
      if (start === null) start = t;
      var p = Math.min(1, (t - start) / ms);
      node.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))) + (p < 1 ? '' : (suffix || ''));
      if (p < 1) requestAnimationFrame(step); else node.textContent = final;
    }
    requestAnimationFrame(step);
  }
  var proofReady = false, proofNums = null;
  try {
    if (BR.runFakeAiTests && BR.runRequestTests) {
      var perfStart = performance.now(), r = BR.runRequestTests(), elapsed = performance.now() - perfStart;
      var f = BR.runFakeAiTests(), audit = BR.runAuditRegression();
      $('live-checks').textContent = r.passed + '/' + r.checks;
      $('live-complete').textContent = r.requestsOk + '/' + r.results.length;
      $('timing').textContent = elapsed.toFixed(1) + ' ms measured live in this browser for ' + r.checks + ' labelled original checks.';
      $('audit-count').textContent = audit.passed + '/' + audit.total + ' audit regressions passed locally.';
      $('live-fake').textContent = f.passed + '/' + f.total;
      $('live-wrong').textContent = String(r.wrongConfirmed);
      $('live-n').textContent = String(r.results.length);
      proofNums = { fake: f.passed, fakeTotal: f.total, wrong: r.wrongConfirmed };
    }
  } catch (e) {
    ['live-checks', 'live-fake', 'live-complete', 'live-wrong', 'live-n'].forEach(function (id) {
      if ($(id)) $(id).textContent = 'n/a';
    });
  }
  var proofSec = $('proof');
  if (proofSec && proofNums && 'IntersectionObserver' in window && !reduce) {
    var po = new IntersectionObserver(function (es) {
      if (es[0].isIntersecting && !proofReady) {
        proofReady = true;
        countUp($('live-fake'), proofNums.fake, '/' + proofNums.fakeTotal);
        countUp($('live-wrong'), proofNums.wrong, '');
        po.disconnect();
      }
    }, { threshold: 0.25 });
    po.observe(proofSec);
  }

  queue();

  BR.ui = {
    openWorkspace: openWorkspace,
    focusWorkspace: focusWorkspace,
    openLanding: openLanding,
    setTab: setTab,
    confirm: askConfirm,
    currentTab: function () { return currentTab; }
  };
})();
