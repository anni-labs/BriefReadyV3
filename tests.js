/* tests.js - runs the requests and the fake AI replies in testdata.js and says what passed.
   Owner: Member 4 (language and testing). tests.html shows the result. */
(function (root) {
  var BR = root.BR = root.BR || {};

  function hay(p) { return BR.normalize(p.meaning + ' | ' + (p.quotes || []).join(' | ')); }
  function find(points, e) {
    return points.filter(function (p) { return p.category === e.cat && hay(p).indexOf(BR.normalize(e.has)) !== -1; });
  }
  function dedupe(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }

  /* One request: build the view the same way the screen does, then compare with the hand-written expectations. */
  BR.runRequest = function (req) {
    var review = BR.review(req.text), view = BR.makeView(review, {}), checks = [], wrongConfirmed = 0;
    (req.expect || []).forEach(function (e) {
      var hits = find(view.points, e), label = 'Found ' + e.cat + ' “' + e.has + '”' + (e.status ? ' as ' + e.status : '');
      if (!hits.length) { checks.push({ ok: false, label: label, detail: 'not found' }); return; }
      if (e.status && !hits.some(function (p) { return p.status === e.status; })) {
        if (e.status === 'unclear') wrongConfirmed++;
        checks.push({ ok: false, label: label, detail: 'found, but it is ' + hits[0].status });
        return;
      }
      checks.push({ ok: true, label: label });
    });
    (req.not || []).forEach(function (e) {
      var hits = find(view.points, e);
      checks.push({ ok: !hits.length, label: 'No ' + e.cat + ' “' + e.has + '”', detail: hits.length ? 'it was found: ' + hits[0].meaning : '' });
    });
    Object.keys(req.checklist || {}).forEach(function (k) {
      var want = req.checklist[k], got = view.checklist.filter(function (r) { return r.key === k; })[0];
      var actual = got ? got.status : null;
      if (want === 'unclear' && actual === 'confirmed') wrongConfirmed++;
      checks.push({ ok: actual === want, label: 'Checklist ' + k + ' is ' + (want || 'not shown'), detail: actual === want ? '' : 'it is ' + (actual || 'not shown') });
    });
    var nu = view.notUnderstood.map(function (c) { return c.text; });
    var wantNu = req.notUnderstood || [];
    var missed = wantNu.filter(function (w) { return !nu.some(function (t) { return BR.normalize(t).indexOf(BR.normalize(w)) !== -1; }); });
    var extra = nu.filter(function (t) { return !wantNu.some(function (w) { return BR.normalize(t).indexOf(BR.normalize(w)) !== -1; }); });
    checks.push({ ok: !missed.length && !extra.length, label: 'Not understood: ' + (wantNu.length ? wantNu.map(function (w) { return '“' + w + '”'; }).join(', ') : 'none'),
      detail: (missed.length ? 'missing: ' + missed.join(', ') + '. ' : '') + (extra.length ? 'unexpected: ' + extra.join(', ') : '') });
    var passed = checks.filter(function (c) { return c.ok; }).length;
    return { id: req.id, lang: req.lang, set: req.set, text: req.text, checks: checks, passed: passed, total: checks.length, ok: passed === checks.length, wrongConfirmed: wrongConfirmed };
  };

  BR.runRequestTests = function (reqs) {
    var results = (reqs || BR.TEST_REQUESTS).map(BR.runRequest);
    var sum = { results: results, checks: 0, passed: 0, requestsOk: 0, wrongConfirmed: 0, byLang: {} };
    results.forEach(function (r) {
      sum.checks += r.total; sum.passed += r.passed; sum.wrongConfirmed += r.wrongConfirmed; if (r.ok) sum.requestsOk++;
      var b = sum.byLang[r.lang] = sum.byLang[r.lang] || { requests: 0, ok: 0 };
      b.requests++; if (r.ok) b.ok++;
    });
    return sum;
  };

  /* One fake AI reply: it must be thrown out whole, or have exactly the expected points thrown out. */
  BR.runFakeAi = function (c) {
    var parsed = BR.parseAiReply(c.raw), out = { id: c.id, name: c.name };
    if (!parsed.ok) {
      out.ok = c.expect === 'reply'; out.what = 'Whole reply thrown away: ' + parsed.error;
      return out;
    }
    var review = BR.review(c.text, parsed.points);
    var rej = review.rejected.length, acc = review.points.length;
    out.ok = c.expect === 'points' && rej === c.rejected && acc === c.accepted;
    if (out.ok && c.status) out.ok = review.points[0] && review.points[0].status === c.status;
    out.what = rej + ' point(s) rejected' + (rej ? ' (' + review.rejected.map(function (r) { return r.reason; }).join('; ') + ')' : '') + ', ' + acc + ' accepted'
      + (review.points[0] ? ' and labelled ' + review.points[0].status : '');
    return out;
  };
  BR.runFakeAiTests = function (cases) {
    var results = (cases || BR.FAKE_AI).map(BR.runFakeAi);
    return { results: results, passed: results.filter(function (r) { return r.ok; }).length, total: results.length };
  };

  /* Regression tests for the audit fixes (all must be true). */
  BR.runAuditRegression = function () {
    var out = [];
    function t(name, ok) { out.push({ name: name, ok: !!ok }); }
    var cl = BR.splitClauses('Build a website for my bakery.');
    var r = BR.review('Build a website for my bakery.', [{ clause: 1, category: 'feature', meaning: 'Website with online payments and delivery tracking', quotes: ['website'], source: 'ai' }]);
    t('AI meaning with invented scope is never Confirmed', r.points.length && r.points[0].status === 'unclear' && r.points[0].unverified);
    var r2 = BR.review('Build a website for my bakery.', [{ clause: 1, category: 'deliverable', meaning: 'Website for a bakery', quotes: ['website'], source: 'ai' }]);
    t('Faithful AI meaning stays Confirmed', r2.points.length && r2.points[0].status === 'confirmed');
    var txt = 'I need a home page, an about page and a contact form';
    var cls = BR.splitClauses(txt);
    var merged = BR.AI.mergeCodeFlags([{ clause: 1, category: 'feature', meaning: 'Home page', quotes: ['home page'], source: 'ai' }], cls);
    t('Merge keeps rule points the AI did not cover', merged.length > 1);
    var rv = BR.review('Deadline is 5 March. Maybe 20 March too.');
    var v1 = BR.makeView(rv, {});
    var dl = v1.points.filter(function (p) { return p.item === 'deadline'; });
    var rem = {}; if (dl.length > 1) rem[dl[0].id] = true;
    var v2 = BR.makeView(rv, { removed: rem });
    t('Conflict is cleared after the wrong deadline is rejected', dl.length < 2 || v2.points.filter(function (p) { return p.item === 'deadline'; }).every(function (p) { return p.status === 'confirmed'; }));
    t('"Not only X" is not treated as an exclusion', !BR.hasNegation('Not only a homepage, we also need a contact form') && BR.hasNegation('We do not need a blog'));
    t('Secret keys are redacted', BR.redactText('key AIzaSyA1234567890abcdefghijkl').indexOf('[KEY]') !== -1);
    return { results: out, passed: out.filter(function (x) { return x.ok; }).length, total: out.length };
  };
})(typeof window !== 'undefined' ? window : globalThis);
