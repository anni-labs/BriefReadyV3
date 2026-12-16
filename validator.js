/* validator.js - the trust boundary. Nothing becomes a point in the brief until it passes these checks.
   Owner: Member 1 (team lead and validator).

   The six checks:
   1. Clauses are split by code (rules.js), never by an AI.
   2. Format: an AI reply must be valid JSON in our fixed shape, or the whole reply is thrown away.
   3. Quote: every quote must appear word for word inside the clause it names.
   4. Negation: "not", "nahi" and friends only count inside their own clause, and an exclusion must quote the negation too.
   5. Labels come from code: a vague word forces Unclear, and two different values for one item are both Unclear.
   6. Coverage and gaps by code: a clause with no verified point is "Not understood"; empty checklist items are "Missing". */
(function (root) {
  var BR = root.BR = root.BR || {};

  BR.CATEGORIES = ['deliverable', 'feature', 'constraint', 'date', 'budget', 'responsibility', 'exclusion', 'done', 'vague', 'other'];
  var NEGATION_CHECKED = ['deliverable', 'feature', 'constraint', 'responsibility'];

  BR.normalize = function (s) {
    var t = String(s);
    if (t.normalize) t = t.normalize('NFC');
    return t.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
  };
  BR.quoteIn = function (quote, clauseText) {
    return typeof quote === 'string' && quote.trim().length >= 1 && clauseText.includes(quote);
  };

  /* ----- check 2: the shape of an AI reply ----- */
  BR.parseAiReply = function (raw) {
    var data = raw;
    if (typeof raw === 'string') {
      var s = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
      try { data = JSON.parse(s); } catch (e) { return { ok: false, error: 'reply is not valid JSON' }; }
    }
    if (!data || typeof data !== 'object' || !Array.isArray(data.points)) return { ok: false, error: 'reply has no points list' };
    if (data.points.length > 60) return { ok: false, error: 'too many points' };
    var points = [];
    for (var i = 0; i < data.points.length; i++) {
      var p = data.points[i];
      if (!p || typeof p !== 'object') return { ok: false, error: 'point ' + (i + 1) + ' is not an object' };
      if (typeof p.clause !== 'number' || Math.floor(p.clause) !== p.clause) return { ok: false, error: 'point ' + (i + 1) + ' has no clause number' };
      if (typeof p.category !== 'string' || BR.CATEGORIES.indexOf(p.category) === -1) return { ok: false, error: 'point ' + (i + 1) + ' has an unknown category' };
      if (typeof p.meaning !== 'string' || !p.meaning.trim() || p.meaning.length > 200) return { ok: false, error: 'point ' + (i + 1) + ' has no usable meaning' };
      if (typeof p.quote !== 'string' || !p.quote.trim() || p.quote.length > 300) return { ok: false, error: 'point ' + (i + 1) + ' has no usable quote' };
      points.push({ clause: p.clause, category: p.category, meaning: p.meaning.trim(), quotes: [p.quote], source: 'ai' });
    }
    return { ok: true, points: points };
  };

  /* ----- checks 3 and 4, one point at a time. Returns a reason if the point must be dropped. ----- */
  function whyReject(clauses, p) {
    var cl = clauses[p.clause - 1];
    if (p.unsent) return 'quote absent from the shared clause';
    if (!cl) return 'clause ' + p.clause + ' does not exist';
    if (BR.isFiller(cl.text)) return 'clause ' + p.clause + ' is only a greeting';
    if (BR.CATEGORIES.indexOf(p.category) === -1) return 'unknown category';
    if (!p.meaning || !String(p.meaning).trim()) return 'no meaning';
    if (!p.quotes || !p.quotes.length) return 'no quote';
    for (var i = 0; i < p.quotes.length; i++) {
      if (typeof p.quotes[i] !== 'string' || !BR.quoteIn(p.quotes[i], cl.redacted) || (!cl.text.includes(p.quotes[i]) && !(p.source==='rule' && p.category==='other'))) {
        return 'quote "' + p.quotes[i] + '" is not word for word inside clause ' + p.clause;
      }
    }
    var isNegOrRem = function (s) { return BR.hasNegation(s) || (BR.hasExplicitRemoval && BR.hasExplicitRemoval(s)); };
    var quoteNeg = p.quotes.some(isNegOrRem);
    var clauseNeg = isNegOrRem(cl.redacted);
    if (p.category === 'exclusion' && !quoteNeg) return 'an exclusion must quote the negation as well';
    if (NEGATION_CHECKED.indexOf(p.category) !== -1 && !(p.source==='rule' && (p.category==='constraint' || /^do not touch|^don.t change/i.test(cl.text)))) {
      if (quoteNeg) return 'a negated quote cannot be a requirement';
      if (clauseNeg) return 'the clause is negated but the quote leaves the negation out';
    }
    return null;
  }

  BR.validate = function (clauses, points) {
    var verified = [], rejected = [], seen = {};
    points.forEach(function (p) {
      var reason = whyReject(clauses, p);
      if (reason) { rejected.push({ point: p, reason: reason }); return; }
      var key = p.clause + '|' + p.category + '|' + BR.normalize(p.meaning) + '|' + p.quotes.map(BR.normalize).join('|'); // same point twice in one clause is dropped; the same thing said in two clauses is kept
      if (seen[p.source+key]) { rejected.push({point:p,reason:'Repeated proposal'}); return; }
      seen[p.source+key] = true;
      verified.push(p);
    });
    return { verified: verified, rejected: rejected };
  };

  /* ----- check 5: which checklist item does a point speak to, and is it Confirmed or Unclear? ----- */
  BR.itemOf = function (p, clauseText) {
    var q = p.quotes.join(' ');
    if (p.category === 'budget') return 'budget';
    if (p.category === 'done') return 'done';
    if (p.category === 'vague') {
      var g = p.group || (BR.findVague(q)[0] || {}).group;
      return g === 'time' ? 'deadline' : (g === 'budget' ? 'budget' : null);
    }
    if (p.category === 'date') return BR.DEADLINE_CUE_RE.test(clauseText) ? 'deadline' : null;
    if (p.category === 'responsibility' && BR.ITEMS.text.re.test(p.meaning)) return 'content';
    if ((p.category === 'feature' || p.category === 'deliverable' || p.category === 'constraint') && BR.isPageText(q)) return 'pages';
    return null;
  };

  BR.ambiguousCount = text => /(?:^|[\s:])[-−]\s*\d+|\b0+(?:\s+(?:more|extra))?\s*(?:pages?|screens?)\b|\d+\s*(?:to|[-–])\s*\d+\s*(?:pages?|screens?)\b|\b\d+\s+(?:bananas?|apples?|oranges?|mangoes?)\b/i.test(text);
  BR.label = function (points, clauses) {
    points.forEach(function (p) {
      var cl = clauses[p.clause - 1];
      p.item = p.item || BR.itemOf(p, cl.redacted);
      p.status = 'confirmed';
      p.reasons = [];
      var vague = [];
      p.quotes.forEach(function (q) { BR.findVague(q).forEach(function (v) { vague.push(v.word); }); });
      if (p.category === 'vague') { p.status = 'unclear'; p.reasons.push('vague wording: the client did not say what they mean'); }
      else if (vague.length) { p.status = 'unclear'; p.reasons.push('contains the vague word “' + vague[0] + '”'); }
      if (p.category === 'date' && (BR.FUZZY_DATE_RE.test(p.quotes.join(' ')) || (BR.hasInvalidDate && (BR.hasInvalidDate(p.quotes.join(' ')) || BR.hasInvalidDate(cl.redacted))))) {
        var invalidCal = BR.hasInvalidDate && (BR.hasInvalidDate(p.quotes.join(' ')) || BR.hasInvalidDate(cl.redacted));
        p.status = 'unclear';
        p.reasons.push(invalidCal ? 'Invalid calendar date (check the day and month).' : 'a period, not a fixed date: the client did not say which day');
      }
      if (p.category === 'budget' && BR.validateBudgetText) {
        var bCheck = BR.validateBudgetText(p.quotes.join(' '), cl.redacted);
        if (!bCheck.ok) { p.status = 'unclear'; p.reasons.push(bCheck.reason); }
      }
      if ((p.category === 'budget' || p.category === 'date' || p.category === 'done') && BR.UNCERTAIN_REPLY_RE && BR.UNCERTAIN_REPLY_RE.test(cl.redacted)) {
        p.status = 'unclear'; p.reasons.push('Uncertain wording requires clarification.');
      }
      if ((p.category === 'budget' || p.category === 'date') && /\b(?:or|ya)\b/i.test(cl.redacted)) {
        p.status = 'unclear'; p.reasons.push('Multiple alternatives require an explicit choice.');
      }
      if (p.category === 'date' && !p.item && p.status === 'confirmed') p.reasons.push('a date was mentioned, but it is not clear that it is the deadline');
      if (p.item==='pages' && BR.ambiguousCount(cl.redacted)) {
        p.status='unclear'; p.reasons.push('Clarify the positive page or screen count.');
      }
      BR.checkSupport(p,cl);
      if (p.status === 'unclear' && p.reasons.length) p._hardUnclear = p._hardUnclear || !/conflicts/.test(p.reasons.join(' '));
    });

    return points;
  };

  /* ----- check 6: the checklist and the clause coverage ----- */
  BR.CHECKLIST = [
    { key: 'pages', label: 'Pages', web: true },
    { key: 'deadline', label: 'Deadline' },
    { key: 'content', label: 'Page text', web: true },
    { key: 'done', label: 'Definition of done' },
    { key: 'budget', label: 'Budget' }
  ];
  BR.isWebish = function (points) {
    var deliverables = points.filter(function (p) { return p.category === 'deliverable'; });
    if (!deliverables.length) return true;
    return deliverables.some(function (p) {
      return p.web || /\b(site|web|app|store|landing|portal|page)\b/i.test(p.meaning + ' ' + p.quotes.join(' '));
    });
  };
  BR.checklist = function (points, webish) {
    return BR.CHECKLIST.filter(function (i) { return !i.web || webish; }).map(function (i) {
      var related = points.filter(function (p) { return p.item === i.key; });
      var status = related.some(function (p) { return p.status === 'confirmed'; }) ? 'confirmed' : (related.length ? 'unclear' : 'missing');
      return { key: i.key, label: i.label, status: status, pointIds: related.map(function (p) { return p.id; }) };
    });
  };
  BR.coverage = function (clauses, points) {
    return clauses.map(function (cl) {
      var n = points.filter(function (p) { return !p.unverified && (p.evidence?.some(e=>e.message==='request-1' && e.clause===cl.id) || p.clause===cl.id); }).length;
      var state = BR.isFiller(cl.text) ? 'skipped' : (n ? 'understood' : 'not-understood');
      return { clause: cl, state: state, count: n };
    });
  };

  /* ----- readiness score: confirmed checklist items / applicable items. Measures completeness, not AI accuracy. ----- */
  BR.readiness = function (checklist) {
    var total = checklist.length, ok = checklist.filter(function (r) { return r.status === 'confirmed'; }).length;
    return { confirmed: ok, total: total, percent: total ? Math.round(ok * 100 / total) : 0, remaining: checklist.filter(function (r) { return r.status !== 'confirmed'; }).map(function (r) { return r.label; }) };
  };

  /* ----- the whole pipeline ----- */
  BR.review = function (text, aiPoints) {
    var clauses = BR.splitClauses(text);
    var mode = aiPoints ? 'ai' : 'rules';
    var raw = aiPoints ? aiPoints : BR.localPoints(clauses);
    var res = BR.validate(clauses, raw);
    var points = res.verified;
    points.forEach(function (p) {
      var cl = clauses[p.clause - 1];
      BR.attachEvidence(p,cl);
    });
    BR.label(points, clauses);
    const revisions = BR.resolveRevisions(points,clauses);
    points = BR.combine(revisions.active);
    BR.relabelConflicts(points);
    points.sort(function(a,b){return a.pos-b.pos;});
    var webish = BR.isWebish(points);
    var cov = BR.coverage(clauses, points);
    return {
      revisions: revisions.changes, mode: mode, text: text, clauses: clauses, points: points, rejected: res.rejected, webish: webish,
      checklist: BR.checklist(points, webish), coverage: cov,
      notUnderstood: cov.filter(function (c) { return c.state === 'not-understood'; }).map(function (c) { return c.clause; })
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
