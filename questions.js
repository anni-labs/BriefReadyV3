/* questions.js - turns the checked points into a view, a project brief, and a short list of numbered questions.
   Owner: Member 3 (AI connection and questions).
   Nothing here calls an AI. It only reads points that already passed validator.js. */
(function (root) {
  var BR = root.BR = root.BR || {};

  BR.MAX_QUESTIONS = 5;
  BR.STATUS_WORD = { confirmed: 'Confirmed', unclear: 'Unclear', missing: 'Missing', 'not-understood': 'Not understood' };
  BR.CATEGORY_WORD = {
    deliverable: 'Deliverable', feature: 'Feature or page', constraint: 'Limit or condition', date: 'Date',
    budget: 'Budget', responsibility: 'Who does what', exclusion: 'Not included', done: 'Definition of done',
    vague: 'Vague wording', other: 'Other'
  };

  /* ---------- the view: the checked points, plus whatever the person changed by hand ----------
     edits = { removed: {pointId: true}, meanings: {pointId: 'new text'}, added: [point, ...] }
     Added points are marked source 'user' and are never shown as something the client said. */
  BR.PRIORITIES = ['must', 'should', 'could', 'unassigned'];
  BR.PRIORITY_WORD = { must: 'Must have', should: 'Should have', could: 'Could have', unassigned: 'Unassigned' };

  BR.suggestPriority = function (p) {
    if (!p) return 'should';
    if (p.category === 'deliverable' || p.category === 'budget' || p.category === 'date' || p.category === 'done' || p.category === 'exclusion') return 'must';
    if (p.category === 'constraint') return /\b(?:offline|mobile|keep|platform|language|wordpress|shopify|react|flutter|django|laravel|android|ios)\b/i.test(p.meaning || '') ? 'must' : 'should';
    if (p.category === 'feature') {
      if (/\b(?:contact form|online payment|online ordering|booking|login|sign[- ]?up|cart|checkout|admin|donate|form|search|access|auth)\b/i.test(p.meaning || '')) return 'must';
      if (/\b(?:blog|faq|testimonials?|newsletter|social media|seo|live chat|later phase)\b/i.test(p.meaning || '')) return 'could';
      return 'should';
    }
    if (p.category === 'responsibility') return 'should';
    return 'could';
  };

  BR.makeView = function (review, edits) {
    edits = edits || {};
    var removed = edits.removed || {}, meanings = edits.meanings || {}, added = edits.added || [], priorities = edits.priorities || {};
    var points = [], removedPoints = [];
    function applyPriority(target) {
      var sugg = BR.suggestPriority(target);
      var ov = priorities[target.id];
      target.suggestedPriority = sugg;
      if (ov && BR.PRIORITIES.indexOf(ov.value) !== -1) {
        target.priority = ov.value;
        target.priorityConfirmed = !!ov.confirmed;
      } else {
        target.priority = 'unassigned';
        target.priorityConfirmed = false;
      }
    }
    review.points.concat(added).forEach(function (p) {
      if (removed[p.id]) { applyPriority(p); removedPoints.push(p); return; }
      var q = Object.assign({}, p);
      q.reasons = (p.reasons || []).slice();
      if (typeof meanings[p.id] === 'string' && meanings[p.id].trim() && meanings[p.id] !== p.meaning) {
        q.meaning = meanings[p.id].trim();
        Object.assign(q,{edited:true,canonical:null,decision:null,source:'user',status:'confirmed',_hardUnclear:false,unverified:false,clause:0,locs:[],quotes:[],evidence:[],reasons:[],item:null});
        const local=BR.review(q.meaning).points.find(x=>x.category===q.category);
        q.item=local?.item || (q.category==='date'?'deadline':null);
        q.identity=BR.identity(q);
      }
      if(edits.updated?.[q.id])q.updated=edits.updated[q.id];
      applyPriority(q);
      points.push(q);
    });

    BR.relabelConflicts(points);
    var webish = BR.isWebish(points);
    var coverage = BR.coverage(review.clauses, points);
    return {
      mode: review.mode, text: review.text, clauses: review.clauses, points: points, removedPoints: removedPoints,
      rejected: review.rejected || [], webish: webish, checklist: BR.checklist(points, webish), coverage: coverage,
      notUnderstood: coverage.filter(function (c) { return c.state === 'not-understood'; }).map(function (c) { return c.clause; })
    };
  };

  /* ---------- small helpers ---------- */
  function value(p) { return p.meaning.replace(/^(?:deadline|budget|definition of done|date mentioned)\s*:\s*/i, ''); }
  function said(points) {
    var out = [];
    points.forEach(function (p) {
      var s = p.quotes && p.quotes.length ? p.quotes.map(function (q) { return '“' + q + '”'; }).join(' ') : p.meaning;
      if (out.indexOf(s) === -1) out.push(s);
    });
    return out.join(', ');
  }
  function row(view, key) {
    for (var i = 0; i < view.checklist.length; i++) { if (view.checklist[i].key === key) return view.checklist[i]; }
    return null;
  }
  function pointsFor(view, key) { return view.points.filter(function (p) { return p.item === key; }); }
  function conflicts(pts) { return pts.some(function (p) { return (p.reasons || []).some(function (r) { return /conflicts/.test(r); }); }); }
  function letter(i) { return String.fromCharCode(65 + i); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  BR.projectNoun = function (view) {
    var d = view.points.filter(function (p) { return p.category === 'deliverable'; })[0];
    return d ? d.meaning.split(' for ')[0].toLowerCase() : 'project';
  };

  /* What the checklist row found, in one short line. Used by the screen. */
  BR.describeRow = function (view, r) {
    var pts = pointsFor(view, r.key);
    if (r.status === 'confirmed') return pts.filter(function (p) { return p.status === 'confirmed'; }).map(value).join('; ');
    if (r.status === 'unclear') return conflicts(pts) ? 'Two different values: ' + said(pts) : 'Not clear yet. The client wrote ' + said(pts) + '.';
    return 'Nothing in the request about this.';
  };

  /* ---------- the project brief & Markdown export ---------- */
  BR.buildBrief = function (view, meta) {
    meta = meta || {};
    var L = [];
    function priNote(p) {
      if (!p.priority || p.priority === 'unassigned') return '';
      return ' [' + (BR.PRIORITY_WORD[p.priority] || p.priority) + (p.priorityConfirmed ? '' : ' · suggested') + ']';
    }
    function mark(p) { return p.meaning + priNote(p) + (p.status === 'unclear' ? '  [to confirm]' : '') + (p.source === 'user' ? '  (added by you)' : ''); }
    function section(title, cats) {
      var items = view.points.filter(function (p) { return cats.indexOf(p.category) !== -1; }), seen = {}, lines = [];
      items.forEach(function (p) { var m = mark(p); if (!seen[m]) { seen[m] = true; lines.push(m); } }); // the client may say the same thing twice
      if (!lines.length) return;
      L.push(title);
      lines.forEach(function (m) { L.push('- ' + m); });
      L.push('');
    }
    L.push('PROJECT BRIEF (draft)');
    L.push('Made from the client’s request. Anything marked [to confirm] is not settled yet.');
    L.push('');
    section('DELIVERABLES', ['deliverable']);
    section('FEATURES AND PAGES', ['feature']);
    section('LIMITS AND CONDITIONS', ['constraint']);
    section('WHO DOES WHAT', ['responsibility']);
    section('NOT INCLUDED', ['exclusion']);
    section('OTHER NOTES', ['other']);

    L.push('KEY DETAILS');
    view.checklist.forEach(function (r) {
      var pts = pointsFor(view, r.key), v;
      if (r.status === 'confirmed') v = pts.filter(function (p) { return p.status === 'confirmed'; }).map(value).join('; ');
      else if (r.status === 'unclear') v = 'To be confirmed (client wrote ' + said(pts) + (conflicts(pts) ? '; these conflict' : '') + ')';
      else v = 'To be confirmed (not mentioned in the request)';
      L.push(r.label + ': ' + v);
    });
    L.push('');

    var open = [];
    view.points.forEach(function (p) {
      if (p.category === 'vague' && !p.item) {
        var w = p.quotes[0];
        open.push({ style: 'Visual style: what does “' + w + '” mean?', amount: 'Amount: how many is “' + w + '”?', quality: '“' + w + '”: what does it mean here?' }[p.group] || p.meaning);
      } else if (p.status === 'unclear' && !p.item && p.category !== 'vague') {
        open.push(p.meaning + ': ' + ((p.reasons && p.reasons[0]) || 'not clear'));
      } else if (p.category === 'date' && !p.item && p.source !== 'user') {
        open.push(p.meaning + ' (is this the deadline?)');
      }
    });
    view.notUnderstood.forEach(function (c) { open.push('Not understood: “' + c.redacted + '”'); });
    open = open.filter(function (o, i) { return open.indexOf(o) === i; });
    if (open.length) {
      L.push('TO CONFIRM WITH THE CLIENT');
      open.forEach(function (o) { L.push('- ' + o); });
      L.push('');
    }

    var todo = [];
    view.points.forEach(function (p) { if ((p.category === 'deliverable' || p.category === 'feature') && todo.indexOf(p.meaning) === -1) todo.push(p.meaning); });
    if (todo.length) {
      L.push('DELIVERABLES CHECKLIST');
      todo.forEach(function (m) { L.push('[ ] ' + m); });
      L.push('');
    }
    var prot = meta.protection;
    if (prot && prot.enabled && Array.isArray(prot.clauses)) {
      var selectedProt = prot.clauses.filter(function (c) { return c.selected && c.text && c.text.trim(); });
      if (selectedProt.length) {
        L.push('SUGGESTED COMMERCIAL TERMS — SUBJECT TO AGREEMENT');
        L.push('(Optional freelancer suggestions only. Not client-confirmed requirements or legal advice.)');
        selectedProt.forEach(function (c) { L.push('- ' + c.text.trim()); });
        L.push('');
      }
    }
    return L.join('\n').replace(/\n+$/, '\n');
  };

  BR.buildMarkdownBrief = function (view, meta) {
    meta = meta || {};
    var title = (meta.title && String(meta.title).trim()) || (BR.types && BR.types[view.type] ? BR.types[view.type] + ' Project Brief' : cap(BR.projectNoun(view)) + ' Project Brief');
    var ver = meta.version || 1;
    var score = view.score || BR.readiness(view.checklist);
    var approvedLocally = !!meta.approvedLocally;
    var importedBaselineNote = meta.importedBaseline ? ' (imported local baseline record — re-verify before signing)' : '';
    var out = [];
    out.push('# ' + title);
    out.push('');
    out.push('- **Version:** V' + ver);
    out.push('- **Project type:** ' + ((BR.types && BR.types[view.type]) || 'Project'));
    out.push('- **Readiness:** ' + score.percent + '% (' + score.confirmed + ' of ' + score.total + ' applicable decisions resolved)');
    out.push('- **Approval status:** ' + (approvedLocally ? 'Approved locally' + importedBaselineNote + ' (working record only; not a legal or remote client signature)' : 'Working draft — local approval pending'));
    out.push('');

    var confirmedPts = view.points.filter(function (p) { return p.status === 'confirmed' && p.category !== 'other'; });
    function priLabel(p) {
      var pr = p.priority || 'unassigned';
      if (pr === 'unassigned') return 'Unassigned' + (p.suggestedPriority ? ' (suggested: ' + (BR.PRIORITY_WORD[p.suggestedPriority] || p.suggestedPriority) + ')' : '');
      return (BR.PRIORITY_WORD[pr] || pr) + (p.priorityConfirmed ? ' (confirmed)' : '');
    }
    function mdSection(heading, filterFn, emptyMsg) {
      var items = confirmedPts.filter(filterFn);
      out.push('## ' + heading);
      if (!items.length) { out.push('- ' + (emptyMsg || 'None recorded')); out.push(''); return; }
      items.forEach(function (p) {
        var q = p.quotes && p.quotes.length ? ' — Evidence: “' + p.quotes.join('” / “') + '”' : ' — [User-approved without direct client quote]';
        out.push('- **[' + priLabel(p) + ']** ' + p.meaning + ' _[' + ((BR.sources && BR.sources[p.source]) || p.source) + ']_' + q);
      });
      out.push('');
    }

    mdSection('Project Overview & Deliverables', function (p) { return p.category === 'deliverable'; }, (BR.types && BR.types[view.type]) || 'No explicit deliverable named');
    mdSection('Confirmed Requirements & Constraints', function (p) { return p.category === 'feature' || p.category === 'constraint' || p.category === 'done'; });
    mdSection('Explicit Exclusions (Client Ruled Out)', function (p) { return p.category === 'exclusion'; }, 'No explicit exclusions confirmed (missing details are listed below, not excluded)');

    out.push('## Budget & Deadline');
    var bd = confirmedPts.filter(function (p) { return p.category === 'budget' || (p.category === 'date' && p.item === 'deadline'); });
    if (bd.length) bd.forEach(function (p) { out.push('- ' + p.meaning + ' (' + ((BR.sources && BR.sources[p.source]) || p.source) + ')'); });
    else out.push('- Pending clarification (see Open Decisions below)');
    out.push('');

    mdSection('Responsibilities', function (p) { return p.category === 'responsibility'; });

    out.push('## Acceptance Criteria');
    var acs = Array.isArray(meta.criteria) ? meta.criteria : [];
    var appAcs = acs.filter(function (c) { return c.status === 'Approved'; });
    if (appAcs.length) {
      appAcs.forEach(function (c) { out.push('- **[Approved]** ' + c.text + ' _(Req: ' + c.meaning + ')_'); });
    } else {
      out.push('- No acceptance criteria locally approved yet.');
    }
    var suggAcs = acs.filter(function (c) { return c.status === 'Suggested'; });
    if (suggAcs.length) {
      out.push('- _Suggested criteria awaiting review:_ ' + suggAcs.map(function (c) { return c.text; }).join('; '));
    }
    out.push('');

    out.push('## Outstanding Decisions & Missing Information (Not Exclusions)');
    var openItems = view.checklist.filter(function (r) { return r.status !== 'confirmed' && r.status !== 'excluded' && r.status !== 'na'; });
    if (!openItems.length && !view.notUnderstood.length) {
      out.push('- No open decisions remaining.');
    } else {
      openItems.forEach(function (r) { out.push('- **' + r.label + '** (' + (BR.STATUS_WORD[r.status] || r.status) + '): ' + (r.why || 'Clarification needed')); });
      view.notUnderstood.forEach(function (c) { out.push('- **Not understood clause ' + c.id + ':** “' + c.redacted + '”'); });
    }
    out.push('');

    out.push('## Clarification Questions');
    var qs = view.questions || [];
    if (qs.length) qs.forEach(function (q, idx) { out.push((idx + 1) + '. **[' + q.priority + ']** ' + q.ask); });
    else out.push('- No open questions.');
    out.push('');

    if (meta.workingBrief && meta.workingBrief.trim() && meta.workingBrief.trim() !== BR.buildBrief(view, meta).trim()) {
      out.push('## Manually Edited Working Brief Notes (Separate from Structured Scope)');
      out.push('```text');
      out.push(meta.workingBrief.trim());
      out.push('```');
      out.push('');
    }

    var prot = meta.protection;
    if (prot && prot.enabled && Array.isArray(prot.clauses)) {
      var sel = prot.clauses.filter(function (c) { return c.selected && c.text && c.text.trim(); });
      if (sel.length) {
        out.push('## Suggested Commercial Terms — Subject to Agreement');
        out.push('_Optional freelancer commercial suggestions only. Not client-confirmed requirements, agreed terms, or legal advice._');
        out.push('');
        sel.forEach(function (c) { out.push('- ' + c.text.trim()); });
        out.push('');
      }
    }
    return out.join('\n');
  };

  /* ---------- the questions, in the order they matter ---------- */
  BR.buildQuestions = function (view) {
    var noun = BR.projectNoun(view), qs = [];
    function add(key, text, options) { qs.push({ key: key, text: text, options: options }); }

    function valueQuestion(key, what, ready, fallbackOptions) {
      var r = row(view, key);
      if (!r || r.status === 'confirmed') return;
      var pts = pointsFor(view, key), dated = pts.filter(function (p) { return p.category !== 'vague'; });
      if (conflicts(pts) && dated.length >= 2) {
        var opts = dated.slice(0, 3).map(function (p) { return cap(p.quotes.join(' ')); });
        opts.push('Another value (please write it)');
        add(key, 'You mentioned more than one ' + what + ' (' + said(dated.slice(0, 3)) + '). Which one is correct?', opts);
      } else {
        add(key, ready + (pts.length ? ' You wrote ' + said(pts) + '.' : ''), fallbackOptions);
      }
    }

    valueQuestion('deadline', 'date', 'When must the ' + noun + ' be ready?',
      ['Within 2 weeks', 'Within a month', 'On a fixed date (please write it)']);

    view.notUnderstood.slice(0, 2).forEach(function (c) {
      add('clause', 'Could you say this in other words: “' + c.redacted + '”?',
        ['Let me explain in my own words', 'It was just a note, please ignore it']);
    });

    var content = row(view, 'content');
    if (content && content.status !== 'confirmed') {
      add('content', 'Who will write the text for the pages?', ['We will send it to you', 'Please write it for us', 'Some of each']);
    }

    var done = row(view, 'done');
    if (done && done.status !== 'confirmed') {
      add('done', 'How will we know the work is finished?',
        ['When you approve the final version', 'After one round of changes from you', 'Something else (please write it)']);
    }

    valueQuestion('budget', 'amount', 'What is your budget for this?',
      ['A fixed amount (please write it)', 'A range (please write it)', 'Not decided yet, please suggest one']);

    var pages = row(view, 'pages');
    if (pages && pages.status !== 'confirmed') {
      add('pages', 'Which pages do you need?',
        ['Just one page', '3 to 5 pages (for example Home, About, Contact)', '6 or more pages', 'Not sure, please suggest']);
    }

    var vague = view.points.filter(function (p) { return p.category === 'vague'; });
    var style = vague.filter(function (p) { return p.group === 'style'; })[0];
    if (style) {
      add('style', 'What does “' + style.quotes[0] + '” mean to you for the ' + noun + '?',
        ['Clean and plain', 'Bright and bold', 'Like an example I will share with you']);
    }
    var amount = vague.filter(function (p) { return p.group === 'amount'; })[0];
    if (amount) add('amount', 'You wrote “' + amount.quotes[0] + '”. How many do you need?', ['Up to 3', '4 to 6', '7 or more']);
    var quality = vague.filter(function (p) { return p.group === 'quality'; })[0];
    if (quality) {
      add('quality', 'What should “' + quality.quotes[0] + '” mean here?',
        ['I will send an example', 'I will describe it in words', 'Not sure, please suggest']);
    }

    view.points.filter(function (p) { return p.category === 'exclusion' && /for now$/.test(p.meaning); }).slice(0, 1).forEach(function (p) {
      add('later', 'You said “' + p.quotes[0] + '”. Do you want it added later?', ['Yes, in a later phase', 'No, we do not need it']);
    });
    // rank by business impact instead of fixed order; ties keep the original order
    var WEIGHT = { pages: 100, clause: 90, deadline: 80, budget: 75, done: 60, content: 50, style: 40, amount: 35, quality: 30, later: 20 };
    qs.forEach(function (q, i) { q.rank = (WEIGHT[q.key] || 10) * 10 - i; });
    qs.sort(function (a, b) { return b.rank - a.rank; });
    return qs;
  };

  BR.questionMessage = function (view, max) {
    var qs = BR.buildQuestions(view), extra = Math.max(0, qs.length - (max || BR.MAX_QUESTIONS));
    qs = qs.slice(0, max || BR.MAX_QUESTIONS);
    if (!qs.length) return { text: '', count: 0, extra: 0 };
    var L = ['Hi! I have a few quick questions about your ' + BR.projectNoun(view) + ' so I can start without guessing:', ''];
    qs.forEach(function (q, i) {
      L.push((i + 1) + '. ' + q.text);
      q.options.forEach(function (o, j) { L.push('   ' + letter(j) + ') ' + o); });
      L.push('');
    });
    var demo = qs.slice(0, 3).map(function (q, i) { var l = ['B', 'A', 'C'][i]; return (i + 1) + (l.charCodeAt(0) - 65 < q.options.length ? l : 'A'); });
    L.push('You can reply in short, like this: ' + demo.join(', ') + '. If none of the options fit, write your own answer after the number.');
    L.push('Thank you!');
    return { text: L.join('\n'), count: qs.length, extra: extra };
  };
})(typeof window !== 'undefined' ? window : globalThis);
